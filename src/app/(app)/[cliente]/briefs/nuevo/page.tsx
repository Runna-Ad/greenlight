import { Lock, Settings2 } from "lucide-react";

import { getViewAs } from "@/lib/view-as";
import { getSoy } from "@/lib/soy";
import { ROLE_LABEL, canCreateBrief } from "@/lib/roles";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { BriefBuilder } from "@/components/intake/brief-builder";
import { type PoolMember } from "@/components/intake/task-card";
import { leerFormularioCliente } from "@/lib/formulario-cliente-db";
import { divisionesConBrief } from "@/lib/formulario-cliente";

// Puerta propia: el especialista ahora VE /briefs (los bundles), pero capturar
// un brief sigue siendo del lead. Sin esta puerta heredaría el permiso.
export default async function NuevoBriefPage({
  params,
}: {
  params: Promise<{ cliente: string }>;
}) {
  const { cliente } = await params;
  const [role, soy] = await Promise.all([getViewAs(), getSoy()]);

  if (!canCreateBrief(role, soy?.rama)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <Lock className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">
          Un {ROLE_LABEL[role]} no captura briefs — eso es del lead.
        </p>
      </div>
    );
  }

  if (!hasSupabase()) {
    return <Aviso titulo="La base de datos no está configurada." />;
  }
  const db = supabaseAdmin();
  const { data: client } = await db
    .from("clients").select("id, name").eq("slug", cliente).maybeSingle<{ id: string; name: string }>();
  if (!client) return <Aviso titulo={`Cliente «${cliente}» no encontrado.`} />;

  // Divisiones, listas, marcas, tabla de tamaños, prefijo y ejemplos de ESTE cliente.
  // La misma lectura que usa crearBrief para validar.
  let form;
  try {
    form = await leerFormularioCliente(db, client.id);
  } catch {
    return <Aviso titulo="No se pudieron leer los ajustes del cliente." detalle="Recarga la página; si sigue igual, avísale a un admin." />;
  }

  // Hasta la fase 5 quién ve y quién recibe una tarea sale de Real/Normal: un cliente con
  // divisiones propias (o sin marca) no captura briefs. Se dice qué falta, sin formulario.
  // La misma lista está en Admin › Clientes › Ajustes (`pendientes`).
  const faltaMarca = !form.marcas.length;
  if (faltaMarca || !divisionesConBrief(form).length) {
    return (
      <Aviso
        titulo={`Todavía no se pueden capturar briefs de ${client.name}.`}
        detalle={
          faltaMarca
            ? "Falta al menos una marca activa. Se agrega en Admin › Clientes › Ajustes."
            : "Sus divisiones todavía no pueden recibir briefs: por ahora las tareas usan el equipo Real o Normal. Desactiva sus divisiones en Admin › Clientes › Ajustes y sus briefs usarán el equipo Normal."
        }
      />
    );
  }

  // Pool VIVO del roster. Quién es asignable a CADA track lo decide `puedeSerAsignado`
  // (lib/roles) en el picker — la misma regla que el tablero y el gate del servidor:
  // grant multi-track, y admin/master pueden ser lead (Pedro 2026-09-01). `tracks` es
  // obligatorio en el select (sin él el grant no cuenta). (reap 2026-09-02, sweep C1)
  const { data: poolRows } = await db
    .from("track_members")
    .select("name, color, track, tracks, role, rama")
    .eq("active", true)
    .order("name");
  const pool = (poolRows ?? []) as PoolMember[];

  return <BriefBuilder cliente={cliente} pool={pool} form={form} />;
}

function Aviso({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div role="status" className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
      <Settings2 aria-hidden className="mx-auto size-5 text-muted-foreground" />
      <h1 className="mt-3 text-sm font-medium text-foreground">{titulo}</h1>
      {detalle && <p className="mt-1.5 text-sm text-muted-foreground">{detalle}</p>}
    </div>
  );
}
