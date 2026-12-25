import JSZip from "jszip";
import { cats, example, type Data, type Doc, type Pet } from "./model";

const index = "Pawsport.json";
const safe = (s: string) =>
  s
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .slice(0, 60)
    .replace(/[ .]+$/g, "") || "Файл";
const format = "Pawsport/1";

export async function pack(data: Data, demo: boolean) {
  const zip = new JSZip();
  const created = new Date().toISOString();
  const pets = [];
  for (const [i, pet] of data.pets.entries()) {
    const folder = i + 1 + " " + safe(pet.name);
    const documents = [];
    for (const [j, doc] of pet.documents.entries()) {
      const file = doc.example ? await example(pet, doc) : doc.file;
      if (!file) throw new Error();
      const path = [
        folder,
        ...(doc.deletedAt ? ["Корзина"] : []),
        doc.category,
        doc.date +
          " " +
          (j + 1) +
          " " +
          safe(doc.title) +
          " — " +
          safe(file.name.slice(-60)),
      ].join("/");
      zip.file(path, file, { createFolders: false });
      documents.push({
        ...doc,
        file: {
          path,
          name: file.name,
          type: file.type,
          lastModified: file.lastModified,
          size: file.size,
        },
      });
    }
    pets.push({ ...pet, documents });
  }
  zip.file(
    index,
    JSON.stringify(
      {
        format,
        created,
        demo,
        pets,
        activePetId: data.activePetId,
        custom: data.custom,
      },
      null,
      2,
    ),
  );
  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
  const name =
    "Pawsport-" +
    (demo ? "demo-" : "") +
    created.replace(/[:.]/g, "-") +
    ".zip";
  return { created, file: new File([blob], name, { type: "application/zip" }) };
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("archive");
}
const text = (s: unknown) => typeof s === "string" && !!s.trim();
const photo = (s: unknown) =>
  typeof s === "string" &&
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
const day = (s: string) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);
const record = (v: unknown) =>
  !!v && typeof v === "object" && !Array.isArray(v);
const category = (s: string) => typeof s === "string" && Object.hasOwn(cats, s);
function strings(obj: object, required: string[], optional: string[]) {
  const fields = obj as Record<string, unknown>;
  check(required.every((k) => typeof fields[k] === "string"));
  check(
    optional.every(
      (k) => fields[k] === undefined || typeof fields[k] === "string",
    ),
  );
}

