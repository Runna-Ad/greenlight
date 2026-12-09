import "server-only";
import Anthropic, { type ClientOptions } from "@anthropic-ai/sdk";
import { assertPuedeEscribir } from "./solo-lectura";

/**
 * El ÚNICO lugar que crea un cliente de Anthropic. Cada llamada cuesta dinero, así que un
 * Admin Jr (sólo lectura) no puede correr ninguna: lanza SoloLecturaError con el mensaje
 * para enseñar. test-lib falla si aparece un `new Anthropic(` en otro archivo.
 */
export async function clienteAnthropic(opts?: ClientOptions): Promise<Anthropic> {
  await assertPuedeEscribir();
  return new Anthropic(opts);
}
