"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { UserRoundPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { guardarTalento, eliminarTalento } from "@/app/(app)/talentos/actions";
import {
  GENEROS,
  GENERO_LABEL,
  TIPOS_TALENTO,
  TIPO_LABEL,
  disponibilidadEfectiva,
  type ClienteCuentas,
  type Disponibilidad,
  type Talento,
  type TalentoEntrada,
} from "@/lib/talentos";

/** Achica la foto en el navegador (lado mayor 800 px, JPEG): sube ~150 KB en vez de varios MB. */
async function achicarFoto(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  const escala = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * escala));
  const h = Math.max(1, Math.round(bmp.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sin canvas");
  ctx.fillStyle = "#ffffff"; // un PNG transparente no queda negro al pasar a JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("sin blob"))), "image/jpeg", 0.85));
}

const vacia = (): TalentoEntrada => ({
  nombres: "",
  apellidos: "",
  fecha_nacimiento: "",
  genero: "",
  demo_reel_url: "",
  telefono: "",
  tipos: [],
  cuenta_clientes: [],
  cuenta_marcas: [],
  disponibilidad: "si",
  no_disponible_hasta: "",
});

// Un «No, hasta» que ya venció se abre como «Sí» (así lo enseña la tabla): si se abriera con
// la fecha vieja, guardar cualquier otro cambio chocaría con «la fecha ya pasó».
const desde = (t: Talento, hoy: string): TalentoEntrada => ({
  nombres: t.nombres,
  apellidos: t.apellidos ?? "",
  fecha_nacimiento: t.fecha_nacimiento ?? "",
  genero: t.genero ?? "",
  demo_reel_url: t.demo_reel_url ?? "",
  telefono: t.telefono ?? "",
  tipos: [...t.tipos],
  cuenta_clientes: [...t.cuenta_clientes],
  cuenta_marcas: [...t.cuenta_marcas],
  disponibilidad: disponibilidadEfectiva(t, hoy),
  no_disponible_hasta: disponibilidadEfectiva(t, hoy) === "no" ? (t.no_disponible_hasta ?? "") : "",
});

const CAMPO =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50";
const MSG_SIN_RED = "No se pudo contactar al servidor. Revisa tu conexión e intenta de nuevo.";

/** La tarjeta del mockup: crea (talento null) o edita un talento. */
export function TarjetaTalento({
  talento,
  cuentas,
  hoy,
  onListo,
}: {
  talento: Talento | null;
  cuentas: ClienteCuentas[];
  hoy: string;
  onListo: () => void;
}) {
  const [v, setV] = useState<TalentoEntrada>(() => (talento ? desde(talento, hoy) : vacia()));
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoVista, setFotoVista] = useState<string | null>(talento?.foto_url ?? null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const archivo = useRef<HTMLInputElement>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const id = useId();

  // El aviso vive al final de una tarjeta que hace scroll: se trae a la vista cuando aparece.
  useEffect(() => {
    if (error) aviso.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  // La vista previa local se libera al cambiarla o al cerrar la tarjeta.
  useEffect(() => {
    if (!fotoVista?.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(fotoVista);
  }, [fotoVista]);

  const poner = <K extends keyof TalentoEntrada>(k: K, valor: TalentoEntrada[K]) => setV((p) => ({ ...p, [k]: valor }));
  const alternar = (k: "tipos" | "cuenta_clientes" | "cuenta_marcas", valor: string, on: boolean) =>
    setV((p) => ({ ...p, [k]: on ? [...new Set([...p[k], valor])] : p[k].filter((x) => x !== valor) }));

  async function elegirFoto(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Elige una imagen (JPG, PNG o WEBP).");
      return;
    }
    setPreparandoFoto(true);
    setError(null);
    try {
      const chica = await achicarFoto(f);
      setFoto(chica);
      setQuitarFoto(false);
      setFotoVista(URL.createObjectURL(chica));
    } catch {
      setError("No se pudo leer esa imagen. Prueba con otra (JPG o PNG).");
    } finally {
      setPreparandoFoto(false);
      if (archivo.current) archivo.current.value = "";
    }
  }

  function guardar() {
    setError(null);
    if (!v.nombres.trim()) {
      setError("Escribe el nombre del talento.");
      return;
    }
    if (v.disponibilidad === "no" && !v.no_disponible_hasta) {
      setError("Pon hasta qué fecha no está disponible.");
      return;
    }
    const form = new FormData();
    form.set("datos", JSON.stringify(v));
    if (foto) form.set("foto", foto, "foto.jpg");
    if (quitarFoto) form.set("quitarFoto", "1");
    start(async () => {
      try {
        const r = await guardarTalento(talento?.id ?? null, form);
        if (!r.ok) {
          setError(r.error);
          return;
        }
        toast.success(talento ? "Talento actualizado" : "Talento agregado al pool");
        onListo();
      } catch {
        // Sin red la acción ni siquiera responde: la tarjeta se queda con lo escrito.
        setError(MSG_SIN_RED);
      }
    });
  }

  function borrar() {
    if (!talento) return;
    start(async () => {
      try {
        const r = await eliminarTalento(talento.id);
        if (!r.ok) {
          setError(r.error);
          setConfirmarBorrar(false);
          return;
        }
        toast.success("Talento eliminado");
        onListo();
      } catch {
        setError(MSG_SIN_RED);
        setConfirmarBorrar(false);
      }
    });
  }

  const nombreCompleto = [v.nombres, v.apellidos].filter(Boolean).join(" ").trim() || "este talento";

  return (
    <form
      className="flex flex-col gap-5"
      // La tarjeta valida sola (limpiarTalento): la del navegador bloqueaba en silencio un link
      // escrito sin https:// («youtube.com/…»), que la tarjeta sí acepta y completa.
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      {/* Foto: el círculo del mockup abre el selector de archivo. */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => archivo.current?.click()}
          disabled={preparandoFoto || pendiente}
          className="relative flex size-24 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-border bg-muted text-primary transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={fotoVista ? "Cambiar foto" : "Agregar foto"}
        >
          {preparandoFoto ? (
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          ) : fotoVista ? (
            <Image src={fotoVista} alt="" fill sizes="96px" className="object-cover" unoptimized />
          ) : (
            <UserRoundPlus className="size-9" />
          )}
        </button>
        <input ref={archivo} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => elegirFoto(e.target.files?.[0])} />
        {!fotoVista && !preparandoFoto && <span className="text-xs text-muted-foreground">Agregar foto</span>}
        {fotoVista && (
          <button
            type="button"
            className="cursor-pointer text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => {
              setFoto(null);
              setFotoVista(null);
              setQuitarFoto(!!talento?.foto_path);
            }}
          >
            Quitar foto
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombres" htmlFor={`${id}-nombres`}>
          <Input id={`${id}-nombres`} value={v.nombres} onChange={(e) => poner("nombres", e.target.value)} maxLength={80} autoFocus required className="h-9 text-sm" />
        </Campo>
        <Campo etiqueta="Apellidos" htmlFor={`${id}-apellidos`}>
          <Input id={`${id}-apellidos`} value={v.apellidos} onChange={(e) => poner("apellidos", e.target.value)} maxLength={80} className="h-9 text-sm" />
        </Campo>
        <Campo etiqueta="Fecha de nacimiento" htmlFor={`${id}-nac`}>
          <input id={`${id}-nac`} type="date" value={v.fecha_nacimiento} max={hoy} min="1900-01-01" onChange={(e) => poner("fecha_nacimiento", e.target.value)} className={CAMPO} />
        </Campo>
        <Campo etiqueta="Género" htmlFor={`${id}-genero`}>
          <select id={`${id}-genero`} value={v.genero} onChange={(e) => poner("genero", e.target.value)} className={cn(CAMPO, "cursor-pointer")}>
            <option value="">Sin elegir</option>
            {GENEROS.map((g) => (
              <option key={g} value={g}>
                {GENERO_LABEL[g]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Link a demo reel" htmlFor={`${id}-reel`} ancho>
          <Input id={`${id}-reel`} type="text" inputMode="url" placeholder="https://" value={v.demo_reel_url} onChange={(e) => poner("demo_reel_url", e.target.value)} maxLength={500} className="h-9 text-sm" />
        </Campo>
        <Campo etiqueta="Teléfono de contacto" htmlFor={`${id}-tel`} ancho>
          <Input id={`${id}-tel`} type="tel" inputMode="tel" value={v.telefono} onChange={(e) => poner("telefono", e.target.value)} maxLength={40} className="h-9 text-sm" />
        </Campo>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[auto_1fr]">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-xs font-medium text-muted-foreground">Tipo de talento</legend>
          {TIPOS_TALENTO.map((t) => (
            <Casilla key={t} etiqueta={TIPO_LABEL[t]} marcada={v.tipos.includes(t)} onCambio={(on) => alternar("tipos", t, on)} />
          ))}
        </fieldset>
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-xs font-medium text-muted-foreground">Cuentas aprobadas</legend>
          {cuentas.length === 0 && <p className="text-xs text-muted-foreground">No hay clientes activos.</p>}
          <div className="flex flex-col gap-3">
            {cuentas.map((c) =>
              c.marcas.length === 0 ? (
                <Casilla key={c.id} etiqueta={c.name} marcada={v.cuenta_clientes.includes(c.id)} onCambio={(on) => alternar("cuenta_clientes", c.id, on)} />
              ) : (
                <div key={c.id} className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-foreground">{c.name}</span>
                  {/* Las marcas van juntas, una tras otra (en una rejilla de 2 se iban a los extremos). */}
                  <div className="flex flex-wrap gap-x-6 gap-y-1.5 pl-1">
                    {c.marcas.map((m) => (
                      <Casilla key={m.id} etiqueta={m.name} marcada={v.cuenta_marcas.includes(m.id)} onCambio={(on) => alternar("cuenta_marcas", m.id, on)} />
                    ))}
                  </div>
                </div>
              ),
            )}
          </div>
        </fieldset>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted-foreground">Disponibilidad</legend>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Opcion nombre={`${id}-disp`} valor="si" etiqueta="Sí" actual={v.disponibilidad} onCambio={(d) => setV((p) => ({ ...p, disponibilidad: d, no_disponible_hasta: "" }))} />
          <span className="flex items-center gap-2">
            <Opcion nombre={`${id}-disp`} valor="no" etiqueta="No, hasta" actual={v.disponibilidad} onCambio={(d) => poner("disponibilidad", d)} />
            <input
              type="date"
              aria-label="No disponible hasta"
              value={v.no_disponible_hasta}
              min={hoy}
              onChange={(e) => setV((p) => ({ ...p, disponibilidad: "no", no_disponible_hasta: e.target.value }))}
              className={cn(CAMPO, "h-8 w-[9.5rem]")}
            />
          </span>
          <Opcion nombre={`${id}-disp`} valor="congelado" etiqueta="Congelado" actual={v.disponibilidad} onCambio={(d) => setV((p) => ({ ...p, disponibilidad: d, no_disponible_hasta: "" }))} />
        </div>
      </fieldset>

      {error && (
        <p ref={aviso} role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        {talento ? (
          confirmarBorrar ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-foreground">¿Eliminar a {nombreCompleto}?</span>
              <Button type="button" variant="destructive" size="sm" onClick={borrar} disabled={pendiente}>
                {pendiente && <Loader2 className="size-3.5 animate-spin" />}
                Sí, eliminar
              </Button>
              {/* El foco cae en Cancelar: el link «Eliminar» que lo tenía desaparece. */}
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmarBorrar(false)} disabled={pendiente} autoFocus>
                Cancelar
              </Button>
            </span>
          ) : (
            <button type="button" className="cursor-pointer text-sm text-muted-foreground underline underline-offset-2 hover:text-destructive" onClick={() => setConfirmarBorrar(true)} disabled={pendiente}>
              Eliminar
            </button>
          )
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pendiente || preparandoFoto} className="h-9 min-w-28 px-5 text-sm">
          {pendiente && !confirmarBorrar ? <Loader2 className="size-4 animate-spin" /> : null}
          Guardar
        </Button>
      </div>
    </form>
  );
}

function Campo({ etiqueta, htmlFor, ancho, children }: { etiqueta: string; htmlFor: string; ancho?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1", ancho && "sm:col-span-2")}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {etiqueta}
      </label>
      {children}
    </div>
  );
}

function Casilla({ etiqueta, marcada, onCambio }: { etiqueta: string; marcada: boolean; onCambio: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <Checkbox checked={marcada} onCheckedChange={(c) => onCambio(c === true)} aria-label={etiqueta} />
      {etiqueta}
    </label>
  );
}

function Opcion({
  nombre,
  valor,
  etiqueta,
  actual,
  onCambio,
}: {
  nombre: string;
  valor: Disponibilidad;
  etiqueta: string;
  actual: string;
  onCambio: (d: Disponibilidad) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <input type="radio" name={nombre} value={valor} checked={actual === valor} onChange={() => onCambio(valor)} className="size-4 cursor-pointer accent-primary" />
      {etiqueta}
    </label>
  );
}
