import { ask } from "./confirm";
import { useState } from "react";
import { ChartLine } from "lucide-react";
import { Required } from "./forms";
import { today, type Pet } from "./model";

type Rows = [string, number][];
export const kg = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 3 }) + " кг";
export const numericDate = (s: string) => s.split("-").reverse().join(".");
const delta = (n: number) =>
  Math.abs(n) < 0.0005
    ? "Без изменений"
    : (n > 0 ? "+" : "−") + kg(Math.abs(n));
const bounds = {
  type: "number",
  min: "0.001",
  step: "0.001",
  required: true,
  inputMode: "decimal",
} as const;

function Trend({ rows, range }: { rows: Rows; range: Pet["weightRange"] }) {
  const first = rows[rows.length - 1][0],
    last = rows[0][0];
  const values = rows.map((r) => r[1]).concat(range || []);
  const min = Math.min(...values),
    max = Math.max(...values);
  const target = Math.max((max - min) / 4, min === max ? 0.1 : 0.001);
  const unit = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 5, 10].find((n) => n * unit >= target) ?? 10) * unit;
  const start = Math.max(
    0,
    Math.floor(min / step + 1e-8) - Number(min === max),
  );
  const end = Math.max(start + 2, Math.ceil(max / step - 1e-8));
  const low = start * step,
    high = end * step;
  const ticks = Array.from(
    { length: end - start + 1 },
    (_, i) => (start + i) * step,
  );
  const x = (s: string) =>
    52 +
    (258 * (Date.parse(s) - Date.parse(first))) /
      (Date.parse(last) - Date.parse(first));
  const y = (n: number) => 12 + (112 * (high - n)) / (high - low);
  return (
    <div className="trend">
      <svg
        viewBox="0 0 320 154"
        role="img"
        aria-label={
          "Вес с " +
          numericDate(first) +
          " по " +
          numericDate(last) +
          ", в килограммах"
        }
      >
        {range && (
          <rect
            x="52"
            width="258"
            y={y(range[1])}
            height={Math.max(1, y(range[0]) - y(range[1]))}
            fill="#dde8d9"
          />
        )}
        {ticks.map((n) => (
          <g key={n}>
            <text x="44" y={y(n) + 4} textAnchor="end">
              {Number(n.toFixed(3)).toLocaleString("ru-RU")}
            </text>
            <line
              x1="52"
              x2="310"
              y1={y(n)}
              y2={y(n)}
              stroke="#dfd6ce"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          </g>
        ))}
        <polyline
          fill="none"
          stroke="#a6401b"
          strokeWidth="2.5"
          points={rows.map(([s, n]) => x(s) + "," + y(n)).join(" ")}
        />
        {rows.map(([s, n], i) => (
          <circle
            key={s}
            cx={x(s)}
            cy={y(n)}
            r={i === 0 ? 5 : 3.6}
            fill="#a6401b"
            stroke="white"
            strokeWidth="1.5"
          >
            <title>{numericDate(s) + ", " + kg(n)}</title>
          </circle>
        ))}
        <text x="52" y="146">
          {numericDate(first)}
        </text>
        <text x="310" y="146" textAnchor="end">
          {numericDate(last)}
        </text>
      </svg>
      {range && <small>Зелёная полоса показывает ваш диапазон.</small>}
    </div>
  );
}

