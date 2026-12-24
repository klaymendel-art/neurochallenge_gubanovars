import { createStore, del, get, set, update } from "idb-keyval";
import { asURL, blank, sample, type Data } from "./model";

const name =
  import.meta.env.MODE === "personal"
    ? "pawsport-v1"
    : "pawsport-demo-build-v1";
const db = createStore(name, "cards");
const key = (demo: boolean) => (demo ? "demo" : "personal");
const smallKey = (demo: boolean) => name + ":" + key(demo) + ":compact";
export const localFile = location.protocol === "file:";
export type StorageMode = "normal" | "temporary" | "compact";
export const temporaryNotice =
  "Изменения доступны только в этой вкладке до её закрытия или перезагрузки.";
export const compactNotice =
  "Включено ограниченное сохранение для этого файла. Для крупных документов может не хватить места.";

// Session storage only remembers the last screen. Its failure must not block the card.
export function lastMode() {
  try {
    return sessionStorage.getItem("pawsport-mode") === "demo";
  } catch {
    return false;
  }
}
export function remember(demo: boolean) {
  try {
    sessionStorage.setItem("pawsport-mode", key(demo));
  } catch {
    /* optional */
  }
}

// A local HTML file may have Web Storage but no IndexedDB.
// Only write the alternative copy after an explicit user action.
function compactCopy(demo: boolean) {
  if (!localFile) return null;
  try {
    return localStorage.getItem(smallKey(demo));
  } catch {
    return null;
  }
}
function decode(raw: string): Data {
  return JSON.parse(raw, (k, v) => {
    if (k !== "file" || !v?.encoded) return v;
    const bytes = Uint8Array.from(atob(v.encoded.split(",")[1]), (c) =>
      c.charCodeAt(0),
    );
    return new File([bytes], v.name, {
      type: v.type,
      lastModified: v.lastModified,
    });
  });
}
async function encode(data: Data) {
  const entries = data.pets
    .flatMap((p) => p.documents)
    .map((d) => d.file)
    .filter((f): f is File => !!f);
  const files = new Map<File, object>();
  for (const file of entries) {
    files.set(file, {
      encoded: await asURL(file),
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
    });
  }
  return JSON.stringify(data, (_, v) => (v instanceof File ? files.get(v) : v));
}
export async function connect(
  demo: boolean,
): Promise<{ mode: StorageMode; data?: Data }> {
  const raw = compactCopy(demo);
  if (raw !== null) return { mode: "compact", data: decode(raw) };
  let timer = 0;
  try {
    const data = await Promise.race([
      (async () => {
        const existing = await get<Data>(key(demo), db);
        // A read alone succeeds on some read-only stores.
        await del("__pawsport_probe__", db);
        return existing;
      })(),
      new Promise<never>((_, fail) => {
        timer = window.setTimeout(() => fail(new Error("timeout")), 3500);
      }),
    ]);
    return { mode: "normal", data };
  } finally {
    clearTimeout(timer);
  }
}
export class ExistingCard extends Error {}
export async function enable(demo: boolean, changes?: Data) {
  // persist() concerns eviction. Its result alone never establishes access.
  if (!localFile && navigator.storage?.persist) {
    try {
      await navigator.storage.persist();
    } catch {
      /* test the actual store below */
    }
  }
  let restored: Awaited<ReturnType<typeof connect>>;
  try {
    restored = await connect(demo);
  } catch (error) {
    if (!localFile || compactCopy(demo) !== null) throw error;
    const raw = await encode(changes ?? (demo ? sample() : blank));
    if (compactCopy(demo) !== null) throw new ExistingCard();
    localStorage.setItem(smallKey(demo), raw);
    if (localStorage.getItem(smallKey(demo)) !== raw)
      throw new Error("storage");
    return { mode: "compact" as const, data: changes };
  }
  if (changes) {
    if (restored.data) throw new ExistingCard();
    await update<Data>(
      key(demo),
      (current) => {
        if (current) throw new ExistingCard();
        return changes;
      },
      db,
    );
  }
  return restored;
}
export async function write(data: Data, demo: boolean, mode: StorageMode) {
  data.revision = crypto.randomUUID();
  if (mode === "compact")
    localStorage.setItem(smallKey(demo), await encode(data));
  if (mode === "normal") await set(key(demo), data, db);
}

// Keep the current card untouched if another tab saved while the preview was open.
export async function restoreCard(
  current: Data,
  incoming: Data,
  demo: boolean,
  mode: StorageMode,
) {
  const next = { ...incoming, revision: crypto.randomUUID() };
  function verify(stored?: Data) {
    if (stored?.revision !== current.revision) throw new ExistingCard();
    return next;
  }
  if (mode === "normal") await update<Data>(key(demo), verify, db);
  if (mode === "compact") {
    const encoded = await encode(next);
    const raw = compactCopy(demo);
    if (raw === null) throw new ExistingCard();
    verify(JSON.parse(raw));
    localStorage.setItem(smallKey(demo), encoded);
  }
  return next;
}

export function exportDate(demo: boolean, date?: string) {
  const k = name + ":" + key(demo) + ":lastExport";
  try {
    if (date) localStorage.setItem(k, date);
    return localStorage.getItem(k);
  } catch {
    return date || null;
  }
}
