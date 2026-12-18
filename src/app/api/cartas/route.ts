import { NextResponse } from "next/server";
import { obtenerCartasRecientesEnCache } from "@/lib/almacenCartas";

/**
 * Nunca se sirve una copia generada en la compilación. La lista sí se reutiliza
 * 30 s en la memoria de cada instancia (ver obtenerCartasRecientesEnCache).
 */
export const dynamic = "force-dynamic";

/**
 * Las 20 cartas más recientes, de la más nueva a la más antigua. Solo devuelve
 * id, nombre, ciudad, respuesta y createdAt, más temas y estilo para dibujar la
 * postal; nunca el texto de la carta.
 */
export async function GET() {
  try {
    const cartas = await obtenerCartasRecientesEnCache();
    return NextResponse.json({ cartas }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error(
      "Error al leer las cartas recientes de Firestore:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "No se pudieron cargar las cartas recientes en este momento." },
      { status: 500 }
    );
  }
}
