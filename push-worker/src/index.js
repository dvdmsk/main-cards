import { createRemoteJWKSet, jwtVerify } from 'jose';
import { buildPushPayload } from '@block65/webcrypto-web-push';

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const idPattern = /^[a-zA-Z0-9_-]{1,150}$/;

export function allowedEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    const host = url.hostname;
    return url.protocol === 'https:' && (!url.port || url.port === '443') &&
      (host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com' ||
       host === 'web.push.apple.com' || host.endsWith('.push.apple.com') ||
       host.endsWith('.notify.windows.com') || host.endsWith('.push.services.mozilla.com'));
  } catch { return false; }
}

async function authenticate(request, env) {
  const bearer = request.headers.get('Authorization')?.match(/^Bearer (.+)$/);
  if (!bearer) throw new Error('Unauthorized');
  const project = env.FIREBASE_PROJECT_ID;
  const { payload } = await jwtVerify(bearer[1], keys, {
    algorithms: ['RS256'], issuer: 'https://securetoken.google.com/' + project, audience: project,
    requiredClaims: ['sub', 'exp', 'iat', 'auth_time'],
  });
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128 ||
      typeof payload.auth_time !== 'number' || payload.auth_time > Date.now() / 1000) throw new Error('Unauthorized');
  return payload.sub;
}

function response(data, status, origin) {
  return Response.json(data, { status, headers: {
    'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Cache-Control': 'no-store',
  } });
}

async function body(request) {
  const raw = await request.text();
  if (raw.length > 16000) throw new Error('Invalid body');
  return JSON.parse(raw);
}