// Pawsport writes only STORE entries. Check bounds before JSZip verifies CRCs.
function checkZip(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const u32 = (i: number) => view.getUint32(i, true);
  const u16 = (i: number) => view.getUint16(i, true);
  const end = buffer.byteLength - 22;
  check(end > 0 && u32(end) === 0x06054b50 && u16(end + 20) === 0);
  let at = u32(end + 16),
    offset = 0;
  for (let n = 0; n < u16(end + 10); n++) {
    check(
      u32(at) === 0x02014b50 &&
        u16(at + 10) === 0 &&
        u32(at + 20) === u32(at + 24),
    );
    check(u32(at + 42) === offset && u32(offset) === 0x04034b50);
    offset += 30 + u16(offset + 26) + u16(offset + 28) + u32(at + 20);
    at += 46 + u16(at + 28) + u16(at + 30) + u16(at + 32);
  }
  check(at === end && offset === u32(end + 16));
}
export class WrongMode extends Error {}
export async function unpack(file: File, demo: boolean) {
  const bytes = await file.arrayBuffer();
  checkZip(bytes);
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const manifest = zip.file(index);
  check(manifest);
  const raw = JSON.parse(await manifest.async("string"), (key, value) => {
    check(!["__proto__", "constructor", "prototype", "encoded"].includes(key));
    return value;
  });
  check(
    raw.format === format &&
      typeof raw.demo === "boolean" &&
      typeof raw.created === "string" &&
      new Date(raw.created).toISOString() === raw.created,
  );
  if (raw.demo !== demo) throw new WrongMode();
  check(Array.isArray(raw.pets) && raw.pets.length && record(raw.custom));
  for (const [key, values] of Object.entries(raw.custom))
    check(category(key) && Array.isArray(values) && values.every(text));
  const ids = new Set<string>(),
    paths = new Set([index]);
  function unique(id: string) {
    check(text(id) && !ids.has(id));
    ids.add(id);
  }
  for (const p of raw.pets as Pet[]) {
    unique(p.id);
    strings(
      p,
      ["name", "species", "sex", "breed", "birthDate"],
      ["months", "estimatedOn", "conditions", "allergies"],
    );
    check(
      text(p.name) &&
        (!p.birthDate || day(p.birthDate)) &&
        (!p.estimatedOn || day(p.estimatedOn)) &&
        (!p.months || /^\d+$/.test(p.months)),
    );
    check(p.photo === null || photo(p.photo));
    check(
      p.otherPhotos === undefined ||
        (Array.isArray(p.otherPhotos) && p.otherPhotos.every(photo)),
    );
    check(p.hidePortrait === undefined || typeof p.hidePortrait === "boolean");
    check(Array.isArray(p.documents) && record(p.weightsKg));
    const range = p.weightRange;
    if (range != null)
      check(
        Array.isArray(range) &&
          range.length === 2 &&
          range.every((n) => Number.isFinite(n) && n > 0) &&
          range[0] <= range[1],
      );
    for (const [date, kg] of Object.entries(p.weightsKg))
      check(day(date) && Number.isFinite(kg) && kg > 0);
    for (const d of p.documents) {
      unique(d.id);
      strings(d, ["title", "subcategory", "clinic"], ["doctor", "comment"]);
      check(
        text(d.title) &&
          category(d.category) &&
          day(d.date) &&
          (d.deletedAt === undefined || day(d.deletedAt)),
      );
      check(
        (d.pinned === undefined || typeof d.pinned === "boolean") &&
          (d.example === undefined || (demo && d.example === true)),
      );
      const f = d.file as unknown as {
        path: string;
        name: string;
        type: string;
        size: number;
        lastModified: number;
      };
      check(
        f &&
          text(f.path) &&
          !paths.has(f.path) &&
          text(f.name) &&
          !/[\\/\0]/.test(f.name) &&
          typeof f.type === "string" &&
          Number.isSafeInteger(f.lastModified),
      );
      const entry = zip.file(f.path);
      check(entry && entry.unsafeOriginalName === f.path);
      paths.add(f.path);
      const blob = await entry.async("blob");
      check(blob.size === f.size);
      d.file = new File([blob], f.name, {
        type: f.type,
        lastModified: f.lastModified,
      });
    }
  }
  check(
    paths.size === Object.keys(zip.files).length &&
      raw.pets.some((p: Pet) => p.id === raw.activePetId),
  );
  const data: Data = {
    pets: raw.pets,
    custom: raw.custom,
    activePetId: raw.activePetId,
  };
  return { data, created: raw.created as string };
}

export function counts(data: Data) {
  const docs = data.pets.flatMap((p) => p.documents);
  return {
    pets: data.pets.length,
    docs: docs.length,
    trash: docs.filter((d) => d.deletedAt).length,
    weights: data.pets.reduce((n, p) => n + Object.keys(p.weightsKg).length, 0),
  };
}

export function merge(current: Data, incoming: Data) {
  const pets = [...current.pets],
    custom = { ...current.custom };
  let profiles = 0,
    documents = 0,
    weights = 0,
    sameName = 0;
  for (const pet of incoming.pets) {
    const i = pets.findIndex((p) => p.id === pet.id);
    if (i < 0) {
      if (
        current.pets.some(
          (p) => p.name.toLowerCase() === pet.name.toLowerCase(),
        )
      )
        sameName++;
      pets.push(pet);
      continue;
    }
    profiles++;
    const old = pets[i];
    const ids = new Set(old.documents.map((d) => d.id));
    const added = pet.documents.filter((d) => !ids.has(d.id));
    documents += pet.documents.length - added.length;
    weights += Object.keys(pet.weightsKg).filter((k) =>
      Object.hasOwn(old.weightsKg, k),
    ).length;
    pets[i] = {
      ...old,
      documents: [...old.documents, ...added],
      weightsKg: { ...pet.weightsKg, ...old.weightsKg },
    };
  }
  for (const [key, values] of Object.entries(incoming.custom))
    custom[key] = [...new Set([...(custom[key] || []), ...values])];
  return {
    data: {
      pets,
      custom,
      activePetId: current.activePetId || incoming.activePetId,
    },
    profiles,
    documents,
    weights,
    sameName,
  };
}
