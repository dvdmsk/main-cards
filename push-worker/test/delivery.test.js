import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { deliver } from '../src/index.js';

function setup() {
  const receiver = createECDH('prime256v1'); receiver.generateKeys();
  const vapid = createECDH('prime256v1'); vapid.generateKeys();
  const privateKey = Buffer.concat([Buffer.alloc(32 - vapid.getPrivateKey().length), vapid.getPrivateKey()]).toString('base64url');
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/test',
    keys: { p256dh: receiver.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') },
  };
  const operations = [];
  const DB = { prepare(sql) {
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async all() {
        if (sql.startsWith('SELECT uid')) return { results: [{ uid: 'user', card_id: 'card', todo_id: 'todo' }] };
        return { results: [{ id: 'device', subscription: JSON.stringify(subscription) }] };
      },
      async first() {
        return { due_at: Date.now(), workspace_id: 'space', text: 'Test', sent_ids: '[]' };
      },
      async run() { operations.push({ sql, args }); return { success: true }; },
    };
  } };
  return { env: { DB, VAPID_SUBJECT: 'https://example.org', VAPID_PUBLIC_KEY: vapid.getPublicKey().toString('base64url'), VAPID_PRIVATE_KEY: privateKey }, operations };
}

test('sends encrypted push with Cloudflare-compatible redirect handling', async () => {
  const { env, operations } = setup();
  let called = false;
  await deliver(env, async (_endpoint, options) => {
    called = true;
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers['content-encoding'], 'aes128gcm');
    assert.equal(options.headers.urgency, 'high');
    assert.ok(options.body.byteLength > 0);
    return { ok: true, status: 201 };
  });
  assert.equal(called, true);
  assert.ok(operations.some(({ sql }) => sql.startsWith('DELETE FROM reminders')));
});

test('retries a provider failure', async () => {
  const { env, operations } = setup();
  await deliver(env, async () => ({ ok: false, status: 503 }));
  assert.ok(operations.some(({ sql }) => sql.includes('SET lease=NULL')));
  assert.ok(!operations.some(({ sql }) => sql.startsWith('DELETE FROM reminders')));
});
