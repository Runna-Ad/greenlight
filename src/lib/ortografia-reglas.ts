// Reglas de la casa para el corrector de H.Ü.E (deterministas, se prueban sin IA).

/** ¿La sugerencia sólo le pone tilde a "solo" (solo → sólo)? Se compara con la tilde
 *  quitada: si quedan iguales y la sugerencia trae más "sólo" que el original, es eso. */
/**
 * ¿La sugerencia le cambia la escritura a un término de marca? (equipo, 2026-12-15:
 * «Meses Sin Intereses» siempre salía corregido a «Meses sin Intereses»). Cuenta cuántas
 * veces aparece cada término TAL CUAL (mayúsculas incluidas) en el original y en la
 * sugerencia: si la sugerencia trae menos, el corrector lo está tocando y se descarta.
 */
export function cambiaTerminoDeMarca(original: string, sugerencia: string, terminos: readonly string[]): boolean {
  const cuenta = (s: string, t: string) => s.split(t).length - 1;
  return terminos.some((t) => cuenta(original, t) > cuenta(sugerencia, t));
}

export function agregaTildeASolo(original: string, sugerencia: string): boolean {
  const sinTilde = (s: string) => s.replace(/([sS])[óÓ]([lL][oO])/g, (_m, a: string, b: string) => `${a}o${b}`);
  const cuenta = (s: string) => (s.match(/s[óÓ]lo/gi) ?? []).length;
  return sinTilde(original).toLowerCase() === sinTilde(sugerencia).toLowerCase() && cuenta(sugerencia) > cuenta(original);
}
