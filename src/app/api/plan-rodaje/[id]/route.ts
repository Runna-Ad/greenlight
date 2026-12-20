import sharp from "sharp";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { contextoProduccion } from "@/lib/produccion-contexto";
import { diferenciasPendientes, fotoTalento, leerPlan } from "@/lib/plan-rodaje-data";
import { hacerPdf, type DatosPdf } from "@/lib/plan-rodaje-pdf";
import { nombreCorto } from "@/lib/plan-rodaje";
import { canales } from "@/lib/iconos";
import { parseReferencias } from "@/lib/referencia";

/**
 * El PDF del plan de rodaje (0105), como descarga. Misma puerta que el plan; y como la revisión de
 * diálogos va ANTES de exportar (P7), con uno sin decidir contesta 409 aunque se abra por URL.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const error = (status: number, texto: string) => Response.json({ error: texto }, { status, headers: { "Cache-Control": "private, no-store" } });

const fechaLarga = (f: string | null): string | null => (f ? f.split("-").reverse().join("/") : null);

function hora12(h: string | null): string | null {
  if (!h) return null;
  const [hh, mm] = h.split(":").map(Number);
  return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
}

/** Un círculo de 32 pt impreso: 160 px sobran. */
async function fotoChica(path: string | null): Promise<Buffer | null> {
  try {
    const crudo = await fotoTalento(path);
    return crudo ? await sharp(crudo).resize(160, 160, { fit: "cover" }).jpeg({ quality: 85 }).toBuffer() : null;
  } catch {
    return null; // sin foto el talento sale con su inicial
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await contextoProduccion(id);
  if (!r.ok) return error(403, r.error);
  try {
    const plan = await leerPlan(id);
    if (!plan) return error(404, "El plan de rodaje todavía no empieza.");
    if ((await diferenciasPendientes(id, plan)).length) return error(409, "Hay diálogos sin decidir. Revísalos antes de exportar.");

    const db = supabaseAdmin();
    const [ideaRes, locRes, talRes] = await Promise.all([
      db
        .from("ideas")
        .select("naming_base, code, nota_guion, trend, plataformas, duracion, marca_id, paquete_id")
        .eq("id", id)
        .maybeSingle<{
          naming_base: string | null;
          code: string | null;
          nota_guion: string | null;
          trend: string | null;
          plataformas: string[] | null;
          duracion: string[] | null;
          marca_id: string | null;
          paquete_id: string | null;
        }>(),
      plan.locacion_id
        ? db
            .from("locaciones")
            .select("nombre, maps_url, direccion")
            .eq("id", plan.locacion_id)
            .maybeSingle<{ nombre: string; maps_url: string | null; direccion: string | null }>()
        : Promise.resolve({ data: null, error: null }),
      plan.talento_ids.length
        ? db.from("talentos").select("id, nombres, apellidos, foto_path").in("id", plan.talento_ids)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const falla = ideaRes.error ?? locRes.error ?? talRes.error;
    if (falla) throw new Error(falla.message);
    const idea = ideaRes.data;
    if (!idea) return error(404, "La tarea ya no existe.");

    const [marca, paquete] = await Promise.all([
      idea.marca_id ? db.from("marcas").select("name").eq("id", idea.marca_id).maybeSingle<{ name: string }>() : null,
      idea.paquete_id ? db.from("paquetes").select("nombre").eq("id", idea.paquete_id).maybeSingle<{ nombre: string }>() : null,
    ]);
    const porId = new Map(
      ((talRes.data ?? []) as { id: string; nombres: string; apellidos: string | null; foto_path: string | null }[]).map((t) => [t.id, t]),
    );
    const talentos = await Promise.all(
      plan.talento_ids
        .map((t) => porId.get(t))
        .filter((t) => t !== undefined)
        .map(async (t) => ({ ...nombreCorto(t.nombres, t.apellidos), foto: await fotoChica(t.foto_path) })),
    );

    const naming = idea.naming_base ?? idea.code ?? "Sin nombre";
    const datos: DatosPdf = {
      naming,
      marca: marca?.data?.name ?? null,
      paquete: paquete?.data?.nombre ?? null,
      notaGuion: idea.nota_guion,
      // Las mismas que enseña la pantalla del plan (BotonReferencia): sólo las ligas, con su nombre.
      referencias: parseReferencias(idea.trend).flatMap((x) => (x.tipo === "ref" ? [{ nombre: x.label, url: x.url }] : [])),
      plataformas: canales(idea.plataformas ?? []).map((c) => c.label),
      duracion: (idea.duracion ?? []).join(" / "),
      locacion: locRes.data,
      fecha: fechaLarga(r.c.filmacionFecha),
      hora: hora12(r.c.filmacionHora),
      // Sin inicio, el fin solo no dice nada.
      horaFin: r.c.filmacionHora ? hora12(plan.llamado_fin) : null,
      enProgreso: !r.c.aprobada,
      talentos,
      horizontal: plan.horizontal,
      vertical: plan.vertical,
      notas: plan.notas,
      props: plan.props,
      vestuario: plan.vestuario,
      bloques: plan.bloques,
    };
    const { pdf } = await hacerPdf(datos);
    const archivo = `${naming.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "_")}_plan-de-rodaje.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${archivo}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("[plan-rodaje] pdf:", e instanceof Error ? e.message : e);
    return error(500, "No se pudo hacer el PDF. Intenta de nuevo.");
  }
}
