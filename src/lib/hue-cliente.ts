/**
 * Las partes de las instrucciones de H.Ü.E que dependen del CLIENTE de la tarea.
 *
 * DiDi conserva su texto letra por letra (mismo resultado y mismo cache de prompt que antes).
 * Cualquier otro cliente recibe la versión neutral: nombra a SU cliente y a SU marca y no
 * hereda las reglas de DiDi (CASHBACK, MSI, CAT, «crédito», m.n., Notion). Sus reglas
 * propias llegan aparte, por el HÜE Hub y la base de conocimiento de ese cliente.
 *
 * Sin imports a propósito: lo prueba test-lib tal cual.
 */

export type ClienteHue = {
  /** true = DiDi, o no se pudo saber (falla hacia el comportamiento de siempre). */
  esDidi: boolean;
  cliente: string | null;
  marca: string | null;
};

const nombreMarca = (c: ClienteHue): string | null => c.marca?.trim() || c.cliente?.trim() || null;

/** Fragmentos del prefijo estable del writer, en el orden en que se concatenan. */
export function textosWriter(c: ClienteHue, modo: "guion" | "copy") {
  if (c.esDidi) {
    return {
      rol: "Eres H.Ü.E, el escritor creativo de la agencia Rünna para anuncios de DiDi. Tu trabajo: ",
      ejemplosFijos:
        " (p. ej. \"6% de CASHBACK\", \"sin anualidad\", " +
        "\"MSI\")",
      negrita:
        "- NEGRITA obligatoria: encierra en `**…**` cada NOMBRE DE MARCA (DiDi, DiDi Card, DiDi Préstamos, " +
        "DiDi Finanzas) y cada SELLING POINT / beneficio clave (línea de crédito, CASHBACK*, sin anualidad, " +
        "MSI, aprobación en minutos, etc.) DENTRO del copy y del diálogo. Ej.: `con tu **DiDi Card** obtienes " +
        "**hasta 6% de CASHBACK***`. Es negrita de énfasis (markdown `**`), no toques su texto.\n",
      legal:
        "- NO escribas el texto legal ni el CAT: el legal se adjunta aparte desde la biblioteca. Sólo, si una " +
        "regla lo pide (p. ej. CASHBACK/MSI → `*Aplican`), deja el asterisco `*` donde corresponda en el copy.\n",
      respeta:
        "- RESPETA las reglas de marca que te paso (CTA por plataforma, timeframes por marca, conteo de " +
        "beneficios por duración, asterisco de CASHBACK/MSI).\n",
      pesosYNotion:
        "- Toda cifra en pesos va con $ y m.n. (ej. \"$4,000 m.n.\"), nunca sólo \"$4,000\" ni \"pesos\".\n" +
        "- CIFRAS VIGENTES: los documentos cuyo título empieza con \"Notion ·\" son la fuente de verdad de HOY " +
        "(selling points, límites de crédito, porcentajes, tasas, tiempos). Si otro documento o un guión ganador " +
        "trae una cifra distinta, es VIEJA: usa la de Notion (o la del brief de esta tarea).\n",
      primerPlano: modo === "guion" ? "servicio (\"DiDi Card\" o \"DiDi Préstamos\").\n" : "",
    };
  }
  const marca = nombreMarca(c);
  const cliente = c.cliente?.trim();
  return {
    rol: `Eres H.Ü.E, el escritor creativo de la agencia Rünna para anuncios de ${cliente || "este cliente"}. Tu trabajo: `,
    ejemplosFijos: "",
    negrita:
      "- NEGRITA obligatoria: encierra en `**…**` cada NOMBRE DE MARCA o de producto" +
      (marca ? ` (p. ej. **${marca}**)` : "") +
      " y cada SELLING POINT / beneficio clave DENTRO del copy y del diálogo. Es negrita de énfasis " +
      "(markdown `**`), no toques su texto.\n",
    legal:
      "- NO escribas el texto legal: se adjunta aparte desde la biblioteca. Sólo, si una regla lo pide, " +
      "deja el asterisco `*` donde corresponda en el copy.\n",
    respeta: "- RESPETA las reglas de marca que te paso.\n",
    pesosYNotion: "",
    primerPlano: modo === "guion" ? (marca ? `producto o la marca ("${marca}").\n` : "producto o la marca.\n") : "",
  };
}

/** Fragmentos del corrector de ortografía que nombran marcas o reglas legales. */
export function textosOrtografia(c: ClienteHue) {
  if (c.esDidi) {
    return {
      marcas: "marca (DiDi, DiDi Card, CASHBACK, «Meses Sin Intereses» con mayúsculas, MSI), ni los anglicismos deliberados.\n",
      // Se escriben así en los claims aprobados de DiDi: una sugerencia que los cambie se descarta.
      terminos: ["Meses Sin Intereses", "MSI", "DiDi Card", "DiDi", "CASHBACK"],
      ejemploCuenta: "en una simulación de crédito, el pago quincenal × el nº de quincenas no corresponde al monto + intereses; ",
      legal:
        "- 'legal': falta o está mal un marcador legal REQUERIDO. Reglas ESTRICTAS:\n" +
        "  · 'MSI'/'meses sin intereses' sin '*'.\n" +
        "  · una simulación de crédito SIN su nota al pie ('*Ejemplo de un crédito … interés ordinario anual del …%').\n" +
        "  · una cifra MÁXIMA (límite de crédito, CASHBACK*, quincenas, minutos) sin la palabra 'hasta'.\n" +
        "  En 'problema' di QUÉ falta y dónde (cita el fragmento). " +
        "(NO escribas el texto legal completo; sólo señala la falta.)\n",
    };
  }
  const marca = nombreMarca(c);
  return {
    marcas: `marca${marca ? ` (${marca})` : ""}, ni los anglicismos deliberados.\n`,
    terminos: marca ? [marca] : [],
    ejemploCuenta: "un precio con descuento que no corresponde al precio original menos el porcentaje; ",
    legal:
      "- 'legal': un marcador legal que el propio copy deja colgado: un '*' sin su nota, o una nota sin su '*'. " +
      "En 'problema' di QUÉ falta y dónde (cita el fragmento). " +
      "(NO escribas el texto legal completo; sólo señala la falta.)\n",
  };
}
