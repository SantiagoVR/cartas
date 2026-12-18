import type { CartaPublica } from "@/lib/cartas";
import { estiloDe, santaDe } from "@/lib/postal";

/**
 * Dibuja la postal en un canvas de 1080 × 1350 (formato 4:5, ideal para
 * WhatsApp e Instagram) y la devuelve como PNG. No usa librerías externas:
 * los sellos se toman de los SVG ya dibujados en la postal en pantalla.
 */

const ANCHO = 1080;
const ALTO = 1350;
const MARCO = 44;
const MARGEN = 104;

function familia(variable: string, respaldo: string): string {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return valor ? `${valor}, ${respaldo}` : respaldo;
}

function svgAImagen(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copia.removeAttribute("class");
  // Firefox necesita un tamaño explícito para dibujar un SVG en canvas.
  const caja = svg.viewBox.baseVal;
  if (caja && caja.width && caja.height) {
    copia.setAttribute("width", String(caja.width * 4));
    copia.setAttribute("height", String(caja.height * 4));
  }
  const marcado = new XMLSerializer().serializeToString(copia);
  const url = URL.createObjectURL(new Blob([marcado], { type: "image/svg+xml;charset=utf-8" }));
  return new Promise((resolve, reject) => {
    const imagen = new Image();
    imagen.onload = () => {
      URL.revokeObjectURL(url);
      resolve(imagen);
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo convertir el sello a imagen."));
    };
    imagen.src = url;
  });
}

/** Parte el texto en líneas que caben en `ancho`, respetando los párrafos. */
function partirLineas(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[][] {
  return texto.split(/\n{2,}/).map((parrafo) => {
    const lineas: string[] = [];
    let actual = "";
    for (const palabra of parrafo.replace(/\s+/g, " ").trim().split(" ")) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (ctx.measureText(prueba).width > ancho && actual) {
        lineas.push(actual);
        actual = palabra;
      } else {
        actual = prueba;
      }
    }
    if (actual) lineas.push(actual);
    return lineas;
  });
}

function rectRedondeado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatearFecha(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" })
      .format(new Date(iso))
      .replace(/\./g, "");
  } catch {
    return "";
  }
}

