import { useId } from "react";
import type {
  AppearanceInput,
  SeatAppearance,
} from "../../shared/character.js";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "./board-display.js";
import { useLocalAppearance } from "./character-store.js";
import "./PlayerAvatar.css";

export const skin = ["#ffd199", "#ffa649", "#fffbf0", "#ba7546"];

export function useCharacter(seat: Seat) {
  const appearance = useLocalAppearance(seat);
  const value = appearance.classicId;
  return {
    kind: value % 4,
    hat: Math.floor(value / 4) % 4,
    mood: Math.floor(value / 16),
    value,
    appearance,
  };
}

export function Portrait({
  seat,
  appearance,
  faceSrc,
  kind: legacyKind,
  hat: legacyHat,
  mood: legacyMood,
}: {
  seat: Seat;
  appearance?: AppearanceInput | SeatAppearance;
  faceSrc?: string | null;
  kind?: number;
  hat?: number;
  mood?: number;
}) {
  const clipId = useId();
  const local = useLocalAppearance(seat);
  const resolved: AppearanceInput = appearance ?? {
    ...local,
    ...(legacyKind !== undefined ||
    legacyHat !== undefined ||
    legacyMood !== undefined
      ? {
          set: "classic" as const,
          classicId:
            (legacyKind ?? 0) +
            (legacyHat ?? 0) * 4 +
            Math.min(2, legacyMood ?? 0) * 16,
          showHeadgear: (legacyHat ?? 0) > 0,
        }
      : {}),
  };

  const c = PLAYER_COLORS[seat];
  const classicVal = resolved.classicId;
  const kind = legacyKind ?? classicVal % 4;
  const hat = legacyHat ?? Math.floor(classicVal / 4) % 4;
  const mood = legacyMood ?? Math.floor(classicVal / 16);
  const fur = skin[kind] ?? skin[0];

  const bodyScaleX = 0.88 + (resolved.build / 100 - 1) * 0.45;
  const bodyScaleY = 0.94 + (resolved.height / 100 - 1) * 0.28;
  const headScale = 0.92 + (resolved.headScale / 100 - 1) * 0.45;

  const hasPhoto = Boolean(faceSrc);

  return (
    <svg aria-hidden="true" viewBox="0 0 100 104" width="100%" height="100%">
      {hasPhoto && (
        <defs>
          <clipPath id={clipId}>
            <ellipse cx="50" cy="48" rx="33" ry="36" />
          </clipPath>
        </defs>
      )}

      {/* Scaled torso & outfit */}
      <g
        transform={`translate(50 104) scale(${bodyScaleX.toFixed(3)} ${bodyScaleY.toFixed(3)}) translate(-50 -104)`}
      >
        {resolved.set === "boss_baby" ? (
          <>
            <path fill="#1e222d" d="M10 104Q12 70 50 70T90 104Z" />
            <path fill="#ffffff" d="M36 72L50 96 64 72Z" />
            <path fill="#11131a" d="M47 75L53 75 52 98 50 102 48 98Z" />
            <rect x="76" y="86" width="15" height="12" rx="2" fill="#4f3322" />
          </>
        ) : resolved.set === "anya" ? (
          <>
            <path fill="#222633" d="M10 104Q13 70 50 70T90 104Z" />
            <path fill="#f7e07e" d="M22 79Q50 86 78 79L78 83Q50 90 22 83Z" />
            <path fill="#ffffff" d="M37 71L50 84 63 71Z" />
            <path fill="#d82b3f" d="M42 78L50 83 58 78 58 84 50 81 42 84Z" />
          </>
        ) : resolved.set === "naruto" ? (
          <>
            <path fill="#f36c21" d="M10 104Q12 70 50 70T90 104Z" />
            <path fill="#1e222e" d="M24 72Q50 75 76 72L72 86Q50 83 28 86Z" />
            <rect x="48" y="72" width="4" height="32" fill="#e5e7eb" />
          </>
        ) : resolved.set === "goku" ? (
          <>
            <path fill="#f4661b" d="M10 104Q12 70 50 70T90 104Z" />
            <path fill="#1d4ed8" d="M33 70L50 88 67 70Z" />
            <rect x="20" y="92" width="60" height="8" rx="3" fill="#1d4ed8" />
          </>
        ) : resolved.set === "luffy" ? (
          <>
            <path fill="#f6c499" d="M12 104Q14 70 50 70T88 104Z" />
            <path fill="#d92d2d" d="M10 104Q12 70 40 70L45 104Z" />
            <path fill="#d92d2d" d="M90 104Q88 70 60 70L55 104Z" />
            <rect x="18" y="93" width="64" height="8" rx="3" fill="#f6c431" />
          </>
        ) : resolved.set === "conan" ? (
          <>
            <path fill="#2456a4" d="M10 104Q12 70 50 70T90 104Z" />
            <path fill="#ffffff" d="M36 72L50 93 64 72Z" />
            <path fill="#e02828" d="M40 74L50 79 60 74 60 82 50 79 40 82Z" />
          </>
        ) : resolved.set === "doraemon" ? (
          <>
            <path fill="#1e90e8" d="M8 104Q10 68 50 68T92 104Z" />
            <ellipse cx="50" cy="94" rx="26" ry="18" fill="#ffffff" />
            <path fill="#e2e8f0" d="M33 93Q50 104 67 93Z" />
            <rect x="23" y="70" width="54" height="7" rx="3.5" fill="#e02828" />
            <circle cx="50" cy="77" r="6" fill="#ffd23f" />
          </>
        ) : (
          <>
            <path fill={c} d="M10 104Q12 70 50 70T90 104Z" />
            <path fill="#ffdf88" d="M34 77L50 94 66 77Z" />
          </>
        )}
      </g>

      {/* Scaled head group */}
      <g
        transform={`translate(50 52) scale(${headScale.toFixed(3)}) translate(-50 -52)`}
      >
        {hasPhoto && faceSrc ? (
          <image
            href={faceSrc}
            x="14"
            y="10"
            width="72"
            height="76"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        ) : resolved.set === "boss_baby" ? (
          <>
            <rect x="14" y="24" width="72" height="58" rx="29" fill="#ffe1c4" />
            <path
              d="M15 44Q24 16 54 19Q79 20 85 43Q69 27 50 32Q30 28 15 44Z"
              fill="#d4aa6a"
            />
            <circle cx="34" cy="54" r="4.5" fill="#2b5f8a" />
            <circle cx="66" cy="54" r="4.5" fill="#2b5f8a" />
            <circle cx="35" cy="52.5" r="1.6" fill="#fff" />
            <circle cx="67" cy="52.5" r="1.6" fill="#fff" />
            <path
              d="M42 68Q52 74 60 66"
              fill="none"
              stroke="#63342c"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "anya" ? (
          <>
            <path
              d="M12 52Q10 14 50 14Q90 14 88 52L84 74L16 74Z"
              fill="#f7a1b8"
            />
            <rect x="16" y="27" width="68" height="54" rx="26" fill="#ffe2c8" />
            <path
              d="M15 45Q22 18 50 18Q78 18 85 45L68 35 55 41 44 35 28 42Z"
              fill="#f7a1b8"
            />
            <circle cx="35" cy="53" r="5" fill="#2e8b57" />
            <circle cx="65" cy="53" r="5" fill="#2e8b57" />
            <circle cx="36" cy="51.5" r="1.7" fill="#fff" />
            <circle cx="66" cy="51.5" r="1.7" fill="#fff" />
            <path
              d="M44 67Q50 74 56 67"
              fill="none"
              stroke="#7a3b34"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "naruto" ? (
          <>
            <path
              d="M14 40L10 21L28 24L38 9L50 22L63 9L72 24L90 21L86 40Z"
              fill="#f8cf3b"
            />
            <rect x="15" y="26" width="70" height="56" rx="27" fill="#ffd9b3" />
            <circle cx="35" cy="53" r="4.5" fill="#2563eb" />
            <circle cx="65" cy="53" r="4.5" fill="#2563eb" />
            <circle cx="36" cy="51.5" r="1.6" fill="#fff" />
            <circle cx="66" cy="51.5" r="1.6" fill="#fff" />
            <path
              d="M21 57H30M21 62H30M70 57H79M70 62H79"
              stroke="#7c5b43"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M43 68Q50 75 57 68"
              fill="none"
              stroke="#6b342b"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "goku" ? (
          <>
            <path
              d="M12 46L6 24L25 27L34 8L50 22L67 7L75 27L94 24L88 46Z"
              fill="#14161e"
            />
            <rect x="15" y="26" width="70" height="56" rx="27" fill="#f7c598" />
            <circle cx="35" cy="53" r="4.5" fill="#14161e" />
            <circle cx="65" cy="53" r="4.5" fill="#14161e" />
            <circle cx="36" cy="51.5" r="1.6" fill="#fff" />
            <circle cx="66" cy="51.5" r="1.6" fill="#fff" />
            <path
              d="M43 68Q50 74 57 68"
              fill="none"
              stroke="#63342c"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "luffy" ? (
          <>
            <rect x="15" y="26" width="70" height="56" rx="27" fill="#f6c499" />
            <path
              d="M14 48Q16 17 50 17Q84 17 86 48L70 36 58 43 47 35 32 43Z"
              fill="#1a1c24"
            />
            <circle cx="35" cy="53" r="4.5" fill="#191c24" />
            <circle cx="65" cy="53" r="4.5" fill="#191c24" />
            <circle cx="36" cy="51.5" r="1.6" fill="#fff" />
            <circle cx="66" cy="51.5" r="1.6" fill="#fff" />
            <path d="M31 61L39 63" stroke="#8c2f2f" strokeWidth="2" />
            <path
              d="M39 67Q50 77 61 67"
              fill="none"
              stroke="#63342c"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "conan" ? (
          <>
            <rect x="15" y="26" width="70" height="56" rx="27" fill="#ffe0c4" />
            <path
              d="M14 47Q15 16 50 16Q85 16 86 47L70 35 55 41 42 35 28 42Z"
              fill="#593825"
            />
            <circle cx="35" cy="53" r="4.2" fill="#1d3b66" />
            <circle cx="65" cy="53" r="4.2" fill="#1d3b66" />
            <circle
              cx="35"
              cy="53"
              r="10"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.6"
            />
            <circle
              cx="65"
              cy="53"
              r="10"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.6"
            />
            <path d="M45 53H55" stroke="#ffffff" strokeWidth="2.6" />
            <path
              d="M43 69Q52 74 59 67"
              fill="none"
              stroke="#63342c"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : resolved.set === "doraemon" ? (
          <>
            <ellipse cx="50" cy="51" rx="37" ry="33" fill="#1e90e8" />
            <ellipse cx="50" cy="57" rx="31" ry="25" fill="#ffffff" />
            <ellipse cx="41" cy="40" rx="8" ry="10" fill="#ffffff" />
            <ellipse cx="59" cy="40" rx="8" ry="10" fill="#ffffff" />
            <circle cx="43" cy="41" r="3" fill="#181a24" />
            <circle cx="57" cy="41" r="3" fill="#181a24" />
            <circle cx="50" cy="49" r="5" fill="#e02828" />
            <path
              d="M22 54H35M22 60H35M65 54H78M65 60H78"
              stroke="#222530"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M36 66Q50 77 64 66"
              fill="none"
              stroke="#632c28"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {[-1, 1].map((s) => (
              <g
                key={s}
                transform={`translate(${50 + 26 * s} 35) rotate(${s * 14})`}
              >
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
            {kind > 0 && (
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
          </>
        )}

        {/* Set Headgear Overlays */}
        {resolved.showHeadgear && resolved.set === "anya" && (
          <>
            <path
              d="M21 28L16 11L33 21Z"
              fill="#1b1d26"
              stroke="#f2c94c"
              strokeWidth="2"
            />
            <path
              d="M79 28L84 11L67 21Z"
              fill="#1b1d26"
              stroke="#f2c94c"
              strokeWidth="2"
            />
          </>
        )}
        {resolved.showHeadgear && resolved.set === "naruto" && (
          <>
            <rect x="16" y="21" width="68" height="12" rx="5" fill="#1e3a8a" />
            <rect x="34" y="22" width="32" height="10" rx="3" fill="#cbd5e1" />
          </>
        )}
        {resolved.showHeadgear && resolved.set === "luffy" && (
          <>
            <ellipse cx="50" cy="24" rx="44" ry="8" fill="#f2c95c" />
            <path d="M22 23Q50 2 78 23Z" fill="#f2c95c" />
            <rect x="22" y="18" width="56" height="6" rx="2" fill="#d62828" />
          </>
        )}
        {resolved.showHeadgear && resolved.set === "doraemon" && (
          <>
            <rect x="48" y="8" width="4" height="12" fill="#d97706" />
            <ellipse cx="50" cy="8" rx="18" ry="3.5" fill="#f4c542" />
          </>
        )}
        {resolved.showHeadgear && resolved.set === "classic" && hat === 1 && (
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
        {resolved.showHeadgear && resolved.set === "classic" && hat === 2 && (
          <path
            fill="#ffc730"
            stroke="#ba6d16"
            strokeWidth="2"
            d="M29 31L24 9 40 19 50 3 61 19 76 9 71 31Z"
          />
        )}
        {resolved.showHeadgear && resolved.set === "classic" && hat === 3 && (
          <>
            <path d="M17 35Q19 6 51 10Q80 10 84 35Z" fill={c} />
            <rect x="15" y="29" width="70" height="11" rx="5" fill={c} />
            <circle cx="50" cy="10" r="7" fill="#fff5ce" />
          </>
        )}
      </g>
    </svg>
  );
}
