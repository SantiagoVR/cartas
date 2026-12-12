import type { ReactNode } from "react";
import { trazoEstrella } from "@/components/Sellos";
import type { SantaTematico, VarianteSanta } from "@/lib/postal";

/**
 * Santa ilustrado que firma la postal. Comparte la misma base (abrigo, cara,
 * barba y gorro) y cada variante le añade los accesorios de su tema.
 * Todo está dibujado en un viewBox de 120 × 120.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

const ROJO = "#c81e1e";
const PIEL = "#f7cfb0";
const BLANCO = "#fffaf0";
const BORDE_BLANCO = "#e7e5e4";

function Guante({ x, y, r = 5.5 }: { x: number; y: number; r?: number }) {
  return <circle cx={x} cy={y} r={r} fill={BLANCO} stroke={BORDE_BLANCO} strokeWidth="1" />;
}

function Corazon({ x, y, escala = 1, color = "#e11d48" }: { x: number; y: number; escala?: number; color?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${escala})`}
      d="M0 6 C-6 2 -6 -4 -2.5 -4 C-1.2 -4 -0.3 -3 0 -2 C0.3 -3 1.2 -4 2.5 -4 C6 -4 6 2 0 6 Z"
      fill={color}
    />
  );
}

function GorroNavideno() {
  return (
    <>
      <path d="M42 38 C41 24 50 14 63 14 C76 14 86 22 91 36 C86 32 80 31 77 38 Z" fill={ROJO} />
      <path d="M63 14 C72 15 80 20 86 28" stroke="#991b1b" strokeWidth="1.2" fill="none" strokeOpacity="0.5" />
      <rect x="39" y="34" width="42" height="9" rx="4.5" fill={BLANCO} stroke={BORDE_BLANCO} strokeWidth="1" />
      <circle cx="92" cy="38" r="5.5" fill={BLANCO} stroke={BORDE_BLANCO} strokeWidth="1" />
    </>
  );
}

function GorroDeChef() {
  return (
    <>
      <circle cx="48" cy="26" r="9" fill="#fff" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="72" cy="26" r="9" fill="#fff" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="60" cy="20" r="11" fill="#fff" stroke="#cbd5e1" strokeWidth="1" />
      <rect x="44" y="24" width="32" height="12" fill="#fff" />
      <rect x="42" y="33" width="36" height="9" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
    </>
  );
}

/** Abrigo, cara y barba: la parte común a todas las variantes. */
function BaseSanta() {
  return (
    <>
      <path d="M16 120 C16 98 32 86 60 86 C88 86 104 98 104 120 Z" fill={ROJO} />
      <path d="M86 92 C96 98 104 108 104 120 H92 Z" fill="#991b1b" fillOpacity="0.35" />
      <rect x="54" y="90" width="12" height="30" fill={BLANCO} />

      <ellipse cx="42" cy="53" rx="5" ry="9" fill={BLANCO} stroke={BORDE_BLANCO} strokeWidth="1" />
      <ellipse cx="78" cy="53" rx="5" ry="9" fill={BLANCO} stroke={BORDE_BLANCO} strokeWidth="1" />
      <ellipse cx="60" cy="54" rx="17" ry="18" fill={PIEL} />

      <path
        d="M41 54 C40 76 49 94 60 96 C71 94 80 76 79 54 C75 64 68 67 60 67 C52 67 45 64 41 54 Z"
        fill="#fff"
        stroke={BORDE_BLANCO}
        strokeWidth="1"
      />
      <path d="M50 76 Q52 81 50 86 M60 79 Q62 85 60 90 M70 76 Q68 81 70 86" stroke={BORDE_BLANCO} strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="67.5" rx="3.2" ry="2" fill="#9f1239" />
      <path
        d="M60 62 C56 57 48 57 44 63 C49 66 56 66 60 63 C64 66 71 66 76 63 C72 57 64 57 60 62 Z"
        fill="#fff"
        stroke="#e2e8f0"
        strokeWidth="0.8"
      />
      <circle cx="60" cy="59" r="3.4" fill="#ec9a86" />
      <circle cx="48" cy="58" r="3.2" fill="#f43f5e" fillOpacity="0.22" />
      <circle cx="72" cy="58" r="3.2" fill="#f43f5e" fillOpacity="0.22" />
      <path d="M50 51 Q53 48 56 51 M64 51 Q67 48 70 51" stroke="#3b2618" strokeWidth="1.9" fill="none" strokeLinecap="round" />
      <path d="M48 46 Q52.5 43 57 45 M63 45 Q67.5 43 72 46" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  );
}

