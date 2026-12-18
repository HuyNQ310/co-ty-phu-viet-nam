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
      parsed.every((v) => Number.isInteger(v) && v >= 0 && v < 56)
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
  return { ...decodeLook(value), value };
}
/**
 * A look is 0-47 for the four mascots (kind + 4 * hat + 16 * mood) or 48-55
 * for the eight Vietnamese characters, whose outfit is fixed.
 */
export const VN_FIRST = 48;
export function decodeLook(value: number) {
  return value >= VN_FIRST
    ? { kind: 4 + value - VN_FIRST, hat: 0, mood: 0 }
    : {
        kind: value % 4,
        hat: Math.floor(value / 4) % 4,
        mood: Math.floor(value / 16),
      };
}
/** The same look with another character; mascots keep the hat and mood. */
export function withKind(value: number, kind: number) {
  if (kind >= 4) return VN_FIRST + kind - 4;
  const old = decodeLook(value);
  return kind + 4 * old.hat + 16 * old.mood;
}
export const skin = ["#ffd199", "#ffa649", "#fffbf0", "#ba7546"];
/** Skin and hair of the Vietnamese characters (kind 4 to 11). */
export const VN_LOOKS = [
  { skin: "#f1c08d", hair: "#2f2420" },
  { skin: "#d9a066", hair: "#2f2420" },
  { skin: "#ffd9b0", hair: "#3a2430" },
  { skin: "#cf8f5a", hair: "#2f2420" },
  { skin: "#e8b88a", hair: "#cfcfcf" },
  { skin: "#f6cba0", hair: "#4a2c24" },
  { skin: "#ffd9b0", hair: "#6b4a2a" },
  { skin: "#e9b283", hair: "#241c1c" },
];
export function characterNames(
  t: (fr: string, en: string, vi: string) => string,
) {
  return [
    t("Voyageur", "Traveller", "Du khách"),
    t("Chat", "Cat", "Mèo"),
    t("Lapin", "Rabbit", "Thỏ"),
    t("Ours", "Bear", "Gấu"),
    t("Vendeuse de riz gluant", "Sticky-rice seller", "Bà bán xôi"),
    t("Motard", "Moto driver", "Ông xe ôm"),
    t("Prêteuse", "Loan shark", "Cô chủ nợ"),
    t("Pote de comptoir", "Drinking buddy", "Anh thợ nhậu"),
    t("Chef de quartier", "Block warden", "Bác tổ trưởng"),
    t("Commère", "Gossip", "Chị dâu hóng"),
    t("Dandy", "Rich kid", "Cậu ấm"),
    t("Entremetteuse", "Matchmaker", "Dì Ba"),
  ];
}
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
  const vn = kind >= 4 ? kind - 4 : -1;
  const c = previewColor ?? PLAYER_COLORS[seat],
    fur = vn >= 0 ? VN_LOOKS[vn].skin : skin[kind],
    hair = vn >= 0 ? VN_LOOKS[vn].hair : "#492e29";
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
              <circle
                r={kind && vn < 0 ? 15 : 10}
                fill={kind && vn < 0 ? fur : hair}
              />
              <circle r="8" fill="#f7aa85" />
            </>
          )}
        </g>
      ))}
      <rect x="13" y="24" width="74" height="59" rx="28" fill={fur} />
      {kind === 0 && (
        <path
          d="M12 50Q7 15 47 15Q85 12 88 47L72 34 64 40 53 32Q40 46 12 50"
          fill={hair}
        />
      )}
      {kind > 0 && vn < 0 && (
        <ellipse cx="50" cy="67" rx="18" ry="13" fill="#ffe6bc" />
      )}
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
      {vn >= 0 && <VietnamGear vn={vn} color={c} />}
      {vn >= 0 && <VietnamProp vn={vn} hair={hair} />}
    </svg>
  );
}
/** The signature accessories of each Vietnamese character, in portrait space. */
function VietnamGear({ vn, color }: { vn: number; color: string }) {
  const glasses = (
    <g fill="#1d1a24" stroke="#1d1a24" strokeWidth="2">
      <rect x="27" y="48" width="20" height="12" rx="5" />
      <rect x="53" y="48" width="20" height="12" rx="5" />
      <path d="M47 53H53" fill="none" />
    </g>
  );
  switch (vn) {
    case 0:
      return (
        <>
          <path
            fill="#ffcf67"
            stroke="#aa571f"
            strokeWidth="2"
            d="M3 34L50 3 97 34Q52 42 3 34Z"
          />
          <path d="M30 80Q50 90 70 80L66 74Q50 82 34 74Z" fill="#d63a3a" />
        </>
      );
    case 1:
      return (
        <>
          <path
            d="M14 31Q16 6 50 6Q84 6 86 31Q50 38 14 31Z"
            fill="#6b7a3a"
            stroke="#3f4a21"
            strokeWidth="2"
          />
          <path
            d="M50 12L52 18 58 18 53 22 55 28 50 24 45 28 47 22 42 18 48 18Z"
            fill="#ffd83a"
          />
          <path
            d="M36 70Q50 66 64 70"
            stroke="#2b221f"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </>
      );
    case 2:
      return (
        <>
          <circle cx="50" cy="8" r="9" fill="#3a2430" />
          {glasses}
          <circle cx="15" cy="64" r="3.5" fill="#ffca42" />
          <circle cx="85" cy="64" r="3.5" fill="#ffca42" />
        </>
      );
    case 3:
      return (
        <>
          <path d="M14 30Q50 22 86 30L86 38Q50 30 14 38Z" fill="#d63a3a" />
          <circle cx="50" cy="63" r="4" fill="#f06a5a" />
        </>
      );
    case 4:
      return (
        <>
          <g fill="none" stroke="#c9a23a" strokeWidth="2.5">
            <circle cx="37" cy="54" r="9" />
            <circle cx="63" cy="54" r="9" />
            <path d="M46 54H54" />
          </g>
          <path
            d="M38 71Q50 67 62 71"
            stroke="#bdbdbd"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="78" y="82" width="12" height="18" rx="3" fill="#d63a3a" />
        </>
      );
    case 5:
      return (
        <>
          {[-22, 0, 22].map((x) => (
            <rect
              key={x}
              x={42 + x}
              y="2"
              width="16"
              height="12"
              rx="6"
              fill="#ff9bc2"
            />
          ))}
          <circle cx="82" cy="20" r="8" fill="#ff7aa8" />
          <circle cx="82" cy="20" r="3" fill="#ffd83a" />
        </>
      );
    case 6:
      return (
        <>
          <path d="M15 33Q50 -4 85 33Z" fill={color} />
          <rect x="62" y="28" width="32" height="7" rx="3" fill={color} />
          {glasses}
          <path
            d="M34 80Q50 94 66 80"
            stroke="#ffca42"
            strokeWidth="3"
            fill="none"
          />
        </>
      );
    default:
      return (
        <>
          {[-34, -17, 0, 17, 34].map((x) => (
            <circle
              key={x}
              cx={50 + x}
              cy={14 + Math.abs(x) * 0.45}
              r="9"
              fill="#241c1c"
            />
          ))}
          <circle cx="78" cy="16" r="7" fill="#ff7aa8" />
          <path
            d="M44 70Q50 74 56 70"
            stroke="#d62c4a"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </>
      );
  }
}
/** Eyebrows and the joke prop each character holds, in portrait space. */
function VietnamProp({ vn, hair }: { vn: number; hair: string }) {
  const tilt = [4, -5, 2, 6, -2, -4, 7, -3][vn];
  return (
    <>
      <g stroke={hair} strokeWidth="3" strokeLinecap="round">
        <path d={`M35 ${44 - tilt}L46 ${44 + tilt}`} />
        <path d={`M54 ${44 + tilt}L65 ${44 - tilt}`} />
      </g>
      <g transform="translate(70 76)">
        {vn === 0 && (
          <>
            <path d="M0 8H22L19 20H3Z" fill="#9a5b2e" />
            <path d="M1 8Q11 -4 21 8Z" fill="#fffdf2" />
          </>
        )}
        {vn === 1 && (
          <>
            <path d="M0 18Q11 0 22 18Z" fill="#2f7d4f" />
            <rect x="-1" y="17" width="24" height="4" rx="2" fill="#244f33" />
          </>
        )}
        {vn === 2 && (
          <>
            <rect
              x="2"
              y="2"
              width="18"
              height="22"
              rx="2"
              fill="#a2262e"
              transform="rotate(10 11 13)"
            />
            <rect
              x="6"
              y="9"
              width="10"
              height="3"
              fill="#ffca42"
              transform="rotate(10 11 13)"
            />
          </>
        )}
        {vn === 3 && (
          <>
            <rect x="2" y="6" width="16" height="18" rx="3" fill="#f0b030" />
            <path d="M0 8Q10 -2 20 8Z" fill="#fff" />
            <path
              d="M18 11Q27 11 26 18Q25 22 18 21"
              fill="none"
              stroke="#f0b030"
              strokeWidth="3"
            />
          </>
        )}
        {vn === 4 && (
          <>
            <path d="M0 8L22 -2 22 22 0 14Z" fill="#d63a3a" />
            <rect x="-6" y="8" width="8" height="6" fill="#444" />
          </>
        )}
        {vn === 5 && (
          <>
            <rect x="4" y="0" width="14" height="24" rx="3" fill="#2b2b3a" />
            <rect x="6" y="3" width="10" height="17" rx="1" fill="#79deff" />
          </>
        )}
        {vn === 6 &&
          [0, 1, 2, 3].map((n) => (
            <ellipse
              key={n}
              cx="11"
              cy={20 - n * 5}
              rx="10"
              ry="3.5"
              fill="#ffca42"
              stroke="#b8862a"
              strokeWidth="1"
            />
          ))}
        {vn === 7 && (
          <>
            <circle
              cx="11"
              cy="8"
              r="11"
              fill="#ff9bb8"
              stroke="#d4577d"
              strokeWidth="1.5"
            />
            <rect x="9" y="16" width="4" height="12" fill="#9a5b2e" />
          </>
        )}
      </g>
    </>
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
    [t("Personnage", "Character", "Nhân vật"), characterNames(t), kind, 1],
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
                disabled={kind >= 4 && weight > 1}
                onChange={(e) =>
                  save(
                    weight === 1
                      ? withKind(look.value, Number(e.target.value))
                      : look.value +
                          (Number(e.target.value) - current) * weight,
                  )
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
          save((look.value + 1 + Math.floor(Math.random() * 55)) % 56)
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
