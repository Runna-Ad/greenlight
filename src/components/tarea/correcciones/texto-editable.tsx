"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BtnAccion } from "./btn-accion";
import { TextoConLigas } from "@/components/tarea/correcciones/texto-con-ligas";

/**
 * El texto de un cambio o de una respuesta, con «Editar» para su autor (0124).
 *  - `guardar` null = no es tuyo (o no se puede editar aquí): sólo se lee.
 *  - `editado` pinta la nota chica «· editado» al final de la línea de abajo (`meta`).
 * Lo recién guardado se ve YA (el refresh de la página tarda): se guarda «de qué texto
 * a qué texto» y, en cuanto el texto real cambia, manda el real.
 * Los clics aquí no saltan al campo (la tarjeta del panel salta con un clic).
 */
export function TextoEditable({
  texto,
  editado = false,
  guardar,
  max,
  meta,
  textoClassName,
  metaClassName,
  etiqueta,
}: {
  texto: string;
  editado?: boolean;
  /** Guarda el texto nuevo; true si se guardó. */
  guardar: ((nuevo: string) => Promise<boolean>) | null;
  max: number;
  /** La línea de abajo (autor, fecha…). «editado» y «Editar» se le suman al final. */
  meta?: ReactNode;
  textoClassName: string;
  metaClassName: string;
  /** Para el lector de pantalla: «Editar el cambio» / «Editar tu respuesta». */
  etiqueta: string;
}) {
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [local, setLocal] = useState<{ de: string; a: string } | null>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const btnEditar = useRef<HTMLButtonElement>(null);
  const inputId = useId();

  // Lo guardado aquí manda sólo mientras la página siga trayendo el texto VIEJO.
  const aplicado = local && local.de === texto ? local : null;
  const visible = aplicado ? aplicado.a : texto;
  const marcaEditado = editado || !!aplicado;

  const abrir = () => {
    setBorrador(visible);
    setEditando(true);
    requestAnimationFrame(() => {
      const t = caja.current;
      if (!t) return;
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
    });
  };
  const cancelar = () => {
    setEditando(false);
    requestAnimationFrame(() => btnEditar.current?.focus());
  };
  const enviar = async () => {
    const nuevo = borrador.trim();
    if (!guardar || !nuevo || guardando) return;
    if (nuevo === visible.trim()) {
      cancelar();
      return;
    }
    setGuardando(true);
    const ok = await guardar(nuevo);
    setGuardando(false);
    if (ok) {
      setLocal({ de: texto, a: nuevo });
      cancelar();
    }
  };

  if (editando && guardar) {
    return (
      <div className="mt-0.5" onClick={(e) => e.stopPropagation()}>
        <label htmlFor={inputId} className="sr-only">
          {etiqueta}
        </label>
        <textarea
          ref={caja}
          id={inputId}
          rows={2}
          maxLength={max}
          readOnly={guardando}
          value={borrador}
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void enviar();
            }
            if (e.key === "Escape" && !guardando) {
              e.stopPropagation();
              cancelar();
            }
          }}
          className="w-full resize-y rounded-md border border-border bg-card px-2 py-1.5 text-[12px] leading-snug text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        />
        <div className="mt-1 flex items-center gap-1.5">
          <BtnAccion disabled={guardando || !borrador.trim()} tone="primary" onClick={() => void enviar()}>
            {guardando ? "Guardando…" : "Guardar"}
          </BtnAccion>
          <BtnAccion disabled={guardando} onClick={cancelar}>
            Cancelar
          </BtnAccion>
          <span className="text-[10.5px] text-muted-foreground">⌘/Ctrl + Enter guarda.</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <p className={textoClassName}>
        <TextoConLigas texto={visible} />
      </p>
      {(meta || marcaEditado || guardar) && (
        <p className={cn("flex flex-wrap items-center gap-1", metaClassName)}>
          {meta}
          {marcaEditado && (
            <span className="italic" title="Su autor lo editó después de escribirlo">
              {meta ? "· " : ""}editado
            </span>
          )}
          {guardar && (
            <button
              ref={btnEditar}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                abrir();
              }}
              aria-label={etiqueta}
              className="ml-1 rounded px-1 font-semibold text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              Editar
            </button>
          )}
        </p>
      )}
    </>
  );
}
