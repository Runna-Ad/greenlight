"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ChevronsUpDown, ChevronLeft, ChevronRight, Loader2, Plus, Share, SlidersHorizontal, SquarePen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { FotoTalento } from "./foto-talento";
import {
  FILTRO_VACIO,
  GENEROS,
  GENERO_LABEL,
  TALENTOS_POR_PAGINA,
  TIPOS_TALENTO,
  TIPO_LABEL,
  disponibilidadEfectiva,
  edad,
  nombresCuentas,
  ordenarTalentos,
  pasaFiltro,
  type ClienteCuentas,
  type Disponibilidad,
  type FiltroTalentos,
  type Genero,
  type OrdenTalentos,
  type Talento,
  type TipoTalento,
} from "@/lib/talentos";
import { TarjetaTalento } from "./tarjeta-talento";

const SELECT =
  "h-9 w-full cursor-pointer rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50";

/** Los números de página a enseñar: primera, última y las vecinas de la actual; null = «…». */
function paginasVisibles(actual: number, total: number): (number | null)[] {
  const set = new Set([1, total, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= total));
  const orden = [...set].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  orden.forEach((n, i) => {
    if (i > 0 && n - orden[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}
const fechaCorta = (d: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Pool de Talentos (0103): la tabla del mockup con orden, filtro, páginas y la tarjeta para agregar/editar. */
export function PoolTalentos({ talentos, cuentas, hoy }: { talentos: Talento[]; cuentas: ClienteCuentas[]; hoy: string }) {
  const [filtro, setFiltro] = useState<FiltroTalentos>(FILTRO_VACIO);
  const [orden, setOrden] = useState<OrdenTalentos>({ campo: "nombres", dir: "asc" });
  const [pagina, setPagina] = useState(1);
  // null = cerrada; "nuevo" = Agregar Talento; un Talento = editar ése.
  const [abierta, setAbierta] = useState<Talento | "nuevo" | null>(null);

  const visibles = useMemo(
    () => ordenarTalentos(talentos.filter((t) => pasaFiltro(t, filtro, cuentas, hoy)), orden, hoy),
    [talentos, filtro, cuentas, hoy, orden],
  );
  const paginas = Math.max(1, Math.ceil(visibles.length / TALENTOS_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas); // si un filtro deja menos páginas, no queda en una vacía
  const enPagina = visibles.slice((paginaActual - 1) * TALENTOS_POR_PAGINA, paginaActual * TALENTOS_POR_PAGINA);
  const hayFiltro = Object.values(filtro).some((x) => x !== null);
  const cambiarFiltro = (f: FiltroTalentos) => {
    setFiltro(f);
    setPagina(1);
  };

  const ordenarPor = (campo: OrdenTalentos["campo"]) =>
    setOrden((o) => (o.campo === campo ? { campo, dir: o.dir === "asc" ? "desc" : "asc" } : { campo, dir: "asc" }));

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">Producción</p>
          <h1 className="mt-1 text-2xl font-semibold text-foreground">Pool de Talentos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {talentos.length === 1 ? "1 talento" : `${talentos.length} talentos`}
            {hayFiltro && ` · ${visibles.length} con este filtro`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <BotonExportar />
          <FiltroPopover filtro={filtro} cuentas={cuentas} onCambio={cambiarFiltro} activo={hayFiltro} />
          {hayFiltro && (
            <button type="button" className="cursor-pointer text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => cambiarFiltro(FILTRO_VACIO)}>
              Limpiar filtro
            </button>
          )}
          <Button className="h-9 px-4 text-sm" onClick={() => setAbierta("nuevo")}>
            <Plus className="size-4" />
            Agregar Talento
          </Button>
        </div>
      </header>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="w-16 px-4 py-3"><span className="sr-only">Foto</span></th>
              <ThOrden etiqueta="Nombres" campo="nombres" orden={orden} onOrden={ordenarPor} />
              <ThOrden etiqueta="Apellido" campo="apellidos" orden={orden} onOrden={ordenarPor} />
              <ThOrden etiqueta="Edad" campo="edad" orden={orden} onOrden={ordenarPor} />
              <th scope="col" className="px-3 py-3 font-medium">Género</th>
              <th scope="col" className="px-3 py-3 font-medium">Demo/Reel</th>
              <th scope="col" className="px-3 py-3 font-medium">Teléfono</th>
              <th scope="col" className="px-3 py-3 font-medium">Categoría</th>
              <th scope="col" className="px-3 py-3 font-medium">Aliados</th>
              <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">Editar</span></th>
            </tr>
          </thead>
          <tbody>
            {enPagina.map((t) => (
              <Fila key={t.id} t={t} cuentas={cuentas} hoy={hoy} onEditar={() => setAbierta(t)} />
            ))}
            {enPagina.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  {talentos.length === 0 ? (
                    <>
                      Todavía no hay talentos.{" "}
                      <button type="button" className="cursor-pointer font-medium text-primary underline-offset-2 hover:underline" onClick={() => setAbierta("nuevo")}>
                        Agrega el primero
                      </button>
                    </>
                  ) : (
                    <>
                      Ningún talento coincide con este filtro.{" "}
                      <button type="button" className="cursor-pointer font-medium text-primary underline-offset-2 hover:underline" onClick={() => cambiarFiltro(FILTRO_VACIO)}>
                        Limpiar filtro
                      </button>
                    </>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {paginas > 1 && (
        <nav aria-label="Páginas del pool" className="flex items-center justify-center gap-1 text-sm">
          <Button variant="ghost" size="sm" disabled={paginaActual === 1} onClick={() => setPagina(paginaActual - 1)}>
            <ChevronLeft className="size-4" /> Anterior
          </Button>
          {paginasVisibles(paginaActual, paginas).map((n, i) =>
            n === null ? (
              <span key={`hueco-${i}`} className="px-1 text-muted-foreground" aria-hidden>
                …
              </span>
            ) : (
            <Button
              key={n}
              variant={n === paginaActual ? "secondary" : "ghost"}
              size="icon-sm"
              aria-current={n === paginaActual ? "page" : undefined}
              aria-label={`Página ${n}`}
              onClick={() => setPagina(n)}
            >
              {n}
            </Button>
            ),
          )}
          <Button variant="ghost" size="sm" disabled={paginaActual === paginas} onClick={() => setPagina(paginaActual + 1)}>
            Siguiente <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}

      <Dialog open={abierta !== null} onOpenChange={(o) => !o && setAbierta(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg">
          <DialogTitle className="pr-8 text-base">{abierta === "nuevo" ? "Agregar talento" : "Editar talento"}</DialogTitle>
          <DialogDescription className="sr-only">Datos del talento, su foto, cuentas aprobadas y disponibilidad.</DialogDescription>
          {abierta !== null && (
            <TarjetaTalento
              // Una tarjeta nueva por talento: sin esto, abrir otro heredaría lo escrito en el anterior.
              key={abierta === "nuevo" ? "nuevo" : abierta.id}
              talento={abierta === "nuevo" ? null : abierta}
              cuentas={cuentas}
              hoy={hoy}
              onListo={() => setAbierta(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Baja TODO el Pool (sin el filtro de la pantalla) como Excel editable. El servidor arma el archivo. */
function BotonExportar() {
  const [ocupado, setOcupado] = useState(false);
  const exportar = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const res = await fetch("/api/talentos/exportar", { cache: "no-store" });
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(cuerpo?.error ?? "No se pudo hacer el Excel. Intenta de nuevo.");
        return;
      }
      // El nombre lo pone el servidor (lleva la fecha de México); si no llega, uno de respaldo.
      const nombre = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "pool-de-talentos.xlsx";
      const omitidas = Number(res.headers.get("X-Fotos-Omitidas") ?? 0);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      // Dentro de la página: algunos navegadores ignoran el clic en una liga suelta.
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      if (omitidas > 0) toast.warning(`Excel descargado (${nombre}), sin ${omitidas === 1 ? "1 foto" : `${omitidas} fotos`}: no cupieron en el archivo.`);
      else toast.success(`Excel descargado: ${nombre}`);
    } catch {
      toast.error("No hubo conexión. Intenta de nuevo.");
    } finally {
      setOcupado(false);
    }
  };
  // aria-disabled (no `disabled`) mientras trabaja: el foco no se pierde y el texto «Exportando…» no se apaga.
  return (
    <Button
      variant="outline"
      className="h-9 min-w-[8.5rem] cursor-pointer border-primary px-3 text-sm text-primary hover:text-primary aria-disabled:cursor-progress"
      onClick={exportar}
      aria-disabled={ocupado}
      aria-busy={ocupado}
      title="Baja todo el Pool en Excel, sin el filtro"
    >
      {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Share className="size-4" aria-hidden />}
      {ocupado ? "Exportando…" : "Exportar"}
    </Button>
  );
}

function ThOrden({
  etiqueta,
  campo,
  orden,
  onOrden,
}: {
  etiqueta: string;
  campo: OrdenTalentos["campo"];
  orden: OrdenTalentos;
  onOrden: (c: OrdenTalentos["campo"]) => void;
}) {
  const activo = orden.campo === campo;
  const Icono = !activo ? ChevronsUpDown : orden.dir === "asc" ? ChevronUp : ChevronDown;
  return (
    <th scope="col" className="px-3 py-3 font-medium" aria-sort={activo ? (orden.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="inline-flex cursor-pointer items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => onOrden(campo)}>
        {etiqueta}
        <Icono className={cn("size-3.5", activo ? "text-foreground" : "opacity-60")} aria-hidden />
      </button>
    </th>
  );
}

function Fila({ t, cuentas, hoy, onEditar }: { t: Talento; cuentas: ClienteCuentas[]; hoy: string; onEditar: () => void }) {
  const disp = disponibilidadEfectiva(t, hoy);
  const anios = edad(t.fecha_nacimiento, hoy);
  const aliados = nombresCuentas(t, cuentas);
  const nombre = [t.nombres, t.apellidos].filter(Boolean).join(" ");
  return (
    <tr className={cn("border-b border-border last:border-0", disp === "congelado" && "bg-muted/40")}>
      <td className="px-4 py-2.5">
        <FotoTalento url={t.foto_url} nombre={nombre} inicial={t.nombres.charAt(0).toUpperCase()} />
      </td>
      <td className="px-3 py-2.5">
        <div className="flex flex-col items-start gap-1">
          <span className="font-semibold text-foreground">{t.nombres}</span>
          {disp === "congelado" && <span className="rounded-full bg-foreground/75 px-2 py-0.5 text-[11px] font-semibold text-background">Congelado</span>}
          {disp === "no" && t.no_disponible_hasta && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              No disponible hasta {fechaCorta(t.no_disponible_hasta)}
            </span>
          )}
        </div>
      </td>
      <td className="px-3 py-2.5 text-foreground">{t.apellidos || <Vacio />}</td>
      <td className="px-3 py-2.5 tabular-nums text-foreground">{anios ?? <Vacio />}</td>
      <td className="px-3 py-2.5 text-foreground">{t.genero ? GENERO_LABEL[t.genero] : <Vacio />}</td>
      <td className="max-w-[12rem] px-3 py-2.5">
        {t.demo_reel_url ? (
          <a href={t.demo_reel_url} target="_blank" rel="noopener noreferrer" className="block truncate text-primary underline-offset-2 hover:underline" title={t.demo_reel_url}>
            {t.demo_reel_url.replace(/^https?:\/\/(www\.)?/i, "")}
          </a>
        ) : (
          <Vacio />
        )}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap text-foreground">{t.telefono || <Vacio />}</td>
      <td className="px-3 py-2.5 text-xs font-medium text-foreground">{t.tipos.length ? t.tipos.map((x) => TIPO_LABEL[x]).join(" · ") : <Vacio />}</td>
      <td className="max-w-[14rem] px-3 py-2.5 text-xs font-medium text-foreground uppercase" title={aliados.join(", ") || undefined}>
        {aliados.length ? <span className="line-clamp-2">{aliados.join(", ")}</span> : <Vacio />}
      </td>
      <td className="px-3 py-2.5">
        <Button variant="ghost" size="icon" onClick={onEditar} aria-label={`Editar a ${nombre}`}>
          <SquarePen className="size-4" />
        </Button>
      </td>
    </tr>
  );
}

const Vacio = () => (
  <>
    <span className="text-muted-foreground" aria-hidden>—</span>
    <span className="sr-only">Sin dato</span>
  </>
);

function FiltroPopover({
  filtro,
  cuentas,
  activo,
  onCambio,
}: {
  filtro: FiltroTalentos;
  cuentas: ClienteCuentas[];
  activo: boolean;
  onCambio: (f: FiltroTalentos) => void;
}) {
  const cliente = cuentas.find((c) => c.id === filtro.clienteId) ?? null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("h-9 px-3 text-sm", activo && "border-primary text-primary")}>
          <SlidersHorizontal className="size-4" />
          Filtro
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-4">
        <Selector etiqueta="Cliente" valor={filtro.clienteId ?? ""} onCambio={(x) => onCambio({ ...filtro, clienteId: x || null, marcaId: null })}>
          <option value="">Todos los clientes</option>
          {cuentas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Selector>
        {cliente && cliente.marcas.length > 0 && (
          <Selector etiqueta={`Marca de ${cliente.name}`} valor={filtro.marcaId ?? ""} onCambio={(x) => onCambio({ ...filtro, marcaId: x || null })}>
            <option value="">Todas las marcas</option>
            {cliente.marcas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Selector>
        )}
        <Selector etiqueta="Tipo de talento" valor={filtro.tipo ?? ""} onCambio={(x) => onCambio({ ...filtro, tipo: (x || null) as TipoTalento | null })}>
          <option value="">Todos</option>
          {TIPOS_TALENTO.map((t) => (
            <option key={t} value={t}>
              {TIPO_LABEL[t]}
            </option>
          ))}
        </Selector>
        <Selector etiqueta="Género" valor={filtro.genero ?? ""} onCambio={(x) => onCambio({ ...filtro, genero: (x || null) as Genero | null })}>
          <option value="">Todos</option>
          {GENEROS.map((g) => (
            <option key={g} value={g}>
              {GENERO_LABEL[g]}
            </option>
          ))}
        </Selector>
        <Selector etiqueta="Disponibilidad" valor={filtro.disponibilidad ?? ""} onCambio={(x) => onCambio({ ...filtro, disponibilidad: (x || null) as Disponibilidad | null })}>
          <option value="">Todas</option>
          <option value="si">Disponible</option>
          <option value="no">No disponible por ahora</option>
          <option value="congelado">Congelado</option>
        </Selector>
      </PopoverContent>
    </Popover>
  );
}

function Selector({ etiqueta, valor, onCambio, children }: { etiqueta: string; valor: string; onCambio: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
      {etiqueta}
      <select value={valor} onChange={(e) => onCambio(e.target.value)} className={SELECT}>
        {children}
      </select>
    </label>
  );
}
