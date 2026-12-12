import type { CSSProperties } from "react";

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  desktopOnly?: boolean;
}

const SNOWFLAKES: SnowflakeSpec[] = [
  { left: "4%", size: 6, duration: "15s", delay: "-2s", drift: "16px", opacity: 0.55 },
  { left: "11%", size: 4, duration: "19s", delay: "-7s", drift: "-14px", opacity: 0.45, desktopOnly: true },
  { left: "18%", size: 7, duration: "14s", delay: "-4s", drift: "20px", opacity: 0.6 },
  { left: "25%", size: 5, duration: "17s", delay: "-11s", drift: "-16px", opacity: 0.45 },
  { left: "33%", size: 4, duration: "21s", delay: "-6s", drift: "12px", opacity: 0.4, desktopOnly: true },
  { left: "41%", size: 6, duration: "16s", delay: "-9s", drift: "-18px", opacity: 0.55 },
  { left: "49%", size: 5, duration: "18s", delay: "-3s", drift: "15px", opacity: 0.45, desktopOnly: true },
  { left: "56%", size: 7, duration: "13s", delay: "-12s", drift: "-20px", opacity: 0.55 },
  { left: "63%", size: 4, duration: "20s", delay: "-5s", drift: "14px", opacity: 0.4, desktopOnly: true },
  { left: "70%", size: 6, duration: "15s", delay: "-8s", drift: "-15px", opacity: 0.55 },
  { left: "78%", size: 5, duration: "17s", delay: "-1s", drift: "18px", opacity: 0.5 },
  { left: "85%", size: 4, duration: "22s", delay: "-14s", drift: "-12px", opacity: 0.4, desktopOnly: true },
  { left: "91%", size: 7, duration: "14s", delay: "-6s", drift: "16px", opacity: 0.55 },
  { left: "96%", size: 5, duration: "19s", delay: "-10s", drift: "-14px", opacity: 0.45, desktopOnly: true },
];

const STARS = [
  { left: "8%", top: "10%", size: 3, duration: "3.8s", delay: "0s" },
  { left: "22%", top: "6%", size: 4, duration: "4.6s", delay: "-1.5s" },
  { left: "38%", top: "14%", size: 3, duration: "5.2s", delay: "-2.3s" },
  { left: "62%", top: "8%", size: 4, duration: "4.1s", delay: "-0.8s" },
  { left: "77%", top: "15%", size: 3, duration: "4.9s", delay: "-3.1s" },
  { left: "90%", top: "11%", size: 4, duration: "3.6s", delay: "-1.9s" },
];

/** Estrellas fugaces: cada una cruza el cielo un instante al final de su ciclo. */
const FUGACES = [
  { left: "72%", top: "7%", duration: "11s", delay: "3s" },
  { left: "38%", top: "4%", duration: "17s", delay: "9s" },
  { left: "92%", top: "18%", duration: "23s", delay: "15s", desktopOnly: true },
];

/**
 * Capa decorativa de nieve y estrellas titilantes sutiles usando únicamente CSS en GPU.
 * Se oculta en usuarios con prefers-reduced-motion y reduce densidad en pantallas pequeñas.
 */
export function Snowfall() {
  return (
    <div
      aria-hidden="true"
      className="print-hide pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {STARS.map((star, idx) => (
        <span
          key={`star-${idx}`}
          style={
            {
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              "--twinkle-duration": star.duration,
              "--twinkle-delay": star.delay,
            } as CSSProperties
          }
          className="star-twinkle absolute rounded-full bg-amber-200 shadow-[0_0_8px_rgba(253,230,138,0.9)]"
        />
      ))}

      {FUGACES.map((f, idx) => (
        <span
          key={`fugaz-${idx}`}
          style={
            {
              left: f.left,
              top: f.top,
              "--fugaz-duracion": f.duration,
              "--fugaz-retraso": f.delay,
            } as CSSProperties
          }
          className={`estrella-fugaz ${f.desktopOnly ? "hidden sm:block" : ""}`}
        />
      ))}

      {SNOWFLAKES.map((flake, idx) => {
        const style = {
          left: flake.left,
          top: "-12px",
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          "--snow-duration": flake.duration,
          "--snow-delay": flake.delay,
          "--snow-drift": flake.drift,
        } as CSSProperties;

        return (
          <span
            key={idx}
            style={style}
            className={`snowflake absolute rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] ${
              flake.desktopOnly ? "hidden sm:block" : "block"
            }`}
          />
        );
      })}
    </div>
  );
}
