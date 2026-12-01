import { Lock } from "lucide-react";
import { hasSupabase } from "@/lib/supabase-admin";
import { hoyMexico } from "@/lib/talentos";
import { cargarCuentas, cargarTalentos, puertaTalentos } from "@/lib/talentos-data";
import { PoolTalentos } from "@/components/talentos/pool-talentos";

export const metadata = { title: "Pool de Talentos · Greenlight" };

// Pool de Talentos (0103): la base de actores de Producción, para todos los clientes.
export default async function TalentosPage() {
  if (!hasSupabase()) {
    return <Aviso texto="La base de datos no está configurada." />;
  }
  const puerta = await puertaTalentos();
  if (!puerta.ok) return <Aviso texto={puerta.error} />;

  const [talentos, cuentas] = await Promise.all([cargarTalentos(), cargarCuentas()]);
  return <PoolTalentos talentos={talentos} cuentas={cuentas} hoy={hoyMexico()} />;
}

function Aviso({ texto }: { texto: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
      <Lock className="mx-auto size-5 text-muted-foreground" aria-hidden />
      <p className="mt-3 text-sm text-foreground">{texto}</p>
    </div>
  );
}
