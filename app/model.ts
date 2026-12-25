import demo from "../stage-2/context/demo-data.json";
import dict from "../stage-2/context/categories.json";
import texts from "../stage-2/context/texts.json";
export const t = texts;
export const cats: Record<string, string[]> = dict.categories;
export type Doc = {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  clinic: string;
  doctor?: string;
  comment?: string;
  date: string;
  pinned?: boolean;
  deletedAt?: string;
  file?: File;
  example?: boolean;
};
export type Pet = {
  id: string;
  name: string;
  breed: string;
  species: string;
  sex: string;
  birthDate: string;
  photo: string | null;
  otherPhotos?: string[];
  hidePortrait?: boolean;
  documents: Doc[];
  weightsKg: Record<string, number>;
  weightRange?: [number, number] | null;
  allergies?: string;
  conditions?: string;
  months?: string;
  estimatedOn?: string;
};
export type Data = {
  revision?: string;
  activePetId: string;
  pets: Pet[];
  custom: Record<string, string[]>;
};
export const blank: Data = { activePetId: "", pets: [], custom: {} };
export function demoRanges(data: Data): Data {
  const examples = demo.pets.map((p) => p.id);
  return {
    ...data,
    pets: data.pets.map((p) => {
      const index = examples.indexOf(p.id);
      if (index < 0 || p.weightRange !== undefined) return p;
      return { ...p, weightRange: index === 0 ? [8, 8.5] : [4.3, 4.7] };
    }),
  };
}
export function sample(): Data {
  const data = structuredClone(demo) as unknown as Data;
  data.custom = {};
  for (const pet of data.pets) for (const d of pet.documents) d.example = true;
  return data;
}
export const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
export const date = (s: string) =>
  new Date(s + "T12:00:00")
    .toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .replace(" г.", "");
export const month = (s: string) =>
  new Date(s + "T12:00:00")
    .toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
    .replace(" г.", "");
export function age(p: Pet) {
  const when = p.birthDate || p.estimatedOn;
  if (!when) return "";
  const now = new Date(),
    start = new Date(when + "T00:00:00");
  const n = Math.max(
    0,
    (now.getFullYear() - start.getFullYear()) * 12 +
      now.getMonth() -
      start.getMonth() -
      Number(now.getDate() < start.getDate()) +
      (p.birthDate ? 0 : Number(p.months || 0)),
  );
  const y = Math.floor(n / 12);
  return (
    (p.birthDate ? "" : "≈ ") +
    (y
      ? y +
        " " +
        (y % 100 >= 11 && y % 100 <= 14
          ? "лет"
          : y % 10 === 1
            ? "год"
            : [2, 3, 4].includes(y % 10)
              ? "года"
              : "лет")
      : n + " мес.")
  );
}
export function asURL(file: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(file);
  });
}
export function download(file: File) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(file);
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
// Generate synthetic demonstration sheets locally. Real attachments are never modified.
export function example(p: Pet, d: Doc): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1320;
  const c = canvas.getContext("2d")!;
  function line(v: string, y: number, size = 32, x = 74, color = "#322e2b") {
    c.fillStyle = color;
    c.font = "" + (size >= 38 ? "bold " : "") + size + "px Arial";
    c.fillText(v, x, y, 1000 - x);
  }
  c.fillStyle = "white";
  c.fillRect(0, 0, 1080, 1320);
  line("PAWSPORT     /     ДЕМО", 105, 34, 74, "#a6401b");
  line(d.clinic, 179, 38);
  line(d.title, 308, 52);
  line("Пациент", 415);
  line(p.name, 415, 34, 530);
  line("Дата", 485);
  line(date(d.date), 485, 34, 530);
  c.fillStyle = "#f8eee5";
  c.fillRect(65, 565, 950, 79);
  const lab = d.subcategory.includes("крови");
  line(lab ? "Показатель" : "Запись", 618, 30);
  line(lab ? "Значение" : "Сведения", 618, 30, 530);
  const rows = lab
    ? d.subcategory === "Биохимия крови"
      ? [
          ["Билирубин", "4,1 мкмоль/л"],
          ["Общий белок", "64 г/л"],
          ["Глюкоза", "5,2 ммоль/л"],
        ]
      : [
          ["Гемоглобин", "148 г/л"],
          ["Гематокрит", "44 %"],
          ["Тромбоциты", "275 × 10⁹/л"],
        ]
    : [
        ["Раздел", d.category],
        ["Тип", d.subcategory],
        ["Номер", d.id],
      ];
  rows.forEach(([a, b], i) => {
    line(a, 725 + i * 93);
    line(b, 725 + i * 93, 32, 530);
  });
  line("Вымышленный документ для демонстрации.", 1140, 30, 74, "#a6401b");
  line("Все данные условны.", 1190, 30);
  // This fixed-size demo sheet should not wait for an idle canvas encoding task.
  const png = atob(canvas.toDataURL("image/png").split(",")[1]);
  const bytes = Uint8Array.from(png, (char) => char.charCodeAt(0));
  return Promise.resolve(
    new File([bytes], d.title + ".png", { type: "image/png" }),
  );
}
