import "client-only";

export const EDITOR_HISTORY_LIMIT = 50;

export type EditorHistoryEntry<T> = {
  value: T;
  key: string;
};

export type EditorHistoryTimeline<T> = {
  version: 1;
  current: EditorHistoryEntry<T>;
  undo: T[];
  redo: T[];
  updatedAt: number;
};

type StoredEditorHistory<T> = EditorHistoryTimeline<T> & {
  resumeId: string;
};

const DATABASE_NAME = "folio-editor";
const DATABASE_VERSION = 1;
const STORE_NAME = "resume-history";

let databasePromise: Promise<IDBDatabase> | null = null;
const writeQueues = new Map<string, Promise<void>>();

const requestResult = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const transactionComplete = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });

const openDatabase = () => {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "resumeId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return databasePromise;
};

/** Load one resume's last local editing timeline. A blocked store is optional. */
export async function readEditorHistory<T>(resumeId: string): Promise<EditorHistoryTimeline<T> | null> {
  const pendingWrite = writeQueues.get(resumeId);
  if (pendingWrite) await pendingWrite;
  try {
    const database = await openDatabase();
    const transaction = database.transaction(STORE_NAME, "readonly");
    const stored = await requestResult(
      transaction.objectStore(STORE_NAME).get(resumeId) as IDBRequest<StoredEditorHistory<T> | undefined>,
    );
    return stored ? {
      version: stored.version,
      current: stored.current,
      undo: stored.undo,
      redo: stored.redo,
      updatedAt: stored.updatedAt,
    } : null;
  } catch {
    return null;
  }
}

/** Serialize writes per resume so rapid edits cannot let an older snapshot win. */
export function writeEditorHistory<T>(resumeId: string, timeline: EditorHistoryTimeline<T>): Promise<void> {
  const stored = structuredClone({ resumeId, ...timeline }) as StoredEditorHistory<T>;
  const previous = writeQueues.get(resumeId) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(stored);
      await transactionComplete(transaction);
    })
    // History persistence is an enhancement; editing must remain usable if a
    // private browser session or storage policy blocks IndexedDB.
    .catch(() => undefined);
  writeQueues.set(resumeId, next);
  void next.then(() => {
    if (writeQueues.get(resumeId) === next) writeQueues.delete(resumeId);
  });
  return next;
}
