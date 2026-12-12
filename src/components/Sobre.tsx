import { WaxSeal } from "@/components/FestiveIcons";

/**
 * Sobre de papel con carta, solapa y sello de cera.
 * Sin animación se ve cerrado y sellado; las escenas de envío y apertura
 * (clases .envio-escena y .abrir-escena en globals.css) animan sus piezas.
 */
export function Sobre({ colorSello = "#9B1C1C" }: { colorSello?: string }) {
  return (
    <div className="sobre" aria-hidden="true">
      <div className="sobre-fondo" />
      <div className="sobre-carta" />
      <svg className="sobre-frente" viewBox="0 0 200 128" preserveAspectRatio="none">
        <path d="M0 0 L100 70 L0 128 Z" fill="#e8d6b3" />
        <path d="M200 0 L100 70 L200 128 Z" fill="#e8d6b3" />
        <path d="M0 128 L100 62 L200 128 Z" fill="#f2e5cb" />
        <path d="M0 128 L100 62 L200 128" stroke="#cdb48a" strokeWidth="0.8" fill="none" />
        {/* Franjas de correo aéreo en el borde */}
        <path
          d="M4 124 H196"
          stroke="#b91c1c"
          strokeWidth="3"
          strokeDasharray="10 6"
          strokeOpacity="0.75"
        />
      </svg>
      <div className="sobre-solapa" />
      <div className="sobre-cera">
        <WaxSeal color={colorSello} className="h-9 w-9" />
      </div>
    </div>
  );
}