export async function generarImagenPostal(
  carta: CartaPublica,
  tarjeta: HTMLElement | null
): Promise<Blob> {
  const estilo = estiloDe(carta);
  const serif = familia("--font-serif-display", "Georgia, serif");
  const sans = familia("--font-sans-body", "system-ui, sans-serif");
  const mano = familia("--font-caveat", "cursive");

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`700 54px ${serif}`),
    document.fonts.load(`400 32px ${sans}`),
    document.fonts.load(`700 80px ${mano}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("El navegador no permite dibujar la postal.");

  // Borde de correo aéreo
  ctx.fillStyle = "#fffdf9";
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.save();
  ctx.translate(ANCHO / 2, ALTO / 2);
  ctx.rotate(-Math.PI / 4);
  const diagonal = Math.hypot(ANCHO, ALTO);
  for (let x = -diagonal; x < diagonal; x += 80) {
    ctx.fillStyle = estilo.franjaA;
    ctx.fillRect(x, -diagonal, 26, diagonal * 2);
    ctx.fillStyle = estilo.franjaB;
    ctx.fillRect(x + 40, -diagonal, 26, diagonal * 2);
  }
  ctx.restore();

  // Papel con renglones
  const papelX = MARCO;
  const papelY = MARCO;
  const papelW = ANCHO - MARCO * 2;
  const papelH = ALTO - MARCO * 2;
  rectRedondeado(ctx, papelX, papelY, papelW, papelH, 28);
  ctx.fillStyle = estilo.papel;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = estilo.lineas;
  for (let y = papelY + 63; y < papelY + papelH; y += 64) {
    ctx.fillRect(papelX, y, papelW, 2);
  }
  ctx.restore();

  // Encabezado
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = estilo.franjaB;
  ctx.font = `700 24px ${sans}`;
  ctx.fillText(estilo.etiqueta.toUpperCase(), MARGEN, 150);
  ctx.fillStyle = estilo.tinta;
  ctx.font = `700 56px ${serif}`;
  let nombre = `Para: ${carta.nombre}`;
  while (ctx.measureText(nombre).width > 560 && nombre.length > 8) {
    nombre = `${nombre.slice(0, -2)}…`;
  }
  ctx.fillText(nombre, MARGEN, 222);
  ctx.fillStyle = estilo.tintaSuave;
  ctx.font = `500 28px ${sans}`;
  let destino = `Destino: ${carta.ciudad} · ${formatearFecha(carta.createdAt)}`;
  while (ctx.measureText(destino).width > 600 && destino.length > 12) {
    destino = `${destino.slice(0, -2)}…`;
  }
  ctx.fillText(destino, MARGEN, 270);

  // Sellos (copiados de la postal en pantalla)
  const sello = tarjeta?.querySelector<SVGSVGElement>("svg[data-sello]");
  const matasellos = tarjeta?.querySelector<SVGSVGElement>("svg[data-matasellos]");
  try {
    if (matasellos) {
      const img = await svgAImagen(matasellos);
      ctx.save();
      ctx.translate(ANCHO - MARGEN - 196, 162);
      ctx.rotate(-0.21);
      ctx.drawImage(img, -72, -72, 144, 144);
      ctx.restore();
    }
    if (sello) {
      const img = await svgAImagen(sello);
      ctx.drawImage(img, ANCHO - MARGEN - 160, 96, 160, 187);
    }
  } catch {
    // Si un navegador no puede rasterizar los SVG, la postal se genera sin sellos.
  }

  ctx.fillStyle = estilo.lineas;
  ctx.fillRect(MARGEN, 318, ANCHO - MARGEN * 2, 3);

  // Texto de Santa: se ajusta el tamaño para que quepa entre el encabezado y el pie
  const inicioTexto = 382;
  const finTexto = ALTO - 290;
  let tamano = 36;
  let parrafos: string[][] = [];
  let interlineado = 0;
  while (tamano >= 22) {
    ctx.font = `400 ${tamano}px ${sans}`;
    interlineado = Math.round(tamano * 1.55);
    parrafos = partirLineas(ctx, carta.respuesta, ANCHO - MARGEN * 2);
    const altoTotal = parrafos.reduce((suma, p) => suma + p.length * interlineado, 0) + (parrafos.length - 1) * interlineado * 0.6;
    if (inicioTexto + altoTotal <= finTexto) break;
    tamano -= 2;
  }
  ctx.fillStyle = estilo.tinta;
  let y = inicioTexto;
  for (const parrafo of parrafos) {
    for (const linea of parrafo) {
      ctx.fillText(linea, MARGEN, y);
      y += interlineado;
    }
    y += interlineado * 0.6;
  }

  // Pie: sello de cera y firma
  const pieY = ALTO - 200;
  ctx.fillStyle = estilo.lineas;
  ctx.fillRect(MARGEN, pieY - 50, ANCHO - MARGEN * 2, 3);

  // Santa temático (copiado de la postal); si no se puede, sello de cera
  const santa = santaDe(carta);
  const santaSvg = tarjeta?.querySelector<SVGSVGElement>("svg[data-santa]");
  let santaDibujado = false;
  if (santaSvg) {
    try {
      const img = await svgAImagen(santaSvg);
      ctx.drawImage(img, MARGEN - 12, pieY - 44, 156, 156);
      santaDibujado = true;
    } catch {
      // Se usa el sello de cera.
    }
  }
  if (!santaDibujado) {
    ctx.beginPath();
    ctx.arc(MARGEN + 60, pieY + 30, 46, 0, Math.PI * 2);
    ctx.fillStyle = estilo.acento;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(MARGEN + 60, pieY + 30, 32, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(252, 165, 165, 0.5)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fef2f2";
    ctx.font = `700 40px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("S", MARGEN + 60, pieY + 44);
    ctx.textAlign = "left";
  }

  const textoX = MARGEN + 160;
  ctx.fillStyle = estilo.tintaSuave;
  ctx.font = `500 28px ${sans}`;
  ctx.fillText("Con cariño,", textoX, pieY + 8);
  ctx.fillStyle = estilo.acento;
  ctx.font = `700 76px ${mano}`;
  ctx.fillText("Santa Claus", textoX - 2, pieY + 80);
  if (santa.variante !== "clasico") {
    ctx.fillStyle = estilo.tintaSuave;
    ctx.font = `700 20px ${sans}`;
    ctx.fillText(santa.titulo.toUpperCase(), textoX, pieY + 114);
  }

  ctx.fillStyle = estilo.tintaSuave;
  ctx.globalAlpha = 0.75;
  ctx.font = `600 22px ${sans}`;
  ctx.textAlign = "right";
  ctx.fillText("El Buzón de Santa", ANCHO - MARGEN, ALTO - MARCO - 34);
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo crear la imagen."))), "image/png");
  });
}

export function nombreArchivoPostal(carta: CartaPublica): string {
  const limpio = carta.nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `postal-de-santa-${limpio || "carta"}.png`;
}