export function WeightPanel({
  pet,
  rows,
  save,
  close,
}: {
  pet: Pet;
  rows: Rows;
  save: (p: Pet) => Promise<boolean>;
  close: () => void;
}) {
  const [chart, showChart] = useState(false);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [latest, prior] = rows,
    range = pet.weightRange;
  async function submit(next: Pet, done: () => void) {
    if (busy) return;
    setBusy(true);
    try {
      if (await save(next)) done();
    } finally {
      setBusy(false);
    }
  }
  function setRange(weightRange: Pet["weightRange"]) {
    void submit({ ...pet, weightRange }, () => setEdit(false));
  }
  return (
    <div className="weigh">
      <section className="latest">
        {latest && (
          <>
            <small>Последнее измерение от {numericDate(latest[0])}</small>
            <strong>{kg(latest[1])}</strong>
            {prior && (
              <small>
                {delta(latest[1] - prior[1])} с {numericDate(prior[0])}
              </small>
            )}
          </>
        )}
        {range && (
          <>
            <div>
              Ваш диапазон от {kg(range[0])} до {kg(range[1])}
            </div>
            {latest && (
              <b>
                {latest[1] < range[0]
                  ? "Ниже диапазона на " + kg(range[0] - latest[1])
                  : latest[1] > range[1]
                    ? "Выше диапазона на " + kg(latest[1] - range[1])
                    : "В пределах диапазона"}
              </b>
            )}
          </>
        )}
        {!edit && (
          <button className="accent" onClick={() => setEdit(true)}>
            {range ? "Изменить диапазон" : "Задать диапазон веса"}
          </button>
        )}
        {edit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const lo = Number(f.get("low")),
                hi = Number(f.get("high"));
              if (hi < lo) {
                const field =
                  e.currentTarget.querySelector<HTMLInputElement>(
                    "[name=high]",
                  )!;
                field.setCustomValidity(
                  "Верхняя граница не может быть меньше нижней.",
                );
                field.reportValidity();
                return;
              }
              setRange([lo, hi]);
            }}
            onInput={(e) =>
              e.currentTarget
                .querySelector<HTMLInputElement>("[name=high]")!
                .setCustomValidity("")
            }
          >
            <small>
              Укажите ориентир для питомца. Его можно изменить в любой момент.
            </small>
            <div className="measure">
              <label>
                От, кг
                <Required />
                <input {...bounds} name="low" defaultValue={range?.[0]} />
              </label>
              <label>
                До, кг
                <Required />
                <input {...bounds} name="high" defaultValue={range?.[1]} />
              </label>
            </div>
            <button className="secondary" disabled={busy}>
              Сохранить диапазон
            </button>
            <div className="flex">
              <button type="button" onClick={() => setEdit(false)}>
                Отмена
              </button>
              {range && (
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => setRange(null)}
                >
                  Убрать диапазон
                </button>
              )}
            </div>
          </form>
        )}
      </section>
      {prior && (
        <>
          <button
            className="secondary"
            aria-expanded={chart}
            onClick={() => showChart(!chart)}
          >
            <ChartLine size={19} />
            {chart ? "Скрыть график" : "Динамика веса"}
          </button>
          {chart && <Trend rows={rows} range={range} />}
        </>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            day = String(f.get("date"));
          if (
            pet.weightsKg[day] &&
            !(await ask(
              "Заменить измерение за " + numericDate(day) + "?",
              "Вместо " +
                kg(pet.weightsKg[day]) +
                " в истории будет " +
                kg(Number(f.get("kg"))) +
                ".",
              "Заменить вес",
            ))
          )
            return;
          void submit(
            {
              ...pet,
              weightsKg: { ...pet.weightsKg, [day]: Number(f.get("kg")) },
            },
            close,
          );
        }}
      >
        <div className="measure">
          <label>
            Вес, кг
            <Required />
            <input {...bounds} name="kg" />
          </label>
          <label>
            Дата измерения
            <Required />
            <input
              type="date"
              name="date"
              required
              defaultValue={today()}
              max={today()}
            />
          </label>
        </div>
        <button className="primary" disabled={busy}>
          Обновить вес
        </button>
      </form>
      {latest && (
        <section>
          <h3>История измерений</h3>
          <small>Сначала новые. Изменение к предыдущему измерению.</small>
          {rows.map(([s, n], i) => (
            <div className="measurement" key={s}>
              <time dateTime={s}>{numericDate(s)}</time>
              <strong>{kg(n)}</strong>
              <small>
                {rows[i + 1] ? delta(n - rows[i + 1][1]) : "Первое"}
              </small>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
