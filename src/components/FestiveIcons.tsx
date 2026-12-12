import type { CSSProperties } from "react";

const FOCOS_GUIRNALDA: [number, number, number, string][] = [
  [48, 14, 3.5, "#F87171"],
  [96, 19, 3.5, "#FBBF24"],
  [144, 17, 3.5, "#F87171"],
  [180, 12, 4.5, "#FDE68A"],
  [216, 17, 3.5, "#F87171"],
  [264, 19, 3.5, "#FBBF24"],
  [312, 14, 3.5, "#F87171"],
];

export function HeaderGarland() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 28"
      className="mx-auto mb-3 h-7 w-72 sm:w-80"
      fill="none"
    >
      {/* Rama/guirnalda curva */}
      <path
        d="M12 8C72 24 132 24 180 12C228 24 288 24 348 8"
        stroke="#34D399"
        strokeOpacity="0.65"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Luces: siguen el modo elegido con el botón de luces (data-luces) */}
      {FOCOS_GUIRNALDA.map(([cx, cy, r, color], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill={color}
          className="luz"
          style={{ "--i": i * 2 + 1, "--par": i % 2, "--r": ((i * 53) % 11) / 10 } as CSSProperties}
        />
      ))}
    </svg>
  );
}

export function WaxSeal({
  color = "#9B1C1C",
  className = "h-9 w-9",
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 44"
      className={`shrink-0 drop-shadow-xs ${className}`}
      fill="none"
    >
      <path
        d="M22 3C26 3 28.5 5 32 5.5C35.5 6 38 9 39 12.5C40 16 42 18.5 41.5 22C41 25.5 39 28.5 38 32C37 35.5 33.5 37.5 30 38.5C26.5 39.5 24 41.5 20.5 41C17 40.5 14 38.5 10.5 37.5C7 36.5 5 33 4 29.5C3 26 2 23 2.5 19.5C3 16 5 13 6 9.5C7 6 10.5 4.5 14 3.5C17.5 2.5 18 3 22 3Z"
        fill={color}
      />
      <circle cx="22" cy="22" r="12.5" stroke="#FCA5A5" strokeOpacity="0.45" strokeWidth="1.2" />
      <text
        x="22"
        y="26"
        textAnchor="middle"
        fill="#FEF2F2"
        fontSize="12"
        fontWeight="700"
        fontFamily="Georgia, serif"
      >
        S
      </text>
    </svg>
  );
}

/**
 * Capa de nieve acumulada sobre el borde superior de un panel.
 * El panel debe tener position: relative.
 */
export function SnowCap() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 24"
      preserveAspectRatio="none"
      className="print-hide pointer-events-none absolute left-3 -top-[9px] h-5 w-[calc(100%-1.5rem)] drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]"
    >
      <path
        d="M0 10 C18 2 34 4 52 7 C70 10 82 3 104 4 C126 5 136 11 158 9 C180 7 190 2 214 3 C238 4 250 10 272 9 C292 8 304 3 326 4 C348 5 360 9 380 7 C390 6 396 5 400 6 L400 13 C392 13 388 16 384 21 C380 16 372 13 360 13 L300 13 C292 13 289 15 286 19 C283 15 278 13 270 13 L170 13 C162 13 158 17 155 23 C152 17 147 13 140 13 L72 13 C64 13 61 15 59 19 C57 15 52 13 46 13 L0 13 Z"
        fill="#f8fafc"
      />
      <path
        d="M8 8 C30 3 48 6 70 6 M130 8 C160 6 180 3 205 4 M262 7 C285 5 310 3 340 5"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
    </svg>
  );
}
