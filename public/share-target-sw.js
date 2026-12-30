const SHARE_DB_NAME = 'mindcards-share-target';
const SHARE_STORE_NAME = 'inbox';
const SHARE_KEY = 'latest';

function openShareDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveSharedPayload(payload) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
    tx.objectStore(SHARE_STORE_NAME).put(payload, SHARE_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.pathname !== '/share-target') return;

  event.respondWith((async () => {
    try {
      const formData = await event.request.formData();
      const title = String(formData.get('title') || '').trim();
      const text = String(formData.get('text') || '').trim();
      const sharedUrl = String(formData.get('url') || '').trim();
      const rawFiles = formData.getAll('files');
      const files = [];
      for (const entry of rawFiles) {
        if (entry && typeof entry !== 'string' && entry.size > 0) {
          files.push({
            name: entry.name || 'shared-file',
            type: entry.type || 'application/octet-stream',
            blob: entry,
          });
        }
      }
      await saveSharedPayload({
        title,
        text,
        url: sharedUrl,
        files,
        receivedAt: Date.now(),
      });
    } catch {
      // Redirect even if storage fails so the user still lands in the app
    }
    return Response.redirect('/?shared=1', 303);
  })());
});
