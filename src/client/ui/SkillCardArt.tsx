const CARD_BG = [
  "#e0f2fe",
  "#fef3c7",
  "#dcfce7",
  "#ffedd5",
  "#fef9c3",
  "#fce7f3",
  "#ede9fe",
  "#e2e8f0",
  "#ccfbf1",
  "#fef3c7",
  "#ffe4e6",
  "#fce7f3",
] as const;

export function SkillCardArt({ index }: { index: number }) {
  const bg = CARD_BG[index] ?? "#e0f2fe";
  return (
    <svg
      className="skill-art"
      viewBox="0 0 64 64"
      width="54"
      height="54"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill={bg} />
      {index === 0 ? (
        // Shipper: delivery box + blue cap + coin
        <>
          <rect x="14" y="26" width="28" height="22" rx="4" fill="#d97706" />
          <path fill="#f59e0b" d="M14 26L28 20 42 26 28 32Z" />
          <rect x="25" y="26" width="6" height="12" fill="#fef3c7" />
          <circle cx="45" cy="22" r="9" fill="#0284c7" />
          <path fill="#38bdf8" d="M36 22H56L52 26H36Z" />
          <circle
            cx="47"
            cy="44"
            r="9"
            fill="#eab308"
            stroke="#fff"
            strokeWidth="2"
          />
          <text
            x="47"
            y="47"
            textAnchor="middle"
            fontSize="9"
            fontWeight="900"
            fill="#713f12"
          >
            +
          </text>
        </>
      ) : index === 1 ? (
        // Land broker: red deed folder + house + rising arrow
        <>
          <rect x="13" y="18" width="28" height="32" rx="4" fill="#dc2626" />
          <rect x="17" y="23" width="20" height="14" rx="2" fill="#fef2f2" />
          <path fill="#b91c1c" d="M21 34L27 27 33 34Z" />
          <path
            d="M36 42L46 30L53 34L54 20"
            fill="none"
            stroke="#16a34a"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path fill="#16a34a" d="M48 20H56V28Z" />
        </>
      ) : index === 2 ? (
        // Morning runner: sneaker + stopwatch + sunrise
        <>
          <circle cx="45" cy="19" r="9" fill="#facc15" />
          <path
            d="M14 42Q14 28 26 28L34 36H48Q52 36 52 42V46H14Z"
            fill="#16a34a"
          />
          <rect x="14" y="43" width="38" height="5" rx="2.5" fill="#fff" />
          <path
            d="M12 24H22M10 30H18"
            stroke="#4ade80"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : index === 3 ? (
        // Builder: safety helmet + brick house
        <>
          <path d="M16 32A16 16 0 0 1 48 32Z" fill="#f59e0b" />
          <rect x="12" y="30" width="40" height="5" rx="2.5" fill="#d97706" />
          <rect x="28" y="15" width="8" height="15" rx="2" fill="#fbbf24" />
          <rect x="20" y="38" width="24" height="14" rx="3" fill="#ea580c" />
          <rect x="29" y="43" width="6" height="9" fill="#fef3c7" />
        </>
      ) : index === 4 ? (
        // Sticky-rice seller: steaming bamboo basket + coin
        <>
          <path d="M16 33H48L44 49H20Z" fill="#b45309" />
          <ellipse cx="32" cy="33" rx="16" ry="7" fill="#fef08a" />
          <path
            d="M25 22Q23 17 26 13M32 21Q30 16 33 12M39 22Q37 17 40 13"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle
            cx="47"
            cy="45"
            r="8"
            fill="#eab308"
            stroke="#fff"
            strokeWidth="2"
          />
        </>
      ) : index === 5 ? (
        // Loan shark: ledger book + % badge
        <>
          <rect x="14" y="14" width="28" height="36" rx="4" fill="#be185d" />
          <rect x="19" y="14" width="23" height="36" rx="3" fill="#f43f5e" />
          <rect x="23" y="21" width="14" height="8" rx="2" fill="#fff1f2" />
          <circle
            cx="46"
            cy="43"
            r="10"
            fill="#eab308"
            stroke="#fff"
            strokeWidth="2"
          />
          <text
            x="46"
            y="47"
            textAnchor="middle"
            fontSize="11"
            fontWeight="900"
            fill="#713f12"
          >
            %
          </text>
        </>
      ) : index === 6 ? (
        // Big spender: money bag + cool shades
        <>
          <path d="M22 26Q14 48 32 50Q50 48 42 26Z" fill="#7c3aed" />
          <path d="M24 18H40L36 26H28Z" fill="#8b5cf6" />
          <rect x="18" y="31" width="12" height="7" rx="2" fill="#0f172a" />
          <rect x="34" y="31" width="12" height="7" rx="2" fill="#0f172a" />
          <path d="M30 34H34" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="48" cy="20" r="6" fill="#facc15" />
        </>
      ) : index === 7 ? (
        // Block warden: shield + whistle
        <>
          <path
            d="M32 12L49 19V33Q49 46 32 52Q15 46 15 33V19Z"
            fill="#1e293b"
          />
          <path
            d="M32 16L45 21V32Q45 42 32 47Q19 42 19 32V21Z"
            fill="#38bdf8"
          />
          <path
            d="M25 32L30 37L40 26"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : index === 8 ? (
        // Moto driver: green helmet + speed lines
        <>
          <path d="M18 35A14 14 0 1 1 46 35V42H18Z" fill="#0f766e" />
          <rect x="26" y="27" width="20" height="9" rx="4" fill="#1e293b" />
          <path
            d="M10 24H18M8 32H15M11 40H17"
            stroke="#14b8a6"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : index === 9 ? (
        // Drinking buddy: frothy beer mug
        <>
          <rect x="18" y="23" width="24" height="27" rx="4" fill="#f59e0b" />
          <path
            d="M42 28H48A4 4 0 0 1 52 32V39A4 4 0 0 1 48 43H42"
            fill="none"
            stroke="#d97706"
            strokeWidth="4"
          />
          <circle cx="24" cy="21" r="6" fill="#fff" />
          <circle cx="32" cy="19" r="7" fill="#fff" />
          <circle cx="39" cy="22" r="5" fill="#fff" />
        </>
      ) : index === 10 ? (
        // Gossip: megaphone + speech bubble
        <>
          <path d="M15 31L39 20V44L15 35Z" fill="#e11d48" />
          <rect x="19" y="36" width="6" height="12" rx="2" fill="#be123c" />
          <circle
            cx="48"
            cy="24"
            r="8"
            fill="#fff"
            stroke="#fb7185"
            strokeWidth="2.5"
          />
          <circle cx="45" cy="24" r="1.5" fill="#e11d48" />
          <circle cx="48" cy="24" r="1.5" fill="#e11d48" />
          <circle cx="51" cy="24" r="1.5" fill="#e11d48" />
        </>
      ) : (
        // Matchmaker: twin hearts + ribbon
        <>
          <path
            d="M27 45C17 37 14 29 19 23C23 19 29 21 31 25C33 21 39 19 43 23C48 29 45 37 35 45L31 48Z"
            fill="#ec4899"
          />
          <circle cx="46" cy="20" r="6" fill="#facc15" />
        </>
      )}
    </svg>
  );
}
