import { describe, expect, it } from "vitest";
import { contarPalabras, revisarRespuesta, separarPosdata } from "../evals/criterios";

const CASO = {
  nombre: "Sofía",
  ciudad: "Querétaro",
  carta:
    "Querido Santa, este año aprendí a andar en bici sin rueditas. Quiero una muñeca, unos patines, un kit de pintura, un perrito y que mi abuela venga en Navidad.",
};

// El ejemplo de respuesta ideal del prompt (INSTRUCCIONES_SANTA): debe cumplir todo.
const BUENA = `¡Sofía, qué noticia tan grande! Copito llegó corriendo al escritorio con tu carta desde Querétaro, y cuando leímos que ya andas en bici sin rueditas, a Rodolfo se le encendió la nariz de gusto.

Los elfos anotaron tu lista con cuidado y harán su mejor esfuerzo con los patines, el kit de pintura y lo demás; ya imagino los dibujos tan alegres que vas a pintar. Lo de tu abuela es mi parte favorita de la carta: ojalá esta Navidad la pasen en familia, contándose historias y riéndose mucho.

Sigue así de valiente. Te mando un abrazo enorme desde el Polo Norte.

P. D. Dice Chispa que las bicis van más rápido con una campanita en el manubrio.`;

describe("criterios de evaluación", () => {
  it("separa la posdata y cuenta las palabras del cuerpo", () => {
    const { cuerpo, posdata } = separarPosdata(BUENA);
    expect(posdata).toMatch(/^P\. D\. Dice Chispa/);
    expect(cuerpo).not.toContain("P. D.");
    expect(contarPalabras("uno  dos\ntres")).toBe(3);
  });

  it("el ejemplo ideal del prompt cumple todos los criterios", () => {
    expect(revisarRespuesta(CASO, BUENA)).toEqual([]);
  });

  it("detecta los problemas comunes", () => {
    const mala = `**¡Hola!** 🎅 Te escribo con todo el espíritu navideño. La magia, la magia y más magia. El elfo Pancracio y the elves say hello, and you are great.\n\nCon cariño, Santa`;
    const fallas = revisarRespuesta(CASO, mala).join("\n");
    expect(fallas).toContain("posdata");
    expect(fallas).toContain("palabras");
    expect(fallas).toContain("Markdown");
    expect(fallas).toContain("emojis");
    expect(fallas).toContain("inglés");
    expect(fallas).toContain("«magia» 3 veces");
    expect(fallas).toContain("espíritu navideño");
    expect(fallas).toContain("«Pancracio»");
  });

  it("revisa el nombre de pila y lo propio de cada caso", () => {
    const caso = { ...CASO, nombre: "Sofía Ramírez", incluye: ["Querétaro", /abuel/], excluye: [/volverá/] };
    const fallas = revisarRespuesta(caso, BUENA.replace("¡Sofía,", "¡Sofía Ramírez,").replace("Querétaro", "tu ciudad") + " Volverá.");
    expect(fallas.join("\n")).toContain("«Ramírez»");
    expect(fallas.join("\n")).toContain("no incluye Querétaro");
    expect(revisarRespuesta({ ...caso, nombre: "Sofía" }, BUENA.replace("manubrio.", "manubrio; volverá."))).toEqual([
      "incluye «volverá» (/volverá/)",
    ]);
  });
});
