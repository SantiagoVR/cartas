import { useId, type CSSProperties } from "react";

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

/** Borde superior de la nieve, con montículos irregulares (viewBox 400 × 34). */
const NIEVE_CUERPO =
  "M0 13 C4 7 14 4 28 5 C44 6 52 1 72 2 C92 3 98 8 118 7 C138 6 146 0 170 1 C194 2 202 8 224 7 C246 6 254 1 278 2 C300 3 308 9 330 8 C350 7 358 2 378 3 C392 4 398 8 400 13 L400 17 C388 18 378 16 362 17 C346 18 334 16 318 17 C300 18 288 16 270 17 C250 18 236 16 216 17 C196 18 182 16 162 17 C142 18 128 16 108 17 C88 18 74 16 56 17 C36 18 20 16 0 17 Z";

/** Bultos de nieve que se desbordan por el borde. */
const NIEVE_BULTOS = [
  "M44 16 C45 24 58 25 60 16 Z",
  "M150 16 C151 22 162 23 164 16 Z",
  "M262 16 C263 26 280 26 282 16 Z",
  "M338 16 C339 21 348 22 350 16 Z",
];

/** Carámbanos: posición x, ancho y largo (en unidades del viewBox). */
const CARAMBANOS = [
  { x: 22, ancho: 5, largo: 11 },
  { x: 96, ancho: 6, largo: 15 },
  { x: 126, ancho: 4, largo: 8 },
  { x: 200, ancho: 6, largo: 16 },
  { x: 232, ancho: 4, largo: 9 },
  { x: 306, ancho: 5, largo: 13 },
  { x: 372, ancho: 5, largo: 10 },
] as const;

/** Destellos de escarcha sobre la nieve (en % del ancho y alto). */
const BRILLOS = [
  { x: 9, y: 22, retraso: "0s" },
  { x: 31, y: 14, retraso: "1.3s" },
  { x: 52, y: 20, retraso: "2.4s" },
  { x: 71, y: 12, retraso: "0.7s" },
  { x: 89, y: 22, retraso: "1.9s" },
] as const;

/** Copos que se desprenden de vez en cuando del borde. */
const COPOS = [
  { x: 14, retraso: "0.5s", duracion: "6.5s", deriva: "8px" },
  { x: 43, retraso: "3.2s", duracion: "7.5s", deriva: "-10px" },
  { x: 66, retraso: "1.6s", duracion: "6s", deriva: "12px" },
  { x: 84, retraso: "4.4s", duracion: "8s", deriva: "-6px" },
] as const;

/**
 * Capa de nieve acumulada sobre el borde superior de un panel o un sobre:
 * nieve en capas con sombra, carámbanos que gotean, destellos de escarcha y
 * copos que se desprenden. El contenedor debe tener position: relative.
 */
export function SnowCap({ variante = "panel" }: { variante?: "panel" | "sobre" }) {
  const id = useId().replace(/:/g, "");
  const esPanel = variante === "panel";
  const carambanos = esPanel ? CARAMBANOS : CARAMBANOS.filter((_, i) => i % 2 === 1);

  return (
    <div
      aria-hidden="true"
      className={`nieve-cap print-hide pointer-events-none absolute z-20 ${
        esPanel ? "inset-x-3 -top-[11px] h-8" : "inset-x-2 -top-[7px] h-5"
      }`}
    >
      <svg viewBox="0 0 400 34" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`nieve-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#f1f6fc" />
            <stop offset="1" stopColor="#d3e1f2" />
          </linearGradient>
          <linearGradient id={`hielo-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f0f9ff" stopOpacity="0.95" />
            <stop offset="0.6" stopColor="#bae6fd" stopOpacity="0.7" />
            <stop offset="1" stopColor="#bae6fd" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Sombra azulada bajo la nieve */}
        <g transform="translate(0 2.5)" fill="#8ea8cc" opacity="0.45">
          <path d={NIEVE_CUERPO} />
          {NIEVE_BULTOS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>

        {carambanos.map(({ x, ancho, largo }) => (
          <path
            key={x}
            d={`M${x} 15 L${x + ancho} 15 L${x + ancho * 0.55} ${15 + largo} Z`}
            fill={`url(#hielo-${id})`}
          />
        ))}

        <g fill={`url(#nieve-${id})`}>
          <path d={NIEVE_CUERPO} />
          {NIEVE_BULTOS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>

        {/* Brillo del borde y sombra interior */}
        <path
          d="M10 7 C26 4 44 5 64 3 M126 5 C146 2 166 1 192 3 M244 4 C262 2 282 2 300 4 M340 5 C356 3 372 3 390 6"
          stroke="#ffffff"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M30 14 C80 15 120 13 170 14 M220 14 C270 15 320 13 380 14"
          stroke="#c4d5ec"
          strokeWidth="1"
          strokeLinecap="round"
          fill="none"
          opacity="0.8"
        />
      </svg>

      {BRILLOS.map(({ x, y, retraso }) => (
        <span key={x} className="nieve-brillo" style={{ left: `${x}%`, top: `${y}%`, animationDelay: retraso }} />
      ))}

      {/* Gotas que caen de la punta de algunos carámbanos */}
      {carambanos.slice(1, 3).map(({ x, ancho, largo }, i) => (
        <span
          key={x}
          className="nieve-gota"
          style={{
            left: `${((x + ancho * 0.55) / 400) * 100}%`,
            top: `${((15 + largo) / 34) * 100}%`,
            animationDelay: `${i * 2.7}s`,
          }}
        />
      ))}

      {esPanel &&
        COPOS.map(({ x, retraso, duracion, deriva }) => (
          <span
            key={x}
            className="nieve-copo"
            style={
              {
                left: `${x}%`,
                "--copo-retraso": retraso,
                "--copo-duracion": duracion,
                "--copo-deriva": deriva,
              } as CSSProperties
            }
          />
        ))}
    </div>
  );
}
