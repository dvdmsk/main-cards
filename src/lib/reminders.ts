import { auth } from './firebase';

export function reminderId(cardId: string, todoId: string) {
  return cardId + '_' + todoId;
}

function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

let audio: AudioContext | undefined;
export function unlockReminderSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
  } catch { /* Audio is unavailable */ }
}

export function playReminderSound() {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  for (const [offset, frequency] of [[0, 740], [0.18, 980]]) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
    tone.connect(gain).connect(audio.destination);
    tone.start(now + offset);
    tone.stop(now + offset + 0.17);
  }
}

export async function pushRequest(path: string, method = 'GET', data?: unknown) {
  const base = import.meta.env.VITE_PUSH_API_URL?.replace(/\/$/, '');
  const user = auth?.currentUser;
  if (!base) throw new Error('Push ще не налаштовано. Потрібен VITE_PUSH_API_URL.');
  if (!user) throw new Error('Увійди через Google.');
  const token = await user.getIdToken();
  const response = await fetch(base + path, {
    method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Не вдалося зв’язатися із сервером нагадувань (' + response.status + ').');
  return response.json();
}

async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  if (!window.isSecureContext) throw new Error('Сповіщення потребують HTTPS.');
  let registration: ServiceWorkerRegistration;
  try {
    const workerUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    registration = await navigator.serviceWorker.register(workerUrl, { scope: '/', updateViaCache: 'none' });
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error('Не вдалося запустити сервіс сповіщень. Перевір налаштування браузера. ' + detail);
  }
  if (registration.active?.state === 'activated') return registration;
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker) throw new Error('Браузер не зміг встановити сервіс сповіщень.');
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); worker.removeEventListener('statechange', check); };
    const check = () => {
      if (worker.state === 'activated') { cleanup(); resolve(); }
      else if (worker.state === 'redundant') {
        cleanup(); reject(new Error('Встановлення сервісу сповіщень не вдалося. Спробуй оновити сторінку.'));
      } else if (worker.state === 'installed' && registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    };
    const timer = setTimeout(() => {
      cleanup(); reject(new Error('Браузер не активував сервіс сповіщень. Закрий інші вкладки MindCards і спробуй ще раз.'));
    }, 30000);
    worker.addEventListener('statechange', check);
    check();
  });
  return registration;
}

export async function registerPush(userId: string) {
  if (!auth?.currentUser || auth.currentUser.uid !== userId) throw new Error('Увійди через Google.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Цей браузер не підтримує push. На iPhone відкрий встановлений на екран додаток.');
  }
  const key = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY;
  if (!key) throw new Error('Push ще не налаштовано. Потрібен VITE_WEB_PUSH_PUBLIC_KEY.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Дозволь сповіщення в налаштуваннях браузера.');
  const registration = await getPushRegistration();
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(key) });
  await pushRequest('/subscriptions', 'POST', subscription.toJSON());
}

const reminderCache = new Map<string, { expires: number; value: Promise<Record<string, number>> }>();
function reminderCacheKey(cardId: string) { return (auth?.currentUser?.uid ?? '') + ':' + cardId; }
function invalidateReminders(cardId: string) { reminderCache.delete(reminderCacheKey(cardId)); }

export async function saveReminder(
  userId: string,
  cardId: string,
  workspaceId: string,
  todoId: string,
  dueAt: number,
  text: string,
  targetUid?: string | null,
  itemKind: 'card' | 'task' = 'card',
) {
  if (!Number.isFinite(dueAt) || dueAt <= Date.now()) throw new Error('Вибери майбутню дату й час.');
  await registerPush(userId);
  await pushRequest('/reminders/' + encodeURIComponent(cardId) + '/' + encodeURIComponent(todoId), 'PUT', {
    workspaceId,
    dueAt,
    text: text.slice(0, 500),
    targetUid: targetUid || undefined,
    itemKind,
  });
}

export async function sendNudge(
  userId: string,
  targetUid: string,
  cardId: string,
  workspaceId: string,
  text: string,
  senderName: string,
): Promise<{ ok: boolean; sent?: number; reason?: string }> {
  if (!auth?.currentUser || auth.currentUser.uid !== userId) {
    throw new Error('Увійди через Google.');
  }
  return pushRequest('/nudge', 'POST', {
    targetUid,
    cardId,
    workspaceId,
    text: text.slice(0, 500),
    senderName: senderName.slice(0, 60),
  }) as Promise<{ ok: boolean; sent?: number; reason?: string }>;
}

export async function removeReminder(userId: string, cardId: string, todoId: string) {
  if (auth?.currentUser?.uid !== userId) return;
  await pushRequest('/reminders/' + encodeURIComponent(cardId) + '/' + encodeURIComponent(todoId), 'DELETE');
  invalidateReminders(cardId);
}

export async function removeCardReminders(cardId: string) {
  if (import.meta.env.VITE_PUSH_API_URL && auth?.currentUser) {
    await pushRequest('/reminders/' + encodeURIComponent(cardId), 'DELETE');
    invalidateReminders(cardId);
  }
}

export function loadReminders(cardId: string): Promise<Record<string, number>> {
  const key = reminderCacheKey(cardId);
  const cached = reminderCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  const value = pushRequest('/reminders/' + encodeURIComponent(cardId)).then((result) =>
    Object.fromEntries((result.reminders as { todo_id: string; due_at: number }[])
      .map((item) => [item.todo_id, item.due_at])),
  ).catch((error: unknown) => {
    if (reminderCache.get(key)?.value === value) reminderCache.delete(key);
    throw error;
  });
  if (reminderCache.size >= 100) reminderCache.delete(reminderCache.keys().next().value!);
  reminderCache.set(key, { expires: Date.now() + 60000, value });
  return value;
}

export function localDateTime(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

export async function unregisterPush(userId: string) {
  reminderCache.clear();
  if (auth?.currentUser?.uid !== userId || !('serviceWorker' in navigator)) return;
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
  ]);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  try {
    await Promise.race([
      pushRequest('/subscriptions', 'DELETE', { endpoint: subscription.endpoint }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } finally { await subscription.unsubscribe(); }
}

export async function sendTaskNudge(userId: string, targetUid: string, taskId: string, workspaceId: string, text: string) {
  if (auth?.currentUser?.uid !== userId) throw new Error('Увійди через Google.');
  return pushRequest('/nudge', 'POST', { targetUid, taskId, workspaceId, text: text.slice(0, 500) }) as Promise<{ ok: boolean; reason?: string }>;
}
