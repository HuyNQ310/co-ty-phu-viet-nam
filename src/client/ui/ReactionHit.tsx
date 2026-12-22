import type { Reaction } from "../../shared/protocol/index.js";
import { partyIcon } from "../party.js";

const rays =
  "M50 4 58 28 78 12 73 32 98 29 79 47 99 62 74 63 81 88 60 75 50 98 40 75 18 88 25 65 2 67 20 47 1 32 28 34 20 12 42 28Z";
const splash =
  "M29 30Q8 7 12 25L22 40Q-3 35 7 48L24 53Q-1 77 16 71L32 63Q44 82 50 66 66 79 73 58L89 65Q103 66 80 48 111 26 86 32L68 38Q87 6 73 15L57 31Q41 17 29 30Z";
const star = "M0-10 3-3 11-3 5 2 7 10 0 5-7 10-5 2-11-3-3-3Z";
function Splatter({ kind }: { kind: "water" | "egg" | "tomato" }) {
  const [fill, edge, light] = {
    tomato: ["#f3372a", "#be2219", "#ff9271"],
    egg: ["#fffef0", "#dfbf8e", "#fff"],
    water: ["#4dccff", "#128ce0", "#e5ffff"],
  }[kind];
  return (
    <g
      stroke={edge}
      strokeWidth="1.6"
      fill={fill}
      opacity={kind === "water" ? 0.87 : 1}
    >
      <path d={splash} />
      <g className="splash-drips">
        <path d="M30 56q4 9 1 20c-4 14 10 14 8 1l2-15M60 59q2 8 0 11c-1 9 9 7 7-1l2-13" />
        <path d="M35 73v5M64 66v4" stroke={light} strokeWidth="2.5" />
      </g>
      <path
        d="M27 48q3-10 11-11M70 43l7-3"
        fill="none"
        stroke={light}
        strokeWidth="4"
      />
      {kind === "tomato" && (
        <>
          <path
            d="M30 35Q48 18 67 35Q76 56 52 61Q25 63 30 35"
            fill="#ff5540"
            stroke="none"
          />
          <path
            d="M35 30l9-6-5-9 12 7 13-5-6 11 9 5-15-2-9 8 1-9Z"
            fill="#50a941"
            stroke="#2d7837"
          />
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <ellipse
              key={n}
              transform={`rotate(${n * 60} 50 45)`}
              cx="50"
              cy="34"
              rx="2"
              ry="3.4"
              stroke="none"
              fill="#ffe796"
            />
          ))}
        </>
      )}
      {kind === "egg" && (
        <>
          <circle cx="50" cy="47" r="18" fill="#ffb213" stroke="#e98807" />
          <ellipse
            fill="#ffdc45"
            stroke="none"
            cx="50"
            cy="44"
            rx="15"
            ry="12"
          />
          <path d="M40 43q2-6 8-6" stroke="#fff" strokeWidth="4" fill="none" />
        </>
      )}
      {kind === "water" && (
        <>
          <circle cx="20" cy="20" r="5" />
          <path d="M80 56q-13 19 0 19t0-19M47 37q-11 15 0 15t0-15" />
          <path
            d="M26 54q18 15 36 1"
            stroke="#fff"
            strokeWidth="4"
            fill="none"
          />
        </>
      )}
    </g>
  );
}