/** Elementos que van detrás del cuerpo (fondo de la escena). */
function Fondo({ variante }: { variante: VarianteSanta }): ReactNode {
  switch (variante) {
    case "clasico":
      return (
        <>
          <path d="M6 120 C4 104 12 92 24 92 C34 92 40 104 38 120 Z" fill="#a16207" />
          <path d="M14 96 Q24 90 32 96" stroke="#78350f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <rect x="17" y="86" width="9" height="8" rx="1" fill="#16a34a" transform="rotate(-12 21 90)" />
        </>
      );
    case "farolito":
      return (
        <>
          <path d={trazoEstrella(18, 22, 7, 3)} fill="#fbbf24" />
          <circle cx="30" cy="40" r="1.4" fill="#fbbf24" />
          <circle cx="10" cy="44" r="1" fill="#fbbf24" />
        </>
      );
    case "piloto":
      return (
        <>
          <path d="M24 8 A12 12 0 1 0 32 30 A14 14 0 0 1 24 8 Z" fill="#fde68a" />
          <circle cx="104" cy="16" r="1.3" fill="#fbbf24" />
          <circle cx="12" cy="44" r="1" fill="#fbbf24" />
          <g className="santa-anim-bufanda">
            <path
              d="M48 88 C38 86 28 90 14 84 L8 96 C22 102 36 98 46 100 Z"
              fill="#facc15"
              stroke="#ca8a04"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path d="M30 89 L27 99 M38 88 L36 99" stroke="#dc2626" strokeWidth="2.5" />
            <path d="M13 85 L8 82 M11 89 L5 87 M9 93 L3 92" stroke="#ca8a04" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </>
      );
    case "paz":
      return (
        <g className="santa-anim-vuelo">
          <path d="M86 27 Q82 31 78 30" stroke="#15803d" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <ellipse cx="81" cy="28" rx="2.4" ry="1.2" fill="#22c55e" transform="rotate(-20 81 28)" />
          <ellipse cx="79" cy="31.5" rx="2.4" ry="1.2" fill="#22c55e" transform="rotate(25 79 31.5)" />
          <path d="M90 22 C96 18 104 20 110 27 C103 27 98 31 92 31 C88 31 86 26 90 22 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M96 23 C98 14 105 9 112 11 C108 16 104 21 101 25 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="92.5" cy="24.5" r="0.9" fill="#1c1917" />
          <path d="M89 25.5 L85.5 26.8 L89 27.8 Z" fill="#f59e0b" />
        </g>
      );
    case "corazon":
      return (
        <>
          <Corazon x={20} y={30} escala={1.3} color="#fb7185" />
          <Corazon x={102} y={22} escala={1} color="#fda4af" />
          <Corazon x={10} y={56} escala={0.8} color="#fda4af" />
        </>
      );
    case "taller":
      return (
        <>
          <path d={trazoEstrella(14, 24, 4, 1.7)} fill="#fbbf24" />
          <path d={trazoEstrella(26, 12, 2.6, 1.1)} fill="#fbbf24" />
        </>
      );
    default:
      return null;
  }
}

/** Accesorios en la cabeza (sobre el gorro o la cara). */
function Cabeza({ variante }: { variante: VarianteSanta }): ReactNode {
  switch (variante) {
    case "doctor":
      return (
        <>
          <circle cx="60" cy="38.5" r="6" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.4" />
          <circle cx="60" cy="38.5" r="2.4" fill="#fff" />
        </>
      );
    case "maestro":
      return (
        <>
          <circle cx="53" cy="51" r="5.5" fill="#fff" fillOpacity="0.25" stroke="#78350f" strokeWidth="1.6" />
          <circle cx="67" cy="51" r="5.5" fill="#fff" fillOpacity="0.25" stroke="#78350f" strokeWidth="1.6" />
          <path d="M58.5 51 Q60 49.5 61.5 51 M47.5 50 L43 48.5 M72.5 50 L77 48.5" stroke="#78350f" strokeWidth="1.6" fill="none" />
        </>
      );
    case "piloto":
      return (
        <>
          <path d="M39 39 H81" stroke="#78350f" strokeWidth="3" />
          <path d="M44 86 Q60 92 76 86 L74 92 Q60 97 46 92 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          <circle cx="52" cy="39" r="6" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <circle cx="68" cy="39" r="6" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <path d="M49 37 Q50.5 35 53 35.5 M65 37 Q66.5 35 69 35.5" stroke="#fff" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </>
      );
    default:
      return null;
  }
}

