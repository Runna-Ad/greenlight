// El token de mes de los nombres de archivo: MES + AA (ej. "AUG26").
//
// Antes cada lugar pegaba un "26" fijo al mes escrito, así que en enero de 2027
// un brief nuevo habría salido "JAN26". Ahora el año sale de aquí, en un solo
// lugar, con la regla que eligió Pedro el 2026-12-09: el mes MÁS CERCANO a hoy
// (fecha de Ciudad de México), hasta 6 meses adelante o 5 atrás.
//   · 15 dic 2026, escriben JAN → JAN27 (los briefs se hacen un mes antes).
//   · 5 ene 2027, escriben DEC → DEC26 (un brief tardío del mes pasado).
// Si lo escrito ya trae año ("AUG26") se deja tal cual. Si no es un mes que
// reconozcamos, lleva el año de hoy (como antes llevaba el "26").

export const ZONA_MES = "America/Mexico_City";

// Abreviaturas en inglés (las que usa DiDi) y en español, por si alguien escribe ENE.
const MES_NUM: Record<string, number> = {
  JAN: 1, ENE: 1, FEB: 2, MAR: 3, APR: 4, ABR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, AGO: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12, DIC: 12,
};

/** Año y mes de `hoy` en Ciudad de México. */
function hoyEnMexico(hoy: Date): { anio: number; mes: number } {
  const [anio, mes] = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_MES, year: "numeric", month: "2-digit",
  }).format(hoy).split("-").map(Number);
  return { anio, mes };
}

/** El año (4 dígitos) que le toca al mes escrito, o el de hoy si no es un mes conocido. */
export function anioDelMes(mes: string, hoy: Date = new Date()): number {
  const ahora = hoyEnMexico(hoy);
  const num = MES_NUM[mes.trim().toUpperCase().slice(0, 3)];
  if (!num) return ahora.anio;
  const dif = num - ahora.mes; // −11 … +11
  if (dif < -5) return ahora.anio + 1; // ej. dic → JAN: es el enero que viene
  if (dif > 6) return ahora.anio - 1;  // ej. ene → DEC: es el diciembre que pasó
  return ahora.anio;
}

/** "aug" → "AUG26". Vacío → "". Si ya trae año al final ("AUG26"), se deja tal cual. */
export function mesToken(mes: string, hoy: Date = new Date()): string {
  const m = mes.trim().toUpperCase();
  if (!m) return "";
  if (/\d{2}$/.test(m)) return m;
  return `${m}${String(anioDelMes(m, hoy) % 100).padStart(2, "0")}`;
}
