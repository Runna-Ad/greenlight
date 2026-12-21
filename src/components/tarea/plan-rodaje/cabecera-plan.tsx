"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { CalendarDays, Clock, Navigation, Pencil, Plus, Trash2, UserRoundPlus, X } from "lucide-react";
import { toast } from "sonner";

import { guardarFilmacion } from "@/app/(app)/[cliente]/tablero/produccion-actions";
import { borrarLocacion, direccionDelLink, guardarLocacion, talentosParaElegir, usoLocacion } from "@/app/(app)/[cliente]/tareas/[id]/plan-actions";
import { FotoTalento } from "@/components/talentos/foto-talento";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ATAJO_NEGRITA, BotonesMarca, atajoNegrita } from "@/components/ui/botones-marca";
import { Textarea } from "@/components/ui/textarea";
import type { DatosPlan, Locacion, TalentoPlan } from "@/lib/plan-rodaje-data";
import { MAX_DIRECCION, MAX_TALENTOS, type PlanEditable } from "@/lib/plan-rodaje";

type Cambiar = (cambio: Partial<PlanEditable>) => void;

/** Cuántos talentos se ven con foto en la cabecera; los demás, en la burbuja «+N». */
const TALENTOS_A_LA_VISTA = 4;

const caja = "h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground";
/** Día y horas: menos relleno para que quepan en un renglón en la columna de 25rem. */
const cajaFecha = "h-8 rounded-md border border-border bg-card px-1 text-xs text-foreground";
const titulo = "text-xs font-semibold text-foreground";
const accion = "inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground";

