import { useEffect, useState, useRef } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import {
  ArrowLeft,
  Download,
  Info,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Doc, Pet, t, example, download } from "./model";
GlobalWorkerOptions.workerSrc = URL.createObjectURL(
  new Blob([worker], { type: "text/javascript" }),
);
export default function Viewer({
  p,
  d,
  close,
  edit,
}: {
  p: Pet;
  d: Doc;
  close: () => void;
  edit: () => void;
}) {
  const [file, F] = useState<File>(),
    [src, S] = useState(""),
    [pdf, P] = useState<PDFDocumentProxy>(),
    [page, N] = useState(1),
    [zoom, Z] = useState(1),
    [hide, H] = useState(false),
    [error, E] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true,
      url = "",
      dispose = () => {};
    async function open() {
      const file = d.example ? await example(p, d) : d.file;
      if (!alive || !file) return;
      F(file);
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const data = await file.arrayBuffer();
        if (!alive) return;
        const task = getDocument({ data, useWasm: false });
        dispose = () => {
          void task.destroy();
        };
        const doc = await task.promise;
        if (alive) P(doc);
      } else if (
        /^image\/(png|jpeg|webp|gif|heic|heif|avif|bmp)$/i.test(file.type)
      ) {
        url = URL.createObjectURL(file);
        S(url);
      } else E(true);
    }
    open().catch(() => alive && E(true));
    return () => {
      alive = false;
      dispose();
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  useEffect(() => {
    if (!pdf) return;
    let active = true,
      cancel = () => {};
    pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!active) return;
        const el = canvas.current!,
          viewport = sheet.getViewport({
            scale: 1650 / sheet.getViewport({ scale: 1 }).width,
          });
        el.width = viewport.width;
        el.height = viewport.height;
        const render = sheet.render({ canvas: el, viewport });
        cancel = () => render.cancel();
        await render.promise;
      })
      .catch(() => active && E(true));
    return () => {
      active = false;
      cancel();
    };
  }, [pdf, page]);
  return (
    <section className="viewer" role="dialog" aria-label="Просмотр документа">
      <div className="paper" onClick={() => H(!hide)}>
        <div style={{ width: zoom * 100 + "%", maxWidth: zoom * 690 }}>
          {error ? (
            <div className="box">{t.document.noPreview}</div>
          ) : src ? (
            <img src={src} onError={() => E(true)} alt={d.title} />
          ) : pdf ? (
            <canvas key={page} ref={canvas} />
          ) : (
            "Открываем документ…"
          )}
        </div>
      </div>
      {(!hide || error) && (
        <>
          <div className="viewbar">
            <button aria-label="Назад" onClick={close}>
              <ArrowLeft />
            </button>
            <strong>{d.title}</strong>
            <button
              aria-label="Скачать оригинал"
              disabled={!file}
              onClick={() => file && download(file)}
            >
              <Download />
            </button>
            <button aria-label="О документе" onClick={edit}>
              <Info />
            </button>
          </div>
          {!error && (
            <div className="zoom">
              <button
                aria-label="Уменьшить"
                disabled={zoom <= 0.5}
                onClick={() => Z(zoom - 0.25)}
              >
                <Minus />
              </button>
              {zoom * 100}%
              <button
                aria-label="Увеличить"
                disabled={zoom >= 4}
                onClick={() => Z(zoom + 0.25)}
              >
                <Plus />
              </button>
              {pdf && (
                <>
                  <button
                    aria-label="Предыдущая страница"
                    disabled={page <= 1}
                    onClick={() => N(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  {page}/{pdf.numPages}
                  <button
                    aria-label="Следующая страница"
                    disabled={page >= pdf.numPages}
                    onClick={() => N(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