export function ReactionHit({ kind }: { kind: Reaction }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="reaction-hit-art"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {partyIcon[kind] ? (
        <g>
          {kind === "stink" &&
            [25, 50, 75].map((x) => (
              <circle
                key={x}
                cx={x}
                cy={x === 50 ? 32 : 54}
                r="26"
                fill="#84cc16"
                opacity=".72"
              />
            ))}
          <text x="50" y="76" fontSize="72" textAnchor="middle">
            {partyIcon[kind]}
          </text>
        </g>
      ) : kind === "bomb" ? (
        <>
          <g className="bomb-cloud">
            {[
              [22, 32, 17],
              [42, 18, 21],
              [72, 24, 20],
              [83, 48, 16],
              [68, 65, 15],
              [39, 61, 22],
              [20, 56, 18],
              [51, 41, 24],
            ].map(([x, y, r]) => (
              <circle
                key={x}
                cx={x}
                cy={y}
                r={r}
                fill="#54516a"
                stroke="#413c56"
                strokeWidth="3"
              />
            ))}
            <path
              d="M16 29q0-11 11-10M30 15q7-14 22-8M70 14q10-1 14 10"
              stroke="#9e9aae"
              strokeWidth="5"
              fill="none"
            />
            <g fill="#fff4cb">
              <ellipse cx="39" cy="42" rx="6" ry="8" />
              <ellipse cx="62" cy="42" rx="6" ry="8" />
            </g>
            <path d="M38 42h1m22 0h1" stroke="#2b2031" strokeWidth="5" />
          </g>
          <g className="bomb-flash">
            <circle
              cx="50"
              cy="50"
              r="50"
              stroke="#fff1a1"
              strokeWidth="3"
              fill="none"
            />
            <path d={rays} fill="#ff5625" stroke="#a42920" strokeWidth="3" />
            <path
              d={rays}
              transform="translate(50 50) scale(.73) rotate(15) translate(-50 -50)"
              fill="#ffc527"
              stroke="#fff083"
              strokeWidth="3"
            />
            <path
              d="m50 19 6 19 20-3-13 15 15 12-22-1-7 21-5-21-21 2 15-16-13-14 19 6Z"
              fill="#fff8d6"
            />
          </g>
        </>
      ) : kind === "brick" ? (
        <>
          <g
            className="brick-crack"
            stroke="#80391c"
            strokeWidth="2.5"
            fill="none"
          >
            <path d="m50 46-18-8 2-10-17-6m33 24 11-14 9 2 11-12M50 46l15 11 2 9 13 8M50 46 34 53 28 65 14 67" />
          </g>
          <g transform="rotate(-28 50 45)">
            <rect
              x="23"
              y="37"
              width="54"
              height="17"
              rx="8"
              fill="#ffd797"
              stroke="#a65428"
              strokeWidth="2.4"
            />
            <rect x="41" y="37" width="18" height="17" rx="3" fill="#f2a875" />
            <path d="M50 41v9m-4-4.5h8" stroke="#d86543" strokeWidth="3.8" />
            <path
              d="M31 43h1m2 5h1m32-5h1m-4 5h1"
              stroke="#a96538"
              strokeWidth="2.5"
            />
          </g>
          <ellipse
            cx="50"
            cy="23"
            rx="40"
            ry="10"
            stroke="#fff0a4"
            strokeWidth="3"
            fill="none"
          />
          {[0, 1, 2].map((n) => (
            <path
              key={n}
              className="orbit-star"
              d={star}
              fill="#ffe345"
              stroke="#cc6c10"
              strokeWidth="2"
              transform={`translate(${[12, 48, 88][n]} ${[24, 14, 27][n]})`}
            />
          ))}
        </>
      ) : kind === "tomato" || kind === "egg" || kind === "water" ? (
        <Splatter kind={kind} />
      ) : kind === "kiss" ? (
        <g transform="translate(24 18) rotate(-22 50 50)">
          <path
            d="M10 46Q34 26 43 36 51 21 73 41 57 73 10 46"
            fill="#e41a56"
            stroke="#fff"
            strokeWidth="2"
          />
          <path
            d="M17 47q23 6 48-4"
            stroke="#ffb8cc"
            strokeWidth="4"
            fill="none"
          />
        </g>
      ) : kind === "beer" ? (
        <g fill="#ffcb39" stroke="#fff" strokeWidth="2">
          {[17, 50, 81].map((x, i) => (
            <path
              d={star}
              key={x}
              transform={`translate(${x} ${i === 1 ? 12 : 24})`}
            />
          ))}
        </g>
      ) : (
        [0, 1, 2, 3, 4].map((n) => (
          <g
            key={n}
            transform={`translate(${13 + 18 * n} ${23 + Math.abs(2 - n) * 4})`}
          >
            {[0, 72, 144, 216, 288].map((r) => (
              <circle
                key={r}
                transform={`rotate(${r})`}
                cy="-6"
                r="5"
                fill={n % 2 ? "#ff4b75" : "#ff9ad2"}
                stroke="#fff3da"
                strokeWidth="1"
              />
            ))}
            <circle r="4" fill="#ffda42" />
          </g>
        ))
      )}
    </svg>
  );
}
