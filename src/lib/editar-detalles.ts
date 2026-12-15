// Editar los detalles de una tarea ya creada (Pedro, 2026-12-15): Tipo de contenido,
// Canales, Tamaños, Marca, Género y Formato. Lógica PURA (sin Supabase) para que la usen
// la página (opciones), la acción del servidor (validar + archivos) y los tests.
// Los archivos salen de la MISMA regla del Nuevo brief (combosDeTarjeta + la tabla
// tamaño↔canal del cliente): editar da lo mismo que haber creado la tarea así.

import { namingKindForTipo } from "./filename.ts";
import { plantillaPara, type Plantilla } from "./plantilla.ts";
import { entradasUnicas, opciones, type FormularioCliente, type ReglasTamano } from "./formulario-cliente.ts";
import { cleanSize, combosDeTarjeta, tarjetaEnBlanco, type AssetCombo } from "./intake-crear.ts";

/** Una opción con su código (lo que se guarda) y su texto (lo que se ve). */
export type Opcion = { code: string; label: string };

/** Lo que se puede elegir en cada campo, de las listas del cliente para la división de la tarea. */
export type OpcionesDetalles = {
  tipos: string[];
  plataformas: Opcion[];
  tamanos: string[];
  marcas: string[];
  generos: Opcion[];
  formatos: Opcion[];
};

/** Los valores de una tarea, tal como se guardan. */
export type Detalles = {
  tipo: string | null;
  plataformas: string[];
  tamanos: string[];
  /** Nombre de la marca (o null). */
  marca: string | null;
  genero: string | null;
  formato: string | null;
};

const unico = (o: Opcion[]): Opcion[] => {
  const vistos = new Set<string>();
  return o.filter((x) => !vistos.has(x.code) && vistos.add(x.code));
};

export function opcionesDetalles(
  form: Pick<FormularioCliente, "listas" | "marcas">,
  divisionId: string | null,
): OpcionesDetalles {
  const conCodigo = (set: string): Opcion[] =>
    unico(entradasUnicas(form, set, divisionId).map((e) => ({ code: e.code, label: e.label || e.code })));
  return {
    tipos: opciones(form, "tipo", divisionId),
    plataformas: conCodigo("plataforma"),
    tamanos: [...new Set(opciones(form, "tamano", divisionId).map(cleanSize).filter(Boolean))],
    marcas: [...form.marcas],
    generos: conCodigo("genero"),
    formatos: conCodigo("formato"),
  };
}

/**
 * Lo que está mal con unos detalles, o null. Un valor que la tarea YA tenía se acepta
 * aunque hoy no esté en la lista (una lista que cambió no bloquea editar otro campo).
 */
export function errorDetalles(nuevo: Detalles, antes: Detalles, op: OpcionesDetalles): string | null {
  const vale = (v: string | null, lista: string[], previo: string | null) =>
    v === null || lista.includes(v) || v === previo;
  if (!nuevo.tipo) return "Elige el tipo de contenido.";
  if (!vale(nuevo.tipo, op.tipos, antes.tipo)) return `«${nuevo.tipo}» no está en los tipos de este cliente.`;
  if (!vale(nuevo.marca, op.marcas, antes.marca)) return `«${nuevo.marca}» no es una marca de este cliente.`;
  if (!vale(nuevo.genero, op.generos.map((g) => g.code), antes.genero)) return "Ese género no está en la lista del cliente.";
  if (!vale(nuevo.formato, op.formatos.map((f) => f.code), antes.formato)) return "Ese formato no está en la lista del cliente.";
  const malCanal = nuevo.plataformas.find(
    (p) => !op.plataformas.some((o) => o.code === p) && !antes.plataformas.includes(p),
  );
  if (malCanal) return `El canal «${malCanal}» no es de este cliente.`;
  const malTamano = nuevo.tamanos.find((t) => !op.tamanos.includes(t) && !antes.tamanos.includes(t));
  if (malTamano) return `El tamaño «${malTamano}» no es de este cliente.`;
  if (new Set(nuevo.plataformas).size !== nuevo.plataformas.length) return "Un canal está repetido.";
  if (new Set(nuevo.tamanos).size !== nuevo.tamanos.length) return "Un tamaño está repetido.";
  return null;
}

/** Los archivos (tamaño × canal × duración) que piden estos detalles, con la regla del cliente. */
export function archivosDeDetalles(d: Detalles, duracion: string[], reglas: ReglasTamano): AssetCombo[] {
  return combosDeTarjeta(
    {
      ...tarjetaEnBlanco("editar"),
      tipoAsset: d.tipo ? [d.tipo] : [],
      plataforma: d.plataformas,
      tamano: d.tamanos,
      marca: d.marca ? [d.marca] : [],
      duracion,
    },
    reglas,
  );
}

/**
 * Por qué no sale ningún archivo, en palabras: qué canales del cliente acepta cada tamaño
 * con este tipo y esta marca (p. ej. «9:16: Facebook»). La misma regla de archivosDeDetalles.
 */
export function canalesPorTamano(d: Detalles, reglas: ReglasTamano, canales: Opcion[]): string {
  return d.tamanos
    .map((t) => {
      const van = canales.filter((c) => archivosDeDetalles({ ...d, tamanos: [t], plataformas: [c.code] }, [], reglas).length > 0);
      return `${t}: ${van.length ? van.map((c) => c.label).join(", ") : "ningún canal"}`;
    })
    .join(" · ");
}

/** La pantalla de trabajo cambia (Video ↔ Imagen ↔ Copies): el guion o el arte no se lleva. */
export function cambiaPlantilla(antes: string | null, despues: string | null): { de: Plantilla; a: Plantilla } | null {
  const de = plantillaPara(antes);
  const a = plantillaPara(despues);
  return de === a ? null : { de, a };
}

/** Entra o sale de Real Person: el lead (y Producción) pueden ya no ser los correctos. */
export function cambiaRealPerson(antes: string | null, despues: string | null): boolean {
  const real = (t: string | null) => !!t && namingKindForTipo(t) === "real";
  return real(antes) !== real(despues);
}

export const NOMBRE_PLANTILLA: Record<Plantilla, string> = {
  guion: "Video",
  estatico: "Imagen",
  copies: "Copies",
};
