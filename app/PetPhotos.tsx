import { ask } from "./confirm";
import { useRef, useState } from "react";
import { Cat, Dog, PawPrint, Check, Plus, Trash2 } from "lucide-react";
import { type Pet, asURL } from "./model";

function portrait(p: Pet) {
  if (p.hidePortrait) return "";
  if (p.id === "busya") return "portrait cat";
  if (p.id === "richie" && import.meta.env.MODE !== "personal")
    return "portrait corgi";
  return "";
}
export function Avatar({ p }: { p: Pet }) {
  const Icon =
    p.species === "Кошка" ? Cat : p.species === "Собака" ? Dog : PawPrint;
  return (
    <span className={"avatar " + (p.photo ? "" : portrait(p))}>
      {p.photo ? <img src={p.photo} alt="" /> : <Icon />}
    </span>
  );
}

// Keep small avatar files as supplied. Bound the size of large camera photos
// because the compact browser store also contains the rest of the card.
async function loadPhoto(f: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(f.type))
    throw new Error();
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = Math.max(img.naturalWidth, img.naturalHeight);
    if (size <= 960 && f.size < 450000) return asURL(f);
    const scale = Math.min(1, 960 / size);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PetPhotos({
  p,
  change,
  reading,
  setReading,
}: {
  p: Pet;
  change: (patch: Partial<Pet>) => void;
  reading: boolean;
  setReading: (reading: boolean) => void;
}) {
  const [images, setImages] = useState<(string | null)[]>(() => [
    ...new Set([...(p.photo ? [p.photo] : []), ...(p.otherPhotos || [])]),
    ...(portrait(p) ? [null] : []),
  ]);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  function choose(list: (string | null)[], photo: string | null) {
    setImages(list);
    change({
      photo,
      otherPhotos: list.filter((s): s is string => s !== null && s !== photo),
      hidePortrait: p.hidePortrait || (!!portrait(p) && !list.includes(null)),
    });
  }
  async function add(files: File[]) {
    if (!files.length) return;
    setReading(true);
    setError("");
    const next = [...images];
    let failed = false;
    try {
      for (const file of files) {
        try {
          const value = await loadPhoto(file);
          if (!next.includes(value)) next.push(value);
        } catch {
          failed = true;
        }
      }
      if (next.length > images.length) choose(next, next[images.length]);
      if (failed)
        setError(
          "Не удалось открыть фото. Выберите изображение JPEG, PNG или WebP.",
        );
      else if (next.length === images.length)
        setError("Эти фото уже есть в галерее.");
    } finally {
      setReading(false);
    }
  }
  return (
    <section className="gallery" aria-label="Фото питомца">
      <div className="gallery-head">
        <Avatar p={p} />
        <div>
          <strong>{images.length ? "Главное фото" : "Фото питомца"}</strong>
          <button
            type="button"
            className="accent"
            disabled={reading}
            onClick={() => input.current?.click()}
          >
            <Plus size={16} />
            Добавить фото
          </button>
          <input
            ref={input}
            hidden
            multiple
            aria-label="Фото питомца"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={reading}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              void add(files);
            }}
          />
        </div>
      </div>
      {images.length > 0 && (
        <>
          <div className="thumbnails">
            {images.map((photo, index) => (
              <div className="thumbnail" key={index}>
                <button
                  type="button"
                  disabled={reading}
                  aria-pressed={p.photo === photo}
                  aria-label={"Выбрать фото " + (index + 1)}
                  onClick={() => choose(images, photo)}
                >
                  <Avatar p={{ ...p, photo }} />
                  {p.photo === photo && <Check size={16} />}
                </button>
                <button
                  type="button"
                  disabled={reading}
                  title="Убрать из галереи"
                  aria-label={"Удалить фото " + (index + 1)}
                  onClick={async () => {
                    if (
                      !(await ask(
                        "Убрать фото из профиля?",
                        "Исходный файл останется на устройстве.",
                        "Убрать фото",
                      ))
                    )
                      return;
                    const rest = images.filter((s) => s !== photo);
                    choose(
                      rest,
                      p.photo === photo ? (rest[0] ?? null) : p.photo,
                    );
                    setError("");
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <small>Выберите главное фото и нажмите «Сохранить изменения».</small>
        </>
      )}
      {reading && <small role="status">Загружаем фото…</small>}
      {error && (
        <small className="danger" role="alert">
          {error}
        </small>
      )}
    </section>
  );
}
