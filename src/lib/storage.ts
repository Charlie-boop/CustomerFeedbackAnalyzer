import type { Analysis } from "@/lib/analysis/types";

const DB_NAME = "customer-feedback-analyzer";
const STORE = "analyses";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser doesn't support local storage of analyses."));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open browser storage."));
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? new Error("Browser storage request failed."));
      tx.onabort = () => reject(tx.error ?? new Error("Browser storage request was cancelled."));
    });
  } finally {
    db.close();
  }
}

export async function listAnalyses(): Promise<Analysis[]> {
  const all = await run<Analysis[]>("readonly", (s) => s.getAll() as IDBRequest<Analysis[]>);
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveAnalysis(analysis: Analysis): Promise<void> {
  await run("readwrite", (s) => s.put(analysis));
}

export async function deleteAnalysis(id: string): Promise<void> {
  await run("readwrite", (s) => s.delete(id));
}
