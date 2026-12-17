-- Greenlight · by Rünna — rol Project Manager (0129)
--
-- El área «Cuentas» (F1, equipo 2026-12-17): el PM lleva las fechas y habla con el cliente.
-- Aquí sólo nace el valor del rol, sola en su archivo: un valor nuevo de un enum no se puede
-- usar en la misma transacción que lo crea. Las reglas van en 0130.
--
-- Para la base, 'pm' no es «equipo» ni «lead» (is_team / is_lead no lo nombran): nace sin nada.
-- En la app tampoco es un lead de otra área: cada puerta que dice «lead» le daría aprobar,
-- asignar y mover.

alter type produccion.app_role add value if not exists 'pm';
