// Plan de Rodaje (0105) — reglas puras: copiar el guion, limpiar lo que manda el navegador,
// comparar los diálogos contra lo aprobado y aplicar lo que la persona decide. Sin
// `server-only`: las usan el editor, las acciones, el PDF y test-lib.
import { desmarcarNegrita, sinResaltado } from "./negrita.ts";
import { encabezadoPlano } from "./plantilla.ts";
import type { ClienteCuentas, Talento } from "./talentos.ts";

// El PDF importa sólo este archivo: las marcas (negrita y resaltado) salen por aquí.
export { leerMarcas, tramosDe, type Tramo } from "./marcas.ts";

/** Antes 4; con la burbuja «+N» de la cabecera caben más (Pedro 2026-12-04). En el PDF van 4 por renglón. */
export const MAX_TALENTOS = 12;
export const MAX_BLOQUES = 100;

/** Un plano del plan. `origen` = el plano de Creativo del que se copió (null = lo agregó Producción). */
export type Bloque = {
  id: string;
  origen: string | null;
  titulo: string;
  accion: string;
  dialogo: string;
  comentario: string;
};

/** Una diferencia que alguien decidió dejar: vuelve a salir si cambia cualquiera de los dos textos. */
export type Dejado = { clave: string; aprobado: string; mio: string };

/** Lo que edita la pantalla (la fecha va aparte: es la de la tarjeta). */
export type PlanEditable = {
  locacion_id: string | null;
  horizontal: boolean;
  vertical: boolean;
  notas: string;
  props: string;
  vestuario: string;
  /** Fin del llamado, "HH:MM" o null. El inicio es la hora de la tarjeta (`ideas.filmacion_hora`). */
  llamado_fin: string | null;
  talento_ids: string[];
  bloques: Bloque[];
};

export type PlanGuardado = PlanEditable & { version: number; dejados: Dejado[] };

