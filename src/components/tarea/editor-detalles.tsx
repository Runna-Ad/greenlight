"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { editarDetalles } from "@/app/(app)/[cliente]/tareas/[id]/actions";
import { canales } from "@/lib/iconos";
import { Pill } from "@/components/ui/pill";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { Detalles, Opcion, OpcionesDetalles } from "@/lib/editar-detalles";

/** Lo que la página le pasa a Admin y Master: los valores de la tarea y lo que se puede elegir. */
export type EditorDetallesProps = { valores: Detalles; opciones: OpcionesDetalles };

/**
 * Los detalles de la tarea como pastillas editables (Admin y Master, Modo Edición):
 * Tipo de contenido, Canales, Tamaño, Marca, Género y Formato. La X quita (si es la única,
 * en vez de quitar enseña las opciones para cambiarla); «+ Agregar» enseña sólo las que
 * la tarea todavía no tiene. Cada clic guarda: el servidor rehace los archivos y sus
 * nombres (editarDetalles → rpc_editar_detalles) y la página se refresca.
 */
export function EditorDetalles({ ideaId, valores, opciones }: { ideaId: string } & EditorDetallesProps) {
  const router = useRouter();
  const [d, setD] = useState<Detalles>(valores);
  const [pending, start] = useTransition();
  // Tarea ya cerrada: el cambio que quita archivos espera el «sí» (Pedro, opción 2).
  const [porConfirmar, setPorConfirmar] = useState<{ next: Detalles; mensaje: string; archivos: string[] } | null>(null);

  const guardar = (next: Detalles, confirmado = false) => {
    const prev = d;
    // Optimista FUERA de la transición: dentro, React espera a que termine para pintarlo
    // y la pastilla nueva tardaba ~4 s en salir (visto en la preview, 2026-12-15).
    setD(next);
    start(async () => {
      let res: Awaited<ReturnType<typeof editarDetalles>>;
      try {
        res = await editarDetalles(ideaId, next, confirmado);
      } catch {
        res = { ok: false, error: "No se pudo guardar. Revisa tu conexión e intenta otra vez." };
      }
      if (!res.ok) {
        setD(prev);
        if (res.confirmar?.length) setPorConfirmar({ next, mensaje: res.error, archivos: res.confirmar });
        else toast.error(res.error);
        return;
      }
      for (const a of res.avisos) toast.warning(a, { duration: 8000 });
      router.refresh(); // nombres de archivo, plantilla y duraciones nuevas
    });
  };

  const etiqueta = (lista: Opcion[], code: string) => lista.find((o) => o.code === code)?.label ?? code;
  const canal = (code: string) => canales([code])[0];

  return (
    <div className="space-y-4">
      <Campo titulo="Tipo de contenido">
        <Unico
          valor={d.tipo}
          opciones={opciones.tipos.map((t) => ({ code: t, label: t }))}
          pending={pending}
          onElegir={(v) => guardar({ ...d, tipo: v })}
        />
      </Campo>

      <Campo titulo="Canales">
        <Varios
          valores={d.plataformas}
          opciones={opciones.plataformas}
          pending={pending}
          onCambiar={(v) => guardar({ ...d, plataformas: v })}
          pinta={(code) => ({ label: etiqueta(opciones.plataformas, code), color: canal(code).color })}
        />
      </Campo>

      <Campo titulo="Tamaño">
        <Varios
          valores={d.tamanos}
          opciones={opciones.tamanos.map((t) => ({ code: t, label: t }))}
          pending={pending}
          onCambiar={(v) => guardar({ ...d, tamanos: v })}
        />
      </Campo>

      {opciones.marcas.length > 0 && (
        <Campo titulo="Marca">
          <Unico
            valor={d.marca}
            opciones={opciones.marcas.map((m) => ({ code: m, label: m }))}
            pending={pending}
            onElegir={(v) => guardar({ ...d, marca: v })}
          />
        </Campo>
      )}

      {opciones.generos.length > 0 && (
        <Campo titulo="Género">
          <Unico
            valor={d.genero}
            opciones={opciones.generos}
            pending={pending}
            onElegir={(v) => guardar({ ...d, genero: v })}
          />
        </Campo>
      )}

      {opciones.formatos.length > 0 && (
        <Campo titulo="Formato">
          <Unico
            valor={d.formato}
            opciones={opciones.formatos}
            pending={pending}
            onElegir={(v) => guardar({ ...d, formato: v })}
          />
        </Campo>
      )}

      <Dialog open={porConfirmar !== null} onOpenChange={(o) => !o && setPorConfirmar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-sm">¿Quitar {porConfirmar?.archivos.length === 1 ? "este archivo" : "estos archivos"}?</DialogTitle>
            <DialogDescription>
              {porConfirmar?.mensaje} El nombre sale de Greenlight; lo que ya está en Drive o Frame.io no se toca.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md bg-muted/40 p-2 font-mono text-[11px]">
            {porConfirmar?.archivos.map((f) => <li key={f} className="break-all">{f}</li>)}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPorConfirmar(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              onClick={() => {
                const p = porConfirmar;
                setPorConfirmar(null);
                if (p) guardar(p.next, true);
              }}
            >
              Sí, quitar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Marca, Género y Formato en Modo Lectura (sólo Admin y Master los ven aquí). */
export function DetallesExtraLectura({ valores, opciones }: EditorDetallesProps) {
  const etiqueta = (lista: Opcion[], code: string | null) =>
    code ? lista.find((o) => o.code === code)?.label ?? code : null;
  const filas: [string, string | null][] = [
    ["Marca", valores.marca],
    ["Género", etiqueta(opciones.generos, valores.genero)],
    ["Formato", etiqueta(opciones.formatos, valores.formato)],
  ];
  return (
    <>
      {filas.map(([titulo, v]) => (
        <Campo key={titulo} titulo={titulo}>
          {v ? <PastillaFija>{v}</PastillaFija> : <span className="text-xs text-muted-foreground/70">—</span>}
        </Campo>
      ))}
    </>
  );
}

// ── Piezas ───────────────────────────────────────────────────

function Campo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="leading-tight">
      <span className="block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{titulo}</span>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/** Un solo valor: la X enseña las opciones para cambiarlo (no se queda vacío). */
function Unico({
  valor, opciones, pending, onElegir,
}: {
  valor: string | null;
  opciones: Opcion[];
  pending: boolean;
  onElegir: (code: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const libres = opciones.filter((o) => o.code !== valor);
  const label = valor ? opciones.find((o) => o.code === valor)?.label ?? valor : null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {label ? (
          <PastillaQuitable label={label} disabled={pending || libres.length === 0} onQuitar={() => setAbierto(true)} quitarTexto={`Cambiar ${label}`} />
        ) : (
          <BotonAgregar onClick={() => setAbierto(true)} disabled={pending} texto="Elegir" />
        )}
      </div>
      {abierto && (
        <Opciones
          opciones={libres}
          onElegir={(code) => { setAbierto(false); onElegir(code); }}
          onCancelar={() => setAbierto(false)}
          disabled={pending}
        />
      )}
    </div>
  );
}

/** Varios valores: X quita (la única: enseña las opciones para cambiarla); «+ Agregar» suma. */
function Varios({
  valores, opciones, pending, onCambiar, pinta,
}: {
  valores: string[];
  opciones: Opcion[];
  pending: boolean;
  onCambiar: (next: string[]) => void;
  pinta?: (code: string) => { label: string; color: string };
}) {
  // «agregar» = sumar uno; un código = cambiar ese (era el único).
  const [abierto, setAbierto] = useState<"agregar" | { cambiar: string } | null>(null);
  const libres = opciones.filter((o) => !valores.includes(o.code));
  const label = (code: string) => opciones.find((o) => o.code === code)?.label ?? code;

  const quitar = (code: string) => {
    if (valores.length === 1) {
      setAbierto({ cambiar: code }); // nunca vacío: se elige el reemplazo
      return;
    }
    onCambiar(valores.filter((v) => v !== code));
  };
  const elegir = (code: string) => {
    const a = abierto;
    setAbierto(null);
    if (a === "agregar") onCambiar([...valores, code]);
    else if (a) onCambiar(valores.map((v) => (v === a.cambiar ? code : v)));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {valores.map((code) => {
          const p = pinta?.(code);
          return (
            <PastillaQuitable
              key={code}
              label={p?.label ?? label(code)}
              color={p?.color}
              disabled={pending || (valores.length === 1 && libres.length === 0)}
              onQuitar={() => quitar(code)}
              quitarTexto={valores.length === 1 ? `Cambiar ${label(code)}` : `Quitar ${label(code)}`}
            />
          );
        })}
        {libres.length > 0 && (
          <BotonAgregar onClick={() => setAbierto("agregar")} disabled={pending} texto="Agregar" />
        )}
      </div>
      {abierto && (
        <Opciones opciones={libres} onElegir={elegir} onCancelar={() => setAbierto(null)} disabled={pending} />
      )}
    </div>
  );
}

function PastillaQuitable({
  label, color, disabled, onQuitar, quitarTexto,
}: {
  label: string;
  color?: string;
  disabled: boolean;
  onQuitar: () => void;
  quitarTexto: string;
}) {
  const boton = (
    <button
      type="button"
      onClick={onQuitar}
      disabled={disabled}
      aria-label={quitarTexto}
      title={quitarTexto}
      className="rounded-full p-0.5 opacity-75 hover:bg-black/10 hover:opacity-100 disabled:opacity-40"
    >
      <X className="size-3" />
    </button>
  );
  // Un canal lleva su color (mismo par fondo/texto AA que en la vista de lectura).
  if (color) {
    return (
      <Pill color={color} fill="solid" className="gap-1 pr-1.5">
        {label}
        {boton}
      </Pill>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1.5 text-[12px] font-medium text-secondary-foreground">
      {label}
      {boton}
    </span>
  );
}

function BotonAgregar({ onClick, disabled, texto }: { onClick: () => void; disabled: boolean; texto: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:border-primary/45 hover:text-foreground disabled:opacity-50"
    >
      <Plus className="size-3" /> {texto}
    </button>
  );
}

/** Las opciones disponibles, para elegir una con un clic. */
function Opciones({
  opciones, onElegir, onCancelar, disabled,
}: {
  opciones: Opcion[];
  onElegir: (code: string) => void;
  onCancelar: () => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/30 p-2">
      {opciones.length === 0 ? (
        <span className="text-[11px] text-muted-foreground">No hay más opciones en la lista del cliente.</span>
      ) : (
        opciones.map((o) => (
          <button
            key={o.code}
            type="button"
            onClick={() => onElegir(o.code)}
            disabled={disabled}
            className="rounded-full border border-border bg-background px-3 py-1 text-[12px] font-medium text-foreground hover:border-primary/60 hover:bg-primary/5 disabled:opacity-50"
          >
            {o.label}
          </button>
        ))
      )}
      <button
        type="button"
        onClick={onCancelar}
        className="ml-auto text-[11px] font-medium text-muted-foreground hover:text-foreground"
      >
        Cancelar
      </button>
    </div>
  );
}

function PastillaFija({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[12px] font-medium text-secondary-foreground">
      {children}
    </span>
  );
}
