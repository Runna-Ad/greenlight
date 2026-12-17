import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { MS_POR_PALABRA, ritmoDeMuestras, type MuestraLectura } from "@/lib/plantilla";

/**
 * El ritmo de lectura que HÜE aprendió de un cliente (0125, C1), en ms por palabra. Lo leen
 * la tarea (contador y relojitos por plano) y el writer de HÜE. Si la lectura falla (o el
 * cliente no tiene ejemplos), regresa el ritmo de siempre: el contador nunca se queda sin número.
 */
export async function ritmoDeCliente(clientId: string | null | undefined): Promise<number> {
  if (!clientId) return MS_POR_PALABRA;
  try {
    // 200 filas alcanzan de sobra para 20 tareas distintas (cada tarea cuenta una vez).
    const { data, error } = await supabaseAdmin()
      .from("lectura_ajustes")
      .select("idea_id, palabras_plano, segundos_equipo, legal_s")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return ritmoDeMuestras((data ?? []) as MuestraLectura[]);
  } catch (e) {
    console.error("[lectura-ritmo] no se pudo leer lectura_ajustes:", e instanceof Error ? e.message : e);
    return MS_POR_PALABRA;
  }
}