/** Lo que se lee de un plano de Creativo. */
export type PlanoAprobado = { id: string; orden: number; titulo: string | null; accion: string | null; dialogo: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Muy por encima de un guion de verdad: lo que Creativo escribió siempre se puede copiar y guardar.
const LARGO = { titulo: 2000, accion: 20_000, dialogo: 20_000, comentario: 4000, notas: 4000 } as const;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Topes del plan ENTERO: sin ellos un plan enorme traba el servidor al hacer el PDF. */
const MAX_LETRAS = 60_000;
const MAX_RENGLONES = 1500;

/** El error de un plan que no cabe en los topes, o null. Lo usan copiar, guardar y decidir. */
export function excesoDePlan(bloques: Bloque[]): string | null {
  if (bloques.length > MAX_BLOQUES) return `Son máximo ${MAX_BLOQUES} planos por plan (este tiene ${bloques.length}).`;
  let letras = 0;
  let renglones = 0;
  for (let i = 0; i < bloques.length; i++) {
    for (const k of ["titulo", "accion", "dialogo", "comentario"] as const) {
      const v = bloques[i][k];
      if (v.length > LARGO[k]) return `El plano ${i + 1} tiene un texto demasiado largo.`;
      letras += v.length;
      renglones += v.split("\n").length;
    }
  }
  if (letras > MAX_LETRAS || renglones > MAX_RENGLONES) return "El plan es demasiado largo. Divide o acorta los planos.";
  return null;
}

const plano = (s: string | null | undefined): string => desmarcarNegrita(s ?? "").texto.trim();

/**
 * El número de «Plano N» de cada encabezado, según su lugar en el plan. Sólo toca el número: el resto
 * del encabezado queda como se escribió, y uno sin «Plano N» (o vacío) no se toca; tampoco un número
 * con letra o decimal («Plano 3A», «Plano 2.1»), que alguien puso así a propósito. Se llama cuando se
 * agrega, quita o mueve un plano; escribir un número a mano se respeta hasta el siguiente movimiento.
 */
export const renumerar = (bloques: Bloque[]): Bloque[] =>
  bloques.map((b, i) => {
    const titulo = b.titulo.replace(/^(\s*plano\s*#?\s*)\d+(?![\p{L}\d]|\.\d)/iu, (_m, antes: string) => `${antes}${i + 1}`);
    return titulo === b.titulo ? b : { ...b, titulo };
  });

// Mover, agregar, quitar y deshacer van por el `id` del plano, no por su lugar: un doble clic o un
// «Deshacer» después de otro movimiento no caen en el plano equivocado (Pedro 2026-12-04). Todas
// devuelven la lista ya renumerada; si no hay nada que hacer, la misma lista.

/** Sube (-1) o baja (+1) un plano un lugar. */
export function moverBloque(bs: Bloque[], id: string, d: -1 | 1): Bloque[] {
  const i = bs.findIndex((b) => b.id === id);
  const j = i + d;
  if (i < 0 || j < 0 || j >= bs.length) return bs;
  const out = [...bs];
  [out[i], out[j]] = [out[j], out[i]];
  return renumerar(out);
}

/** Pone `nuevo` justo debajo del plano `despuesDe` (null = al principio). */
export function agregarBloque(bs: Bloque[], despuesDe: string | null, nuevo: Bloque): Bloque[] {
  if (bs.length >= MAX_BLOQUES || bs.some((b) => b.id === nuevo.id)) return bs;
  const i = despuesDe === null ? -1 : bs.findIndex((b) => b.id === despuesDe);
  if (despuesDe !== null && i < 0) return renumerar([...bs, nuevo]);
  return renumerar([...bs.slice(0, i + 1), nuevo, ...bs.slice(i + 1)]);
}

/** Quita un plano. `antes` = el id del que iba arriba (para «Deshacer»); null si era el primero. */
export function quitarBloque(bs: Bloque[], id: string): { bloques: Bloque[]; antes: string | null } {
  const i = bs.findIndex((b) => b.id === id);
  if (i < 0) return { bloques: bs, antes: null };
  return { bloques: renumerar(bs.filter((b) => b.id !== id)), antes: i > 0 ? bs[i - 1].id : null };
}

/** «Deshacer» de quitar: vuelve debajo del que tenía arriba, donde esté ese ahora. */
export function devolverBloque(bs: Bloque[], b: Bloque, antes: string | null): Bloque[] {
  if (bs.some((x) => x.id === b.id)) return bs;
  return agregarBloque(bs, antes !== null && bs.some((x) => x.id === antes) ? antes : null, b);
}

const bloqueDe = (p: PlanoAprobado, numero: number, id: string): Bloque => ({
  id,
  origen: p.id,
  titulo: encabezadoPlano(p.titulo, numero),
  // La acción conserva las negritas del guion (`**así**`). El resaltado del guion es una nota de
  // Creativo y no se copia: en el plan, Producción pone el suyo con el botón. El diálogo no lleva marcas.
  accion: sinResaltado(p.accion ?? "").trim(),
  dialogo: plano(p.dialogo),
  comentario: "",
});

/** El guion como bloques: encabezado, acción y diálogo (Pedro, P8). Un plano vacío no pasa, y los
 *  números quedan corridos (sin el hueco del que no pasó). */
export function copiarGuion(planos: PlanoAprobado[], nuevoId: () => string): Bloque[] {
  return [...planos]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => plano(p.titulo) || plano(p.accion) || plano(p.dialogo))
    .map((p, i) => bloqueDe(p, i + 1, nuevoId()));
}

/** Limpia lo que manda el navegador. El error es para el usuario; nada se recorta en silencio. */
export function limpiarPlan(e: unknown): { ok: true; plan: PlanEditable } | { ok: false; error: string } {
  const mal = { ok: false as const, error: "No se pudo leer el plan. Recarga e intenta de nuevo." };
  if (!e || typeof e !== "object") return mal;
  const x = e as Record<string, unknown>;
  if (x.locacion_id !== null && !(typeof x.locacion_id === "string" && UUID.test(x.locacion_id))) return mal;
  if (typeof x.horizontal !== "boolean" || typeof x.vertical !== "boolean" || typeof x.notas !== "string") return mal;
  if (x.notas.length > LARGO.notas) return { ok: false, error: "Las notas de props y vestuario son demasiado largas." };
  if (typeof x.props !== "string" || typeof x.vestuario !== "string") return mal;
  if (x.props.length > LARGO.notas) return { ok: false, error: "Las notas de props son demasiado largas." };
  if (x.vestuario.length > LARGO.notas) return { ok: false, error: "Las notas de vestuario son demasiado largas." };
  if (x.llamado_fin !== null && !(typeof x.llamado_fin === "string" && HORA.test(x.llamado_fin))) {
    return { ok: false, error: "La hora de fin del llamado no es válida." };
  }
  if (!Array.isArray(x.talento_ids) || !x.talento_ids.every((t) => typeof t === "string" && UUID.test(t))) return mal;
  const talento_ids = [...new Set(x.talento_ids as string[])];
  if (talento_ids.length > MAX_TALENTOS) return { ok: false, error: `Son máximo ${MAX_TALENTOS} talentos por plan.` };
  if (!Array.isArray(x.bloques)) return mal;
  if (x.bloques.length > MAX_BLOQUES) return { ok: false, error: `Son máximo ${MAX_BLOQUES} planos por plan.` };
  const bloques: Bloque[] = [];
  const vistos = new Set<string>();
  for (const b of x.bloques as Record<string, unknown>[]) {
    if (!b || typeof b !== "object") return mal;
    if (typeof b.id !== "string" || !UUID.test(b.id) || vistos.has(b.id)) return mal;
    if (b.origen !== null && !(typeof b.origen === "string" && UUID.test(b.origen))) return mal;
    for (const k of ["titulo", "accion", "dialogo", "comentario"] as const) {
      if (typeof b[k] !== "string") return mal;
    }
    vistos.add(b.id);
    bloques.push({
      id: b.id,
      origen: b.origen as string | null,
      titulo: b.titulo as string,
      accion: b.accion as string,
      dialogo: b.dialogo as string,
      comentario: b.comentario as string,
    });
  }
  const exceso = excesoDePlan(bloques);
  if (exceso) return { ok: false, error: exceso };
  return {
    ok: true,
    plan: {
      locacion_id: x.locacion_id as string | null,
      horizontal: x.horizontal,
      vertical: x.vertical,
      notas: x.notas,
      props: x.props,
      vestuario: x.vestuario,
      llamado_fin: x.llamado_fin as string | null,
      talento_ids,
      bloques,
    },
  };
}

// ── Revisión de diálogos (P7): comparación de texto, nunca cambia sola ──────────

/** Dos diálogos son el mismo si sólo difieren en espacios o en las marcas de negrita. */
export const normalizarDialogo = (s: string | null | undefined): string => plano(s).normalize("NFC").replace(/\s+/g, " ").trim();

export type Diferencia = {
  /** `b:<bloque>` o `o:<plano de Creativo>`: estable entre revisiones. */
  clave: string;
  tipo: "cambio" | "falta" | "sobra";
  titulo: string;
  mio: string;
  aprobado: string;
};

/**
 * Con qué plano de Creativo va cada bloque. Primero por su `origen`; volver a pegar el guion le da
 * ids NUEVOS a todos los planos, así que un bloque cuyo origen ya no existe se empareja con un plano
 * libre: el que diga lo mismo, o si no, el siguiente en orden.
 */
export function emparejar(bloques: Bloque[], planos: PlanoAprobado[]): Map<string, PlanoAprobado> {
  const orden = [...planos].sort((a, b) => a.orden - b.orden);
  const porId = new Map(orden.map((p) => [p.id, p]));
  const cubiertos = new Set<string>();
  const par = new Map<string, PlanoAprobado>();
  const unir = (b: Bloque, p: PlanoAprobado) => {
    par.set(b.id, p);
    cubiertos.add(p.id);
  };
  for (const b of bloques) {
    // Sólo el primer bloque de un plano se compara con él; un segundo cuenta como agregado.
    const p = b.origen && !cubiertos.has(b.origen) ? porId.get(b.origen) : undefined;
    if (p) unir(b, p);
  }
  const sueltos = bloques.filter((b) => !par.has(b.id) && (b.origen === null || !porId.has(b.origen)));
  for (const b of sueltos) {
    const dice = normalizarDialogo(b.dialogo);
    const p = dice ? orden.find((x) => !cubiertos.has(x.id) && normalizarDialogo(x.dialogo) === dice) : undefined;
    if (p) unir(b, p);
  }
  for (const b of sueltos) {
    if (par.has(b.id) || b.origen === null || !normalizarDialogo(b.dialogo)) continue;
    const p = orden.find((x) => !cubiertos.has(x.id) && normalizarDialogo(x.dialogo));
    if (p) unir(b, p);
  }
  return par;
}

/** Todas las diferencias, en el orden del plan (las que faltan, al final). */
export function diferencias(bloques: Bloque[], planos: PlanoAprobado[]): Diferencia[] {
  const orden = [...planos].sort((a, b) => a.orden - b.orden);
  const par = emparejar(bloques, planos);
  const cubiertos = new Set([...par.values()].map((p) => p.id));
  const out: Diferencia[] = [];
  bloques.forEach((b, i) => {
    const titulo = b.titulo.trim() || `Plano ${i + 1}`;
    const p = par.get(b.id);
    if (p) {
      if (normalizarDialogo(b.dialogo) !== normalizarDialogo(p.dialogo)) {
        out.push({ clave: `b:${b.id}`, tipo: "cambio", titulo, mio: plano(b.dialogo), aprobado: plano(p.dialogo) });
      }
    } else if (normalizarDialogo(b.dialogo)) {
      out.push({ clave: `b:${b.id}`, tipo: "sobra", titulo, mio: plano(b.dialogo), aprobado: "" });
    }
  });
  orden.forEach((p, i) => {
    if (cubiertos.has(p.id) || !normalizarDialogo(p.dialogo)) return;
    out.push({ clave: `o:${p.id}`, tipo: "falta", titulo: encabezadoPlano(p.titulo, i + 1), mio: "", aprobado: plano(p.dialogo) });
  });
  return out;
}

const mismoDejado = (d: Diferencia, x: Dejado): boolean =>
  x.clave === d.clave &&
  normalizarDialogo(x.aprobado) === normalizarDialogo(d.aprobado) &&
  normalizarDialogo(x.mio) === normalizarDialogo(d.mio);

/** Las que faltan por decidir: se dejó una versión exacta, y ninguna de las dos cambió desde entonces. */
export const pendientes = (difs: Diferencia[], dejados: Dejado[]): Diferencia[] =>
  difs.filter((d) => !dejados.some((x) => mismoDejado(d, x)));

export type Decision = { clave: string; accion: "usar" | "dejar"; mio: string; aprobado: string };

export type ResultadoDecision =
  | { ok: true; bloques: Bloque[]; dejados: Dejado[]; recienDejados: Diferencia[] }
  | { ok: false; error: string };

/**
 * Aplica lo que la persona decidió. Cada decisión trae los DOS textos que vio: si alguno cambió
 * mientras tanto, no se aplica nada y se pide revisar de nuevo. Lo aprobado sale de `planos`,
 * nunca de lo que manda el navegador.
 */
export function aplicarDecisiones(
  bloques: Bloque[],
  planos: PlanoAprobado[],
  dejados: Dejado[],
  decisiones: Decision[],
  nuevoId: () => string,
): ResultadoDecision {
  const otra = { ok: false as const, error: "Un diálogo cambió mientras revisabas. Vuelve a revisar los diálogos." };
  const difs = diferencias(bloques, planos);
  const porClave = new Map(difs.map((d) => [d.clave, d]));
  const orden = [...planos].sort((a, b) => a.orden - b.orden);
  // Los bloques quedan ligados a los planos de HOY (por si el guion se volvió a pegar).
  const par = emparejar(bloques, planos);
  let salida = bloques.map((b) => ({ ...b, origen: par.get(b.id)?.id ?? b.origen }));
  // Se conserva lo dejado que sigue siendo una diferencia real; lo demás ya no aplica.
  let restantes = dejados.filter((x) => difs.some((d) => mismoDejado(d, x)));
  const recienDejados: Diferencia[] = [];
  const vistas = new Set<string>();
  for (const dec of decisiones) {
    const d = porClave.get(dec.clave);
    if (!d || vistas.has(dec.clave)) return otra;
    if (normalizarDialogo(d.mio) !== normalizarDialogo(dec.mio) || normalizarDialogo(d.aprobado) !== normalizarDialogo(dec.aprobado)) return otra;
    vistas.add(dec.clave);
    restantes = restantes.filter((x) => x.clave !== d.clave);
    if (dec.accion === "dejar") {
      restantes.push({ clave: d.clave, aprobado: d.aprobado, mio: d.mio });
      recienDejados.push(d);
    } else if (d.tipo === "falta") {
      const planoId = d.clave.slice(2);
      const i = orden.findIndex((p) => p.id === planoId);
      const nuevo = bloqueDe(orden[i], i + 1, nuevoId());
      // Después del último plano ANTERIOR que sí está en el plan; si no hay, al principio.
      const anteriores = new Set(orden.slice(0, i).map((p) => p.id));
      let pos = -1;
      salida.forEach((b, j) => {
        if (b.origen && anteriores.has(b.origen)) pos = j;
      });
      // Entró un plano en medio: los números de los encabezados se recorren.
      salida = renumerar([...salida.slice(0, pos + 1), nuevo, ...salida.slice(pos + 1)]);
    } else {
      const id = d.clave.slice(2);
      salida = salida.map((b) => (b.id === id ? { ...b, dialogo: d.aprobado } : b));
    }
  }
  const exceso = excesoDePlan(salida);
  if (exceso) return { ok: false, error: exceso };
  return { ok: true, bloques: salida, dejados: restantes, recienDejados };
}

/** El renglón del aviso de Slack: qué se dejó y qué decía lo aprobado (o Creativo, si aún no es Greenlit). */
export function detalleDejados(difs: Diferencia[], aprobada: boolean): string {
  const fuente = aprobada ? "aprobado" : "Creativo";
  const corto = (s: string) => (s.replace(/\s+/g, " ").trim() || "(sin diálogo)").slice(0, 140);
  return difs
    .slice(0, 6)
    .map((d) => `${d.titulo}: plan «${corto(d.mio)}», ${fuente} «${corto(d.aprobado)}».`)
    .concat(difs.length > 6 ? [`Y ${difs.length - 6} más.`] : [])
    .join("\n");
}

// ── Locación y talentos ────────────────────────────────────────────────────────

export const MAX_DIRECCION = 300;

export function limpiarLocacion(
  nombre: unknown,
  url: unknown,
  direccion: unknown,
): { ok: true; nombre: string; maps_url: string | null; direccion: string | null } | { ok: false; error: string } {
  const n = typeof nombre === "string" ? nombre.replace(/\s+/g, " ").trim() : "";
  if (!n) return { ok: false, error: "Escribe el nombre de la locación." };
  if (n.length > 120) return { ok: false, error: "El nombre de la locación es demasiado largo." };
  let u = typeof url === "string" ? url.trim() : "";
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
  if (u) {
    // Sin usuario en la dirección: «https://google.com@otro.com» se ve como Google y lleva a otro lado.
    const d = URL.canParse(u) ? new URL(u) : null;
    if (u.length > 500 || /\s/.test(u) || !d || !d.hostname.includes(".") || d.username || d.password) {
      return { ok: false, error: "El link de Google Maps no parece una dirección web." };
    }
  }
  const dir = typeof direccion === "string" ? direccion.replace(/\s+/g, " ").trim() : "";
  if (dir.length > MAX_DIRECCION) return { ok: false, error: "La dirección es demasiado larga." };
  return { ok: true, nombre: n, maps_url: u || null, direccion: dir || null };
}

type LinkYDireccion = { maps_url: string | null; direccion: string | null };

/** «Agregar» con un nombre que ya está: sólo completa lo que falta, y nunca junta el link de un lugar
 *  con la dirección de otro. Igual a `ya` = no hay nada que cambiar. */
export function completarLocacion(ya: LinkYDireccion, nueva: LinkYDireccion): LinkYDireccion {
  const choca = (k: "maps_url" | "direccion") => ya[k] !== null && nueva[k] !== null && ya[k] !== nueva[k];
  if (choca("maps_url") || choca("direccion")) return { maps_url: ya.maps_url, direccion: ya.direccion };
  return { maps_url: ya.maps_url ?? nueva.maps_url, direccion: ya.direccion ?? nueva.direccion };
}

/** Un link corto de Google Maps: lo único que el servidor abre para leer la dirección. */
export const esLinkCorto = (url: string): boolean =>
  URL.canParse(url) && new URL(url).protocol === "https:" && new URL(url).host === "maps.app.goo.gl";

/** La dirección de la calle que trae un link LARGO de Google Maps. Un negocio («Centro de Servicio X»)
 *  no es una dirección: pide un número y una coma. */
export function direccionEnLink(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const u = new URL(url);
  if (!/^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(u.hostname)) return null;
  let t = u.searchParams.get("q") ?? "";
  const m = /\/maps\/place\/([^/]+)/.exec(u.pathname);
  if (m) {
    try {
      t = decodeURIComponent(m[1].replace(/\+/g, " "));
    } catch {
      return null;
    }
  }
  t = t.replace(/\s+/g, " ").trim();
  // «19.34,-99.18» son coordenadas, no una dirección.
  if (!/\d/.test(t) || !t.includes(",") || !/\p{L}{3}/u.test(t) || t.length > MAX_DIRECCION) return null;
  return t;
}

/** ¿Aprobado para la cuenta de esta tarea? Con marca, por esa marca (o el cliente entero, si no tiene marcas). */
export function aprobadoPara(
  t: Pick<Talento, "cuenta_clientes" | "cuenta_marcas">,
  clienteId: string,
  marcaId: string | null,
  cuentas: ClienteCuentas[],
): boolean {
  if (t.cuenta_clientes.includes(clienteId)) return true;
  if (marcaId) return t.cuenta_marcas.includes(marcaId);
  const marcas = cuentas.find((c) => c.id === clienteId)?.marcas ?? [];
  return marcas.some((m) => t.cuenta_marcas.includes(m.id));
}

/** Primer nombre y primer apellido, como en la maqueta. */
export const nombreCorto = (nombres: string, apellidos: string | null): { nombre: string; apellido: string } => ({
  nombre: nombres.trim().split(/\s+/)[0] ?? "",
  apellido: (apellidos ?? "").trim().split(/\s+/)[0] ?? "",
});

/** La línea de la i de información (Pedro: la nomenclatura del texto, no la de la maqueta). */
export const NOMENCLATURA =
  "FS - Full Shot | AS - American Shot | MS - Medium Shot | MCU - Medium Close Up | CU - Close Up | ECU - Extreme Close Up";
