export interface SharedFilePayload {
  name: string;
  type: string;
  blob: Blob;
}

export interface SharedPayload {
  title: string;
  text: string;
  url: string;
  files: SharedFilePayload[];
  receivedAt: number;
}

const SHARE_DB_NAME = 'mindcards-share-target';
const SHARE_STORE_NAME = 'inbox';
const SHARE_KEY = 'latest';

function openShareDb(): Promise<IDBDatabase> {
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

/**
 * Reads and deletes the latest payload saved by the Web Share Target service worker.
 */
export async function consumeSharedPayload(): Promise<SharedPayload | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openShareDb();
    const payload = await new Promise<SharedPayload | null>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SHARE_STORE_NAME);
      const getReq = store.get(SHARE_KEY);
      getReq.onsuccess = () => {
        const result = (getReq.result as SharedPayload | undefined) ?? null;
        if (result) store.delete(SHARE_KEY);
        resolve(result);
      };
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    return payload;
  } catch {
    return null;
  }
}
