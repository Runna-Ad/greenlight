-- Greenlight · by Rünna — rol Admin Jr (0113)
--
-- Admin Jr ve TODO lo que ve un admin y no puede cambiar NADA (Pedro 2026-12-09).
-- Lo nombra un admin o el Master Builder desde Admin › Equipo.
--
-- Aquí sólo nace el valor del rol. El candado vive en la app, en la única puerta por la
-- que pasa toda escritura (supabaseAdmin(), src/lib/solo-lectura.ts): la app escribe con
-- la llave de servicio, que se salta RLS, así que una regla de la base no lo detendría.
-- Para la base, admin_jr no es admin: ninguna función ni regla lo deja escribir, y no
-- entra a los avisos de admins (notify_watch_all pide admin/lead).
--
-- Es global como admin/master: sin track (la app lo fuerza al guardarlo).

alter type produccion.app_role add value if not exists 'admin_jr';
