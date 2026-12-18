"use client";

import { useState } from "react";
import { BtnAccion, BG_CORAL, BG_GREEN } from "./btn-accion";
import { HiloRespuestas } from "./hilo-respuestas";
import { TextoEditable } from "./texto-editable";
import { Trash2, ChevronDown, Sparkles, MessageSquare } from "lucide-react";
import { useCorrecciones } from "./contexto";
import { TagTipoCambio, BadgeCliente } from "../selector-tipo-cambio";
import { VeredictoChip } from "../veredicto-chip";
import {
  CAMBIO_MAX,
  keyCampo,
  porRonda,
  sinResolver,
  destinoRespuesta,
  type Correccion,
  type EstadoCorreccion,
  ultimoVisibleDe,
} from "@/lib/correcciones";
import type { VeredictoCambio } from "@/app/(app)/[cliente]/tareas/[id]/validar-actions";
import { cn } from "@/lib/utils";
import { TextoConLigas } from "@/components/tarea/correcciones/texto-con-ligas";

// Pastilla de ESTADO: fondo sólido + texto blanco (texto-de-color-sobre-tinte-del-
// mismo-tono no pasa AA; lección de los chips). Amber va oscuro para el blanco.
const PILL: Record<EstadoCorreccion, string> = {
  open: BG_CORAL,
  done: "color-mix(in srgb, var(--status-progress) 80%, #000)",
  closed: BG_GREEN,
};
const ETIQUETA: Record<EstadoCorreccion, string> = {
  open: "Sin atender",
  done: "Atendido · por confirmar",
  closed: "Confirmado",
};

