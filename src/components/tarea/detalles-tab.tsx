"use client";

import { contentType, canales } from "@/lib/iconos";
import { varianteGuion, type Plantilla } from "@/lib/plantilla";
import { Pill } from "@/components/ui/pill";
import { CampoIntake } from "./campo-intake";
import { CampoDuraciones } from "./campo-duraciones";
import { BotonReferencia } from "./boton-referencia";
import { useWorkspaceView } from "./workspace-provider";
import { DetallesExtraLectura, EditorDetalles, type EditorDetallesProps } from "./editor-detalles";

/**
 * La pestaña "Detalles asset" (mockup): los datos de la pieza que el CLIENTE sí
 * ve. Dos columnas — izquierda los atributos (tipo, canales, tamaño, duración),
 * derecha el resumen del brief + la lista de referencias.
 *
 * En "Vista cliente" (o rol cliente) todo es de sólo lectura.
 */
export function DetallesTab({
  ideaId,
  tipoAsset,
  formato,
  variante: varianteCliente,
  plataformas,
  tamanos,
  duracion,
  concepto,
  trend,
  plantilla,
  soloLectura,
  editor,
}: {
  ideaId: string;
  /** Sólo Admin y Master (no Admin Jr): valores + opciones para editar los detalles. */
  editor?: EditorDetallesProps;
  tipoAsset: string | null;
  formato?: string | null;
  /** Segunda pastilla de «Tipo de contenido»; undefined = la regla de DiDi (Real Person / Animado). */
  variante?: string | null;
  plataformas: string[];
  tamanos: string[];
  duracion: string[];
  concepto: string | null;
  trend: string | null;
  /** Sólo llega para el EQUIPO (undefined para el cliente → sin badge). */
  plantilla: Plantilla;
  soloLectura: boolean;
}) {
  const { verCliente } = useWorkspaceView();
  const lectura = soloLectura || verCliente;
  const ct = contentType(tipoAsset);
  const IconCT = ct.icon;
  const chans = canales(plataformas);
  // Tipo de contenido como en el mockup: media + variante en dos pastillas. Copies no
  // es ni imagen ni video — se etiqueta como "Copies" y no lleva variante ni duración.
  const media = plantilla === "copies" ? "Copies" : plantilla === "estatico" ? "Imagen" : "Video";
  // DiDi (varianteCliente undefined): Real Person / Animado. Otro cliente: su Formato (Stock,
  // Ilustración) en video e imagen, porque «Animado» es la palabra de DiDi para Normal.
  const variante =
    plantilla === "copies"
      ? null
      : varianteCliente !== undefined
        ? varianteCliente
        : plantilla === "guion" ? (varianteGuion(tipoAsset) === "real" ? "Real Person" : "Animado") : null;
  // Junto a "Real Person": quién lo produce, In-house o UGC (pedido del equipo, 2026-11-05).
  // Se ve en Modo Lectura y Modo Edición; el portal del cliente no pasa `formato`.
  const produccion = variante === "Real Person" ? etiquetaProduccion(formato) : null;

  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      {/* Columna izquierda: atributos */}
      <div className="space-y-4">
        {/* Admin y Master en Modo Edición: los detalles como pastillas editables. */}
        {editor && !lectura ? (
          // La llave la rehace cuando la página trae valores nuevos (otra persona editó).
          <EditorDetalles key={JSON.stringify(editor.valores)} ideaId={ideaId} valores={editor.valores} opciones={editor.opciones} />
        ) : (
        <>
        <Grupo titulo="Tipo de contenido">
          <div className="flex flex-wrap gap-1.5">
            <PastillaGris>
              <IconCT className="size-3.5" /> {media}
            </PastillaGris>
            {variante && <PastillaGris>{variante}</PastillaGris>}
            {produccion && <PastillaGris>{produccion}</PastillaGris>}
          </div>
        </Grupo>

        <Grupo titulo="Canales">
          {chans.length === 0 ? (
            <span className="text-xs text-muted-foreground/70">—</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {chans.map((c) => (
                <Pill key={c.code} color={c.color} fill="solid" title={c.label}>
                  {c.label}
                </Pill>
              ))}
            </div>
          )}
        </Grupo>

        <Grupo titulo="Tamaño">
          {tamanos.length === 0 ? (
            <span className="text-xs text-muted-foreground/70">—</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {tamanos.map((t) => (
                <PastillaGris key={t}>{t}</PastillaGris>
              ))}
            </div>
          )}
        </Grupo>

        {/* «Ver como cliente» no enseña lo que el cliente nunca ve. */}
        {editor && !verCliente && <DetallesExtraLectura valores={editor.valores} opciones={editor.opciones} />}
        </>
        )}

        {/* Duraciones — pastillas editables; cada una despliega su propio juego
            de nombres de archivo (tamaño × plataforma × duración). Sólo el guión/video
            tiene duraciones (estático y copies no). */}
        {plantilla === "guion" && (
          <Grupo titulo="Duraciones">
            <CampoDuraciones ideaId={ideaId} valorInicial={duracion} soloLectura={lectura} />
          </Grupo>
        )}
      </div>

      {/* Columna derecha: resumen del brief + referencias */}
      <div className="flex flex-col">
        <Grupo titulo="Resumen de brief (Concepto)">
          <CampoIntake
            ideaId={ideaId}
            campo="concepto"
            label=""
            valorInicial={concepto}
            placeholder="El concepto del brief (viene del sheet — edítalo si hace falta)…"
            rows={6}
            caja
            soloLectura={lectura}
          />
        </Grupo>

        <div className="mt-3">
          <BotonReferencia ideaId={ideaId} valorInicial={trend} soloLectura={lectura} />
        </div>
      </div>
    </div>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="leading-tight">
      <span className="block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </span>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function PastillaGris({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[12px] font-medium text-secondary-foreground">
      {children}
    </span>
  );
}

/** IN-HOUSE → "In-house", UGC → "UGC"; cualquier otro código no aplica a Real Person. */
function etiquetaProduccion(formato: string | null | undefined): string | null {
  const f = (formato ?? "").trim().toUpperCase().replace(/[\s_-]/g, "");
  if (f === "INHOUSE") return "In-house";
  if (f === "UGC") return "UGC";
  return null;
}