// Cross-user notifications must be authorized against the shared workspace.
export async function canNotifyMember(request, env, uid, targetUid, workspaceId, cardId, fetchDoc = fetch, kind = 'cards') {
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!['cards', 'tasks'].includes(kind) || !token || !idPattern.test(workspaceId) || !idPattern.test(cardId)) return false;
  const base = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(env.FIREBASE_PROJECT_ID) +
    '/databases/(default)/documents/workspaces/' + encodeURIComponent(workspaceId);
  const options = { headers: { Authorization: 'Bearer ' + token }, redirect: 'manual' };
  try {
    const [workspace, card] = await Promise.all([
      fetchDoc(base, options),
      fetchDoc(base + '/' + kind + '/' + encodeURIComponent(cardId), options),
    ]);
    if (!workspace.ok || !card.ok) return false;
    const data = await workspace.json();
    const members = data.fields?.memberIds?.arrayValue?.values ?? [];
    if (![uid, targetUid].every(id => members.some(value => value.stringValue === id))) return false;
    return true;
  } catch { return false; }
}

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function handle(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin || !env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)) {
    return new Response('Origin not allowed', { status: 403 });
  }
  const reply = (data, status = 200) => response(data, status, origin);
  if (request.method === 'OPTIONS') return reply({});
  const requestStarted = Date.now();
  let uid;
  try { uid = await authenticate(request, env); } catch { return reply({ error: 'Unauthorized' }, 401); }
  const url = new URL(request.url);
  const path = url.pathname.split('/').filter(Boolean);
  try {
    if (path[0] === 'subscriptions' && path.length === 1) {
      if (request.method === 'POST') {
        const sub = await body(request);
        if (!allowedEndpoint(sub.endpoint) || !sub.keys ||
            !/^[A-Za-z0-9_-]{80,100}$/.test(sub.keys.p256dh ?? '') ||
            !/^[A-Za-z0-9_-]{20,30}$/.test(sub.keys.auth ?? '')) return reply({ error: 'Invalid subscription' }, 400);
        const id = await digest(sub.endpoint);
        await env.DB.prepare('INSERT OR REPLACE INTO subscriptions (uid,id,subscription) VALUES (?,?,?)')
          .bind(uid, id, JSON.stringify({ endpoint: sub.endpoint, keys: sub.keys })).run();
        return reply({ ok: true });
      }
      if (request.method === 'DELETE') {
        const sub = await body(request);
        if (typeof sub.endpoint !== 'string') return reply({ error: 'Invalid endpoint' }, 400);
        await env.DB.prepare('DELETE FROM subscriptions WHERE uid=? AND id=?').bind(uid, await digest(sub.endpoint)).run();
        return reply({ ok: true });
      }
    }
    if (path[0] === 'nudge' && path.length === 1 && request.method === 'POST') {
      const authenticatedAt = Date.now();
      const data = await body(request);
      const itemId = data.taskId ?? data.cardId;
      if (!idPattern.test(data.targetUid ?? '') || !idPattern.test(itemId ?? '') ||
          !idPattern.test(data.workspaceId ?? '') || typeof data.text !== 'string' || !data.text.trim()) {
        return reply({ error: 'Invalid nudge' }, 400);
      }
      if (!await canNotifyMember(request, env, uid, data.targetUid, data.workspaceId, itemId, fetch, data.taskId ? 'tasks' : 'cards')) return reply({ error: 'Forbidden' }, 403);
      const authorizedAt = Date.now();
      const subs = await env.DB.prepare('SELECT id,subscription FROM subscriptions WHERE uid=?')
        .bind(data.targetUid).all();
      if (subs.results.length === 0) {
        return reply({ ok: false, reason: 'no_subscriptions' });
      }
      const nudgeText = data.text.trim().slice(0, 500);
      let sent = 0;
      for (const sub of subs.results) {
        try {
          const subscription = JSON.parse(sub.subscription);
          if (!allowedEndpoint(subscription.endpoint)) continue;
          const payload = await buildPushPayload({
            data: JSON.stringify({
              type: 'mindcards-reminder',
              text: nudgeText,
              ...(data.taskId ? { taskId: data.taskId } : { cardId: data.cardId }),
              workspaceId: data.workspaceId,
              tag: `nudge_${itemId}_${Date.now()}`,
            }),
            options: { ttl: 3600, urgency: 'high' },
          }, subscription, {
            subject: env.VAPID_SUBJECT,
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY,
          });
          const result = await fetch(subscription.endpoint, { ...payload, redirect: 'manual' });
          if (result.ok) sent += 1;
          else if (result.status === 404 || result.status === 410) {
            await env.DB.prepare('DELETE FROM subscriptions WHERE uid=? AND id=?').bind(data.targetUid, sub.id).run();
          }
        } catch (error) { console.error('Nudge failed', error.message); }
      }
      const timingMs = {
        auth: authenticatedAt - requestStarted,
        authorization: authorizedAt - authenticatedAt,
        push: Date.now() - authorizedAt,
        total: Date.now() - requestStarted,
      };
      console.log('Nudge delivery', { sent, devices: subs.results.length, timingMs });
      return reply({ ok: sent > 0, sent, timingMs, reason: sent === 0 ? 'delivery_failed' : undefined });
    }
    if (path[0] === 'reminders' && path.length === 2 && request.method === 'DELETE' && idPattern.test(path[1])) {
      await env.DB.prepare('DELETE FROM reminders WHERE card_id=? AND (uid=? OR created_by=?)').bind(path[1], uid, uid).run();
      return reply({ ok: true });
    }
    if (path[0] === 'reminders' && path.length === 2 && request.method === 'GET' && idPattern.test(path[1])) {
      const result = await env.DB.prepare('SELECT todo_id, due_at FROM reminders WHERE card_id=? AND (uid=? OR created_by=?)')
        .bind(path[1], uid, uid).all();
      return reply({ reminders: result.results });
    }
    if (path[0] === 'reminders' && path.length === 3 && idPattern.test(path[1]) && idPattern.test(path[2])) {
      const [, cardId, todoId] = path;
      if (request.method === 'PUT') {
        const data = await body(request);
        if (!idPattern.test(data.workspaceId ?? '') || typeof data.text !== 'string' ||
            !data.text.trim() || data.text.length > 500 || !Number.isSafeInteger(data.dueAt) ||
            data.dueAt <= Date.now()) return reply({ error: 'Invalid reminder' }, 400);
        const itemKind = data.itemKind === 'task' ? 'task' : 'card';
        const targetUid = data.targetUid && idPattern.test(data.targetUid) ? data.targetUid : uid;
        if ((targetUid !== uid || itemKind === 'task') && !await canNotifyMember(request, env, uid, targetUid, data.workspaceId, cardId, fetch, itemKind === 'task' ? 'tasks' : 'cards')) return reply({ error: 'Forbidden' }, 403);
        await env.DB.prepare('INSERT OR REPLACE INTO reminders (uid,card_id,todo_id,workspace_id,text,due_at,created_by,item_kind) VALUES (?,?,?,?,?,?,?,?)')
          .bind(targetUid, cardId, todoId, data.workspaceId, data.text.trim(), data.dueAt, uid, itemKind).run();
        return reply({ ok: true });
      }
      if (request.method === 'DELETE') {
        await env.DB.prepare('DELETE FROM reminders WHERE card_id=? AND todo_id=? AND (uid=? OR created_by=?)').bind(cardId, todoId, uid, uid).run();
        return reply({ ok: true });
      }
    }
    return reply({ error: 'Not found' }, 404);
  } catch (error) {
    console.error('Push API error', error.message);
    return reply({ error: 'Request failed' }, 400);
  }
}

