import { useState, useSyncExternalStore } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { PLAYER_COLORS } from "./board-display.js";
import ModelGallery from "./ModelGallery.js";
import "./PlayerAvatar.css";

const key = "polytour.style.v2";
let styles = [4, 1, 10, 15];
try {
  const stored = localStorage.getItem(key);
  const old = localStorage.getItem("polytour.characters.v1");
  if (stored) {
    const parsed = JSON.parse(stored);
    if (
      Array.isArray(parsed) &&
      parsed.length === 4 &&
      parsed.every((v) => Number.isInteger(v) && v >= 0 && v < 48)
    )
      styles = parsed;
  } else if (old && /^[0-3]{4}$/.test(old)) styles = old.split("").map(Number);
} catch {}
export function initialLooks() {
  return styles.slice();
}
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useCharacter(seat: Seat, synced?: number) {
  const local = useSyncExternalStore(
    subscribe,
    () => styles[seat] ?? seat,
    () => 0,
  );
  const value = synced ?? local;
  return {
    kind: value % 4,
    hat: Math.floor(value / 4) % 4,
    mood: Math.floor(value / 16),
    value,
  };
}
export const skin = ["#ffd199", "#ffa649", "#fffbf0", "#ba7546"];
export function Portrait({
  seat,
  previewColor,
  kind,
  hat,
  mood,
}: {
  seat: Seat;
  kind: number;
  hat: number;
  mood: number;
  previewColor?: string;
}) {
  const c = previewColor ?? PLAYER_COLORS[seat],
    fur = skin[kind];
  return (
    <svg aria-hidden="true" viewBox="0 0 100 104" width="100%" height="100%">
      <path fill={c} d="M10 104Q12 70 50 70T90 104Z" />
      <path fill="#ffdf88" d="M34 77L50 94 66 77Z" />
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${50 + 26 * s} 35) rotate(${s * 14})`}>
          {kind === 1 ? (
            <>
              <path fill={fur} d="M-15 5L0 -26Q5 -29 15 10Z" />
              <path fill="#f38a81" d="M-7 1L1 -17 8 3Z" />
            </>
          ) : kind === 2 ? (
            <>
              <ellipse cy="-9" rx="11" ry="24" fill={fur} />
              <ellipse cy="-10" rx="5" ry="17" fill="#ffb8b7" />
            </>
          ) : (
            <>
              <circle r={kind ? 15 : 10} fill={kind ? fur : "#492e29"} />
              <circle r="8" fill="#f7aa85" />
            </>
          )}
        </g>
      ))}
      <rect x="13" y="24" width="74" height="59" rx="28" fill={fur} />
      {kind === 0 && (
        <path
          d="M12 50Q7 15 47 15Q85 12 88 47L72 34 64 40 53 32Q40 46 12 50"
          fill="#492e29"
        />
      )}
      {kind > 0 && <ellipse cx="50" cy="67" rx="18" ry="13" fill="#ffe6bc" />}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${50 + s * 16} 54)`}>
          <ellipse cy="10" cx={s * 7} rx="6" ry="3" fill="#fa8077" />
          {mood === 2 || (mood === 1 && s === 1) ? (
            <path
              d="M-5 1Q0 -6 5 1"
              stroke="#272131"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <>
              <ellipse rx="4.3" ry="5.5" fill="#26212e" />
              <circle cx="1" cy="-2" r="1.7" fill="white" />
            </>
          )}
        </g>
      ))}
      {kind > 0 && <path d="M45 61Q50 58 55 61L50 66Z" fill="#522c24" />}
      <path
        d="M43 68Q50 76 57 68"
        fill={mood === 2 ? "#c3483e" : "none"}
        stroke="#63342c"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {hat === 1 && (
        <>
          <path
            fill="#ffcf67"
            stroke="#aa571f"
            strokeWidth="2"
            d="M3 34L50 5 97 34Q52 42 3 34Z"
          />
          <path
            fill="none"
            stroke="#cf8437"
            strokeWidth="2"
            d="M19 32L50 6 81 32M36 32L50 6 63 32"
          />
        </>
      )}
      {hat === 2 && (
        <path
          fill="#ffc730"
          stroke="#ba6d16"
          strokeWidth="2"
          d="M29 31L24 9 40 19 50 3 61 19 76 9 71 31Z"
        />
      )}
      {hat === 3 && (
        <>
          <path d="M17 35Q19 6 51 10Q80 10 84 35Z" fill={c} />
          <rect x="15" y="29" width="70" height="11" rx="5" fill={c} />
          <circle cx="50" cy="10" r="7" fill="#fff5ce" />
        </>
      )}
    </svg>
  );
}
export function CharacterPicker() {
  const { t } = useLocale();
  const [seat, setSeat] = useState<Seat>(0);
  const look = useCharacter(seat);
  const { kind, hat, mood } = look;
  function save(value: number) {
    styles[seat] = value;
    try {
      localStorage.setItem(key, JSON.stringify(styles));
    } catch {}
    for (const fn of listeners) fn();
  }
  const rows = [
    [
      t("Personnage", "Character", "Nhân vật"),
      [
        t("Voyageur", "Traveller", "Du khách"),
        t("Chat", "Cat", "Mèo"),
        t("Lapin", "Rabbit", "Thỏ"),
        t("Ours", "Bear", "Gấu"),
      ],
      kind,
      1,
    ],
    [
      t("Chapeau", "Headwear", "Phụ kiện"),
      [
        t("Aucun", "None", "Không mũ"),
        t("Nón lá", "Nón lá", "Nón lá"),
        t("Couronne", "Crown", "Vương miện"),
        t("Bonnet", "Beanie", "Mũ len"),
      ],
      hat,
      4,
    ],
    [
      t("Expression", "Expression", "Biểu cảm"),
      [
        t("Sourire", "Smile", "Mỉm cười"),
        t("Clin d’œil", "Wink", "Nháy mắt"),
        t("Rire", "Laugh", "Cười tít mắt"),
      ],
      mood,
      16,
    ],
  ] as const;
  return (
    <fieldset className="stylist">
      <legend>
        {t(
          "Personnages sur ce PC",
          "Characters on this PC",
          "Nhân vật trên máy này",
        )}
      </legend>
      <div className="seat-looks">
        {([0, 1, 2, 3] as const).map((i) => (
          <SeatChoice
            key={i}
            seat={i}
            selected={seat === i}
            pick={() => setSeat(i)}
          />
        ))}
      </div>
      <div className="style-body">
        <div
          className="style-face"
          style={{ background: `${PLAYER_COLORS[seat]}1a` }}
        >
          <Portrait seat={seat} {...look} />
        </div>
        <div>
          {rows.map(([label, options, current, weight]) => (
            <label key={label}>
              {label}
              <select
                value={current}
                onChange={(e) =>
                  save(look.value + (Number(e.target.value) - current) * weight)
                }
              >
                {options.map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="shuffle-style"
        onClick={() =>
          save((look.value + 1 + Math.floor(Math.random() * 47)) % 48)
        }
      >
        🎲 {t("Au hasard", "Randomize", "Phối ngẫu nhiên")}
      </button>
      <ModelGallery seat={seat} />
    </fieldset>
  );
}
function SeatChoice({
  seat,
  selected,
  pick,
}: {
  seat: Seat;
  selected: boolean;
  pick: () => void;
}) {
  const { t } = useLocale();
  const look = useCharacter(seat);
  const color = PLAYER_COLORS[seat];
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={pick}
      style={{
        borderColor: color,
        background: selected ? color : "white",
        color: selected ? "white" : color,
      }}
    >
      <span>
        <Portrait seat={seat} {...look} />
      </span>
      {t("Place", "Seat", "Ghế")} {seat + 1}
    </button>
  );
}
