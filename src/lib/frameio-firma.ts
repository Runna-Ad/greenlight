// ¿Este aviso lo mandó Frame.io de verdad? (paso 6, 0121). Puro: se prueba en test-lib.
// Receta de Frame.io (developer.frame.io/platform/v4/docs/guides/webhooks.md, leída 2026-12-14):
//   firma = "v0=" + hex(HMAC-SHA256(secreto, "v0:" + timestamp + ":" + cuerpo crudo))
// en los encabezados X-Frameio-Signature y X-Frameio-Request-Timestamp (segundos). Un aviso de
// más de 5 minutos se rechaza (contra repetir uno viejo).

import { createHmac, timingSafeEqual } from "node:crypto";

export const VENTANA_FIRMA_S = 300;

export function firmaFrameio(secreto: string, timestamp: string, cuerpo: string): string {
  return "v0=" + createHmac("sha256", secreto).update(`v0:${timestamp}:${cuerpo}`).digest("hex");
}

export function firmaValida(
  secreto: string,
  timestamp: string | null,
  cuerpo: string,
  firma: string | null,
  ahoraS: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!secreto || !timestamp || !firma || !/^\d{9,11}$/.test(timestamp)) return false;
  if (Math.abs(ahoraS - Number(timestamp)) > VENTANA_FIRMA_S) return false;
  const esperada = Buffer.from(firmaFrameio(secreto, timestamp, cuerpo));
  const dada = Buffer.from(firma.trim());
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}
