self.addEventListener('push', (event) => {
  let payload;
  try { payload = event.data.json(); } catch { return; }
  if (!payload || payload.type !== 'mindcards-reminder') return;
  event.waitUntil((async () => {
    await self.registration.showNotification('MindCards · Нагадування', {
      body: payload.text || 'Час виконати задачу',
      icon: '/icons/mindcards-192.png',
      badge: '/icons/notification-badge.png',
      tag: payload.tag,
      data: { cardId: payload.cardId, taskId: payload.taskId, workspaceId: payload.workspaceId },
    });
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.visibilityState === 'visible') client.postMessage({ type: 'mindcards-reminder' });
    }
  })());
});
self.addEventListener('notificationclick', (event) => {
  if (!event.notification.data?.cardId && !event.notification.data?.taskId) return;
  event.notification.close();
  const { cardId, taskId, workspaceId } = event.notification.data;
  const url = new URL('/', self.location.origin);
  if (cardId) url.searchParams.set('reminderCard', cardId);
  else url.searchParams.set('task', taskId);
  url.searchParams.set('workspace', workspaceId);
  event.waitUntil(self.clients.openWindow(url.href));
});
