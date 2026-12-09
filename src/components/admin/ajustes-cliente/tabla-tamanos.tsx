"use client";

import { useState } from "react";

import type { AjustesCliente } from "@/lib/ajustes-cliente-db";
import type { Media, Tabla } from "@/lib/ajustes-cliente";
import { guardarTabla, quitarTablaMarca } from "@/app/(app)/admin/ajustes-cliente-actions";
import { Button } from "@/components/ui/button";
import { CAMPO, Seccion, useAccion } from "./comun";

const VACIA: Tabla = { video: {}, static: {} };
const copia = (t: Tabla | undefined): Tabla => JSON.parse(JSON.stringify(t ?? VACIA));

export function TablaTamanosEditor({ d }: { d: AjustesCliente }) {
  const plataformas = d.terminos.filter((t) => t.set === "plataforma" && t.activo);
  const tamanos = d.terminos.filter((t) => t.set === "tamano" && t.activo).map((t) => t.label);
  const marcas = d.marcas.filter((m) => m.active);
  const tablaDe = (marcaId: string | null) => d.tablas.find((t) => t.marcaId === marcaId)?.tabla;

  const [cual, setCual] = useState<string>(""); // "" = base
  const marcaId = cual || null;
  const guardada = tablaDe(marcaId);
  const [conRegla, setConRegla] = useState<string[]>(d.conRegla);
  const [tabla, setTabla] = useState<Tabla>(copia(guardada ?? (marcaId ? tablaDe(null) : undefined)));
  const { pendiente, correr } = useAccion();

  // ¿Hay cambios sin guardar en la tabla que se ve? (para no perderlos al cambiar de marca)
  const sucia = JSON.stringify(tabla) !== JSON.stringify(copia(guardada ?? (marcaId ? tablaDe(null) : undefined)));
  const elegir = (v: string, sinPreguntar = false) => {
    if (!sinPreguntar && sucia && !window.confirm("Hay cambios sin guardar en esta tabla. ¿Cambiar de marca y perderlos?")) return;
    setCual(v);
    const id = v || null;
    setTabla(copia(tablaDe(id) ?? (id ? tablaDe(null) : undefined)));
  };
  const reglaDe = (media: Media, size: string) => tabla[media][size];
  const setRegla = (media: Media, size: string, lista: string[] | undefined) =>
    setTabla((t) => {
      const otra = copia(t);
      if (lista === undefined) delete otra[media][size];
      else otra[media][size] = lista;
      return otra;
    });
  const conReglaVisibles = plataformas.filter((p) => conRegla.includes(p.code));

  if (!tamanos.length || !plataformas.length) {
    return (
      <Seccion id="tamanos" titulo="Tamaños por plataforma">
        <p className="text-sm text-muted-foreground">Primero agrega tamaños y plataformas en las listas de arriba.</p>
      </Seccion>
    );
  }

  return (
    <Seccion
      id="tamanos"
      titulo="Tamaños por plataforma"
      ayuda="Qué tamaños se pueden pedir en cada plataforma. Las plataformas sin regla aceptan cualquier tamaño. Opcional: sin tabla, todo se permite."
    >
      <fieldset>
        <legend className="text-sm font-medium text-foreground">Plataformas con regla <span className="font-normal text-muted-foreground">(las mismas para todas las marcas)</span></legend>
        <div className="mt-1.5 flex flex-wrap gap-3">
          {plataformas.map((p) => (
            <label key={p.id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={conRegla.includes(p.code)}
                onChange={(e) => setConRegla((c) => (e.target.checked ? [...c, p.code] : c.filter((x) => x !== p.code)))}
                className="size-4 accent-primary"
              />
              {p.code} <span className="text-muted-foreground">· {p.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {marcas.length > 0 && (
        <label className="mt-4 block text-sm">
          <span className="font-medium text-foreground">Tabla de</span>
          <select value={cual} onChange={(e) => elegir(e.target.value)} className={`${CAMPO} mt-1 max-w-sm`}>
            <option value="">Todas las marcas (base)</option>
            {marcas.map((m) => (
              <option key={m.id} value={m.id}>{m.name}{tablaDe(m.id) ? " · tabla propia" : ""}</option>
            ))}
          </select>
        </label>
      )}
      {marcaId && !guardada && (
        <p className="mt-2 text-xs text-muted-foreground">Esta marca usa la tabla base. Si guardas aquí, tendrá la suya (empieza como copia de la base).</p>
      )}

      {conReglaVisibles.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Ninguna plataforma tiene regla: cualquier tamaño va a cualquier plataforma.</p>
      ) : (
        <div className="mt-4 grid gap-6">
          {(["video", "static"] as const).map((media) => (
            <div key={media}>
              <h3 className="text-sm font-semibold text-foreground">{media === "video" ? "Video" : "Imagen"}</h3>
              <table className="mt-1 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th scope="col" className="py-1 font-medium">Tamaño</th>
                    <th scope="col" className="py-1 font-medium">Regla</th>
                    {conReglaVisibles.map((p) => <th scope="col" key={p.code} className="py-1 text-center font-medium">{p.code}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {tamanos.map((size) => {
                    const r = reglaDe(media, size);
                    return (
                      <tr key={size} className="border-t border-border/50">
                        <td className="py-1.5">{size}</td>
                        <td className="py-1.5">
                          <select
                            value={r ? "solo" : "libre"}
                            onChange={(e) => setRegla(media, size, e.target.value === "solo" ? [] : undefined)}
                            aria-label={`${size} en ${media === "video" ? "video" : "imagen"}`}
                            className={`${CAMPO} h-7 w-44 px-1.5 text-xs`}
                          >
                            <option value="libre">Cualquier plataforma</option>
                            <option value="solo">Sólo las marcadas</option>
                          </select>
                        </td>
                        {conReglaVisibles.map((p) => (
                          <td key={p.code} className="py-1.5 text-center">
                            <input
                              type="checkbox"
                              disabled={!r}
                              checked={!r || r.includes(p.code)}
                              onChange={(e) => setRegla(media, size, e.target.checked ? [...(r ?? []), p.code] : (r ?? []).filter((x) => x !== p.code))}
                              aria-label={`${size} ${media === "video" ? "video" : "imagen"} en ${p.code}`}
                              className="size-4 accent-primary disabled:opacity-40"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {marcaId && guardada && (
          <Button
            size="sm"
            variant="outline"
            disabled={pendiente}
            onClick={() => {
              const nombre = marcas.find((m) => m.id === marcaId)?.name ?? "esta marca";
              if (!window.confirm(`¿Quitar la tabla propia de ${nombre}? Volverá a usar la tabla base.`)) return;
              correr(() => quitarTablaMarca(d.cliente.id, marcaId), "La marca vuelve a usar la tabla base.", () => elegir("", true));
            }}
          >
            Quitar tabla propia
          </Button>
        )}
        <Button size="sm" disabled={pendiente} onClick={() => correr(() => guardarTabla(d.cliente.id, marcaId, tabla, conRegla), "Tabla guardada.")}>
          Guardar tabla
        </Button>
      </div>
    </Seccion>
  );
}