/** La parte de arriba del plan (maqueta): locación, fecha y llamado, talentos, ratio y la caja de props y vestuario. */
export function CabeceraPlan({ ideaId, datos, doc, cambiar }: { ideaId: string; datos: DatosPlan; doc: PlanEditable; cambiar: Cambiar }) {
  const notasId = useId();
  const notasRef = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:divide-x xl:divide-border">
        {/* Props y Vestuario NUNCA se encoge (Pedro 2026-12-04, dos veces): con muchos talentos cede
            ESTA columna (de 25rem, día y llamado en un renglón, hasta 17rem, lo que miden las dos horas;
            el llamado pasa abajo del día) y luego los talentos (hasta 10rem). 25rem y no 28rem: Pedro
            2026-12-04 «es espacio vacío», un 11 % menos; medido en vivo a 1440 con 1 talento: día y horas
            en un renglón con 12 px de sobra, cabecera igual de alta (108 px), props 363 → 411 px. */}
        <div className="min-w-0 space-y-2 xl:flex-[0_1_25rem] xl:min-w-[17rem] xl:pr-4">
          <CampoLocacion ideaId={ideaId} manda={datos.manda} iniciales={datos.locaciones} valor={doc.locacion_id} alElegir={(locacion_id) => cambiar({ locacion_id })} />
          <CampoFecha
            ideaId={ideaId}
            fechaInicial={datos.fecha}
            horaInicial={datos.hora}
            editable={datos.puedeFechar}
            fin={doc.llamado_fin}
            alCambiarFin={(llamado_fin) => cambiar({ llamado_fin })}
          />
        </div>
        {/* 4 fotos + «+N» + «Agregar talento» caben en un renglón (28rem); en una pantalla angosta bajan. */}
        <div className="min-w-0 xl:flex-[0_1_auto] xl:min-w-[10rem] xl:max-w-[28rem] xl:pr-4">
          <p className={titulo}>Talentos</p>
          <CampoTalentos ideaId={ideaId} talentos={datos.talentos} valor={doc.talento_ids} alCambiar={(talento_ids) => cambiar({ talento_ids })} />
        </div>
        <fieldset className="xl:shrink-0 xl:pr-4">
          <legend className={titulo}>Ratio</legend>
          <div className="mt-2 space-y-2">
            {(["horizontal", "vertical"] as const).map((r) => (
              <label key={r} className="flex items-center gap-2 text-xs text-foreground">
                <Checkbox checked={doc[r]} onCheckedChange={(v) => cambiar({ [r]: v === true })} />
                {r === "horizontal" ? "Horizontal" : "Vertical"}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Crece con el espacio que sobre y no se encoge: siempre al menos 22rem. */}
        <div className="min-w-0 xl:flex-[1_0_22rem]">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={notasId} className={titulo}>
              Props y Vestuario
            </label>
            <BotonesMarca taRef={notasRef} onCambiar={(notas) => cambiar({ notas })} />
          </div>
          <Textarea
            ref={notasRef}
            id={notasId}
            value={doc.notas}
            maxLength={4000}
            onKeyDown={(e) => atajoNegrita(e, (notas) => cambiar({ notas }))}
            aria-keyshortcuts={ATAJO_NEGRITA}
            onChange={(e) => cambiar({ notas: e.target.value })}
            placeholder="Objetos que hay que llevar y ropa de cada talento"
            className="mt-1 min-h-20 text-xs"
          />
        </div>
      </div>
    </div>
  );
}

type Forma = {
  id: string | null;
  nombre: string;
  url: string;
  direccion: string;
  leido: string;
  auto: string;
  /** Lo que dijo el link cuando no llenó la caja: otra dirección, o ninguna (null). */
  aviso: { dir: string | null } | null;
  antes: Locacion | null;
};

function CampoLocacion({
  ideaId,
  manda,
  iniciales,
  valor,
  alElegir,
}: {
  ideaId: string;
  manda: boolean;
  iniciales: Locacion[];
  valor: string | null;
  alElegir: (id: string | null) => void;
}) {
  const [lista, setLista] = useState(iniciales);
  // null = cerrado; si no, lo que se está escribiendo (`id` null = una nueva; si no, los datos de esa).
  // `leido` = el link del que ya se buscó la dirección; `auto` = la que llenó ESTE formulario: lo escrito
  // o guardado por una persona nunca se borra solo. `aviso` = lo que dijo el link.
  const [forma, setForma] = useState<Forma | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  // Sólo cuenta la última lectura.
  const lectura = useRef(0);
  const leerDireccion = async (url: string, leido: string) => {
    if (!url.trim() || url === leido) return;
    const n = ++lectura.current;
    setLeyendo(true);
    const dir = await direccionDelLink(ideaId, url).catch(() => null);
    if (n !== lectura.current) return;
    setLeyendo(false);
    setForma((f) => {
      if (!f || f.url !== url) return f;
      if (f.direccion.trim() && f.direccion !== f.auto) return { ...f, leido: url, aviso: dir && dir !== f.direccion ? { dir } : dir ? null : { dir: null } };
      return { ...f, leido: url, direccion: dir ?? "", auto: dir ?? "", aviso: dir ? null : { dir: null } };
    });
  };
  const cerrarForma = () => {
    lectura.current++;
    setLeyendo(false);
    setForma(null);
  };
  const abrirForma = (l: Locacion | null) => {
    const url = l?.maps_url ?? "";
    const leido = l?.direccion ? url : "";
    setForma({ id: l?.id ?? null, nombre: l?.nombre ?? "", url, direccion: l?.direccion ?? "", leido, auto: "", aviso: null, antes: l });
    void leerDireccion(url, leido);
  };
  // Por confirmar: en cuántos otros planes está la locación que se va a borrar.
  const [borrar, setBorrar] = useState<{ id: string; otros: number } | null>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const textoBorrarId = useId();
  const [guardando, startTransition] = useTransition();
  const elegida = lista.find((l) => l.id === valor) ?? null;

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!forma || guardando || leyendo || !forma.nombre.trim()) return;
    // Enter en el link: primero se lee su dirección, para verla antes de guardar.
    if (forma.url.trim() && forma.url !== forma.leido) {
      void leerDireccion(forma.url, forma.leido);
      return;
    }
    startTransition(async () => {
      try {
        const r = await guardarLocacion(ideaId, forma.id, forma.nombre, forma.url, forma.direccion, forma.antes);
        if (!r.ok) {
          toast.error(r.error);
          const { actual } = r;
          if (actual) {
            setLista((l) => l.map((x) => (x.id === actual.id ? actual : x)));
            cerrarForma();
          }
          return;
        }
        setLista((l) => [...l.filter((x) => x.id !== r.locacion.id), r.locacion].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
        alElegir(r.locacion.id);
        cerrarForma();
        if (r.yaExistia) toast(`«${r.locacion.nombre}» ya estaba en la lista. Se usa esa.`);
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });
  };

  const pedirBorrar = (id: string) =>
    startTransition(async () => {
      try {
        const r = await usoLocacion(ideaId, id);
        if (r.ok) setBorrar({ id, otros: r.otros });
        else toast.error(r.error);
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });
  const confirmarBorrar = () => {
    if (!borrar || guardando) return;
    startTransition(async () => {
      try {
        const r = await borrarLocacion(ideaId, borrar.id, borrar.otros);
        setBorrar(null);
        if (!r.ok) {
          toast.error(r.error);
          return;
        }
        setLista((l) => l.filter((x) => x.id !== borrar.id));
        alElegir(null);
        // El botón que tenía el foco desapareció.
        setTimeout(() => selectRef.current?.focus(), 0);
        toast.success("Locación borrada de la lista");
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });
  };

  return (
    <div className="space-y-2">
      <select
        ref={selectRef}
        aria-label="Locación"
        value={valor ?? ""}
        disabled={guardando}
        onChange={(e) => {
          cerrarForma();
          setBorrar(null);
          alElegir(e.target.value || null);
        }}
        className={`${caja} w-full`}
      >
        <option value="">Elegir locación</option>
        {lista.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nombre}
          </option>
        ))}
      </select>
      {forma ? (
        <form
          noValidate
          onSubmit={guardar}
          onKeyDown={(e) => e.key === "Escape" && !guardando && cerrarForma()}
          className="rounded-md border border-border p-2"
        >
          <fieldset disabled={guardando} className="space-y-1.5">
          {forma.id === null && (
            <Input
              aria-label="Nombre de la locación"
              autoFocus
              value={forma.nombre}
              maxLength={120}
              onChange={(e) => setForma({ ...forma, nombre: e.target.value })}
              placeholder="Nombre (Rünna Estudio 2)"
              className="h-8 text-xs"
            />
          )}
          <Input
            aria-label="Link de Google Maps"
            autoFocus={forma.id !== null}
            inputMode="url"
            value={forma.url}
            maxLength={500}
            onChange={(e) => setForma({ ...forma, url: e.target.value })}
            onBlur={() => void leerDireccion(forma.url, forma.leido)}
            placeholder="Link de Google Maps"
            className="h-8 text-xs"
          />
          <Textarea
            aria-label="Dirección"
            value={forma.direccion}
            maxLength={MAX_DIRECCION}
            onChange={(e) => setForma({ ...forma, direccion: e.target.value })}
            placeholder="Dirección (sale en el PDF)"
            className="min-h-14 text-xs"
          />
          <p role="status" className="text-[11px] text-muted-foreground empty:hidden">
            {leyendo
              ? "Leyendo la dirección del link…"
              : forma.aviso &&
                (forma.aviso.dir
                  ? `El link dice: ${forma.aviso.dir}`
                  : forma.direccion.trim()
                    ? "El link no trae dirección. Revisa que la de arriba sea la correcta."
                    : "El link no trae dirección. Escríbela si quieres que salga en el PDF.")}
          </p>
          {!leyendo && forma.aviso?.dir && (
            <button
              type="button"
              onClick={() => forma.aviso?.dir && setForma({ ...forma, direccion: forma.aviso.dir, auto: forma.aviso.dir, aviso: null })}
              className={accion}
            >
              Usar la del link
            </button>
          )}
          <div className="flex justify-end gap-1.5">
            <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px]" onClick={cerrarForma}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" className="h-7 text-[11px]" disabled={guardando || leyendo || !forma.nombre.trim()}>
              Guardar
            </Button>
          </div>
          </fieldset>
        </form>
      ) : borrar && elegida?.id === borrar.id ? (
        <div
          role="alertdialog"
          aria-label="Borrar locación"
          aria-describedby={textoBorrarId}
          onKeyDown={(e) => e.key === "Escape" && !guardando && setBorrar(null)}
          className="space-y-1.5 rounded-md border border-border p-2 text-xs text-foreground"
        >
          <p id={textoBorrarId}>
            ¿Borrar «{elegida.nombre}» de la lista de todos?
            {borrar.otros > 0 && ` También está en ${borrar.otros === 1 ? "otro plan, que quedará" : `otros ${borrar.otros} planes, que quedarán`} sin locación.`}
          </p>
          <div className="flex justify-end gap-1.5">
            {/* Sin `disabled`: al abrirse la caja todavía corre la consulta, y un botón apagado no toma el foco. */}
            <Button type="button" autoFocus size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => !guardando && setBorrar(null)}>
              Cancelar
            </Button>
            <Button type="button" size="sm" variant="destructive" className="h-7 text-[11px]" disabled={guardando} onClick={confirmarBorrar}>
              Borrar locación
            </Button>
          </div>
        </div>
      ) : (
        <>
          {elegida && (elegida.maps_url || manda) && (
            <p className="flex items-center gap-1.5 text-xs">
              <Navigation className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              {elegida.maps_url && (
                <a href={elegida.maps_url} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-primary underline underline-offset-2">
                  {elegida.maps_url.replace(/^https?:\/\//i, "")}
                </a>
              )}
              {/* La lista es de todos los clientes: un link ya puesto sólo lo cambia quien manda. */}
              {manda && (
                <button
                  type="button"
                  onClick={() => abrirForma(elegida)}
                  className={accion}
                >
                  <Pencil className="size-3" /> {elegida.maps_url || elegida.direccion ? "Editar" : "Agregar link de Maps"}
                </button>
              )}
            </p>
          )}
          {elegida?.direccion && <p className="text-[11px] text-muted-foreground">{elegida.direccion}</p>}
          {elegida && (!elegida.maps_url || !elegida.direccion) && !manda && (
            <button type="button" onClick={() => abrirForma(elegida)} className={accion}>
              <Navigation className="size-3" /> {elegida.maps_url ? "Agregar dirección" : "Agregar link de Maps"}
            </button>
          )}
          <button type="button" onClick={() => abrirForma(null)} className={accion}>
            <Plus className="size-3" /> Agregar locación
          </button>
          {elegida && manda && (
            <button type="button" disabled={guardando} onClick={() => pedirBorrar(elegida.id)} className={`${accion} disabled:opacity-60`}>
              <Trash2 className="size-3" /> Borrar locación
            </button>
          )}
        </>
      )}
    </div>
  );
}

