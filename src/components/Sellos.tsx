import { useId } from "react";
import type { DisenoSello, IlustracionSello } from "@/lib/postal";

const SVG_NS = "http://www.w3.org/2000/svg";
const FUENTE_SELLO = "Georgia, 'Times New Roman', serif";

/** Trazo de una estrella de cinco puntas centrada en (cx, cy). */
export function trazoEstrella(cx: number, cy: number, exterior: number, interior: number): string {
  const puntos: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 === 0 ? exterior : interior;
    const angulo = -Math.PI / 2 + (i * Math.PI) / 5;
    puntos.push(`${(cx + radio * Math.cos(angulo)).toFixed(2)} ${(cy + radio * Math.sin(angulo)).toFixed(2)}`);
  }
  return `M${puntos.join(" L")} Z`;
}

/** Ilustración central del sello, dibujada en el área 18–54 × 18–58 del viewBox 72 × 84. */
function Ilustracion({ tipo, color }: { tipo: IlustracionSello; color: string }) {
  switch (tipo) {
    case "estrella":
      return (
        <>
          <path d={trazoEstrella(36, 38, 16, 7)} fill="#d97706" />
          <path d={trazoEstrella(36, 38, 8, 3.5)} fill="#fde68a" />
          <circle cx="22" cy="24" r="1.4" fill="#d97706" />
          <circle cx="51" cy="50" r="1.2" fill="#d97706" />
          <circle cx="50" cy="25" r="1" fill="#d97706" />
        </>
      );
    case "casa":
      return (
        <>
          <path d="M19 39 L36 24 L53 39 Z" fill={color} />
          <rect x="23" y="38" width="26" height="17" fill="#f5e6d3" stroke="#78350f" strokeWidth="1" />
          <rect x="33" y="45" width="6" height="10" fill="#78350f" />
          <rect x="26" y="42" width="5" height="5" fill="#fbbf24" />
          <rect x="41" y="42" width="5" height="5" fill="#fbbf24" />
          <rect x="45" y="27" width="4" height="8" fill="#78350f" />
          <path d="M20 39 Q36 33 52 39" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );
    case "huella":
      return (
        <>
          <ellipse cx="36" cy="45" rx="9" ry="7.5" fill={color} />
          <circle cx="25" cy="35" r="3.8" fill={color} />
          <circle cx="31.5" cy="28.5" r="3.8" fill={color} />
          <circle cx="40.5" cy="28.5" r="3.8" fill={color} />
          <circle cx="47" cy="35" r="3.8" fill={color} />
          <path d="M30 24 L33 19 L36 24 Z" fill="#b91c1c" />
          <circle cx="33" cy="18.5" r="1.3" fill="#fff" />
        </>
      );
    case "libro":
      return (
        <>
          <path d="M36 30 C30 26 23 26 19 28 V51 C23 49 30 49 36 53 Z" fill="#f8fafc" stroke={color} strokeWidth="1.6" />
          <path d="M36 30 C42 26 49 26 53 28 V51 C49 49 42 49 36 53 Z" fill="#f8fafc" stroke={color} strokeWidth="1.6" />
          <path d="M23 33 H32 M23 37 H32 M23 41 H31 M40 33 H49 M40 37 H49 M41 41 H49" stroke={color} strokeWidth="1" strokeOpacity="0.6" />
          <path d="M46 20 L50 24 L39 35 L35 36 L36 32 Z" fill="#f59e0b" />
        </>
      );
    case "regalo":
      return (
        <>
          <rect x="22" y="33" width="28" height="21" fill={color} />
          <rect x="20" y="28" width="32" height="6" fill={color} />
          <rect x="34" y="28" width="4" height="26" fill="#fbbf24" />
          <rect x="20" y="30" width="32" height="2.5" fill="#fbbf24" />
          <ellipse cx="31" cy="25" rx="5" ry="3" fill="#fbbf24" transform="rotate(-20 31 25)" />
          <ellipse cx="41" cy="25" rx="5" ry="3" fill="#fbbf24" transform="rotate(20 41 25)" />
          <circle cx="36" cy="27" r="2" fill="#f59e0b" />
        </>
      );
    case "reno":
      return (
        <>
          <path d="M30 34 C27 29 24 27 21 22 M25 27 L21 27 M27 30 L23 31" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M42 34 C45 29 48 27 51 22 M47 27 L51 27 M45 30 L49 31" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
          <ellipse cx="27" cy="37" rx="4" ry="2.2" fill={color} transform="rotate(-25 27 37)" />
          <ellipse cx="45" cy="37" rx="4" ry="2.2" fill={color} transform="rotate(25 45 37)" />
          <ellipse cx="36" cy="43" rx="9" ry="11" fill={color} />
          <ellipse cx="36" cy="49" rx="6" ry="5" fill="#d6a77a" />
          <circle cx="32.5" cy="40" r="1.4" fill="#1c1917" />
          <circle cx="39.5" cy="40" r="1.4" fill="#1c1917" />
          <circle cx="36" cy="51" r="3" fill="#dc2626" />
          <circle cx="35" cy="50" r="0.9" fill="#fff" />
        </>
      );
    case "galleta":
      return (
        <>
          <circle cx="36" cy="25" r="6.5" fill={color} />
          <path d="M28 33 H44 C47 33 51 34 51 37 C51 40 47 40 44 40 V44 L48 53 C49 56 45 57 44 55 L36 47 L28 55 C27 57 23 56 24 53 L28 44 V40 C25 40 21 40 21 37 C21 34 25 33 28 33 Z" fill={color} />
          <circle cx="33.5" cy="24" r="1" fill="#fff" />
          <circle cx="38.5" cy="24" r="1" fill="#fff" />
          <path d="M33 27.5 Q36 30 39 27.5" stroke="#fff" strokeWidth="1" fill="none" strokeLinecap="round" />
          <circle cx="36" cy="37" r="1.3" fill="#dc2626" />
          <circle cx="36" cy="42" r="1.3" fill="#16a34a" />
          <path d="M22.5 36 Q24 38 25.5 36 M46.5 36 Q48 38 49.5 36" stroke="#fff" strokeWidth="0.9" fill="none" />
        </>
      );
    case "corazon":
      return (
        <>
          <path d="M36 53 C19 41 20 26 29 26 C32.5 26 35 28.5 36 31 C37 28.5 39.5 26 43 26 C52 26 53 41 36 53 Z" fill={color} />
          <path d="M28.5 31 C27 32.5 26.5 35 27.5 37" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d={trazoEstrella(48, 22, 3.5, 1.5)} fill="#f59e0b" />
        </>
      );
    case "pino":
    default:
      return (
        <>
          <path d={trazoEstrella(36, 22, 5, 2.2)} fill="#b45309" />
          <path d="M36 27 L47 41 H42 L50 52 H22 L30 41 H25 Z" fill="#14532d" />
          <rect x="33.5" y="52" width="5" height="6" fill="#78350f" />
          <circle cx="32" cy="44" r="1.3" fill="#dc2626" />
          <circle cx="40" cy="47" r="1.3" fill="#fbbf24" />
          <circle cx="37" cy="37" r="1.2" fill="#dc2626" />
        </>
      );
  }
}

