import sharp from "sharp";
import { puertaTalentos, cargarCuentas, cargarTalentos } from "@/lib/talentos-data";
import { fotoTalento } from "@/lib/plan-rodaje-data";
import { hoyMexico } from "@/lib/talentos";
import { COLUMNAS_TALENTOS, FOTO_PX, filasTalentos, hacerXlsx, nombreArchivoTalentos, type FotoExcel } from "@/lib/talentos-excel";

/**
 * «Exportar» del Pool de Talentos: todo el Pool (sin filtros) en un .xlsx editable, con su foto.
 * Misma puerta que la página (`puertaTalentos`): quien no ve el Pool, no lo descarga.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const error = (status: number, texto: string) => Response.json({ error: texto }, { status, headers: { "Cache-Control": "private, no-store" } });

/** Una respuesta de Vercel no pasa de 4.5 MB: las fotos paran antes y los datos siempre van completos. */
const TOPE_FOTOS_BYTES = 3_500_000;
/** Las fotos paran a los 40 s para que el archivo llegue antes del límite de 60 s, aunque Storage vaya lento. */
const TOPE_FOTOS_MS = 40_000;
const A_LA_VEZ = 8;
const CALIDAD_JPEG = 78;

/** Al doble de lo que se ve en la hoja (pantallas nítidas), en JPEG: ~4 KB por foto. Las fotos ya se guardaron derechas. */
async function fotoChica(path: string): Promise<Uint8Array | null> {
  try {
    const crudo = await fotoTalento(path);
    if (!crudo) return null;
    const lado = FOTO_PX * 2;
    return new Uint8Array(await sharp(crudo).resize(lado, lado, { fit: "cover" }).jpeg({ quality: CALIDAD_JPEG }).toBuffer());
  } catch (e) {
    console.warn("[talentos] exportar, foto", path, e instanceof Error ? e.message : e);
    return null; // sin foto el talento sale igual, con su celda vacía
  }
}

export async function GET() {
  const puerta = await puertaTalentos();
  if (!puerta.ok) return error(403, puerta.error);
  try {
    const [talentos, cuentas] = await Promise.all([cargarTalentos(undefined, { firmar: false }), cargarCuentas()]);
    const hoy = hoyMexico();

    // Ocho trabajadores toman la siguiente foto pendiente (uno lento no frena a los demás) hasta que se
    // acaban, se pasa el tiempo o ya no cabe más. Lo que quede fuera se cuenta y se le dice al usuario.
    const inicio = Date.now();
    const jpegs: (Uint8Array | null)[] = new Array(talentos.length).fill(null);
    let siguiente = 0;
    let bytes = 0;
    let omitidas = 0;
    const trabajador = async () => {
      while (siguiente < talentos.length) {
        const i = siguiente++;
        const path = talentos[i].foto_path;
        if (!path) continue;
        if (Date.now() - inicio > TOPE_FOTOS_MS || bytes > TOPE_FOTOS_BYTES) {
          omitidas++;
          continue;
        }
        const jpeg = await fotoChica(path);
        if (!jpeg) continue;
        if (bytes + jpeg.length > TOPE_FOTOS_BYTES) {
          omitidas++;
          continue;
        }
        bytes += jpeg.length;
        jpegs[i] = jpeg;
      }
    };
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));

    const fotos: FotoExcel[] = [];
    jpegs.forEach((jpeg, fila) => {
      if (!jpeg) return;
      const t = talentos[fila];
      fotos.push({ fila, jpeg, nombre: [t.nombres, t.apellidos].filter(Boolean).join(" ") });
    });
    if (omitidas) console.warn(`[talentos] exportar: ${omitidas} fotos no cupieron en el archivo`);

    const xlsx = hacerXlsx("Pool de Talentos", COLUMNAS_TALENTOS, filasTalentos(talentos, cuentas, hoy), fotos);
    return new Response(new Uint8Array(xlsx), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nombreArchivoTalentos(hoy)}"`,
        "Cache-Control": "private, no-store",
        "X-Fotos-Omitidas": String(omitidas),
      },
    });
  } catch (e) {
    console.error("[talentos] exportar:", e instanceof Error ? e.message : e);
    return error(500, "No se pudo hacer el Excel. Intenta de nuevo.");
  }
}
