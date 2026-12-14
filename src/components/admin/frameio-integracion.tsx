"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Film, LogIn, Plus, RefreshCw, Trash2, Unplug, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  camposFrameio, desconectarFrameio, estadoFrameio, guardarReglasFrameio, iniciarFrameio, revisarFrameioAhora,
  type CampoFrameio, type ConexionFrameioFila, type EstadoFrameio,
} from "@/app/(app)/admin/frameio-actions";
import { MENSAJES_FRAMEIO, type ReglaFrameio } from "@/lib/frameio";
import type { EtapaDiseno } from "@/lib/diseno";

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "nunca";

const COLUMNAS: { id: EtapaDiseno; label: string }[] = [
  { id: "masters", label: "Masters in progress" },
  { id: "adaptaciones", label: "Greenlit for adaptations" },
  { id: "hub", label: "Ready for Hub" },
];

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground";

/**
 * Integraciones ▸ Frame.io (paso 6, 0121): conectar la cuenta de Frame.io de un cliente (login de
 * Adobe de un admin), ver qué tanto se ha enlazado, y las reglas de qué valor de qué campo de
 * Frame.io manda la tarjeta a qué columna del Tablero de Diseño. Greenlight sólo LEE Frame.io.
 */
export function FrameioIntegracionCard() {
  const router = useRouter();
  const params = useSearchParams();
  const [datos, setDatos] = useState<EstadoFrameio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cliente, setCliente] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const [pend, start] = useTransition();

  const aplicar = (r: Awaited<ReturnType<typeof estadoFrameio>>) => {
    if (!r.ok) { setError(r.error); return; }
    setDatos(r.datos); setError(null);
    // El cliente elegido ya se conectó (o se dio de baja): se limpia la elección.
    setCliente((c) => (c && r.datos.clientes.some((x) => x.id === c) && !r.datos.conexiones.some((x) => x.clienteId === c) ? c : ""));
  };
  const cargar = async () => {
    try { aplicar(await estadoFrameio()); } catch { setError("No se pudo leer la conexión con Frame.io."); }
  };
  // El regreso de Adobe es una carga nueva de la página: esta lectura ya trae la conexión guardada.
  useEffect(() => {
    let vivo = true;
    estadoFrameio()
      .then((r) => { if (vivo) aplicar(r); })
      .catch(() => { if (vivo) setError("No se pudo leer la conexión con Frame.io."); });
    return () => { vivo = false; };
  }, []);

  // El regreso de Adobe llega con ?frameio=<código>: se avisa una vez con el texto FIJO de ese
  // código y se limpia la URL.
  useEffect(() => {
    const codigo = params.get("frameio");
    if (!codigo) return;
    const m = MENSAJES_FRAMEIO[codigo] ?? MENSAJES_FRAMEIO.error;
    if (m.ok) toast.success(m.texto); else toast.error(m.texto);
    router.replace("/admin?tab=integraciones", { scroll: false });
  }, [params, router]);

  const conectar = (clienteId: string) =>
    start(async () => {
      try {
        const r = await iniciarFrameio(clienteId);
        if (!r.ok) { toast.error(r.error); return; }
        window.location.assign(r.url);
      } catch { toast.error("No se pudo empezar. Revisa tu conexión."); }
    });

  const revisar = (c: ConexionFrameioFila) =>
    start(async () => {
      try {
        const r = await revisarFrameioAhora(c.clienteId);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Revisando Frame.io. Tarda unos minutos: recarga para ver «revisado» al día.");
      } catch { toast.error("No se pudo revisar. Revisa tu conexión."); }
      await cargar();
    });

  const quitar = (c: ConexionFrameioFila) => {
    if (!window.confirm(`¿Desconectar Frame.io de ${c.cliente}? Greenlight deja de leerlo y se borra lo que se había guardado de sus piezas (la bitácora de avisos se queda).`)) return;
    start(async () => {
      try {
        const r = await desconectarFrameio(c.clienteId);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success(`Frame.io desconectado de ${c.cliente}`);
      } catch { toast.error("No se pudo desconectar. Revisa tu conexión."); }
      await cargar();
    });
  };

  const sinConexion = datos?.clientes.filter((c) => !datos.conexiones.some((x) => x.clienteId === c.id)) ?? [];

  return (
    <section className="gl-card rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <Film className="size-4 text-primary" />
        <h3 className="font-medium text-foreground">Frame.io</h3>
        {datos && <Estado on={datos.conexiones.length > 0} onLabel="Conectado" offLabel="Sin conectar" />}
      </div>
      {error && <p className="mt-2 text-sm text-muted-foreground">{error}</p>}
      {!datos && !error && <p className="mt-2 text-sm text-muted-foreground">Cargando…</p>}
      {datos && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            Greenlight sólo lee Frame.io: enlaza cada archivo con su pieza por el nombre (o por el link de la tarea),
            enseña su estado y, con las reglas de abajo, mueve la tarjeta en el Tablero de Diseño.
          </p>
          {datos.conexiones.length > 0 && (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {datos.conexiones.map((c) => (
                <li key={c.clienteId} className="px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{c.cliente} · {c.cuenta ?? "cuenta de Frame.io"}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.email ?? "—"} · {c.piezas} pieza{c.piezas === 1 ? "" : "s"} enlazada{c.piezas === 1 ? "" : "s"} · {c.eventos} aviso{c.eventos === 1 ? "" : "s"} · revisado {fecha(c.revisado)}
                      </p>
                      {c.error && <p className="mt-0.5 text-xs text-destructive">{c.error}</p>}
                    </div>
                    <div className="ml-auto flex flex-wrap gap-1">
                      <Button size="sm" variant="outline" disabled={pend} onClick={() => setAbierta(abierta === c.clienteId ? null : c.clienteId)}>
                        Reglas ({c.reglas.length})
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pend} onClick={() => revisar(c)}>
                        <RefreshCw className="size-3.5" /> Revisar ahora
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pend || !datos.configurado} onClick={() => conectar(c.clienteId)}
                        title="Entra otra vez con la misma cuenta de Frame.io si el login guardado dejó de servir">
                        <LogIn className="size-3.5" /> Volver a entrar
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pend} onClick={() => quitar(c)}>
                        <Unplug className="size-3.5" /> Desconectar
                      </Button>
                    </div>
                  </div>
                  {abierta === c.clienteId && <Reglas conexion={c} alGuardar={cargar} />}
                </li>
              ))}
            </ul>
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Conectar la cuenta de Frame.io de un cliente</p>
            {!datos.configurado ? (
              <p className="mt-1 text-sm text-muted-foreground">Falta poner FRAMEIO_CLIENT_SECRET y FRAMEIO_TOKEN_KEY en Vercel.</p>
            ) : !sinConexion.length ? (
              <p className="mt-1 text-sm text-muted-foreground">Todos los clientes activos ya tienen Frame.io conectado.</p>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <label htmlFor="frameio-cliente" className="sr-only">Cliente</label>
                <select id="frameio-cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} className={sel}>
                  <option value="">Elige el cliente…</option>
                  {sinConexion.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <Button size="sm" onClick={() => conectar(cliente)} disabled={!cliente || pend}>Conectar Frame.io</Button>
                <p className="w-full text-xs text-muted-foreground">
                  Te lleva al login de Adobe: entra con la cuenta dueña del Frame.io del cliente y da permiso.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Reglas({ conexion, alGuardar }: { conexion: ConexionFrameioFila; alGuardar: () => Promise<void> }) {
  const [campos, setCampos] = useState<CampoFrameio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reglas, setReglas] = useState<ReglaFrameio[]>(conexion.reglas);
  const [pend, start] = useTransition();

  useEffect(() => {
    let vivo = true;
    camposFrameio(conexion.clienteId)
      .then((r) => { if (vivo) { if (r.ok) setCampos(r.campos); else setError(r.error); } })
      .catch(() => { if (vivo) setError("No se pudieron leer los campos de Frame.io."); });
    return () => { vivo = false; };
  }, [conexion.clienteId]);

  const cambiar = (i: number, r: Partial<ReglaFrameio>) => setReglas((xs) => xs.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const campoDe = (nombre: string) => campos?.find((c) => c.nombre === nombre);
  const agregar = () => {
    const c = campos?.[0];
    if (!c) return;
    setReglas((xs) => [...xs, { campo: c.nombre, valor: c.tipo === "toggle" ? true : c.opciones[0] ?? "", columna: "masters" }]);
  };
  const guardar = () =>
    start(async () => {
      try {
        const r = await guardarReglasFrameio(conexion.clienteId, reglas);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Reglas guardadas. Se aplican al próximo cambio en Frame.io.");
      } catch { toast.error("No se pudieron guardar. Revisa tu conexión."); }
      await alGuardar();
    });

  return (
    <div className="mt-2 rounded-lg border border-border bg-secondary/30 p-3">
      <p className="text-xs text-muted-foreground">
        Cuando una pieza de la tarea tiene este valor en Frame.io, la tarjeta va a esa columna (gana la más avanzada).
        Sólo se mueve cuando el campo cambia: si alguien la mueve a mano, no se regresa sola.
      </p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      {!campos && !error && <p className="mt-2 text-sm text-muted-foreground">Leyendo los campos de Frame.io…</p>}
      {campos && (
        <>
          {!reglas.length && <p className="mt-2 text-sm text-muted-foreground">Sin reglas: Frame.io no mueve tarjetas (sólo enseña su estado).</p>}
          <ul className="mt-2 space-y-2">
            {reglas.map((r, i) => {
              const c = campoDe(r.campo);
              return (
                <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Si</span>
                  <select aria-label="Campo de Frame.io" className={sel} value={r.campo}
                    onChange={(e) => { const n = campoDe(e.target.value); cambiar(i, { campo: e.target.value, valor: n?.tipo === "toggle" ? true : n?.opciones[0] ?? "" }); }}>
                    {!c && <option value={r.campo}>{r.campo} (ya no existe)</option>}
                    {campos.map((x) => <option key={x.nombre} value={x.nombre}>{x.nombre}</option>)}
                  </select>
                  <span className="text-muted-foreground">es</span>
                  {c?.tipo === "toggle" ? (
                    <select aria-label="Valor" className={sel} value={String(r.valor)} onChange={(e) => cambiar(i, { valor: e.target.value === "true" })}>
                      <option value="true">Prendido</option>
                      <option value="false">Apagado</option>
                    </select>
                  ) : (
                    <select aria-label="Valor" className={sel} value={String(r.valor)} onChange={(e) => cambiar(i, { valor: e.target.value })}>
                      {c && !c.opciones.includes(String(r.valor)) && <option value={String(r.valor)}>{String(r.valor)} (ya no existe)</option>}
                      {(c?.opciones ?? [String(r.valor)]).map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  )}
                  <span className="text-muted-foreground">→</span>
                  <select aria-label="Columna de Diseño" className={sel} value={r.columna} onChange={(e) => cambiar(i, { columna: e.target.value as EtapaDiseno })}>
                    {COLUMNAS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                  <Button size="icon" variant="ghost" aria-label="Quitar regla" disabled={pend} onClick={() => setReglas((xs) => xs.filter((_, j) => j !== i))}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={agregar} disabled={pend || !campos.length}><Plus className="size-3.5" /> Agregar regla</Button>
            <Button size="sm" onClick={guardar} disabled={pend}>Guardar reglas</Button>
          </div>
        </>
      )}
    </div>
  );
}

function Estado({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <span className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
      on ? "bg-status-completed/10 text-status-completed" : "bg-secondary text-muted-foreground"
    }`}>
      {on ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
      {on ? onLabel : offLabel}
    </span>
  );
}
