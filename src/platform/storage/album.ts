import { storageCatalog } from './catalog';
const store = storageCatalog.album;

// Keep using existing originals on the same origin without copying large photo blobs.
async function openAlbum(): Promise<IDBDatabase> {
  const { legacy, name, version } = store;
  const databases = await indexedDB.databases?.().catch(() => []);
  const album = databases?.some((db) => db.name === legacy) ? legacy : name;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(album, version);
    req.addEventListener('upgradeneeded', () => {
      req.result.createObjectStore(store.metadata, { keyPath: 'id' });
      req.result.createObjectStore(store.originals);
    });
    let blocked = false;
    req.addEventListener('error', () => reject(req.error ?? new Error('Could not open album')));
    req.addEventListener('blocked', () => {
      blocked = true;
      reject(new Error('Album is busy'));
    });
    req.addEventListener('success', () => (blocked ? req.result.close() : resolve(req.result)));
  });
}

export async function albumTransaction<T>(
  write: boolean,
  run: (photos: IDBObjectStore, originals: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await openAlbum();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(
        [store.metadata, store.originals],
        write ? 'readwrite' : 'readonly',
      );
      tx.addEventListener('abort', () =>
        reject(tx.error ?? new Error('Album transaction aborted')),
      );
      let result: IDBRequest<T>;
      try {
        result = run(tx.objectStore(store.metadata), tx.objectStore(store.originals));
      } catch (error) {
        tx.abort();
        reject(error instanceof Error ? error : new Error('Album write failed', { cause: error }));
        return;
      }
      tx.addEventListener('complete', () => resolve(result.result));
    });
  } finally {
    db.close();
  }
}
