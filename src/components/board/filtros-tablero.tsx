"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  gruposFiltroBrief,
  opcionesTipoAsset,
  pasaFiltroBrief,
  tipoAssetFiltro,
  type GrupoFiltro,
  type PestanaFiltro,
  type TareaFiltro,
} from "@/lib/filtro-tablero";

// La barra de filtros de los tableros (persona · brief/paquete · plataforma · marca · tipo de
// asset). La misma en Creativo, Producción y Diseño (Pedro 2026-12-14: «both produccion and design
// tableros are missing the filters»; «Tipo de asset» del equipo, 2026-12-17).

export const TODOS_FILTRO = "__todas__";

/** Una persona del selector. `track` sólo lo pasa Creativo («Ana · real»). */
export type PersonaFiltro = { id: string; name: string; track?: string | null };

export function FilterBar(props: {
  members: PersonaFiltro[];
  grupos: GrupoFiltro[];
  plataformas: string[];
  marcas: string[];
  /** Las opciones de «Tipo de asset» que tienen tarjetas aquí (opcionesTipoAsset). */
  tipos: string[];
  fPersona: string;
  fBrief: string;
  fPlataforma: string;
  fMarca: string;
  fTipo: string;
  setFPersona: (v: string) => void;
  setFBrief: (v: string) => void;
  setFPlataforma: (v: string) => void;
  setFMarca: (v: string) => void;
  setFTipo: (v: string) => void;
  onClear?: () => void;
  showing: number;
  total: number;
}) {
  const ALL = TODOS_FILTRO;
  // Si el tipo elegido se queda sin tarjetas (otra persona lo cambió y el tablero se refrescó),
  // sigue en la lista: el selector no se queda en blanco ni desaparece con el filtro puesto.
  const tipos = props.fTipo !== ALL && !props.tipos.includes(props.fTipo) ? [...props.tipos, props.fTipo] : props.tipos;
  const sel =
    "h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <select className={sel} value={props.fPersona} onChange={(e) => props.setFPersona(e.target.value)} aria-label="Filtrar por persona">
        <option value={ALL}>Todas las personas</option>
        {props.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.track !== undefined ? `${m.name} · ${m.track ?? ""}` : m.name}
          </option>
        ))}
      </select>

      <select className={sel} value={props.fBrief} onChange={(e) => props.setFBrief(e.target.value)} aria-label="Filtrar por brief o paquete">
        <option value={ALL}>Todos los briefs</option>
        {props.grupos.map((g) =>
          g.paquetes.length ? (
            <optgroup key={g.valor} label={g.etiqueta}>
              <option value={g.valor}>Todo el {g.etiqueta}</option>
              {g.paquetes.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.nombre}
                </option>
              ))}
            </optgroup>
          ) : (
            <option key={g.valor} value={g.valor}>
              {g.etiqueta}
            </option>
          ),
        )}
      </select>

      <select className={sel} value={props.fPlataforma} onChange={(e) => props.setFPlataforma(e.target.value)} aria-label="Filtrar por plataforma">
        <option value={ALL}>Todas las plataformas</option>
        {props.plataformas.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      {props.marcas.length > 0 && (
        <select className={sel} value={props.fMarca} onChange={(e) => props.setFMarca(e.target.value)} aria-label="Filtrar por marca">
          <option value={ALL}>Todas las marcas</option>
          {props.marcas.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      )}

      {tipos.length > 0 && (
        <select className={sel} value={props.fTipo} onChange={(e) => props.setFTipo(e.target.value)} aria-label="Filtrar por tipo de asset">
          {/* «Tipo de asset», como en la referencia del equipo (las demás dicen «Todas las …»). */}
          <option value={ALL}>Tipo de asset</option>
          {tipos.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      )}

      {props.onClear && (
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={props.onClear}>
          <X className="size-3" /> Limpiar
        </Button>
      )}

      <span className="ml-auto text-xs text-muted-foreground">
        {props.showing === props.total
          ? `${props.total} tarea${props.total === 1 ? "" : "s"}`
          : `${props.showing} de ${props.total} tareas`}
      </span>
    </div>
  );
}

type Filtrable = TareaFiltro & {
  plataformas: string[] | null;
  marca: string | null;
  tipo_asset: string | null;
  formato_code: string | null;
};

/** ¿La tarea pasa «Tipo de asset»? Una sola regla para los tres tableros. */
export const pasaFiltroTipo = (fTipo: string, t: { tipo_asset: string | null; formato_code: string | null }): boolean =>
  fTipo === TODOS_FILTRO || tipoAssetFiltro(t) === fTipo;

/**
 * Los cinco filtros de Producción y Diseño, con la misma lógica que Creativo. `personasDe`
 * dice quién está en cada tarjeta (todas las áreas): la lista del selector sale de ahí.
 */
export function useFiltrosTablero<T extends Filtrable>(
  tareas: T[],
  briefs: PestanaFiltro[],
  personasDe: (t: T) => { id: string; name: string }[],
) {
  const [fPersona, setFPersona] = useState(TODOS_FILTRO);
  const [fBrief, setFBrief] = useState(TODOS_FILTRO);
  const [fPlataforma, setFPlataforma] = useState(TODOS_FILTRO);
  const [fMarca, setFMarca] = useState(TODOS_FILTRO);
  const [fTipo, setFTipo] = useState(TODOS_FILTRO);

  const members = useMemo(() => {
    const m = new Map<string, PersonaFiltro>();
    for (const t of tareas) for (const p of personasDe(t)) if (!m.has(p.id)) m.set(p.id, { id: p.id, name: p.name });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [tareas, personasDe]);
  const plataformas = useMemo(() => [...new Set(tareas.flatMap((t) => t.plataformas ?? []))].filter(Boolean).sort(), [tareas]);
  const marcas = useMemo(() => [...new Set(tareas.map((t) => t.marca).filter(Boolean) as string[])].sort(), [tareas]);
  const tipos = useMemo(() => opcionesTipoAsset(tareas), [tareas]);
  const grupos = useMemo(() => gruposFiltroBrief(briefs, tareas), [briefs, tareas]);

  const visibles = useMemo(
    () =>
      tareas.filter(
        (t) =>
          (fPersona === TODOS_FILTRO || personasDe(t).some((p) => p.id === fPersona)) &&
          pasaFiltroBrief(fBrief, TODOS_FILTRO, grupos, t) &&
          (fPlataforma === TODOS_FILTRO || (t.plataformas ?? []).includes(fPlataforma)) &&
          (fMarca === TODOS_FILTRO || t.marca === fMarca) &&
          pasaFiltroTipo(fTipo, t),
      ),
    [tareas, personasDe, fPersona, fBrief, grupos, fPlataforma, fMarca, fTipo],
  );

  const activos = [fPersona, fBrief, fPlataforma, fMarca, fTipo].some((f) => f !== TODOS_FILTRO);
  const barra = (
    <FilterBar
      members={members}
      grupos={grupos}
      plataformas={plataformas}
      marcas={marcas}
      tipos={tipos}
      fPersona={fPersona}
      fBrief={fBrief}
      fPlataforma={fPlataforma}
      fMarca={fMarca}
      fTipo={fTipo}
      setFPersona={setFPersona}
      setFBrief={setFBrief}
      setFPlataforma={setFPlataforma}
      setFMarca={setFMarca}
      setFTipo={setFTipo}
      onClear={
        activos
          ? () => {
              setFPersona(TODOS_FILTRO);
              setFBrief(TODOS_FILTRO);
              setFPlataforma(TODOS_FILTRO);
              setFMarca(TODOS_FILTRO);
              setFTipo(TODOS_FILTRO);
            }
          : undefined
      }
      showing={visibles.length}
      total={tareas.length}
    />
  );
  return { visibles, barra };
}