function verCampo(c: Correccion) {
  const k = keyCampo(c.targetTabla, c.targetFilaId, c.targetCampo);
  const el = document.querySelector<HTMLElement>(`[data-campo-key="${k}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("gl-flash");
  void el.offsetWidth;
  el.classList.add("gl-flash");
  // Además del scroll+flash, RELOCALIZA el foco (teclado/lector de pantalla) al campo:
  // si el ancla no es enfocable de origen, la hacemos enfocable con tabindex="-1"
  // (fuera del orden de tabulación) antes de enfocarla. preventScroll evita pisar el
  // scroll suave de arriba.
  if (el.tabIndex < 0) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/**
 * El panel "Correcciones": la lista completa, agrupada por ronda (la actual
 * arriba, las pasadas colapsadas). El especialista marca atendido; el revisor
 * confirma. Clic en una corrección salta a su campo.
 */
export function PanelCorrecciones() {
  const ctx = useCorrecciones();
  const [colapsadas, setColapsadas] = useState<Set<number>>(new Set());
  // Confirmación en dos pasos del descarte: el id de la corrección cuyo botón
  // "Descartar" está pidiendo confirmación (sólo una a la vez).
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // Intención EXPANDIDO/compacto elegida a mano por el lead, por id — valor ABSOLUTO, no un
  // XOR contra el default. (Si guardáramos "alternado" y el default de una tarjeta se moviera
  // —al confirmar otra y correrse la frontera de los 5 abiertos— una tarjeta que el lead
  // expandió a mano se colapsaría sola. La intención absoluta lo evita.) reap 2026-08-20.
  // Sin entrada => sigue el default (resueltos y abiertos >5 compactos). Un panel con muchos
  // cambios no se hace gigante y encoge al ir resolviendo (Pedro).
  const [expandidoManual, setExpandidoManual] = useState<Map<string, boolean>>(new Map());
  const fijarExpandido = (id: string, expandido: boolean) =>
    setExpandidoManual((prev) => new Map(prev).set(id, expandido));
  // Respuestas a medio escribir, por id del cambio. Viven AQUÍ y no en el hilo: la tarjeta se
  // compacta sola (otra pasa a abierta y corre la frontera de los 5) y desmontaría el hilo con
  // el texto. Una tarjeta con borrador además se queda expandida.
  const [borradores, setBorradores] = useState<Map<string, string>>(new Map());
  const fijarBorrador = (id: string, texto: string) =>
    setBorradores((prev) => {
      const n = new Map(prev);
      if (texto.trim()) n.set(id, texto);
      else n.delete(id);
      return n;
    });
  if (!ctx || !ctx.correcciones.length) return null;

  const grupos = porRonda(ctx.correcciones);
  const rondaActual = grupos[0]?.ronda;
  const pendientes = sinResolver(ctx.correcciones);
  // H.Ü.E "Validar" sólo lee texto de planos/estáticos — para copies (correcciones
  // que apuntan a copies/copies_temas) o para el LEGAL (tabla "ideas") daría
  // dictámenes sobre "(campo vacío)". Se oculta hasta que el validador sea
  // copies/legal-aware (follow-on). El validador del servidor ya rechaza esos
  // targets; esto evita ofrecer el botón para no dar un veredicto falso. (reap 2026-08-26)
  const esCopies = ctx.correcciones.some(
    (c) => c.targetTabla === "copies" || c.targetTabla === "copies_temas",
  );
  const esLegal = ctx.correcciones.some((c) => c.targetTabla === "ideas");
  // `borrador` (=status under_review) es DEMASIADO amplio: también es true cuando el
  // especialista DEVUELVE la tarea a revisión y hay cambios ATENDIDOS por confirmar. El
  // mensaje de "borrador" y ocultar Confirmar/H.Ü.E sólo aplica cuando de verdad es una
  // ronda nueva sin nada enviado (todas OPEN). (Pedro 2026-09-03)
  const soloBorrador = ctx.borrador && ctx.correcciones.every((c) => c.estado === "open" && !c.cliente);

  return (
    // C3 (equipo, 2026-12-17): en escritorio el panel cabe en la pantalla, entre el menú de
    // arriba y la barra de abajo, y la lista de rondas se recorre SOLA. `overscroll-contain`:
    // al llegar al final de la lista, la rueda no sigue moviendo el guion. La cabecera (título
    // y «Revisar cambios con H.Ü.E») queda fija. El alto sale de las dos barras pegadas de la
    // página de la tarea (arriba top-32, abajo ~3.25rem) y un respiro.
    // En el teléfono (<lg) todo queda como antes: sin tope de alto ni scroll propio.
    <aside
      aria-labelledby="panel-control-cambios"
      className="flex flex-col rounded-xl border border-border bg-card shadow-sm lg:max-h-[calc(100dvh-12.5rem)] lg:overflow-hidden"
    >
      <div className="shrink-0 border-b border-border p-3.5">
        <h2 id="panel-control-cambios" className="flex items-center gap-2 text-sm font-semibold">
          Control de Cambios
          {pendientes > 0 && (
            <span
              className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
              style={{ background: PILL.open }}
            >
              {pendientes} pendiente{pendientes === 1 ? "" : "s"}
            </span>
          )}
        </h2>
        <p className="mt-1 text-[11.5px] text-muted-foreground">
          {ctx.esRevisor
            ? soloBorrador
              // Ronda en BORRADOR: todavía no se manda nada. Nada que confirmar ni revisar.
              ? "Anota los cambios que quieras y mándalos cuando termines: hasta entonces sólo los ves tú."
              : "Confirma cada una al revisarla; la tarea se aprueba cuando no quede ninguna en rojo."
            : ctx.soloLeer
              ? "Los cambios pedidos en esta tarea y cómo van."
              : "Atiende cada cambio y márcalo; luego devuelve la tarea a revisión."}
        </p>
        {/* H.Ü.E revisa cada cambio de la ronda y da dictamen + sugerencia — ADVISORY,
            ayuda a revisar; el lead decide. Disponible siempre que haya cambios que
            revisar (no sólo mientras quedan sin confirmar). */}
        {ctx.esRevisor && !soloBorrador && !esCopies && !esLegal && (
          <button
            type="button"
            disabled={ctx.validando}
            onClick={() => ctx.validar()}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-card px-2.5 py-1 text-[11.5px] font-semibold text-primary transition-colors hover:bg-secondary disabled:opacity-50"
          >
            <Sparkles className="size-3.5" />
            {ctx.validando ? "Revisando con H.Ü.E…" : "Revisar cambios con H.Ü.E"}
          </button>
        )}
      </div>

      <div className="min-h-0 lg:overflow-y-auto lg:overscroll-contain">
        {grupos.map(({ ronda, items }) => {
          const cerrada = items.every((c) => c.estado === "closed");
          // Por defecto: la ronda actual abierta, las pasadas colapsadas. El
          // toggle invierte ese default para esa ronda (XOR).
          const visible = (ronda === rondaActual) !== colapsadas.has(ronda);
          return (
            <div key={ronda} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() =>
                  setColapsadas((prev) => {
                    const n = new Set(prev);
                    if (n.has(ronda)) n.delete(ronda);
                    else n.add(ronda);
                    return n;
                  })
                }
                // Ring por DENTRO: la lista tiene su propio scroll y cortaba el contorno de afuera.
                className="flex w-full items-center gap-2 px-3.5 pb-1.5 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <ChevronDown className={cn("size-3.5 transition-transform", visible ? "" : "-rotate-90")} />
                Ronda {ronda}
                <span
                  className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-semibold normal-case tracking-normal text-white"
                  style={{ background: ronda === rondaActual ? PILL.open : PILL.closed }}
                >
                  {ronda === rondaActual ? "actual" : cerrada ? "cerrada" : "previa"}
                </span>
              </button>

              {visible && (
                <div className="grid gap-2 px-2.5 pb-2.5">
                  {(() => {
                    // Sólo lo CONFIRMADO (closed) se compacta por default — el panel encoge al
                    // ir confirmando. Lo ATENDIDO (done · POR CONFIRMAR) queda EXPANDIDO: es
                    // accionable para el lead (su botón Confirmar debe verse sin expandir a mano;
                    // antes se compactaba y el confirm sólo salía en el hover). Abiertos (rojo):
                    // los primeros 5 expandidos, el resto compacto. Se invierte con el toggle. (Pedro 2026-09-03)
                    let abiertasVistas = 0;
                    return items.map((c) => {
                      let compactaDefault: boolean;
                      if (c.estado === "closed") compactaDefault = true;
                      else if (c.estado === "done") compactaDefault = false;
                      else {
                        compactaDefault = abiertasVistas >= 5;
                        abiertasVistas++;
                      }
                      const manual = expandidoManual.get(c.id); // boolean | undefined
                      const compacta =
                        !borradores.has(c.id) && (manual === undefined ? compactaDefault : !manual);
                      if (compacta) {
                        return (
                          <TarjetaCompacta
                            key={c.id}
                            c={c}
                            borrador={ctx.borrador}
                            veredicto={ctx.veredictos.get(c.id)}
                            onExpandir={() => fijarExpandido(c.id, true)}
                          />
                        );
                      }
                      return (
                        // Ya NO es role="button": dentro vive la caja de respuesta, y los hijos de
                        // un botón ARIA son "presentacionales" (el lector de pantalla perdía el
                        // textarea). El clic de mouse sigue saltando al campo; con teclado, el
                        // botón "Ver campo" de abajo hace lo mismo.
                        <div
                          key={c.id}
                          className="min-w-0 cursor-pointer rounded-lg border border-l-4 border-border bg-card p-2.5 transition-colors [overflow-wrap:anywhere] hover:border-[color-mix(in_srgb,var(--status-corrections)_50%,transparent)]"
                          style={{ borderLeftColor: barraDe(c) }}
                          onClick={() => verCampo(c)}
                        >
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        {c.targetLabel && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-secondary-foreground">
                            {c.targetLabel}
                          </span>
                        )}
                        {/* Cambio del cliente: badge "Cliente" (color de marca) donde iría
                            la categoría de rúbrica. El veredicto de H.Ü.E aplica a AMBOS. */}
                        {c.cliente ? (
                          <BadgeCliente color={ctx.marcaColor} />
                        ) : (
                          <TagTipoCambio slug={c.categoria} />
                        )}
                        <VeredictoChip v={ctx.veredictos.get(c.id)} />
                        {c.estado !== "closed" && ultimoVisibleDe(c) === "cliente" && <ClienteRespondio />}
                        <span
                          className="ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
                          style={{ background: pillDe(c) }}
                        >
                          {c.sinCambio ? "Sin cambio · acordado" : ctx.borrador && c.estado === "open" && !c.cliente ? "Por enviar" : ETIQUETA[c.estado]}
                        </span>
                        {/* Cualquier tarjeta expandida se puede volver a compactar. */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            fijarExpandido(c.id, false);
                          }}
                          aria-label="Compactar"
                          className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <ChevronDown className="size-3.5" />
                        </button>
                      </div>
                      {c.targetQuote && (
                        <p className="mb-0.5 text-[11px] italic text-status-corrections" title={c.targetQuote}>
                          En &laquo;<TextoConLigas texto={c.targetQuote} />&raquo;:
                        </p>
                      )}
                      {/* 0124: el autor edita su propio cambio; queda «editado». */}
                      <TextoEditable
                        texto={c.body}
                        editado={c.editado}
                        guardar={c.mia && !c.cliente && ctx.editar ? (t) => ctx.editar!(c.id, t) : null}
                        max={CAMBIO_MAX}
                        meta={c.autor ? <span>{c.autor}</span> : null}
                        textoClassName="whitespace-pre-wrap text-[12.5px] leading-snug text-foreground"
                        metaClassName="mt-1 text-[10.5px] text-muted-foreground"
                        etiqueta="Editar el cambio"
                      />

                      {/* Hilo INTERNO (0082): el especialista explica, el lead contesta. Nunca
                          en el portal: allá no hay `responder` ni se cargan las respuestas. */}
                      {ctx.responder && !ctx.esCliente && (ctx.esEquipo || ctx.esRevisor) && (
                        <HiloRespuestas
                          c={c}
                          responder={ctx.soloLeer ? null : ctx.responder}
                          editar={ctx.soloLeer ? null : ctx.editarRespuesta ?? null}
                          texto={borradores.get(c.id) ?? ""}
                          setTexto={(t) => fijarBorrador(c.id, t)}
                          colorCliente={ctx.marcaColor}
                          {...vaParaDe(c, ctx.esRevisor, !!ctx.enCanchaDelLead, !!ctx.piezaEnPortal)}
                        />
                      )}

                      {/* H.Ü.E propuso un texto concreto → el lead lo aplica de un clic
                          directo al campo (ADVISORY→acción; el lead decide). */}
                      {ctx.esRevisor && ctx.veredictos.get(c.id)?.aplicar && (
                        <div className="mt-2 rounded-md border border-primary/30 bg-[color-mix(in_srgb,var(--primary)_7%,transparent)] p-2">
                          <p className="text-[11px] leading-snug text-foreground">
                            <b className="text-primary">H.Ü.E sugiere:</b> {ctx.veredictos.get(c.id)!.sugerencia}
                          </p>
                          {/* H.Ü.E reescribe TODO el campo — se muestra el texto COMPLETO que
                              quedaría para que el lead lo LEA antes de aplicar (no un overwrite a
                              ciegas): "Aplicar" escribe exactamente esto. */}
                          <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            El campo quedaría así:
                          </p>
                          <p className="mt-0.5 max-h-32 overflow-y-auto whitespace-pre-wrap rounded border border-border bg-card px-1.5 py-1 text-[11px] leading-snug text-foreground">
                            {ctx.veredictos.get(c.id)!.aplicar}
                          </p>
                          <button
                            type="button"
                            disabled={ctx.pendiente}
                            onClick={() => ctx.aplicarSugerencia?.(c, ctx.veredictos.get(c.id)!.aplicar!)}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
                            style={{ background: "color-mix(in srgb, var(--primary) 82%, #000)" }}
                            title="Reemplaza el campo con el texto de arriba"
                          >
                            <Sparkles className="size-3" /> Aplicar
                          </button>
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {/* Especialista: marca atendido (rojo→ámbar) o reabre (ámbar→rojo). El
                            master también marca atendido (ve todo, PEDRO_OVERRIDE 2026-10-08) — salvo
                            un borrador "Por enviar" (mismo gate por ítem que "Confirmar"). Su
                            "Reabrir" ya lo cubre el botón de revisor de abajo. */}
                        {ctx.esEquipo && !ctx.soloLeer &&
                          (!ctx.esRevisor || (ctx.veTodo && !(ctx.borrador && !c.cliente))) &&
                          c.estado === "open" && (
                          <BtnAccion disabled={ctx.pendiente} tone="primary" onClick={() => ctx.marcar(c.id, "done")}>
                            Marcar atendido
                          </BtnAccion>
                        )}
                        {ctx.esEquipo && !ctx.soloLeer && !ctx.esRevisor && c.estado === "done" && (
                          <BtnAccion disabled={ctx.pendiente} onClick={() => ctx.marcar(c.id, "open")}>
                            Reabrir
                          </BtnAccion>
                        )}
                        {/* Revisor: confirma cualquiera SIN CERRAR — salvo un borrador OPEN "Por
                            enviar" (ése se manda, no se confirma). Un cambio ATENDIDO (ámbar) SÍ se
                            confirma aunque la tarea esté de nuevo en under_review tras el retorno del
                            especialista — antes el gate `!borrador` (=status under_review) lo escondía
                            justo cuando el lead necesitaba confirmarlo; sólo salía en el hover. (Pedro 2026-09-03) */}
                        {ctx.esRevisor && c.estado !== "closed" && !(ctx.borrador && c.estado === "open" && !c.cliente) && (
                          <BtnAccion disabled={ctx.pendiente} tone="go" onClick={() => ctx.marcar(c.id, "closed")}>
                            Confirmar
                          </BtnAccion>
                        )}
                        {/* Cambio del CLIENTE que, hablado en el hilo, no se hará (0085): queda
                            resuelto, con su conversación, sin pasar por "Aplicado". */}
                        {ctx.esRevisor && c.cliente && !c.sinCambio && ctx.sinCambio && (
                          <BtnAccion disabled={ctx.pendiente} onClick={() => ctx.sinCambio!(c.id)}>
                            Sin cambio (acordado)
                          </BtnAccion>
                        )}
                        {ctx.esRevisor && c.estado !== "open" && (
                          <BtnAccion disabled={ctx.pendiente} onClick={() => ctx.marcar(c.id, "open")}>
                            Reabrir
                          </BtnAccion>
                        )}
                        <BtnAccion onClick={() => verCampo(c)}>Ver campo</BtnAccion>

                        {/* Revisor: descarta la corrección que fijó (borrado duro).
                            Dos pasos — un clic pide confirmación en el mismo sitio. */}
                        {ctx.esRevisor &&
                          (confirmando === c.id ? (
                            <span className="ml-auto inline-flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-muted-foreground">
                                ¿Descartar?
                              </span>
                              <BtnAccion
                                disabled={ctx.pendiente}
                                tone="danger"
                                onClick={() => {
                                  ctx.descartar(c.id);
                                  setConfirmando(null);
                                }}
                              >
                                Sí, descartar
                              </BtnAccion>
                              <BtnAccion autoFocus onClick={() => setConfirmando(null)}>Cancelar</BtnAccion>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={ctx.pendiente}
                              onClick={() => setConfirmando(c.id)}
                              aria-label="Descartar corrección"
                              className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-[color-mix(in_srgb,var(--status-corrections)_45%,transparent)] hover:text-status-corrections disabled:opacity-50"
                            >
                              <Trash2 className="size-3" /> Descartar
                            </button>
                          ))}
                      </div>
                    </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

/**
 * Fila compacta de una corrección (label + veredicto + estado). Un clic la expande.
 * Es el formato "encogido" del panel para que 30+ cambios no lo hagan gigante (Pedro).
 */
// Barra de color a la izquierda de cada cambio = su estado (Pedro 2026-10-27, opción 1). Si
// el cliente contestó al último en el hilo, manda el morado: le toca al lead.
const MORADO = "color-mix(in srgb, var(--primary) 88%, #000)";
// Cerrado "sin cambio" de común acuerdo con el cliente (0085): AZUL (Pedro: nada neutro).
const GRIS = "var(--status-published)";
function barraDe(c: Correccion): string {
  if (c.sinCambio) return GRIS;
  return c.estado !== "closed" && ultimoVisibleDe(c) === "cliente" ? MORADO : PILL[c.estado];
}
function pillDe(c: Correccion): string {
  return c.sinCambio ? GRIS : PILL[c.estado];
}

function ClienteRespondio() {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: MORADO }}>
      <MessageSquare className="size-2.5" aria-hidden /> El cliente respondió
    </span>
  );
}

function TarjetaCompacta({
  borrador,
  c,
  veredicto,
  onExpandir,
}: {
  /** Misma etiqueta que la tarjeta expandida (ver panel): en borrador, "Por enviar". */
  borrador: boolean;
  c: Correccion;
  veredicto: VeredictoCambio | undefined;
  onExpandir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onExpandir}
      className="flex w-full items-center gap-1.5 rounded-lg border border-l-4 border-border bg-card px-2.5 py-1.5 text-left transition-colors hover:bg-secondary/40"
      style={{ borderLeftColor: barraDe(c) }}
    >
      {c.targetLabel && (
        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-secondary-foreground">
          {c.targetLabel}
        </span>
      )}
      <VeredictoChip v={veredicto} />
      {!!c.respuestas?.length && (
        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-muted-foreground">
          <MessageSquare className="size-3" aria-hidden />
          <span aria-hidden>{c.respuestas.length}</span>
          <span className="sr-only">
            {c.respuestas.length} respuesta{c.respuestas.length === 1 ? "" : "s"}
          </span>
        </span>
      )}
      <span
        className="ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
        style={{ background: pillDe(c) }}
      >
        {c.sinCambio ? "Sin cambio" : borrador && c.estado === "open" && !c.cliente ? "Por enviar" : ETIQUETA[c.estado]}
      </span>
      <ChevronDown className="size-3.5 -rotate-90 text-muted-foreground" />
    </button>
  );
}

/** El letrero "Va para" del hilo: la MISMA regla que usa el server al guardar. */
function vaParaDe(c: Correccion, esLead: boolean, enCanchaDelLead: boolean, piezaEnPortal: boolean) {
  const destino = destinoRespuesta({
    cambioDelCliente: !!c.cliente,
    esLead,
    enCanchaDelLead,
    // Lo último VISIBLE (como el server): una nota interna no cambia a quién le toca.
    ultimaDeCliente: ultimoVisibleDe(c) === "cliente",
    piezaEnPortal,
  });
  if (destino === "cliente") return { vaPara: "el cliente", alCliente: true };
  return { vaPara: esLead ? "el equipo (el cliente no lo ve)" : "el lead (el cliente no lo ve)", alCliente: false };
}

