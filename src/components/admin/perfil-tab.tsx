"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonaAvatar, useFotosEquipo } from "@/components/ui/persona-avatar";
import { Switch } from "@/components/ui/switch";
import { achicarFoto } from "@/lib/achicar-foto";
import { MAX_FOTO_EQUIPO_BYTES } from "@/lib/persona-avatar";
import { cn } from "@/lib/utils";
import { guardarMiFoto, quitarMiFoto } from "@/app/(app)/mi-perfil/actions";
import {
  guardarMiPerfil,
  guardarPrefEvento,
  guardarNotifScope,
  guardarWatchAll,
} from "@/app/(app)/admin/actions";
import {
  NOTIF_EVENTOS,
  NOTIF_EVENTOS_CUENTAS,
  eventosParaRol,
  SCOPES,
  type NotifScope,
  type MisPrefs,
} from "@/lib/notif-eventos";
import type { ViewRole } from "@/lib/roles";
import { tipoEmailea } from "@/lib/notif-routing";

type Soy = {
  id: string;
  name: string;
  color: string;
  track: string | null;
  notify_email: boolean;
  notify_slack: boolean;
} | null;

// "Tu perfil" = la persona ligada a tu sesión (vacío si no has iniciado sesión).
// Editable: nombre + notificaciones (email y/o Slack). Los avisos in-app siempre
// llegan; esto sólo cambia correo y Slack.
export function PerfilTab({
  soy,
  notif,
  role,
}: {
  soy: Soy;
  /** Preferencias de notificación de la persona (0050). Sólo se pasan en Mi perfil. */
  notif?: MisPrefs | null;
  role?: ViewRole;
}) {
  const [nombre, setNombre] = useState(soy?.name ?? "");
  const [email, setEmail] = useState(soy?.notify_email ?? true);
  const [slack, setSlack] = useState(soy?.notify_slack ?? true);
  const [prefs, setPrefs] = useState<Record<string, boolean>>(notif?.prefs ?? {});
  const [scope, setScope] = useState<NotifScope>(notif?.scope ?? "my_track");
  const [watchAll, setWatchAll] = useState(notif?.watchAll ?? false);
  const [pending, start] = useTransition();
  // Foto (0115): undefined = la del layout (contexto); string/null = la que acabas de poner o quitar.
  const fotos = useFotosEquipo();
  const [foto, setFoto] = useState<string | null | undefined>(undefined);
  const [subiendo, startFoto] = useTransition();
  const inputFoto = useRef<HTMLInputElement>(null);

  if (!soy) {
    return (
      <EmptyState
        icon={UserRound}
        titulo="Inicia sesión"
        descripcion="Entra con tu cuenta de Rünna para ver y editar tu perfil."
      />
    );
  }

  const guardar = (patch: {
    name?: string;
    notify_email?: boolean;
    notify_slack?: boolean;
  }) =>
    start(async () => {
      const res = await guardarMiPerfil(patch);
      if (!res.ok) {
        toast.error(res.error);
        if (patch.name !== undefined) setNombre(soy.name);
        if (patch.notify_email !== undefined) setEmail(soy.notify_email);
        if (patch.notify_slack !== undefined) setSlack(soy.notify_slack);
      } else {
        toast.success("Perfil actualizado");
      }
    });

  const tieneFoto = foto !== undefined ? !!foto : !!fotos[soy.id];

  const subirFoto = (f: File) =>
    startFoto(async () => {
      let archivo: Blob = f;
      try {
        archivo = await achicarFoto(f, 800);
      } catch {
        // Si el navegador no puede leerla, va tal cual y el servidor decide… si cabe.
      }
      if (archivo.size > MAX_FOTO_EQUIPO_BYTES) {
        toast.error("La foto pesa demasiado (máximo 4 MB). Prueba con una más chica o en JPG.");
        return;
      }
      const form = new FormData();
      form.set("foto", archivo, "foto.jpg");
      // Una caída de red o un deploy a media subida rechaza la acción: también avisa.
      const res = await guardarMiFoto(form).catch(() => ({ ok: false as const, error: "No se pudo subir la foto. Revisa tu conexión e intenta de nuevo." }));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setFoto(res.url);
      toast.success("Foto actualizada");
    });

  const borrarFoto = () =>
    startFoto(async () => {
      const res = await quitarMiFoto().catch(() => ({ ok: false as const, error: "No se pudo quitar la foto. Revisa tu conexión e intenta de nuevo." }));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setFoto(null);
      toast.success("Foto quitada: se ven tus iniciales");
    });

  const guardarNombre = () => {
    const limpio = nombre.trim();
    if (!limpio || limpio === soy.name) {
      setNombre(soy.name);
      return;
    }
    guardar({ name: limpio });
  };

  // ── Preferencias de notificación (0050) ──
  const esGlobal = role === "admin" || role === "master" || role === "lead";
  const eventos = role ? eventosParaRol(role) : [];
  // Opciones de alcance por rol: el lead elige su equipo o todo; el admin (sin track)
  // elige todo o sólo lo suyo; el especialista no elige (siempre sólo lo suyo).
  const scopeOpts =
    role === "lead"
      ? SCOPES.filter((s) => s.key === "my_track" || s.key === "all")
      : role === "admin" || role === "master"
        ? SCOPES.filter((s) => s.key === "all" || s.key === "only_mine")
        : [];

  const togglePref = (ev: string, v: boolean) =>
    start(async () => {
      setPrefs((p) => ({ ...p, [ev]: v }));
      const res = await guardarPrefEvento(ev, v);
      if (!res.ok) {
        toast.error(res.error);
        setPrefs((p) => ({ ...p, [ev]: !v }));
      }
    });
  const cambiarScope = (s: NotifScope) =>
    start(async () => {
      const prev = scope;
      setScope(s);
      const res = await guardarNotifScope(s);
      if (!res.ok) {
        toast.error(res.error);
        setScope(prev);
      }
    });
  const toggleWatch = (v: boolean) =>
    start(async () => {
      setWatchAll(v);
      const res = await guardarWatchAll(v);
      if (!res.ok) {
        toast.error(res.error);
        setWatchAll(!v);
      }
    });

  return (
    <div className="gl-card max-w-lg rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <PersonaAvatar id={soy.id} name={nombre || soy.name} color={soy.color} size="xl" fotoUrl={foto} />
        <div>
          <p className="text-lg font-semibold text-foreground">{soy.name}</p>
          <p className="text-xs text-muted-foreground">
            {soy.track ? `Equipo ${soy.track === "real" ? "Real" : "Normal"}` : role === "pm" ? "Cuentas · Project Manager" : "Vista global"}
          </p>
        </div>
      </div>

      {/* Tu foto (0115): sale en tu círculo en toda la app. Sin foto, tus iniciales. */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          ref={inputFoto}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = ""; // elegir la misma foto otra vez vuelve a disparar
            if (f) subirFoto(f);
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={subiendo} onClick={() => inputFoto.current?.click()}>
          {subiendo ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
          {tieneFoto ? "Cambiar foto" : "Subir foto"}
        </Button>
        {tieneFoto && (
          <Button type="button" variant="ghost" size="sm" disabled={subiendo} onClick={borrarFoto}>
            Quitar foto
          </Button>
        )}
        <span className="text-[11px] text-muted-foreground">JPG, PNG o WEBP. Se recorta en círculo.</span>
      </div>

      <label className="mt-5 block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Nombre
        </span>
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={guardarNombre}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          disabled={pending}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
      </label>

      <div className="mt-5 border-t border-border pt-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Notificaciones
        </p>
        <label className="flex items-center justify-between py-1.5">
          <span className="text-sm text-foreground">Correo</span>
          <Switch
            checked={email}
            disabled={pending}
            onCheckedChange={(v) => {
              setEmail(v);
              guardar({ notify_email: v });
            }}
          />
        </label>
        <label className="flex items-center justify-between py-1.5">
          <span className="text-sm text-foreground">Slack</span>
          {/* El bot «Greenlight» te manda un mensaje directo en el Slack de Runna (0096). */}
          <Switch
            checked={slack}
            disabled={pending}
            onCheckedChange={(v) => {
              setSlack(v);
              guardar({ notify_slack: v });
            }}
          />
        </label>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Los avisos dentro de la app siempre te llegan; esto sólo cambia el correo y Slack.
        </p>
      </div>

      {/* Preferencias por evento (0050): la campana muestra TODO tu alcance; aquí
          eliges qué además te llega por CORREO. Sólo en Mi perfil (notif presente). */}
      {notif && role && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Qué me llega por correo y Slack
          </p>
          <p className="mb-3 text-[11px] text-muted-foreground">
            La campana te muestra toda tu actividad dentro de tu alcance; aquí eliges qué además
            te llega por correo y por Slack.
          </p>

          {scopeOpts.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-[11px] font-medium text-foreground">Alcance</p>
              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[12px] font-medium shadow-sm">
                {scopeOpts.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    disabled={pending}
                    onClick={() => cambiarScope(s.key)}
                    aria-pressed={scope === s.key}
                    title={s.hint}
                    className={cn(
                      "rounded-md px-3 py-1.5 transition-colors disabled:opacity-60",
                      scope === s.key
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {esGlobal && (
            <label className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-sm text-foreground">
                Avísame de cada movimiento
                <span className="block text-[11px] font-normal text-muted-foreground">
                  Recibe todos los eventos dentro de tu alcance
                </span>
              </span>
              <Switch checked={watchAll} disabled={pending} onCheckedChange={toggleWatch} />
            </label>
          )}

          <div className="mt-1 divide-y divide-border/60">
            {eventos.map((key) => {
              const meta = [...NOTIF_EVENTOS, ...NOTIF_EVENTOS_CUENTAS].find((e) => e.key === key);
              if (!meta) return null;
              return (
                <label key={key} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-sm text-foreground">
                    {meta.label}
                    <span className="block text-[11px] font-normal text-muted-foreground">
                      {meta.hint}
                    </span>
                  </span>
                  <Switch
                    // Sin fila guardada = el default del catálogo (el que el dispatcher usa de
                    // verdad); antes se pintaba apagado mientras los correos sí salían.
                    checked={prefs[key] ?? tipoEmailea(key)}
                    disabled={pending}
                    onCheckedChange={(v) => togglePref(key, v)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