/** Sello postal con borde dentado; su ilustración y leyenda dependen del tema de la carta. */
export function SelloPostal({
  diseno,
  className = "h-20 w-[68px]",
}: {
  diseno: DisenoSello;
  className?: string;
}) {
  return (
    <svg
      xmlns={SVG_NS}
      data-sello=""
      viewBox="0 0 72 84"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path d="M6 4 H66 V78 H6 Z" fill="#faf2e4" stroke={diseno.color} strokeWidth="2" strokeDasharray="4 3" />
      <rect x="11" y="9" width="50" height="64" rx="2" fill="#fffdf8" stroke="#14532d" strokeWidth="1.2" />
      <Ilustracion tipo={diseno.ilustracion} color={diseno.color} />
      <text
        x="36"
        y="68"
        textAnchor="middle"
        fill={diseno.color}
        fontSize={diseno.leyenda.length > 7 ? 5.6 : 6.5}
        fontWeight="800"
        letterSpacing="0.5"
        fontFamily={FUENTE_SELLO}
      >
        {diseno.leyenda}
      </text>
    </svg>
  );
}

/** Matasellos circular con el nombre de la ciudad escrito alrededor. */
export function Matasellos({
  ciudad,
  fecha,
  color = "rgba(127, 29, 29, 0.6)",
  className = "h-16 w-16",
}: {
  ciudad: string;
  fecha: string;
  color?: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const texto = ciudad.toUpperCase().slice(0, 18);
  const fechaCorta = formatearFechaMatasellos(fecha);

  return (
    <svg
      xmlns={SVG_NS}
      data-matasellos=""
      viewBox="0 0 72 72"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <path id={`arco-${id}`} d="M 12 36 A 24 24 0 1 1 60 36" />
      </defs>
      <circle cx="36" cy="36" r="31" stroke={color} strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="36" cy="36" r="19" stroke={color} strokeWidth="1" />
      <text fill={color} fontSize="7" fontWeight="700" letterSpacing="0.6" fontFamily={FUENTE_SELLO}>
        <textPath href={`#arco-${id}`} startOffset="50%" textAnchor="middle">
          {texto}
        </textPath>
      </text>
      <path d="M17 33 H55 M17 39 H55" stroke={color} strokeWidth="0.9" />
      <text x="36" y="37.8" textAnchor="middle" fill={color} fontSize="5.4" fontWeight="700" fontFamily={FUENTE_SELLO}>
        {fechaCorta}
      </text>
      <text x="36" y="58" textAnchor="middle" fill={color} fontSize="5" fontWeight="700" letterSpacing="0.5" fontFamily={FUENTE_SELLO}>
        POLO NORTE
      </text>
    </svg>
  );
}

function formatearFechaMatasellos(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "NAVIDAD";
  const mes = new Intl.DateTimeFormat("es-MX", { month: "short" })
    .format(fecha)
    .replace(".", "")
    .toUpperCase();
  return `${fecha.getDate()} ${mes} ${fecha.getFullYear()}`;
}