/** Accesorios al frente del cuerpo (lo que Santa sostiene). */
function Frente({ variante }: { variante: VarianteSanta }): ReactNode {
  switch (variante) {
    case "clasico":
      return (
        <g className="santa-anim-saludo">
          <path d="M94 106 C102 98 106 88 106 80" stroke={ROJO} strokeWidth="10" strokeLinecap="round" fill="none" />
          <Guante x={106} y={74} r={6.5} />
        </g>
      );
    case "doctor":
      return (
        <>
          <path d="M46 88 C44 100 48 108 57 108 H63 C72 108 76 100 74 88" stroke="#334155" strokeWidth="2" fill="none" />
          <circle cx="60" cy="112" r="4.5" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
          <path d="M60 108 V107.5" stroke="#334155" strokeWidth="2" />
          <rect x="26" y="100" width="12" height="12" rx="2" fill="#fff" />
          <path d="M32 102.5 V109.5 M28.5 106 H35.5" stroke="#dc2626" strokeWidth="2.6" />
        </>
      );
    case "farolito":
      return (
        <>
          <circle className="santa-anim-llama" cx="96" cy="94" r="17" fill="#fde68a" fillOpacity="0.4" />
          <path d="M93 80 Q96 74 99 80" stroke="#44403c" strokeWidth="1.6" fill="none" />
          <path d="M90 84 H102 L100 80 H92 Z" fill="#44403c" />
          <rect x="89" y="84" width="14" height="18" rx="2" fill="#fef3c7" stroke="#44403c" strokeWidth="1.5" />
          <path className="santa-anim-llama" d="M96 87 C93 91 94 96 96 97 C98 96 99 91 96 87 Z" fill="#f59e0b" />
          <rect x="88" y="102" width="16" height="4" rx="1" fill="#44403c" />
          <Guante x={96} y={111} />
        </>
      );
    case "familia":
      return (
        <>
          <rect x="38" y="96" width="44" height="22" rx="2" fill="#fef3c7" stroke="#b45309" strokeWidth="3" />
          <circle cx="50" cy="104" r="3" fill={PIEL} />
          <circle cx="60" cy="102.5" r="3.5" fill={PIEL} />
          <circle cx="70" cy="105.5" r="2.6" fill={PIEL} />
          <path d="M45 116 Q50 107 55 116 Z" fill="#2563eb" />
          <path d="M54 116 Q60 105 66 116 Z" fill={ROJO} />
          <path d="M66 116 Q70 109 74 116 Z" fill="#16a34a" />
          <Corazon x={60} y={95} escala={0.9} />
          <Guante x={37} y={108} />
          <Guante x={83} y={108} />
          <Corazon x={20} y={28} escala={1.3} />
        </>
      );
    case "mascotas":
      return (
        <>
          <path className="santa-anim-cola" d="M106 110 Q114 104 112 96" stroke="#b7793f" strokeWidth="4" strokeLinecap="round" fill="none" />
          <ellipse cx="94" cy="112" rx="14" ry="10" fill="#b7793f" />
          <ellipse cx="84" cy="92" rx="4" ry="8" fill="#7c4a1e" transform="rotate(20 84 92)" />
          <ellipse cx="104" cy="92" rx="4" ry="8" fill="#7c4a1e" transform="rotate(-20 104 92)" />
          <circle cx="94" cy="94" r="11" fill="#c98a4b" />
          <ellipse cx="94" cy="99" rx="6" ry="4.5" fill="#f3d3b0" />
          <ellipse cx="94" cy="96.5" rx="2.2" ry="1.6" fill="#1c1917" />
          <circle cx="90" cy="91" r="1.4" fill="#1c1917" />
          <circle cx="98" cy="91" r="1.4" fill="#1c1917" />
          <path d="M92.6 102 Q94 107 95.4 102 Z" fill="#f472b6" />
          <path d="M85 104 Q94 109 103 104" stroke="#dc2626" strokeWidth="2.5" fill="none" />
          <circle cx="94" cy="107.5" r="1.7" fill="#fbbf24" />
          <Corazon x={108} y={78} escala={0.9} />
          <Guante x={28} y={110} />
        </>
      );
    case "maestro":
      return (
        <>
          <path d="M60 100 C52 96 42 96 34 99 V118 C42 115 52 115 60 119 Z" fill="#fff" stroke="#1e3a8a" strokeWidth="1.6" />
          <path d="M60 100 C68 96 78 96 86 99 V118 C78 115 68 115 60 119 Z" fill="#fff" stroke="#1e3a8a" strokeWidth="1.6" />
          <path d="M39 104 H55 M39 108 H55 M39 112 H52 M65 104 H81 M65 108 H81 M68 112 H81" stroke="#1e3a8a" strokeWidth="1" strokeOpacity="0.5" />
          <Guante x={33} y={110} />
          <Guante x={87} y={110} />
          <circle cx="104" cy="104" r="6" fill="#dc2626" />
          <path d="M104 98 Q105 95 107 94" stroke="#78350f" strokeWidth="1.4" fill="none" />
          <ellipse cx="108" cy="96" rx="2.5" ry="1.3" fill="#16a34a" />
        </>
      );
    case "taller":
      return (
        <>
          <rect x="18" y="98" width="24" height="20" fill="#16a34a" />
          <rect x="28" y="98" width="4" height="20" fill="#fbbf24" />
          <rect x="18" y="104" width="24" height="4" fill="#fbbf24" />
          <ellipse cx="26" cy="95.5" rx="4.5" ry="2.6" fill="#fbbf24" transform="rotate(-20 26 95.5)" />
          <ellipse cx="34" cy="95.5" rx="4.5" ry="2.6" fill="#fbbf24" transform="rotate(20 34 95.5)" />
          <g className="santa-anim-martillo">
            <path d="M94 106 C100 100 102 92 102 86" stroke={ROJO} strokeWidth="10" strokeLinecap="round" fill="none" />
            <path d="M102 82 L108 62" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M101 57.3 L116.4 61.9 L115 66.7 L99.6 62.1 Z" fill="#57534e" />
            <Guante x={102} y={82} r={6} />
          </g>
        </>
      );
    case "chef":
      return (
        <>
          <rect x="92" y="94" width="11" height="19" rx="1.5" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
          <rect x="93" y="99" width="9" height="13" fill="#f1f5f9" />
          <ellipse cx="58" cy="111" rx="22" ry="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <circle cx="50" cy="106" r="5.5" fill="#d97706" />
          <circle cx="62" cy="105" r="5.5" fill="#b45309" />
          <circle cx="56" cy="101" r="5" fill="#d97706" />
          <circle cx="48.5" cy="105" r="0.9" fill="#451a03" />
          <circle cx="51.5" cy="107.5" r="0.9" fill="#451a03" />
          <circle cx="60.5" cy="104" r="0.9" fill="#fde68a" />
          <circle cx="63.5" cy="106.5" r="0.9" fill="#fde68a" />
          <circle cx="56" cy="100" r="0.9" fill="#451a03" />
          <Guante x={36} y={110} />
          <Guante x={97} y={116} />
        </>
      );
    case "corazon":
      return (
        <>
          <g className="santa-anim-latido">
            <path
              d="M60 120 C40 108 37 92 49 92 C54 92 58 95 60 99 C62 95 66 92 71 92 C83 92 80 108 60 120 Z"
              fill="#e11d48"
            />
            <path d="M47 97 C45 99 45 103 46.5 105" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
          <Guante x={42} y={104} />
          <Guante x={78} y={104} />
        </>
      );
    case "paz":
      return (
        <>
          <circle cx="60" cy="106" r="13" fill="#3b82f6" />
          <path d="M51 98 C55 96 58 99 56 102 C54 105 57 108 54 111 C51 110 49 104 51 98 Z" fill="#22c55e" />
          <path d="M63 96 C68 96 71 100 69 103 C66 102 64 105 66 109 C62 110 61 104 63 96 Z" fill="#22c55e" />
          <path d="M60 119 C62 116 66 115 70 116" stroke="#22c55e" strokeWidth="2" fill="none" />
          <circle cx="60" cy="106" r="13" fill="none" stroke="#1d4ed8" strokeWidth="1.2" />
          <Guante x={46} y={111} />
          <Guante x={74} y={111} />
        </>
      );
    default:
      return null;
  }
}

/** Ilustración del Santa temático; `data-santa` permite copiarla a la imagen descargable. */
export function SantaIlustrado({
  santa,
  className = "h-24 w-24",
}: {
  santa: SantaTematico;
  className?: string;
}) {
  const { variante } = santa;
  return (
    <svg
      xmlns={SVG_NS}
      data-santa={variante}
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      role="img"
      aria-label={santa.titulo}
    >
      <Fondo variante={variante} />
      <BaseSanta />
      {variante === "chef" ? <GorroDeChef /> : <GorroNavideno />}
      <Cabeza variante={variante} />
      <Frente variante={variante} />
    </svg>
  );
}