export async function deliver(env, send = (...args) => fetch(...args)) {
  const now = Date.now();
  const candidates = await env.DB.prepare('SELECT uid,card_id,todo_id FROM reminders WHERE due_at<=? AND lease_until<=? ORDER BY due_at LIMIT 3')
    .bind(now, now).all();
  for (const row of candidates.results) {
    const lease = crypto.randomUUID();
    const claimed = await env.DB.prepare('UPDATE reminders SET lease=?, lease_until=? WHERE uid=? AND card_id=? AND todo_id=? AND lease_until<=? RETURNING *')
      .bind(lease, Date.now() + 120000, row.uid, row.card_id, row.todo_id, Date.now()).first();
    if (!claimed) continue;
    const key = [row.uid, row.card_id, row.todo_id, lease];
    const remove = () => env.DB.prepare('DELETE FROM reminders WHERE uid=? AND card_id=? AND todo_id=? AND lease=?').bind(...key).run();
    try {
      if (Date.now() - claimed.due_at > 86400000) { await remove(); continue; }
      const subs = await env.DB.prepare('SELECT id,subscription FROM subscriptions WHERE uid=?').bind(row.uid).all();
      const sent = new Set(JSON.parse(claimed.sent_ids));
      let retry = subs.results.length === 0;
      let accepted = 0;
      for (const sub of subs.results) {
        if (sent.has(sub.id)) continue;
        try {
          const subscription = JSON.parse(sub.subscription);
          if (!allowedEndpoint(subscription.endpoint)) continue;
          const payload = await buildPushPayload({
            data: JSON.stringify({ type: 'mindcards-reminder', text: claimed.text, ...(claimed.item_kind === 'task' ? { taskId: row.card_id } : { cardId: row.card_id }),
              workspaceId: claimed.workspace_id, tag: row.card_id + '_' + row.todo_id }),
            options: { ttl: 3600, urgency: 'high' },
          }, subscription, { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY });
          const result = await send(subscription.endpoint, { ...payload, redirect: 'manual' });
          if (result.ok) {
            sent.add(sub.id);
            accepted += 1;
            await env.DB.prepare('UPDATE reminders SET sent_ids=? WHERE uid=? AND card_id=? AND todo_id=? AND lease=?')
              .bind(JSON.stringify([...sent]), ...key).run();
          } else if (result.status === 404 || result.status === 410) {
            await env.DB.prepare('DELETE FROM subscriptions WHERE uid=? AND id=?').bind(row.uid, sub.id).run();
          } else {
            console.error('Push provider rejected request', result.status);
            retry = true;
          }
        } catch (error) { console.error('Push failed', error.message); retry = true; }
      }
      if (accepted) console.log('Push accepted by provider', { devices: accepted });
      if (!subs.results.length) console.warn('No push subscriptions for reminder');
      if (!retry) await remove();
      else await env.DB.prepare('UPDATE reminders SET lease=NULL, lease_until=? WHERE uid=? AND card_id=? AND todo_id=? AND lease=?')
        .bind(Date.now() + 60000, ...key).run();
    } catch (error) { console.error('Reminder failed', error.message); }
  }
}

export default {
  fetch: handle,
  scheduled(_event, env, ctx) { ctx.waitUntil(deliver(env)); },
};