function CampoFecha({
  ideaId,
  fechaInicial,
  horaInicial,
  editable,
  fin,
  alCambiarFin,
}: {
  ideaId: string;
  fechaInicial: string | null;
  horaInicial: string | null;
  editable: boolean;
  /** Fin del llamado: va en el plan (se guarda con él), no en la tarjeta. */
  fin: string | null;
  alCambiarFin: (fin: string | null) => void;
}) {
  const servidor = { fecha: fechaInicial ?? "", hora: horaInicial ?? "" };
  const [fecha, setFecha] = useState(servidor.fecha);
  const [hora, setHora] = useState(servidor.hora);
  const [guardado, setGuardado] = useState(servidor);
  const [visto, setVisto] = useState(servidor);
  const [, startTransition] = useTransition();

  // Llegó otra fecha del servidor (la cambiaron en el tablero): se toma, sin pisar lo que se está escribiendo.
  if (visto.fecha !== servidor.fecha || visto.hora !== servidor.hora) {
    setVisto(servidor);
    if (fecha === guardado.fecha && hora === guardado.hora) {
      setFecha(servidor.fecha);
      setHora(servidor.hora);
    }
    setGuardado(servidor);
  }

  const guardar = () => {
    // Sin día no hay hora (al teclear el día, el navegador lo vacía un momento: por eso no se borra ahí).
    const h = fecha ? hora : "";
    if (fecha === guardado.fecha && h === guardado.hora) {
      setHora(h);
      return;
    }
    startTransition(async () => {
      try {
        const r = await guardarFilmacion(ideaId, fecha, h);
        if (!r.ok) {
          toast.error(r.error);
          return;
        }
        setGuardado({ fecha, hora: h });
        if (!fecha) setHora("");
        toast.success(fecha ? "Fecha de filmación guardada" : "Fecha quitada");
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });
  };

  return (
    // Día y llamado en un renglón mientras quepan; si la columna se angosta, el llamado baja.
    <div className="flex flex-wrap items-center gap-1">
      <span className="inline-flex shrink-0 items-center gap-1">
        <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
        <input
          type="date"
          aria-label="Día de la filmación"
          value={fecha}
          disabled={!editable}
          onChange={(e) => setFecha(e.target.value)}
          onBlur={guardar}
          className={cajaFecha}
        />
      </span>
      {/* El reloj en vez de la palabra «Llamado» (Pedro 2026-12-04); los campos dicen qué son. */}
      <span className="inline-flex shrink-0 items-center gap-1" title="Llamado">
        <Clock className="size-4 text-muted-foreground" aria-hidden />
        <input
          type="time"
          aria-label="Llamado: hora de inicio"
          title="Inicio del llamado"
          value={hora}
          disabled={!editable}
          onChange={(e) => setHora(e.target.value)}
          onBlur={guardar}
          className={cajaFecha}
        />
        <span className="text-xs text-muted-foreground">a</span>
        <input
          type="time"
          aria-label="Llamado: hora de fin"
          title={hora ? "Fin del llamado" : "Pon primero la hora de inicio"}
          value={fin ?? ""}
          // Sin inicio no hay fin que poner (uno ya guardado se conserva, y vuelve al poner el inicio).
          disabled={!editable || !hora}
          onChange={(e) => alCambiarFin(e.target.value || null)}
          className={cajaFecha}
        />
      </span>
    </div>
  );
}

function CampoTalentos({
  ideaId,
  talentos,
  valor,
  alCambiar,
}: {
  ideaId: string;
  /** Los que ya están en el plan; el resto del Pool se pide al abrir el selector. */
  talentos: TalentoPlan[];
  valor: string[];
  alCambiar: (ids: string[]) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [todos, setTodos] = useState(false);
  const [busca, setBusca] = useState("");
  const [pool, setPool] = useState<TalentoPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const agregarRef = useRef<HTMLButtonElement>(null);
  const porId = new Map([...(pool ?? []), ...talentos].map((t) => [t.id, t]));
  const puestos = valor.map((id) => porId.get(id)).filter((t): t is TalentoPlan => !!t);
  // Un talento borrado del Pool ya no cuenta (el servidor lo saca al guardar).
  const ids = puestos.map((t) => t.id);
  const libres = (pool ?? []).filter((t) => !ids.includes(t.id) && (todos || t.aprobado));
  const q = busca.trim().toLocaleLowerCase("es");
  const visibles = q ? libres.filter((t) => t.completo.toLocaleLowerCase("es").includes(q)) : libres;

  const abrir = (o: boolean) => {
    setAbierto(o);
    if (!o) return;
    setBusca("");
    setError(null);
    void talentosParaElegir(ideaId)
      .then((r) => (r.ok ? setPool(r.talentos) : setError(r.error)))
      .catch(() => setError("No hubo conexión. Cierra y vuelve a abrir."));
  };
  const quitar = (id: string) => {
    alCambiar(ids.filter((x) => x !== id));
    // El botón que tenía el foco desaparece: pasa a «Agregar talento».
    setTimeout(() => agregarRef.current?.focus(), 0);
  };

  // Se ven los primeros 4; los demás van en una burbuja «+N» que los enseña al darle clic (Pedro 2026-12-04).
  const aLaVista = puestos.slice(0, TALENTOS_A_LA_VISTA);
  const resto = puestos.slice(TALENTOS_A_LA_VISTA);
  const [verResto, setVerResto] = useState(false);

  return (
    <div className="mt-2 flex flex-wrap items-start gap-3">
      {aLaVista.map((t) => (
        <div key={t.id} className="relative w-16 text-center">
          <FotoTalento url={t.foto_url} nombre={t.completo} inicial={t.nombre.charAt(0).toUpperCase()} className="mx-auto size-12" />
          <button
            type="button"
            aria-label={`Quitar a ${t.completo}`}
            onClick={() => quitar(t.id)}
            className="absolute -top-2 -right-1 rounded-full border border-border bg-card p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
          <p className="mt-1 truncate text-[11px] font-semibold text-foreground">{t.nombre}</p>
          <p className="truncate text-[11px] text-muted-foreground">{t.apellido}</p>
          {!t.elegible && <p className="text-[11px] font-medium text-foreground">No disponible</p>}
        </div>
      ))}
      {resto.length > 0 && (
        <Popover open={verResto} onOpenChange={setVerResto}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Ver ${resto.length === 1 ? "1 talento más" : `${resto.length} talentos más`}`}
              className="w-16 text-center text-[11px] text-muted-foreground hover:text-foreground"
            >
              <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-border bg-secondary text-sm font-semibold text-foreground">
                +{resto.length}
              </span>
              <span className="mt-1 block leading-tight">{resto.length === 1 ? "1 más" : `${resto.length} más`}</span>
              {resto.some((t) => !t.elegible) && <span className="block text-[11px] font-medium text-foreground">Hay no disponibles</span>}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" aria-label="Los demás talentos del plan" className="w-64 p-2">
            <ul className="max-h-72 space-y-0.5 overflow-y-auto">
              {resto.map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded px-1.5 py-1 text-xs">
                  <FotoTalento url={t.foto_url} nombre={t.completo} inicial={t.nombre.charAt(0).toUpperCase()} className="size-8 text-xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-foreground">{t.completo}</span>
                    {!t.elegible && <span className="block text-[11px] font-medium text-foreground">No disponible</span>}
                  </span>
                  <button
                    type="button"
                    aria-label={`Quitar a ${t.completo}`}
                    onClick={() => {
                      // Al quitar el último de la lista, la burbuja desaparece: se cierra y el foco va a «Agregar talento».
                      if (resto.length === 1) setVerResto(false);
                      quitar(t.id);
                    }}
                    className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
      {ids.length < MAX_TALENTOS && (
        <Popover open={abierto} onOpenChange={abrir}>
          <PopoverTrigger asChild>
            <button ref={agregarRef} type="button" className="w-16 text-center text-[11px] text-muted-foreground hover:text-foreground">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-border bg-secondary/40">
                <UserRoundPlus className="size-5 text-primary" />
              </span>
              <span className="mt-1 block leading-tight">Agregar talento</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" aria-label="Elegir talento" className="w-72 space-y-2 p-2">
            <Input aria-label="Buscar talento" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre" className="h-8 text-xs" />
            <label className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
              <Checkbox checked={todos} onCheckedChange={(v) => setTodos(v === true)} /> Ver todos (también los no aprobados para esta cuenta)
            </label>
            {error || !pool ? (
              <p role={error ? "alert" : "status"} className="px-1 py-2 text-[11px] text-muted-foreground">
                {error ?? "Cargando…"}
              </p>
            ) : visibles.length === 0 ? (
              <p className="px-1 py-2 text-[11px] text-muted-foreground">
                {q
                  ? "Nadie con ese nombre."
                  : todos
                    ? "No hay más talentos disponibles en el Pool."
                    : "No hay talentos aprobados para esta cuenta. Prende «Ver todos»."}
              </p>
            ) : (
              <ul className="max-h-60 space-y-0.5 overflow-y-auto">
                {visibles.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => {
                        alCambiar([...ids, t.id]);
                        setAbierto(false);
                      }}
                      className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-secondary"
                    >
                      <FotoTalento url={t.foto_url} nombre={t.completo} inicial={t.nombre.charAt(0).toUpperCase()} className="size-8 text-xs" />
                      <span className="min-w-0 flex-1 truncate">{t.completo}</span>
                      {todos && !t.aprobado && <span className="shrink-0 text-[11px] text-muted-foreground">No aprobado aquí</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
