# Greenlight · by Rünna — Build Todo

## 📝 2026-12-20 — Pedidos del equipo: F4 fechas · F5 avisos del cliente · C4 PDF · C5 negritas y resaltado
Next Step: C4 EN VIVO (main 0e53adc, dpl_7zKzfpe4Gfp27iQY82emWV2gKW6X; ROLLBACK dpl_2tJJ9uqyzzhLSeift8vfUTQ8iZPe). F4 EN VIVO 2026-12-20 (main 48b145d, dpl_AJDF8TfjsGHpWY6p7fZx6yxfCZBX, 0131 aplicada; ROLLBACK dpl_7zKzfpe4Gfp27iQY82emWV2gKW6X, 0131 puede quedarse). F5 EN VIVO 2026-12-21 (main 81ab544, dpl_DN6PogJqSdYvVWuAJQ2mHjzcyDeN, 0132 aplicada; ROLLBACK dpl_AJDF8TfjsGHpWY6p7fZx6yxfCZBX). Siguiente: C5 (negritas y resaltado, el cliente no ve el resaltado). Pedro decidió 2026-12-20: F4 opción 1 (Normal conserva «Handover a diseño»; UGC e in-house sólo en Real) y C5 opción 1 (el cliente NO ve el resaltado, sólo negritas). F4 en curso en `feat/fechas-revision`. Un grupo a la vez, cada uno con su rama, preview y «ship it».
- [x] Tarjeta CMCOMPARISSON (A10, DiDi Card, 52df7c6f) movida en la base en vivo por orden de Pedro: Ideas Greenlit → Diseño «Greenlit for adaptations» (produccion_etapa=handover, diseno_etapa=adaptaciones). Sin plan de rodaje. NO se avisó por Slack a Diseño. Para regresarla: las dos etapas (y sus _at/_por) a null.
- [x] C4 (rama `feat/pdf-referencia`, SIN migración): las «Referencias» de la tarea (ideas.trend, las mismas ligas con nombre de la pantalla) salen en el PDF debajo de la tarjeta, cada una como link. No incluye las referencias por plano: la pantalla del plan tampoco las enseña.
- [x] F4 (CON migración 0131, rama `feat/fechas-revision`): `handover` se queda como UGC (renombrar el letrero), columnas nuevas `handover_inhouse`, `revision` y `revision_hora` (opcional, hora de México). La cuenta regresiva de cada tarea Real usa la suya según formato_code (UGC / IN-HOUSE). Portal: «Revisar antes del …» en la lista y en la tarea por revisar. Normal (STOCK/ILLUS) sigue con un solo «Handover a diseño».
  - Ensayo de 0131 en vivo (DO … RAISE, se deshace): 20 filas, 9 de Real copian su handover a in-house, día+hora se guardan, una llamada como la del código viejo no toca lo nuevo, quitar el día quita la hora, hora sin día rechazada, sólo service_role ejecuta. Después: 0 columnas nuevas, rpc con el mismo md5 (2d5010db…).
  - No hago: etiqueta de «Revisión de cliente» en las tarjetas de los tableros del equipo (sale en la lista de fechas del paquete y de la tarea); aviso por correo o Slack de la fecha límite.
- [x] F5 (CON migración): por cliente y por canal (correo, Slack): apagado / por tarea / por paquete completo. «Paquete listo» = la última tarea viva del paquete ya se le envió; si regresa con cambios, avisa otra vez cuando todas volvieron. Nace en «por tarea», como hoy (5 clientes de DiDi activos). Dónde: menú de su avatar en el portal. La campana no cambia.
  - Construido en `feat/avisos-cliente` (631db31), migración 0132 SIN aplicar. Menú del cliente › «Mis avisos»: correo y Slack, cada uno «Cada pieza» / «Paquete completo» / «Apagado». Sin columnas nuevas: Apagado = profiles.notify_email/notify_slack (el mismo interruptor de Admin › Notificaciones); pieza/paquete = filas `ready_for_review` / `paquete_para_revisar` de notification_prefs (correo lee `email`, Slack del cliente lee `slack`; el equipo sigue con `email` para los dos). Apagar un canal no toca sus filas: si Admin lo vuelve a encender, regresa a lo que tenía.
  - 0132: trigger `ideas_cliente_paquete_au` → «Paquete completo para tu revisión: <paquete>» cuando sale la última pieza viva del paquete (o la única que faltaba se va a la Papelera); otra vez cuando todas regresan tras cambios; pieza sin paquete = paquete de una; sólo a quien eligió paquete en un canal encendido; nunca un paquete de otra empresa. Copia slack = email en las filas de clientes (15 en vivo) y la semilla de un cliente nuevo pone `slack` también. La campana sigue avisando cada pieza (y a quien eligió paquete le llega también el del paquete).
  - Pruebas: npm test exit 0 (lib 1878, plan-pdf 49, prisma 990, formatos 797, db 1533, import 98, sync 45), tsc 0, eslint 0 en lo tocado, next build 0.
  - Revisiones (Sonnet código, Opus seguridad). Arreglado: la única pendiente a la Papelera no avisaba; Apagado dejaba sin efecto el interruptor de Admin; «sus piezas» → «las piezas»; brief sin fecha dejaba el texto vacío; paquete de otra empresa; pop up con scroll y más ancho; `guardarPrefEvento` ya no escribe avisos del cliente (sólo «Mis avisos»); comentarios de slack-routing. Seguridad: cada quien sólo lee y cambia lo suyo; sólo cuentas de cliente.
  - Ensayo de 0132 en vivo (DO … RAISE, se deshace): un cliente de DiDi en «Paquete completo» por correo, dos piezas de «Image to video Zora - January» regresan y se envían: con una pendiente 0 avisos; con las dos, 1 aviso «Paquete completo para tu revisión: Image to video Zora - January» / «Brief 11/12. Las 2 piezas ya están en tu portal.», 0 a otros, 0 fallas, anon/authenticated sin permiso, 0 filas sin copiar. Después: 15 filas por copiar (igual que antes), semilla con el mismo md5, 0 triggers, 0 filas de paquete, 0 publicadas.
  - Cuidado al probar: mientras el código viejo esté en vivo, nadie con cliente real debe elegir «Paquete completo» (el reloj viejo mandaría el aviso con liga de equipo).
  - Preview Ready: greenlight-git-feat-avisos-cliente-pedros-projects-c43384db.vercel.app.
  - VISTO EN LA PREVIEW 2026-12-21 con la cuenta de cliente de prueba de Quiksilver que Pedro creó en Admin › Clientes (perfil 5925e49d…, creado 16:20 UTC). Menú de cuenta › «Mis avisos» abre; al empezar: correo «Cada pieza», Slack «Apagado» (la semilla en vivo le puso slack=false: justo lo que arregla 0132). Guardar correo «Paquete completo» + Slack «Cada pieza» → base: notify_email/slack true, ready_for_review email=false slack=true, paquete_para_revisar email=true slack=false. Al reabrir enseña lo guardado. Correo «Apagado» → notify_email=false y las filas igual (si Admin lo enciende vuelve a paquete). A 375 px las opciones van una debajo de otra y Guardar se alcanza. Consola sin errores. Nota de Slack «Tu empresa todavía no conecta su Slack» (Quiksilver no tiene conexión).
  - 0132 APLICADA en vivo 2026-12-21 («Apply 0132» de Pedro; `migrate.mjs --only 20261221120001`). Antes: ninguna otra rama con 0132, sin claims, bitácora en 0131. Después: trigger ideas_cliente_paquete_au y función (anon/authenticated sin permiso), semilla nueva con slack en la fila del cliente, 0 filas de clientes sin copiar, 1 fila paquete_para_revisar (la cuenta de prueba), 0 avisos de paquete, 0 fallas, bitácora en 20261221120001. El código en vivo sigue igual hasta el «ship it».
  - EN VIVO 2026-12-21 con «Ship it» de Pedro: main 48b145d → 81ab544 (fast-forward), dpl_DN6PogJqSdYvVWuAJQ2mHjzcyDeN Ready con alias greenlight.runna.agency. En vivo: portal de DiDi carga, consola sin errores; 0 fallas de avisos, 0 entregas pendientes, 0 avisos de paquete. ROLLBACK: dpl_AJDF8TfjsGHpWY6p7fZx6yxfCZBX (antes, revertir 0132 como dice su encabezado si alguien ya eligió «Paquete completo»).
  - Cuenta de prueba de Quiksilver («test cliente», 5925e49d…) DESACTIVADA (active=false, igual que el interruptor de Admin › Clientes). El correo de paquete completo real no se vio llegar: lo verá el primer cliente que lo elija.
- [x] C5 (sin migración prevista): `TextoMarcado` del plan con las dos marcas (`**` y `==`) en los campos de texto largos. Cuidar: el ancla de los cambios (offsets del texto limpio), que HÜE, ortografía, reglas de marca, conteo de segundos, diálogo del plan y sheet reciban el texto sin signos, y los PDF. Fuera: nombres, ligas, fechas. Decidido: el cliente no ve el resaltado.
  - Pedro 2026-12-21: «Opción 1, botones». Botones Negrita y Resaltar en cada caja larga (⌘B / Ctrl+B = negrita); los signos `**` y `==` se ven al escribir y se pintan al leer. «Parrilla» no existe en el código: se tomó como el documento de la tarea (guion, estáticos, copies).
  - Rama `feat/negritas-resaltado` (worktree ../greenlight-pdf-referencia), commit c6eea33 + arreglos de la revisión. Sin migración (0 textos guardados con `==` en planos, estáticos, copies, ideas y comentarios).
  - Cajas con botones: campos del guion y estáticos (no el título del plano), copies, Notas Leads, intake con marcas (Rünna tools «comentarios creativo»), plan de rodaje (encabezado, diálogo, Props y Vestuario). El PDF del plan pinta negrita y resaltado.
  - El cliente: el portal recibe el texto sin `==` (servidor, también respuestas) y además va dentro de <SinResaltado>. Si alguien teclea marcas cruzadas, al cliente va el texto sin marcas.
  - Acción y Comentario del plan (Pedro 2026-12-21 «Sí, agrégalos»; su pedido decía «todos los campos» y nombraba los comentarios del plan): rama `feat/marcas-plan`, commit 9320b3f. TextoMarcado lleva las dos marcas y guarda con `marcarTexto` (misma regla que el resto: el resaltado se estira a palabras completas, así el PDF siempre lo pinta). Botones Negrita y Resaltar en las dos cajas; ⌘B en las dos. El resaltado del guion sigue sin copiarse al plan (nota de Creativo). Sin migración: 0 comentarios del plan con `==` guardados.
  - Pruebas: lib 1920, plan-pdf 52, prisma 990, formatos 797, db 1533, import 98, sync 45 (0 fallas); tsc 0; eslint 0 en lo cambiado; build 0.
  - Preview (APCOMPUTERDISPLAY, guardado BLOQUEADO en el navegador: 3 intentos detenidos): «TALEN» + Resaltar → <mark>TALENTO</mark>; ⌘B encima → negrita + resaltado; comentario nuevo «Ojo con la luz…»: Negrita en «la lu» y Resaltar → «la luz» resaltado. Base igual antes y después (version 1, md5 1192260337f8…, updated_at 2026-12-17). Al recargar, el plan sin cambios y consola limpia.
  - EN VIVO 2026-12-21 con «Ship it» de Pedro: main 44ff62f → a4c089f (fast-forward), dpl_3chx1PkjiKA38jj9Hy9Ga55Si8j4 Ready con alias greenlight.runna.agency. En vivo (sólo lectura): APCOMPUTERDISPLAY › Plan de Rodaje muestra Negrita y Resaltar en la acción, las 4 negritas guardadas se pintan, consola limpia. ROLLBACK: dpl_2N4aBYZTn5bhfEob1finV7FuABVz (sin migración).
### Review C5 (2026-12-21)
- Dos revisiones independientes. Grave: marcas cruzadas filtraban `==` al cliente y movían sus offsets → candado en los botones (`alternarSigno` devuelve `{error:"cruza"}` si cambia el texto limpio o corta una palabra) + red en `sinResaltado`. Además: barra alcanzable con Tab (`useFocoDentro`), ⌘Z deshace (`insertText`), barra de copies fuera del <label>, guarda de «Aplicar» de HÜE cuenta negritas y resaltados, revisión de diálogos del plan sin signos, portal sin tocar `_url`/ids, comentarios viejos corregidos.
- Pruebas: npm test exit 0 (lib 1910, plan-pdf 52, prisma 990, formatos 797, db 1533, import 98, sync 45), tsc 0, eslint 0 en lo cambiado (2 errores viejos en brief-builder.tsx, archivo sin tocar), next build 0. Commit 02b3f4f.
- Preview (sesión Master de Pedro, APREDFLAG, sin guardar nada): Notas Leads muestra la barra; Negrita sin elegir → «Elige primero…»; Tab llega a «Negrita» (Notas Leads y Copy in del guion); media palabra «Re» + Resaltar → aviso del candado, texto igual, foco en la caja; el título del plano no lleva atajo. Base: 0 planos tocados, notas_leads sigue null. Portal DiDi: 0 `==`, 0 <mark>, consola limpia.
- EN VIVO 2026-12-21 con «Ship it» de Pedro: main 81ab544 → 44ff62f (fast-forward), dpl_2N4aBYZTn5bhfEob1finV7FuABVz Ready con alias greenlight.runna.agency. En vivo: APREDFLAG carga con la barra de Notas Leads y el atajo, consola limpia; portal DiDi 0 `==`, 0 <mark>, consola limpia. ROLLBACK: dpl_DN6PogJqSdYvVWuAJQ2mHjzcyDeN (sin migración que revertir).
- Sin probar en pantalla: un resaltado guardado y pintado (las tareas de prueba están en la papelera y sacarlas puede mandar avisos de paquete; no se escribió en tareas reales). El primer resaltado real lo enseña.
### Review F4 (2026-12-20)
- npm test exit 0 (lib 1862, plan-pdf 49, prisma 990, formatos 797, db 1505, import 98, sync 45; 0 fallas), tsc 0, eslint 0 en lo cambiado, next build 0.
- Revisión de seguridad (Opus): sin fugas; al cliente sólo le llega `revision` + `revision_hora` de SUS piezas por revisar. Arreglado: `lock_timeout` de 5 s en 0131. No hago: candado para guardar in-house en un flujo que no es Real (sólo con una llamada hecha a mano por un admin, y no se ve en ningún lado).
- Revisión de código (Sonnet). Arreglado: cambiar el día ya no borra la hora; la barra de Aprobar baja los botones a otro renglón en pantallas angostas; una imagen de Real nombra su handover como en el pop up; hora de México sin depender del separador del navegador; una pieza que regresó con sus cambios ya no enseña una fecha límite vencida (contestó a tiempo). No hago: el chip del equipo cuenta días, no horas.
- ORDEN: primero 0131, luego el código. Justo DESPUÉS del «ship it», revisar los Real cuyo handover se movió desde el código viejo entre la migración y el deploy (in-house se quedaría atrás): `select f.paquete_id, f.handover, f.handover_inhouse, f.updated_at from produccion.fechas_clave f join produccion.divisiones d on d.id=f.division_id and d.legacy_track='real' where f.handover_inhouse is distinct from f.handover`. Una guardada en la preview puede ser distinta a propósito.
- 0131 APLICADA en vivo 2026-12-20 («Apply 0131» de Pedro; `migrate.mjs --only 20261220180001`). Antes: ninguna otra rama con 0131, sin claims, bitácora en 0130; ensayo repetido con el archivo final (ENSAYO_0131_OK). Después: 3 columnas + 3 checks, 20 filas, 9 con in-house, 0 Real con in-house distinto, 0 con revisión, rpc nueva, anon/authenticated no la ejecutan, bitácora en 20261220180001.
- VISTO EN LA PREVIEW 2026-12-20 como Master: pop up de DiDi (Real con UGC + in-house, Normal con «Handover a diseño», Revisión de cliente con hora) cerrado sin guardar; APCOMPUTERDISPLAY dice «Handover in-house · 16 dic · 4 días tarde»; tablero de Producción con 11 etiquetas de handover UGC / in-house. Consola sin errores.
- Portal VISTO con prueba desechable (opción 1 de Pedro): brief «PRUEBA fecha límite (borrar)» en Quiksilver (0 usuarios cliente) + paquete + 1 tarea publicada por SQL (0 avisos). Fecha guardada con el pop up de la preview: 22 dic 5:00 pm → base revision=2026-12-22, revision_hora=17:00. Portal: «Revisar antes del mar 22 dic, 5:00 pm · en 2 días» en ámbar en la fila y el paquete; en la tarea, junto a Aprobar, con «(hora de México)». Fecha movida a ayer: rojo «La fecha límite era el sáb 19 dic, 5:00 pm»; a 375 px el aviso va en su renglón y Aprobar debajo. Consola sin errores.
- Limpieza: el botón «Borrar brief» avisa por Slack a los admins cuando la tarea ya está en el portal → cancelado; los mismos dos sellos de eliminarBrief por SQL (tarea y brief a la Papelera, deleted_by = Master). Después: 0 avisos en 45 min, 0 tareas publicadas vivas, 0 briefs vivos de Quiksilver. Quedan el paquete de prueba (2a09c58d) y su fila de fechas, como deja el botón.
- EN VIVO 2026-12-20 con «Ship it» de Pedro: main 0e53adc → 48b145d (fast-forward), dpl_AJDF8TfjsGHpWY6p7fZx6yxfCZBX Ready con alias greenlight.runna.agency. En vivo: tablero de Producción con 11 etiquetas «Handover de UGC / de in-house a diseño»; portal de DiDi carga (21 aprobadas, 0 por revisar); consola sin errores. Handovers de Real movidos desde 0131: 0 (los 9 con in-house = UGC). ROLLBACK: dpl_7zKzfpe4Gfp27iQY82emWV2gKW6X (0131 puede quedarse: el código viejo no lee las columnas nuevas).
### Review C4 (2026-12-20)
- npm test exit 0 (lib 1823, plan-pdf 49 con 5 nuevas, prisma 990, formatos 797, db 1496, import 98, sync 45; 0 fallas), tsc 0, eslint 0, next build 0. PDF de muestra visto: 3 referencias en un renglón, una hoja.
- Preview Ready (dpl_GGnfKjuCnpMMJ5DJC4caTJXkHtoj; el primer intento falló por las fuentes de Google). Con las referencias reales de CMCOMBOIPHONE A5 (3) y APCORKBOARD (1), los links del PDF son iguales a los guardados. SIN PROBAR: el botón de exportar en la preview (pide sesión).
- Tarjeta CMCOMPARISSON vista en vivo en «Greenlit for adaptations»; 0 avisos.

## 📝 2026-12-17 — Seis pedidos del equipo (F1 PM/Cuentas · F2 filtro Tipo de asset · F3 Notas Leads · C1 duración editable · C2 Pre-aprobados · C3 scroll del Control de Cambios)
Next Step: Pedro pone a los PM reales en Admin › Equipo; el aviso de Diseño a Cuentas sigue en espera. Grupo 4 EN VIVO (main 83a66e8, 0129 + 0130; ROLLBACK dpl_Cjh4inSrUCZqukLc6Fpgo2LLLusj, antes cambiar de rol a los PM). Grupo 1 EN VIVO (main 9af6a26); grupo 2 EN VIVO (main f2a1019, 0125); grupo 3 EN VIVO (main 9dfebfa, 0126-0128).
**Grupo 3 — C2 Pre-aprobados (rama `feat/pre-aprobados`, CON migraciones 0126 + 0127 + 0128):**
- Texto del equipo: etapa nueva entre «Correcciones» y «Listo para enviar»; llega ahí cuando un lead revisa lo que mandó el especialista; botones «Pre-aprobar» → «Aprobar» → «Enviar a cliente».
- [x] 0126: `asset_status` + 'pre_approved' ANTES de 'completed' (sola en su archivo: un valor nuevo de enum no se usa en la misma transacción).
- [x] 0127: `transition_allowed` + (under_review→pre_approved), (pre_approved→completed), (pre_approved→in_corrections); (under_review→completed) se queda en 0127 y lo quita 0128 tras el «ship it» — Pre-aprobar es obligatorio, ni el «Mover» de un lead lo salta (revisión de seguridad 2026-12-17: el arrastre se saltaba el candado de cambios del cliente; regla `saltoSinPreaprobar` en tablero y moveTask). `rpc_task_pre_approve` (lo que hacía aprobar: candado de cambios del cliente, nota, resuelve las correcciones) → pre_approved. `rpc_task_approve` sigue igual (ahora sólo pasa desde pre_approved; la regla de transición lo obliga). Avisos: NINGUNO al entrar a Pre-aprobados (cambio de plan 2026-12-17: la función de avisos EN VIVO es la de 0076, de la rama roles-diseno que nunca se mezcló a main; copiarla de main revertiría los avisos de revisión de Diseño). El especialista recibe «fue aprobada» al pasar a Listo para enviar, como hoy. Permisos de `transition_allowed` sin cambio.
- [x] App: brand (tipo, orden del tablero, «Pre-aprobado», transiciones, color verde lima `--status-preapproved` (#4d7c0f; ámbar ya es «En progreso»), pill); task-actions (En revisión: «Pre-aprobar» + «Mandar cambios»; Pre-aprobados: «Aprobar» + «Mandar cambios»; especialista: «Esperando aprobación»); tarea (borrador de correcciones también en Pre-aprobados; «Pedir cambios» si hay rojos, si no «Aprobar»); acción `preApproveTask`; `mandarCorrecciones` acepta pre_approved; listas fijas (workload ESTADOS_ACTIVOS, Mi trabajo ORDEN/pendientes, portal «en producción», revisor-cliente, legales); `motivoSoloLectura` «pre-aprobada»; database.types.
- Sin cambio: lead que trabaja solo (envía directo al cliente) y el reenvío del lead tras cambios del cliente; portal (Pre-aprobados es interno); tableros de Producción/Diseño (sólo miran Greenlit); hoja de Google (no lee estados).
- Quién: «Pre-aprobar» = quien hoy aprueba (lead de la tarea, admin, Master). «Aprobar» = cualquier lead o admin que puede actuar sobre la tarea, también el mismo que pre-aprobó (Pedro, opción 2).
- ORDEN DE APLICAR (cambio 2026-12-17, expand/contract): la base es de la preview Y del sitio en vivo. 0127 CONSERVA (under_review→completed) para que el «Aprobar» del código en vivo siga sirviendo mientras se prueba la preview; 0128 (nueva) lo quita y se aplica justo DESPUÉS del «ship it». El código nuevo ya no lo usa (approveTask lo rechaza; botones y arrastre pasan por Pre-aprobar). Alternativa descartada: aplicar todo junto rompía el «Aprobar» en vivo durante toda la prueba.
- Ensayo en vivo 0126 (DO+RAISE, 2026-12-17): corrió hasta ENSAYO_0126_OK con el orden todo,in_progress,under_review,in_corrections,pre_approved,completed,published,delivered; después el enum en vivo sigue con 7 valores y 0 funciones rpc_task_pre_approve (nada quedó). 0127 no se puede ensayar antes de que 0126 esté aplicada (un valor nuevo de enum no se usa en la misma transacción): se ensaya entre aplicar 0126 y aplicar 0127. En vivo ya verificado: transition_allowed igual a la 0028 del repo, permisos sólo postgres+service_role, firmas de rpc_move_task/motivo_bloqueo_envio iguales, ninguna función compara estados con < >, último registro 0125.
- Prueba en la preview: la tarea de prueba NO se queda en Pre-aprobados (el código en vivo no conoce ese estado): terminar en Listo para enviar o regresarla.
- Prueba en la preview: SÓLO con una tarea de prueba sin especialista real (revisión de seguridad: con 0126+0127 aplicadas, el código en vivo no trata Pre-aprobados como «sólo lectura», así que el especialista podría editar en el sitio en vivo una tarea pre-aprobada en la preview). Justo antes del «ship it»: `select id, code from produccion.ideas where status='pre_approved'` (sólo lectura) → sólo tareas de prueba. Skew Protection de Vercel: no checked.
- APLICADAS EN VIVO 2026-12-17 con «Apply 0126 + 0127» de Pedro: 0126 (enum con 8 valores en orden, registro en _migrations, 0 tareas en pre_approved). Ensayo 0127 en vivo DESPUÉS de 0126 (DO+RAISE con una tarea entregada llevada a En revisión dentro del ensayo): ENSAYO_0127_OK ev1=under_review>pre_approved override=false ev2=pre_approved>completed override=false, 0 avisos al entrar, segundo Pre-aprobar rechazado; después 0 funciones nuevas, regla sin cambio, conteos iguales (delivered=17, published=4). 0127 aplicada: registro 0127, ur→pa / pa→c / pa→ic true, ur→c true (temporal), pa→published false, rpc_task_pre_approve security definer sólo postgres+service_role, permisos de la regla iguales, 0 tareas en pre_approved.
- PROBADO EN LA PREVIEW 2026-12-17 como Master (alias greenlight-git-feat-pre-aprobados-pedros-projects-c43384db.vercel.app), con OK de Pedro («Yes, create it»): brief «PRUEBA Pre-aprobados (borrar)» en Quiksilver (0 logins de cliente), 1 tarea sin asignados, puesta En revisión por SQL borrando sus avisos en la misma transacción. D2: botón «Pre-aprobar» en la tarea → pastilla «Pre-aprobado» lima + botón «Aprobar» (base: under_review>pre_approved override=false, 0 avisos); «Aprobar» → aviso «Aprobada.», base pre_approved>completed override=false, 0 avisos; al recargar «Completado» + «Enviar a cliente». D3: menú «Mover» desde Pre-aprobados ofrece Listo para enviar / En correcciones; En correcciones → tarjeta «Cambios pedidos», base pre_approved>in_corrections override=false, 0 avisos. Menú «Mover» desde En revisión: En correcciones / Pre-aprobados; fuera del flujo SIN Listo para enviar (saltoSinPreaprobar). «Mover → Pre-aprobados» desde el tablero pasa por preApproveTask (override=false). Tablero a 1440 y a 800: columna lima entre En correcciones y Listo para enviar. Consola sin errores. Limpieza: brief a la Papelera con el botón de la app («Brief borrado — con todas sus tareas.»), 0 tareas vivas, 0 avisos, 0 tareas en pre_approved en toda la base. El Admin Jr con «ver todo» NO recibe avisos (el reparto (d) sólo toma role admin/lead).
- Visto en la prueba: después de «Aprobar» la página tardó más de 8 s en ponerse al día (el aviso «Aprobada.» llegó a tiempo; al recargar estaba bien). Es el router.refresh() de siempre, no checked en el sitio en vivo.
- No checked: la vista del especialista (D4) — no hay cuenta de especialista de prueba.
- EN VIVO 2026-12-17 con «Ship it + apply 0128» de Pedro: main 9dfebfa (fast-forward desde f2a1019), deploy dpl_Cjh4inSrUCZqukLc6Fpgo2LLLusj Ready con alias greenlight.runna.agency; columna Pre-aprobados vista en el tablero de DiDi en vivo, consola sin errores. 0128 ensayada (ENSAYO_0128_OK) y APLICADA después del deploy: registro 0128, under_review→completed false, nuevas true, permisos iguales, tareas iguales (delivered=17, published=4). ROLLBACK: dpl_GxAhs4WmrAbVFei2uANXkBNvQ2jf (main f2a1019) — antes, poner otra vez ('under_review','completed') en transition_allowed (ver encabezado de 0128).
- Next Step: grupo 4 (F1) en rama nueva desde main 9dfebfa.
### Review grupo 3 (2026-12-17)
- Pruebas (corrida final, después de todos los arreglos): npm test exit 0 — 125 migraciones sin choque, 39 «use server», lib 1792/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1438/0 (contrato 56 pares con estados leídos del enum; bloque 0126/0127 con pre-aprobar, pedir cambios desde Pre-aprobados, aprobar, override y permisos), import 98/0, sync 45/0; tsc 0; eslint 0 en lo cambiado; next build exit 0.
- Revisión código (Sonnet) — arreglado: el aviso de bloqueo del botón «Pre-aprobar» decía «aprobar» (ahora «pre-aprobar la pieza», igual que la base); approveTask rechaza todo lo que no esté en Pre-aprobados (con 0127 la base todavía deja el salto viejo, así que esta revisión es la que obliga). Falsas alarmas: «el código en vivo truena con un pre_approved» (el tablero viejo no pinta esa tarjeta; Producción/Diseño la ponen en WiP; ningún `STATUS_LABEL[x].algo`); «rpc_task_approve abierto a anon» (en vivo sólo postgres+service_role). NO SE ARREGLA (ya existía): arrastrar a En correcciones sin texto (igual que desde En revisión); «Pedir cambios» vs «Mandar cambios»; pastillas en modo oscuro con poco contraste (la receta de todas las pastillas, no sólo la lima) → tarea aparte si Pedro usa modo oscuro.
- Revisión seguridad (Opus) — arreglado: el arrastre / «Mover» de un lead de En revisión a Listo para enviar se saltaba el candado de cambios del cliente y el cierre de correcciones → regla `saltoSinPreaprobar` (brand.ts) en el tablero (no es destino, no sale en el menú) y en moveTask («Primero hay que pre-aprobarla.»); prueba agregada de que Aprobar también se niega con el cliente pendiente de decisión. Verificado en vivo: la función de avisos (0076) regresa sin hacer nada con un estado que no conoce; ningún trigger de ideas trata mal el estado nuevo. NO SE ARREGLA: revisar el rol dentro de rpc_task_pre_approve (rpc_task_approve tampoco lo hace; la puerta es la server action + sólo service_role) → anotado como deuda; nota de rollback de 0128 escrita en su encabezado.
- DONE: D1 npm test + tsc + eslint + next build en 0 (contrato de transiciones 8×7 = 56 pares, estados leídos del enum de la base). D2 preview: tarea En revisión → «Pre-aprobar» → columna Pre-aprobados (verde lima) → «Aprobar» → Listo para enviar. D3 preview: desde Pre-aprobados, marcar un rojo → «Pedir cambios» → En correcciones. D4: el especialista no ve botones en Pre-aprobados («Esperando aprobación») — no checked si no hay cuenta de especialista.
- No hago: aviso a los leads al pre-aprobar; un tipo de aviso nuevo.
- Nota: en vivo hay un trigger `reset_diseno_aprobado` (de 0076, rama roles-diseno nunca mezclada) que limpia la aprobación de Diseño al ENTRAR a under_review; Pre-aprobados no lo toca.
**Respuestas de Pedro (2026-12-17):**
- Orden aprobado, un grupo a la vez, cada uno en su rama, preview y «ship it»: 1) C3 + F2, 2) F3 + C1, 3) C2, 4) F1.
- C2: el «Aprobar» de una tarea Pre-aprobada lo da CUALQUIER lead o admin (opción 2), no sólo admin/Master.
- F1 fechas «por tarea»: opción 1. El PM edita brief y paquete como hoy los admins; desde la tarea abre y edita las de SU paquete. No hay fechas propias por tarea.
- F1 aviso de Diseño: EN ESPERA («leave this change in hold for design… just do creativo»). Sólo se avisa a Cuentas por Creativo.
**Lo que dice el código (leído 2026-12-17):**
- C1: «N s de lectura total» = regla fija `readTimeS` (lib/plantilla.ts): 3 s por cada 10 palabras habladas + 2 s de legal (LEGAL_SECONDS). No es IA. El writer de HÜE usa la misma regla (hue-writer.ts `presupuestoDialogoS`).
- C2: las columnas son `ideas.status` (enum) + `transition_allowed` + trigger; ~26 archivos leen los estados. Hoy: under_review → «Aprobar» (lead) → completed «Listo para enviar» → «Enviar a cliente» → published.
- F1: sólo el Master actúa como cliente en el Portal (portal-actions `puedeActuarComoCliente`); admin lo ve en sólo lectura. Fechas clave: sólo admin/master (`guardarFechasClave`).
- F3: «Comentarios» en Rünna tools = columna «Comentarios Leads» del sheet (`comentarios_creativo`), la edita quien edita la tarea. F3 pide un campo NUEVO, aparte; ése se queda igual.
- F2: DiDi en vivo, 21 tareas: 7 RP Video+UGC, 6 RP Video+IN-HOUSE, 6 Normal Video, 2 Images. Quiksilver sólo tiene Normal Video e Images.
**Grupo 1 — C3 + F2 (rama `feat/scroll-filtro-tipo`, worktree ../greenlight-scroll-filtro, sale de main 8a8d323, SIN migración)**
- [x] C3: panel.tsx — en escritorio el panel mide lo que cabe entre las barras pegadas (`lg:max-h-[calc(100dvh-12.5rem)]`), cabecera fija, lista de rondas con su propio scroll y `overscroll-contain` (la rueda no pasa al guion). El guion sigue con el scroll de la página.
- [x] F2: regla única `tipoAssetFiltro` / `opcionesTipoAsset` (lib/filtro-tablero.ts): Video Real UGC · Video Real In-house · Video Normal · Imagen; lo demás con su nombre; sólo opciones con tarjetas. Creativo (board.tsx) y Producción/Diseño (useFiltrosTablero) usan la misma; los loaders de Producción y Diseño pasan `formato_code`.
- [x] Pruebas: test-lib 12 nuevas (F2). npm test exit 0 (lib 1735/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1387/0, import 98/0, sync 45/0); tsc 0; eslint 0 en los archivos tocados.
- [x] Revisión (Sonnet, code-reviewer): 1 serio arreglado (la tarjetita del veredicto de H.Ü.E se cortaba dentro del panel con scroll → portal Radix en veredicto-chip.tsx, también en las tarjetas flotantes) + 3 mejoras (scroll y tope sólo en escritorio, nombre accesible del panel, foco visible en «Ronda N»; «Tipo de asset» elegido sigue en la lista si se queda sin tarjetas). No hago: «Todos los tipos de asset» (la referencia del equipo dice «Tipo de asset»); alto mínimo del panel (forzaría un panel alto con un solo cambio); lo mismo para Marca (ya era así, fuera de este pedido).
- [x] Pruebas tras el último cambio (4d339a7): npm test exit 0 (lib 1735/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1387/0, import 98/0, sync 45/0); tsc 0; eslint 0; next build exit 0. Preview dpl_DGaawfFvyLWhqrLXQzakN1E3q7rv READY en greenlight-git-feat-scroll-filtro-tipo-pedros-projects-c43384db.vercel.app.
- DONE: D1 npm test + tsc + eslint + next build en 0. D2 preview, tarea con cambios: la lista del panel se recorre sola y el guion no se mueve; el guion se recorre y el panel queda fijo. D3 preview, los 3 tableros: «Tipo de asset» después de «Todas las marcas», cada opción deja sólo su tipo y «Limpiar» lo regresa.
- [x] D3 VISTO en la preview (Master, 2026-12-17): Creativo 21 tareas → UGC 7, In-house 6, Normal 6, Imagen 2 (= base en vivo); «Limpiar» regresa a 21. Producción 13 tareas, sólo las 2 opciones de Real (UGC 7, In-house 6). Diseño 21, las 4 opciones, mismos números.
- [x] D2 VISTO en la preview, CMCOMBOIPHONE (11 cambios, 2 rondas): a 1440×900 el panel queda pegado de 128 a 828 px (barra de abajo en 847, 53 px de alto); lista 573 de 1085 px. Rueda sobre el panel: la lista baja/sube 200-300 px y la página no se mueve; con la lista al final, la rueda no pasa al guion; rueda sobre el guion: la página baja 500 px y el panel no se mueve. A 1280×800: 128 a 728 (barra en 747). Una primera lectura de la rueda no movió nada; tres repeticiones sí, no se repitió. Consola sin errores.
- [x] Tarjetita de H.Ü.E VISTA: «Revisar cambios con H.Ü.E» (sólo lee, ~1 llamada de IA) dio 4 veredictos; al pasar el mouse la tarjetita sale completa sobre el guion (x 987-1243, el panel empieza en 1076), fuera del panel.
- [x] Main se movió (otra sesión: ligas cortas en cambios, e9295bf / c1d4120, toca panel.tsx). Mezclado en la rama (be8ec15) sin conflictos; los dos cambios del panel conviven; texto-con-ligas.tsx no tiene nada flotante.
- No hago: que el guion tenga su propia caja con scroll (opción 2 de C3, no elegida).
- Sin probar: como especialista (el panel y el filtro son los mismos para todos los roles); teléfono (sin cambio a propósito, Formatos/Greenlight es de escritorio).
**Grupo 2 — F3 + C1 (rama `feat/notas-lectura`, worktree ../greenlight-notas-lectura, CON migración 0125):**
- [ ] 0125: `ideas.notas_leads text`; `ideas.lectura_manual_s int` (1..600, null = la cuenta de HÜE) + `lectura_manual_por` + `lectura_manual_at`; tabla `lectura_ajustes` (un ejemplo por edición: cliente, tarea, palabras habladas, segundos de HÜE, segundos del equipo, legal) sólo para el servidor. Pruebas en test-db.
- [ ] F3: acción `guardarNotasLeads` (puerta: master/admin/lead que puede abrir la tarea, nunca Admin Jr ni especialista; cualquier estado); caja morada «NOTAS LEADS» con ícono de libreta al final de la columna del documento (guion, estático y copies), autoguardado; especialista la lee (oculta si está vacía); sólo la página de la tarea la carga (el portal no).
- [ ] C1: `readTimeS(dialogo, msPorPalabra = 300)` (300 = 200 pal/min, igual que el trigger 0055); `ritmoDeMuestras` (última muestra por tarea, últimas 20, mediana, 3+ ejemplos de 5+ palabras, tope 150..750 ms); acción `guardarLecturaManual` (misma puerta que editar el guion; sólo guion) que guarda el tiempo y el ejemplo; barra de abajo: clic en los segundos → número → confirmación con el texto del equipo → guardado; «Calcular con HÜE» chico junto a los segundos vuelve a la cuenta automática. El ritmo aprendido llega a la barra, a los relojitos por plano y al writer de HÜE.
- [x] Construido (4cd199f) + revisiones arregladas (commit siguiente). El ritmo se aprende con la MISMA cuenta del contador (redondeo por plano, `ritmoDeEjemplo`): con total ÷ palabras, 6 planos de 13 palabras leídos en 24 s volvían a decir 30 s.
- [x] Revisión Sonnet (código/UI) 2 serios + 12 mejoras. Arreglados: «Calcular con HÜE» borra el ejemplo de esa tarea; nota de sólo espacios daba conflicto falso (también en guardarIntake, helper compartido `escribirTextoIdea`); lápiz siempre visible; aviso junto a la caja + Guardar apagado fuera de 1..600; un guardado a la vez; foco vuelve a los segundos (onCloseAutoFocus); «Listo» al guardar; etiqueta del encabezado morado a 11 px sin transparencia; «Calcular con HÜE» con área de clic mayor y nombre accesible con el número de HÜE. No era real: test-db corre en PGlite (nunca en vivo); el guion sin guardar al cambiar los segundos (el clic saca el foco y eso guarda al instante, y Next corre las acciones de una en una). No hago: fijar el mismo número que ya dice HÜE (sin cambio no pregunta); caché del ritmo (50 filas chicas).
- [x] Revisión Opus (seguridad): sin fugas de Notas Leads (revisó portal, vistas, plan de rodaje, writer, realtime, sheet, exportes). 1 serio arreglado: guardar 200 veces la misma tarea llenaba la ventana del cliente → UNA fila por tarea (índice único `lectura_ajustes_idea_uk` + upsert). Arreglados también: las dos acciones rechazan tareas en la Papelera; Admin Jr rechazado explícito en guardarLecturaManual.
- [x] Ensayo de 0125 en vivo (DO … RAISE, se deshace): columnas=4, ideas=27, intactas=27, RLS sí, anon no lee. Después: 0 columnas nuevas, 0 tablas, última migración 20261216120001.
- [x] 0125 APLICADA en vivo 2026-12-17 («Apply 0125» de Pedro; `migrate.mjs --only 20261217120001 --project-ref ybbrpqzbedaxsmotgtkh`). Antes: ninguna otra rama/worktree con 0125, bitácora terminaba en 0124. Después: 4 columnas, tabla con 10 columnas + 2 índices, RLS sí, anon/authenticated no leen, 27 ideas intactas, bitácora con 0125.
- [x] D1 PASA (eea7967): npm test exit 0 (lib 1771/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1408/0, import 98/0, sync 45/0); tsc 0; eslint 0; next build 0.
- [x] D2/D3/D4 VISTO en la preview (Master, 1440×900, dpl_9DXKvLcZcfok3CYffVy4uBynKBwK, alias greenlight-git-feat-notas-lectura-pedros-projects-c43384db.vercel.app), CMCOMBOIPHONE A5: caja morada «NOTAS LEADS» debajo de la Cortinilla; la nota se guardó al escribir y sigue tras recargar. Barra «20 s ✎» → 24 → Enter → diálogo «¿Cambiar a 24 s de lectura?» con el texto del equipo → «Sí, cambiar» → «24 s de lectura total · Calcular con HÜE». Base: lectura_manual_s 24 + ejemplo (48 palabras, por plano [12,11,8,7,6,4], HÜE 20, equipo 24, legal 2). «Calcular con HÜE» → 20 s y el ejemplo se borró. Consola sin errores. Limpieza: 27 ideas, 0 notas, 0 segundos, 0 ejemplos.
- Sin probar: como especialista (ver la caja sin poder escribir) y como lead de Producción/Diseño; el aviso «Listo» (no lo vi en la captura).
- DONE: D1 npm test + tsc + eslint + next build en 0. D2 preview: un lead escribe en Notas Leads y queda al recargar; un especialista la ve sin poder escribir. D3 preview: editar los segundos pide la confirmación con el texto exacto, guarda, aparece «Calcular con HÜE» y al picarlo regresa el número de HÜE. D4 base: la fila de `lectura_ajustes` existe tras D3 (y se borra al final de la prueba).
- No hago: Notas Leads en el writer de HÜE; ritmo por división (es por cliente); que los relojitos por plano sumen el total editado a mano.
**Grupo 2 — plan original:** F3 columna nueva `ideas.notas_leads`, caja «NOTAS LEADS» morada debajo de la Cortinilla; escriben leads de las tres áreas + admin/master, especialistas leen, el cliente nunca la recibe. C1: clic en los segundos para editar (quien edita el guion), confirmación con el texto de Pedro, link chico «Calcular con HÜE»; cada edición se guarda como ejemplo y con 3+ ejemplos por cliente el contador y el writer usan su ritmo (mediana de las últimas 20).
**Grupo 3 — C2 (pendiente):** estado nuevo entre in_corrections y completed, columna verde lima «Pre-aprobados»; «Pre-aprobar» (lead) → «Aprobar» (cualquier lead o admin) → «Enviar a cliente»; desde Pre-aprobados también «Pedir cambios». Lead solo y reenvío tras cambios del cliente sin cambio.
**Grupo 4 — F1 PM / Cuentas (rama `feat/cuentas-pm`, worktree ../greenlight-cuentas, sale de main 544dfda, CON migraciones 0129 + 0130):**
- Alcance: área nueva «Cuentas», rol propio «Project Manager» (`app_role` 'pm', `ViewRole` 'pm', rama 'cuentas'). NO es un lead de otra área: cada puerta que dice «lead» le daría aprobar, asignar y mover. Nace sin nada y se le da sólo lo de F1. Alternativas descartadas: lead con rama nueva (hereda permisos de lead); interruptor «es PM» sobre cualquier rol (dos verdades del mismo permiso).
- Qué clientes lleva: filas de `cliente_equipo` con `division_id` null. Sin filas no ve a nadie. Se eligen en Admin › Equipo, en la tarjeta de la persona, donde los demás tienen «Tracks» (también para DiDi). Admin › Clientes › Equipo los enseña sólo de lectura.
- [x] (APLICADA 2026-12-17) 0129 (sola): `alter type produccion.app_role add value if not exists 'pm'`.
- [x] 0130 (APLICADA 2026-12-17; ensayada antes en vivo con un PM, un cambio y un paquete de verdad, todo deshecho):
  - `track_members_rama_check` + 'cuentas'; check nuevo `track_members_pm_cuentas`: (role = 'pm') = (rama = 'cuentas').
  - `_equipo_desde_track_members()` (trigger): si el rol ENTRA o SALE de 'pm', borra todas las filas de esa persona en `cliente_equipo` (la lista cambia de significado: acceso vs equipo); si el rol nuevo es 'pm', termina ahí; si no, llama a `_sincronizar_equipo_didi` como hoy. `_sincronizar_equipo_didi(p_member)`: si la persona es 'pm', regresa sin tocar nada.
  - `rpc_client_add_change(… los 9 de hoy …, p_actor_member uuid default null)` y `rpc_client_submit_changes(p_idea_id, p_actor_member uuid default null)`: drop + create en la misma transacción (agregar un parámetro crea otra función y PostgREST no sabría cuál usar), permisos otra vez sólo a service_role. Con actor: el cambio guarda `comments.author_member_id`; al enviar, el aviso dice «<nombre> (Cuentas) pidió N cambios a nombre del cliente. Hazlos tú o asígnalos a un especialista.» y `rpc_move_task` recibe el actor (historial). Sin actor: igual que hoy (así el código en vivo sigue sirviendo).
  - `rpc_responder_cambio` (misma firma, create or replace desde la definición EN VIVO): con `p_de_cliente` y `p_actor_member` el título dice «<nombre> (a nombre del cliente) respondió en …».
  - Trigger nuevo `ideas_paquete_listo_au` (after update of status, deleted_at) → `avisar_paquete_listo()`: cuando una tarea ENTRA a completed, o una tarea sin terminar se va a la Papelera, si TODAS las tareas vivas del paquete están en completed/published/delivered y al menos una en completed, avisa a los PM activos de ese cliente. Candado `pg_advisory_xact_lock` por paquete (dos tareas aprobadas al mismo tiempo: sin él, cada una ve pendiente a la otra y nadie avisa). Un solo aviso por persona y paquete en la misma transacción. Aviso dirigido al perfil (`recipient_id`), tipo 'paquete_listo', entity 'paquete', url `/<slug>/tablero?paquete=<id>`, canales de `active_notify_channels()`. Un error se anota en activity_log y no frena la aprobación. NO toca `fan_out_task_notification` (en vivo es la 0076).
  - Tareas sin paquete no avisan (hoy 0 de 21 en vivo).
- [x] Reglas (roles.ts, equipo.ts, identity.ts, notif-*): 'pm' en ViewRole/ROLE_LABEL/ROLE_HINT/NAV_BY_ROLE [clientes, tablero, briefs, entregas, portal, portal-archivo, mi-perfil]; `canMoveStatus` = ni client ni pm; `actionsFor` regresa [] para pm; `tracksVisibles('pm')` sigue en [] (falla cerrado) y las pantallas usan el alcance por cliente; `esSinTrack(role)` = global o pm; `acomodarRolRama(actual, patch)` (pura, la usan el servidor y la pantalla): rama cuentas ⇒ pm; rol pm ⇒ cuentas; salir de cuentas ⇒ Especialista si no se dio rol; rol de otra área ⇒ rama creativo si seguía en cuentas.
- [x] Alcance por cliente (`src/lib/cuentas-db.ts`, server-only): `clientesDeCuentas()` (null si no es PM; [] si es PM sin clientes o si la lectura falla), `puedeVerCliente(slug)`, `puedeFechar(slug)` (admin/master no Admin Jr, o el PM de ese cliente).
- [x] Puertas: tablero, briefs, portal y tarea piden `puedeVerCliente`; `assertCanViewTask` (PM: la tarea es de uno de sus clientes) y `assertCanActOnTask` (PM: siempre no, «Cuentas ve la tarea pero no la cambia»); clientes, entregas y buscador sólo sus clientes; `filtroBundle` y `visibleParaRol` con su caso; provision.ts (rol pm sin track, rama cuentas).
- [x] Fechas: `guardarFechasClave` y `ponerFechaPaquete` con `puedeFechar`. BundleCard separa `puedeFecha` (fechas) de `puedeEditar` (Drive, link del brief, revisor, que siguen siendo de admin). Tarea: botón «Editar fechas del paquete» junto a «Fechas clave» para quien puede fechar (admin, Master y PM): mismo pop up, `destino = {paqueteId}`.
- [x] Portal del PM: ve y anota cambios, «Pedir cambios», contesta en hilos; NO «Aprobar» (ni botón ni `clienteAprobar`); las notas sin enviar son de cada quien (el PM ve, quita y envía las suyas; el cliente las suyas); revisor sólo lectura. El cliente ve «Rünna, a tu nombre» (sin nombres del equipo, regla de 2026-12-09); el equipo ve «<nombre>, a nombre del cliente». En la tarea con el cliente, banner para el PM con liga al portal en esa pieza.
- [x] Admin › Equipo: grupo «Cuentas», rama y rol se acomodan solos, chips de clientes en vez de Tracks (`ponerClienteCuentas(memberId, clientId, on)`, uno por clic). Alta: con Cuentas no se piden tracks.
- [x] Mi perfil del PM: «Cuentas» en vez de «Vista global»; avisos «Paquete listo para enviar» y «Respuestas en cambios».
- DONE: D1 `npm test`, tsc, eslint en lo cambiado y `next build` en 0. D2 test-db: la última tarea de un paquete avisa UNA vez y sólo a los PM de ese cliente; las anteriores no avisan; borrar la única pendiente avisa; borrar el brief entero no; un PM de otro cliente no recibe. D3 test-db: DiDi no pierde a su PM al editarlo; entrar/salir de Cuentas limpia sus clientes; lead + cuentas rechazado por la base. D4 preview como PM: menú corto, sólo sus clientes, tablero sin arrastrar ni botones, fechas de brief, paquete y desde la tarea. D5 preview como PM en el portal: anota, pide cambios, la tarea cae en En correcciones del tablero Creativo marcada con su nombre; sin «Aprobar». D6 preview: URL de un cliente que no lleva = «no entra».
- No hago: aviso de Diseño (en espera, Pedro); fechas propias por tarea; «Aprobar» del cliente; mover, asignar o editar guiones; tableros de Producción y Diseño para el PM; pegar Drive / link del brief / revisor.
- Orden de aplicar: 0129 → ensayo de 0130 → 0130, con «Apply 0129 + 0130» de Pedro; luego preview; luego «ship it». Ninguna quita algo que use el código en vivo. Hasta el «ship it» no se crean PM reales: el código en vivo lee un rol desconocido como Especialista.
- **Review (2026-12-17, antes de aplicar nada):** npm test exit 0 = 5,293 pruebas, 0 fallas (lib 1823, plan-pdf 44, prisma 990, formatos 797, db 1496, import 98, sync 45) · tsc 0 · eslint 0 en lo cambiado · next build 0. D1, D2 y D3 ✔; D4, D5 y D6 piden la preview (sin revisar).
  - Revisión de seguridad (Opus, 235 acciones + 20 rutas): sin camino para que un PM apruebe, mueva, asigne, edite guiones, se suba de rol o abra otro cliente. 2 serios ARREGLADOS: las notas sin enviar se mezclaban entre el PM y el cliente; borrar a un PM dejaba sus notas como si fueran del cliente (ahora sólo se desactiva). 
  - Revisión de código (Sonnet): su único serio era el mismo de las notas. ARREGLADO además: al PM le llega lo que el equipo le contesta al cliente en su cambio y no la plática interna; confirmación al entrar o salir de Cuentas; sin interruptores de HÜE en un PM; una sola firma; pantallas vacías; el editor de fechas ya no suma espera al abrir una tarea; 2 pruebas flojas.
  - NO ARREGLO: `live_emit` manda a todo el equipo (y ahora a los PM) slugs e ids de cualquier cliente, sin contenido (intencional por ahora; va con «avisar sólo a la gente de la tarea», abajo en «Greenlight lento»); `quitarDelEquipo` podría quitarle un cliente a un PM llamándola a mano (sólo un admin, que ya puede hacerlo en Equipo); «Nadie todavía» con sólo un PM (falsa alarma).
  - Ensayo de 0130 en vivo (DO + RAISE, 0 filas guardadas): al pasar a PM queda en 0 clientes; el cambio guarda su autor; el envío sin actor no manda lo del PM; con el fan_out EN VIVO el aviso dice «<nombre> (Cuentas) pidió 1 cambio a nombre del cliente»; la última tarea del paquete da 1 aviso; 0 notify_failed. Quien pasa a PM con tareas asignadas de antes sigue recibiendo los avisos de ESAS tareas (asignación vieja, se quita a mano).
  - Después de aplicar: 1 versión de cada RPC, 0 funciones abiertas a anon/authenticated, 26 personas, 0 PM, 21 tareas entregadas; /login en vivo 200.
  - Prueba en la preview: en Quiksilver (0 logins de cliente; DiDi tiene 5), brief PRUEBA con el lead = Pedro para que el aviso de «cambios» sólo le llegue a él; a la Papelera al terminar.
  - PROBADO EN LA PREVIEW 2026-12-17 como PM (pedro@runna.com.mx pasó de Master a PM de Quiksilver con «Yes, switch it» de Pedro y REGRESÓ a Master, igual que antes, con su fila de equipo a9829ab3…). D4 ✔ menú corto, sólo Quiksilver, tablero sin arrastrar ni Mover ni asignar, cajas del guion de sólo lectura, fechas guardadas desde Briefs y desde la tarea. D5 ✔ nota puesta en el portal con su firma, sin «Aprobar», la nota a medias del cliente no la ve, respuesta en el hilo; la tarea cae en En correcciones con «<nombre>, a nombre del cliente». D6 ✔ DiDi: briefs y portal «No llevas este cliente», tarea por link «Esta página no existe», el buscador no la encuentra; /admin cerrado. Aviso «Paquete completo» en la campana, y su liga abre el tablero filtrado. Admin › Equipo: grupo Cuentas, chips de clientes, pregunta al sacar a alguien (no = se queda). Sólo se avisó a las dos cuentas de Pedro.
  - Arreglado en la prueba (f22b04e): quien sólo lee una tarea (Cuentas, Producción, Diseño, Admin Jr) ya no ve «Marcar atendido» ni «Responder» en la tarea (el servidor se los negaba); sin asa de arrastre para quien no mueve; «Se envía». npm test 5,293/0, tsc 0, eslint 0, build 0 en f22b04e.
  - Sin probar en pantalla: picar «Solicitar cambios» (avisa a 5 personas de verdad; el envío se hizo por SQL con la misma función); (el correo y el Slack de «Paquete completo» ya: reenviados en vivo a pedro@runna.com.mx, Pedro confirmó que llegaron los dos, 2026-12-17).
  - Visto, de antes, sin arreglar: con triple clic en un texto la nota cita sólo una palabra («guion») aunque se marque toda la línea.
  - Datos de prueba: brief PRUEBAPM y sus 2 tareas en la Papelera; queda el paquete vacío «PRUEBA Cuentas» (no se ve).
  - Sin revisar: el candado de dos aprobaciones al mismo tiempo (PGlite tiene una sola conexión); contraste en oscuro.

## ✅ 2026-12-17 — Greenlight lento: los enlaces sólo pre-cargan con intención — EN VIVO («Ship it» de Pedro; ROLLBACK dpl_444r3jmSS7nXwFWMzHwDtEYFjKFm = main c1d4120; sin migración) (rama `fix/sin-precarga`, worktree ../greenlight-sin-precarga)
Next Step: Pedro sube la organización Runna a Pro (después de las 6 PM Calgary) → mover S.P.A.M. a su propio proyecto, de noche.
**Antes de subir (d154ecd, con main c1d4120 mezclado):** tsc 0 · npm test exit 0 (lib 1731/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1387/0, import 98/0, sync 45/0) · next build 0 · eslint sólo los 2 errores viejos de brief-builder.tsx.
**Medido en la preview 512fb95 (sesión de Pedro, tablero DiDi Creativo, 19 tarjetas):** abrir el tablero = 0 pre-cargas (en vivo: 15 = 11 del menú + 4 tarjetas); pasar el mouse por APDOODLEPROCESS = 1 pre-carga de esa tarea (más una copia cancelada); un refresh (visibilitychange simulado) = 1 petición, la del tablero, y 0 pre-cargas (en vivo: 1 + 16). Clic en «Mi trabajo» navega bien; consola sin errores. D1, D2 y D3 ✔.
**Diagnóstico (medido 2026-12-17, 9:15–9:35 Calgary):** no era un candado (0 consultas esperando, 0 deadlocks). Cada cambio de estado/asignación avisa a las 31 personas activas (live_emit, 0062) → `router.refresh()` en cada pantalla → Next re-pre-carga cada `<Link>` visible. En vivo, un refresh del tablero = 1 página + 11 del menú + 5 tarjetas = 17 renders por persona. Pico: 18,401 peticiones a Supabase en 15 min, p95 5.5 s, páginas de tarea cortadas a 60 s. La base es Nano gratis, compartida con S.P.A.M. (sin respaldos).
**Hecho:** `src/components/ui/link-intencion.tsx` (receta «Hover-triggered prefetch» de la guía de Next: `prefetch={false}` hasta mouse/foco/toque, vuelve a `false` al salir); los 34 archivos que usaban `next/link` lo usan; eslint prohíbe `next/link` fuera de ese archivo (probado: un import directo da error).
**DONE:** D1 tsc 0 · npm test 9 suites exit 0 · next build 0 · eslint sin errores nuevos (los 2 de brief-builder.tsx ya están en main desde 2026-12-10). D2 preview: abrir el tablero no dispara ningún `_rsc=` de páginas del menú ni de tareas; pasar el mouse por una tarjeta dispara uno. D3 preview: un refresh dispara sólo la petición de la página.
**No hago:** avisar sólo a la gente de la tarea (opción 2, cambio de base); mover S.P.A.M. a su propio proyecto (espera a que Pedro suba la organización a Pro).
**Después (decisión de Pedro 2026-12-17):** subir la organización Runna a Pro (~$35/mes con S.P.A.M. en su propio proyecto Micro y Greenlight en Micro) y mover S.P.A.M., nunca Greenlight (los clientes no vuelven a iniciar sesión).

## 🔨 2026-12-14 — Paso 6: Frame.io conectado (rama `feat/frameio`, worktree ../greenlight-frameio, sale de main e4e2dd7; migración = la siguiente libre al construir, hoy 0121)
Next Step: «ship it» de Pedro (main ya mezclado: 4eac5bf; npm test 7 suites 0 fallas — lib 1723, db 1383, import 98 —, tsc 0, eslint 0 en los archivos de la rama, build 0; preview 4eac5bf vista: tablero Diseño, tarea, Admin › Integraciones › Frame.io «Conectado», Reglas (6)). Nota del merge: quitar un archivo con «Editar detalles» deja `frameio_archivos.asset_id` en null pero la fila sigue con su tarea; las píldoras y los movimientos van por tarea, así que no hace falta guarda nueva. Después del ship: correr `supabase/manual/0121_reloj_frameio.sql` y ver el primer archivo real de DiDi enlazarse por nombre.
**2026-12-15 Píldoras VISTAS en pantalla con una tarea de prueba (Pedro «Use a test task»):** tarea PRUEBAFRAMEIO creada por SQL ya en Masters in progress (sin avisos, oculta al portal), link a una pila vieja de DiDi en Frame.io. «Revisar ahora» guardó su fila (Fase 1.1- Master DiDi, 7 comentarios, versión 3) y la tarjeta mostró «Cliente». Con VoBo = «Necesita cambios» (puesto por SQL) la tarjeta y la cabecera mostraron «Cliente · Necesita cambios». Arreglos que salieron de la prueba: un link `/view/` a una pila daba 422 «not a file» (86bdb3f, ahora se reintenta como pila) y el link Frame.io pegado a las píldoras (371eead, mismo renglón con espacio; visto en la preview). Datos de prueba BORRADOS: 1 fila frameio_archivos, la tarea y su familia; brief «LT Relatable - January» de vuelta a 8 tareas. npm test en 371eead: lib 1671/0, plan-pdf 44/0, prisma 990/0, formatos 797/0, db 1346/0, import 93/0, sync 45/0. Sin probar: mover columnas por un cambio real de campo (D5), avisos en vivo.
**2026-12-15 Píldoras (6c) construidas (1b8ff4f + 5cdd4a6):** etiqueta del cliente + su estado en la tarjeta de Diseño y en la cabecera de la tarea (una sola pieza, `pildoras-frameio.tsx`; una sola lectura, `frameio-pildoras.ts`). Se configuran en Reglas › «Etiquetas en la tarjeta de Diseño», en la misma lista `reglas` (sin cambio de base). DiDi guardado: Fase 1- Master → «Interno» + Status; Fase 1.1- Master DiDi → «Cliente» + VoBo de DiDi. Varias piezas: gana la etiqueta de más abajo; junto van los estados distintos (máx. 3). test-lib 1671/0 (12 nuevas), npm test exit 0, tsc/eslint 0, build 0. **No visto en pantalla:** ninguna tarea de DiDi está fuera de WiP y no moví trabajo real para probar.
**2026-12-15 Opción 1 de Pedro (c08ff2c):** la revisión ya no recorre toda la cuenta (DiDi: 2943 elementos vistos en 45 s sin terminar); lee sólo carpetas pegadas en tareas (+3 subcarpetas), archivos pegados y los ya guardados. Lo nuevo fuera de esas carpetas se enlaza por NOMBRE al llegar su aviso (sólo en vivo). Probado en la preview: «Revisar ahora» terminó en segundos, revisado_at puesto, sin error. Pedro: ninguna tarea se ha trabajado aún en Frame.io (0 enlaces es lo esperado). Los nombres de Greenlight ya llevan la versión (`…_IDEAA_FB_V1_JAN27_RN`, arreglo de la otra sesión, main c812a0c): casan con Frame.io si Diseño sube con el nombre de Greenlight; revisar con el primer archivo real.
**2026-12-15 Conectado** en la preview con designs@runna.com.mx (Pedro pasó ese usuario a «Adobe sign-in» en Frame.io › Profile; antes daba 401). Campos reales de DiDi (leídos de la API): Fase del Proyecto = «1- Master» · «1.1- Master DiDi» · «2- Adaptaciones»; Listo entrega FINAL = switch; Status = «Revisión interna» · «Cambios» · «Aprobado»; VoBo de DiDi = «Necesita cambios» · «Listo cambios» · «Aprobado» · «Re grabación»; Aprobado por líder = Viri · Mike · D Arte · Lau; además Alpha Channel, File Type, Keywords, Transcript. **Reglas guardadas** (4): Fase 1- Master → Masters; Fase 1.1- Master DiDi → Masters; Fase 2- Adaptaciones → Greenlit for adaptations; Listo entrega FINAL prendido → Ready for Hub.
**Especificación de Pedro (captura del tablero, 2026-12-15):** Masters in progress: Diseño ve el modo lectura de Creativo con Rünna tools y pega el link de Frame.io en la tarea. La tarjeta lleva píldora 1 por «Fase de proyecto»: Master → «Interno», Master DiDi → «Cliente»; píldora 2 = el valor de «Status» o «VoBo DiDi». Greenlit for adaptations: llega cuando Frame.io lee «adaptaciones»; Slack al lead de arte y al especialista de Diseño de la tarea. Ready for Hub: llega con «listo entrega final»; aviso a admins y Admin Jr. (Supuesto por confirmar: píldora 2 = Status mientras es «Interno», VoBo de DiDi cuando es «Cliente».)
**2026-12-14:** FRAMEIO_TOKEN_KEY en Vercel Production+Preview (Sensitive), visto por nombre. 0121 APLICADA en vivo con OK de Pedro («saved, apply 0121»): 6 tablas, RLS prendido, anon/authenticated sin lectura (consulta a information_schema + has_table_privilege). Rama empujada (4d77ace). Falta: supabase/manual/0121_reloj_frameio.sql, sólo después de «ship it».
**Hecho 2026-12-14:** 6a + 6b construidos (efe3837) y arreglados tras las dos revisiones (código: Sonnet; seguridad: Opus). Cambios de la revisión: fila de espera de avisos (`frameio_pendientes`) con UN trabajo a la vez por cuenta (`drenando_hasta`), en vez de una lectura por aviso; lo barato primero (nombre/pila/carpeta) y campos+comentarios sólo si se enlaza; un archivo que se vuelve pila hereda su fila; falla de Frame.io ≠ «no existe» (sólo un 404 marca borrado); mover ANTES de guardar campos (si la base falla, se reintenta); bitácora del cliente sobrevive a desconectar (`client_id`, `conexion_id` set null); id del aviso = hash(hora firmada + cuerpo); cuenta desconocida y firma mala = mismo 401; el reloj va por cuenta con tope de 4 min, nuevas primero, y sólo marca «revisado» si terminó sin fallas; «Revisar ahora» corre después de contestar; mensajes del regreso de Adobe por CÓDIGO (texto fijo); otra cuenta en el mismo cliente → «Desconéctala primero»; «Volver a entrar» renueva el login; select_multi se guarda como lista; nombres con NFC y sólo extensiones conocidas. **Avisos (webhooks) sólo al sitio en vivo:** la preview está detrás del candado de Vercel; desde la preview se prueba con «Revisar ahora» y el reloj en vivo pide los avisos que falten.
**No arreglo (a propósito):** PKCE + redirect_uri en el canje (sin confirmar en los docs de Adobe que la credencial Web App los acepte; ya hay state de un solo uso + client secret); revocar el token en Adobe al desconectar (endpoint sin confirmar); `frameio_archivos` con llave (conexión, archivo) (los ids de Frame.io son únicos y cada cuenta va a un solo cliente; todas las lecturas filtran por conexión); ligas cortas f.io/… y /share/ no enlazan solas (no dicen la carpeta); comentarios resueltos (el paso 7 los cuenta de la bitácora).
**Decidido (Pedro 2026-12-14):** P1 nombres + caja de link (el archivo cuyo nombre = nombre de la pieza, sin mayúsculas ni extensión, se enlaza solo; los demás por el link de la tarea). P2 la tarjeta se mueve cuando CUALQUIER pieza llega al valor (columna = la más avanzada que tenga alguna pieza). P3 en los DOS sentidos (si el campo se apaga, la tarjeta regresa). Para que «Mover a» a mano no se deshaga sola: Frame.io mueve sólo cuando un campo CAMBIA (evento o la revisión de cada hora que encuentra un valor nuevo), nunca por volver a revisar un valor que no cambió.
**Hechos (2026-12-14, vistos):** credencial OAuth Web App lista (ver nota del paso 6 abajo; FRAMEIO_CLIENT_SECRET en Vercel Production+Preview, comprobado por nombre con la API de Vercel). En Frame.io: proyectos Card y Préstamos › carpetas Estáticos / Videos / «z Otros assets» › UNA CARPETA POR PAQUETE («iPhone MSI Agnes - December») › un archivo por pieza, con pila de versiones (V2, V3). Nombres de archivo con la fórmula de Greenlight pero NO idénticos: Frame.io `CMIPHONEMSI_4x5_STOCK_STATIC_IDEAA1_FB_V1_DEC26_RN.png` vs Greenlight `…_4X5_…_IDEAA_…` (sin extensión, mayúsculas). Campos por archivo: «# Brief:» = nombre del paquete, «# Slide» = número (31-34), Fase del Proyecto «1.1- Master DiDi», Status «Aprobado», Comment Count, Listo entrega FINAL (switch), VoBo de DiDi. En Greenlight: 0 de 23 tareas tienen link de Frame.io; 44 piezas (assets).
**Plan (recomendado, falta OK de Pedro en P1-P3):**
- 6a Conexión: «Conectar Frame.io» en Admin › Integraciones (Master/admin). /api/frameio/conectar → Adobe IMS → /api/frameio/callback; tokens CIFRADOS (AES-GCM como slack-cifrado, llave FRAMEIO_TOKEN_KEY) y renovados con el refresh token. La cuenta de Frame.io se ata a un cliente (DiDi). Lee las opciones de cada campo (`field_options`).
- 6b Enlace pieza ↔ archivo + datos: tabla de archivos de Frame.io (file id, pieza/tarea, campos, comentarios, versión) + bitácora de eventos (comentario creado/resuelto/reabierto, versión nueva, campo cambiado) desde el día 1 (opción 1 de Pedro). Webhook /api/frameio/webhook con firma HMAC (secreto guardado cifrado) + revisión cada hora (pg_cron como 0084) que corrige lo perdido.
- 6c Tablero de Diseño: píldoras (Fase · Status/VoBo) en la tarjeta y por pieza en la tarea; mover columnas 4 y 5 con la MISMA función que «Mover a» (mismos Slack), regla en los ajustes del cliente (qué valor de qué campo = qué columna), DiDi por defecto: Fase de adaptaciones → col. 4, «Listo entrega FINAL» prendido → col. 5.
**DONE (pruebas):** D1 npm test (lib + db con la migración) exit 0 · tsc 0 · eslint 0 · next build 0. D2 preview `feat/frameio`: «Conectar Frame.io» con designs@runna.com.mx deja la conexión guardada (fila en la base, token cifrado, no legible). D3 la preview lista los campos de DiDi con sus opciones reales. D4 un cambio de campo en un archivo de prueba de Frame.io queda guardado con «Revisar ahora» en la preview (fila en frameio_archivos) y la píldora cambia en la tarjeta; el aviso (webhook, fila en la bitácora) se prueba ya en vivo. D5 «Listo entrega FINAL» en la pieza de prueba mueve su tarea de prueba a col. 5 (y regresa con «Mover a»). D6 revisión de seguridad (Opus) sin bloqueantes.
**No hago:** la pantalla de score de Diseño (paso 7); escribir en Frame.io (sólo leer); Custom Actions.

## ✅ 2026-12-15 — Autoguardado sin conflicto falso + «Meses Sin Intereses» — EN VIVO (main cf97fab, «Ship it» de Pedro; ROLLBACK dpl_3dUycGpCa6friNVxAG9V8a2T5kbN = main aa72356; sin migración) (rama `fix/autoguardado-msi`, worktree ../greenlight-autoguardado)
Equipo: «si te tardas tantito en seguir escribiendo y se guarda… lo toma como un cambio de otra persona» y «Meses Sin Intereses… siempre me dice que mejor corregir a Meses sin Intereses». Las dos eran ciertas.
- [x] `lib/cola-guardado.ts`: un guardado a la vez; el siguiente sale con la base nueva (planos, estáticos, encabezado y Copies usan el mismo hook)
- [x] Ortografía: no propone cambios que toquen términos de marca (DiDi: Meses Sin Intereses, MSI, DiDi Card, DiDi, CASHBACK; otros clientes: su marca)
- [x] Pruebas: npm test 9 suites (test-lib 1660/0); lógica vieja con servidor lento reproduce «Ahora dice: Per», la cola nueva 8/8
- [x] Preview: escribir «Per», pausa, «sonaje de frente», pausa, « emocionado» → sin aviso; la base guarda el texto completo
- [ ] Sin probar en pantalla: «Meses Sin Intereses» al enviar a revisión (la prueba del filtro sí pasa)

## ✅ 2026-12-15 — Editar los detalles de una tarea — EN VIVO (main f6fda0c, «Ship it» de Pedro; ROLLBACK dpl_7yEjgnhvRBzv25aL3oq1ncnCZ4Nz = main 66cba7e; 0123 APLICADA) (rama `feat/editar-tarea`, worktree ../greenlight-editar)
Pedro: Admin y Master cambian Tipo de contenido, Canales, Tamaños (+ Marca, Género, Formato) con pastillas; X quita, «+ Agregar» enseña sólo lo que falta. Respuestas: 1 opción 1 (cada clic guarda) · 2 sí Marca/Género/Formato · 3 Video↔Imagen↔Copies sólo sin contenido; aviso «cambia el lead si hace falta» al entrar/salir de Real Person · 4 Duraciones siguen igual (todo el equipo).
- [x] 0123 `rpc_editar_detalles` (una transacción; nunca borra un archivo con trabajo; aborta si las duraciones cambiaron en medio)
- [x] `editarDetalles` (sólo master/admin, no Admin Jr; listas del cliente; candado de contenido; Género/Formato no rehacen archivos)
- [x] `editor-detalles.tsx` en la pestaña Detalles asset (Modo Edición)
- [x] Pruebas: npm test 9 suites (test-db 1334/0, test-lib 1644/0); revisión Opus: sin bloqueos, 12 opcionales (11 aplicados)
- [x] Pedro, opción 2: en una tarea Completada/Publicada/Entregada, quitar archivos pide confirmación con la lista de nombres («Sí, quitar»). (Hoy ningún archivo guarda «entregado»: el estado vive en la tarea.)
- [x] 0123 APLICADA en vivo 2026-12-15 (Pedro: «Yes, apply it»); sólo service_role la ejecuta (revisado)
- [x] Probado en la preview como Master con la tarea de prueba Z9 (brief PRUEBA-EDITAR, ya en Papelera): agregar TikTok → un archivo FBTT; quitar Facebook; X en el último canal → cambiar por Google (…_GG_V1…); RP Video → aviso del lead; Images sin canal válido → aviso; Images con guion escrito → bloqueado. Arreglado en la prueba: la pastilla nueva tardaba ~4 s (setD dentro de la transición) y el aviso sin archivos ahora dice qué canal va con cada tamaño (cce1374).
- [ ] Sin probar en pantalla: la caja «¿Quitar estos archivos?» en una tarea Completada (el clasificador de seguridad no dejó picar «quitar» en una tarea real). Prueba sin riesgo: APHEATER, Modo Edición, X en 16:9, «Cancelar».
- [ ] Al mezclar feat/frameio: `frameio_archivos` liga archivos por nombre; editar/quitar un archivo la desliga. Que la guarda cuente una liga de Frame.io como trabajo.
- Aceptado: de Copies a video, los archivos nacen en V1 con el código de la tarea (no hay archivo de dónde copiar la versión del sheet).

## ✅ 2026-12-15 — La Versión del sheet / Nuevo brief llega al nombre del archivo — EN VIVO (main c812a0c, dpl_Sdy2es4rpNU4sgmXFDKnrpn5Z4rc; ROLLBACK dpl_9fSVtL95r7KocYB6bMNqq8d5Y78E = main e4e2dd7; 0122 APLICADA) (rama `fix/version-hoja`, worktree ../greenlight-version)
Pedro: «En el Excel esta idea está marcada como V3, pero en greenlight sale como V1» (H2 SLIDEBARCREDITLINE3MSI, fila 7). Opción 1 elegida.
- [x] import-lote escribe `numeroVersion(Versión)` (antes `version: 1`)
- [x] Nuevo brief manda `tasks[].version`; 0122 `rpc_crear_brief` la escribe (sin campo → 1)
- [x] 0122 `rpc_set_duraciones`: lo nuevo copia la versión; la guarda lee asset_versions, no `version > 1`
- [x] 0122 parte 3: corrige H2 (ensayo en vivo con RAISE: V1 → V3, deshecho)
- [x] Pruebas: npm test, 9 suites en verde (test-db 1314/0, test-import 98/0, test-lib 1622/0); tsc y eslint limpios
- [x] «ship it» (Pedro, 2026-12-15): 0122 aplicada con `migrate.mjs --only 20261215120001`; H2 en la base = `…_TT_V3_JAN27_RN` (sólo 1 archivo cambió); main → c812a0c
- [ ] Sin probar en pantalla: una sync o un Nuevo brief con V2+ (la próxima tarea real que traiga versión lo enseña)

## ✅ 2026-12-14 — Referencias con nombre («Imagen 1: liga») — EN VIVO (main e795250, dpl_6Z1tBQwx47EVgiTEbT6AfzourYdt; ROLLBACK dpl_1Xz5ABiS8vRej73tWBuYhQWTLY4X = main c73c095) (rama `fix/referencias-etiquetas`, worktree ../greenlight-referencias, sin migración)
Pedro: «some tasks have several references links and they are not being pulled. it shows empty». La sync SÍ traía las ligas (staged_rows + ideas.trend completas); `parseReferencias` sólo contaba un renglón que era SÓLO la liga, y DiDi escribe «Referencia 1: liga / Imagen 1: liga». 3 tareas abiertas afectadas (CMCOMBOIPHONE ×2, SLIDEBARCREDITLINE3MSI). Fix: el texto antes de la liga es su nombre; la tarea enseña «Referencias» como lista corta de ligas con nombre (idea de Pedro: un botón por liga amontonaba); la nota de H.Ü.E va una vez si todas dicen lo mismo; hue-writer sin ligas repetidas. Revisor (sonnet): 1 serio (")" de la liga) + 3 menores, arreglados. npm test 0, build 0, tsc 0, eslint 0. Preview + vivo: CMCOMBOIPHONE = Referencia 1 · Imagen 1 · Imagen 2; la otra = Referencia 1 · Video para Imagen; SLIDEBAR = 2; APCORKBOARD (liga sola) igual; consola sin errores.
- [x] «Ship it live» de Pedro 2026-12-14.
- [x] Pedro: «hide the hue tool tip it just takes space» → sin la nota de H.Ü.E bajo las ligas (la página ya no lee la caché de lecturas; H.Ü.E sigue leyendo al guardar/escribir). «ship it live as soon as its ready»: main 4d31dc8, dpl_Es9x8vzaymzUvespAmRibBgJNk2K; ROLLBACK dpl_9hs8Cm6KJWoSNSRStF8TgrptZXjB (main f18ff9e). npm test 0; vivo: Referencia 1 · Video para Imagen, sin nota, consola limpia.
- Sin revisar en pantalla: la vista compacta en Plan de Rodaje (no hay ningún plan creado todavía).
- Visto en la hoja (no es bug): APREDFLAG, APHEATER, APCOLDWEATHER, APMAINTENANCEFEE tienen Referencias vacía en el sheet; el TikTok de APREDFLAG está en «Comentarios Leads».

## ✅ 2026-12-14 — Filtros en Producción y Diseño — EN VIVO (main ca9d783, dpl_EtPZ81c7B3UGpuhPE1PVz4amvZ8w; ROLLBACK dpl_ABiTEePzuAMfms1ib77viD1NU1jz = main 56754f2) (rama `feat/filtros-tableros`, worktree ../greenlight-filtros, sin migración)
Pedro: «both produccion and design tableros are missing the filters». ca9d783: la barra de Creativo (persona · brief/paquete · plataforma · marca) pasa a src/components/board/filtros-tablero.tsx y la usan los tres; persona = todos los de la tarjeta (las 3 áreas); los loaders traen las pestañas del cliente (tarjeta-data.ts). npm test 0, build 0, tsc 0, eslint 0.
- [x] Preview como Master: Diseño con 4 filtros (persona Galilea → 2 de 17; paquete LT Relatable → 6 de 17, las AP*; Limpiar vuelve a 17); Producción con los 4 (marca Préstamos → 4 de 11 = base: 4 Préstamos + 7 Card en video Real); consola sin errores.
- [x] «Ship it» de Pedro 2026-12-14: en vivo los 3 tableros con sus 4 filtros; consola sin errores.

## ✅ 2026-12-14 — Tarjetas iguales en los 3 tableros — EN VIVO (main 1d4a0f1, dpl_CftMDPfofJcXEKm4v9ZQ6xDTZdJU; ROLLBACK dpl_GLLs4rN9p411Tz9ajjuAViLvtdJL = main a7a9854) (rama `feat/tarjetas-iguales`, worktree ../greenlight-tarjetas, sin migración)
Pedro (capturas): en Producción/Diseño la tarjeta no traía REAL/NORMAL, # archivos, canales ni «Revisa:». Hecho en 2d438d5: piezas compartidas (src/components/board/tarjeta-partes.tsx) usadas por Creativo, Producción y Diseño; los loaders de Producción/Diseño leen tamaños, revisor del cliente, opciones (admin/master) y si es DiDi (src/lib/tarjeta-data.ts). Cada tablero conserva lo suyo (plan, filmación, Frame.io, Mover a, sus fechas); quitada la línea «Brief 11/12 · …» (Creativo no la tiene).
- [x] npm test exit 0 (lib 1584/0, db 1295/0), tsc 0, eslint 0, build 0
- [x] Preview como Master con tareas reales (APCORKBOARD, CMCARDBENEFITS): Producción, Diseño y Creativo enseñan lo mismo; consola sin errores. Sólo mirar, nada cambiado.
- [x] Pedro 2026-12-14 (pregunta con opciones): en WiP de Producción y Diseño la tarjeta se ABRE (sólo lectura) y se ASIGNA; el revisor del cliente sólo se lee («Revisa: Sin revisor» como texto). 84b24ea + 1d4a0f1. npm test 0, build 0. Preview: en WiP de Diseño «Sin revisor» es texto y «Asignar personas de Diseño» sigue siendo botón; en Creativo «Cambiar revisor» sigue siendo botón; consola sin errores.
- [x] «Ship it» de Pedro 2026-12-14: main a7a9854 → 1d4a0f1, Ready en greenlight.runna.agency; revisado en vivo (Diseño con tarjetas nuevas y «Sin revisor» como texto en WiP; Producción carga; consola sin errores).

## 📝 2026-12-11 — Paquete de cambios de Pedro (5 capturas): Tablero de Diseño, Fechas clave, fechas en tableros, revisor por paquete, Exportar talentos (PLAN, sin código, espera OK de Pedro)
Capturas en el chat del 2026-12-11. Código leído en main en vivo (origin/main 23e59ab; la carpeta principal va 31 commits atrás, no se toca). Siguiente migración libre: 0117 (revisar todas las ramas antes de nombrar).
Orden (cada paso sale aparte con su «ship it»):
1. [~] Exportar Pool de Talentos a Excel: rama `feat/exportar-talentos` (worktree ../greenlight-exportar-talentos), commit a809ede, EN PREVIEW. Sin exceljs (8 avisos de seguridad, 2 altos, 50 MB): .xlsx armado a mano con fflate. Toda la base sin filtros; fechas como fecha; ligas validadas; texto que empieza con = + - @ protegido; fotos 112 px con tope 40 s / 3.5 MB y aviso si faltan. Sin migración.
   - [x] D1 test-lib 1466/0 (bloque nuevo de 36 casos); npm test exit 0; tsc 0; eslint 0; next build exit 0
   - [x] D2 archivo de muestra abierto en Numbers: fotos en su fila, fechas 20/04/1996, ligas, encabezado completo
   - [x] D3 en la preview como Master (alias greenlight-git-feat-exportar-talentos-…): 200 en 3.9 s, 122 KB, 42 filas (41 + encabezado), 40 fotos = base (41 talentos, 40 con foto), 0 omitidas, no-store; botón «Exportando…» → «Excel descargado: pool-de-talentos_2026-12-11.xlsx»; consola sin errores
   - [x] D4 «ship it» de Pedro (2026-12-11): main 23e59ab → a809ede; dpl_95MPVyWxGTFnCB1sA8coDRcC5Vdm READY, production, alias greenlight.runna.agency; ruta sin sesión → 307 /login. **Para volver:** dpl_AcbqWKkR6L4QrhNzp213wVECFNd5 (main 23e59ab). En vivo con la sesión de Pedro (Master): 200 en 2.6 s, 122 KB, 42 filas, 40 fotos, 20 ligas, 0 omitidas = base.
   - No hecho a propósito: registro de quién exportó (sugerencia del revisor; no se pidió); exportar sólo lo filtrado.
   - Sin probar: abrir el archivo descargado en Microsoft Excel (no está instalado; sí en Numbers); sesión de lead con acceso a talentos.
   Next Step: paso 2.
2. [~] Asignar revisor por paquete en Briefs: `paquetes.revisor_cliente_id` + pone `ideas.revisor_cliente_id` en todas las tareas del paquete (y en las que entren después). Lista = usuarios del cliente del brief (`usuariosCliente`). DECIDIDO (Pedro 2026-12-11): admins usan el botón del paquete EN CUALQUIER MOMENTO (no sólo Con Cliente / En cambios como en 0099).
   Rama `feat/revisor-paquete` (worktree ../greenlight-revisor-paquete), commit 7e79b71, migración 0117 (20261211120001) SIN APLICAR.
   - [x] D1 npm test exit 0 (lib 1482/0, db 1231/0 con 29 casos de 0117); tsc 0; eslint 0; next build exit 0
   - [x] D2 revisión (Sonnet x2, Opus seguridad): arreglados candado en la base (revisor activo del cliente, tareas sólo de ese cliente, trigger invoker + mismo cliente), reaplicar al mismo revisor, lectura aparte (sin 0117 los paquetes no desaparecen), lista completa sólo a admin/master, mensaje de Admin Jr, nombre accesible, useId, sin usuarios = apagado
   - [x] D3 ensayo en vivo con RAISE: 3 columnas, 2 funciones, trigger, anon/authenticated sin permiso, service_role sí; deshecho (0 columnas después)
   - [x] D4 0117 APLICADA 2026-12-11 con el OK de Pedro («Apply, skip the test»): `migrate.mjs --only 20261211120001 --project-ref ybbrpqzbedaxsmotgtkh`; en la base 3 columnas, 2 funciones, trigger, anon/authenticated sin permiso, service_role sí, registro en produccion._migrations. Prueba con clic SALTADA por decisión de Pedro (la base no tiene briefs); el primer brief real de DiDi es la prueba en vivo.
   - [x] D5 «ship it» de Pedro 2026-12-11: main a809ede → 7e79b71; dpl_8ap4H1vzJ2dqtqWWxoVwGPcA6jcF READY, production, alias greenlight.runna.agency; /didi/briefs carga en vivo (vacío, sin errores de consola). **Para volver:** dpl_95MPVyWxGTFnCB1sA8coDRcC5Vdm (main a809ede; la 0117 sólo agrega, puede quedarse).
   - No hecho a propósito: aviso en vivo al cambiar `paquetes` (los cambios en tareas sí avisan); `for share` en el trigger (ventana mínima); revisor del paquete dado de baja se ve como «Asignar revisor».
   Next Step: paso 3 (Fechas clave). Primer brief real de DiDi = prueba en vivo del botón.
3. [x] EN VIVO 2026-12-11. CONSTRUIDO 2026-12-11, rama feat/fechas-clave f8861a0 (worktree ../greenlight-fechas-clave), empujada a preview. Migración 0118 escrita; ENSAYO en vivo OK 2026-12-11 (DO+RAISE: todo corrió hasta ENSAYO_0118_OK; después tabla null, 0 funciones, 0 triggers = nada quedó). APLICADA en vivo 2026-12-11 con OK de Pedro («Apply 0118»): tabla con RLS y 0 filas, 3 funciones, 2 triggers, anon/authenticated sin acceso, service_role ejecuta, registro _migrations 1. Pruebas: npm test exit 0 (db 1275/0, lib 1511/0), tsc 0, eslint 0 en lo cambiado, build 0. Dos revisores: 1 bloqueante arreglado (el candado de la caja «Fecha» usaba otra regla que la base: ahora hubDelPaquete = Hub más tardío entre flujos CON tareas vivas, igual en base, pantalla y ponerFechaPaquete); también: trigger escucha track y brief_id, on conflict, paquetes en orden, Admin Jr bloqueado en ponerFechaPaquete, «No cambiaste ninguna fecha». PROBADO en la preview 2026-12-11 como Master con el brief de prueba «PRUEBA fechas clave» (creado por SQL con rpc_crear_brief, sin asignados = sin Slack; 2 paquetes: PRUEBA Mixto Real+Normal, PRUEBA Solo Normal): Agregar fechas guarda 4 filas; Mixto = Hub Real 2027-01-10, Solo Normal = Hub Normal 2027-01-03; caja Fecha readOnly + «Entrega en Hub»; Ver fechas clave de un paquete mueve sólo ése (01-07) y lo marca a mano; el pop up del brief muestra «Varía entre paquetes» y el aviso rojo; guardar sólo guiones cambia guiones en los 2 y deja cada Hub; marca a mano se quita; consola sin errores. Con la cuenta lead: botones ocultos y sólo ve sus 2 tareas Normal. No probado: lead viendo el pop up de sólo lectura con fechas ya puestas; Admin Jr. ETIQUETAS CON CUENTA REGRESIVA (Pedro 2026-12-11, «Option 1»: dónde se ven las fechas): misma rama, commits 56814ed + 54b3c8b + 96baac0. «Guiones · en 4 días» gris, «hoy/mañana/en 2 días» ámbar, «N días tarde» rojo, sólo con la etapa abierta (etapaAbierta: guiones hasta En revisión; handover Normal/imagen hasta Entregado, video Real hasta Enviar a diseño; Masters/Adaptaciones/Hub hasta Entregado, el paso 5 les dará señal propia). En: tablero Creativo (Normal guiones+handover, Real guiones), tablero Producción (handover), página de la tarea (las 5, la siguiente marcada; sólo equipo), card del brief (siguiente por flujo bajo cada paquete), Mi trabajo (siguiente). Probado en la preview: tablero, Producción, tarea y card del brief con el brief de prueba; consola sin errores. NO probado: Mi trabajo (Master no tiene tareas asignadas; asignar mandaría Slack). npm test 0, lint 0, build 0; revisor: 2 bloqueantes arreglados (Masters/Hub rojos para siempre; Fecha a mano sin candado si falla la lectura). EN VIVO 2026-12-11 con «Ship it» de Pedro: main 96baac0 (fast-forward desde 7e79b71), deploy dpl_DfYrDYG7mDuWQJNY6cjEi9gxdANJ Ready con alias greenlight.runna.agency; revisado en vivo (Briefs con etiquetas). ROLLBACK: dpl_8ap4H1vzJ2dqtqWWxoVwGPcA6jcF (main 7e79b71). Pedro 2026-12-11 (override, capturas): botón «Fechas clave» que abre todas + sólo la más cercana al lado, en la tarea y en el card del brief; etiquetas sin partirse. Hecho en feat/fechas-clave 73ba1ad + 6b7e905, en la PREVIEW (revisado a ~726 px: card del brief en una línea por paquete; el botón de la tarea abre las 5). EN VIVO 2026-12-11 con «Ship it» de Pedro: main 6b7e905 (fast-forward desde 96baac0), deploy dpl_ACy7zpnmjqwLMCeHYn5N1XeLGor7 Ready con alias greenlight.runna.agency; revisado en vivo (card del brief con botón + fecha más cercana por paquete; en la tarea el botón abre las 5; consola sin errores). ROLLBACK: dpl_DfYrDYG7mDuWQJNY6cjEi9gxdANJ (main 96baac0). Brief de prueba «PRUEBA fechas clave» mandado a la Papelera 2026-12-11 con OK de Pedro («Yes, trash it»), con el botón de la app (aviso «Brief borrado — con todas sus tareas.», sin Slack; Briefs de DiDi vacío después). Pendiente: reset-blank-slate.mjs: clasificar fechas_clave (se BORRA). Paso 4 casi absorbido: falta sólo el tablero de Diseño (paso 5). Reset script: clasificar fechas_clave (se BORRA). Sin arreglar a propósito: una división desactivada deja sus fechas invisibles en el pop up; pop up abierto mientras otro admin guarda pisa lo suyo.
   Fechas clave: tabla por paquete × división con 5 fechas (guiones, handover, masters, adaptaciones, hub). Pop up «Agregar fechas» del brief (una columna por división del cliente; DiDi Real y Normal) guarda en todos sus paquetes, abre lleno y avisa si un paquete fue editado a mano. «Ver fechas clave» por paquete. Cada tarea lee la fila de su división. `paquetes.fecha_entrega` = Hub de Real si el paquete tiene alguna tarea Real, si no Normal; se mantiene solo (portal, «días tarde»). La caja «Fecha» sigue como hoy y cambia el Hub que manda. Edita Master y admin.
4. [x] HECHO dentro de los pasos 3 y 5 (Creativo y Producción en 96baac0, Diseño en ec9d645, todo en vivo 2026-12-11). Fechas en tarjetas: Creativo bajo responsables (división sin Producción: guiones + handover; división que entra a Producción: sólo guiones); Producción: Filmación igual + handover.
5. [x] EN VIVO 2026-12-11 con «Ship it» de Pedro: main ec9d645 (fast-forward desde 6b7e905), deploy dpl_qsUxupVaQ5xTVpNgFBzHpgPgMLJg Ready con alias greenlight.runna.agency; revisado en vivo como Master (tablero Diseño con interruptor de 3, Producción y Briefs cargan, consola sin errores). ROLLBACK: dpl_ACy7zpnmjqwLMCeHYn5N1XeLGor7 (main 6b7e905; 0119 puede quedarse, el código viejo no la lee). Claim de Supabase liberado. CONSTRUIDO 2026-12-11 (Pedro «Option 1»: copiar el molde de Producción), rama feat/tablero-diseno (worktree ../greenlight-diseno), commits 18709ea + ec9d645, empujada a preview. Migración 0119 (20261211180001) APLICADA en vivo 2026-12-11 con OK de Pedro («Apply 0119»): `migrate.mjs --only 20261211180001 --project-ref ybbrpqzbedaxsmotgtkh`; en la base 3 columnas diseno_etapa*, asignaciones_diseno con RLS y 0 filas, 4 triggers, anon/authenticated sin acceso, service_role ejecuta rpc_set_asignados_diseno, live_ideas_stmt con diseno_etapa, registro en _migrations 1. Preview ec9d645 READY (alias greenlight-git-feat-tablero-diseno-pedros-projects-c43384db.vercel.app). ENSAYO en vivo OK 2026-12-11 (DO+RAISE hasta ENSAYO_0119_OK; después sin tabla ni función; las 2 columnas diseno_aprobado_* son de 0076). Hecho: ideas.diseno_etapa (masters/adaptaciones/hub) + asignaciones_diseno + rpc_set_asignados_diseno + live_ideas_stmt; tablero con arrastrar y «Mover a» (adelante: lead/admin o asignado; atrás: sólo lead/admin; WiP no se mueve); Slack col. 4 → Diseño de la tarea (sin lead: leads de la rama), col. 5 → admins + master + Admin Jr; Ready for Hub sale a los 7 días desde lo más reciente entre llegada y último Greenlit; interruptor Creativo | Producción | Diseño; la rama Diseño siempre ve su tablero; Diseño abre la tarea en Modo Lectura + Rünna tools y pega el link de Frame.io; Diseño ya no sale en selectores de Creativo ni crea briefs/importa la hoja (como Producción); Mi trabajo con sección Diseño; fechas Masters/Adaptaciones/Hub cierran con las columnas de Diseño (antes al Entregar); reset: asignaciones_diseno + fechas_clave se borran. Pruebas: npm test exit 0 (lib 1584/0, db 1295/0), tsc 0, eslint 0, build 0. Revisor (Opus): 3 bloqueantes; 2 arreglados (Diseño creaba briefs; tarjeta pegada tras fallo), 1 no aplica (0 tareas vivas con gente de Diseño en listas de Creativo, consulta 2026-12-11); además Ready for Hub tras re-Greenlit. En vivo hay 0 tareas Greenlit. ORDEN DE DEPLOY: aplicar 0119 ANTES del código (sin 0119 el código nuevo rompe Briefs/tarea/Producción). La preview usa la base en vivo: no se puede probar hasta aplicar 0119. PROBADO en la preview 2026-12-11 como Master con el brief de prueba «PRUEBA diseño» (rpc_crear_brief sin asignados + status Greenlit por SQL con lead_override; Greenlit no avisa): interruptor Creativo | Producción | Diseño; tarjeta en Ideas/Content Greenlit con Masters/Adaptaciones/Hub; arrastrar a Masters guarda diseno_etapa=masters (por Runna Advertising, status sigue delivered, 0 avisos); «Mover a» la regresa a Greenlit; en Greenlit for adaptations (puesto por SQL para no mandar Slack) la etiqueta Masters desaparece; consola sin errores. Brief de prueba a la Papelera con el botón de la app (0 avisos). Sin probar: Slack real de col. 4/5, vista de especialista de Diseño, link de Frame.io desde una cuenta de Diseño. Sin hacer a propósito: prueba del update condicional de moverDiseno; menú de Diseño sin recortar (ve Prisma/Sync como Creativo).
   Plan original: Tablero de Diseño (5 columnas): WiP (sólo lectura, asignar especialista de Diseño), Ideas/Content Greenlit (Normal aprobado + Real con «Enviar a diseño»; imágenes Real entran directo al aprobarse), Masters in progress, Greenlit for adaptations, Ready for Hub (sale a los 7 días). Etapa de Diseño guardada en la tarea; Diseño mueve libre de la col. 2 en adelante. Gente de Diseño abre la tarea en Modo Lectura + Rünna tools + link de Frame.io. Slack: col. 4 → lead de Diseño + especialista; col. 5 → admins + Admin Jr. Fechas: masters, adaptaciones, hub.
6. [ ] Frame.io: pill 1 de «Fase de proyecto» (Masters → Interno, Masters DiDi → Cliente), pill 2 de «status» / «VoBo DiDi»; «adaptaciones» → col. 4, «listo entrega final» → col. 5 (reemplaza la nota del 2026-12-10 «sólo aprobado por cliente mueve»). Nombres de campos y valores = ajustes de cada cliente. BLOQUEADO: Pedro crea el proyecto en Adobe Developer Console (Server-to-Server) + un link real de Frame.io de una tarea de prueba.
   **Visto en Frame.io 2026-12-14 (sesión de Pedro, sólo lectura):** cuenta «Rünna x DiDi» en next.frame.io (V4), plan Team (página Plan), proyectos Card y Préstamos. Settings › Integrations › Webhooks (Beta) existe y deja crear («No Webhooks Yet» + «New Webhook»). Campos propios (Settings › Fields, creados 2026-09-30 por Runna Advertising, todos en All Projects): «Fase del Proyecto» (single select), «VoBo de DiDi» (single select), «Aprobado por líder» (single select), «Listo entrega FINAL» (TOGGLE, no un valor de select), «# Brief:» (texto), «# Slide» (número), «Nombre del Proyecto» (texto, oculto) + el «Status» de Frame.io (single select). Las opciones de cada select NO se vieron (el panel no las enseña; «Edit» no se abrió para no tocar nada): leerlas por la API (`field_options`) al conectar. Developer Console pide su propio inicio de sesión (Google bloqueado en el panel: entrar con correo). Dueño (Owner) de Frame.io = designs@runna.com.mx («Runna Advertising»); 15 usuarios (tope del plan Team = 15). Developer Console con esa misma cuenta: org «designs-runna.com.mx», rol System Administrator, 0 proyectos; pide aceptar los nuevos Developer Terms of Use (los acepta Pedro, no Claude; Pedro dijo que ya los aceptó, 2026-12-14).
   **HECHO 2026-12-14 (OK de Pedro «Yes, create it»):** Adobe Developer Console, org designs-runna.com.mx (cuenta designs@runna.com.mx), proyecto «Greenlight» (id 4566206088345816491), status In Development. Frame.io API + credencial OAuth Web App (id 1080491). Server-to-Server salía GRIS (sin Admin Console). Client ID (no secreto): 8f7469c7f7af47d4a7b7dcf8f15fc5ab. Scopes: openid, additional_info.roles, offline_access, profile, email. Redirect URI: https://greenlight.runna.agency/api/frameio/callback. Patrones: el de en vivo + https://greenlight-git-feat-frameio-pedros-projects-c43384db\.vercel\.app/api/frameio/callback (rama a usar: feat/frameio). Ojo: un patrón con regex `[a-z0-9-]+` hizo que Save no hiciera nada, sin error; la lista con coma SÍ funciona. Beta users: designs@runna.com.mx (1/25). Client Secret: NO leído por Claude; Pedro lo pega en Vercel como FRAMEIO_CLIENT_SECRET (Production + Preview, Sensitive). Sin comprobar: si «In Development» basta para usarlo siempre o hay que pedir «Push to production».
   **Idea del head de Diseño (2 chats de ChatGPT del 2026-05-25, leídos 2026-12-14):** score por diseñador con datos de Frame.io: comentarios recibidos por asset y promedio por brief (lo principal), versiones por asset, rondas, % de comentarios resueltos; justo = separar por tipo de pieza y contar el comentario al diseñador del asset, no a quien comenta. Él lo pensaba con Make + Google Sheets + nomenclatura de archivos; también Custom Actions (botones en Frame.io). NO estaba en el plan del paso 6. Encaja con Performance › Evaluación (hoy sólo Creativo: rondas por tarea, cambios por ronda, ciclo; src/lib/evaluacion.ts). DECIDIDO (Pedro 2026-12-14, «Option 1»): el mismo webhook del paso 6 se suscribe desde el día 1 a comment.created / comment.completed / file.versioned y guarda conteos por tarea; la pantalla de score de Diseño sería un paso 7. Sin comprobar: que esos eventos lleguen con nuestra cuenta; separar comentarios del equipo vs del cliente; contar comentarios viejos por la API.

## 📝 2026-12-10 — Frame.io ↔ Greenlight: pills de estado en la tarjeta + mover la tarea cuando el cliente aprueba (PLANEANDO, sin código)
Hoy NO hay conexión: `ideas.entrega_url` sólo guarda el texto del link (grep de api.frame / FRAMEIO_ vacío). Hechos de la API en tasks/research.md (2026-12-10).
**Decidido (Pedro 2026-12-10):**
- Pills en la tarjeta con el estado de Frame.io (Revisión interna, En desarrollo, En aprobación de cliente…); sólo «aprobado por cliente» mueve la tarea.
- Opción 3: webhooks de Frame.io (`metadata.value.updated`) + revisión cada hora que corrige lo que se perdió.
- ~~Frame.io aparece en Products de Adobe Admin Console~~ CORREGIDO 2026-12-14: la Admin Console de «Rünna Advertising» sólo tiene Creative Cloud Pro, Acrobat Studio y Complimentary Membership (captura de Pedro). Pedro cree que Frame.io se paga aparte. Sin Admin Console no hay server-to-server: el camino es OAuth de usuario (alguien conecta Frame.io una vez desde Greenlight). Falta confirmar en Frame.io: versión (next.frame.io = V4), plan y dueño.
- Plan Team. La página de precios no menciona la API (2026-12-10, leída): se confirma al agregar «Frame.io API» en Adobe Developer Console.
**Por defecto (regla multi-cliente):** cuál estado cuenta como «aprobado» y los nombres de las pills son ajustes de cada cliente; el movimiento pasa por la misma regla que «Aprobar» del portal (`rpc_client_approve`), no por un camino aparte.
**Falta de Pedro:** (P3) ¿quién pone «Aprobado» en Frame.io, el cliente o el equipo? (la página de precios dice que los clientes revisan sin cuenta: ven y comentan); (P4) un link real de una tarea de prueba; credenciales server-to-server en Adobe Developer Console (él las crea; nunca pegarlas en el chat).
**Ojo:** feat/clientes-a-medida sigue con migraciones (F5–F9): tomar el número de migración siguiente al construir, no antes.
Next Step: Pedro crea el proyecto en Adobe Developer Console y dice si «Frame.io API» aparece con Server-to-Server.

## 🔨 2026-12-10 — Arreglos de la prueba del brief falso de Quiksilver (rama `feat/clientes-a-medida`, CON migración 0116 SIN aplicar)
Pedro: "fix the must fix… legals… leave it as a warning but let it through once they get added it locks back… fix the cosmetic ones… task order 1st by delivery date if any and if not A1 to A17".
Next Step: HÜE por cliente EN VIVO (main 9c671ea, dpl_BzaD9dbKVMC7tvH6VSVM85cabCca; rollback dpl_7rXDFF4wChVhRRvrnxrwHGXBjRCF). Logo + nombre + franja del cliente y pestañas (Mi trabajo, Performance › Workload) en preview: «ship it» de Pedro → fast-forward main. Después: F5 acceso por cliente (cada quien ve sólo sus clientes).
Commits: 416fa17 (merge fix/anio-del-mes), 43dedb6, e435078, ee84a22. Prueba común: npm test 9/9 (lib 1384, db 1199).
DONE:
- [x] D1 Año del mes (merge de `fix/anio-del-mes`). Prueba: preview Quiksilver mes JAN → `WETSUIT_9X16_15-30S_ILLUS_VIDEO_TT_JAN27_RN`.
- [x] D2 Lead: un lead por tarea. Prueba: test-db 0116 (lead=1, especialista no, lead_id ajeno no marca); ensayo en vivo con rollback: lead=1, nada quedó.
- [x] D3 Paquete (Brief Name o título, fecha de hoy CDMX). Prueba: test-db 0116 (2 tareas en «Social Enero», mismo día+clave = mismo paquete); ensayo en vivo paquete=1. Nota: dos briefs del mismo día salen en UN card (es la regla brief = cliente + fecha).
- [x] D4 Legal con aviso si el cliente no tiene legales. Prueba: preview WETSUIT muestra el aviso y «Empezar»; DiDi sin aviso. Lecturas fallidas exigen la cortinilla (revisión).
- [x] D5 Vista previa con código. Prueba: test-lib + preview (ILLUS, no ILUSTRACIN).
- [x] D6 «Animado»: fuera de DiDi, pastilla = Formato y tipo = «Video» (tarea, portal, tablero, briefs). Prueba: preview WETSUIT «Video · Ilustración»; tablero Quiksilver «Video»; DiDi «Video animado»/«persona real» y «Animado».
- [x] D7 Orden. Prueba: test-lib (A1,A2,A9,A10,A17; paquetes por fecha); preview Briefs 1/17 SURFDAY … 17/17 PRODUCT02, flechas 3/17 en WETSUIT, portal A1→A17.
- [x] D8 Logo portal. Prueba: preview portal con <img alt="Quiksilver">.
- [x] D9 Textos de Ajustes. Prueba: preview Admin › Clientes › Quiksilver.
- No hago: elegir paquete por tarea; F5. Pendiente: QS-JAN (17 tareas ya creadas) sigue sin paquete ni lead (se crearon antes de 0116).

## 🔨 2026-12-09 — Círculos con iniciales o foto del equipo (rama `feat/avatares`, worktree ../greenlight-avatares, sale de main e107477, CON migración 0115 + bucket)
Decisión de Pedro (2026-12-09): opción 2, iniciales y foto. Iniciales = primera letra de las dos primeras palabras (Enrique Díaz → ED). Foto la sube cada quien en Mi perfil; sin foto, iniciales.
Next Step: ver las iniciales en la preview de la rama (con sesión de Pedro); luego «ship it» → aplicar 0115 + crear bucket → probar foto en vivo → fast-forward a main.
DONE:
- [x] D1 Un solo círculo (`PersonaAvatar`) con foto o iniciales sobre el color, nombre al pasar el mouse, corona chica para lead. Prueba: test-lib 1334/0 (8 casos de `inicialesDe`, 6 de la liga).
- [x] D2 Tarjetas del tablero Creativo: círculos encimados, lead primero. Prueba: preview de la rama de la otra sesión (trae 29c8beb + sus arreglos), /didi/tablero a 1440: 15 tarjetas con grupo «Asignados» (VH (lead) + GA, etc.), consola sin errores. Producción no visto.
- [~] D3 Visto en la preview: menú de cuenta (PD), Equipo (AJ, CQ, RA con su anillo), Mi perfil (PD + «Subir foto»). NO visto: Actividad, Carga, Entregas, Evaluación, la tarea.
- Pedro pidió en la otra sesión: nombre con el tooltip de la app (el `title` no sale en todos los navegadores) y lead encima. Lo hizo esa sesión en persona-avatar.tsx (12c0c23, rama claude/asignados-por-area-3f890a). Por eso las dos ramas salen JUNTAS: primero feat/avatares, luego la otra. main avanzó a fb38cde (F4, 0114 aplicada): rebase antes de mezclar (toca test-db/test-lib).
- [x] D4 0115 (era 0114; feat/clientes-a-medida ya usa 0114): `track_members.foto_path` con CHECK de carpeta propia + `persona_id` en la línea de Actividad. Prueba: test:db 1176/0 con 5 casos nuevos. SIN aplicar. Bucket `greenlight-equipo` sólo en setup-storage.mjs, SIN crear.
- [ ] D5 Mi perfil: subir / cambiar / quitar foto (JPG/PNG/WEBP, sin GPS, 256 px, tope 4 MB). La foto sale por `/api/equipo/foto/<id>` sólo al equipo activo. Prueba: necesita 0115 + bucket (la preview usa la base en vivo).
- [x] D6 npm test exit 0 · tsc 0 · eslint 0 · next build exit 0; 3 revisiones (código, seguridad Opus, accesibilidad): 0 críticos, arreglados 15 (corona tapada y su contraste, +N en Entregas, aria-label del botón Asignar, duplicados, layout no cae por las fotos, catch en Mi perfil, img que falla antes de hidratar, DROP IF EXISTS, equipo activo en ruta y mapa, sin sesión no hay mapa, foto borrada al borrar persona, tope 4 MB, caché 1 día, input `hidden`, anillo del Equipo).
## Review
- NO arreglado: Admin Jr ve los botones de foto (el candado los bloquea con mensaje genérico); «Quitar foto» sin confirmar (se vuelve a subir); el mapa de fotos se lee en cada refresh (una consulta chica); fotos huérfanas si se cae el servidor entre subir y borrar la vieja (nadie las ve); onChange del color guarda en cada paso al arrastrar (ya era así).
No hago: el Master subiendo fotos de otros; fotos de clientes o marcas; Admin Jr no puede subir la suya (su candado de sólo lectura).

## 🔨 2026-12-09 — Rol Admin Jr: ve todo como admin, no cambia nada (rama `feat/admin-jr`, worktree ../greenlight-admin-jr, sale de main 741b007, CON migración 0113)
Decisiones de Pedro (2026-12-09): opción 1 (un candado en la puerta, no botón por botón); sí entra a Admin (sólo ver); NO corre la IA (HÜE, Prisma, Gemini); SÍ exporta PDF; lo nombra un admin O el Master.
- [x] 0113: valor `admin_jr` en produccion.app_role (sólo nace el valor; NO aplicada)
- [x] Candado en el fetch de supabaseAdmin() (src/lib/solo-lectura.ts + solo-lectura-reglas.ts): toda escritura de Admin Jr → 403 con mensaje; marca del proxy + identidad
- [x] Candado propio en IA (lib/ia.ts, los 16 `new Anthropic(`), Gemini, Slack, correo; alta del login con el único cliente sin candado
- [x] Pantallas: identidad = admin para ver + `soloLectura`; tarea, tablero Creativo y Producción, plan de rodaje, briefs, portal, Entregas, Clientes, Sync, Admin y Ajustes del cliente sin botones de cambiar; aviso arriba en toda la app
- [x] Equipo: «Admin Jr» en el selector; lo pone un admin (no está en ROLES_SOLO_MASTER); global sin track
- [x] Pruebas: npm test exit 0 (lib 1293/0, db 1148/0 con 0113, prisma 990/0, formatos 797/0); tsc 0; eslint 0; next build exit 0
- [x] Revisión de seguridad (Opus): sin bloqueantes; sus opcionales hechos en 3a390b5 (prueba del candado entero, lista de RPC de lectura revisada sola contra las `stable`, ligas sólo POST en buckets greenlight-, una respuesta por request). npm test exit 0 (lib 1312/0, db 1166/0), tsc 0, build exit 0
- [x] 0113 APLICADA en vivo 2026-12-09 con el OK de Pedro («Yes, add it»): `migrate.mjs --only 20261209120003`; la base lista admin_jr y el registro lo tiene; 0 personas con el rol
- [ ] Probar en la preview con una cuenta de prueba como Admin Jr (no puede ser la del Master)
- [x] Rebase sobre main 19cbf53 (trae 0112; terminos_en_uso en la lista de lectura)
- [ ] «ship it»
- Sin hacer a propósito: Pool de Talentos sin esconder botones (sólo entra si el Master le prende el acceso; el servidor rechaza); Admin Jr no recibe los avisos de admins (la base los manda a admin/lead)

## 🔨 2026-12-07 — Clientes a medida: cada cliente con sus divisiones, equipo, listas, fórmula de nombre y reglas (rama `feat/clientes-a-medida`, worktree ../greenlight-clientes, sale de main ae4e3a1)
Next Step: D-F2c PASÓ en la preview 2026-12-09 como Master (Runna Advertising): /didi/briefs/nuevo da el mismo texto, los mismos 11 ejemplos y, con Real+Card+GG/FB/TT+5 tamaños+15-30s+WOMAN+RP Video, los mismos 8 nombres de archivo que en vivo (Normal también igual); /quiksilver/briefs/nuevo muestra el aviso; consola sin errores. No se guardó ningún brief. → «ship it» de Pedro para main.

**Decisiones de Pedro (2026-12-07):** ajustes por cliente EN LA BASE; las listas (marcas, plataformas, tamaños…) se preguntan en el onboarding de cliente nuevo; lo contesta un admin/Master de Rünna en Admin › Clientes y se puede editar después; Real/Normal es sólo de DiDi: cada cliente define sus propias divisiones (0, 1, 2 o más); equipo elegido por cliente; la fórmula del nombre de archivo se pregunta en el onboarding; briefs entran por «Nuevo brief», con la opción de conectar un Google Sheet por cliente; zona horaria México por defecto; reglas de marca y legales también en el onboarding. «No todos los clientes son iguales» (PEDRO_OVERRIDE en lessons.md).

**Mapa (2026-12-07):** `track` (real/normal) vive en 6 tablas (ideas, assets NOT NULL; briefs, staged_rows, vocab_terms, track_members), 5-6 funciones de la base (fan_out_task_notification 0061, rpc_crear_brief 0031, rpc_responder_cambio 0086, rpc_set_duraciones 0031, rpc_stage_row 0004, quizá rpc_notificar_brief), la vista board_tasks (0058) y 62 archivos de `src`. El nombre de archivo depende de `naming_kind` (sale del Tipo de Asset), no del track. Producción sólo recibe Real en video (`esRealParaProduccion`) → por cliente será «esta división entra a Producción».

**Modelo nuevo:**
- `divisiones` (id, client_id, nombre, slug, orden, activa, entra_produccion, token_archivo, legacy_track). DiDi = Real (legacy 'real', entra a Producción, token REAL) y Normal (legacy 'normal'). Un cliente sin divisiones no tiene filas.
- `cliente_ajustes` (client_id PK, prefijo_brief, zona_horaria, formula_nombre jsonb, usa_hoja, onboarding_completo).
- `cliente_equipo` (client_id, member_id, division_id null = todo el cliente, es_lead). DiDi se llena desde track_members.track/tracks/es_lead.
- `vocab_terms` + client_id y division_id (null = todas); `size_platform_validity` + client_id y marca_id (null = todas las marcas). DiDi se llena con sus listas actuales (vocab.ts + brand.ts).
- briefs, ideas, assets, staged_rows + `division_id` (nullable), lleno desde track para DiDi; ideas.track y assets.track dejan de ser obligatorios (sólo afloja).
- Las columnas `track` se quedan hasta que nadie las lea; se borran en un deploy APARTE al final.

**Decisiones de Pedro, equipo y acceso (2026-12-07, las 4 recomendadas):** (1) un cliente sin equipo sólo lo ven admin/Master; (2) una persona puede estar en varios clientes y ser lead o especialista del cliente entero o de una división; (3) una cuenta nueva del equipo no entra a ningún cliente hasta que un admin la agrega (adiós DEFAULT_TRACK «normal»); (4) un usuario cliente ve todas las divisiones de su empresa.

**Reglas de construcción (de la revisión del plan, 2026-12-07):**
- Llaves: `divisiones` unique(client_id, slug); `token_archivo` y códigos de vocab `^[A-Z0-9]+$`; `cliente_equipo` con id propio + índice único sobre (client_id, member_id, coalesce(division_id, cero)); `vocab_terms` cambia unique(set, code[, track]) por índice único (coalesce(client_id), set, code, coalesce(division_id)); `size_platform_validity` pierde su PK compuesta → id + índice único con coalesce. `legacy_track` usa el enum `track`. `prefijo_brief` `^[A-Z0-9]{2,8}$`, sin unicidad (el código ya es único por cliente).
- Forma de `formula_nombre` se fija en F1 (lista ordenada de piezas: naming, tamano, duracion, genero, formato_o_division, media, idea, plataforma, version, mes, firma) para que F4 no la reescriba.
- Relleno de DiDi desde la BASE (vocab_terms y track_members de producción), no desde las constantes de TS; si la base y vocab.ts/brand.ts no coinciden, se le enseña a Pedro antes de aplicar. Conteos antes/después como prueba.
- Entre F1 y F5: un trigger mantiene `division_id` = la división de DiDi que corresponde al `track` en filas nuevas, y otro mantiene `cliente_equipo` al día con los cambios a track_members de DiDi (tracks vacío = su track de casa, igual que 0059). Doble escritura hasta F9.
- Ninguna fila de un cliente nuevo nace con `track` nulo hasta que la vista board_tasks y las 5-6 funciones lo toleren (auditoría en F2, antes de crear la primera tarea sin track).
- Tablas nuevas con RLS: lectura para el equipo (como track_members), escritura sólo service role (las acciones ya pasan por el gate de admin).
- Cada `create or replace` parte de la versión MÁS nueva de la función (rpc_responder_cambio = 0086, fan_out = 0061, rpc_crear_brief = 0031).
- Producción: `entra_produccion` Y video (naming_kind ≠ static), con prueba de que un estático Real de DiDi sigue fuera. Prueba «dorada» de nombres de archivo de DiDi (Real video, Real estático, Normal) antes y después de F4.
- Un cliente con 1 división: se oculta el selector pero se guarda su division_id. Una división desactivada se esconde y nunca se borra; sus tareas se quedan.
- F5 prueba por superficie: para cada persona de DiDi, mismas tareas visibles, mismos avisos (fan-out en `begin … rollback`), mismo derecho a asignar, mismo alcance en Workload/Buscar/Mi trabajo/Entregas/Performance.
- F9 sólo después de un periodo tranquilo en vivo y con el OK de Pedro.

**Fases (cada una: preview → «ship it» → en vivo; DiDi idéntico en cada una):**
- [x] F1 Cimientos (0109) — APLICADA en vivo 2026-12-07 con el «Ship it» de Pedro (`migrate.mjs --only 20261207120001`). Comprobado en la base: divisiones Real:true, Normal:false; 2 filas de ajustes (DiDi DIDI/hoja/onboarding; Quiksilver vacío); equipo 8; tamaños 3; 0 ideas/assets/vocab sin división o cliente; 0 triggers apagados; última edición de idea sigue en 2026-12-04 (no se movió). Ensayo con RAISE de una edición normal (idea `set track=track`, lead `set role=role`): sin error, división y equipo iguales. Sin código nuevo en Vercel (nada lee las tablas). **Para volver:** quitar los triggers `*_division_desde_track`, `track_members_equipo_didi`, `clients_crea_ajustes`; borrar las tablas nuevas y las columnas division_id; restaurar `vocab_terms_set_code_track_key unique (set, code, track)` y quitar `marcas_id_client_key` (todo lo nuevo es agregado; nada viejo se borró).
  - Revisión Opus (seguridad) + Sonnet (lógica): 7 serios arreglados — el puente pisaba un division_id escrito a propósito; una fila podía llevar la división de otro cliente (ahora FK compuesta en briefs/staged_rows/vocab_terms/cliente_tamanos y revisión en el trigger de ideas/assets); el equipo copiaba inactivos, otros roles y rama Producción (ahora = puedeSerLead/puedeSerEspecialista de roles.ts); el relleno pisaba ajustes editados y lo podía correr service_role (ahora sólo llena lo vacío y nadie más lo corre); el relleno movía updated_at y recalculaba nombres de archivo (ahora con los triggers de usuario apagados); DiDi se busca por sus divisiones, no por el slug; índices en todos los division_id.
  - Pruebas: test:db 1055/0 (bloque 0109: contrato cliente_tamanos = brand.ts, equipo = roles.ts con inactivo/Producción/admin, puente con división explícita, división ajena rechazada 23503, llave única 23505, relleno sin mover updated_at). Además arreglada la prueba vieja de 0108 («5 talentos se rechazan» fallaba desde el 2026-12-04: ahora 12 pasan, 13 no).
  - Ensayo en la base en vivo con RAISE (deshecho; `to_regclass('produccion.divisiones')` = null después): 4/4 briefs, 16/16 ideas, 28/28 assets, 16/16 filas del sync con división; equipo de DiDi 7 personas / 8 lugares = roles.ts; updated_at y nombres de archivo sin cambio; triggers encendidos al final.
  - No probado: que las pruebas nuevas fallen con la versión vieja de la migración (no se guardó).
- [ ] F2 Nuevo brief y crear brief leen las listas, divisiones, prefijo y tabla tamaño↔plataforma del cliente (rpc_crear_brief escribe division_id). El selector Real/Normal se vuelve el selector de divisiones del cliente (oculto si tiene 0 o 1). PRIMERO: los lectores de vocab_terms (briefs/nuevo/actions.ts:102, import-lote.ts:187) filtran por cliente, antes de que exista una lista de otro cliente. Decidido (Pedro 2026-12-08, opción 1): gana lo que el formulario enseña hoy — 10-15s y 20-30s entran a la lista de DiDi en la base y 1.91:1 se queda guardado pero escondido (`active=false`).
  **Plan F2:**
  - 0110: `divisiones.descripcion` (DiDi = los textos de TRACK_HINT); `cliente_ajustes.ejemplos jsonb` (textos grises de ejemplo; DiDi = PLACEHOLDER de vocab.ts, otros clientes ven ejemplos neutros); duraciones de DiDi 10-15S y 20-30S + orden 1..6 igual a vocab.ts; 1.91X1 `active=false`; rpc_crear_brief (desde 0031) recibe `division_id`, lo guarda en el brief y en cada idea/asset, rechaza una división de otro cliente o que no corresponde al track, y rechaza un brief sin track (antes caía en 'real' en silencio = entraba a Producción).
  - `src/lib/cliente-formulario.ts` (server-only): UN lector de divisiones activas, listas activas del cliente (división o todas), marcas activas, tabla tamaño↔plataforma, plataformas con regla, prefijo y ejemplos. Lo usan la página y `crearBrief` (misma fuente → mismas reglas).
  - `isAllowed`/`combosDeTarjeta`/`nombresDeTarjeta`/`construirTarea` reciben las reglas como parámetro OBLIGATORIO; el import del sheet (sólo DiDi hasta F8) pasa `REGLAS_DIDI` de brand.ts de forma explícita. Los dos lectores de vocab_terms filtran por cliente.
  - Formulario: el selector «¿Real o Normal?» sale de las divisiones del cliente (se oculta con 0 o 1); chips y ejemplos del cliente; código del brief = prefijo-MES[-DIVISIÓN].
  - Un cliente sin Real/Normal (Quiksilver) todavía NO crea briefs: la página dice qué le falta (listas → F3, equipo → F5) y el servidor lo rechaza. Quitarlo es parte de F5, cuando el alcance deje de leer `track`. (Alternativas descartadas: marcar sus filas como 'normal' — los leads de DiDi Normal las verían; aflojar `track` ya — auditoría de 62 archivos que es de F5/F6.)
  - D-F2a test:db: listas de DiDi leídas como las lee el lector = vocab.ts (marcas, plataformas, tipos y formatos por división, tamaños, duraciones, géneros, en orden); descripciones = TRACK_HINT; ejemplos = PLACEHOLDER; rpc_crear_brief guarda division_id en brief/ideas/assets, rechaza división ajena, división que no corresponde al track y brief sin track; payload viejo (sin division_id) sigue funcionando.
  - D-F2b test-lib: combos con la tabla de la base = combos con brand.ts para DiDi; una tabla distinta da combos distintos.
  - D-F2c preview como Master: `/didi/briefs/nuevo` igual que en vivo (mismas pastillas, mismo selector, mismo código); `/quiksilver/briefs/nuevo` enseña qué le falta.
  - No hago en F2: equipo por cliente en el picker (F5), editar listas (F3).
  - **Estado 2026-12-08:** construido en la rama (sin push). test-lib 1223/0 · test-db 1097/0 (bloque 0110 + permisos) · tsc 0 · eslint 0 · next build OK. Ensayo de 0110 en la base en vivo con RAISE (deshecho; columna nueva ausente después): duraciones de DiDi 10-15s…50-60s en el orden del formulario, tamaños sin 1.91:1, descripciones = TRACK_HINT, 8 ejemplos, brief nuevo con división Real en brief/idea/asset, el payload del código EN VIVO (sin division_id) sigue funcionando, updated_at de las demás ideas sin cambio.
  - Revisión: Opus (seguridad) 1 hallazgo, Sonnet (lógica/UI) 11. Arreglados: el relleno buscaba a DiDi con `limit 1` (ahora truena si dos clientes tienen Real/Normal, con prueba); el RPC aceptaba una división desactivada; plataforma repetida en las pastillas; la página tronaba si fallaba la lectura de ajustes; desempate del orden de divisiones; etiquetas para lector de pantalla en el selector y en el aviso. No era real: el orden de las listas (en vivo ya es 1..N en cada lista y test-db lo compara). Anotados sin arreglar: el código del brief usa el slug de la división (nada lo edita hasta F3: F3 debe impedir cambiar el slug de una división con briefs); cambiar de división no limpia Tamaño/Género/Duración/Plataforma (igual que antes; en DiDi son de todas); `crearBrief` vuelve a leer marcas (1 consulta).
  - Fuera de F2, para Pedro: `mesToken = MES + "26"` está fijo en intake-crear/actions → en enero 2027 los nombres de archivo saldrían «JAN26».
  - F8: el import del sheet y staged-card.tsx siguen con las listas y reglas de DiDi (sólo DiDi tiene hoja).
- [ ] F3 Onboarding en Admin › Clientes: «Nuevo cliente» pregunta marcas, divisiones, equipo, plataformas, tamaños y su tabla, tipos, formatos, duraciones, géneros, prefijo, zona horaria, fórmula de nombre, reglas de marca (→ hue_instructions del cliente/marca), legales (→ snippets de la marca), hoja sí/no. «Editar ajustes» para cambiarlo después.
  **Hallazgos (2026-12-09, antes de planear):** marcas ya se editan por cliente (Admin › Marcas), legales = snippets con client_id/marca_id (Admin › Biblioteca), reglas de marca = hue_instructions con client_id/marca_id (HÜE Hub). Falta pantalla para: divisiones, listas (tipo, formato por división; tamaño, duración, género, plataforma), tabla tamaño↔plataforma (cliente_tamanos), plataformas con regla, prefijo, zona horaria, ejemplos, fórmula, hoja, equipo. El Tipo de Asset decide video/estático con `namingKindForTipo` fijo de DiDi (filename.ts:57) → un cliente nuevo necesita guardar «video o imagen» por tipo (vocab_terms.meta). Quiksilver NO podrá crear briefs al terminar F3: `track` sigue obligatorio hasta F5.
  **Decidido (Pedro 2026-12-09, las 3 recomendadas):** (1) UNA página de ajustes por cliente: «Nuevo cliente» crea la empresa y abre su página; crear y editar son la misma pantalla, con una lista de lo que falta arriba. (2) El equipo se elige ya en F3; se guarda y manda a partir de F5; el de DiDi se ve sólo de lectura (lo sigue llenando Admin › Equipo por el trigger de 0109). (3) Reglas de marca y legales: contador + botón que abre el HÜE Hub / la Biblioteca filtrados a ese cliente (sin editores duplicados).
  **Plan F3:**
  - Ruta `src/app/(app)/admin/clientes/[slug]/page.tsx` (server; `params` es Promise; puerta `canAdmin(getViewAs())` como /admin). Liga «Ajustes» en cada empresa de Admin › Clientes; «Nuevo cliente» manda a la página de la empresa nueva.
  - Puerta de acciones: `soloAdmin()` en `admin/gate.ts` (getCurrentUser + canAdmin, la misma de clientes-actions, que pasa a usarla: una sola copia).
  - `src/lib/ajustes-cliente.ts` (puro, probado en test-lib): `codigoDesdeEtiqueta` (sin acentos, mayúsculas, «:»→«X», sólo A-Z0-9.-; si choca: sufijo 2,3…), `slugDivision` (único por cliente), `lineas` (pegar una por renglón: recorta, quita vacías y repetidas sin importar mayúsculas), `prefijoValido` (^[A-Z0-9]{2,8}$), `ZONAS` (México, Tijuana, Cancún, Bogotá, Lima, Santiago, Buenos Aires, Madrid, Los Ángeles, Nueva York; la guardada aunque no esté en la lista), `PIEZAS` (las 11 de 0109: naming, tamano, duracion, genero, formato, media, idea, plataforma, version, mes, firma, con nombre y ejemplo), `ejemploNombre(piezas)` (DiDi → `NOMBRE_9X16_15-30S_WOMAN_REAL_VIDEO_IDEAA1_FB_V1_AUG26_RN`), `normalizarTabla` (sólo tamaños y plataformas que existen; quita vacíos), `pendientes(datos)` → lista de lo que falta.
  - Lo que falta para «listo» (sólo aviso; `onboarding_completo` no se toca porque nada lo lee): ≥1 marca activa, prefijo, ≥1 tipo de asset (cada uno con video/imagen), ≥1 tamaño, ≥1 plataforma, fórmula, ≥1 lead en el equipo. Opcional: divisiones (0 vale), formato, duración, género, tabla de tamaños, hoja.
  - `src/lib/ajustes-cliente-db.ts` (server-only): un lector de todo lo de un cliente (empresa, ajustes, divisiones TODAS con su conteo de briefs, términos TODOS por lista, marcas, tablas, equipo con nombres, personas que pueden entrar (activas, rol lead/creative, no rama Producción), conteo de reglas HÜE y legales del cliente y sus marcas).
  - `src/app/(app)/admin/ajustes-cliente-actions.ts`: cada acción pasa la puerta, confirma que la fila es de ESE cliente, y revalida la página y `/{slug}/briefs/nuevo`. Generales (prefijo, zona, hoja, 8 ejemplos), divisiones (crear con nombre+descripción+«entra a Producción», editar nombre/descripción/Producción, activar/desactivar, ordenar), términos (agregar pegando renglones, por división o para todas; cambiar etiqueta; tipo: video/imagen; activar/desactivar; ordenar), tabla de tamaños (base y por marca; plataformas con regla), fórmula (piezas en orden), equipo (agregar persona con división o todo el cliente y lead sí/no, cambiar lead, quitar). DiDi: equipo sólo lectura (lo rechaza el servidor).
  - Nada se borra: divisiones y términos se desactivan (las tareas guardan sus códigos). El código y la lista de un término y el slug de una división no cambian nunca (los guardan tareas y el código del brief) → el arreglo pendiente de F2 queda resuelto.
  - Una etiqueta de TAMAÑO no se cambia (la tabla de tamaños la usa como llave): se desactiva y se agrega otra. Las demás etiquetas sí (las tareas guardan el código).
  - 0111: (a) `_rellenar_didi_0111()` llena `meta.media` de los tipos de DiDi = `namingKindForTipo` (Images, Copies → static; los demás → video), sólo donde falte; (b) trigger: slug y legacy_track de una división no cambian, y una división con legacy_track no se desactiva ni cambia «entra a Producción»; (c) trigger: set, code, client_id y division_id de un término no cambian; (d) `rpc_ordenar_vocab(cliente, set, ids[])` y `rpc_ordenar_divisiones(cliente, ids[])`: orden 1..N en una transacción, rechaza ids de otro cliente/lista; sólo service_role.
  - F3 GUARDA video/imagen y la fórmula; los usa F4 (nombres) — F3 no cambia ningún nombre de archivo de DiDi.
  - HÜE Hub y Biblioteca aceptan `?cliente=<id>` y enseñan sólo lo de ese cliente y sus marcas, con «Ver todo» para quitar el filtro (ojo: un doc de marca guarda client_id NULL a propósito; se filtra por marca_id ∈ marcas del cliente).
  - D-F3a test-lib: funciones puras. D-F3b test:db: relleno de media = namingKindForTipo para cada tipo de DiDi; slug/llave fijos (23514/P0001); DiDi Real/Normal no se desactivan; ordenar rechaza ids ajenos; permisos (authenticated no corre las RPC). D-F3c preview como Master: abrir los ajustes de DiDi (todo igual, equipo sólo lectura) y de Quiksilver; agregar y quitar algo en un cliente de prueba (escribe en la base en vivo: preguntarle a Pedro cuál usar ANTES).
  - No hago en F3: que el formulario use video/imagen o la fórmula (F4), que el equipo mande (F5), conectar la hoja (F8), cambiar logo/nombre de la empresa (ya existe en Marcas).
  **Respuestas a la revisión del plan (Sonnet, 12 huecos):**
  - Tabla: llaves = ETIQUETA del tamaño (como 0109 y el formulario), valores = CÓDIGOS de plataforma. Tamaño ausente = abierto (cualquier plataforma); `[]` = ninguna plataforma con regla. En pantalla: por media, cada tamaño con «Sin regla» / «Sólo estas plataformas» + casillas. Tabla base opcional; tabla por marca opcional (se puede quitar).
  - `meta.media` ∈ {"video","static"} (mismas palabras que la tabla). Sólo decide la tabla de tamaños; el «REAL» del nombre de DiDi sigue saliendo de `namingKindForTipo` hasta F4.
  - Términos de un cliente nuevo: `track='both'`, alcance por `division_id`. Sólo las 6 listas; `origen_idea` y `red` no se tocan.
  - Trigger de términos: `set` y `code` nunca cambian; `client_id` y `division_id` sólo pueden pasar de null a un valor (así sigue sirviendo el relleno de 0109).
  - Slug de división: nunca cambia (con o sin briefs). `legacy_track` sólo de null a valor. Una división con `legacy_track` no se desactiva ni cambia «entra a Producción».
  - DiDi = cliente con alguna división con legacy_track (como 0110). Su equipo es sólo lectura (servidor).
  - Archivo real: `formulario-cliente(-db).ts` (no «cliente-formulario»). `soloAdmin()` es nuevo.
  - HÜE Hub es sólo del Master: el contador se ve siempre; el botón sólo si es Master (un admin ve «lo edita el Master en el HÜE Hub»).
  - Filtro `?cliente=`: admin/page.tsx lo lee y lo pasa por AdminShell a Biblioteca y al Cerebro del Hub; se filtra en el navegador con los datos que ya bajan (Biblioteca necesita `client_id` de cada marca; el Hub ya lo trae). Botón «Ver todo».
  - Errores: nombre de división 1–40; etiqueta ≤ 60; ejemplos ≤ 200 cada uno; persona del equipo = activa, rol lead/creative, no rama Producción; mover a alguien de división = quitar y agregar; ordenar manda la lista entera y la RPC rechaza ids ajenos; último en guardar gana (sin control de versiones). `crearCliente` rechaza slugs que chocan con rutas (admin, clientes, entregas, mi-perfil, mi-trabajo, performance, prisma, talentos, workload, api, auth, login, portal, slack).
  - Fórmula: piezas sin repetir, al menos 1; «firma» = RN (F4 lo decide). Pendientes: ≥1 lead en todo el cliente. Hoja: sólo el interruptor (F8 la conecta), con esa nota en pantalla.
  **Estado 2026-12-09:** construido y commiteado en la rama (8dccee2, sin push). npm test 9/9 (test-lib 1258, test-db 1137 con el bloque 0111) · tsc 0 · eslint 0 · next build OK (ruta /admin/clientes/[slug]). Ensayo de 0111 en la base en vivo con RAISE (deshecho; después 0 funciones, 0 triggers, 0 tipos con media): los 12 tipos de DiDi quedan Images/Copies = imagen y el resto video (0 distintos), cambiar slug / apagar Real / cambiar código se rechazan (23514), las 2 RPC existen.
  - Revisión: Sonnet (lógica/UI) 6 serios + 16 menores; Opus (seguridad) 0 serios, 5 mejoras. Arreglados: textos de DiDi no se renombran (su hoja y namingKindForTipo leen el texto); prefijo existente no se vacía y cambiarlo pide confirmación; error de red con aviso; cambiar de marca en la tabla pregunta si hay cambios sin guardar y «plataformas con regla» dice que es de todas las marcas; tabla + plataformas con regla en una sola RPC (`rpc_guardar_tabla`, upsert); plataforma se agrega con su código corto (FB), duplicados con fold y aviso de «ya existe, desactivado»; ordenar pide la lista completa; legacy_track nunca cambia por UPDATE; RPC `security invoker`; cambiarLead revisa activo/rama; cada acción revisa sus argumentos (uuid, tipos, ≤200 renglones); misma persona no en «todo el cliente» y en una división; confirmación al quitar persona o tabla de marca; nombre con la razón (desactivado / rama Producción); tablas apiladas; textos más claros; «Inactiva» escrito; Enter guarda; `scope="col"`. No arreglados: quitar al último lead (ya lo marca «Falta»); 2 consultas extra por acción; filtro ?cliente= sin re-montar.
  - Pendiente para F5 (de seguridad): cuando cliente_equipo mande, quitar o bajar de lead a quien se desactive, cambie de rol o pase a Producción (trigger en track_members o leer contra su estado actual).
  - Después de los arreglos: npm test 9/9 (test-lib 1261, test-db 1147) · tsc 0 · eslint 0 · build OK. Segundo ensayo en vivo (deshecho, 0 funciones después): 12 tipos con media, 0 distintos; guardar la tabla de DiDi por `rpc_guardar_tabla` la deja idéntica; plataformas con regla {GG,FB,TT}.
  - **2026-12-09 «Ship it» de Pedro:** 0111 APLICADA en vivo (comprobado: 6 funciones, 2 triggers activos, tipos de DiDi Images/Copies = static y el resto video, authenticated no corre rpc_guardar_tabla). Rama empujada 03890f7. Preview como Master: /admin/clientes/didi «todas contestadas», textos de DiDi sólo lectura (0 campos de texto), Real/Normal con candado; /admin/clientes/quiksilver «Falta (7)». Cliente de prueba «Prueba Onboarding» creado desde Admin › Clientes (abre su página ~5 s después), «Admin» rechazado como nombre; guardado de punta a punta: prefijo pb1→PB1 + Tijuana, divisiones Surf/Ropa (Ropa apagada y subida), tipos Estático=static/Video=video, tamaños, plataformas FB/TT con su código, géneros (duplicado rechazado, renombrar con Enter, apagar, «ya existe, desactivado»), tabla 9:16 video sólo FB, fórmula sin firma, equipo (lead/creativo, doble nivel rechazado, quitar con confirmación). Base = pantalla en todo. Biblioteca y HÜE Hub con ?cliente= enseñan el aviso «Sólo … de DiDi» y «Ver todo». Cliente de prueba BORRADO (sin briefs; 0 restos; quedan didi y quiksilver).
  - Agregado tras la pregunta de Pedro («¿Quiksilver es su propia marca?» → sí, una marca con su nombre): con UNA sola marca activa, cada tarjeta nueva del Nuevo brief ya la trae puesta (brief-builder.tsx). DiDi (2 marcas) sin cambio. No visto en navegador: ningún cliente con una marca puede crear briefs hasta F5.
  - Decisión de Pedro 2026-12-09: el onboarding de Quiksilver se llena cuando F3 esté EN VIVO (no en la preview).
  - **Quiksilver (Pedro 2026-12-09):** sólo Estáticos y Videos, sólo «Normal» (sin Real), flujo de Creativo como DiDi Normal, SIN Producción (de Creativo pasa a Diseño), portal igual que DiDi; después: Runna Social (aprobar posts, reportes). Propuesta «Quiksilver primero» enviada.
  - **Respuestas de Pedro (2026-12-09):** (1) Diseño es un traspaso REAL, igual que Producción: cuando la tarea queda Greenlit en Creativo, pasa a Diseño. El flujo de Diseño todavía no existe (hay que construirlo; modelo = el tablero de Producción, pasos 1–3 de la rama Producción). (2) Quiksilver: SIN Google Sheet, briefs sólo por Nuevo brief. (3) y (4) listas y equipo: Pedro los llena en la página de ajustes cuando F3 esté en vivo.
  - Consecuencia para el plan: «entra a Producción» por división se generaliza a «después de Creativo pasa a: nada / Producción / Diseño» (DiDi Real video → Producción; DiDi Normal → nada, como hoy; Quiksilver → Diseño). Orden «Quiksilver primero»: onboarding (Pedro) → F5 recortada (quién ve qué por cliente y su equipo) → FD flujo de Diseño (tablero + traspaso al quedar Greenlit) → F4 nombres → F6 textos → F7 HÜE por cliente. Antes de FD: plan con opciones para Pedro (columnas del tablero de Diseño, quién es lead de Diseño, qué ve el cliente).
  - **EN VIVO 2026-12-09** con el «Ship it» de Pedro: main 0ba4d60 (fast-forward), deploy dpl_7LvL2eTubyqewSQHwbZZPwAJ4Wfi Ready en greenlight.runna.agency. Antes: npm test 9/9. Comprobado en vivo: /admin/clientes/quiksilver abre («Falta (6)»: ya tiene marca); /didi/briefs/nuevo sin marca puesta (tiene 2) y los mismos 8 nombres de archivo. **Para volver:** dpl_3jWhR57Ni3axoJ6QWAQLyrpFWJfm (main 077d3f7); 0111 puede quedarse (el código viejo no la lee).
  - **Sugerencias (PEDRO_OVERRIDE 2026-12-09, opción 1 «de otros clientes»):** cada lista ofrece con un clic lo que otros clientes ya usan (activo) y éste no tiene; copia texto, código y video/imagen; «Agregar todas»; texto libre sólo para lo nuevo. `sugerenciasPara` (test-lib 1266), `agregarSugeridos` (vuelve a leer el origen en la base). Rama b68d5c2; preview: Quiksilver ve las 6 listas de DiDi como sugerencias. No probado: el clic de agregar en el navegador (escribiría en los datos reales de Quiksilver que Pedro está llenando); misma ruta que «Agregar», probada de punta a punta.
  - **Sugerencias EN VIVO 2026-12-09** con el «Ship it» de Pedro: main 741b007, deploy dpl_EpU5LkjZMu8AwnJgNaGT5u9qY5if Ready en greenlight.runna.agency; comprobado en vivo: /admin/clientes/quiksilver ofrece 6/12/5/6/4/4 sugerencias en las 6 listas. **Para volver:** dpl_7LvL2eTubyqewSQHwbZZPwAJ4Wfi (main 0ba4d60), sin migración.
  - **Borrar lo que nunca se usó (Pedro 2026-12-09 «yes build the delete button»):** 0112 `_termino_en_uso` (por lista: ideas guardan TEXTO en tipo/tamanos/duracion y CÓDIGO en formato/genero/plataformas; assets guardan códigos; incluye briefs en Papelera; DiDi siempre en uso por su hoja) + `terminos_en_uso(cliente)` + `rpc_borrar_termino` (revisa y borra en la misma transacción; un tamaño sale de la tabla, una plataforma de «con regla»). Bote sólo en lo borrable, con confirmación. Si la consulta falla (0112 sin aplicar) la página sirve sin botes. test-db 1165 (bloque 0112: uso por texto y por archivo, rechazos 23503/22023, DiDi nunca). Ensayo en vivo deshecho: DiDi 44/44 en uso; Quiksilver 13 términos, 0 en uso, 0 briefs. Sin revisión de subagentes (cambio chico; revisado a mano: RPC invoker y sólo service_role, puerta y uuid en la acción).
  - Límite conocido: el borrado no bloquea un brief que se cree en el mismo instante (rpc_crear_brief no bloquea vocab_terms); Quiksilver aún no crea briefs.
  - EN VIVO 2026-12-09 con «Ship it»: 0112 aplicada, main 19cbf53, deploy dpl_nQEtE8quJccxik15fwHT6PXEvTGh (creado a mano, el push no lo armó). Visto en vivo: 14 botes en Quiksilver, 0 en DiDi; ninguno usado. Para volver: dpl_EpU5LkjZMu8AwnJgNaGT5u9qY5if.
  Next Step: Pedro termina el onboarding de Quiksilver → plan de F5 recortada (quién ve qué por cliente) con opciones.
- [x] F4 Fórmula de nombre por cliente: build_filename lee la fórmula del cliente (la de DiDi = la de hoy, letra por letra); espejo en filename.ts + prueba de contrato.
  - **Pedido de Pedro (2026-12-09, «build f4»):** quitó # Idea y Versión de la fórmula de Quiksilver y el brief los seguía pidiendo.
  - D1 Migración 0114: `build_filename_formula(formula text[], …)` arma el nombre pieza por pieza; `set_asset_filename` (partiendo de la versión EN VIVO) usa la fórmula del cliente del brief; sin fórmula guardada = `build_filename` de siempre. DiDi NO cambia: ensayo en vivo con RAISE que recalcula TODOS los nombres de DiDi con su fórmula y cuenta 0 diferencias.
  - D2 `filename.ts`: `buildFilenameFormula` espejo exacto; prueba de contrato TS = SQL con la fórmula de DiDi y con la de Quiksilver.
  - D3 Nuevo brief: lee la fórmula; sin «idea» → # Idea se oculta y se numera solo por orden de tarjeta (A1, A2…), también en el servidor; sin «version» → Versión se oculta y queda V1. Vista previa de nombres con la fórmula.
  - D4 Nombre de archivo repetido dentro del brief se bloquea (sin # Idea dos tarjetas podían dar el mismo nombre; la base no lo impide).
  - D5 La fórmula de DiDi queda fija en Ajustes (sus nombres los lee su hoja).
  - No hago: tipo → video/imagen por `meta.media` para clientes nuevos (hoy sale de la etiqueta: «Images»/«Copies» = imagen); Quiksilver coincide. Anotado para F6/F7.
  - Construido 2026-12-09 (c34bcc7 + arreglos de la revisión Sonnet): editar algo que no es del nombre deja el nombre como estaba (cambiar la fórmula no renombra archivos hechos); sin # Idea, el servidor bloquea un nombre que ya existe en otro brief del cliente (Papelera incluida); SQL limpia la fórmula igual que TS; mes recortado en la vista previa. npm test 9/9 (lib 1337, db 1183). Ensayo en vivo con RAISE: 28/28 archivos de DiDi, 0 cambian sin tocar el nombre y 0 al rehacerlos; nada quedó. Preview: Quiksilver sin # Idea ni Versión, tarjetas A1/A2, nombre SURFDAY_9X16_15-30S_STOCK_VIDEO_TT_DEC26_RN, nombre repetido bloquea «Crear brief»; DiDi igual que antes.
  - Sin probar: el bloqueo de un nombre que ya existe en OTRO brief (Quiksilver aún no tiene archivos; sólo se ve al guardar).
  - EN VIVO 2026-12-09: 0114 aplicada, main fb38cde, deploy dpl_ALEiytFUJBa4DPoHkuZzAmhAtWAx; para volver dpl_5JVCXWL6wWy9ZUaNp33V3sEfpkG5.
  - Next Step: Pedro guarda el primer brief de Quiksilver (comprobar el nombre real en la tarea) → plan de F5 recortada.
- **F5 decidido (Pedro 2026-12-10):** una persona del equipo ve SÓLO los clientes donde la agregan (Ajustes del cliente › Equipo); admin y Master ven todos. Una persona puede estar en varios clientes y ve todos los suyos. Normal/Real siguen siendo equipos de Rünna para todos los clientes; dentro de cada cliente siguen las reglas de hoy (lead ve su equipo, especialista lo asignado). Las pantallas que juntan clientes (Mi trabajo, Workload, Buscar, Entregas, Performance, avisos, Slack) deben separar cada cliente; Pedro pidió sugerencia (color, logo, división).
- [ ] F5 Equipo y permisos por cliente/división: alcance de leads y especialistas, asignación, fan-out de avisos, respuestas de cambio, Workload, búsqueda, Mi trabajo, Entregas, Performance, alta de cuentas (DEFAULT_TRACK). Prueba: para cada persona de DiDi, el alcance viejo = el nuevo. ANTES de que cliente_equipo mande: quitar el trigger track_members_equipo_didi (un lead puede escribir track_members por PostgREST) y editar el equipo sólo por el servidor.
- [ ] F6 Pantallas: el nombre de la división del cliente en lugar de «Real/Normal» (tablero, Briefs, portal, Entregas, Performance, Mi trabajo, Workload, encabezado de tarea, Slack, Admin › Equipo); Producción por `entra_produccion`.
- [ ] F7 H.Ü.E, ortografía y legales por cliente (sin «DiDi» fijo en los prompts; lo de crédito/MSI sólo con las reglas de DiDi); Notion y legales acotados a DiDi; quitar `?? "didi"`; zona horaria del cliente.
- [ ] F8 Google Sheet por cliente (`sheet_sources`): Sincronizar sólo aparece con una hoja conectada; sin hoja de DiDi como respaldo para otros.
- [ ] F9 (deploy aparte, al final) borrar las columnas `track` y el código viejo que ya nadie lee.

**DONE:**
- D1 DiDi idéntico: en cada fase, Nuevo brief, tablero, Briefs, portal y nombres de archivo de DiDi iguales a hoy (pruebas existentes en verde + comparación en la preview).
- D2 Crear un cliente en Admin › Clientes hace las preguntas y se pueden editar después (visto en la preview como Master).
- D3 `/quiksilver/briefs/nuevo` sólo enseña las opciones de Quiksilver, sus divisiones (o ninguna), su equipo, y el código del brief lleva su prefijo (visto en la preview).
- D4 Los nombres de archivo de Quiksilver siguen su fórmula (prueba de contrato TS = base).
- D5 Una persona fuera del equipo de Quiksilver no ve ni recibe sus tareas (prueba en test-lib + base).
- D6 H.Ü.E y ortografía no mencionan DiDi en una tarea de Quiksilver (prueba del prompt armado).
- D7 Sincronizar no aparece para un cliente sin hoja; con hoja lee SU hoja (prueba).
**No hago ahora:** tamaños de Formatos (PSD) por cliente; sync de Notion para otros clientes.

**Verificación:** `npm test` (test-lib, test-db en PGlite) con conteo de pruebas · tsc · eslint · next build · cada migración ensayada en la base con DO…RAISE antes de aplicarla · preview de la rama como Master, DiDi y Quiksilver.

## ✅ 2026-12-04 (5) EN VIVO main 6e7cb24 — PDF: Props y Vestuario se queda en su columna y cede la locación (rama `feat/pdf-props`, worktree ../greenlight-locacion, sale de main 6df2746, SIN migración)
Hecho: «Ship it»; dpl_6VgjjdN8YzGG4Gn7WVM4Af192oyi READY con alias greenlight.runna.agency. Para volver: dpl_HdaDpje4QexwmL9eHk2kq1gzq4L8 (main 1510a2d).
- [x] PEDRO_OVERRIDE (3ª vez, ahora en el PDF): con más de 5 renglones las notas se iban abajo con «Ver abajo» y Props tenía ~85–103 pt. Ahora: locación 25 % que cede hasta 96 pt, talentos y ratio fijos, Props mínimo 130 pt y crece; la lista se queda en la columna salvo más de 30 renglones.
- [x] Las horas del llamado no se parten («12:30 am a» / «1:30 pm»).
**Pruebas:** test-plan-pdf 44/0 (4 nuevas con el caso real CMHOOKDANI: sin «Ver abajo», Props 130 pt, la locación no invade Talentos, 1 hoja) · test-lib 1203/0 · tsc 0 · eslint 0. PDF del caso visto como imagen.
**Sin probar:** «Exportar PDF» en la preview con la tarea real.

## ✅ 2026-12-04 (4) EN VIVO main 1510a2d — Columna de locación más angosta (rama `feat/locacion-angosta`, worktree ../greenlight-locacion, sale de main bc391d1, SIN migración)
Hecho: «Ship it» de Pedro; dpl_HdaDpje4QexwmL9eHk2kq1gzq4L8 READY con alias greenlight.runna.agency; en vivo a 1440: 400/160/99/411, un renglón, cabecera 108 px. Para volver: dpl_bLQx7KccXFYtNg4jeAnqBks8Jr41 (main e5fbf87).
- [x] Pedro: «reduce elegir location like 20%, its just empty space». 20 % tiraba las horas a un 2º renglón (cabecera 108 → 142 px); Pedro eligió la opción 3: 28rem → 25rem y cajas de día y hora con px-1 y gap-1.
**Preview como Master:** 1440 → columnas 400/160/99/411 (antes 448/160/99/363), día y horas en un renglón con 12 px de sobra, cabecera 108 px; nada recortado (zoom). 1280 → igual que antes (299/160/99/352, horas en 2º renglón): ahí la columna ya estaba por debajo de 25rem.
**Pruebas:** tsc 0 · eslint 0. Sin cambios de lógica.

## ✅ 2026-12-04 (3) EN VIVO main e5fbf87, 0108 aplicada — — Borrar brief con aviso + Props y Vestuario nunca se encoge + burbuja «+N» de talentos (rama `feat/borrar-brief-aviso`, worktree ../greenlight-borrar-aviso, sale de main fd0d3bb, CON migración 0108)
Hecho: 0108 aplicada, main e5fbf87, dpl_bLQx7KccXFYtNg4jeAnqBks8Jr41 READY con alias. Guardar 6 talentos PROBADO en vivo (A7, luego restaurada). Para volver: dpl_4nuHRGKRanpYYqd9ch3LTo4HJ8L7.
- [x] Borrar brief (admin/master): si alguna tarea ya está en el portal del cliente, aviso «El cliente ya tiene N tareas de este brief…» y el servidor cuenta otra vez; al borrar, campana + Slack a los admins (mismo aviso que borrar tarea, `src/lib/aviso-borrado.ts`).
- [x] PEDRO_OVERRIDE: Props y Vestuario no se encoge nunca (`flex-[1_0_22rem]`). Medido en la preview a 1280 con 6 talentos: 352px.
- [x] Se ven 4 talentos; los demás en una burbuja «+N» con «N más» debajo; al tocarla, la lista con quitar y «No disponible». Visto en la preview: «+2 / 2 más», lista con Cecilia Galindo y Cynthia Agatón, quitar una → «+1 / 1 más».
- [x] Tope de talentos 4 → 12 (`MAX_TALENTOS`); el PDF los pone 4 por renglón (12 talentos: 1 hoja, todos los nombres).
- [x] Migración 0108: la tabla también decía 4 (`planes_rodaje_talento_ids_check`) y rechazaba el guardado entero («No se guardó el plan»). Ensayo en la base con RAISE: regla nueva ≤ 12, 4 planes la cumplen, deshecho (la base sigue con ≤ 4).
**Pruebas:** test-lib 1203/0 · test-plan-pdf 40/0 · tsc 0 · eslint 0.
**A7 (ddfaafde…) restaurada:** Borrar plan + Empezar plan de rodaje → versión 1, 0 talentos, 0 planos (visto en la base).
**Sin probar:** «Sí, borrar brief» en un brief real (no se tocó); el Slack que sale.

## 🔨 2026-12-04 (2) — Aviso al borrar una tarea que ya tiene el cliente + reloj + cabecera que se encoge por la izquierda (rama `feat/borrar-aviso-cliente`, worktree ../greenlight-borrar-aviso, sale de main cdecbff, SIN migración)
Next Step: «ship it» de Pedro → fast-forward a main. Pendiente su decisión: ¿borrar un BRIEF con tareas que ya tiene el cliente pide el mismo aviso?
- [x] Borrar tarea con la pieza en el portal (piezaEnPortal): aviso «Esta tarea ya la tiene el cliente…», el servidor lo vuelve a mirar; al borrar, campana + Slack a cada admin y master activo menos quien borró (`tarea_borrada_con_cliente`, con recipient_member_id, liga /admin?tab=papelera). Si el aviso falla: advertencia amarilla y no queda un aviso a medias.
- [x] ctaUrl ya no lleva /admin a una tarea (prueba que falla sin el arreglo).
- [x] Reloj en vez de «Llamado».
- [x] Cabecera: locación 0 4 28rem (mín. 17rem), talentos 0 3 auto (10–25rem), Props 1 1 18rem (mín. 14rem).
**Pruebas:** test-lib 1202/0 · tsc 0 · eslint 0 · ensayo del aviso en la base con RAISE (2 entregas, deshecho). Revisión Sonnet: 2 serios + 3 menores arreglados.
**Preview como Master:** 1280 con 1 talento 375/160/99/276 y con 6 (simulados en el navegador) 272/296/99/243, nada se sale, las dos horas dentro; 1440 con 1 talento día y llamado en un renglón. Aviso de borrar en A1 visto y cerrado con No/Escape; A1 sigue Entregado, 0 avisos en la base.
**Sin probar:** un borrado real con el cliente (y el Slack que sale); Lead de Creativo con su sesión.

## 🔨 2026-12-04 — Borrar plan de rodaje, copiar el guion otra vez, fecha y llamado en un renglón (rama `feat/borrar-plan-rodaje`, worktree ../greenlight-borrar-plan, sale de main 55befae, SIN migración)
Next Step: «ship it» de Pedro → fast-forward a main. Pendiente su decisión: ¿un lead puede mandar a la Papelera una tarea ya entregada al cliente?

**Pedido de Pedro (2026-12-04):** (1) fecha y llamado en un renglón; (2) borrar el plan (a mano o con el botón) debe dejar volver a generarlo: la tarea regresa al paso anterior; (3) revisar que agregar/quitar/mover planos no descomponga el orden; (4) en Plan de Rodaje «Borrar» borra sólo el plan; en Creativo borra la tarea, sólo Lead y arriba.
**Hecho:**
- [x] Columna de locación 29rem (el renglón mide 438 px): día + Llamado + inicio + fin en uno.
- [x] «Borrar plan» (Lead de Producción, admin, master): primero la tarjeta vuelve a Ideas Greenlit sin fecha (sólo si sigue en Planes de Rodaje), luego se borra el plan (condicionado a la versión; si no se borra, la tarjeta vuelve). Rechazado en Handover. Un plan borrado a propósito no revive (`guardarPlan` sólo revive versión 1).
- [x] Plan sin planos: «Copiar el guion otra vez» (encabezado, talentos y notas se quedan).
- [x] «Empezar plan de rodaje» de la tarea = el del tablero (mueve la tarjeta) y dice si la copia falla.
- [x] Borrar tarea: leads de Creativo (sin rama = Creativo) + admin/master; `canDeleteTask(rol, rama)` en página y acción; alcance por equipo con assertCanActOnTask.
- [x] Agregar/quitar/mover/deshacer por id (`moverBloque`, `agregarBloque`, `quitarBloque`, `devolverBloque`), 16 pruebas.
**Pruebas:** test-lib 1199/0 · tsc 0 · eslint 0. Revisión Opus (seguridad): 0 graves, 2 arreglados. Revisión Sonnet: 4 serios arreglados (carrera autoguardado/borrar, revivir desde otra pestaña, empezar sin aviso, texto de la confirmación) + menores.
**Preview como Master (f7ce074):** A3 y A1 sólo vistos (sin guardar). A7 (plan sin tocar): «Copiar el guion otra vez» → aviso «El guion de Creativo no tiene planos que copiar»; Borrar plan → No (foco vuelve al botón) → Sí → aviso, «Empezar plan de rodaje» de vuelta, 0 filas en la base → Empezar → editor de nuevo; Modo Lectura enseña «Borrar tarea» y no «Borrar plan». A1 a 1440 px: fecha y llamado en un renglón, el fin termina 9 px antes de la línea. Base antes/después: A1, A2, A3 idénticos (md5); A7 igual (v1, 0 planos, vacío).
**Sin probar:** la tarjeta regresando de Planes de Rodaje a Ideas Greenlit con un clic real (la única ahí, A1, tiene trabajo); Lead de Creativo y Lead de Producción con su sesión; Safari/Firefox; borrar una tarea de verdad.
**No arreglado (anotado):** si la respuesta de un guardado se pierde y justo se borra, dice «alguien más guardó» (recargar lo arregla); en Plan de Rodaje sin plan no hay botón de borrar (a propósito: esa sección sólo borra el plan).

## 🔨 2026-12-03 — Plan de Rodaje: seis ajustes de Producción (rama `feat/plan-rodaje-ajustes`, worktree ../greenlight-plan-ajustes, sale de main 4debd73)
Next Step: OK de Pedro para aplicar 0107 → empujar la rama → probar en su preview como Master → «ship it».

**Pedido de Pedro (2026-12-03) y sus respuestas (A2, B1, C1, D1):**
1. Negritas en Acción: se eligen palabras y botón **B** (o Cmd+B). Se guarda `**así**`; la negrita del guion de Creativo ya pasa al plan.
2. Resaltado verde fosfo (#39ff14) en Comentarios por plano: se eligen palabras y botón del marcador. Se guarda `==así==`.
3. Los «Plano N» de los encabezados se corrigen al agregar, quitar o mover; el resto del encabezado no se toca y se puede editar.
4. A2: el MISMO PDF con sello «GUION EN PROGRESO» mientras la idea no esté Greenlit.
5. B1: tres cajas: Notas generales, Props, Vestuario.
6. C1: la hora de hoy es «Llamado: inicio» (`ideas.filmacion_hora`) y se agrega el fin (`planes_rodaje.llamado_fin`).
D1: todo sale en pantalla y en el PDF.

**Diseño:** `src/lib/marcas.ts` (reglas puras) + `texto-marcado.tsx` (editor `contentEditable`: el navegador escribe, Enter y pegar pasan por el modelo, el HTML sólo lleva texto, `<br>`, `<strong>` y `<mark>`). Migración 0107: tres columnas vacías en `planes_rodaje` (props, vestuario, llamado_fin). El fin del llamado vive en el plan para no tocar el tablero ni su aviso en vivo.

**Pruebas (2026-12-03):** `npm test` exit 0 (lib 1183, PDF 36, db 983), tsc 0, eslint 0, build exit 0. Editor probado en Chrome en una página temporal (ya borrada): marcar y desmarcar, Cmd+B, escribir, Enter al final y en medio, pegar, vaciar, valor de fuera. PDF de muestra visto como imagen (sello, llamado, props, vestuario, negrita, resaltado).
**0107 APLICADA 2026-12-03** con el «Yes, apply 0107» de Pedro: 3 columnas nuevas, los 4 planes sin tocar. Rama empujada; preview: greenlight-git-feat-plan-rodaje-8103b2-pedros-projects-c43384db.vercel.app (pide login).

### Review (2026-12-03, revisor Opus)
Sin hallazgos de seguridad (el HTML se escapa, pegar es sólo texto) ni bloqueos. Arreglado: «Plano 3A» y «Plano 2.1» ya no se renumeran; el tope de largo cuenta los signos y lo que no cabe no entra; una marca que el PDF no puede escribir ya no deja sus signos; un texto vacío al final no agrega renglón; el cursor se recorre si signos escritos a mano se vuelven marca. Tras los arreglos: `npm test` exit 0 (lib 1184, PDF 37, db 983), tsc 0, eslint 0.
No arreglado (anotado): Cmd+Z no deshace bien después de Enter, pegar o el botón B; escribir `**así**` a mano se vuelve negrita al siguiente Enter o pegado; el fin del llamado no avisa si es antes del inicio (un rodaje puede pasar de medianoche).
**Preview probada como Master (2026-12-03, 60874da, plan vacío de CMSELLINGCAR):** negrita con el botón B, resaltado con el marcador, Props, Vestuario, fecha + llamado 09:00 a 14:30, mover un plano (los encabezados quedaron «Plano 1 - PRUEBA B / Plano 2 - PRUEBA A»), todo sigue al recargar; PDF real (200, 1 hoja): sello GUION EN PROGRESO, «Llamado: 9:00 am a 2:30 pm», props, vestuario, encabezados renumerados, sin signos, color verde presente. Datos de prueba borrados: el plan quedó IGUAL a la copia de antes (versión 1, 0 planos) y la tarjeta sin fecha. Después: el llamado en un solo renglón (508e983).
**Sin probar:** Safari y Firefox; lead y especialista de Producción con su sesión; un plan Greenlit (sin sello) en la preview.
Next Step ahora: «ship it» de Pedro → main (0107 ya está aplicada).

## 🔨 2026-12-02 — Rama Producción · paso 3: Plan de Rodaje (rama `feat/plan-rodaje`, worktree ../greenlight-plan-rodaje, sale de feat/tablero-produccion 3cdc545)
Next Step: nada pendiente de construir. EN VIVO 2026-12-02 con «Ship it»: main f30c660, deploy dpl_N3y9fnzYX7jy4NMoXQjBSYyVWEYu Ready; para volver: dpl_7EWTEQ1kQVggYpELcuZgbHmCoHGR (main 6d9ea67). Visto en vivo: botón Borrar locación y PDF con 2 links completos. Tres arreglos (Regresar quita el plan sin tocar, Borrar locación, link de Maps en el PDF con opción 2 de Pedro). En preview 2026-12-02: PDF real de CMCOOKINGSP con 2 links completos de 41 letras, confirmación de borrar vista y cancelada. Sin probar a clic: Empezar → Regresar (la única tarjeta Greenlit tiene trabajo) y el borrado real. Sin migración. Antes: nada por construir en Producción (el orden de Pedro eran 3 pasos). Falta probar con personas reales: poner gente en rama Producción y talentos en el Pool. EN VIVO 2026-12-02 con «Ship it» de Pedro: main be6be9f → 9418024, deploy dpl_D1w8kmW63pvHHuuanKouquhT9k4X Ready en greenlight.runna.agency. **Para volver:** dpl_6L2LRDKbFo2ocT6CNErc99uJP5fV (main be6be9f); 0105 se puede quedar. Los cuatro detalles de la prueba: EN VIVO 2026-12-02, main 6d9ea67, deploy dpl_7EWTEQ1kQVggYpELcuZgbHmCoHGR; para volver sólo esos: dpl_D1w8kmW63pvHHuuanKouquhT9k4X.

**Prueba en vivo con un Lead de Producción real (2026-12-02, pedida por Pedro; pedro@ fue Lead de Producción por un rato con su OK y quedó restaurado; cliente temporal PRUEBA PRODUCCIÓN borrado, 19 conteos iguales antes y después):** PASÓ asignar lead (Slack + correo enviados), menú corto, guion sólo lectura (0 campos editables), plan empezado en WiP, pastillas al pasar a Greenlit, talento y locación, revisión con Usar y Dejar, aviso de Slack sólo al lead (estado «sent»), PDF 1 hoja, choque de dos personas (nada se pisó), Planes → En Filmación → Listo para editar → Handover → Regresar x2, consola limpia.
Arreglados los cuatro el 2026-12-02 con «Yes, fix all four» de Pedro (en la preview; en vivo sólo con su «ship it»); npm test exit 0 (lib 1142), tsc 0, build 0. Hallazgos: (1) el picker dice «Nadie está en la rama Producción todavía» aunque haya un lead: falta decir «sin especialistas»; (2) /sync, /performance y /entregas no salen en el menú de Producción pero abren por URL (importar sí contesta «No autorizado»); (3) con plan ya empezado, el botón de Ideas Greenlit sigue diciendo «Empezar plan de rodaje»; (4) Mi trabajo rotula al lead de Producción como «NORMAL».
No probado: especialista con su sesión; pastilla «Plan iniciado» mientras sigue en WiP (se pasó directo a Greenlit); (los 2 mensajes de Slack SÍ llegaron: Pedro lo confirmó el 2026-12-02); «Enviar a diseño» no avisa a nadie (no estaba pedido).

**Preview (2026-12-02, d226b34, como Master, CMCOOKINGSP):** empezar plan (6 planos copiados), locación nueva con Enter, fecha y hora, ratio, comentario, notas, quitar + Deshacer, mover, salir sin esperar y botón Atrás (lo último guardado), aviso de diálogo distinto, 409 al pedir el PDF con uno sin decidir, «Usar el aprobado» → PDF de 1 hoja, pastilla «Plan iniciado» + fecha en el tablero. Datos de prueba borrados y tarjeta como estaba (comprobado en la base).

**Review (2026-12-02):** construido y revisado por 3 revisores (errores, seguridad, accesibilidad/pantallas); sin hallazgos críticos de seguridad; lo confirmado quedó arreglado. Pruebas tras el último cambio: `npm test` exit 0 (lib 1139, PDF 24, db 973), tsc 0, eslint 0 errores, build exit 0 con `/api/plan-rodaje/[id]`.
No probado: sesiones reales de lead y especialista de Producción (nadie está en la rama); el aviso real de Slack («Dejar el mío» no se usó a propósito); elegir talentos (el Pool en vivo está vacío: sólo se vio el selector vacío); guardar el archivo en el disco (se capturó dentro de la página); dos personas editando a la vez.
No arreglado (anotado): decidir y avisar son dos llamadas (si el servidor muere entre las dos, la decisión queda sin aviso); un fallo pasajero al cargar el plan desmonta el editor; tablas viejas sin clasificar en reset-blank-slate (talentos, asignaciones_produccion, paquetes, slack_*, notif_canales).
Nota para Pedro: la gente de Producción ve Modo Lectura | Plan de Rodaje (sin Modo Edición), como en su maqueta.

**Decisiones de Pedro (2026-12-02):** A1 un bloque por plano. B2 un .pdf DESCARGADO (mi opción era imprimir). C1 el selector enseña talentos aprobados para el cliente/marca, con «Ver todos». «The rest im ok with your choices»: modo «Plan de Rodaje» en la barra de abajo de la tarea; edita el Lead de Producción, los asignados y admin/master (Creativo no lo abre, cliente nunca); lista de locaciones compartida por todos los clientes; la fecha/hora del plan es la MISMA de la tarjeta (`ideas.filmacion_*`); plan empezado en WiP = pastilla «plan iniciado» y en Ideas Greenlit un aviso si cambió un diálogo; revisión de diálogos con «Usar el aprobado» / «Dejar el mío», y «Dejar» avisa por Slack al Lead de Producción.
Librería nueva: `@react-pdf/renderer` 4.9.2 (MIT, gratis, corre en el servidor; `npm view` confirmó nombre y versión).

**Diseño**
- 0105 `produccion.locaciones` (id, nombre 1..120, maps_url null o http(s) ≤500, creado_por → track_members on delete set null, created_at; único por lower(btrim(nombre))) y `produccion.planes_rodaje` (idea_id pk → ideas cascade, version int ≥1, locacion_id → locaciones on delete set null, horizontal bool, vertical bool, notas text ≤4000, talento_ids uuid[] máx 4, bloques jsonb array ≤100, dejados jsonb array ≤300, creado_por/actualizado_por → track_members set null, created_at, updated_at). RLS master, revoke public/anon/authenticated, grant service_role. Sin triggers en vivo.
- `bloques` = [{id uuid, origen uuid|null (plano de Creativo), titulo, accion, dialogo, comentario}]. `dejados` = [{clave, aprobado, mio}]: diferencias que alguien decidió dejar (vuelven a salir si cambia cualquiera de los dos textos).
- Copiar el guion: por plano en orden, título con `encabezadoPlano`, acción y diálogo sin `**` (desmarcarNegrita); se saltan los planos con los tres vacíos. Los demás campos (gfx, sfx, copy, cta, edición) NO pasan.
- Diferencias (texto completo, sólo se ignoran espacios y `**`): `cambio` (bloque con origen vivo y diálogo distinto), `falta` (plano aprobado con diálogo que el plan no tiene), `sobra` (bloque con diálogo sin plano aprobado). Aprobado = los planos de hoy; si la idea no está `delivered` el aviso dice que se compara con lo que Creativo tiene ahora.
- «Usar el aprobado»: cambio → copia el diálogo; falta → agrega el bloque después del anterior por orden; sobra → vacía el diálogo. «Dejar el mío» → guarda en `dejados` y UN aviso (in_app + Slack, no correo) con todo lo dejado en esa ronda. Destinatario: el lead de Producción de la tarjeta; sin él, los leads activos de la rama; sin ellos, los master. Nunca a quien lo dejó.
- El servidor recalcula las diferencias al decidir y al exportar (409 si queda una sin decidir): el navegador nunca manda el texto «aprobado».
- Guardado: un solo plan con `version` (update condicional); si otra persona guardó antes → aviso y recargar. La fecha va aparte a `ideas.filmacion_*`.
- Puerta: `contexto` de produccion-actions pasa a `src/lib/produccion-contexto.ts` y la usan el tablero, el plan y la ruta del PDF. Leer y editar el plan: quien manda o el asignado.
- PDF: GET /api/plan-rodaje/[id] (attachment). Escalas 1 → 0.62; la primera que quepa en 1 hoja; si ninguna, la mayor que quepa en 2; si no, la menor. Fotos 160 px. Helvetica: se quitan los caracteres que no puede escribir.

**DONE (con prueba)**
- D1 0105 + reglas puras: `npm run test:db` y `node scripts/test-lib.mjs` en verde, con bloques 0105.
- D2 Acciones (crear/guardar plan, fecha, locación, decidir diálogos) + aviso de Slack: tsc + check-server-actions.
- D3 Pantalla «Plan de Rodaje» en la tarea (arriba: locación, fecha/hora, talentos ×4, ratio, notas; nombre + red + duración; nomenclatura; bloques + comentarios por plano). Prueba: preview como Master.
- D4 Revisión de diálogos: preview como Master con un diálogo cambiado a mano en el plan.
- D5 PDF descargado: abrirlo y contar hojas (script con unpdf) con un guion corto y uno largo.
- D6 Tablero: pastillas «plan iniciado» y «Diálogos cambiaron»; «Empezar plan de rodaje» crea el plan.
- D7 `npm test`, tsc, eslint, build; revisión de 3.
**No hago:** ligar «ACTRIZ 1» a un talento (P11), la lista de pendientes de la imagen 2 (P12), tablero de Diseño, reordenar planos con arrastre (flechas sí).

## 🔨 2026-12-01 — Rama Producción · paso 2: Tablero de Producción (rama `feat/tablero-produccion`, worktree ../greenlight-tablero-prod)
Next Step: construir migración 0104 + reglas puras + tablero; luego pedir OK para aplicar 0104.

**Decisiones de Pedro (2026-12-01):** Opción 1 (se guardan sólo los pasos de botón; las columnas de fecha se calculan al leer, como la ventana de Greenlit). Especialista de Producción ve sólo lo que su lead le asignó (igual que en Creativo). Una tarjeta puede regresar de columna: sólo Lead de Producción y admin/master, con botón. (Además P1-P17 del paso 1, arriba en la sección de Pool.)

**Diseño:**
- Datos (0104, aditivo): `ideas.produccion_etapa` (null | 'plan' | 'handover') + `produccion_etapa_at` + `produccion_etapa_por`; `ideas.filmacion_fecha date`, `ideas.filmacion_hora time` (el plan del paso 3 escribe aquí). Tabla `asignaciones_produccion` (idea_id, member_id, es_lead, asignado_por, created_at; único idea+member) con los MISMOS triggers que idea_assignments (`notify_on_assignment` avisa al asignado; `live_assign_stmt` refresca). `rpc_set_asignados_produccion` atómica, sólo service_role. `live_ideas_stmt` vigila también etapa y filmación (copiada de la definición en vivo, 0099).
- Columnas (función pura `columnaProduccion(idea, hoy)`, hoy = Ciudad de México):
  1 WiP Creativo = Real, no borrada, status ≠ delivered (sólo lectura).
  2 Ideas Greenlit = delivered y etapa null.
  3 Planes de Rodaje = etapa 'plan' y (sin fecha o fecha > hoy).
  4 En Filmación = etapa 'plan' y fecha = hoy.
  5 Listo para editar = etapa 'plan' y fecha < hoy.
  6 Handover Arte = etapa 'handover' (sale del tablero a los 7 días, como Greenlit).
  Real = `ideas.track = 'real'` y `naming_kind <> 'static'`.
- Quién ve: master/admin todo + interruptor Creativo | Producción (`?vista=produccion`). Rama producción: Lead ve todo lo Real del cliente; especialista sólo sus tarjetas de `asignaciones_produccion`. Rama creativo/diseño: tablero de siempre.
- Quién mueve: Greenlit → Plan (botón «Empezar plan de rodaje») y Listo para editar → Handover («Enviar a diseño»): Lead de Producción, admin/master o especialista asignado. Regresar (Handover → plan; plan → Greenlit): sólo Lead de Producción y admin/master. Fecha y hora de filmación: Lead, admin/master o asignado.
- Asignar: Lead de Producción y admin/master. Lead = rama producción rol lead (o admin/master); especialista = rama producción rol creative.
- Candado: alguien de rama Producción NO edita lo creativo (task-scope: `assertCanActOnTask` + pickers creativos sin gente de Producción). La tarea se le abre en sólo lectura.
- Mi trabajo: suma las tarjetas de `asignaciones_produccion`.

**DONE:**
- D1 0104 + tests en `npm run test:db`.
- D2 `columnaProduccion` y permisos con tests en `npm run test:lib`.
- D3 Tablero Producción en /didi/tablero para rama producción; interruptor para admin/master. Prueba: preview como Master.
- D4 Rama producción no puede editar lo creativo (acciones + pantalla). Prueba: test-lib + revisión.
- D5 `npm test`, tsc, eslint, build en verde; revisión de 3.
- No hago: editor del plan, PDF, revisión de diálogos, tablero de Diseño (paso 3 y después).

### Review (2026-12-01, antes de aplicar 0104)
- Hecho: 0104 (etapa + fecha/hora de filmación + asignaciones_produccion + RPC con candado), tablero de 6 columnas con botones, interruptor Creativo | Producción para admin/master, Mi trabajo con sección Producción, tarea en sólo lectura para Producción, menú corto para la rama Producción, Producción ya no crea briefs / importa / edita el resumen / usa H.Ü.E de Creativo.
- Revisión de 3 (bugs, seguridad, paridad): arreglados el embed ambiguo (tablero tronaba), picker que perdía clics, asignados que ya no califican congelaban la tarjeta (Producción y Creativo), 500 más viejas, Handover reabierto invisible, filtro de brief atorado, Enviar sin revisar la fecha, carrera en el RPC, link de Mi trabajo, Regresar con fecha vieja, fecha no-texto, roster y siembra de planos para quien sólo lee, Frame.io editable.
- Pruebas: test-lib 1094 ✓, test-db 944 ✓, 90 ✓, 45 ✓; tsc limpio; eslint 0 errores; build OK; check-server-actions 34 ✓.
- Sin arreglar (anotado): los clientes reciben el aviso de "refresca" cuando Producción mueve algo (sin contenido); el buscador y /briefs le enseñan al lead de Producción también ideas Normal; Ideas Greenlit no tiene ventana de días (hoy sólo 1 idea Greenlit Real en DiDi).
- 0104 APLICADA en prod 2026-12-01 (5 columnas, tabla sólo servidor, 4 triggers, live_ideas_stmt igual al vivo + 3 líneas). Rama empujada e080e97 + fa96522.
- Preview probada como Master (1440 px): interruptor Creativo | Producción, 10 en WiP Creativo (sólo lectura) + 1 Greenlit; Empezar → Planes de Rodaje; fecha de hoy → En Filmación («Filmación: mar 1 de dic»); picker abre (leads = admins/master; aviso de que nadie está en la rama); Regresar → Ideas Greenlit y la BD quedó con etapa y fecha vacías. Creativo sigue con 16 tareas. Consola limpia.
- Sin probar: lead y especialista de Producción con su propia sesión (nadie en la rama todavía), Enviar a diseño / Handover (necesita una filmación de ayer), asignar de verdad, tarea en sólo lectura vista como Producción. La pantalla tarda ~3 s en reflejar un botón en la preview.
- Queda en la idea CMCOOKINGSP un `produccion_etapa_at`/`_por` de la prueba (sin efecto: la etapa está vacía).

## ✅ 2026-12-01 — Rama Producción · paso 1: Pool de Talentos (EN VIVO main 71db0ea, 0103 aplicada; rollback dpl_4omLsZW4zE9MSFWMp2rPKgqmvBB8)
Next Step: paso 2, Tablero de Producción (columnas WiP Creativo → Handover Arte, sólo ideas Real, interruptor Creativo | Producción para admin/master). Empezar con la propuesta de cómo guardar la etapa de producción. — Viejo: OK de Pedro → aplicar 0103 (`migrate.mjs --only`) + bucket (`setup-storage.mjs --only greenlight-talentos`) en la base real, comprobar columna/tabla/bucket, LUEGO commit + push de la rama (la identidad lee `talentos_acceso`: código antes que migración = nadie entra en esa preview) → revisar la preview como Master.

**2026-12-01, «Yes, add it» de Pedro:** 0103 APLICADA (`migrate.mjs --only 20261201120001 --project-ref …`; ledger ✓, tabla vacía con RLS, anon/authenticated sin lectura, interruptor en 6 admins + 2 leads) y bucket privado `greenlight-talentos` creado (2 MB, png/jpeg/webp). Rama pusheada para la preview.
**Estado 2026-12-01:** código hecho en el worktree. 0103 sigue libre en prod (último 0102). En prod sólo hay un cliente activo: DiDi (Card, Préstamos); el backfill prende el Pool a 6 admins + 2 leads.
- [x] D1 migración 0103 + bucket en setup-storage — `npm run test:db` 926/0 (bloque 0103: 13 chequeos + candado anon/authenticated)
- [x] D2 página /talentos + tarjeta (código) — sin ver en navegador todavía (no hay base en local)
- [x] D3 puerta única `tieneAccesoTalentos` (menú, página, acciones, fotos firmadas 15 min) — test-lib 1037/0
- [x] D4 `npm test` exit 0 · tsc 0 · eslint 0 · next build 0
- [x] Revisión (3 revisores): arreglados 4 serios (tarjeta con «No» vencido no guardaba; error de red perdía la tarjeta; editar borraba aprobaciones de marcas apagadas; carrera de fotos → update condicionado a updated_at) + seguridad (foto re-codificada con sharp: sin GPS, probado 3000×2000 con GPS → 800×533 sin EXIF; bajar de Lead apaga el Pool; revoke explícito) + 14 de diseño/accesibilidad.
- [ ] NO arreglado (anotado): todo el Pool se lee y se firma en cada visita (bien para cientos, no para miles); sin límite de escrituras por persona; foco al cerrar la tarjeta sin probar.
- [x] Preview como Master 2026-12-01 (87c5c99): agregar con foto (fila + JPEG 8 KB en el bucket, link con https:// agregado, edad 27), editar (Congelado + Préstamos + foto nueva: el bucket queda sólo con la nueva), filtro DiDi › Card = 1 y «Disponible» = 0 con «Limpiar filtro», Equipo: 10 interruptores (2 Master bloqueados + 6 admins + 2 leads), eliminar con confirmación (BD 0, bucket 0). Consola sin errores con clics reales.
- [x] Bug hallado en el navegador y arreglado (87c5c99): Guardar no hacía nada con un link escrito sin https:// (validación del navegador de `type=url`).
- [ ] Sin probar con su propia sesión: un lead sin interruptor y un especialista (cubierto por test-lib, no en navegador).
- [x] EN VIVO 2026-12-01 con «yes tighten it, then ship it» de Pedro: marcas juntas en la tarjeta (71db0ea, hueco 24 px medido en la preview), npm test exit 0 + build 0 sobre 71db0ea, main 822b68d → 71db0ea (fast-forward), deploy dpl_B1Wu35nyUDtighspJT4Aj5n8pLDU Ready con greenlight.runna.agency. Revisado en vivo: /talentos carga (0 talentos), /didi/tablero 16 tareas, consola limpia. **Para volver:** dpl_4omLsZW4zE9MSFWMp2rPKgqmvBB8 (main 822b68d); 0103 y el bucket se pueden quedar (main viejo no los lee).

**Decisiones de Pedro (2026-12-01, en el chat), para todo Producción:**
- P1 Sólo las ideas Real (video) pasan a Producción.
- P2 Admin y Master: interruptor Creativo | Producción arriba del Tablero.
- P3 Menú de alguien de Producción: Tablero, Briefs y Pool de Talentos. Pool de Talentos se prende/apaga por persona, igual que HÜE Prisma.
- P4 El Lead de Producción asigna a cada tarea.
- P5 Ideas Greenlit → Planes de Rodaje con un botón.
- P6 Plan empezado en WiP Creativo: la tarjeta se queda ahí con pastilla «plan iniciado» hasta Greenlit.
- P7 Revisión de diálogos: comparación de texto (sin IA). NUNCA cambia sola: enseña lo que tiene el plan y lo aprobado; el usuario decide cambiar o dejar. Si deja como está → aviso de Slack al Lead («está cambiando el guion»).
- P8 Se copian también los encabezados de plano.
- P9 Comentarios por plano: botón «Agregar comentario» junto a cada plano abre su caja, atada a ese plano.
- P10 Locación: lista guardada que crece (nombre + link de Maps).
- P11 «ACTRIZ 1» se queda como está (sin ligarlo al talento).
- P12 Ignorar la lista de pendientes de la imagen 2.
- P13 PDF carta: siempre intentar una hoja; 2 hojas sólo si no hay forma.
- P14 Pool en el menú GENERAL, para todos los clientes. Filtro por cliente y luego marca (DiDi → Préstamos, Card…); cliente sin marcas = una sola casilla (Ford, Quiksilver). Las «Cuentas aprobadas» salen de los clientes/marcas activos de Greenlight.
- P16 Lo ven Leads y arriba; nunca clientes.
- P17 «No (hasta fecha)» vuelve sola a «Sí» pasada la fecha. Congelado: oculto en el selector del plan; en el Pool se ve con pastilla «Congelado».
- Nomenclatura: FS, AS, MS, MCU, CU, ECU (la del texto, no la del mockup).
- Orden: 1) Pool de Talentos 2) Tablero Producción y columnas 3) Editor del plan + PDF + revisión.

**DONE del paso 1:**
- D1 Migración: tabla de talentos (nombres, apellidos, fecha de nacimiento, género, demo reel, teléfono, tipos, cuentas aprobadas cliente/marca, disponibilidad sí/no-hasta/congelado, foto), bucket privado de fotos, interruptor por persona. Prueba: `npm run test:db`.
- D2 Página Pool de Talentos (menú GENERAL): tabla con foto, orden por nombre/apellido/edad, filtro, paginación, botón «Agregar Talento» abre la tarjeta del mockup; editar y eliminar. Prueba: preview como Master.
- D3 Puerta: sólo Leads y arriba con el interruptor prendido; clientes nunca (página, acciones y fotos). Prueba: tests + preview.
- D4 `npm test`, tsc, eslint, `next build` en verde.
- No hago: tablero de Producción ni plan de rodaje (pasos 2 y 3).

## ✅ 2026-11-19 — Carpeta de Drive por paquete + Entregas por paquete + Archivo del cliente (0100 APLICADA; EN VIVO main af01720, rollback dpl_ES1qE4ZvwVhAzynEppGfXCK1pTkF)
**Pedro:** sólo un link a Google Drive (el cliente revisa que todo esté, en orden y bien nombrado), no una descarga. El link existe después de Greenlit: se pone en Briefs mientras el paquete sigue ahí, o en Entregas después. Entregas se ve como Briefs con la pastilla Greenlit, sólo paquetes aprobados. Cliente: el paquete aparece en su Archivo al aprobarse; «Carpeta en preparación» hasta que haya link.
- [x] 0100 `paquetes.drive_url` (sólo https) + drive_por/drive_at — aplicada en vivo con `migrate.mjs --only` (columna vacía; main no la lee)
- [x] Campo en Briefs (paquete Greenlit) y en Entregas; sólo admin/master edita
- [x] Entregas: card como Briefs, sólo paquetes con todas sus piezas Greenlit
- [x] Portal › Archivo: paquetes aprobados por mes con «Abrir carpeta en Drive» / «Carpeta en preparación»; briefs viejos sin paquete abajo
- [x] cargarPaquetes por lotes de 20 (el tope de 1000 filas cortaba en silencio)
- [x] npm test exit 0 (lib 969, db 905) · tsc 0 · eslint 0 · next build 0 · revisión Sonnet: 2 serios + 2 menores arreglados
- [x] Preview como Master 2026-11-19: Briefs DiDi carga sus 9 paquetes sin campo de Drive (ninguno Greenlit); Entregas y Portal › Archivo cargan su estado vacío; consola sin errores
- [ ] Sin ver: un paquete Greenlit de verdad (campo de Drive, card en Entregas, fila en el Archivo con y sin link) — no hay ninguno en prod
- [ ] Pedro decide si los 7 días en Briefs bajan («maybe not 7 days»)
- [ ] «Ship it» de Pedro → main

## 🟡 2026-11-17 — Revisor del cliente por tarea (0099 APLICADA en vivo 2026-11-17; en preview feat/revisor-cliente; sin pasar a main)
**PEDRO_OVERRIDE (2026-11-17, en la preview):** Master = cuenta de respaldo, cambia el revisor SIEMPRE: cualquier estado (también «En producción» y Greenlit) y en cualquier pantalla (tablero, tarea, portal). Admin sigue sólo en «Con Cliente» / «En cambios», ahora también en el portal. Una sola regla: `equipoPuedeCambiar(role, status)`.
**Pedro eligió (2026-11-17):** enfoque A; el brillo sólo para admin/master; admin/master SÍ cambian el revisor en «En cambios» además de «Con Cliente» (para destrabar si el revisor ya no está disponible). «Mis tareas» se guarda en una cookie (no en la URL) para que siga puesto al navegar.
**Pedido de Pedro (2026-11-17):** cada tarea puede tener UN revisor del lado del cliente (un usuario del portal de esa empresa). No es obligatorio: sin revisor todo funciona igual.
- **Cliente:** se asigna a sí mismo o a un compañero de su empresa en cuanto la pieza aparece en su portal (también «En producción»). Lo puede cambiar o quitar en cualquier momento.
- **Admin / Master:** asignan o cambian sólo cuando la tarjeta está en «Con Cliente» (`status = published`). Lead y especialista no.
- **Mismo campo:** si el cliente se asignó antes, la tarjeta llega a «Con Cliente» ya con su nombre. Nada se copia.
- **Brillo:** tarjeta en «Con Cliente» sin revisor → borde/anillo que llama la atención, visible para admin/master.
- **Portal:** cada pieza lleva una pastilla con el nombre del revisor o «Sin asignar». Un interruptor «Mis tareas» deja sólo las mías; apagado se ve todo.
- **Rondas:** el revisor se queda cuando la pieza vuelve a producción y regresa.
- **Después (no en esta fase):** aviso al revisor (campana / correo / Slack).

**Lo que ya existe (mapa 2026-11-17):** `produccion` es sólo service_role (0056) → todo permiso vive en server actions. Asignar equipo = `idea_assignments` con `member_id` → `track_members`; los clientes NO tienen `track_members` (identity.ts:131), así que el revisor no cabe ahí (además `rpc_set_assignees` borraría la fila). Usuario cliente = `profiles.role='client'`, `active`, `client_id`. El portal muestra `published / in_corrections / delivered` + piezas «En producción» (todo/in_progress/under_review/completed) de briefs ya visibles (`portal-data.ts:341`). Live refresh: `live_ideas_stmt` (última versión 0077:222) sólo avisa si cambian ciertas columnas. Tablero: columna «Con Cliente» `board.tsx:111`, chips de gente `board.tsx:796-815`.

**Enfoques (Pedro elige):**
- **A (recomendado): columna en `ideas`.** `revisor_cliente_id` (FK profiles, on delete set null) + `revisor_cliente_por` + `revisor_cliente_at`. Un revisor = una columna. Lo menos que hay que tocar.
- **B: tabla aparte `idea_revisores_cliente`** (una fila por tarea, con quién y cuándo). Sirve si algún día son varios revisores o se quiere historial; más código hoy.
- **C: reusar `idea_assignments` con `profile_id`.** Descartado: choca con `track_members`, con la vista `board_tasks` y con `rpc_set_assignees`.

**DONE (con enfoque A)**
- D1 Migración 0099: columnas + índice + `live_ideas_stmt` (partiendo de la versión EN VIVO, leída antes con `pg_get_functiondef`) que también avisa cuando cambia el revisor. `npm run test:db` verde con pruebas nuevas (FK, set null al borrar perfil, el aviso en vivo sale al cambiar el revisor).
- D2 Lógica pura `src/lib/revisor-cliente.ts`: `puedeAsignarRevisor(quien, tarea)` y `revisorValido(perfil, tarea)` con pruebas en `npm run test:lib` (cliente de otra empresa NO; cliente con pieza fuera del portal NO; admin fuera de «Con Cliente» NO; lead NO; perfil inactivo o de otra empresa NO; quitar = null SÍ).
- D3 UNA server action `asignarRevisorCliente(ideaId, profileId | null)` que usan portal y tablero (misma regla en los dos lados). Lee la tarea con servicio, su cliente por `briefs.client_id` (respaldo `marcas.client_id`), valida con D2, escribe, revalida.
- D4 Tablero: en «Con Cliente», pastilla del revisor; admin/master la cambian con un selector de los usuarios cliente activos de esa empresa; sin revisor → brillo + «Sin revisor». Fuera de «Con Cliente» la pastilla se ve pero no se edita. Visto en la preview como Master.
- D5 Página de la tarea (equipo): la misma pastilla/selector junto a los asignados.
- D6 Portal: pastilla en cada pieza (incluidas las «En producción») con selector «Asignarme» / compañeros / «Quitar»; interruptor «Mis tareas» (guardado en la URL `?mias=1`); también en la página de la pieza. Visto en la preview como cliente de prueba.
- D7 Revisor dado de baja (`active=false`) se muestra como «Sin asignar» y la tarjeta vuelve a brillar.
- D8 tsc 0 · eslint 0 · `npm test` exit 0 · build ✓ · reap con revisión de seguridad (Opus).

**Decisiones tomadas tras la revisión del plan (lector Sonnet, 12 huecos):**
- Regla del equipo igual en todas partes: admin/master sólo con `status = published`, sea desde el tablero, la tarea o el portal. Admin en el portal sigue de sólo lectura (ve la pastilla). Master en el portal puede elegir a cualquier usuario cliente de esa empresa, sin «Asignarme». «Mis tareas» sólo existe para usuarios cliente.
- Regla del cliente = «la pieza está en su lista del portal»: brief ya visible + estado de producción o de portal + `deleted_at is null`. Esa condición sale a UN helper que usan el cargador del portal y la acción (no dos copias).
- Empresa con un solo usuario: el selector se ve igual («Asignarme» / «Quitar»).
- Validez al LEER: el revisor cuenta sólo si su perfil está activo, es `client` y su `client_id` es el de la tarea; si no, «Sin asignar» y brillo. La columna no se limpia sola; la siguiente asignación la reemplaza.
- Tarea sin cliente (brief y marca sin `client_id`) → la acción responde «Esta tarea no tiene cliente».
- Columnas: `revisor_cliente_id uuid null references produccion.profiles(id) on delete set null`, `revisor_cliente_por uuid null references produccion.profiles(id) on delete set null`, `revisor_cliente_at timestamptz null` (la pone la acción). Índice parcial en `revisor_cliente_id where not null`. Sin grants nuevos (todo es service_role). «Quitar» vacía las tres.
- Archivo: `20261117120001_greenlight_0099_revisor_cliente.sql`; antes, `git worktree list` + `ls` de migraciones en cada worktree para que nadie más use 0099. `live_ideas_stmt` se reescribe desde la versión EN VIVO y sólo se le suma `revisor_cliente_id` a la lista de columnas que avisan.
- Acción: devuelve el `ActionResult` de siempre; gana la última escritura; revalida tablero, tarea y portal del cliente.
- «Mis tareas» empieza apagado; vacío = «No tienes piezas asignadas».
- Ubicación y textos exactos (pastilla junto a los chips de `board.tsx:796-815`, «Revisor cliente: Ana» / «Sin revisor cliente»; en portal «Ana» / «Sin asignar») se fijan al construir y se enseñan en la preview.

**No hago:** avisos al revisor; historial de quién lo cambió (sólo el último); que el revisor cambie lo que el cliente puede ver o hacer; no aplico 0099 ni paso a `main` sin «ship it».

**Avance (2026-11-17, commit c211f21):**
- [x] D1 0099 escrita; `npm run test:db` 902/0 (9 pruebas nuevas). NO aplicada en vivo.
- [x] D2 `src/lib/revisor-cliente.ts` + 26 pruebas en test-lib (952/0).
- [x] D3 `asignarRevisorCliente` en `src/app/(app)/revisor-cliente-actions.ts`; el «está en su portal» lo decide el mismo `cargarPortal`.
- [x] D4 tablero: pastilla «Revisa:» + brillo ámbar (admin/master) en «Con Cliente» sin revisor.
- [x] D5 tarea: pastilla en la cabecera (HeroTarea `revisorSlot`).
- [x] D6 portal: pastilla por pieza (inicio, lista sólo-ver, página de la pieza) + «Mis tareas».
- [x] D7 revisor dado de baja / otra empresa = «Sin asignar» (se valida al leer).
- [x] D8 tsc 0 · eslint 0 · `npm test` exit 0 · build exit 0; revisión de seguridad (Opus) y de código hechas, lo serio arreglado.
- [x] 0099 aplicada en vivo con OK de Pedro (3 columnas vacías confirmadas; `live_ideas_stmt` incluye el revisor).
- [x] Preview como Master: brillo + «⚠ Sin revisor» en las 4 de «Con Cliente», selector, guardado (BD: Nils Cliente, puesto por Master), pastilla en la tarea y en los paquetes del portal.
- [x] Arreglo: faltaba la pastilla en «Necesitan tu aprobación» del portal (b829c0e).
- [x] Master cambia siempre (override de arriba): 960/0 en test-lib.
- [x] Preview f15c240 como Master: 16/16 tarjetas con selector; Nils Cliente puesto en CMNOBLINKING («Por hacer», BD status todo); pastilla en «Necesitan tu aprobación»; «Quitar revisor» desde el portal en CMCOOKINGSP y en CMNOBLINKING (producción). BD al final: 0 con revisor, 0 restos; tablero 16/16 «Sin revisor»; consola sin errores.
- [ ] Sin probar en navegador: lado cliente («Asignarme», «Mis tareas»): no hay login cliente de prueba (Pedro 2026-11-17: probar con Master). Cubierto sólo por test-lib.

Next Step: esperar «ship it» → fetch + merge origin/main en la rama, tests + build → main → confirmar deploy de producción por SHA.

## ✅ 2026-11-12 — «Crear login» del Master + «Cambiar contraseña» del cliente — EN VIVO (main 6374b89, sin migración; para volver: dpl_D1TGwy6aMREiu2zWxBeY3cJwz9e3)
Pedro: algunos clientes no logran entrar; un plan C donde el Master pone correo + contraseña + empresa y se la manda por chat. Contraseña fácil de marca (DiDi@657) y el cliente la puede cambiar en su perfil.
- [x] Admin › Clientes › Crear login (sólo Master): correo, nombre opcional, empresa, rol fijo Partner, contraseña con «Generar» (marca + @ + 3 números, editable, mínimo 8). Mensaje listo para copiar. Si el correo ya es cliente de esa empresa, cambia su contraseña. Aprueba su solicitud pendiente.
- [x] Bloqueos: correo del equipo, perfil del equipo, cliente de otra empresa, cuenta de otra app (S.P.A.M) sin perfil ni solicitud.
- [x] Menú de cuenta del cliente › Cambiar contraseña (sólo Partner y nunca un correo del equipo); reabre la sesión y cierra las demás.
- [x] Revisión de seguridad (Opus): 2 altos (cuenta de S.P.A.M sin perfil; correo del equipo con rol cliente) y 2 bajos arreglados; cerrar las otras sesiones añadido.
- [x] Pruebas: test-lib 868/0 (13 nuevas), `npm test` exit 0, tsc 0, eslint 0, build ✓.
- [x] Probado en la preview (2026-11-12, OK de Pedro): Claude creó «PRUEBA Crear Login» (prueba-crear-login@example.com, DiDi) con Generar → DiDi@194; la base mostró cuenta confirmada, clave_verificada, client/DiDi/activo. Pedro entró como ese cliente, cambió la contraseña y volvió a entrar ("all worked"); la base registró el ingreso 22:22 UTC y 0 sesiones abiertas al final. Cuenta de prueba REVOCADA (profiles.active=false, id f727b6ff…); queda en «Dados de baja».
- [x] Con una sola empresa, la contraseña de marca ya sale escrita (588c931). Sin ver en pantalla.
- [x] "Ship it" de Pedro → main 6374b89 (fast-forward tras merge de main).
**Riesgo aceptado por Pedro (dicho una vez):** marca + 3 números = 1,000 combinaciones; con el límite de Supabase por IP, una sola IP las prueba en unas horas. Subir a 4 números es cambiar `DIGITOS_CLAVE_MARCA`.
**No hecho:** pedir la contraseña actual al cambiarla (quien entra con Google no la tiene).

## ✅ 2026-11-13 — Brief › Paquete › Tarea, fase 3: avisos y búsqueda con el paquete (main, SIN migración, EN VIVO; para volver: dpl_HybD5ihZBC13msHWH2hT22jgetTy = main 6e37539)
Pedro eligió las 2 recomendadas:
- **Avisos (campana, correo uno y agrupado, Slack):** línea «LT AfterBF · Brief 30/10 · Real» bajo el título, armada al ENSEÑAR el aviso (`contextoDeTareas` en `src/lib/paquetes-data.ts`), no guardada: sin reescribir las ~20 funciones de la base, y los avisos viejos también la tienen. Si la búsqueda falla, el aviso sale sin la línea (try/catch).
- **Búsqueda:** resultado «Paquete» (lead/admin/master; lead sólo con tareas de su equipo) que abre `/<cliente>/tablero?paquete=<id>` ya filtrado; cada tarea dice su paquete en vez del concepto.
**Pruebas:** test-lib 926/0 · npm test exit 0 · tsc 0 · eslint 0 · next build exit 0. Revisión Sonnet: nada serio; arreglado el try/catch y el tope de la búsqueda (20 → 100 antes de filtrar).
**Visto en la preview (334eb45, como Master):** buscar «AfterBF» → «LT AfterBF - November · Brief 30/10 · 6 tareas · didi · PAQUETE»; Enter abre el tablero con el filtro en ese paquete y 6 tarjetas; consola sin errores.
**Sin probar en pantalla:** la línea en un aviso de tarea (la campana del Master sólo tiene una solicitud de acceso, que no es de tarea); un correo y un DM de Slack reales con la línea (hace falta mandar un aviso nuevo).
**Ojo:** el cliente también ve «Real/Normal» en sus avisos (Pedro: el cliente sí ve Real/Normal).

## ✅ 2026-11-13 — Brief › Paquete › Tarea, fase 2: paquete y Real/Normal en las pantallas del equipo (main, SIN migración, EN VIVO)
Pedro eligió las 4 recomendadas (2026-11-13):
- **Tablero:** cada tarjeta dice su paquete arriba del naming. Filtro «Brief / paquete»: cada brief UNA vez (Real y Normal juntos), «Todo el Brief 30/10» y sus paquetes debajo (`src/lib/filtro-tablero.ts`).
- **Entregas:** un card por brief (cliente + fecha), subtítulo «Real 4 · Normal 2», tareas por paquete («Sin paquete» al final) y cada fila dice Real/Normal (`src/lib/entregas-archivo.ts`).
- **Performance:** la nota sigue por pestaña, ahora «Brief 30/10 · Real», con los paquetes debajo y en el tooltip de cada tarea.
- **Mi trabajo:** las secciones de estado se quedan (Cambios pedidos primero); dentro, tareas por paquete; la fila dice «Brief 30/10 · Real» (`src/lib/mi-trabajo-grupos.ts`).
- **Tarea:** pastilla «Brief 30/10 · Real» + pastilla del paquete. El portal no cambia.
- **Papelera:** brief «Brief 30/10 · Real»; tarea «DiDi · LT AfterBF · Brief 30/10 · Normal». Arreglado de paso: una tarea suelta de un brief vivo salía sin su cliente.
- Una sola etiqueta: `etiquetaBrief` / `etiquetaTarea` en `src/lib/paquetes.ts`; una sola carga tarea→paquete: `paquetesDeTareas` en `src/lib/paquetes-data.ts`.
**Pruebas:** test-lib 916/0 · npm test exit 0 · tsc 0 · eslint 0 · next build exit 0 (tras los arreglos de la revisión). Revisión de código (Sonnet): nada serio; arreglado: brief sin fecha dice Real/Normal en el filtro y la carga de paquetes va en paralelo.
**Visto en la preview (5780570, como Master):** tablero 16/16 tarjetas con paquete; filtro con cada brief una vez (23/10, 30/10, 16/10) y sus paquetes; «LT AfterBF» = 6 tarjetas, «Todo el Brief 30/10» = 12 de 16; tarea Real «Brief 30/10 · Real» + «No blinking challenge - November»; tarea Normal «Brief 30/10 · Normal» + «LT AfterBF - November»; consola sin errores.
**Sin datos para verlo en pantalla (sólo pruebas):** Entregas (0 tareas Greenlit), Performance (sin tareas evaluadas en oct/nov), Mi trabajo (el Master no tiene tareas asignadas), Papelera (vacía).
**Sin probar:** vistas de lead y especialista con su sesión.
**«Ship it» de Pedro (2026-11-13):** origin/main seguía en faeb749 (ya dentro de la rama): sin merge; npm test 0 y build 0 sobre este mismo código. Fast-forward a main. **Para volver:** dpl_7Grv7B2acEsx8Fh8hjVtNBxoVYHk (main faeb749).

## ✅ 2026-11-12 — Brief › Paquete › Tarea, fase 1: EN VIVO (main a30aa80, deploy dpl_8i9A9QVURcjCMwKnE4JuzB5AxTJA; para volver: dpl_8iYVahssbswVCQF6QrERDNHe1XSi)
Pedro: un brief (Brief 30/10) tiene PAQUETES (columna "Package Name" del sheet, antes "Brief Name") y cada paquete tiene tareas. Opción B: el paquete es su propio registro, con fecha de entrega que pone un ADMIN. La fecha del brief = la más lejana de sus paquetes. Paquete entregado (su última tarea Greenlit) → "Entregado X · fecha Y (N días antes)". Tarde: el equipo ve "N días tarde"; el cliente sólo "Entregado X". En el portal el cliente sí ve Real/Normal, como desglose por paquete ("3 piezas · 2 real · 1 normal").

**Diseño**
- `briefs.brief_date` siempre puesto: el sync lo saca de la pestaña ("Brief 30/10" + año del sync; si cae >60 días en el futuro, año anterior). Backfill de los 4 briefs vivos. Brief = (cliente, brief_date); las pestañas Real y Normal del mismo día son UN brief para el cliente.
- Tabla `paquetes` (cliente, brief_date, nombre, clave = nombre sin acentos/espacios/mayúsculas, fecha_entrega, quién y cuándo la puso). Única por (cliente, brief_date, clave): "LT AfterBF" y "LT After BF" son el mismo. `ideas.paquete_id`. Sólo service_role (como todo `produccion` desde 0056); el permiso de admin vive en la server action.
- `board_tasks` expone `paquete_id` (columna al final de la vista).
- Backfill: paquetes desde `staged_rows.data->>'Brief Name'` vía `idea_id`.

**DONE**
- D1 Migración 0097 corre en PGlite: `npm run test:db` verde, con pruebas nuevas (clave única, backfill, brief_date).
- D2 Sync: lee "Package Name" y también "Brief Name"; tarjeta del sync dice "Package Name"; el import crea/reusa el paquete y llena `paquete_id` y `brief_date`. Prueba en `npm run test:lib`/`test:import`.
- D3 Lógica pura `src/lib/paquetes.ts` (clave, fecha del brief, estado de entrega con días antes/tarde, vista cliente vs equipo) con pruebas.
- D4 Página Briefs (equipo): tareas agrupadas por paquete, con fecha; admin/master la pone o la cambia; nota de entrega con tarde en rojo. Visto en el navegador.
- D5 Portal: una tarjeta por brief (Real+Normal juntos) con paquetes: barra, piezas, real/normal, fecha o nota de entrega (sin "tarde"). Selector y archivo usan el mismo brief agrupado; links viejos `?brief=<id de pestaña>` siguen abriendo. Visto en el navegador.
- D6 tsc 0 · eslint 0 · build ✓ · reap.

**No hago en esta fase:** tablero, Mi trabajo, Entregas, Performance, búsqueda, avisos y Slack (fases 2 y 3); formulario de brief manual (sus tareas quedan sin paquete); no aplico 0097 ni paso a `main` sin "ship it".

**Avance**
- [x] D1 0097 + pruebas en PGlite (test-db verde). Ensayo de solo lectura en vivo: las 18 tareas caen en 9 paquetes; «LT After BF» = 3 real + 3 normal; las 4 pestañas dan su fecha.
- [x] D2 sync «Package Name» + import (test-import 90/0; la prueba del encabezado falló antes del arreglo).
- [x] D3 lib/paquetes.ts + portal-grupos.ts con pruebas (test-lib verde).
- [x] D4/D5 código hecho; tsc 0, eslint 0, build ✓. **Navegador: pendiente**, necesita 0097 aplicada (la preview usa la base real).
- [x] Reap: revisión de código (Sonnet) + seguridad (Opus). Arreglado: la fecha de un paquete tarde ya no llega al navegador del cliente (tipo PaquetePortal armado en el servidor; la fecha del brief sólo usa fechas visibles); paquetes acotados al cliente; clave JS = SQL letra por letra; día imposible ("31/02") no tumba la migración; patrón de pestaña igual al del sync; el import guarda la fecha de un brief viejo y avisa si una fila con «Package Name» queda sin paquete; el campo de fecha guarda al salir (no en cada tecla), rango 2020–2100, «Quitar fecha»; textos ≥11 px; n/N en el orden que se ve; dos A1 (Real y Normal) en orden estable; `?brief=constructor` no resuelve nada.

**NO arreglado (a propósito o para después)**
- El nombre de un paquete aparece en el portal aunque todas sus piezas sigan en producción: es el texto que DiDi escribió en su sheet. Preguntarle a Pedro si le parece bien.
- Tras aplicar 0097, Entregas, Performance, el encabezado de la tarea y la Papelera dirán "Brief 30/10" para la pestaña Real Y la Normal (antes decían el primer paquete, mal). Fase 2: agregar "· Real/Normal" en pantallas del equipo.
- cargarPaquetes: sin lotes de ids ni paginación (tope de 1000 filas de PostgREST). Hoy son 18 tareas; hacerlo vista SQL si crece.
- Un link viejo `?brief=<pestaña en la papelera>` abre el primer brief en silencio.
- Cambiar el «Package Name» de una tarea YA importada en el sheet no la mueve de paquete (el import sólo crea).

**0097 APLICADA en vivo (2026-11-12, OK de Pedro "apply 0097").** 1er intento rechazado y revertido (board_tasks, ver lessons); 2º ok. En vivo: 9 paquetes, 16/16 tareas con paquete, 4 briefs con fecha, board_tasks intacta (33 columnas).
**Visto en la preview (feat/paquetes 0fe92b6, como Master):** Briefs muestra los paquetes de cada pestaña ("LT AfterBF · 6 piezas · 3 real · 3 normal"); poner fecha 20/11 en LT Categories → aviso "Fecha del paquete guardada" + «Quitar fecha»; portal: "Brief 30/10 · 12 piezas" junta Real+Normal con 6 paquetes; "Brief 23/10 · 2 piezas · fecha 20/11 … LT Categories · 2 normal · Fecha 20/11"; `diasAntes` 0 veces en el HTML; consola sin errores. Fecha de prueba quitada (fecha_entrega = NULL).
**Sin probar:** la nota "Entregado… (N días antes/tarde)" con un paquete entregado de verdad (no hay ninguno); vista de lead y especialista; un sync real con el encabezado «Package Name»; Safari.

**2026-11-12, después del ship (Pedro):** en Briefs, las tareas se abren debajo de cada paquete («Ver N tareas»); «Sin paquete» al final; el «Ver tareas» de abajo sólo queda en un brief sin paquetes (35f06be, en la preview de la rama, NO en vivo). Pedro vio el card Normal decir «6 piezas» y abrir 3, y eligió JUNTAR Real y Normal: un card por fecha (como el portal), subtítulo «Real 9 · Normal 3», cada fila dice Real/Normal, las flechas de la tarea recorren el brief junto en el orden del card (probado: 8 / 12 en tarea y card), y borrar el card manda las dos pestañas a la papelera (sólo si son del cliente).

**En vivo** con «Ship it» de Pedro (2026-11-12): main 91f9f8c+notas; para volver: dpl_8i9A9QVURcjCMwKnE4JuzB5AxTJA (main a30aa80). Sin probar: borrar un card junto; vistas de lead y especialista.

**Portal por paquete (Pedro 2026-11-12, d9baa4d, en la preview, NO en vivo):** el panel enseña «Tus paquetes», un card por paquete con su brief como etiqueta, barra, nota de fecha y «Ver piezas» por equipo (Real / Normal) con su estado; TODAS las piezas se ven con código y nombre (Pedro 2026-11-12, PEDRO_OVERRIDE en lessons): las de producción con la pastilla gris «En producción» y sin poder abrirse; «Por revisar» en ámbar vivo sólido (61c937c, 4f42b04). «Abrir» entra a revisar SÓLO ese paquete: el selector lista paquetes bajo su brief y las pestañas, flechas y listas recorren sólo sus piezas. La unidad viaja en `?brief=<brief>.<paquete>` (src/lib/portal-paquetes.ts); los links viejos por brief (Archivo, avisos) abren el paquete de la tarea. Probado en la preview como Master: 9 cards, LT AfterBF abre 1/1, link viejo abre LT AfterBF. Sin probar: con una sesión de cliente real; Completados y Archivo siguen por brief.

**Portal por paquete EN VIVO** con «Ship it» (2026-11-12); para volver: dpl_2749gWqoPofGZo4TpMWmdCJ7NChp (main cb1b414). Sin probar: sesión de cliente real.

**Íconos de tipo EN VIVO** (2026-11-12, «Ship it»): en «Ver piezas» del portal y en la lista de Briefs, el ícono de imagen/video (contentType de iconos.ts) reemplaza A1/B1/C1; en Briefs el código queda en el tooltip. Para volver: dpl_3CSeHZJycdYgHuxFvLYgFpi3H6RL (main dc96b8c).

**Desglose con imágenes EN VIVO** (2026-11-13, «Ship it»): «3 real · 2 normal · 1 imagen» (y copies aparte) en portal y Briefs; LT Categories dice «2 imágenes». Para volver: el deploy de main 3dd3355 (crear login).

Next Step: fase 2 = paquetes en tablero, Mi trabajo, Entregas, Performance, encabezado de la tarea y Papelera (cada pantalla dice paquete y Real/Normal). Fase 3 = búsqueda, avisos (campana/correo) y Slack con el nombre del paquete.

## ✅ 2026-11-12 — Bot de Slack «Greenlight»: EN VIVO (main f88c17d, deploy dpl_H88GvKdmiULWBpmUtxVRwZU83mRE; para volver: dpl_Aqu3N7FKPN6VapFHvYEsXy64wsV3)
Pedro eligió la opción 2: DM por persona en el Slack de Runna, con el código listo para un segundo espacio (DiDi) si su admin lo aprueba. Mismo patrón que SnapTrack.
Next Step: nada pendiente. Si DiDi aprueba la app: la página «Add to Slack» y Slack para clientes. Reloj actualizado por el CLI el 2026-11-12.

**2026-11-12, prueba real en la preview (a31244e, dpl_czfxPaEVYgSBMBtFjSpUFDsSczLC):** 0096 APLICADA con el «ship 0096» de Pedro (ledger 20261112120001; canales in_app,email,slack; anon no puede reclamar). App «Greenlight» creada en el Slack de Runna, `SLACK_BOT_TOKEN` en Preview y Production. Aviso de prueba sólo-Slack a Nils Vera + Pedro le asignó CMNOBLINKING en la preview: las 2 entregas `sent` con su ts de Slack (18:31:29 UTC), Nils confirmó los 2 DMs, el bot encontró su Slack por correo y lo guardó (U…, con espacio). Aviso de prueba borrado.

- [x] D1 0096: `slack` entra a `active_notify_channels()`, `track_members.slack_team_id`, `rpc_reclamar_slack` (sólo filas `slack`, SKIP LOCKED), índice de la cola. Prueba: `npm run test:db` 856/0 (bloque 0096: reclama sólo Slack, rescata atascadas, respeta not_before, el de correo no toma filas de Slack, anon/authenticated no pueden). **0096 SIN aplicar** (`migrate.mjs --status`: única pendiente).
- [x] D2 Despachador `src/lib/notif-slack.ts`: DM con encabezado, línea y botón; respeta `notify_slack`, las preferencias por evento del correo e inactivos; sin token no reclama nada; token malo o Slack caído/429 = todo a la cola sin gastar intento; plazo de 45 s; si revienta, lo que falta vuelve a la cola. Prueba: lógica pura en `npm run test:lib` 779/0. **El despachador en sí no tiene prueba automática** (llama a Slack): se prueba con el token real.
- [x] D3 Busca a la persona por el correo de su login (o el de Equipo); sólo acepta una persona viva, no bot, del mismo espacio; guarda id y espacio. Prueba: pruebas puras de `usuarioSlackValido` + real con Nils (ver arriba).
- [x] D4 Varios espacios: cada persona usa la conexión de SU espacio (`elegirConexion`). Prueba: 4 pruebas puras.
- [~] D5 Mi perfil: el interruptor de Slack funciona, texto «Qué me llega por correo y Slack». Prueba: tsc + build. **No visto en el navegador** (el server local necesita `.env.local`; se ve en la preview).
- [x] D6 `docs/slack-app-manifest.json` (chat:write, im:write, users:read, users:read.email). Pasos en inglés en el mensaje a Pedro.
- [x] D7 tsc 0, eslint 0, `npm test` exit 0, `npm run build` exit 0 (tras el último cambio).
- Equipo: un Slack ID escrito a mano debe ser U…/W… (un canal se rechaza); cambiar el correo borra el Slack encontrado para buscarlo otra vez.
- `supabase/manual/0084_reloj_correos.sql`: el reloj despierta también por Slack. **Pedro tiene que volver a correrlo** en Supabase al salir en vivo.

## Review
Tres revisiones (código, seguridad, verificación): 8 + 4 serios arreglados en la 1ª, 2 serios nuevos arreglados en la 2ª. Deuda: el reclamo/reintento está copiado entre notif-email y notif-slack (moverlo a un módulo común); un correo cambiado en Equipo borra también un Slack ID escrito a mano; los clientes (DiDi) no reciben Slack hasta que su admin apruebe y se haga la página «Add to Slack».
No se hace: clientes de DiDi (perfiles sin fila en el equipo), la página «Add to Slack» para otros espacios (sólo si DiDi aprueba), agrupar mensajes de Slack.

## ✅ 2026-11-09 — Greenlit: la fecha `delivered_at` se limpia al salir — EN VIVO (0095 aplicada 18:50 UTC, `main` 6d202d2 + cierre)
- [x] Arreglo de datos en la base viva: A1 CMCOOKINGSP (DiDi, Brief 16/10) de vuelta en published, `delivered_at` en null, override registrado (detalle en session-log 2026-11-09). No revisado en el navegador.
- [x] Migración 0095 (`20261109120001_greenlight_0095_delivered_at_se_limpia.sql`, rama `fix/greenlit-fecha`): al salir de `delivered` se limpia `delivered_at`; backfill de las fechas huérfanas (2 tareas en vivo: A2 GIRLTHREE y A1 CMCOOKINGSP, que Nils volvió a mover a Greenlit y de regreso a las 11:41). `completed_at` y `published_at` NO se tocan a propósito: el primero es inmutable (Performance cuenta el mes por él), el segundo significa "el cliente ya la vio" (portal). Sin esto, una tarea re-Greenlit hereda la fecha vieja, se salta la columna Greenlit de 7 días y Entregas enseña la fecha equivocada.
- [x] Prueba en test-db.mjs (bloque 0095, 7 checks): limpia al salir por RPC y por UPDATE directo, el tablero ya no ve fecha, re-entrar estampa fecha nueva, published_at y completed_at intactos. `npm run test:db`: 843 pass, 0 fail.
- [x] Aplicada en vivo con el "Ship it" de Pedro: `node scripts/migrate.mjs --only 20261109120001 --project-ref ybbrpqzbedaxsmotgtkh` (ledger 2026-11-09 18:50:54 UTC). Verificado: el trigger trae la línea que limpia, 0 fechas huérfanas, 0 delivered sin fecha, A1 y A2 en published sin fecha. `fix/greenlit-fecha` → `main` por fast-forward. Para volver: la definición anterior de `guard_idea_status` está en la 0009. No revisado en el navegador.

## 🟡 2026-11-05 — Caja Comentarios e interruptor HÜE Creativo (rama `feat/hue-creativo` desde origin/main, worktree ../greenlight-hue-creativo, sin commit)
Next Step: con el OK de Pedro, commit y push de la rama para probar en su preview de Vercel; `main` queda para su "ship it". 0092 ya está aplicada, así que el orden base-antes-que-código ya se cumplió.

- [x] D1 La caja se llama Comentarios y lee y guarda sólo `comentarios_creativo`. Prueba: tsc 0, `npm test` 0. Sin ver en pantalla.
- [x] D2 H.Ü.E ya no recibe Comentarios ni Peloteo, tampoco en la búsqueda de palabras ni en la sugerencia de legal. Prueba: grep, revisión de código. Sin generar un guión real.
- [x] D3 Interruptor HÜE Creativo por persona, sólo el Master, el Master siempre entra; apagado quita el botón de crear y el servidor rechaza. Prueba: 5 pruebas de `tieneHueCreativo`, 2 de 0092 en la base de prueba. Sin ver en pantalla.
- [x] D4 0092 aplicada en la base real con el OK de Pedro (2026-11-05). Prueba: `produccion._migrations` termina en 20261105120001; 13 de 13 activos con `hue_creativo` prendido.
- [ ] D5 Revisado en el navegador como Master y como persona con el interruptor apagado.
No se hace: borrar Peloteo de la base, del sheet ni del formulario de crear tarea.

**Decisiones tomadas sin preguntar, para que Pedro las confirme:** apagado sólo se quita el botón, «Pegar guión» sigue; el interruptor cubre también «Crear copy con H.Ü.E»; arranca prendido para quien ya tiene login (13 de 13 activos), nuevos apagado, igual que Prisma.
**Deuda:** Peloteo se sigue pidiendo en el sheet y en el formulario de crear tarea, pero ya nadie lo ve (10 de 16 tareas vivas lo tienen). Cambios a Comentarios Leads después de importar no llegan a la tarea (así funciona hoy el sync).

## ✅ 2026-11-04 — Bitácora de actividad y trabajo guardado por persona: EN VIVO (`main` a0cc7f2, deploy dpl_BdmHZNz8oCZ6HHfwSfJ5sDFGkbkk; versión anterior para volver: dpl_DEvuAU41TRZgQr7WogU27LTxZFEH)
Pedro eligió A y 1. A = leer lo que ya se registra y anotar sólo lo que falta. 1 = el trabajo a medias vive en el navegador de cada persona; el PSD no se sube.
Next Step: Pedro abre un PSD real en vivo cuando le toque; no se probó en el navegador porque él dijo "Ship it, skip that". Sin probar también: Safari, disco lleno, sesiones reales de lead y especialista.

**Pieza 1, Admin › Actividad (admin y Master, en pantalla, en la función del servidor y en la base):**
- [x] Se amplió la pestaña que ya existía. Por persona, por proyecto, línea de tiempo; Hoy, 7 días, 30 días, Este mes.
- [x] 0091 APLICADA a la base viva el 2026-11-04 con el OK de Pedro ("Ship the database change"; sólo esa migración, `main` no se tocó): `prisma_actividad`, cliente y archivo en el gasto, rutas `fondo_ampliar` y `rellenar_hueco`, regla de lectura del gasto para admin, funciones de resumen.
- [x] Ruta de eventos: la persona la pone el servidor; lista cerrada; freno por persona. La pantalla PSD ya anota.
- [x] Una iteración: en Formatos, llamadas a la IA y medidas editadas; en prompts, variantes y refinados; en Greenlight, rondas. El tiempo trabajado no se mide.

**Pieza 2, Formatos PSD, trabajo guardado:**
- [x] IndexedDB por persona: PSD, decisiones, ediciones, textos, copias quitadas y fondos con IA.
- [x] Recargar o cerrar vuelve solo. Aviso si no se pudo guardar. Salir por enlace, «Cambiar PSD» o soltar otro PSD pregunta: Quedarme, Descargar archivos, Borrar y salir.
- [x] 14 días sin abrirse se borra, al abrir la pantalla en ese navegador. Ediciones, textos y tipografías por persona. Segunda pestaña no guarda encima.

**Verification:**
- [x] `npm test` exit 0 (lib 662, prisma 975, formatos 785, db 819, import 81, sync 45; 0 fallas), tsc 0, eslint 0 errores, `npm run build` exit 0.
- [x] Navegador local con un PSD inventado y la IA simulada: 12 de 12 medidas iguales píxel a píxel tras recargar, fondo con IA sin otra llamada, las tres salidas, dos perfiles separados, segunda pestaña, caducidad, ZIP sin medidas no dice que ya bajó.
- [x] Actividad en la preview con la sesión real de Master y datos reales, por persona: 12 movimientos, 9 llamadas y US$0.2781 a 30 días, igual a las tablas. Ruta de eventos en la preview: acción inválida 400; una persona forjada en el cuerpo se ignoró; las 2 filas de prueba se borraron. A 1440 la IA y los errores se cortaban: ahora van primero (7dbe93c).
- [x] Seguridad (Opus): 0 críticos, 1 serio arreglado. Código: 11 serios, arreglados; 2 más en la re-revisión, arreglados.
- [x] 2026-11-04, preview con sesión real y Gemini real (PSD inventado de 72 KB, PRUEBA-borrador-ia.psd): 37 s, US$0.0595; al recargar 13 de 13 medidas iguales y 0 llamadas nuevas; pregunta de salida, ZIP y borrar dejan el navegador en 0 filas. La base recibió abrir, gasto `fondo_ampliar` con archivo, recuperar, ZIP y borrar, con la persona correcta. Las tres vistas se leen bien.
- [x] PSD reales de 61 y 72 MB leídos donde están, sin copiarlos: 15 y 36 MB de píxeles, copia en memoria 3 y 7 ms, 13 de 13 acomodos iguales tras clonar, fondo con IA de 26-29 MB vuelve a su fondo. No mide la escritura a disco.
- [x] Especialista en local: Admin dice «Un Especialista no entra a la configuración», sin tabla, ruta de eventos 403.
- [ ] No probado: PSD real grande dentro del navegador (copiarlo a `public/` lo bloquea el clasificador, dos veces), Safari, disco lleno, lead y admin reales con su propia sesión.

**Límites sin arreglar:**
- No sigue a otra computadora; borrar datos del navegador lo borra; lo guardado no va cifrado: otra persona en ese mismo navegador podría leerlo con herramientas de desarrollador.
- Cerrar sesión no pregunta: el trabajo se queda hasta 14 días. Decisión pendiente de Pedro.
- Imagen plana en revisión y cambios sin guardar dentro del editor abierto no se guardan. Recargar cancela una llamada a la IA en curso (sin comprobar si Google la cobra).
- Un PSD enorme congela un momento la pantalla al guardarse (sin medir). Tipografías recordadas no caducan.
- Registro: los eventos del navegador los reporta el navegador y pueden perderse sin red; el freno es por servidor, sin retención ni paginación; el cliente de un evento no se valida contra los activos. Empieza el día que salga en vivo.
- Depende del fondo con IA, que aún no está en `main`.

## 🟡 2026-11-04 — «Ampliar fondo con IA» en el lado PSD, por medida (rama `feat/fondo-ia-psd`, worktree ../greenlight-fondo-ia, sin migración)
Pedro eligió la opción 1 (botón por medida): "with the zoom a lot of the times it brings the other assets right to the edge".
El lienzo del maestro crece a la forma de la medida (`ampliar.ts`), Gemini pinta lo nuevo, el fondo original se cose encima.
Next Step: Pedro prueba en la preview con la IA real; después merge a `prisma`/`main` y, en vivo, sólo con su "ship it".
- [x] Lienzo y maestro corrido; la familia y la zona del canal siguen saliendo de la forma real (`MaestroCaja.forma`).
- [x] Ruta `fondo-ampliar` (mismo gate, tope y gasto que las demás; el gasto se anota como "tamano"; responde JPEG).
- [x] Botón en la tarjeta, cancelar, quitar con «Volver a ponerlo», costo real; PNG, ZIP, editor y PSD editable.
- [x] Pruebas: formatos 719/0, `npm test` y build limpios. `scripts/medir-ampliar.mjs` mide las orillas en PSD reales.
- [ ] Verification: una llamada real en la preview (`x-costo-usd`, peso del JPEG, qué inventa la IA). No probado: Photoshop abriendo el PSD.
- [ ] Límites conocidos, sin arreglar: sólo en memoria (se pierde al recargar, cada medida retiene hasta 64 MB); lienzos de más de 16 M de píxeles no se ofrecen (320×50 desde un 1080×1920); la capa del PSD se llama «Fondo retocado (HÜE)»; `coserAmpliacion` y `rellenoDeLienzo` recorren todo en el hilo de la página.
- [ ] Sin arreglar, comparten con las rutas hermanas: frenos por persona en memoria de cada servidor, tope sin reservar antes de la llamada, llamada cortada sin anotar.

## 🟡 2026-11-04 — «Mover el fondo»: arrastrar a cualquier lado, y rellenar el hueco con IA sólo si se pide
Pedro eligió la opción 3: en 640×100 quiere enseñar más cielo azul. El fondo puede salirse de la medida (`FondoEditado.libre`), el hueco se ve con la orilla en rayas y un aviso naranja, y «Rellenar el hueco con IA» es opcional. Las piezas no se mueven.
Next Step: Pedro dijo "Looks good" en la preview (2026-11-04); en vivo sólo con su "ship it".
- [x] Probado con la IA simulada en la app local: se arrastra de lado, sale el aviso, 1 sola llamada, sin rayas al terminar; arrastrar mientras rellena no mueve nada (firma del canvas igual) y después sí. formatos 733/0.
- [x] Pedro revisó la preview: "Looks good" (2026-11-04).
- [ ] No probado por mí: IA real rellenando (sólo el OK de Pedro), Photoshop abriendo el PSD, Safari.
- [ ] Límites, sin arreglar: el relleno vive en memoria (al recargar vuelve la posición con el aviso y hay que rellenar otra vez); un hueco sin rellenar sale en el PSD editable sin fondo en esa parte; la búsqueda de contraste del «fondo» puede caer en el margen de IA tras «Volver al automático»; la cadena `previa` retiene lienzos en memoria; rellenar el hueco no ofrece también ampliar la forma.
- [x] El aviso verde al terminar ya dice «Hueco rellenado con IA» cuando sólo se rellenó el hueco.

## Tope de Gemini (0088), límites conocidos, sin arreglar (2026-11-02)
- [ ] Un tamaño «ia» que el anuncio ya llena no llama a Gemini, pero el tope lo rechaza igual.
- [ ] Cancelar o agotar el tiempo de una llamada a Gemini no se anota; sin comprobar si Google la cobra.
- [ ] El tope se revisa antes de la llamada: varias en paralelo pueden cerrar el día un poco arriba.
- [ ] Tamaño: falla rara al codificar anota una llamada que no hubo; `derivaDe` que truena tras cobrar no se anota.

## 🟡 2026-10-22 — CTA EN CADA PLANO (rama `feat/plano-cta`, de main, worktree ../greenlight-cta · 0081 APLICADA)
Pedro eligió la opción 1: una caja CTA en cada plano, debajo de Copy in. Antes "Botón CTA:" caía en Copy in sin etiqueta
(decisión vieja en guion.ts) y 4 de 5 formas de escribir el CTA quedaban mal (CTA: suelto → locutor falso "(CTA)";
CTA después del diálogo → el diálogo se iba a Acción; CTA a mitad de línea → se quedaba en Copy in; estático "CTA:" → se perdía).
- [x] Migración 0081: `planos.cta` (text, nullable) + rpc_import_planos escribe cta. Aditiva: segura para el código viejo.
- [x] guion.ts: etiquetas CTA:/Botón CTA:/Boton CTA:/Call to action:/Llamado(a) a la acción:, con o sin negrita; en su renglón,
      a mitad de renglón (no en renglones hablados), antes o después del diálogo, etiqueta sola con el texto abajo. "CTA" sin
      dos puntos y los títulos no se tocan. El CTA no mueve dónde empieza el diálogo. Estático con las mismas etiquetas.
- [x] H.Ü.E lee el pegado (extraerGuion) y escribe el guión (escribirGuion): campo cta en el esquema y el prompt + limpieza en
      código (normalizarCta) sobre lo que devuelve. Aviso amarillo en la vista previa si el texto trae CTA y ningún plano lo tiene.
- [x] Todos los lectores: editor, vista previa, portal, validar, ortografía, autoría, diff/síntesis/ganadores/training, tipos.
      Una sola lista de columnas (COLS_PLANO) en vez de 4 copias.
- [x] Tests: los 5 casos de la tabla + bordes ("señala el CTA", "Acta:", negrita, etiqueta sola) en test-lib; rpc con cta en test-db.
- [x] (1) 0081 APLICADA a la base real 2026-10-22 con el "ship it" de Pedro (runner de `prisma` con --only 20261022120002
      --project-ref ybbrpqzbedaxsmotgtkh). Verificado en vivo: columna `cta` existe; rpc_import_planos sigue sólo para
      postgres/service_role; anon no ejecuta ninguna rutina (0); ledger anotado; prueba con rollback (DO … RAISE): importó
      cta "Pídela desde tu celular" (recortado) y copy_in "Sin anualidad", y quedaron 0 planos de prueba.
- [ ] (2) push del código a main (auto-deploy). Orden original: (1) `node scripts/migrate.mjs` aplica la 0081 a la base real
      (aditiva: el código de hoy no la nota) → comprobar `select cta from produccion.planos limit 1`; (2) recién entonces
      push/merge del código. Al revés, la tarea y el portal ahora truenan con error (antes mostraban un guión vacío y
      ofrecían "Reemplazar todos" sobre planos que sí existen).
- [x] Segunda pasada del revisor de bugs: 6 mejoras, 5 reales (corridas con node antes de tocar código), 1 falsa alarma.
Next Step: push de feat/plano-cta a main (fast-forward sobre 62884e9) → revisar el deploy de Vercel.

### Review (reap 2026-10-22: bugs Sonnet · seguridad Opus · rendimiento/accesibilidad/UI Sonnet)
Arreglado (con prueba):
- SERIO seguridad: la 0081 copiaba el `grant ... to anon, authenticated` de 0030 y le reabría a la llave pública una función
  SECURITY DEFINER que 0056/0061 habían cerrado. Ahora revoke public/anon/authenticated + grant service_role. test-db nuevo:
  "anon/authenticated no pueden ejecutar ninguna rutina de produccion" (falló 1 y 1 con la mala, pasa con la buena).
- SERIO bugs: renglones SIN CTA se alteraban (coma final perdida, "CASHBACK**" → "CASHBACK****"). Ahora salen intactos.
- SERIO bugs: "CTA:" solo + "Pídela" abajo volvía a hacer locutor falso. Ahora mira el renglón siguiente.
- SERIO rendimiento/resiliencia: con el código antes que la migración, las lecturas de planos fallaban EN SILENCIO (guión
  vacío). page.tsx y portal-data ahora truenan; cargarWinners usa must().
- Mejoras: regex cuadrática en separadores (39 000 guiones: 478 ms → 0 ms); "el botón CTA:" a media frase en Acción ya no se
  parte; "Llamado a la acción" sin dos puntos ya no se traga el renglón; "Copy in: … · CTA:" con texto abajo; viñeta/emoji
  antes de "CTA:"; normalizarCta quita el rótulo repetido y no toca campos sin CTA; aviso sin falsos positivos (frase hablada,
  encabezado de columna "CTA" antes del Plano 1) y con texto por modo; CTA en la fila de campos cortos de la vista previa
  (no suma un renglón por plano); placeholder "Texto del botón" igual al del estático (medido: 31 px, una línea a 560 px).
Segunda pasada (revisor de bugs, mismos ojos; 10 de las 15 pruebas nuevas fallan con el código de antes, pasan con el de ahora):
- "Copy in: Sin anualidad · **CTA: Pídela**" y "- **CTA: Pídela**" dejaban "Pídela**" (asteriscos sueltos en la caja del
  cliente). Ahora, si el rótulo se lleva un `**` sin pareja: lo abrió el rótulo → andamiaje, se quita su cierre ("Pídela");
  lo cerraba → se cierra en el copy ("**Sin anualidad**"). `negritaDelRotulo`.
- "CTA:" solo + "Actriz" + "DiDi Card": "Actriz" se iba a CTA. Ahora un renglón con cara de locutor sólo es el botón si el
  de abajo también lo parece Y trae su texto abajo; si no, se queda en el diálogo (igual que sin CTA).
- SFX/GFX/Edición partían en cualquier parte: "GFX: Aparece el botón CTA: amarillo" mandaba "amarillo" a CTA. Ahora usan el
  modo de Acción (sólo tras separador), en el parser, en normalizarCta y en el aviso.
- normalizarCta: "CTA:" solo dentro de copy_in/acción/notas dejaba el texto de abajo en ese campo. Ahora se lo lleva.
- El aviso ignoraba "CTA:" CON dos puntos antes del Plano 1 (lo tomaba por encabezado de columna). Ahora cuenta.
- Falsa alarma: la lookbehind de CTA_TRAS_SEPARADOR con 40 000 espacios tarda 0-1 ms (medido); el segundo entero que se ve
  con ese texto es `limpiarPegado` (`/[ \t]+\n/`, pre-existente, abajo).
- Queda ambiguo a propósito: "CTA:" + "Pídela" + "Descarga la app hoy." sale como locutor "(Pídela)"; un "CTA:" vacío de
  plantilla seguido de locutor es igual de probable. El aviso amarillo lo cubre si ningún plano quedó con CTA.
NO arreglado (decisión):
- El aviso sale sólo si NINGÚN plano quedó con CTA; perder 1 de 3 no avisa. Contar rótulos vs. CTAs por plano es frágil.
- Borradores viejos de H.Ü.E (hue_generations) sin `cta`: se importaron con el código viejo, así que copy_in coincide en los
  dos lados; sólo un borrador creado antes del deploy e importado después daría ruido en "aprende de ediciones".
- COLS_ESTATICO sigue copiado en 3 archivos (fuera de alcance; mismo patrón que COLS_PLANO si se quiere después).
- limpiarPegado corre 3 veces en "Analizar" (barato, módulo perezoso). `/[ \t]+\n/` de limpiarPegado tiene la misma forma
  cuadrática con espacios (pre-existente, sólo un editor con sesión puede dispararlo).
Verificación: npm test exit 0 (lib 605 tras la segunda pasada · db 428 · import 81 · sync 45) · tsc 0 · eslint 0 · next build exit 0 (limpio, .next borrado antes) ·
navegador (banco temporal, sin base): 4 planos con CTA en las 4 posiciones → cada CTA en su caja; aviso aparece con CTA antes
del Plano 1 y se va al escribirlo; estático "CTA:" → Botón CTA; tarjeta del editor y vista cliente (CTA vacío oculto).
NO comprobado: la tarea real con la base real (necesita la 0081 aplicada); H.Ü.E real (extraer/escribir) con el campo cta.

## 🟡 2026-10-08 — MASTER VE TODO (rama `claude/sharp-swirles-54ddbf`, de main · SIN migración · preview pushed)
PEDRO_OVERRIDE: el Master Builder ve TODAS las acciones de la tarea (doer + revisor), asignado o no. Lead/admin igual que antes.
- [x] `veTodo`/`haceDeDoer` en src/lib/task-actions.ts → actionsFor (tablero/Mi Trabajo) + AccionesTarea + panel de correcciones ("Marcar atendido").
- [x] Auditoría server: startTask/submitForReview/moveTask/devolverARevision/setEstadoCorreccion/revisarOrtografia aceptan master
      no asignado; RPC de verbo y triggers no miran asignación → NO hace falta migración (security-reviewer Opus: limpio).
- [x] Tests: +16 casos master/admin en test-lib (fallan contra el código viejo, pasan con el nuevo). npm test exit 0 (1094 ✓, 0 ✗), tsc, eslint, next build ✓.
- [x] Decisiones de Pedro (2026-10-08): sin Retomar con cambios del cliente, sin confirmación, "Marcar atendido" oculto en borradores.
- [x] LIVE-VERIFY como master (preview 144478a, DiDi): Empezar en tarea ajena ✓, Mandar a revisión ✓, Aprobar ✓, Devolver + Marcar atendido ✓,
      cambios del cliente → banner del lead ✓. Arrastre de SPAPVOYSCRIPT5ONEMANINTRO a En revisión → abrió la tarea, siguió En progreso ✓.
      "Mandar a revisión" → diálogo H.Ü.E con 4 sugerencias ✓ → Cancelar (nada movido; las 4 quedaron como "ignoradas" en la estadística de H.Ü.E).
      Nota: el copy "Acciones de Master Builder" vive en la variante "prominente" de AccionesTarea, que ninguna pantalla usa (código muerto, inofensivo).
- [ ] SHIP (merge a main) sólo con "ship it".
Decisiones abiertas: (1) Retomar/Devolver cuando hay cambios del CLIENTE pendientes (hoy: sólo banner del lead; un Retomar apagaría la
bandera sin enrutar); (2) ¿confirmación antes de que el master mande a revisión una tarea ajena?; (3) master asignado solo en progreso ve
"Enviar a cliente" + "Mandar a revisión" (este último secundario); (4) "Marcar atendido" oculto para master en under_review (borrador).
Deuda (pre-existente, NO de este cambio): devolverARevision/startTask no chequean `cambios_cliente_en_lead` en el servidor;
las RPC start/submit no pasan p_actor (auditoría sin actor si el master no tiene fila en track_members);
- [x] Arrastre/menú "Mover" a En revisión (desde En progreso/Correcciones) ABRE la tarea para doer (especialista/master) → corre H.Ü.E.
      Lead/admin siguen moviendo directo (la tarea no les ofrece "Mandar a revisión"). Con cambios del cliente pendientes, directo (sin callejón).
- [x] Cancha del lead gateada en el SERVIDOR: startTask, submitForReview, devolverARevision, moveTask (helper enCanchaDelLead).
Deuda opcional: la misma regla en rpc_move_task (migración; habría que pasar p_as_lead por rpc_task_start/return_review). H.Ü.E sigue siendo
chequeo del navegador (un POST directo lo salta; es advisory por diseño: "mandar de todos modos").
- [x] (72d668e) Mi Trabajo: "Mandar a revisión" ya no es inline → "Abrir para mandar a revisión →" (corre H.Ü.E en la tarea).
- [x] (72d668e) setEstadoCorreccion filtra kind correction_request/client_change y avisa si no tocó nada.

## 🟢 2026-09-08 — H.Ü.E LEE REFERENCIAS · Tier 2: TikTok (caption) + medición (rama `hue-referencias-tier2`, SIN push · SIN migración)
Pedro: "análisis de referencias en video". Evaluación (challenge): el plan original era Whisper (audio-only) → se voltéo a
"lo más barato con más señal primero" y Pedro aceptó: **Step 1 TikTok caption (gratis, in-house, sin infra) → Step 2 medir →
sólo entonces decidir Tier 3 (video real, que SÍ cuesta)**. Step 1 y 2 construidos y verificados hoy.
- [x] **Step 1 — TikTok caption por oEmbed público** (sin llave, sin bajar el video). Extiende 0064 (mismo `referencia_lecturas`,
      mismos estados, mismo bloque de prompt, mismo badge — CERO migración). `tiktokRef()` clasifica liga completa
      (`@usuario/video/<id>`, `/photo/`) y ligas cortas (vm./vt./`/t/`, sin id → las resuelve el oEmbed). Rama `tiktok` en
      `clasificarReferencia` + `leerReferencia` (ANTES de la de Google, si no un TikTok-con-id se ruteaba a `leerGoogle`).
      `leerTiktok` → `parcial` (caption+autor: leímos lo que el autor ESCRIBIÓ, no lo que PASA en el video). SSRF-safe: la
      única petición es a `www.tiktok.com/oembed` con una liga canónica de tiktok.com. Prompt/badge tipo-aware ("caption",
      no "título y autor"). Instagram sigue `no_soportada` (oEmbed murió / bloquea IPs de datacenter → decisión aparte).
- [x] **Step 2 — medición** (captura AUTOMÁTICA, cero código: `hue_generations.referencias` ya loguea toda ref que entra,
      incluida TikTok, sin filtro por tipo). Query de ADOPCIÓN lista: `scripts/refs-impact.sql` (correr con
      `supabase db query --linked --file`). El corte de CALIDAD (editRate borrador→publicado) se lee del Hub de H.Ü.E
      (resumenEdiciones/diffGuion, en vivo) — no es SQL. Necesita que se acumule data (decenas de tareas).
- [x] Verificado: test-lib 529/529 (+8 casos TikTok), test-db/import/sync + isolation + server-actions ✓, lint ✓, tsc (src
      limpio; los 2 errores restantes son `.next` viejo de la rama prisma) ✓, `next build` limpio (sin ruta /prisma → rama
      bien salida de main) ✓. Smoke REAL del oEmbed: TikTok público → 200 + caption con hashtags; id falso → 400 → `error`.
- [x] Security review (Opus): SSRF/ReDoS/XSS limpios (fetch a host LITERAL `www.tiktok.com/oembed`). Cazó un gap SERIO
      de defensa-en-profundidad (la rama `parcial` no envolvía el texto en la cerca anti-inyección + `titulo` crudo) →
      ARREGLADO: fence también en parcial + saneo/cap de título para TODAS las plataformas (una ruta) + cap en origen.
      Re-verificado: tsc src limpio · test-lib 529 · build ✓. Deuda menor anotada: el body del oEmbed no se cap-ea por
      bytes antes de `.json()` (MISMO patrón que el oEmbed de YouTube → endurecer ambos juntos, no crear divergencia).
- [ ] **Decisión de Pedro tras medir**: ¿Tier 3 (video real)? Multimodal (Claude frames + transcripción) vs Whisper-only;
      requiere infra de descarga (Vercel Sandbox / worker) + costo real. NO empezar hasta que Step 2 diga que la ref mueve la aguja.
- [ ] **SHIP** (necesita "ship it"; sólo `git push` de la rama / PR a main — SIN migración). Rama parte de `main`, no de `prisma`.
- [ ] **LIVE-VERIFY de Pedro**: en una tarea, pega en Referencia una liga de TikTok pública → al recargar, bajo "Ver
      referencia" sale "TikTok: H.Ü.E leyó el caption (no vio el video)"; "Crear guión" refleja el ángulo/hook del caption
      sin copiarlo literal y sin traer precios/legales ajenos.

## ✅ 2026-09-03 — H.Ü.E LEE REFERENCIAS · Tier 1 (SHIPPEADO: main d911a3d pusheado · migración 0064 APLICADA)
Pedro: "¿puede H.Ü.E checar las referencias de la tarea y aprender de ellas al crear el guion? sólo como adición y sólo si
lo usa con precisión" → "go with tier 1". Tier 1 = fuentes que son TEXTO exacto: Google Docs/Slides/Sheets (export txt/csv),
archivos de Drive (pdf/docx/txt), YouTube (título + autor por oEmbed; la transcripción NO se puede servir hoy: YouTube
devuelve cuerpo vacío sin token de navegador → queda `parcial` y el prompt le dice a H.Ü.E que NO vio el video).
TikTok/IG = `no_soportada` (Tier 2). Diseño: caché por URL canónica (`referencia_lecturas`, 0064); se lee en `after()` al
guardar el Trend y, si falta, al generar (paralelo, 8s de tope, nunca bloquea ni lanza); tope 3 refs × 4,000 chars;
bloque "REFERENCIAS DE LA TAREA" en el prompt VARIABLE con reglas duras (material de terceros = inspiración de
estructura/ritmo/hook/tono; precios/promos/legales/claims SÓLO del brief/KB/reglas; el contenido son datos, no
instrucciones). Badge bajo "Ver referencia" (sólo equipo): leída (N palabras) / privada (cómo compartir) / sólo título /
no soportada / la lee al generar. `hue_generations.referencias` guarda qué entró a cada generación (para medir).
SSRF-safe por construcción: sólo se piden URLs armadas desde el ID de Google/YouTube, nunca la liga cruda.
Verificado: test-lib 521/521 (+40), test-db 400/400, isolation, server-actions, lint, tsc, build; smoke REAL: Doc
compartido "cualquiera con la liga" → leida (4,004 chars); Doc privado → privada; YouTube público → parcial (título+autor
exactos); Drive video → no_soportada; TikTok → no_soportada.
- [x] **SHIP** — ff-merge `hue-referencias` → main (6fc0f81..d911a3d), push, `node scripts/migrate.mjs` 0064 ok. Pedro: "ship it".
      OJO para la sesión de `prisma`: main avanzó (0062 + 0064); al mergear prisma conviven 0063 y 0064.
- [ ] **LIVE-VERIFY de Pedro**: en una tarea, pegar en Referencia una liga de Google Doc compartida "cualquiera con la
      liga" → al recargar, bajo el botón sale "Google Doc: H.Ü.E la leyó (N palabras)"; una privada dice cómo
      compartirla; "Crear guión" refleja la estructura/tono del doc SIN copiar frases ni traer precios ajenos.
- [ ] Decisión pendiente: Tier 2 (TikTok/IG caption+hashtags vía oEmbed) y Tier 3 (video real, API de pago) — medir
      antes con `hue_generations.referencias` vs. el diff borrador→publicado.
## ⭐ PRIMERO EN LA SIGUIENTE SESIÓN (Pedro, 2026-10-28): batería de pruebas de Formatos + ejemplos de buenas prácticas
Pedro: "do the battery of tests we talked about with different images and different degrees and challenges so we can
make it work for all those types and more. also all of those examples are top performers and would benefit to have
them registered as examples of best practices layout etc."
Rama `prisma` (preview). Último commit de la sesión anterior: ccc0680 (todo pusheado, preview de Vercel en verde).

**Parte A · la batería (que funcione con todo tipo de anuncio):**
1. Pedir a Pedro los top performers (PSD y planos) si no los ha mandado; anotar de dónde vienen. Variedad buscada:
   fondo liso / degradado / foto; producto con sombra; texto de dos tamaños (precio + «m.n.»); pastillas de dos
   colores; recuadros de sólo contorno; anidados; textos claros sobre oscuro y al revés; formas raras (788×1262) y
   las de la lista (4:5, 9:16, 1:1, 1.91:1); legales largos; repetido en el fondo (para «Quitar del fondo» y su IA).
2. Las IMÁGENES de clientes NO van al repo (es PÚBLICO): viven en `~/Desktop/formatos-prueba/` (ya hay PSDs y la
   carpeta b28-imagen-plana). Decidir con Pedro si las lecturas JSON (`scripts/fixtures/lecturas/`, traen textos del
   anuncio) se quedan en el repo o se mueven ahí también; hoy hay una (aec9a8a15486.json, SPGFAPPLE plano).
3. Leer cada plano UNA vez en la preview (la caché 0087 la guarda: lecturas siguientes gratis) y bajar la lectura con
   `select … from produccion.prisma_formatos_lecturas` (sha256 = `shasum -a 256 <imagen>`).
4. Un script de batería (`scripts/bateria-formatos.mjs`, como `probar-lectura.mjs`) que por cada anuncio: rearma el
   maestro, cuenta textos nítidos / fijos / como imagen, mide sombras falsas y manchas del fondo, y saca las 13 medidas
   a una carpeta para ver. Una tabla de resultados por anuncio (qué pasó, qué falló) ANTES de arreglar nada.
5. Arreglar por grupos de falla (la que más anuncios toca primero), con una prueba por cada arreglo, y volver a correr
   la batería entera para ver que nada empeoró (diff de la tabla completa, no sólo los casos tocados).

**Parte B · registrar los top performers como ejemplos de buenas prácticas:**
6. Por cada top performer guardar lo que lo hace bueno: dónde va cada pieza (BRAND, TITULO, precio, HERO, CTA, legal)
   como parte del lienzo, tamaños de letra, márgenes, jerarquía, por proporción (4:5, 9:16, 1:1, 1.91:1, banners).
7. Proponer a Pedro 2-3 maneras de guardarlo (antes de construir): (a) un archivo de referencia en el repo con las
   medidas (sin imágenes), (b) una tabla en la base (necesita migración y "ship it"), (c) usarlo directo como guía del
   acomodo automático (`acomodo.ts`) para las medidas que hoy no tienen acomodo propio. Pedro elige.

**Resultado de la 1ª corrida (2026-10-29):** 12 top performers de Pedro (todos planos 4:5 DiDi Card; 5 son capturas de
~450 px). Lecturas guardadas en `~/Desktop/formatos-prueba/lecturas/`, salida en `~/Desktop/formatos-prueba/bateria/`.
Script `scripts/bateria-formatos.mjs` (escribe con DiDi Sans vía `@napi-rs/canvas`, dev). 11 leídas; 1 rechazada por
pesar 25 MP (límite 16 MP: la app pide achicarla en vez de achicarla sola); la copia chica no llegó a la base.
- **A (10 de 11): piezas pegadas al fondo.** El fondo con degradado o luz suave no pasa la regla de «liso», así que esas
  piezas se quedan pintadas en el fondo (`fijos`). Al cambiar de forma el fondo se escala a cubrir: las pegadas se
  cortan (CTA y tarjeta fuera del lienzo) y las que sí se mueven caen ENCIMA de ellas (logo sobre la tarjeta). 4 ads
  quedan 100 % pegados (foto o degradado): sale la imagen entera escalada, y en la revisión no hay botón para seguir.
- **B: los avisos no ven A.** Las piezas pegadas no son piezas, así que «encima»/«fuera» no las revisan: la tabla dice
  7/13 limpias en un anuncio con el logo sobre la tarjeta. Contar «limpias» no sirve sin mirar las imágenes.
- **C: textos reescritos.** 6 textos de 3 ads no pasan la prueba de tinta (se quedan imagen) y en tarjetas blancas
  quitadas dejan manchas; un CTA salió en itálica (se eligió la cara Italic).
- **D: banners.** CTA a 1.6 px (640×100) y 0.8 px (320×50); legal 3-6 px.

**2ª corrida (2026-10-29, Pedro eligió «Option 3 then 1»), sin commit:** (3) red de seguridad: lo fijo viaja en el
maestro como `pegados` (plano.ts → psd.ts/listo.ts → acomodo.ts); el fondo se corre para no cortarlo (`fondoSinCortar`;
en «igual» las piezas se corren con él sin salirse) y `avisosDePegados` (revisar.ts) avisa «fuera» (cortado / no se
ve) y «encima» (una pieza cae sobre lo pegado, salvo si ya iba ahí en el original). (1) degradados y luz suave:
`asperezaDelAnillo` deja rellenar un hueco sin plano si su anillo casi no cambia de golpe (ruido ≤ 1.6, orillas ≤ 3 %).
Resultado en `~/Desktop/formatos-prueba/bateria-2/`: fijos 132 → 61; anuncios todo fijo 4 → 1 (las rocas); con 0 fijos:
83ed, 1.06.45, 1.08.49, b1cc, d61a. b1cc y d61a se ven bien en 1280×720. Tests: formatos 646/646.
Lo que la corrida destapó (antes escondido por estar fijo), por tamaño:
- [ ] E. Piezas «OTRO» (sin papel) no se ponen en las 7 medidas que no son «igual» → «falta» (82947, 83ed, 1.06.45).
- [ ] F. El brillo/sombra suave de una pieza que no se separa se queda en el fondo como mancha al moverla (82947: la
      tarjeta naranja deja un halo naranja borroso). La sombra sólo se busca con fondo plano (`lumEsperada`).
- [ ] G. 83ed: la lectura cortó el titular en dos («¡Lleva tu DiDi Card y d» / «isfruta…») y el precio sale doble
      (fantasma de «$58,800 m.n.» bajo la pastilla). Revisar esa lectura antes de culpar al relleno.
- [ ] H. 82947: los 2 renglones del titular siguen fijos (anillo con 8 % de orillas) y en 1280×720 quedan enormes con
      la tarjeta y el botón encima; ahora sí se avisa (encima 14).
- [ ] Límite conocido: el relleno suave no inventa un pico de luz escondido detrás de un texto (prueba: ~5 niveles).
- [ ] Opción 2 (IA para fondos de foto: estadio, rocas, capturas) sigue pendiente; Pedro decide.

**3ª ronda (2026-10-29, Pedro: "fix e-h first" + "texts need to be guaranteed editable", sin IA si se puede), sin
commit.** Meta medida en la batería (columna «textos editables»): 38/83 → **83/83, sin IA**. Corridas en
`~/Desktop/formatos-prueba/bateria-3` … `bateria-8` (la buena: bateria-8). Tests formatos 652/652. Lo hecho:
- E: lo «OTRO» toma el papel de sus textos o del más cercano (`rolDeRaiz`); un texto suelto, el de un texto.
- F: dos figuras que se cruzan ya no se quitan píxeles (la más grande va detrás): la franja de la tarjeta de 82947.
- G/H y la causa de casi todo: `medirTexto` medía contra UN color de fondo; en degradado, las letras del lado más
  oscuro no contaban. Ahora el fondo de cada columna (arriba y abajo de las letras). Letras de otro color dentro de la
  caja (`otraTinta`) se borran con el texto.
- Texto que no empata: se reescribe igual con la más parecida, firme (no cursiva ni delgada), marcado `aproximado`
  (la revisión lo dice y deja «Dejar como imagen»); renglones re-partidos a los que se ven
  (`conRenglonesDeLaImagen`); si el track sale absurdo, párrafo en su caja (`capaEnCaja`).
- Texto en fondo de foto: ya nunca se queda pegado: sus letras se rellenan copiando textura de al lado
  (`rellenarConMuestras`, sin IA) y, si va sobre algo pegado (botón, tablero LED), queda ANCLADO al fondo
  (`PiezaCaja.anclada`: se mueve con el fondo en todas las medidas).
Lo que falta (calidad, no editabilidad):
- [ ] Rellenos con muestras dejan manchas en barras/pastillas angostas (legal sobre barra blanca y botón de 1.07.33).
- [ ] 29 de 83 textos van «aproximados» (no empatan con DiDi Sans): revisar a ojo cuáles se ven distintos.
- [ ] En fotos, lo anclado y lo pegado no se mueven y las piezas acomodadas les caen encima (avisos «encima»).
- [ ] 83ed: «6% de CASHBACK*» sale deslavado (color de tinta mal medido).
- [x] «Rehacer el fondo con IA» (Pedro, 2026-10-29: "Build AI background"), sin commit: UNA llamada por anuncio, sólo
      si algo se quedó pegado. La revisión manda el fondo limpio + máscara de lo pegado (`mascaraPegados`) a
      `/api/prisma/formatos/fondo-plano` (Gemini, mismo gate/frenos que «Quitar del fondo»); se pega SÓLO en la máscara
      (`pegarFondoIA`, deriva fuera) y lo pegado sale como pieza por diferencia con el fondo nuevo
      (`soltarConFondoIA`); botón «Deshacer». Probado sin gastar con `BATERIA_IA=simulada` (relleno con muestras en
      vez de Gemini): pegados 29 → 0 en los 6 anuncios que tenían, sin avisos «fuera»/«encima». Tests 657/657.
- [ ] **FALLA (Pedro, preview 2026-10-29): piezas soltadas con huecos** (pantalla del tablero LED transparente).
      Arreglado SIN commit: lo encerrado por la pieza se rellena, se quitan motas de la orilla y se avisa si queda
      hueco (`huecosDe`, > 2 %). Tablero: huecos 43 % → 2.6 %. Tests 659/659. SIGUE MAL (visto en la simulación):
      (a) piezas que se cruzan se llevan pedazos de la otra (rocas: las cajas de beneficios traen un pedazo de la
      tarjeta; la tarjeta trae una muesca); (b) en 1.06.30 salen pedazos de las olas naranjas del fondo como pieza;
      (c) el tablero trae una franja de estadio a la izquierda. Causa: la silueta medida en foto es un rectángulo
      que incluye fondo y vecinos, y la diferencia con el fondo de la IA no separa objeto de fondo parecido.
      Pedro: nada de servicios de pago; dentro de la plataforma. HECHO sin commit: `recortes.ts` corre SlimSAM
      (modelo abierto Apache-2.0, ~39 MB, transformers.js) en el navegador al pedir el fondo con IA y en Node en la
      batería; cada objeto pegado se recorta con puntos dentro de su caja de la lectura y se usa sólo si su caja se
      parece a la de la lectura (≥ 0.6). Con recorte, la pieza ES el recorte (huecos encerrados rellenos) y la IA
      repinta sólo detrás. Simulación: estadio limpio (tarjeta, tablero, botón), 26 de 29 objetos recortados, sin
      avisos de huecos. Los pesos se bajan de Hugging Face (público, sin cuenta); se pueden alojar nosotros después.
- [x] Preview 2026-10-29 (Pedro, Gemini real + recortes): "casi": rayas negras bajo el tablero (pedazos sueltos de la
      base en el recorte), mancha oscura en las puntas del botón (barandal en el recorte) y el aviso fijo del legal no se
      cerraba con el editor abierto. ARREGLADO en 5c45348: recorte sólo con su parte mayor (antes de rellenar lo
      encerrado), orilla afinada contra los colores de la imagen pelando desde afuera (seguro: si abre huecos, recorte
      tal cual), avisos clicables con un Dialog abierto. Tests 660/660, batería simulada 83/83 editables, 0 avisos de
      huecos. Límites vistos: los botones de tiendas de fcc6 (contorno delgado) llevan la foto de adentro; fcc6 600×500
      suma un aviso de contraste del SUBTITULO (5 → 4 limpias); la base del tablero que no entró al recorte puede quedarse
      en el fondo (sin ver con Gemini).
- [ ] PRUEBA REAL de «Rehacer el fondo con IA» en la preview (5c45348, Pedro probando) (≈ US$0.04 por anuncio): estadio (8b81), rocas (fcc6),
      capturas 1.06.30 y 1.07.33. Mirar la unión, que la IA no invente cosas, y el borde de las piezas soltadas.
- [ ] El botón no se probó en el navegador (necesita sesión y subir una imagen): sólo tsc/lint y la lógica en Node.

**Pendientes de esta sesión que entran en la batería:** probar en la preview la IA de «Quitar del fondo» en una imagen
de forma rara (ccc0680, sin probar); el legal de la Biblioteca en una imagen real (061f0c7, sin probar); las opciones de
1/2/3 renglones del legal plano en el editor (sin probar); Google Fonts que el cliente no tiene guardadas no salen en la
barra de texto.


## 🔨 2026-10-30 — PSD sin carpeta BACKGROUND / sombras / resplandores (preview 89e039c)
- [x] Abrir carpetas que envuelven (`desenvolver`) + selector de fondo de respaldo (ab529a1).
- [x] Sombras con su lugar real + fondo nunca más oscuro que lo visible bajo una sombra (9d8673e).
- [x] Resplandor pintado en el fondo con aviso por medida; «mesa» → «artboard» (89e039c).
- [ ] Pedro prueba SPAPTOYBOX en la preview (anchas: Group 5 → TITULO, Group 8 → CTA en «Carpetas con otro nombre»).
- Diferido (de las revisiones, no bloquea): los avisos "se leyeron desde ahí" salen también por artboards que no se
  eligieron; `engordar` no suma el corrimiento de la sombra al margen (una capa estacionada lejos fuera del artboard no
  echa sombra adentro); `traeGuia` se recalcula por nivel (sólo corre en archivos sin fondo arriba). Que el resplandor
  viaje con su pieza: NO (Pedro: nicho → aviso).

## 🔨 2026-10-09 — Prisma › Formatos v2 (rama `prisma`, SIN fusionar main todavía — Pedro: "don't merge yet")
Pedro trae una lista real de un cliente: 9:16 (1080×1920), 1200×627, 320×250, 320×50, 1280×720, 600×500, 876×324,
768×1024, 720×1600, 720×1280, 640×100, 4:5 (1200×1500) — varias NO estándar. Quiere rápido, exacto y lo más barato.
**Diagnóstico de v1:** "escalar parejo + rellenar" no sirve en banners extremos: en 320×50 / 640×100 el anuncio queda de
50×50 / 100×100 (16 % de cobertura) y 876×324 queda en 37 %; además 1 llamada de IA POR TAMAÑO (~$0.60-0.80 por anuncio
con Nano Banana 2) y Gemini redibuja todo el lienzo (sin máscara) → la unión puede notarse.
**Decisiones de Pedro (2026-10-09):** recortar fondo VACÍO está OK (lo intocable = texto, logo, producto, caras, sin
deformar) · REACOMODAR las piezas del anuncio está OK (banners) · los anuncios vienen sobre todo de **Photoshop (PSD)** y
de herramientas de IA (planos) · IA = Nano Banana 2.1.
**Pedro (2026-10-13):** "the assets are always psd files" → los anuncios llegan SIEMPRE en PSD. **Eligió la opción B
("go with B"):** la puerta PSD va PRIMERO (antes del análisis con visión, 3d), con caída a la vía plana cuando el
archivo usa algo que no sabemos redibujar. Regla del día: nada que toque lo vivo (ni fusión a main, ni la base
compartida, ni deploy) hasta que Pedro diga; todo se prueba en este Mac.

**Pedro (2026-10-13, tras ver `con-capas/`):** "the subfolder con capas options look really good" → seguir con B.
**Regla del LEGAL (Pedro, textual):** "legal text should get resized to the most readable size without disturbing the
asset and if it still too small flag it for review" → el LEGAL lleva su PROPIA escala (lo más grande que quepa sin
mover lo demás) y, si aun así queda chico, la medida se marca "revisar". Falta el número de "chico" (propuesta: alto de
mayúscula < 7 px) → confirmar con diseño.
**La guía del equipo** (Pedro la compartió; resumen en la memoria `didi-art-iterations-guide`): carpetas EXACTAS BRAND /
TITULO / SUBTITULO / CTA / HERO / FOOTER / BACKGROUND (en el archivo real cambian mayúsculas → comparar sin mayúsculas ni
acentos, nombre COMPLETO, no "contiene"). El equipo YA adapta con un script de Photoshop (`DiDi_Adaptations_V3.jsx`) y
su bitácora del caso Giant Card (el MISMO PSD de la prueba) reporta: horizontales rehechas casi por completo a mano,
logo / tiendas / legal desproporcionados en chicos (320x50), artes descentrados o fuera del lienzo. Su checklist de
revisión (sección 4) = nuestras comprobaciones automáticas. No trae números de safe zones ni de texto mínimo. En este
Mac NO hay Photoshop. Pendiente de Pedro: el archivo del script (sólo para leerlo), safe zones por medida, y si en el
nombre de entrega cambia también la plataforma (`_FB_` en las mesas vs `_EC_` en el ejemplo de 320x50).

**El script del equipo, leído (2026-10-13, `DiDi_Adaptations_V3.jsx`, 381 líneas, sólo lectura; es un PILOTO atado
a este anuncio):**
- Sus 12 medidas SON nuestras 12. Por medida dice de qué mesa sale (9x16 → 1080×1920, 720×1280, 720×1600; 4x5 → el
  resto) y su "familia": clone · portrait · tall · landscape · landscapeCompact · wide · display · banner. Coincide con
  nuestra regla "la mesa de forma más parecida".
- Acomodo por familia = centro (cx, cy) y ANCHO de cada carpeta como fracción del lienzo; el fondo, a cubrir.
  Intención del equipo: horizontales = texto a la IZQUIERDA y HERO a la DERECHA, pie abajo a todo lo ancho; "wide" =
  tres zonas (texto · beneficios · hero); "banner" = una sola fila; todas las adaptadas llevan `review: true`.
- Por qué dio los problemas de su bitácora (mi lectura del código): (1) mide sólo el ANCHO, nunca el alto → en
  640×100 el HERO sale de ~131 px de alto en un lienzo de 100 y el pie de ~47; (2) usa los límites de la CARPETA
  (con sombras y con capas más grandes que la mesa) → centra mal ("no detectó el centro del arte"); (3) coordenadas
  fijas afinadas a ojo para ESTE anuncio; (4) no revisa choques ni tamaño de letra.
- Nombre de salida: cambia `_4x5_` / `_9x16_` por `_ANCHOxALTO_` en el nombre de la mesa; la plataforma (`_FB_`) NO
  cambia. El `_EC_` del ejemplo de la guía sigue sin explicación → pregunta a Pedro.
**Las 12 medidas desde las piezas (laboratorio `psd-armar.mjs`, usa `psd.ts` de la app):** salida en
`~/Desktop/formatos-salida/12-medidas/` con el nombre del equipo. Familias propias por proporción: igual (misma
forma que una mesa: mismo acomodo a escala) · display · horizontal · ancho · banner; cada pieza se ajusta por ancho
Y alto de su parte sólida; el fondo cubre y conserva el piso bajo el HERO; el pie crece hasta donde quepa (regla del
LEGAL). Revisión automática: nada fuera del lienzo, nada encimado, LEGAL < 7 px de alto de letra → "revisar".
Resultado: 8 sin avisos; 4 marcadas por LEGAL chico (600×500 ≈6.2 px, 640×100 ≈3.5, 320×250 ≈3.3, 320×50 ≈1.7).
El alto de letra del legal es una APROXIMACIÓN del laboratorio (9 px en el maestro): en la app sale del texto real.
RESUELTO (Pedro, 2026-10-13): HERO a la DERECHA como el script del equipo, con volteo de un clic. Las cifras de
letra de arriba eran la aproximación del laboratorio; las reales (del texto del PSD) están en B3.

**Pedro (2026-10-13, respuestas a las preguntas abiertas):**
- NOMBRE de entrega (FB / EC / GG por medida): **ESTACIONADO por Pedro** ("dont worry about the long name will fix
  that later is not really important right now"). No volver a preguntarlo ni invertir en ello hasta que él lo traiga.
  `nombreSalida` se queda como está (cambia sólo la medida).
- ZONAS SEGURAS, respuesta del equipo (textual): "solo en las 4:5, 1:1, 9:16 y 16:9.. a menos q sean escalas directas
  d ellas, no hay nada especifico mas q reglas d buen uso que hay online para tamanos de FB, IG, etc".
  Lo que significa: sólo importan en esas 4 formas (y sus escalas directas); el equipo NO tiene números propios.
  - **Medido (scratchpad `zonas-medir.mjs`):** de las 12 medidas caen en la regla 4: 1080×1920 y 720×1280 (9:16),
    1200×1500 (4:5), 1280×720 (16:9). Ninguna es 1:1. Las 3 primeras conservan el acomodo del diseñador (no se
    mueve nada); sólo 1280×720 la acomoda la herramienta.
  - **Medido:** el maestro 9:16 del propio equipo NO cumple ni la regla más suave: BRAND empieza al 10.5 % del alto
    (regla: 14-15 % libre arriba) y el FOOTER termina al 19.0 % del borde de abajo (regla: 20 % libre). Con la de
    Reels (14 / 35 / 6 %) quedan dentro FOOTER, HERO, CTA y BRAND. Un chequeo estricto marcaría SU original siempre.
  - **Las reglas "que hay online" no coinciden entre sí y no hallé una página oficial** (ver research.md 2026-10-13).
    Lo más citado, 9:16 de Meta: 14 % arriba; abajo 20 % (Stories) o 35 % (Reels); 6 % a los lados. La app ya usa
    15 % / 20 % para historias (`compilers/zonas.ts`). Feed 4:5 y 1:1: la plataforma no tapa la imagen; sólo
    márgenes de buen uso. 16:9: sin número oficial hallado.
  - **DECIDIDO por Pedro (2026-10-13): opción B**, "go with B and build the screen". La zona segura es una GUÍA que
    se prende en la vista de los 9:16 (15 % arriba, 20 % abajo: la misma regla de los prompts, una sola constante en
    `compilers/zonas.ts`). No va en la descarga y nunca marca lo que colocó el diseñador. Hoy la herramienta no
    acomoda verticales por su cuenta, así que la guía no mueve nada; el día que exista una familia vertical, ahí manda.
- Siguen abiertas: letra mínima aceptable del legal (hoy 10 px provisional) · 3-5 PSD más.

### Plan B — puerta PSD (2026-10-13)
**Next Step (2026-10-15):** B15 (editor + botón IA) y B16 (contraste: los dos, la plataforma elige) en la preview.
Pedro prueba. Colchón: Pedro eligió que diseño lo arregle a mano → B18 (PSD por medida). Falta que un diseñador abra los 2 PSD de prueba (Escritorio › formatos-prueba › psd-prueba) y diga si Photoshop acepta los objetos inteligentes.
B19 (rediseño de la página): opción A en la preview; Pedro la probó ("overall looking way better") y pidió 3 arreglos (vista grande, contraste en medida editada, editor a la forma de la medida): hechos el 2026-10-15, falta que los pruebe.
Reels se queda sin zoom (Pedro: "yes leave reels as it is").
**Antes:** B9 (Google + exclusivas + selector de cliente) construido; falta cerrar la revisión y
subir. La prueba de punta a punta de tipografías espera el "ship it" de 0079 + bucket. 320×50 se queda igual
(Pedro). Después: que pruebe la preview con su PSD y las DiDi; B4.
**Antes (Pedro, 2026-10-13, al ver la pantalla):** (1) que las medidas CHICAS no pierdan calidad: nítidas y
legibles ("they need to be crisp and high quality in order to have them legible"): proponerle 2-3 caminos y que
elija · (2) la guía de zona segura debe decir de QUÉ app: un selector de canal ("if you want to check safe zones
select a Channel and then it shows you") en vez de un genérico "la app tapa aquí" · (3) qué hacer con un PSD muy
grande. Después: B4 y una familia propia para verticales altos (720×1600) y para 1:1.
**Propuesto a Pedro 2026-10-13 (espera su elección; nada construido):** nitidez → A filtro más fino al reducir · B dar más lugar al texto en
las 3 medidas chicas (quitar piezas por prioridad hasta que la letra llegue al mínimo) · C redibujar el texto vivo con la tipografía DiDi
(pide los archivos de la fuente). Recomendado: B + A; C después. Medición en `tasks/research.md` (2026-10-13). Zona segura → selector de canal,
sin canal por defecto, con cifras marcadas "aprox." hasta confirmarlas. PSD muy grande → dejar el rechazo de hoy con un mensaje que diga qué
hacer; elegir mesas sólo si aparece un caso real. Preview de Vercel del commit 9a9f901: `success` (estado de GitHub, 2026-10-13).
Que Pedro pruebe la pantalla en la preview (HÜE Prisma › carta "Adaptar a formatos") con su PSD y con 3-5 más.
Esperando de Pedro: letra mínima aceptable del legal (hoy `LETRA_MIN_PX = 10`, provisional) · más PSD. El nombre
largo: estacionado por él.
- [x] B0. Laboratorio FUERA del repo, guardado en `~/Projects/greenlight-psd-lab/` (`psd-leer.mjs` lector ·
      `psd-mesas.mjs` informe por mesa + resizer de hoy · `psd-piezas.mjs` piezas + acomodo horizontal ·
      `psd-correr.mjs` y `hacer-psd-falso.mjs` ensayo con PSD inventados). Trae su propio `ag-psd`; usa `sharp` y el
      motor de Formatos de este repo por ruta absoluta.
      Probado con 2 PSD inventados: lee capas y grupos, ignora las ocultas, mide la FIDELIDAD (nuestro pintado simple
      vs la copia aplanada que guarda Photoshop: 0.00 % distinto en el limpio, 1.48 % en el que trae una sombra que no
      redibujamos → cae a la vía plana), separa fondo / piezas y arma "fondo aparte" en las 12 medidas.
- [~] B1. Leer los PSD REALES con el laboratorio. **1 de N leído (2026-10-13): `APGIANTCARDUGC 2.psd`** (DiDi Card,
      72 MB, RGB 8 bits, CON copia aplanada). Salida en `~/Desktop/formatos-salida/` (`psd-mesas.mjs`). Hallazgos:
      - **Dos mesas de trabajo en un archivo**: 9:16 (1080×1920) y 4:5 (1200×1500), hechas a mano por el diseñador
        (en 9:16 el CTA baja y el logo se recorre: ya "reacomodan"). → partir por mesa y, para cada medida, salir de
        la mesa de forma más parecida.
      - **7 grupos con nombre por mesa** (31 capas c/u): Background · HERO · TITULO (EYEBROW, HEADLINE) · Subtitulo
        (BENEFIT_01/02) · CTA · BRAND · FOOTER (APP STORES, LEGAL). Los grupos YA dicen qué es cada pieza.
        PREGUNTA A PEDRO: ¿todo el equipo arma así los archivos (misma plantilla)?
      - **El pintado simple NO alcanza**: 31-32 % de píxeles distintos a Photoshop. Por pieza (9:16 / 4:5): BRAND
        0.0/0.0 · CTA 3.4/3.8 · Background 4.7/11.6 · TITULO 6.0/5.1 · Subtitulo 23.3/23.0 · FOOTER 46.5/45.3 ·
        HERO 79.2/83.8. Causas: capas de ajuste con recorte (levels, hue/saturation, black & white), modos de
        fusión (multiply, darken, linear burn, lighter color, vivid light), efecto solidFill (color overlay) y
        objetos inteligentes. FORMAS y POSICIONES sí coinciden; lo que falla es el COLOR.
      - **Resizer de hoy sobre el anuncio real** (vista previa, juicio mío): bien en 7 medidas (1080×1920,
        1200×1500, 768×1024, 720×1280, 720×1600, 600×500, 320×250); MAL en las 5 horizontales (1200×627, 1280×720,
        876×324: anuncio chico con franjas estiradas a los lados; 320×50 y 640×100: diminuto).
      - **Ajuste al diseño de B:** las capas dan DÓNDE está cada pieza y su SILUETA (alfa); el COLOR sale de la copia
        aplanada de Photoshop (fiel por construcción; en los bordes se "des-mezcla" contra el fondo limpio). Lo único
        que hay que pintar nosotros es el FONDO LIMPIO (grupo Background: 3 modos de fusión + hue/saturation) y se
        comprueba contra la copia aplanada donde ninguna pieza lo tapa. Sombras (linear burn / darken) = capa
        multiplicativa que se vuelve a aplicar. Falta PROBARLO en este archivo antes de escribir B2.
      Faltan más PSD (otros diseñadores / otros clientes) antes de fijar reglas: un archivo no es una plantilla.
      - **PROBADO el mismo día (`psd-piezas.mjs`, laboratorio):** con multiply / darken / linear burn / lighter color /
        vivid light pintados, nuestro fondo difiere de Photoshop en 1.8 % (4:5) y 0.8 % (9:16) de lo visible ANTES
        de corregir; el resto se corrige con un relleno suave ("push-pull") de la diferencia. Autoprueba (rearmar
        las piezas en su lugar): **0.69 % (4:5) y 0.04 % (9:16)** de píxeles distintos, contra 31-32 % del pintado
        simple. Ninguna pieza tapa a otra en este archivo (0.0 %). Con un acomodo de 2 columnas (HERO a la
        izquierda; BRAND, TITULO, Subtitulo, CTA, FOOTER en columna) salieron 1200×627, 876×324 y 1280×720 limpios
        (en `~/Desktop/formatos-salida/con-capas/`). Sin IA, $0.
      - Pendientes que la prueba dejó a la vista: (1) en 876×324 el LEGAL queda ilegible (~5 px): hace falta regla
        de tamaño mínimo de texto / qué hacer con el legal en medidas chicas → decide Pedro; (2) los roles se
        sacaron del NOMBRE del grupo y `/titul/` agarró "Subtitulo" antes que "TITULO" (anclar los patrones; mejor
        un mapa de nombres confirmado por Pedro); (3) máscaras de capa ignoradas (aquí no afectó); (4) piezas que se
        tapan entre sí: sin resolver (aquí no hubo); (5) banners 320×50 / 640×100: otro acomodo (una fila, sin HERO
        o con HERO recortado) → decidir qué piezas entran.
- [x] B2. `src/lib/prisma/formatos/psd.ts` (puro: sin sharp ni DOM; Node, navegador y Web Worker). HECHO 2026-10-13,
      SIN commit: `leerPsd` (estructura primero con `useRawData`, límites, píxeles por capa a pedido, mesas de
      trabajo, máscaras de capa, halos de efectos) · `rolDe` (nombre COMPLETO de la guía, sin mayúsculas ni acentos)
      · `despiezar` (fondo limpio + piezas resueltas de ABAJO hacia ARRIBA contra lo ya armado, color del aplanado,
      sombras como mapa multiplicativo) · `rearmar` · `despieceUsable` (rearmado ≤ 2 %, fondo ≤ 10 % de textura que
      no coincide, pieza tapada u oscurecida ≤ 2 %) · `ErrorPsd` con motivo → vía plana.
      **Dependencia nueva: `ag-psd` ^31.0.3** (package.json + lock). 16 modos de fusión por canal + lighter/darker color.
      **Reap (2026-10-13):** code-reviewer (sonnet) + security-reviewer (opus), los dos sólo leyendo.
      - Reproducidos con PSD sintéticos ANTES de arreglar y ahora con test: sombra paralela que dejaba fantasma en el
        fondo (dif. 92 → 0) · velo de una pieza de arriba que se aplicaba dos veces sobre una de abajo (51 → 0) ·
        tinte que se perdía bajo una pieza grande (23 → 6) · fondo negro que volvía la sombra negro sólido.
      - Arreglados sin reproducir (por lectura, baratos): 4º canal del aplanado ignorado · errores de decodificación
        → `ErrorPsd` · mesa con coordenadas no enteras · Relleno de capa.
      - Seguridad (archivo ajeno; se lee en el navegador de quien lo sube): tope de bytes (250 MB), de ÁREA de
        lienzo (60 MP) y de capa/máscara (48 MP), de piezas (40) y de memoria del despiece (1.5 GB) ANTES de
        reservar · canales en ZIP rechazados (el PSD real sólo trae crudo y RLE) · PSB rechazado por cabecera ·
        `totalMemoryLimit` 64 MB al leer · nombres del archivo sin caracteres de control/dirección y ≤ 120 ·
        copia de la entrada si es una vista parcial de su búfer.
      - Hallado al correr el PSD real tras la reescritura: la sombra del HERO es un rectángulo OPACO blanco →
        "tapaba" 90 % del FOOTER; ahora la fuerza de sombra = alfa × lejanía del blanco, y sólo cuenta si se nota.
      - **Segunda pasada de los MISMOS dos revisores (sobre el código arreglado):** botón al 0 % de Relleno con
        contorno interior desaparecía (ahora la silueta es la forma completa cuando hay efectos, con aviso) · los
        halos se sellaban con fuerza 1 y una sombra tenue del titular "tapaba" al HERO (ahora fuerza = opacidad del
        efecto; el resplandor sólo aparta su zona; cada píxel cuenta una vez) · máscara "ocultar todo" sin pintar ·
        umbral de lo visible igual al de lo medido (multiplicar casi blanco ya no da sin-fondo) · capa estacionada
        fuera de la mesa cuya sombra entra · halos: a lo más uno por tipo y la capa se decodifica una vez ·
        presupuesto de memoria cuenta 15 bytes por pieza (tope 2 GB) · tamaño revisado ANTES de copiar la entrada.
        Los 4 tests nuevos de esta pasada se vieron FALLAR quitando cada arreglo (mutación) y pasar al restaurarlo.
      Tests: `scripts/test-formatos.mjs` **104/0** (antes 67). `npm test` completo: lib 481/0 · prisma 975/0 ·
      formatos 104/0 · db 543/0 · import 81/0 · sync 44/0. tsc y eslint limpios. PSD real: fondo 0.00 % y rearmado
      0.03 % en las DOS mesas (antes 0.70 % en 4:5), las dos usables, ~0.4 s por mesa.
      **B2 queda cerrado en código; SIN commit.** Los arreglos de la segunda pasada NO pasaron por un tercer
      revisor (tope de 3 vueltas; el archivo se vuelve a revisar cuando se conecte a la pantalla, B5).
      **Deuda anotada (no bloquea):** búferes de alfa/sombra por pieza recortados a su caja (hoy miden la mesa
      entera; lo acota el tope de memoria) · validar las tablas RLE antes de decodificar · resplandor exterior no
      viaja (se avisa) · contorno grueso en formas redondas: la silueta se engorda en CUADRADO (se pasa ~0.4×radio
      en las diagonales; con contornos de 1-4 px no se nota) · `npm audit --omit=dev`: 6 avisos previos (next, nodemailer, source-map-js, sprintf-js vía
      mammoth), ninguno de ag-psd visto en la salida.
      **Requisitos que B5 hereda:** leer el PSD SIEMPRE en un Web Worker con reloj que lo mate (un archivo hecho con
      mala intención aún puede colgar a la librería dentro de `leerPsd`); revisar `File.size` antes de leerlo;
      pintar avisos, motivos y nombres como TEXTO, nunca HTML; lo que acabe en nombre de archivo pasa por
      `limpiarNombre` (geometria.ts).
- [x] B3. Acomodo en la app. HECHO 2026-10-13 (la lógica aquí; pintado en la pantalla en B5).
      `src/lib/prisma/formatos/acomodo.ts` (puro: sólo cajas y números): `elegirMaestro` (la mesa de forma más
      parecida) · `familiaDe` (igual / display / horizontal / ancho / banner) · `acomodar(maestro, W, H, { heroLado,
      zona })` · `sePuedeVoltear` · `nombreSalida` (cambia `_4x5_` por `_1200x627_`).
      - **Decisión de Pedro (2026-10-13): opción B = HERO a la DERECHA por omisión (como el script del equipo) + un
        volteo de un clic a la izquierda.** `heroLado: "izquierda"` da el espejo exacto (probado).
      - Cada pieza se ajusta por ancho Y alto de su parte sólida (el script del equipo sólo miraba el ancho).
      - Regla del legal (Pedro): con la forma del maestro, el pie recupera lo que la reducción le quitó (crece sobre
        su borde de abajo hasta el ancho útil o la pieza de arriba) y NUNCA queda más grande de como lo dejó el
        diseñador; a la medida del maestro no se mueve nada. En los acomodos nuevos el pie lleva su propia escala
        (tope 1.15× y una franja del alto). Si la letra queda < `LETRA_MIN_PX`, aviso "letra".
      - La letra real sale del PSD: `psd.ts` ahora da `letraPx` por capa de texto y `letraMinPx` por pieza (tamaño ×
        escala de la transformación). El legal de este archivo mide 16.0 px en las dos mesas.
      - Avisos por medida (lo medible de la sección 4 de la guía): pieza sin lugar ("falta") · fuera de la medida ·
        dentro de la zona segura · dos piezas encimadas · letra chica.
      - PSD real, 12 medidas: 9 sin avisos; 320×250, 640×100 y 320×50 marcadas SÓLO por letra chica (legal 5.9 /
        6.2 / 3.1 px). Letra más chica en las demás: 10.8 px (600×500) a 18.4 px (1200×627, 1280×720).
      - **Reap (code-reviewer, sólo leyendo): 4 SERIOS, los 4 reproducidos con números ANTES de arreglar y ahora
        con test.** (1) el pie crecía ENCIMA de una pieza que tuviera al lado (sólo miraba a la de arriba): ahora cada
        tamaño se prueba contra todas las piezas · (2) una zona segura más grande que la medida daba tamaños
        NEGATIVOS: ahora se avisa y se acomoda sin ella (tope 75 % de un lado; NaN/negativos cuentan como 0) · (3) un
        legal aplanado (sin letra medible) nunca se marcaba: ahora se avisa en cuanto se reduce · (4) una medida
        vertical lejos de la forma del maestro salía con el acomodo del maestro, chico y sin aviso: ahora aviso "forma".
        De paso: caja vacía o con NaN → aviso (antes se perdía callada) · carpeta repetida → aviso propio ·
        `nombreSalida` recibe la mesa y cambia la ficha con SU forma (un nombre con promo "2x1" ya no se rompe; ve la
        medida al principio y al final) · `elegirMaestro([])` → −1 · `acomodar` rechaza Infinity.
        No tocado (dicho por el revisor, inofensivo): no se registra cuánto se corre el ancla del fondo al amarrarlo.
      - Tests: `scripts/test-formatos.mjs` **128/0** (antes 104): las 12 medidas contra el reparto del script, el
        maestro intacto, el volteo, zona segura, nombre de entrega, y 2,418 casos de maestros raros × medidas × lado
        × zona (números finitos, fondo que cubre, nada fuera, nada encimado, el pie no crece sobre nadie, toda pieza
        colocada o avisada). 30 mutaciones probadas (romper el código a propósito): 29 hicieron fallar un test; la
        otra era una condición redundante y se quitó. `npm test` completo: lib 481/0 · prisma 975/0 · formatos
        128/0 · db 543/0 · import 81/0 · sync 44/0. tsc y eslint limpios.
        Los arreglos de la revisión NO pasaron por un segundo revisor; el archivo se vuelve a revisar en B5.
      - El laboratorio (`~/Projects/greenlight-psd-lab/psd-armar.mjs`) ya sólo PINTA: lee y acomoda con el código de
        la app. Salida para Pedro: `~/Desktop/formatos-salida/12-medidas/index.html` (12 medidas + sección "El
        volteo" con las 5 que se pueden voltear). Miradas una por una antes de enseñarlas.
      - Limitaciones a la vista: 720×1600 conserva el acomodo del 9:16 centrado (queda aire arriba y abajo; el
        script del equipo tiene una familia "tall" aparte) · una medida vertical lejos de la forma del maestro cae
        en "igual" sin acomodo propio · un solo PSD real probado · la zona segura es opcional y nadie la manda aún.
- [ ] B4. Banners delgados (320×50, 640×100): la fila ya existe (marca · título · beneficios · hero · botón + pie)
      y no se enciman, pero la letra queda chica y se marca. Falta decidir CON EL EQUIPO qué piezas se quedan fuera
      en esas medidas (¿legal en una línea aparte?, ¿sin beneficios?) y partir el FOOTER en LEGAL / APP STORES.
- [x] B5. La pantalla de la puerta PSD. HECHA 2026-10-13 (Pedro: "go with B and build the screen, also remember to
      add the resizing card here as well"). Alternativas descartadas: meterla en la pantalla de imagen plana (esa
      necesita la 0078, estacionada) · leer el PSD en el servidor (Vercel corta los cuerpos a 4.5 MB; el PSD pesa 72).
      - Ruta nueva `/prisma/formatos/psd` (`app/(app)/prisma/formatos/psd/page.tsx`): sólo el gate de HÜE Prisma (flag
        de Prisma + rol). NO usa el interruptor de Formatos: no toca la base ni cuesta, todo pasa en el navegador.
      - `components/prisma/formatos/psd.worker.ts`: Web Worker que lee y despieza; la página lo mata a los 120 s.
        Una mesa que falla no tumba a las demás; si todas fallan por lo mismo, ese es el mensaje (p. ej. "guárdalo
        con Maximizar compatibilidad").
      - `lib/prisma/formatos/listo.ts` (puro, sin `ag-psd`): lo que cruza del worker a la página + topes. La página
        sólo importa TIPOS de `psd.ts`, así la librería vive en el worker.
      - `components/prisma/formatos/pintar.ts`: pinta cada medida en un <canvas> (fondo que llena, piezas de abajo
        hacia arriba, sombras en "multiplicar", reducción por mitades).
      - `components/prisma/formatos/formatos-psd.tsx`: soltar el PSD · una tarjeta por medida con su vista, "Voltear"
        donde hay columnas, "Voltear todas", guía de zona segura en 9:16, avisos, PNG por medida y ZIP · pegar la
        lista del cliente (arranca con las 12 del equipo, tope 30).
      - `acomodo.ts`: `MEDIDAS_EQUIPO`, `zonaGuia`, `acomodarMedida` · `geometria.ts`: `limpiarNombre(base, max)` (el
        nombre de entrega del equipo pasa de 50) · `compilers/zonas.ts`: `ZONA_HISTORIA_PCT`.
      - **La carta en el inicio de Prisma:** cuarta carta "Adaptar a formatos" junto a las tres (4 en fila cuando la
        columna da, 2 × 2 si no). Sustituye a la fila ancha que dependía del interruptor de Formatos.
      - **Probado en el navegador (localhost, PSD real de 72 MB):** 12 medidas en ~0.9 s · mismas 3 marcadas que el
        laboratorio · píxeles contra los PNG del laboratorio: idénticos a la medida de la mesa (dif. media 0.01),
        0.5-3.2 niveles en las demás por el remuestreo (≤ 2.75 % de píxeles a más de 24 niveles) · "Voltear" con un
        clic real pasa el HERO de lado · PNG y ZIP (12 entradas) con el nombre del equipo, interceptados sin guardar
        archivo · archivo que no es PSD y PSD sin BACKGROUND dan su mensaje · un nombre de archivo con `<script>` sale
        como texto · 375 px sin scroll horizontal · consola sin errores.
      - **Reap (3 revisores en paralelo, sólo leyendo: salud + rendimiento, seguridad [opus], accesibilidad + UI).**
        Ningún CRÍTICO. SERIOS arreglados, cada uno comprobado después en el navegador:
        · dos archivos casi a la vez arrancaban dos lectores y el viejo podía pisar al nuevo → cada lectura toma un
          turno, el cuadro se cierra antes del primer `await`, y sólo el worker vigente puede cerrar la lectura
        · si el worker no arrancaba, el reloj giraba para siempre → try/catch + `onmessageerror`
        · el ZIP podía salir con menos archivos y decir "listo" → todas las fotos se toman en el mismo instante y, si
          falta una, no se entrega · nombres repetidos en el ZIP ya no se pisan
        · una vista que no se podía pintar quedaba en blanco con palomita → se avisa en su tarjeta y no va al ZIP
        · (seguridad) un PSD hecho a propósito podía pasarle >1 GB de píxeles a la página → tope de mesas (24) y de
          bytes que cruzan (600 MB) en el worker, tope de píxeles de la lista de medidas (80 MP), y el worker se
          suelta ANTES de armar los lienzos. Confirmado seguro: nada sale del navegador, los nombres y textos del
          archivo se pintan como texto, el gate es el de HÜE Prisma.
        · (accesibilidad) `lang` en la pantalla y en los textos del motor · el foco vuelve al cuadro al cambiar de
          PSD, cancelar o fallar · "Voltear" es una acción (sin `aria-pressed`), dice de qué lado quedó y se anuncia
          · la lista pegada se anuncia · las notas del archivo cuentan en el resumen y tienen título
        También: soltar el PSD en cualquier parte de la página (antes, fuera del cuadro, el navegador se lo llevaba) ·
        botón "Cancelar" mientras lee · "Voltear todas" voltea cada una · insignia "Revisar" junto a la medida ·
        avisos en ámbar y con letra normal · el panel ya no se mete bajo la barra de arriba (también en la pantalla de
        imagen plana) · textos más claros · la carta usa un color propio (verde; el cian es de "Crear video").
        NO hecho (anotado, no bloquea): exportar JPG además de PNG (decisión de producto: los banners de Google
        tienen tope de peso) · repetir el botón del ZIP al final en el teléfono · mandar una mesa por mensaje para
        bajar el pico de memoria · hook `useLectorPsd` · contraste del borde del textarea (token global `--input`)
        · anillos de foco que recorta `.prisma-root{overflow-x:clip}` (sin confirmar). Los arreglos del reap NO
        pasaron por una segunda ronda de revisores: se comprobaron uno por uno en el navegador.
      - Tests `scripts/test-formatos.mjs` **146/0** (antes 128). 15 mutaciones nuevas, las 15 atrapadas. `npm test`
        completo: lib 481/0 · prisma 975/0 · formatos 146/0 · db 543/0 · import 81/0 · sync 44/0. tsc, eslint y
        `npm run build` limpios (la ruta `/prisma/formatos/psd` sale en el build).
      - Limitaciones a la vista: los avisos del motor salen sólo en español aunque la pantalla esté en inglés · 1:1
        desde un 4:5 conserva el acomodo del diseñador con aire a los lados · 720×1600 igual, con aire arriba y abajo
        · no hay "ver grande" (la descarga es el tamaño real) · un solo PSD real probado.
- [x] B6. Lo que Pedro pidió al ver B5 (2026-10-14): "do A, B and C" (nitidez) · zona segura por canal con sus cifras
      de TikTok · "A and B now" (PSD grandes). Commits f594f52 · 1fcd249 · f8b9655 · e99b44b (rama `prisma`).
      - **Zona segura por canal** (`acomodo.ts` `CANALES`, `zonaCanal`): selector, sin canal por defecto; IG/FB
        Stories y Reels "aprox."; TikTok con las cifras de Pedro (arriba 200, derecha 120, abajo 300 de 1080×1920).
      - **PSD grandes A+B**: mensajes "Qué hacer" · `adelgazar.ts` quita lo que no se usa antes de leer (PSD real
        71.8 → 21.8 MB, mismo despiece) · elegir mesas cuando hay más de 4 · una mesa enorme se lee reducida.
      - **Nitidez A** (`nitido.ts`): filtro propio Lanczos-3, igual en todo navegador; identidad exacta; 12 medidas
        en ~0.9 s. **B** (`acomodo.ts`): en medidas chicas se quita el legal y luego el subtítulo y el texto gana
        lugar; 320×50 sigue con el título a 6.9 px (marcado).
      - **Nitidez C** (`textos.ts`, `escritura.ts`, `textosDe` en `psd.ts`): con las tipografías soltadas, cada texto
        se prueba contra Photoshop y sólo si coincide se vuelve a escribir. PSD real: 10 de 12. El legal (16 px) da
        0.218 contra el tope 0.20 en su lugar exacto (el navegador dibuja la letra 10-14 % más gruesa que Photoshop)
        y se queda como imagen; NO se aflojó la prueba para que pase. Medido: en las medidas chicas C sale casi
        igual de nítido que A (de +6 % a -15 % en salto de borde): A ya hacía el trabajo. Donde C ganaría es al
        AGRANDAR texto, y en este PSD sólo el legal se agranda (×1.15 en 1280×720 y 1200×627).
      - Tests formatos 213/0; 20 mutaciones de C, las 20 atrapadas (4 se escapaban al principio: se cerraron).
        `npm test` completo verde, tsc, eslint y build limpios. Navegador: carga limpia 0 errores, voltear y ZIP (12).
      - Limitaciones: cursivas de la variable no se cargan · texto con efectos, fusión, máscara o capa encima va
        como imagen · tipografías recordadas sólo en ese navegador · 320×50 título 6.9 px.
      - **Reap (5 revisores en paralelo, sólo leyendo; 2026-10-14).** Ningún CRÍTICO. Arreglados y comprobados en el
        navegador (carga limpia, 0 errores): soltar un .zip/.woff2 con resultados ya no los borra (aviso) · el foco
        va a "Cancelar" tras "Leer las marcadas" y a "Agregar" tras "Olvidar" · aviso "Sin legal en N medidas" junto
        al ZIP · el ZIP espera a que se pinten todas las vistas (antes: "faltaron 12" si se pulsaba pronto) · la
        prueba de textos salió del pintado (si falla no tumba la pantalla) y cuenta bien: un texto que pasó en una
        pieza que va como imagen ya no cuenta como escrito · margen alrededor de la tinta (una palabra que salta de
        línea ya no pasa) · tipografías: topes ANTES de leer (20 MB c/u, 200, 200 MB total), registro por pestaña
        (volver a la pantalla no carga otra copia; "Olvidar" las saca de verdad), IndexedDB con conexión cerrada,
        transacción esperada y topes (60 archivos / 100 MB), sólo se recuerdan las que cargaron · `fuentesDe`
        blindado contra archivos hechos a propósito (tabla de 65 535 nombres: 1 ms) · texto con >64 cambios de
        estilo o tinta >4 MP va como imagen · PSB rechazado antes de recorrerlo y "ya sin los originales" sólo si es
        verdad · cifras del canal a la vista (TikTok en px de Pedro) y anuncio al elegirlo · "proporción" en vez
        de "forma" · "mesa 0 de N" · plurales de tipografías · títulos de tarjeta como encabezados · `lang` bien
        puesto · etiqueta de zona que puede bajar de línea. Tests 221/0; 8 mutaciones nuevas, todas atrapadas.
        NO hecho (anotado): reducir más las mesas enormes para pintar rápido (si luego se pega una medida mayor,
        saldría agrandada: pide decidir) · filtro en un worker · `base` sólo cuando hay tipografías · leer el final
        del PSD en menos pasos · arrastrar con resaltado en la tarjeta (se cambió el texto a "Arrastra a esta
        página") · confirmar "Olvidar" (las tipografías se vuelven a soltar; el archivo original no se toca).
- [x] B7. El legal (Pedro, 2026-10-14: "keep the legal as an image unless loosening the check would make it crispier
      and more readable, whatever makes it better"). Medido en el PSD real antes de decidir:
      - **Bug de fondo encontrado:** el legal escrito salía MUCHO más oscuro que el de Photoshop. No era el navegador:
        Photoshop mezcla el texto con lo de abajo en gamma 1.45 («Blend Text Colors Using Gamma», Ajustes de color).
        Con 1.45 se reproducen sus 6 textos a 0.2-1.5 niveles; con la mezcla normal (la nuestra) a 1.4-11. El legal
        (capa al 60 %) salía 131 donde Photoshop da 146. Arreglo: `gammaDeTexto` (psd.ts) averigua en cada PSD cuál
        de las dos usó (orillas de sus letras contra la copia aplanada; PSD real: 1.45 en las dos mesas) y `encima`
        (nitido.ts) mezcla el texto escrito igual. Afecta a TODO texto escrito: la letra oscura ya no sale más gruesa
        de lo que se veía en Photoshop.
      - **A su tamaño, píxeles de Photoshop:** pieza a menos de 2 % de su escala → no se escribe (`ESCRIBIR_LEJOS_DE_1`).
        Comprobado en el navegador con las DiDi cargadas: 1080×1920 y 1200×1500 salen idénticas, 0 píxeles distintos.
      - **El legal se escribe:** con la gamma, el legal escrito tiene el tono de Photoshop y orilla de 88 (la de
        Photoshop a su tamaño) donde la imagen da 74 al ampliarlo ×1.15 y 78-80 al reducirlo; a ×0.69 empatan (92 con
        enfoque). Para que pase, `TEXTO_DIF_MAX` 0.2 → 0.3, medido antes: con su tipografía los textos dan 0.035-0.218;
        con otro grosor de la familia, 0.392 o más (6 textos × 5 grosores × 2 mesas). PSD real: 12 de 12 se escriben.
      - Tests 228/0; 9 mutaciones, 8 atrapadas; la que se escapa (contar también píxeles llenos al medir la gamma) no
        cambia nada en este tamaño: sólo pesaría con más de 20 000 píxeles llenos antes que las orillas.
- [ ] B8. Tipografías por cliente (Pedro, 2026-10-14, eligió la opción 1: "1 and leave it"; 320×50 se queda igual).
      Se suben UNA vez en Admin › Marcas, en la tarjeta del CLIENTE (DiDi cubre Card y Préstamos); Formatos pide
      por nombre las que le faltan al PSD y las carga solo. Nadie elige nada.
      - [x] Migración 0079 `produccion.tipografias_cliente` (en B9 pasó a `produccion.tipografias`) (cliente, archivo, ruta, sha256, bytes, nombres[]),
            RLS master-only, escribe service_role · bucket PRIVADO `greenlight-tipografias` en setup-storage.mjs
            (letra con licencia: sólo el equipo con sesión la baja, por URL firmada de 10 min). SIN APLICAR.
      - [x] `lib/prisma/formatos/tipografias.ts` (puro): ¿es otf/ttf? (por sus bytes, con `fuentesDe`), nombres del
            archivo, saneo de lo que pide el navegador, cuáles archivos cubren qué nombres (tope 30 por PSD).
      - [x] Admin: subir (sólo admin, 4 MB c/u, mismo archivo dos veces = uno), lista con sus nombres, borrar con
            confirmación. Sin la migración: "falta aplicar en la base el cambio 0079", nada se rompe.
      - [x] Formatos: al leer un PSD, si faltan tipografías, las pide a Greenlight y las carga por el mismo camino
            que soltarlas; se recuerdan en el navegador. Candado = el de la página de Formatos + sesión (no `gate()`:
            ése exige ficha de equipo porque guarda filas; aquí sólo se lee). Si falla, lo dice y se pueden soltar.
      - [~] Pruebas: test-db 563/0 (19 nuevas: rutas, huella, otro cliente, tope, RLS, borrar cliente con
            tipografías bloqueado) · test-formatos 236/0 · `npm test` completo verde · navegador SIN sesión: con las
            recordadas no se pide nada (12/12); sin ellas se pide, al fallar lo dice y enseña "Faltan" (0 errores).
            Falta: Admin y Formatos CON sesión de admin (Pedro inicia sesión) y, tras "ship it" (0079 + bucket),
            subir las DiDi y ver que Formatos las trae solo.
      - [x] Revisión (seguridad opus + código/a11y sonnet, 2026-10-14). Comprobado en el proyecto: storage.objects
            NO tiene ninguna política (0 filas) → el bucket privado sólo lo lee el servidor. Arreglado: candado =
            `gate()` (exige ficha de equipo) · enlaces de 1 min · las de Greenlight NO se guardan en el navegador ·
            borrar = archivo primero, si falla se dice · cliente con tipografías no se puede borrar (restrict) ·
            "falta la tabla" sólo con 42P01/PGRST205, otro error se dice · la cuenta del tope falla cerrada ·
            Admin: subida a prueba de errores de red (no tumba la página), "Subiendo 3 de 20…", prueba con
            FontFace antes de subir, un error de "todas" se dice una vez y para, foco que sí llega, etiquetas con
            el nombre del archivo y del cliente, input oculto · Formatos: pedidos cruzados (otro PSD encima)
            ignorados, contadores de carga, `allSettled` (un archivo que falla se nombra), 20 s de tope, la nota
            del PSD anterior se borra, "Faltan" sólo cuando se resolvió el pedido.
            NO hecho (anotado): botón "Reintentar" (volver a leer el PSD lo repite) · botones de 44 px en Admin
            (igual que el resto de Marcas) · filtrar en SQL con overlaps + índice (el catálogo es chico; se cruza en
            el servidor a propósito) · borrar la caché del navegador al cerrar sesión (sólo guarda lo que la persona
            soltó). Pedro decidió (2026-10-14): se busca en TODOS los clientes ("if more than one client use the same font thats fine"); comerciales se suben igual; sin advertencias de licencia.
- [~] B9. Biblioteca de tipografías: gratuitas de Google + exclusivas por cliente (Pedro, 2026-10-14: "1, go ahead but
      also there are specific client fonts like didi pro sans can only be used by didi" y, a media obra, "for the
      client it can be a manual selector like the other sections of prisma work... select skip and go with no client").
      - [x] 0079 reescrita (SIN APLICAR): tabla `produccion.tipografias` (antes `tipografias_cliente`): `client_id` null
            = de Google; `origen` subida|google; `exclusiva` (sólo de cliente); subidas ≤ 4 MB, Google ≤ 10 MB; ruta
            `<cliente|google>/<sha256>.<ext>` atada a su dueño; la misma de Google una vez (índice parcial). Bucket a 10 MB.
      - [x] `google-fonts.ts`: carpeta por el nombre PostScript ("OpenSans-Bold" → opensans), METADATA.pb en
            ofl/apache/ufl, baja las variables o las estáticas pedidas (6 familias × 8 archivos), se queda sólo con lo
            que de verdad trae el nombre (leído de sus bytes), "no está" se recuerda 1 h. Probado contra GitHub real:
            Montserrat, Montserrat Italic, Lato, Open Sans sí; DiDi no (y no se vuelve a preguntar).
      - [x] `fuentesDe` (arreglo encontrado así): un estilo variable con nombre propio completo ya no se duplica
            ("MontserratItalic-Montserrat-ThinItalic") y cada estilo responde también al nombre de su estática
            ("OpenSans-Bold" para "OpenSansRoman-Bold"). La variable de DiDi sigue dando sus 4 nombres iguales.
      - [x] Formatos PSD: selector «Cliente» arriba ("Sin cliente" = sólo las que sirven para todos). Las exclusivas
            sólo llegan con su cliente elegido; al cambiar de cliente se sueltan y se vuelve a pedir. Lo que falta y es
            exclusivo de otro cliente se dice aparte ("es sólo para anuncios de DiDi: elige DiDi arriba").
      - [x] Admin › Marcas: casilla "Sólo para {cliente}" al subir (marcada), botón por fila "Sólo DiDi / Para todos"
            (al instante, vuelve si falla), sección "Tipografías gratuitas (Google Fonts)" con borrar.
      - [x] Pruebas: test-db 574/0 · test-formatos 254/0 · `npm test` verde · tsc/eslint limpios.
      - [x] "Ship it" (Pedro, 2026-10-14): 0079 APLICADA sola (`migrate.mjs --only 20261014120001 --project-ref
            ybbrpqzbedaxsmotgtkh`; 0078 sigue sin aplicar) y bucket `greenlight-tipografias` creado solo
            (`setup-storage.mjs --only`). Verificado en vivo: tabla, RLS, 1 política, ledger, bucket privado 10 MB.
      - [x] Prueba de punta a punta en vivo: subidas las 9 DiDi Sans Pro como "Sólo DiDi" (9 filas, 9 archivos).
            APGIANTCARD con "Sin cliente": no llegan y dice "son sólo para anuncios de DiDi, elige DiDi arriba";
            con DiDi: 12 de 12 textos escritos, todo desde Greenlight; de vuelta a "Sin cliente": se sueltan.
            PSD de prueba con Montserrat-Bold: la trajo de Google sola, quedó en la biblioteca (Montserrat[wght].ttf,
            745 KB, 9 estilos) y llegó al navegador.
      - [x] Revisión (código sonnet + seguridad opus, 2026-10-14). Arreglado: freno por persona para Google, un
            archivo a la vez con 40 MB por pedido, 2 búsquedas a la vez, plazo de 12 s, lectura con tope (sin fiarse
            del content-length), sin redirecciones, "el estilo no está" también se recuerda, tope de 300 de Google,
            archivo huérfano se borra, nombre de archivo ≤ 120 · lo de su cliente gana aunque otro archivo cubra más ·
            tope de 30 archivos entre las dos vueltas · guardados a la vez · cambiar de cliente a media carga ya no
            revive exclusivas (sólo se suma lo nuevo) · pedido con 45 s (van en fila) · "Olvidar" vuelve a pedir ·
            nota y aviso al soltar exclusivas · las exclusivas de otro cliente se dicen al lector de pantalla ·
            clientes activos (no sólo los que tienen marcas) · nombre de estilo con guion lleva prefijo · Admin: el
            botón Sólo/Para todos espera al servidor, aviso al confirmar, aria-label fijo · selector de 44 px.
            NO hecho (anotado): no buscar en Google las exclusivas de otro cliente (las gratuitas son de todos; lo
            que no está se recuerda 1 h) · filtrar en SQL con índice GIN (catálogo chico, con topes) · mandar menos
            nombres a Admin · avisar "no se pudo consultar Google" aparte · recordar en el navegador las de Google.
- [x] B10. Carpetas con otro nombre (Pedro, 2026-10-14: "go with option 3"). El PSD s33-BFDIRECT20CASH trae Logo /
      Copy / CARD / Legales en vez de la guía: 7 de 12 medidas (todas las horizontales y banners) se quedaban sólo con
      el CTA. Ahora `roles.ts` reconoce los otros nombres comunes (Logo → BRAND, Copy → TITULO, CARD → HERO,
      Legales → FOOTER, Fondo/BG → BACKGROUND…) y la pantalla enseña «Carpetas con otro nombre» con un selector por
      carpeta ya puesto en lo que parece; cambiarlo rehace las medidas al instante (sin volver a leer el PSD).
      Probado con s33: "no entra" 28 → 0, para revisar 10 → 6; CARD → "Sin papel" lo regresa a 7 avisos; de vuelta
      a Hero, 6. test-formatos 256/0, `npm test` verde, tsc/eslint limpios.
      Visto con s33 (para Pedro, no es de las carpetas): (1) dos tarjetas en las horizontales: la imagen de IA del
      Background ya trae una tarjeta pintada justo debajo de la de CARD; al mover CARD, la pintada se queda. Es del
      PSD. (2) 876×324: la parte de arriba del titular ("Hasta" y el 20 %) queda debajo de la fila de logos y NO se
      avisa. Pendiente de proponer arreglo. **CORREGIDO 2026-10-14:** no se enciman (11 px libres medidos a tamaño
      real); el problema es contraste: letras de nube blancas sobre nubes blancas → B11.
- [x] B11. Copia en el fondo + contraste (Pedro, 2026-10-14: "build the contrast check and option 1 with option 3
      first meaning it detects warns and suggest fix. if they approve then option 1 kicks in"; Gemini como respaldo).
      · `gemela.ts`: `buscarGemela` (bajo el HERO, ≥ 75 % parecido Y 30 puntos más que a los lados; s33 91 %, 2 ms;
        APGIANT nada) · `quitarGemela` (sólo al aprobar: espejo por renglón + mezcla vertical + quita el reflejo de
        color alrededor sin tocar el brillo; 13-24 ms; fondo nuevo, el original queda para «Deshacer»).
      · `revisar.ts`: `revisarMedida` = acomodo + avisos de píxeles, una sola entrada para la tarjeta y el resumen
        (caché por lista de maestros). Avisos: «copia» (se ve dos veces), «retoque» (se ve el relleno), «contraste»
        (≥ 30 % de la pieza casi del mismo tono que lo de atrás Y ≥ 15 puntos peor que en el original).
      · Pantalla: «Copia en el fondo» en el panel con «Quitar del fondo» / «Deshacer» y aviso al lector de pantalla.
      · Medido con los 2 PSD reales: s33 tal cual → 11 medidas con «copia» (no 2: en las verticales la copia sale más
        grande DETRÁS de la tarjeta), contraste en 1280×720, 1200×627, 876×324, 640×100 y 320×50 (TITULO) + BRAND en
        los 2 banners; con la copia quitada → 11 «retoque» y además FOOTER en 720×1600 (33 % vs 17 %). APGIANT: 0
        avisos nuevos en las 12. test-formatos 268/0. Probado en el navegador (localhost): quitar, deshacer, 12
        lienzos pintados, foco se queda en el botón, aviso role=status.
      · NO hecho: Gemini como respaldo del relleno (espera llave con saldo para probarlo con una llamada real).
      · Revisión (3 revisores, abaa346): arreglado: retoque viejo tras cambiar el papel de una carpeta · HERO grande
        pasaba sin comparar lados (y no se ofrece si tapa > 50 % del maestro) · el PSD anterior quedaba en memoria ·
        el nombre del botón para lector de pantalla no empezaba con su texto · doble clic deshacía (ahora `detail`) ·
        caché con clave distinta en tarjeta y resumen · quitar la copia de una mesa repintaba las de otra · avisos
        nombran la carpeta («Copy» (TITULO)) · try/catch en las ayudas · reflejo por lado y apagado hacia la orilla.
        NO arreglado (a propósito): los avisos del motor siguen sólo en español (diseño de siempre) · «se ve la copia»
        compara lugar y escala, no cobertura (avisa de más, nunca de menos) · el borrado corre en la página, no en el
        worker (13-24 ms en el PSD real; con el tope de 50 % el peor caso estimado es ~0.5 s).
- [x] B12. «Rellenar con IA», segundo botón tras «Quitar del fondo» (Pedro, 2026-10-14: "yes build it as a second
      button"). Se ofrece sólo después del relleno gratis y sólo si `PRISMA_FORMATOS_IA=gemini` + `GEMINI_API_KEY`.
      · Pantalla: recorta el fondo ORIGINAL alrededor de la copia en una proporción que Gemini acepta (≤ 1536 px) +
        la pieza (≤ 768 px), los achica hasta que quepan en el límite de 4.5 MB de Vercel, y pega lo que vuelve sólo
        en el hueco y un anillo que se desvanece (`pegarRellenoIA`; la orilla de la caja queda idéntica). Mide la
        «deriva» (cuánto cambió la IA el aire alrededor) y avisa si pasa de 18.
      · Ruta `/api/prisma/formatos/copia`: mismo origen (sec-fetch-site + Origin), gate de Prisma, freno propio
        10 / 10 min + el freno de todo lo que se cobra, largo del cuerpo ANTES de leerlo, PNG decodificado y vuelto a
        codificar (sin metadatos), proporción ±3 %, salida re-codificada. Costo en `x-costo-usd`.
      · Revisión (código + seguridad + accesibilidad): arreglado: pedido cancelable (cambiar de PSD o salir lo corta;
        tope 170 s) · resultado tardío de otro PSD o con otro papel de carpetas se descarta y se avisa · lienzo sin
        contexto ya no manda una imagen en blanco · el foco pasa a «Deshacer» al terminar · `aria-busy` y
        `aria-disabled` en vez de quitar el botón del teclado · aviso al empezar · costo estimado en el botón ·
        «Probar otra vez con IA» después de una · ayuda dice qué se manda a Google (un recorte, no el PSD).
        test-formatos 280/0 · npm test 44/0 · tsc y eslint limpios.
      · NO arreglado (a propósito): errores de la ruta sólo en español · el freno vive en memoria por instancia: ANTES
        de producción, registro por llamada en la base con tope diario · `npm audit` no corrido · nitidez en maestros
        grandes (recorte de 1536 px estirado) no medida: se ve en la prueba real.
      · Prueba real en la preview (1b9bbbc, s33, 2026-10-14): US$0.041 (el botón estima ≈ 0.035: subir la estimación);
        en 1080×1920 a tamaño real no se ve la tarjeta repetida ni la unión; sin aviso de deriva.
- [x] B13. Verticales: la tarjeta flota, el botón cae sobre el colchón y el legal encima del colchón (Pedro, 2026-10-14,
      con capturas de 1080×1920 y 720×1600: "they should look like the 1200x1500"). CAUSA medida: en «igual» las piezas
      van a ×0.90 (caben a lo ancho) y el fondo a ×1.28 (llena el alto), y como el fondo llena el alto exacto no se
      puede mover hacia arriba ni abajo. Desfase sobre el fondo (px del maestro, pie de cada pieza): 1080×1920 y
      720×1280 botón −156, legal −200, tarjeta −114, logos +167; 720×1600 −230 / −294 / −168 / +247; 768×1024
      −33 / −42 / −24 / +35. En las 5 horizontales el legal también queda 165-201 px arriba de su lugar (medido, sin
      ver los renders). Prototipos (scratchpad/anclar.mjs): A = cada pieza con su pie sobre su mismo punto del fondo
      (se ve como el maestro; los logos suben a ~7 % del borde de arriba y el legal a ~5 % del de abajo, donde
      Stories/TikTok tapan); E gratis (espejo abajo) = sale un colchón de cabeza: descartado; E con IA no probado.
      · Construido (Pedro: "yes build option 1 with the safe zone"): `anclarAlFondo` en acomodo.ts para «igual».
        Cada pieza con su pie sobre su punto del fondo; el fondo se corre con el grupo donde le sobra. Con canal
        (sólo en otra forma; en la del maestro el diseñador manda y se avisa): 1) se juntan hacia el pie del HERO,
        que no se mueve; 2) si el HERO no cabe en su punto, el grupo se corre; 3) se achican todas por igual hasta
        60 %; 4) si ni así, el acomodo de antes y aviso de zona. La zona entra en `revisarMedida` (tarjeta y
        resumen) y en su caché.
      · Medido con s33: sin canal, 1080×1920 / 720×1280 / 720×1600 / 768×1024 con tarjeta sobre el colchón, botón
        enfrente y legal en las nubes. TikTok: igual, el grupo un poco a la izquierda. Stories (abajo 20 %) y Reels
        (abajo 35 %): el colchón queda bajo la franja de la app; las piezas se achican (×0.87 / ×0.65) y la tarjeta
        flota sobre el cielo. APGIANT: sin cambios donde manda su mesa 9:16. Navegador (localhost): elegir canal
        cambia la 9:16 y la ayuda nueva se ve. test-formatos 286/0 · npm test 81/0 y 44/0 · tsc y eslint limpios.
      · También: el botón de IA estima US$0.041 (lo medido), `COSTO_COPIA_IA_USD`.
      · Zoom del fondo (Pedro: "yes build the background zoom"): con canal, si la tarjeta no cabe sobre su punto, el
        fondo se agranda lo MENOS posible, hasta ×1.5 sobre lo que cubre (`FONDO_ZOOM_MAX`). s33 a 1080×1920:
        TikTok ×1.30 y Stories ×1.46 → tarjeta sobre el colchón, botón enfrente, legal abajo fuera de la franja
        (a tamaño real se lee; el fondo, más suave). Reels pediría ×1.95 (tarjeta chiquita, nubes borradas): no
        se agranda y la tarjeta flota. APGIANT con Stories pediría ×2.1: tampoco. Navegador (localhost): con
        Stories la 9:16 sale con el zoom. test-formatos 290/0 · npm test 81/0 y 44/0 · tsc y eslint limpios.
- [x] B14. Lo que vio Pedro en la preview (2026-10-15):
      · Silueta de la tarjeta en 768×1024: era la sombra del título (Copy, multiplicar) detrás de la tarjeta, guardada
        "sin sombra" porque el PSD no la deja ver. psd.ts la llena con la de alrededor (`rellenarSuave`, Laplace de
        grueso a fino). Comprobado: sobre azul liso ya no hay marco. +21 a +62 ms al leer cada mesa.
      · 640×100 logos chicos / 600×500 botón chico: en columnas, la pieza más ancha que la columna se ajusta sola y
        el alto que suelta va a las demás (botón y marca hasta 1.3× el título); en banners, el ancho que una celda no
        usa pasa a las que se quedan cortas (marca hasta 40 % del alto, botón 55 %). s33: logos 98×12 → 196×24,
        botón 105×29 → 180×50 (640×100); botón 108×30 → 209×57 y título 188×141 → 278×209 (600×500).
      · El legal NUNCA se quita (PEDRO_OVERRIDE). Su franja crece si el resto del texto puede ceder; el resumen dice
        en qué medidas queda bajo 10 px. Costo medido: en 640×100 el título de s33 baja de 11.6 a 7.8 px; en 320×50
        el legal queda en 3.1 px y el título en 3.9 px (un legal de 3 renglones no cabe legible en 50 px).
      · test-formatos 294/0 · npm test 81/0 y 44/0 · tsc y eslint limpios.
- [x] B15. Editor por medida + botón de IA visible (Pedro, 2026-10-15: "yes build the editor"):
      · «Editar» en cada tarjeta abre esa medida: arrastrar mueve una pieza, las 4 esquinas la agrandan o achican sin
        deformarla, flechas 1 px (Mayús 10), + / − ×1.02. Imán al centro con guías. Panel: estado, lista de piezas con
        «automático» por pieza, avisos en vivo. «Volver al automático» + Guardar borra la edición.
      · Se guarda sólo lo que cambió ({x,y,k} por pieza) en el navegador, por archivo + mesa + medida, con huella de
        las piezas (otro PSD con el mismo nombre no la hereda). Tarjeta, resumen y ZIP leen la misma edición
        (`revisarMedida(..., { edicion })`); una medida editada no se voltea.
      · `aplicarEdicion` vuelve a revisar con la edición; a mano no se avisa "encima" ni "forma" (es decisión del
        diseñador), sí lo que se sale, la zona del canal y la letra.
      · Botón de IA: sólo aparecía después de «Quitar del fondo». Ahora sale desde el inicio como «Quitar con IA
        (≈ US$0.041)». Modelo: `gemini-nano-banana-2.1` (el más nuevo, 2026-10-06). En local no sale (sin llave).
      · Probado en localhost con s33: mover, esquina, flechas, −, guardar, chip, recarga, volver al automático. Bug
        encontrado probando: la esquina del botón agarraba la tarjeta (caja de abajo en el DOM) → la seleccionada va
        al frente (z-20). test-formatos 300/0 · npm test verde · tsc y eslint limpios.
      · Revisión (2 revisores en paralelo: código + accesibilidad/UX), arreglado:
        - Una edición callaba el aviso "se enciman" de piezas que la persona NO tocó (y el editor lo callaba sin
          cambios). Ahora sólo se calla si una de las dos es hecha a mano; test nuevo (falla con la regla vieja).
        - Lo guardado no sabía de qué acomodo era: el lado del HERO y la zona del canal van en la clave (v2) y la
          huella lleva el papel de cada pieza. Con otro lado/canal la medida sale en automático, no mezclada.
        - Datos guardados fuera de rango se recortan a los topes del editor (test nuevo, `topesPieza` compartido).
        - Esc / clic afuera con cambios sin guardar no cierran (el pie lo explica); Esc a medio arrastre la regresa.
        - El foco vuelve al «Editar» de la tarjeta (por `data-editar`, también en Safari).
        - Cmd/Ctrl + / − vuelve a ser el zoom del navegador; un clic sin mover ya no cuenta como edición (umbral 3 px);
          Alt quita el imán; el lector de pantalla oye la posición y los avisos medio segundo después, no cada píxel.
        - Repintar la vista medía 69-97 ms (s33): el fondo se guarda y a medio arrastre se pinta a la mitad.
        - Los avisos de píxeles (contraste, pieza repetida) se recalculan en vivo en el editor (~1 ms), igual que la
          tarjeta. El texto se escribe con la tipografía también en la vista del editor.
        - Pie pegado abajo, 2 columnas desde 1024 px, «cambiada» en la lista, «Volver al automático» apagado sin cambios,
          chip con explicación de por qué no se voltea, aviso si el navegador no deja guardar.
      · No arreglado (bajo): rayas de la zona sin etiqueta en el editor; Mayús + / − para pasos grandes; el foco
        inicial cae en la primera pieza; la caché de `revisarMedida` recalcula el automático por cada edición nueva.
      · Contraste: Pedro eligió "do both and let the user decide" → B16.
- [x] B16. Arreglos de contraste, los dos, y la plataforma elige (Pedro, 2026-10-15: "yes build it that way"):
      · «Mover fondo»: busca dentro de la holgura del fondo (rejilla 9×9 + afinado) el lugar donde se pierde menos.
        «Sombra detrás» (halo.ts): sombra suave que viaja con la pieza, con un tono oscuro del mismo fondo.
      · La plataforma elige sola el que deja TODO legible y se pierde menos, nunca un fondo que deja la tarjeta
        flotando (piso bajo el HERO corrido > 5 % de su alto) ni uno que haga asomar la copia; si ninguno alcanza, se
        queda el original con el aviso y se dice. La tarjeta lo explica en una frase y ofrece los tres con su %.
      · Orden: acomodo → contraste → edición a mano. Con fondo movido, la edición guardada lleva ":fondo" en su clave;
        editada a mano, el contraste no se cambia (se vuelve al automático en el editor). El editor, la tarjeta y el
        ZIP pintan lo mismo (la sombra se pinta en `armarMedida` y la mide `perdidas`).
      · Medido en s33 (copia quitada): 5 medidas pierden el título (42-58 %); mover fondo → 0 % pero la tarjeta flota
        en las 5; sombra → 0-2 % → la plataforma elige la sombra en las 5. APGIANT: nada que arreglar. ≤ 33 ms por
        medida. En el navegador: nota, cambio a «Mover fondo» (repinta, avisa que flota), «Original» (vuelve el aviso),
        y el editor pinta la sombra.
      · test-formatos 308/0 (6 nuevos) · npm test verde · tsc y eslint limpios.
      · No probado en el navegador: los botones apagados en una medida editada a mano.
- [~] B17. Prueba: separar el colchón del fondo con IA (Pedro, 2026-10-15: "yes run the mattress test on s33" + su idea
      de tapar con nubes lo enredado). Sin código nuevo: la ruta de «Quitar con IA» con el colchón como "la pieza"
      (recorte 1120×480, 21:9). US$0.0422, 15 s. Panel temporal en la preview (Pedro eligió los 2 PNG; el panel del
      navegador bloquea que una página pública lea archivos de la Mac: ERR_BLOCKED_BY_CLIENT).
      · La IA quitó el colchón muy limpio: nubes continuas, las 2 almohadas intactas.
      · El colchón se sacó comparando original contra lo de la IA: lados y orilla de arriba limpios; la cara de
        arriba (blanco sobre nubes blancas) salía con hoyos → relleno por dentro del contorno, gratis, y la orilla de
        atrás creciendo hacia arriba fila por fila. La base enredada con nubes se resuelve con la idea de Pedro: un
        desvanecido de 22 % del alto hacia las nubes nuevas. Movido 50 px abajo y 60 arriba se ve creíble.
      · Defectos que quedan: la neblina de sol pintada detrás de la cara de arriba viaja con el colchón (y su borde de
        arriba queda recto si se mueve mucho); las puntas izquierda/derecha salen un poco cuadradas.
      · Caminos: (1) que diseño entregue el colchón en su propia capa (gratis, perfecto); (2) segunda llamada que
        pida el colchón solo sobre un color plano (idea de Pedro: "colchón nuevo generado") para orillas limpias,
        ≈ US$0.04 más; (3) seguir con la comparación + arreglos. En el motor falta: tarjeta y colchón como grupo.
- [x] B18. «PSD» en cada tarjeta: la medida en capas para terminarla a mano (Pedro, 2026-10-15: "give them the option
      to download that specific size as a psd with the available layers"; eligió la opción 1 + archivo de prueba de la 2).
      · psd-salida.ts + `capasDeMedida` (nitido.ts): carpeta BACKGROUND con el fondo entero (más grande que la medida,
        se recorre), y una carpeta por pieza con el nombre del PSD original: la pieza a su tamaño, «· sombra» y la
        sombra de contraste en multiplicar. Texto como imagen. La librería se carga al hacer clic.
      · Medido con s33: 1200×627 → 7.8 MB (armar 228 ms, escribir 44 ms); 1080×1920 → 13.1 MB. Las capas puestas en
        orden dan la tarjeta ±2. En el navegador: nombre de entrega con .psd, 7.9 MB, firma 8BPS, mismas carpetas.
      · Opción 2 (prueba, no está en la app): s33_1200x627_objetos-inteligentes.psd, cada pieza objeto inteligente con
        su PNG del maestro adentro (5 de 5 leídos de vuelta). Si Photoshop lo acepta, se cambia la opción 1 por ésta.
      · No probado: abrir los PSD en Photoshop (no hay Photoshop aquí). Piezas quitadas (subtítulo) no van en el PSD.
      · test-formatos 311/0 (3 nuevos) · npm test verde · tsc y eslint limpios.
- [~] B19. Rediseño de la página Formatos (Pedro, 2026-10-15: "feels too dirty and ugly… seems confusing what is
      what and where are things"; /design-god-mode). Pedro eligió A ("yes build option A").
      · Hecho: ajustes.tsx (pastillas de medidas por forma Vertical/Horizontal/Banner, «Agregar medida» con «Usar sólo
        éstas», canal en pastillas con punto de color, chips de estado con Popover); panel de ajustes arriba; «En varias
        medidas» (pieza repetida + legal chico, una vez); resultados agrupados por forma con barra pegajosa; tarjeta nueva
        (estado «Listo»/«N avisos», contraste en una línea que se abre, avisos repetidos en una línea corta, botones al
        pie). `--plat-ig`. 8 textos muertos fuera de copy.ts. Grupos: vertical si ancho/alto < 0.95, banner si ≥ 3.
      · Medido (localhost, s33): página 6259 → 3055 px a 1440; 5/4/2 tarjetas por fila a 1440, 4/3/2 a 1180, 2/2/1 a
        820; sin scroll horizontal. Los resultados empiezan a 868 px a 1440×900 (la barra con el ZIP se ve al pie).
      · Revisión (2 revisores: accesibilidad + código): arreglado lo serio (cuadros sin nombre, foco perdido al borrar
        una pastilla o volver a la lista, h3 dentro de h3, estado sólo por color en carpetas y «En varias medidas», foco
        tapado por la barra pegajosa, errores de tipografías escondidos en el chip cerrado) y lo barato (anuncios al
        prender/apagar, estado vacío con botón, 44 px con `pointer-coarse` también en enlaces y contraste, «×» de 44 px,
        idioma en los cuadros, tope de 2000 letras al pegar, «0 de N» de la pieza repetida con medidas apagadas, texto
        EN «Retouched background»). Probado en el navegador después.
      · Sin hacer (reporte): canal y contraste como `radiogroup` con flechas (hoy botones `aria-pressed`); ayuda del
        cliente y del «PSD» sólo con el mouse (`title`; lo del cliente también está en el chip de tipografías);
        `edicionesVista` relee localStorage en cada clic de pastilla (no repinta); medidas que no caben por el tope
        siguen viéndose prendidas (sólo pasa con más de 30).
      · No probado: táctil real (44 px con `pointer-coarse`, la regla está en el CSS), Enter en el campo de medidas,
        zoom de Safari en iPad al tocar el campo.
      · Arreglos tras la prueba de Pedro (2026-10-15):
        - [x] Vista grande (vista-grande.tsx): clic en la vista de la tarjeta abre la medida casi a pantalla completa,
          «Ajustar a la pantalla · N %» (crece si es chica; píxeles nítidos desde 200 %) o «Tamaño real · 100 %» con
          desplazamiento. Copia el lienzo de la tarjeta (mismos píxeles que el PNG). Ícono de la esquina siempre visible.
          Medido: 1080×1920 al 37 % (400×712) y a 100 % con scroll; 320×50 al 425 % (1360×212); 0 píxeles distintos
          de la tarjeta; el foco vuelve a la tarjeta; cada vez que se abre empieza ajustada.
        - [x] Contraste en una medida editada: ya se puede cambiar. La clave de la edición ya no lleva el contraste
          (sólo lado del HERO y zona del canal); la clave vieja «:fondo» se lee y se borra al guardar. Probado: editar
          1280×720, guardar, elegir «Original»: queda elegido y la tarjeta sigue «Editada».
        - [x] Editor a la forma de la medida: diálogo casi a pantalla completa, la vista toma lo más grande que cabe con
          su forma; tiras (ancho ÷ alto ≥ 2) con el panel abajo. Pintado limitado por área (1400², nítido en Retina).
          Medido a 1440×900: 320×50 en 1360×213 (antes 790×123), 1080×1920 en 393×699 (antes 344×612). A 1180×820:
          876×324 en 1057×391. A 820×1180: 1080×1920 en 422×750, panel abajo en 3 columnas. Pie del editor y lista de
          piezas con 44 px al dedo.
        - Revisión (1 revisor): arreglado lo serio (la vista grande podía copiar una tarjeta aún sin pintar o quedarse
          vieja si la tarjeta se repintaba: ahora espera la primera pintada y vuelve a copiar con cada una) y lo barato
          (aviso si no se puede copiar, memoria de la copia soltada al cerrar, «Cerrar» de 44 px al dedo en vez de la X
          de 28 px, título «Vista de …», recuadro con nombre que entra al Tab sólo si se desplaza, píxeles nítidos a
          100 % en Retina, sin «0 %» antes de medir, una sola medición en el editor, idioma en el editor, la ayuda
          ligada a las piezas, franjas en un solo lugar).
        - Sin hacer (reporte): el editor guarda hasta 4 fondos de ~31 MB y repinta en cada cambio de tamaño de ventana
          sin esperar (igual que antes en un cuadrado; podría pesar en iPad); la clave vieja «:fondo» se lee una vez más
          por medida sin edición (sólo localStorage); el % de «Ajustar» puede moverse 1-3 % con barras de scroll fijas.
        - No probado: un iPad de verdad; la vista grande con una medida de más de 4000 px.
      · Medido hoy (localhost, s33, 1440×900): la columna de ajustes mide 300 px y trae 1675 px de contenido en una
        ventana de 804 (más de la mitad escondida, con su propia barra de scroll); 424 palabras, 208 de ayuda gris en
        7 párrafos; 4 cajas iguales; 5 selects. «Se ve dos veces CARD» se repite en 11 de 12 tarjetas y su arreglo
        está en la columna. En el teléfono (375 px) los resultados empiezan a 2157 px (2.7 pantallas abajo).
      · Propuesta A (recomendada): barra de control arriba y resultados a todo lo ancho. Archivo y cliente en chips;
        medidas como pastillas agrupadas por forma (Vertical / Feed / Horizontal / Display) que se prenden y apagan al
        clic, más «Agregar medida» (escribir o pegar la lista: reusa `leerMedidas`); canal como pastillas con el color
        de la app (falta `--plat-ig`); tipografías y carpetas como chips de estado con detalle en un Popover; «Por
        revisar» junta los avisos repetidos con su botón una sola vez; resultados agrupados por forma, 3-4 por fila,
        tarjetas más ligeras (contraste en una línea, avisos en un conteo que se abre).
      · Sólo escritorio e iPad (Pedro, 2026-10-15: "strict desktop use maybe ipad but no smaller"). Hoy en iPad: la
        página se apila como en teléfono. Vertical 820: contenido 580 px, resultados a 1763 px, 1 por fila. Horizontal
        1180: 1 por fila (568 px). Meta con A: 1440 → 4 por fila; iPad horizontal → 3; iPad vertical → 2, con la barra
        de ajustes arriba en los tres. Táctil: nada sólo con hover, pastillas y botones de 44 px con `pointer: coarse`.
        Debajo de 768 no se diseña ni se prueba (la página carga, nada más).
      · Alternativas: B paso a paso (1 PSD → 2 medidas → 3 canal → 4 revisa), más claro la primera vez pero más
        lento a diario y no deja ver el resultado mientras se cambian medidas; C limpiar la columna actual (menos
        riesgo, pero 12 pastillas en 300 px dan 5-6 renglones y los resultados siguen a 2 por fila).
      · Medidas de DiDi: siguen en código (`MEDIDAS_EQUIPO`) y se rotulan con el cliente; guardarlas por cliente es
        el 3e (migración, más adelante).
      · Skills: ui-ux-pro-max (base), design-taste-frontend (herramienta interna: variación baja, movimiento bajo,
        densidad alta), shadcn-ui (Popover, Sheet, Tooltip ya existen), §R3 responsivo, §R4 revisión.
- [ ] B20. Todo lo editable sigue editable (Pedro, 2026-10-19, tras la prueba del diseñador). Los 3 arreglos de B19
      funcionaron ("the fixes worked"). El diseñador abrió el PSD de objetos inteligentes sin problema, pero:
      · "every single element that is editable in the orignal psd should be editable in the one you can download by
        size individually ... the legales should be editable not an image" → el «PSD» por medida conserva texto vivo,
        objetos inteligentes, formas, subcarpetas y orden de capas, movidos y escalados (hoy: una imagen por carpeta).
      · Leer SUBCARPETAS, no sólo las 7 principales: más piezas movibles y editables en el editor.
      · Editor: reordenar capas (qué va encima de qué) y el LEGAL editable (cambiar o borrar el texto).
      · Pedro eligió (2026-10-19): "lets do download first", probando con `Desktop/formatos-prueba/s33-BFDIRECT20CASH.psd`
        (nada de PSD inventado). Después: subcarpetas y orden de capas en el editor, y el legal editable.
      · Prueba de factibilidad (scratchpad, s33 real): ag-psd lee y vuelve a escribir la mesa 4x5 con 5 textos, 11
        objetos inteligentes, 4 formas, efectos y subcarpetas (57.7 MB, 79 ms al escribir; casi todo el peso son los
        archivos de adentro de los objetos inteligentes). Las coordenadas de las formas vienen en px del documento.
      **Next Step:** ver el de abajo (paso 2b). En paralelo, un diseñador abre los PSD de B20.
      **Paso 2 — subcarpetas y orden de capas en el editor** (Pedro, 2026-10-19, eligió: "Parts inside a piece" y
      "One part together"; en dos entregas, primero el orden):
      · Las 12 medidas automáticas NO cambian. Una subcarpeta es una PARTE de su pieza: en el editor se abre la pieza y
        la parte se mueve o cambia de tamaño sola; las capas sueltas de la carpeta van juntas como una parte.
      **Paso 2a — orden de capas:**
      - [x] `Edicion` pasa a `{ piezas, orden? }` (orden = índices de abajo hacia arriba); lo guardado antes (sólo
            lugares) se sigue leyendo. `aplicarEdicion` reordena las piezas puestas (las que no estén en `orden` se
            quedan en su lugar); la firma de la caché lleva el orden.
      - [x] Todo lo que pinta sigue `puestas` (tarjeta, vista grande, PNG, PSD de capas planas): sale solo.
      - [x] PSD editable: `PlanEditable.orden` (nombres de abajo hacia arriba); las carpetas de las piezas se reacomodan
            en los lugares que ya ocupaban piezas (fondo, ocultas y sueltas no se mueven; una recortada va con su base).
      - [x] Editor: la lista «Piezas» pasa a «Capas», la de arriba al frente (como Photoshop), con «Más al frente» /
            «Más atrás» por renglón y `]` / `[` con la pieza elegida; el estado dice «capa n de m»; «Volver al
            automático» también vuelve el orden.
      **Verificación 2a:** pruebas de `aplicarEdicion` (orden, orden con lugar, orden inválido, lo viejo se lee),
      del PSD editable con s33 (reordenado: árbol con las carpetas en el orden nuevo, fondo abajo, nada perdido;
      sin orden: igual que hoy) y mutaciones; navegador (localhost, s33): subir el CTA encima de la tarjeta, guardar,
      ver la tarjeta, bajar PNG y los dos PSD y leerlos de vuelta; tsc, eslint, npm test, build.
      · Hecho y medido (2026-10-19): test-formatos 365/0 (orden en `aplicarEdicion`, caché, PSD de capas planas y
        editable; s33 con el CTA al frente: su carpeta sube entera, fondo abajo, la oculta en su lugar); 7 de 7 cambios
        a propósito atrapados. Navegador (localhost, s33): el CTA sube capa por capa con «Más al frente» (el foco sigue
        en su botón y, arriba del todo, pasa a la pieza), `[` y `]` lo bajan y suben, el estado dice «capa 1 de 5 desde
        el frente», «Guardar» guarda `{ orden: [1,2,3,4,0], piezas: {} }`, la tarjeta dice «Editada a mano», el PSD
        editable sale con «CTA» arriba de «Logo»; al recargar sigue igual; una edición guardada al modo viejo (sólo
        lugares) se abre con su lugar y el orden automático.
      · Revisión (2026-10-19), arreglado: con los botones de la lista la pieza queda elegida (el lector de pantalla
        dice su capa); `[` y `]` también con Option / AltGr (teclado español) y Re Pág / Av Pág; en el tope el foco pasa
        al otro botón del renglón; «Volver al automático» deja el foco en «Guardar»; «otra capa» marca sólo lo que se
        movió (la subsecuencia más larga en orden queda sin marca); renglón con el texto entero al pasar el ratón; un
        renglón fijo «Fondo (siempre hasta atrás)»; lo guardado se lee en `leerEdicion` (con pruebas, avisa si descarta
        un orden roto); sin orden cambiado el PSD editable sale con el orden del original (dos carpetas del mismo nombre
        con otra en medio no se juntan). Aceptado: la clave del navegador sigue en v2 (sólo preview; una pestaña vieja
        no ve el orden). test-formatos 369/0; mutaciones 3/3 en lo nuevo.
      **Paso 2b — partes (subcarpetas)** (Pedro, 2026-10-19, eligió: "Double-click to open", "Yes, parts stay
      attached", "Only inside its piece", "Fill and warn"):
      · Lo que ve el diseñador: doble clic (o Enter) sobre una pieza la abre; adentro cada parte tiene su marco y se
        mueve o cambia de tamaño sola; Esc (o clic fuera) la cierra. Mover la pieza después mueve sus partes con ella
        (lo de cada parte se guarda relativo a su pieza). El orden de las partes se cambia sólo dentro de su pieza. Lo
        que una parte tapaba de otra se rellena, y la tarjeta dice «Revisar» si el relleno es grande (el tope se fija
        midiendo s33).
      · Las 12 medidas automáticas NO cambian: una pieza con las partes sin tocar se pinta igual que hoy.
      - [x] Lectura (psd.ts): `CapaPsd.parte` = la subcarpeta directa de la carpeta de su pieza (clave: posición +
            nombre; null = suelta, y las sueltas van juntas como la parte «resto»). Lo más hondo se queda dentro de su
            parte. Hay partes sólo si la pieza sale de UNA carpeta de arriba y trae 2 o más partes con algo visible;
            las vacías u ocultas no cuentan.
      - [x] Despiece (`despiezarMesa`): una segunda pasada dentro de la caja de cada pieza con partes: lo de abajo
            (lo que había antes de la pieza) más las partes en el orden de su primera capa; el color de cada parte se
            des-mezcla igual que el de las piezas. Lo que tapa una parte de arriba se rellena (`rellenarSuave` /
            `rellenar`) y se mide (tapada por parte) sólo para avisar: una parte nunca rechaza el maestro. Cada parte
            trae lo suyo: textos, base, oscurece, letraMinPx, sólido, caja.
      - [x] Modelo: `PiezaLista.partes?: ParteLista[]`; los campos de la pieza no cambian. Búferes transferidos.
      - [x] Edición: `Edicion.partes?` (por pieza, por parte: `{x,y,k}` relativo a la pieza) y `ordenPartes?` (por
            pieza). `leerEdicion` lo valida (lo guardado antes se sigue leyendo); la firma de la caché lo lleva.
            `aplicarEdicion` abre en partes (`Puesta.parte?`) sólo las piezas con partes tocadas.
      - [x] Una sola función dice qué se pinta de una puesta (la pieza o una parte) y reemplaza las ~18 lecturas de
            `ma.piezas[q.pieza]` (nitido, sombra, revisar, escritura, psd-salida, letras de acomodo, editor, gemela,
            formatos-psd). Texto reescrito: `TextoEscrito` recibe la parte y escribe sólo los textos de ella.
      - [x] PSD editable: `plan.partes` (posición de la subcarpeta → su movimiento). Las capas de una pieza abierta se
            mueven con su parte (las sueltas con «resto»); la carpeta de la pieza con la pieza; las subcarpetas se
            reordenan con `ordenPartes`; la sombra de contraste, junta, debajo de la carpeta. PSD de capas planas:
            una capa por parte dentro de la carpeta de la pieza.
      - [x] Editor: doble clic / Enter abre la pieza, Esc la cierra; marcos de las partes; en «Capas» la pieza se
            despliega con sus partes y «Más al frente / Más atrás» dentro de ella; «Volver al automático» por parte;
            el aviso del relleno.
      **Verificación 2b:** s33 lee 3 piezas con partes (Legales: Iconos + legal; Copy: Subtítulo + Hasta; Logo:
      buenfin + logo con divisor) y las demás sin partes; las 12 medidas sin tocar salen idénticas a las de hoy
      (píxel por píxel); una parte movida: tarjeta, PNG y los dos PSD (el editable con la subcarpeta movida y nada
      perdido); la pieza movida lleva sus partes; orden de partes; lo guardado antes se lee; mutaciones; navegador
      (localhost, s33): abrir Legales con doble clic, mover el legal, Esc, mover la pieza, guardar, recargar, bajar y
      leer de vuelta; revisión en paralelo; tsc, eslint, npm test, build.
      · Hecho y medido (2026-10-19, Pedro: "Yes, build delivery 2b in the order you listed"): s33 da las 3 piezas con
        partes que se esperaban (Legales: Iconos + el legal; Copy: Subtitulo + Hasta; Logo: logo y divisor sueltos +
        buenfin), 0 % de relleno, y rearmar con las partes en su lugar da 0 píxeles distintos. Las 12 medidas sin tocar,
        con el código de HEAD y el de ahora: 12 de 12 idénticas (píxeles, capas, avisos y plan del PSD editable). Abrir
        las piezas sin mover nada: a 1200×1500 igual (0); en otras medidas, la orilla del filtro entre partes (máx. 6, 5,
        3 niveles; 320×50 hasta 30 en 57 px: las partes quedan a 3 px). test-formatos 407/0 (28 nuevas, sección "2b").
        Navegador (localhost, s33, 1200×627): doble clic abre Legales (foco en su parte de enfrente), arrastrar el legal,
        Esc cierra (foco en Legales), Mayús+flecha mueve la pieza y el legal va con ella, Enter abre, `[` cambia la parte
        de capa dentro de su pieza, Guardar guarda `partes` (relativo) y `ordenPartes`; el PSD editable bajado trae en
        Legales el legal (texto vivo) más arriba y abajo de «Iconos», los iconos en su lugar; al recargar sigue igual.
        Logo desde su botón de carpeta: agrandar buenfin por su esquina (169 %), la otra parte quieta; «Volver a su lugar»
        de la parte y «Volver al automático» (también las partes). Consola: 0 errores en una corrida limpia.
      · Arreglado en el camino: el tope de tamaño por parte agrandaba en 320×50 las partes que su pieza ya achicaba (208
        niveles de diferencia): ahora sólo frena lo que la persona cambió. Un clic fuera de las partes dejaba el foco en
        el diálogo: ahora queda en la pieza.
      · Revisión en paralelo (5 pasadas, 2026-10-19) y arreglos, medidos:
        - Motor: el tope del PSD editable medía las partes con el movimiento de su pieza (ahora con el de cada parte;
          prueba con s33 que falla sin el arreglo); el costo en memoria de abrir una pieza se contaba a la mitad (ahora
          por pieza y por mesa, y si algo falla la pieza se mueve entera, con aviso); prueba por pieza de que sus partes
          juntas dan la pieza (si no, entera con aviso); si la mesa pesa demasiado para la página se sueltan primero las
          partes; las sombras de contraste de una pieza abierta van todas debajo de sus partes (tarjeta, PSD plano,
          contraste); el contraste de una pieza abierta se mide como si fuera una; el aviso de relleno sale sólo si se
          puede ver; la carpeta se encuentra por su lugar en la mesa; el tamaño máximo lo frena también la caja con
          sombras; lo guardado de partes que ya no sirve deja rastro en la consola.
        - Editor: marcas en su propio renglón (no se cortan), aviso «Abierta: … · Esc» con «Cerrar la pieza» sobre la
          vista, orilla doble, «Abrir en partes» visible al elegir una pieza con partes, clic en el margen también cierra,
          las piezas de atrás `inert`, botón de carpeta con nombre fijo, `aria-expanded`/`aria-controls` y el foco se queda
          en él, la lista de partes dentro del renglón de su pieza, nombres en palabras («Iconos» de Legales), «otra capa»
          también en partes (y con un empate entre dos de al lado, en la que se movió), «Volver a su lugar» de una pieza
          también regresa sus partes, botón de volver con lugar reservado, ayuda de partes aparte.
        - Medido: test-formatos 416/0; npm test completo verde; tsc y eslint limpios; build 0; 12 de 12 medidas sin
          tocar idénticas a HEAD. Navegador (localhost, s33, 1200×627): todo lo de arriba probado con clics y teclado;
          consola sin errores después de una marca, en una corrida completa (cargar, editar, abrir, reordenar, guardar).
        - No arreglado (anotado): confirmar «Volver al automático»; marca en el lienzo de las partes movidas; atenuar lo
          de atrás al abrir; decodificar las capas una sola vez y no recorrer la mesa entera por pieza; Safari y Firefox
          (foco) sin probar; un lector de pantalla real sin probar; el respaldo de «sin partes si pesa demasiado» del
          worker no tiene prueba automática (corre en el Web Worker).
      **Next Step:** paso 3 hecho (abajo, Review 3), en `prisma` (preview). Que Pedro o un diseñador abran en
      Photoshop el PSD de una medida con el legal cambiado y lo prendan donde se quitó.
      **Paso 3 — textos editables en el editor** (Pedro, 2026-10-20, eligió: "All sizes, once", "Let the box grow
      down", "Any text HÜE can redraw"):
      · Lo que ve la persona: en el editor de cualquier medida, al elegir una pieza (o parte) con texto que HÜE sabe
        volver a escribir, el panel trae su texto en un campo. Lo que escribe se ve al momento en la vista; al guardar,
        las 12 medidas usan el texto nuevo. «Quitar en esta medida» lo quita sólo de esa medida (como mover una pieza);
        «Volver al original» regresa el texto del PSD. Si no cabe en su caja de párrafo, la caja crece hacia abajo.
      · Qué textos: los que pasan la prueba contra Photoshop con la tipografía cargada y cuya pieza tiene base (s33: el
        legal y «Aplica hoy»; los de Copy no, porque «esta temporada» trae efectos de capa). Con varios estilos dentro
        del mismo texto: no se edita aquí (el campo lo dice: "cámbialo en Photoshop"). Sin la tipografía: el campo dice
        cuál falta y cómo cargarla; quitar sí se puede (sólo pide la base).
      · Medido en s33 (2026-10-20): debajo del legal caben 1-2 líneas más en las medidas altas (99 px en 1080×1920, una
        línea ≈ 19 px) y menos de una en las tiras (876×324: 14 px, 320×50: 2 px). Por eso la pieza crece EN EL MAESTRO
        y el acomodo automático la vuelve a poner en cada medida; en una medida movida a mano crece desde donde quedó
        y, si se sale, lo dice el aviso de siempre («se sale de la medida»). «Aplica hoy» mide 216 px en un botón de
        352: un texto más largo que el botón se avisa («se sale de su pieza»), no se corta.
      **Cómo (un maestro derivado):** el texto cambiado se escribe UNA vez a la escala del maestro y sale un maestro
      nuevo con esa pieza (y su parte) ya con el texto nuevo: su color, su base y su caja crecen lo que haga falta. Todo
      lo de después (acomodo, tarjeta, vista del editor, PNG, PSD plano, contraste, plan del PSD editable) lo usa sin
      cambios. La huella de lo guardado por medida sale del maestro ORIGINAL (si no, cambiar un texto borraría las
      ediciones guardadas).
      - [x] `textos.ts` (puro): `textoCambiado(capa, nuevo)` (un estilo: el tramo cubre el texto nuevo) y la caja de
            párrafo que crece hasta que quepan las líneas (`maquetar` con el medidor); pruebas con un medidor de mentira.
      - [x] Lectura: cada capa de texto sabe su ruta en el árbol de la mesa (índices de hijos) para encontrarla en el
            PSD editable aunque dos se llamen igual.
      - [x] `cambiarTextos(ma, cambios, escritura, pintar)` (puro, con `pintar` inyectado): maestro y escritura
            derivados (mismos objetos de texto compartidos entre pieza y parte), caja y sólido que crecen, base y sombras
            con margen; sin cambios, el mismo maestro (las 12 medidas idénticas).
      - [x] `Edicion.sinTexto` por medida (qué textos se quitan en esa medida): `nitido` escribe la pieza con su base y
            sus otros textos aunque esté a su tamaño; lo leído de lo guardado se revisa como lo demás.
      - [x] Avisos: «se sale de su pieza» (tinta nueva fuera de la parte sólida original) y el de la medida.
      - [x] PSD editable: la capa de texto con sus letras nuevas, su tramo y su caja de párrafo crecida (Photoshop la
            vuelve a dibujar); sus píxeles, los que pinta la página (pasan como las sombras de contraste); quitada en esa
            medida = capa oculta (el diseñador la vuelve a prender).
      - [x] Lo guardado del anuncio: `hue-formatos-textos:v1` por nombre de PSD; la clave de cada texto es «capa +
            letras del PSD» (eso es su huella: con otro texto no aplica); se lee sin confiar (largo máximo, 200, claves
            con «\n»). A la vista en la página («N textos cambiados…» + «Volver a los textos del PSD», con Deshacer).
      - [x] Editor: el campo de cada texto de lo elegido (con su nombre de capa), vista al momento, «Cambia en las 12
            medidas», «Quitar en esta medida» / «Volver a ponerlo», «Volver al original», motivo si no se puede; Guardar
            guarda las dos cosas; Cancelar y «sin guardar» cuentan el texto; las teclas del campo no mueven la pieza.
      - [x] La pantalla: el maestro derivado alimenta tarjetas, PNG, los dos PSD y el resumen.
      **Verificación 3:** pruebas puras (texto y caja que crece, maestro derivado, sin cambios = mismo objeto, huella
      del original, `sinTexto`, lo guardado roto); s33 en Node con un pintor de prueba: el legal con una línea más crece
      en el maestro y el acomodo lo deja dentro en las 12; PSD editable de s33 leído de vuelta (texto nuevo, tramo del
      largo nuevo, caja crecida, oculto donde se quitó); 12 de 12 medidas idénticas sin cambios; mutaciones; navegador
      (localhost, s33, con las tipografías de `Desktop/formatos-prueba/DiDi Sans Pro`): cambiar el legal en 1200×627,
      verlo al momento, guardar, ver las 12 tarjetas con el texto nuevo, quitarlo en 320×50, «Aplica hoy» más largo
      que su botón (aviso), bajar PNG y los dos PSD y leerlos de vuelta, recargar; tsc, eslint, npm test, build;
      revisión en paralelo (5 pasadas). Sin probar (se dirá): Photoshop abriendo el PSD con el texto cambiado.
      **Review 3 (2026-10-20):** pruebas 459/0; 12 de 12 medidas idénticas a 4c8eed5 sin cambios de texto; 10 + 11
      mutaciones, cada una tumba una prueba. Navegador (localhost, s33, DiDi Medium/Bold): legal +1 frase en 1200×627 se
      ve en el editor y en las 12 tarjetas (crece hacia abajo, el acomodo lo reacomoda: letra 18.4 → 12.8 px en esa
      medida); quitado en 320×50 (sólo cambian 379 px, en el legal; aviso del legal obligatorio); «Aplica hoy» largo:
      aviso, sin bloquear; Cancelar lo descarta; PNG = tarjeta y igual tras recargar; PSD editable leído de vuelta:
      1200×627 legal vivo con las letras nuevas (289), caja 50 → 83, DiDi Medium; 320×50 oculto CON las letras nuevas.
      Encontrado al leer de vuelta y arreglado: saltos suaves («\u0003») de la caja; oculto con letras viejas.
      Revisión en paralelo (5 pasadas) — arreglado: tope de tamaño (un texto pegado enorme pedía GB de lienzo); un
      texto que no se pudo escribir (sin tipografía en otra mesa, demasiado largo, lienzo vacío, error) va como en el
      PSD y CADA medida lo avisa (antes: callado); la vista se reescribe 200 ms después de la última letra («Actualizando
      la vista…»); lo ya escrito se guarda por maestro (guardar no reescribe; otra mesa no repinta ésta); aviso visible
      al guardar textos (antes decía «volvió al automático»); nota en la página con vuelta a los del PSD; el panel de
      textos se desplaza a la vista (tiras); «Volver al original» deja el foco en su campo; el lector de pantalla oye
      quitar/poner/original; etiquetas por pieza («Texto de «Legales» (FOOTER)»); motivo del motor marcado en español;
      «Quitar» dice por qué no se puede; nota de «vacío»; Esc en el campo no cierra la pieza; la sombra y el contraste
      de una pieza sin sus letras salen de su base; las piezas sin mover siguen al automático aunque vuelvan a su lugar
      con Esc o flechas; el orden de capas se rehace sobre las piezas de ahora; «se sale de su pieza» sólo si el texto
      del PSD estaba dentro de algo sólido (botón), no en un texto suelto ni junto a iconos; mezcla con la gamma de
      Photoshop; caracteres de control fuera, corte por letra; primera corrida con letras; párrafos no se vuelven
      saltos suaves; «uno de sus textos».
      No arreglado (anotado): confirmar al Cancelar con texto escrito (igual que con piezas movidas); avisos de texto
      también junto al campo (hoy en «Revisar» y en la tarjeta); lo guardado no va por persona (en una Mac compartida,
      otra persona con un PSD del mismo nombre ve los textos: la nota de la página lo enseña y se vuelven al PSD de un
      clic); un texto quitado en una pieza de varios textos, si después se olvidan las tipografías, sale en el PNG (el
      editor no deja quitarlo sin ellas); pintar una vez por texto en vez de dos; Photoshop abriendo el PSD con texto
      cambiado, Safari/Firefox y un lector de pantalla real: sin probar.
      **Paso 1 — el PSD por medida, editable:**
      - [x] `psd-editable.ts` (puro): copia el árbol de la mesa (carpetas, subcarpetas, orden, ocultas incluidas) y
            a cada capa le aplica el movimiento de SU pieza (escala pareja + desplazamiento; el fondo, el del fondo):
            píxeles y máscaras remuestreados (Lanczos de nitido.ts), texto vivo (matriz del texto), objetos
            inteligentes (sus 4 esquinas, con su archivo adentro), formas (trazo, caja de origen, radios, grosor),
            efectos en px ×k. Sólo se aplana lo que no se puede escribir (texto vertical) y se dice por capa.
      - [x] Piezas quitadas en esa medida: van ocultas. Sombra de contraste de HÜE: capa en multiplicar al pie de su
            carpeta. Fondo retocado («Quitar del fondo» / IA): sólo el parche, arriba en la carpeta del fondo.
      - [x] `MaestroPsd`/`MaestroListo` cargan qué mesa son y si se leyeron reducidas (para volver a las coordenadas
            del PSD original).
      - [x] Worker nuevo para la descarga: vuelve a leer el archivo ENTERO (con los originales de los objetos
            inteligentes, que la lectura normal quita), arma y escribe; la página no se congela.
      - [x] El botón «PSD» de la tarjeta usa esto; textos del botón al día; aviso con las capas aplanadas, si hay.
      **Verificación:** (1) identidad en s33: a la medida del maestro sale lo mismo capa por capa (píxeles, textos,
      esquinas, trazos); (2) s33 a 1200×627 y 320×250: mismo árbol y nombres que el original, textos con su letra,
      y la caja de cada pieza cae donde la puso el acomodo (±2 px); (3) mutaciones atrapadas; (4) en el navegador
      (localhost, s33): bajar el PSD de una tarjeta editada, leerlo de vuelta; (5) tsc, eslint, test-formatos;
      (6) la prueba REAL: un diseñador lo abre en Photoshop con una lista corta de qué revisar.
      · Hecho y medido (2026-10-19): test-formatos 340/0. s33 identidad: las 24 capas salen iguales (píxeles, caja,
        texto, esquinas, trazos, efectos). 1200×627 / 320×250 / 1080×1920: mismo árbol que el original, textos vivos
        con su letra DiDi (ver la corrección de «Hasta» abajo), 11 objetos inteligentes con su archivo, cada pieza a ±1.5 px de donde la puso
        el acomodo, trazos, esquinas, formas vivas y sombras de capa a escala. 15 mutaciones, las 15 atrapadas (3 se
        escapaban al principio: radios, grosor y caja de la forma viva → prueba nueva). 200-600 ms y 42-60 MB por medida.
      · Navegador (localhost, s33 real, servidor de prueba en 127.0.0.1:8765): «Quitar del fondo» + «PSD» de 1200×627
        → 56 MB en 0.75 s, con «Fondo retocado (HÜE)» en Background y «Sombra de contraste (HÜE)» en Copy; tres clics
        seguidos (y un doble clic) → 3 archivos, uno tras otro; worker forzado a fallar → sale el de capas planas con
        el aviso. Pintando sus capas a mano, cada pieza cae donde la tarjeta (sin efectos: eso lo pinta Photoshop).
      · Arreglado en la revisión propia: recortadas (clipping) de primer nivel iban con el fondo y no con su base;
        topes antes de decodificar (capas ocultas enormes, máscaras, ZIP); de a uno por página (cola).
      · Corrección (2026-10-19): «Hasta» es texto en un trayecto (en arco; `textPath.data.type === 2`) y ag-psd no
        lo sabe escribir: va como imagen y el aviso lo dice. Quedan 4 textos vivos, el legal entre ellos.
      · Revisión (4 revisores + barrido propio), todo arreglado con su prueba: máscaras de carpeta y capas ocultas
        con tope antes de decodificar; registros de objetos inteligentes revisados antes de leer (FEid/FXid fuera);
        tope de memoria 64 MB al leer; tope de lo que sale (las capas crecen con k²) y cajas recortadas a la medida;
        remuestreo por bandas; archivo de hasta 200 MB (antes 500); worker cancelable al salir; la fila arma el pedido
        en su turno; avisos con la medida, persistentes si hay capas aplanadas; códigos de falla («topes» se puede
        reintentar en otra medida, lo demás marca el archivo hasta volver a abrirlo); mesas buscadas a cualquier
        profundidad, con su caja; la sombra de HÜE va dentro de la carpeta sólo si la carpeta no la aísla.
        Rechazado con evidencia: conjugar la transformación de la forma viva (en s33 la mía da la misma caja de
        origen en las dos mesas). test-formatos 348/0.
      · Navegador otra vez (localhost, s33, 2026-10-19): 3 clics → «Armando…» / «En fila…» / «En fila…», 3 archivos en
        2.4 s (55.6 / 42.6 / 64.3 MB), «Hasta» como imagen y el legal como texto vivo al leerlos de vuelta; fallas
        forzadas: «topes» (no marca el archivo), «inseguro» y «otro» (marcan; las que ya estaban en fila no vuelven a
        abrir el worker); «Cambiar PSD» a media armada → worker cerrado, nada se descarga; sin requestAnimationFrame
        (pestaña de fondo) la fila sigue (0.8 s). Arreglados en esta prueba: la fila se detenía en pestaña de fondo y
        las medidas en fila no veían que el archivo ya había fallado.
      · Segunda vuelta de los 4 revisores (2026-10-19), arreglado con prueba (8 de 8 cambios a propósito atrapados):
        recorrido estricto de los bloques del final en el editable (se salta los ceros como ag-psd y lo que no sabe
        seguir lo rechaza, en vez de dejarlo sin revisar); `strict` al leer (nada reserva memoria por leer más allá del
        final, también en los bloques de cada capa); sólo PSD versión 1; la sombra de HÜE va SIEMPRE justo debajo de la
        carpeta de su pieza (adentro, el estilo o la máscara de la carpeta la tomarían como forma); el retoque va sobre
        el fondo de abajo aunque otro fondo vaya encima de una pieza; código «archivo» para topes del archivo (marca el
        archivo y lo dice); sin memoria en una medida = «topes»; las de capas planas también en la fila, de una en una;
        sin espera de cuadro en pestaña de fondo; avisos: el repetido de un mismo archivo se va solo, el de capas planas
        se queda hasta cerrarlo, frases arregladas. Los 5 PSD reales de la Mac se leen igual con todo esto.
      · Límites conocidos: los rellenos de patrón conservan su escala (ag-psd no la escribe); filtros inteligentes van
        con aviso «revisar» (s33 no los trae); texto en trayecto y vertical van como imagen; en mesas leídas reducidas
        (más de 12 MP) puede haber ±1 px; Photoshop pide «Actualizar» los textos al abrir.
      · Pendiente a propósito: contraste del aviso amarillo de sonner y el «Close toast» en inglés del botón de cerrar
        (los dos son del Toaster de toda la app, `components/ui/sonner.tsx`); si se edita una medida mientras espera en la
        fila, baja lo que la tarjeta mostraba al hacer clic; sin botón para cancelar la fila (se cancela al salir).
      · Sin revisar: si Chrome (perfil normal) pide permiso para «descargar varios archivos» con 3+ clics seguidos.
- [~] B21. La lectura de la PANTALLA también en modo estricto (2026-10-19, sesión lateral, rama
      `claude/inspiring-curie-f734db`). En `prisma` (GitHub) desde 2026-10-19 por orden de Pedro ("merge the 2 fixes into
      prisma (test version only, not the live app)"): 2b51dab + 3cc9f7b, avance directo sobre 1e6d99b. NO en main.
      · Hecho: `leerPsd` con `strict: true` (un dato que dice medir más de lo que queda del archivo ya no reserva hasta
        100 MB en ceros); error de archivo mal formado → mensaje claro en español; CMYK / Lab / otro modo y 16 bits →
        "El PSD está en … Qué hacer: guarda una copia en RGB / en 8 bits" (Pedro: "yes" a arreglar el de CMYK).
        test-formatos 365/0; navegador (localhost :3017): copia rota y copia en CMYK dan su mensaje, s33 real 12/12.
      · Riesgo abierto: strict puede rechazar un PSD BUENO si un Photoshop distinto guarda un recurso con bytes de más
        (p. ej. el 1082, información de impresión). Probado sólo con 2 de Photoshop (s33, APGIANTCARD); los otros 3 son
        nuestros. **Siguiente:** que diseño mande 3-4 PSD de otras computadoras (y uno de otra app si alguien la usa)
        a Escritorio › formatos-prueba y correr `node scripts/test-formatos.mjs` (agregar sus rutas a `reales`).
      · Para después (sólo con archivos dañados): un bloque malo dentro de una capa se pierde sin aviso (la capa va
        como imagen, sin texto vivo); el worker editable llama «formato» a un "Invalid signature" de NUESTRO escritor
        (psdWriter.js:104), culpando al archivo.
- [x] B22. Elegir medidas: para bajar y para la IA (Pedro, 2026-10-20: "select which sizes to download… the zip needs
      to have folders inside "Editables" (with the psd's inside) and "Entregables" (with the png's) also that same
      selector should let you select the sizes you want to modify with ai"). Pedro eligió (2026-10-20): "Checkbox on
      each card", "Both folders, can untick" y, para la IA, "Do nothing for AI" (el arreglo del fondo sigue en todas
      las medidas de la mesa, como hoy).
      **Next Step:** B22 hecho (abajo, Review B22), en `prisma` (preview). Que Pedro o un diseñador bajen un ZIP con
      2-3 medidas marcadas en la preview y lo abran con doble clic (Mac; y Windows si alguien lo usa).
      · Hoy: no hay selector. El ZIP lleva SÓLO los PNG, sueltos, de todas las medidas prendidas; la única forma de
        dejar una fuera es apagar su pastilla arriba (y entonces su tarjeta también se va). El PSD de cada medida sale
        sólo con el botón de su tarjeta, uno por uno. «Quitar del fondo» y «Rellenar con IA» arreglan el fondo de la
        mesa UNA vez (una llamada, ≈ US$0.041) y todas las medidas que salen de esa mesa lo usan.
      · Peso (s33): cada PSD editable pesa 42-55 MB → 12 medidas ≈ 600 MB en un ZIP. Tiempo de 12 seguidas: sin medir.
      · Lo que se propuso: (1) casilla en cada tarjeta + barra «5 de 12 elegidas · Todas · Ninguna», empiezan todas
        elegidas; (2) el ZIP lleva `Entregables/` (PNG) y `Editables/` (PSD) de las elegidas, con dos casillas para
        dejar fuera una de las dos (las dos prendidas de inicio), avance «PSD 3 de 5» y Cancelar; (3) la IA y el
        espejo se piden UNA vez por mesa (mismo costo) y el fondo retocado se pone sólo en las medidas elegidas al
        hacer clic; cada medida lo recuerda, así luego se puede elegir otras para bajar.
      · Plan:
        - [x] a. Elegidas en la página (un Set por PSD, todas al abrir), casilla en la tarjeta, barra Todas/Ninguna.
        - [x] b. Sacar el armado del PSD de la tarjeta a UNA función que usen el botón de la tarjeta y el ZIP (mismo
              editable, mismo respaldo plano, mismas notas).
        - [x] c. ZIP por partes (fflate `Zip`, sin copiar todo dos veces en memoria), carpetas, avance, Cancelar, un
              resumen al final (cuáles PSD salieron planos y por qué).
        - ~~d. Retoque de fondo por medida~~: FUERA (Pedro: "Do nothing for AI").
        - [x] e. Pruebas (test-formatos) + navegador con s33: elegir 3, bajar, abrir el ZIP y leer de vuelta sus PSD y
              PNG; con «Quitar del fondo» puesto, el ZIP lleva el fondo retocado igual que la tarjeta.
      · Verificación: npm test verde; el ZIP real abierto (carpetas, nombres, sólo las elegidas); los PNG iguales a la
        tarjeta; los PSD iguales al botón de la tarjeta; tsc, eslint y build limpios. Sin migración ni deploy.
      **Review B22 (2026-10-20):** con s33 en el navegador (localhost, DiDi cargadas): 3 marcadas → ZIP de 141.5 MB con
      sólo esas 3 en `Entregables/` y `Editables/`; su PSD 320×250 es IDÉNTICO byte a byte (sha256) al del botón «PSD»
      de la tarjeta, y sus PNG iguales píxel a píxel a las tarjetas. Las 12 con PNG + PSD: 629.3 MB en 8.4 s; `unzip -t`
      sin errores y `ditto` (lo que usa el doble clic de Finder) saca las 2 carpetas con 12 cada una. Sólo PNG: 15.4 MB.
      Ninguna marcada / ninguna carpeta: lo dice y no baja nada. «Cancelar» a la mitad (PSD 5 de 12): para en ~0.2 s,
      no baja nada, lo dice y el foco vuelve al ZIP. Abrir el PSD otra vez: las 12 marcadas de nuevo. Consola limpia.
      Pruebas: test-formatos 463/0 + las de tope/rutas/falla a medias; npm test todo verde; tsc, eslint y build limpios.
      · Revisión (5 pasadas): arreglado: un archivo que falla a medias dejaba el ZIP trabado hasta el final (ahora lo
        tira al momento); sin tope, más de 4 GiB salía roto sin avisar (fflate no escribe ZIP64) → tope de 2 GiB y los
        PSD que no caben se saltan y se nombran; ruta insegura rechazada en el ZIP; abrir otro PSD corta el ZIP en curso
        y suelta lo marcado (no retiene el PSD viejo); «Cancelar» a la IZQUIERDA del ZIP (el ZIP ya no se corre: un
        doble clic no cancela); «Cancelando…»; la barra no crece en alto (lo del ZIP bajo los botones) y el margen bajo
        la barra subió a 192 px (medido: barra hasta 149 px; foco a 192); los avisos de bajar (ZIP y PSD de tarjeta)
        abajo a la derecha (arriba tapaban el botón del ZIP: lo vi al probar), uno a la vez y con título + líneas; las
        notas de capas ya vistas no detienen el aviso; nombres para lector de pantalla que empiezan con lo que se ve
        («Ninguna: …»); casillas y enlaces más grandes (36 px la de la tarjeta); textos sin "1 PNGs".
      · Después (Pedro, 2026-10-20: "i want to use entregables too … if the zip is to big dont drop psd just generate
        separate zips and named them"): (1) un ZIP que pasaría de 2 GiB sale en varios, `…_formatos_1.zip`,
        `…_formatos_2.zip`… (cada uno se baja al llenarse; abiertos en la misma carpeta se juntan sin pisarse); sólo un
        PSD que no cabe ni solo se salta y se nombra. Probado con el tope bajado a 200 MB: 4 ZIP (189/165/191/85 MB),
        `unzip -t` sin errores en los 4, `ditto` los junta en 12 + 12, el PSD 320×250 idéntico al de la tarjeta.
        (2) La puerta de imagen plana: su ZIP va en `Entregables/png/` y `Entregables/jpg/` (no probado en el
        navegador: necesita sesión y un anuncio generado). (3) Falla encontrada al probar: el TERCER ZIP seguido fallaba
        ("network error": el navegador sin espacio). El ZIP ya no copia los PSD (lo escribe `zip.ts`, sin fflate) y suelta
        el anterior al empezar: 4 seguidos sin falla. Un PSD que no se deja leer queda fuera y se dice; el ZIP sigue.
      · No arreglado (anotado): «Cancelando…»
        sólo se ve si parar tarda (aquí paró antes de pintarse); cuánta memoria pide un ZIP de 12 PSD: sin medir; Safari,
        Firefox y Windows sin probar; el aviso del «PSD» de cada tarjeta sigue en un solo párrafo (el del ZIP ya va en
        título + líneas); los «Todas»/«Ninguna» miden 28 px de alto (la norma de la app es 36).
- [x] B23. Pasada de diseño de la puerta PSD (Pedro, 2026-10-20: "what do you propose?" para que sea más bonita y fácil:
      botones, controles, tarjetas, espacios). Sesión lateral. Propuesta: https://claude.ai/artifact/EiXDS4FkRiB1Zeqxx4VpUT.
      Pedro eligió **B** ("Build B (tidy and lift the results)"). Construida y en `prisma` (preview).
      **Next Step:** que Pedro o diseño abra las dos puertas en el preview de `prisma` y diga qué estorba todavía (la de
      imagen plana ya tiene la misma pasada: ver su Review abajo).
      · Medido hoy (localhost, s33, 12 medidas de DiDi): a 1440×900 la primera tarjeta empieza en 1001 px (bajo el borde
        de la pantalla); a 1280×960 en 1017. Título 88-232, ajustes 252-657, «En varias medidas» 673-856, barra 872-957.
        Cinco altos de botón (24, 28, 32, 36, 40 px): 41 botones de tarjeta + «Cambiar PSD» en 32; «Todas», «Ninguna» y
        las 2 casillas del ZIP en 28; en el editor, flechas de capa 28 y «Quitar en esta medida» 24. Letra de botón 12 px
        y de pastilla 14. 11 de 12 tarjetas en ámbar («11 para revisar»): la pieza repetida cuenta en cada una. En las 5
        verticales «PSD» queda solo en un segundo renglón. «Esta proporción todavía no…» (24 palabras) ocupa 5 renglones
        en tarjetas de 200 px; las verticales miden 688 px. Contraste en caja dentro de la tarjeta. La fila del ZIP mezcla
        enlaces, casillas y botones (la regla de ajustes.tsx dice que lo que se prende es pastilla). Huérfanas: horizontal
        4 + 1 a 1440, 3 + 2 a 1280. Editor: ~100 palabras de ayuda gris antes de «Textos»/«Capas»; panel con scroll (990
        en 875); «Cancelar»/«Guardar» de 32. Prueba de CSS en la página (tirada después): la primera tarjeta sube de 1001
        a 731 px con título en una banda, chips en la fila del archivo y «En varias medidas» en una línea por punto.
      · A (sólo ordenar): un alto (36) y una letra (13) para todo; tarjeta con acciones en 2 renglones («Editar» arriba,
        PNG|PSD juntos abajo), el aviso común en gris con salto al arreglo, texto largo en 2 renglones con «Ver más»,
        contraste sin caja; fila del ZIP con Todas/Ninguna junto al conteo y carpetas como pastillas. Nada se mueve.
      · B (recomendada): A + arriba más corto (título en una banda, chips junto al archivo, «Agregar medida» al final
        de Banner, «En varias medidas» en una línea con «¿Por qué?»); editor con «Capas»/«Textos» primero.
      · C (mesa de revisión): B + tarjetas tipo mosaico con los detalles a un clic, vista grande con ← → y botones, ZIP
        con menú. Más corta, pero esconde notas, contraste y carpetas; cambia el flujo justo cuando diseño prueba B22.
      · No hacer nada: funciona y diseño está por probar B22; pierde porque los 5 altos y el ámbar en 11 tarjetas se
        ven cada vez.
      · No revisado: modo oscuro, tarjeta mientras espera su pintada, la puerta de imagen plana (necesita sesión).
      · **Review (2026-10-20, B construida: 1000ff8 · e158800 · 1977df3 · 0fb1609 · 977ae7a + d105f3a de la revisión):**
        - Un alto (36 px) y una letra (13 px) para los botones de la página, el editor y la vista grande (`BOTON`,
          `BOTON_TARJETA`, `PASTILLA`). Medido en el DOM: todos 36/13 salvo «Todas»/«Ninguna» (34, dentro del grupo con
          borde) y el «Cerrar» que flota sobre la vista del editor (24, a propósito: uno de 36 tapaba piezas de un banner).
          Los enlaces dentro de una frase («Ver más», «Cómo funciona») van con la letra de su frase (12).
        - Tarjetas: acciones al pie (angosta: «Editar» arriba y PNG|PSD juntos abajo; banner: una fila). La pieza repetida
          ya no pinta ámbar: gris «Aviso común» con un botón que sube a «En varias medidas». Resumen con s33: "12 medidas ·
          6 para revisar · 11 con un aviso común" (antes "11 para revisar"). Tras «Quitar del fondo»: "11 para revisar",
          las 11 retocadas en ámbar (clic real, y «Deshacer» lo regresa). Aviso largo en 2 renglones con «Ver más».
          Contraste sin caja.
        - Arriba: título en una banda; fichas en la fila del archivo; «Agregar medida» al final de Banner; «En varias
          medidas» con una frase por pieza y «Cómo funciona» que se abre; junto al botón de la IA, a la vista, qué se le
          manda a Google. Fila del ZIP: conteo + Todas + Ninguna juntos; carpetas como pastillas.
        - Editor: «Capas»/«Textos» primero; la ayuda en «Cómo se usa: mouse y teclado». Panel: 990 px de contenido en 875
          → 746 en 691.
        - Medido (s33, 12 medidas, localhost, sin sesión): 1440×900 primera tarjeta 1001 → 839 px; 1280×960 1017 → 883;
          verticales 688 → 669; barra pegajosa 93 px a los dos anchos (192 de `scroll-mt-48` alcanzan). Sin scroll de
          lado. Ningún botón de contraste se sale de su tarjeta (todas las filas abiertas, 221 y 239 px). La propuesta
          prometía 731: la maqueta era más chica que el plan (lección del día).
        - Revisión (5 pasadas). Seguridad: nada. Arreglado: «Fondo retocado» había quedado como aviso común (lección);
          anillo de foco cortado en «Todas»/«Ninguna» y en «Cómo se usa»; «Ver más» aparecía un cuadro tarde y no decía de
          qué aviso era; «Cómo funciona» sin nombre de la pieza y abierto con otro PSD; la ayuda del editor dentro de un
          <details> cerrado como descripción (ahora copia `hidden`); la nota de Google escondida; grupo PNG|PSD con nombre
          repetido; carpetas del ZIP sin `lang="es"` en inglés; «Volver a la lista» hacía brincar la fila; EN "fixed
          above" → "fix it above"; `lang` del botón de idioma en la puerta plana.
        - No arreglado (anotado): el mismo tamaño escrito en 3 archivos (verificado: 50, sólo mantenimiento); íconos de 14
          en tarjetas y 16 en la barra; «Voltear» desaparece en una tarjeta editada y la razón sólo la oye el lector (ya
          era así); «Volver a los textos del PSD» de 16 px en la barra (ya era así); el «Cerrar» del editor en español con
          la pantalla en inglés (ya era así); `backdrop-blur` de la barra (ya era así); huérfanas 4 + 1 a 1440 y 3 + 2 a
          1280 (ningún `minmax` arregla los dos anchos); a 1440 las fichas bajan a un 2º renglón en la fila del archivo.
        - No revisado: la línea de Google junto a la IA (el botón de la IA no sale en este localhost); la barra con la
          línea de textos cambiados o con zoom; lectores de pantalla reales (VoiceOver/NVDA); la puerta de imagen plana en
          el navegador (sólo cambió su encabezado; sus 14 botones siguen en 28 px / 12 px); Safari y Firefox.
        - Pruebas (sobre d105f3a): test-formatos 469/0 · npm test todas las suites con 0 fallas (prisma 975, formatos 469,
          481, 574, 81, 44) · tsc 0 · eslint 0 · `npm run build` exit 0.
      · **Review puerta de imagen plana (2026-10-20, 57ad8ea · d15bec3, sesión lateral):**
        - Lo mismo que la puerta PSD en `formatos-studio.tsx`: los 14 botones `size="sm"` (28 px, letra de 12) y «Generar»
          (32) pasan a 36 px con letra de 13 (`BOTON`, 44 con dedo); «Usar estas medidas» y «Agregar medida libre» de 40 a
          36; el selector de marca y los campos de ancho y alto de 40/14 a 36/13 (`CAMPO`). El selector de relleno mide 36
          por fuera (sus botones, 30 dentro del riel). «Todos»/«Ninguno»: lo que oye el lector ahora empieza con lo que
          dice el botón ("Todos: elegir…", "None: clear every size"); antes "Elegir…" y "Quitar…".
        - Tarjetas de resultado como en la PSD: botones al pie bajo una línea, PNG|JPG en un par, íconos de 14. Columnas
          por ancho de tarjeta (`minmax(13.5rem,1fr)`), no por ancho de pantalla: con 36 px «Rehacer · IA (0.07 USD)» mide
          ~190 y la tarjeta de 208 px (3 columnas a 1280) deja 182 adentro. 1440: 3 columnas de 261 (tarjetas 446/374 →
          479/407, 3 renglones de botones). 1280: 2 columnas de 318 (2 renglones). Descartado: dejar que ese botón se
          parta en 2 renglones (rompe el alto único) o quitarle relleno (cabía con 0 px de sobra).
        - Medido en el DOM, muestra `?demo=formatos` a 1440×900 y 1280×960: antes 16 botones + 3 enlaces de 28, 57 de 32
          y 2 de 40; después 19 botones + 3 enlaces de 36/13 y campos de 36/13, sin scroll de lado. Con sesión (Pedro, con
          Google): encabezado igual al de la PSD al píxel (1440: título 124-162 con el lema en la misma banda, idioma en
          y126; 1280: el lema baja a 166-186 en las dos puertas); selector de marca 36/13 con 3 opciones; consola sin
          errores.
        - Igual que la PSD a propósito: botón de idioma 36/12 y «Volver» 36/14. Sin tocar: casillas de 20, puntos de color
          de 24, cuadro de la lista de 2 renglones (46).
        - No revisado: con sesión, la lista de tamaños y las tarjetas (subir un anuncio necesita la 0078, que no está en la
          base: se vieron sólo en la muestra local; ACTUALIZADO 2026-10-21: con la 0078 aplicada se subió un anuncio y se
          generó 1 tamaño con sesión, botones de la tarjeta 36/13 y el foco siguió en «Generar» de la fila a «listo»);
          la confirmación de «Cambiar anuncio» (en la muestra está apagado);
          modo oscuro; Safari y Firefox; lectores de pantalla reales.
        - Encontrado, ya era así, y arreglado aparte (adf8cb0, Pedro: "do this task here"): «Rehacer»/«Reintentar»
          desaparecía mientras su tamaño esperaba en la fila y, ya armándose, quedaba deshabilitado; el foco del teclado
          caía al <body> (Chrome 152 lo manda ahí al deshabilitar el botón que lo tiene: medido). Ahora la tarjeta pulsada
          conserva su pie, el botón ocupado va con `aria-disabled` y no hace nada al clic, y no cambia de nombre hasta que
          termina. Medido con un sustituto temporal en la muestra (quitado antes del commit): el foco sigue en el mismo
          botón en fila, armando y al terminar (listo y con error); 2 clics más mientras se arma no arrancan otra tanda;
          con la lógica de antes, el foco caía al <body> a los 42 ms. Pruebas sobre adf8cb0: npm test exit 0 (formatos
          469/0 y las demás con 0 fallas) · tsc 0 · eslint 0 · build exit 0.
        - Mismo problema, arreglado después (9687a3f, Pedro: "fix the same focus loss on Generar, Descargar ZIP, PNG/JPG
          and Reintentar los que no salieron"): «Generar», los dos «Descargar ZIP» (Resultados y la confirmación de «Cambiar
          anuncio») y PNG/JPG se deshabilitaban al pulsarlos, y «Reintentar los que no salieron» se quitaba mientras
          corría. Ahora van apagados con `aria-disabled` (`APAGADO`: opacidad 0.5 y cursor no permitido, medido) y el clic
          no hace nada mientras están ocupados. «Reintentar…» se queda mientras corre; si al final ya no queda ninguno, se
          va y el foco pasa al ZIP de al lado. «Generar» sin nada por generar también va con `aria-disabled` (antes
          `disabled`): se llega con Tab y se anuncia como no disponible.
          Medido con el mismo sustituto en la muestra (quitado antes del commit), antes → después: los cinco perdían el foco
          al <body> a los 41-44 ms → en los cinco el foco sigue en el botón hasta el final; «Reintentar…» con un tamaño que
          vuelve a fallar se queda con el foco y, si sale, el foco pasa a «Descargar ZIP (4)»; 2 clics más mientras están
          ocupados no arrancan otra tanda, otro ZIP ni otra descarga (terminan a tiempo: 830-848 ms ZIP/PNG, sin volver a
          «En fila» en Generar y Rehacer). Hallazgo al probar: en el panel del navegador `focus()` por código no dispara
          eventos de foco (la ventana no está activa), y un botón que se quita no avisa con blur; por eso «tenía el foco» se
          lee al pulsar, no con onFocus/onBlur. Pruebas sobre 9687a3f: npm test exit 0 (481, 975, 469, 574, 81, 44; 0 fallas) ·
          tsc 0 · eslint 0 · build exit 0.
        - Mismo problema en «Usar estas medidas» y «Agregar medida libre», arreglado (3631b1f, Pedro: "Yes, fix the
          focus loss on «Usar estas medidas» and «Agregar medida libre» the same way"): se deshabilitaban solos al vaciar
          su campo después de usarse. Ahora van con `aria-disabled` (`APAGADO`) y su envío no hace nada con el campo
          vacío (antes lo frenaba el botón deshabilitado; Enter en un campo vacío tampoco agrega ni marca error). Medido con
          uso real en la muestra (sin sustituto: los dos sólo cambian la pantalla), antes → después: hacían su trabajo y
          el foco caía al <body> a los ~84 ms → hacen lo mismo («2 medidas de la lista · 1 elegidas · 1 requieren
          rediseño», 500×400 agregada una vez, campos vacíos) y el foco sigue en el botón; pulsarlos apagados (cuadro
          vacío, un solo campo) no agrega nada ni muestra error; `requestSubmit()` con un solo campo no hace nada y con
          los dos agrega 640×480 con el foco en el campo. Pruebas sobre 3631b1f: npm test exit 0 (481, 975, 469, 574,
          81, 44; 0 fallas) · tsc 0 · eslint 0 · build exit 0.
        - La ✕ de una medida libre, arreglada (af74f50, Pedro: "yes fix it"): quitar la medida se lleva su renglón y el
          foco caía al <body>. Ahora, si la ✕ tenía el foco, pasa a la ✕ de la medida siguiente o, si no hay, a la anterior;
          si no queda otra que se pueda quitar, al campo «Ancho». Medido con uso real en la muestra (500×400, 640×480 y
          700×300), antes → después: las tres quitadas dejaban el foco en el <body> → quitar 640×480 lo pasa a la ✕ de
          700×300, quitar 700×300 a la de 500×400 y quitar 500×400 al campo «Ancho»; quitar una con el foco en otro lado
          no lo mueve. No medido: una vecina con resultado (su ✕ está deshabilitada y se salta), porque en la muestra las
          medidas libres no llegan a tener resultado. Pruebas sobre af74f50: npm test exit 0 (481, 975, 469, 574, 81, 44; 0 fallas) ·
          tsc 0 · eslint 0 · build exit 0.
        - El mismo tamaño de botón queda escrito en 4 archivos (antes 3).
        - Pruebas (sobre d15bec3): test-formatos 469/0 · npm test exit 0 (481, 975, 469, 574, 81, 44; 0 fallas) · tsc 0 ·
          eslint 0 · `npm run build` exit 0.
- [x] B24. Elegir el LEGAL de la biblioteca en la puerta PSD (Pedro, 2026-10-21: "a section at the top kind of like
      the legales tab on greenlight where they can click and select one of the saved legales… it gets changed on all
      the sizes but if they go into one specific size and modify it there… it only gets moved in that size"). Pedro
      eligió la **opción 1** ("ok go with option 1"): el selector alimenta los textos cambiados que ya existen (un
      cambio es del anuncio: todas las medidas); mover/agrandar en el editor sigue siendo de UNA medida (ya es así).
      Sin migración: sólo LEE `snippets` (kind legal). Alternativas descartadas: (2) legal distinto por medida (rompe
      "All sizes, once"; sólo si DiDi pide uno corto en banners chicos), (3) nada nuevo (pegar a mano en el editor:
      riesgo de erratas en texto de cumplimiento).
      **Next Step:** que Pedro o diseño lo prueben en el preview de `prisma` con un PSD de DiDi (elegir cliente DiDi,
      «Elegir legal», revisar 2-3 medidas y el ZIP). Y revisar la Biblioteca: los legales de Card guardados dicen CAT
      130.4 % al 31 de mayo; el PSD s33 ya trae 133.9 % al 31 de agosto (¿falta sincronizar Notion?).
      - [x] 1. `page.tsx` (psd): lee los legales activos (kind legal, scope marca o global, como la tarea) con la misma
            condición que los clientes (Supabase + sesión); sólo de marcas activas de clientes activos; letras limpias
            (`limpiarTexto`); los vacíos fuera; si la lectura falla, la fila lo dice (no "no hay").
      - [x] 2. `legal.ts` (puro): `legalDelPsd` (por mesa, en FOOTER: el de la carpeta/parte LEGAL/LEGALES/LEGALS/
            DISCLAIMER, si no el de más letras), `conLegal` (las mismas palabras con otros saltos = sin cambio; vacío o
            de más de 2000 letras no se pone), `conLegalDe` (Deshacer: sólo el legal), `legalVigente`, `legalCabe`,
            `legalesParaCliente`. `limpiarTexto` sale de `textoCambiado` (textos.ts) para que editor y selector limpien
            igual.
      - [x] 3. Fila «Legal» al final del panel de Ajustes (`FilaLegal` en ajustes.tsx): qué legal va (el que trae el PSD,
            uno de la Biblioteca con su marca, o a mano) y «Elegir legal» abre los del cliente por marca + «El que trae
            el PSD». Avisos: legal de otro cliente, mesas donde no se puede poner, lectura fallida, sin cliente, sin
            legales, PSD sin legal, por qué no se puede escribir. «Deshacer» y «El anuncio ya lleva ese legal».
      - [x] 4. Pruebas: test-formatos 489/0 (469 + 20 de B24, una con s33 real) · tsc 0 · eslint 0 · `npm run build`
            exit 0 · npm test (abajo).
      - [x] 5. Revisión (5 revisores en paralelo + Pass 0) y arreglos; navegador con s33 y DiDi (abajo).
      **Review B24 (2026-10-21):**
        - Navegador (localhost, sesión de Pedro, s33, 1440×900): elegir «Legales cuando se hable de CASHBACK*» → la fila
          lo dice, el aviso «Legal «…» en todas las medidas.» con «Deshacer», «1 texto cambiado» en la barra; el editor
          de 1200×627, 1280×720 y 320×250 trae las letras del legal elegido (130.4 %, 31 de mayo). Agrandar el legal en
          1200×627 (102 %, «cambiada») NO cambió 1280×720 ni 320×250 (100 %): sólo esa medida quedó guardada. «El que
          trae el PSD» lo devuelve; «Deshacer» lo vuelve a poner; recargar lo recuerda. Volver a elegir el mismo: «El
          anuncio ya lleva ese legal.» Sin cliente con un legal de DiDi puesto: aviso y el botón sigue (para volver).
          En inglés: la pantalla en inglés y los legales marcados `lang="es"`. Consola: 0 errores después de la marca.
        - Pass 0: los 3 que escriben los textos del anuncio (editor, «Volver a los textos del PSD», legal) usan
          `ponerTextos`; el aviso de éxito sólo si se guardó (como el editor). La consulta de legales = la de la tarea
          (marca o global).
        - Arreglado de la revisión: «Deshacer» restauraba TODOS los textos de antes (borraba lo cambiado en esos 10 s)
          y escribía en otro PSD si ya se había abierto otro → ahora sólo el legal, sobre los textos de ahora, y nada con
          otro PSD (también «Volver a los textos del PSD»); legal de más de 2000 letras se cortaba sin aviso → no se
          ofrece (dice por qué); mesas donde no se puede poner → se dice; vacío → no se pone; lectura fallida decía "no
          hay legales"; el botón desaparecía justo cuando había que volver; legal de otro cliente sin aviso; dos
          palomitas cuando el del PSD = uno guardado; español sin `lang` con la pantalla en inglés; nombre accesible de
          200 letras (ahora título + descripción); grupos por marca con nombre; foco al abrir en el elegido (con
          teclado); «en las 1 medidas»; letra 11/12 px → 12/13 px; sólo marcas y clientes activos; tope de 500 al
          registro.
        - Hallado con el PSD real: su legal trae los saltos del diseñador y los de la Biblioteca son un párrafo; ahora
          las mismas palabras = sin cambio (se quedan los saltos del PSD).
        - No arreglado (dicho): la fila suma ~56 px al panel (B23 cuidó la altura; es la sección que pidió Pedro); con
          varias mesas de legales distintos, «El que trae el PSD» muestra el de la primera y la barra cuenta un texto por
          mesa; con el mouse el foco se queda en «Elegir legal» al abrir (con teclado va al elegido); todos los legales
          de todos los clientes van en la página (5 hoy; cargarlos por cliente si la Biblioteca crece); el aviso de
          «Deshacer» sólo vive 10 s.
- [x] B25. Copiar lo editado en una medida a sus medidas hermanas, según la matriz de producción de Pedro (2026-10-21:
      "if i go to a size and do some changes and based on this table it matches a rule to suggest if you want to apply
      those same changes to the other available size or sizes"). Pedro eligió la **opción 2** ("yes option 2"): la
      tabla entera como reglas; las de la misma forma, copia exacta; las parecidas, copia proporcional marcada
      «revisar». Descartadas: (1) sólo las exactas (4 de 12 medidas), (3) sugerencias esperando en las tarjetas (más
      estado que guardar). Sin migración (todo en el navegador, como las ediciones).
      La matriz (base → hija): 1080×1920 → 720×1280 (escala directa 66.67 %) y → 720×1600 (expansión vertical);
      1200×1500 → 768×1024 (reencuadre leve); 1280×720 → 1200×627 (similar, más comprimida); 600×500 → 320×250 (misma
      lógica); 640×100 → 320×50 (escala directa 50 %). 876×324 sin hermanas.
      **Next Step:** hecho; falta que Pedro lo pruebe en la preview de `prisma`.
      - [x] 1. `matriz.ts` (puro): la tabla (base y modo de cada medida) y `hermanas(medida, activas)`: hijas de la
            medida, su base si es escala directa (las dos direcciones), y cualquier medida activa con la MISMA forma
            (medidas libres). Modo: «igual» (misma forma), «proporcional», «estirar» (720×1600).
      - [x] 2. `copiarEdicion` (puro): igual = todo × el factor; proporcional = cada pieza con su centro en el mismo
            punto relativo y su escala × el factor menor; estirar = escala × el ancho, lo de arriba pegado arriba y lo de
            abajo (legal) pegado abajo. Partes, orden, capas y textos quitados, tal cual. Marca `copiaDe` (de qué medida
            y si hay que revisarla).
      - [x] 3. `aplicarEdicion`: una copia «revisar» avisa «Copiada de W×H con otra forma: revisar» y NO calla los
            avisos de piezas encimadas (nadie la vio). La tarjeta: «Copiada de W×H» en vez de «Editada a mano».
      - [x] 4. Editor: «Aplicar también a» junto a Guardar, una casilla por hermana activa del mismo maestro (igual /
            revisar; «reemplaza sus cambios» si ya tiene), sin marcar. Guardar las copia (también «Volver al
            automático»: las vuelve a su automático). Aviso de lo copiado.
      - [x] 5. Pruebas (matriz, las 3 copias, leerEdicion con copiaDe, s33 1080×1920 → 720×1280 igual al px) · tsc ·
            eslint · npm test · build · revisión · navegador con s33.
      **Verificación:** editar 1080×1920 y marcar 720×1280: sale igual a escala; 720×1600 copiada con «revisar»; una
      medida que no se marcó no cambia; «Volver al automático» con casilla limpia la copia; recargar la recuerda.
      **Review B25 (2026-10-21):**
        - Navegador (localhost, sesión de Pedro, s33, 1440×900 y 1280×800): en 1080×1920 el CTA a (523.7, 1296.5, k 0.9)
          y marcadas las dos → 720×1280 (349.13, 864.33, k 0.6) = exacto × 2/3, sin aviso; 720×1600 (349.13, 1184.33):
          a su distancia × 2/3 del borde de abajo, con «Copiada de 1080×1920, con otra forma…: revisar». 768×1024 y las
          demás, sin cambio. Recargar lo recuerda. «Volver al automático» con 720×1280 marcada: las dos vuelven al
          automático y 720×1600 se queda copiada. Guardar en el editor de la copia: «Editada a mano» (ya es suya).
          «Deshacer la copia»: 720×1280 al automático y 720×1600 a su edición de antes; 1080×1920 se queda. Consola: 0
          errores después de la marca. Pruebas: formatos 506/0, prisma 975/0, npm test y build verdes.
        - Pass 0: un solo camino guarda ediciones (`guardarEditada` → `guardarEdicion`) y una sola etiqueta en la tarjeta.
        - Arreglado de la revisión (5 pasadas): la escala copiada se recorta a los topes de la medida ANTES de ubicar
          la pieza (en 320×50 una pieza chica crecía desde su esquina); «revisar» sale de las dos medidas (misma forma
          o no), no de un dato guardado que podía quitar el aviso; «copiada de» se lee con `medidaValida`; con el HERO
          del otro lado, la copia se refleja; en una copia de la misma forma sí se avisa si una pieza movida queda
          encima de una del automático de AQUÍ; «Deshacer la copia» (reemplazaba lo editado a mano en la hermana sin
          vuelta); el aviso dice qué medida se guardó y sólo cuenta las copias guardadas; el renglón de pastillas le
          quitaba 67 px de alto a la vista (608 → 674 px, medido) → ahora va en el renglón de los botones; «Al guardar,
          aplicar también a:», «misma forma» / «otra forma: revisar», «Guardar y copiar (2)»; el editor de una copia
          la ve con sus avisos y dice «Lo de aquí se copió de… Al guardar, queda como suyo»; lector de pantalla: qué
          quiere decir cada modo, sin «punto» ni la medida dos veces; gris más oscuro en la pastilla marcada.
        - No arreglado (dicho): «estirar» decide arriba/abajo por pieza (el centro justo en medio va arriba): una pieza
          que cruza la mitad puede quedar lejos de la de al lado; va marcada «revisar» y la familia vertical alta es de
          B26. En la familia «igual» el acomodo no busca piezas encimadas: ahí lo que pide revisar es el aviso
          «copiada». Una copia reflejada de la misma forma (sólo pasa con medidas libres horizontales) no se marca
          «revisar». «Copiada de» no se actualiza si después se edita la de origen sin marcar la copia. Los avisos de
          Sonner salen sin `lang` en inglés (todos los de la página, no sólo éstos). «Deshacer la copia» vive 10 s.
- [x] B26. «Comportamiento» de la matriz en el acomodo AUTOMÁTICO (Pedro, 2026-10-21: "yes i do want the
      comportamiento thing"). Primero una comparación del acomodo de hoy contra cada fila (con s33), luego opciones a
      Pedro para las filas que no coincidan.
      **Decisiones de Pedro (2026-10-21), opción 2 ("yes with your recommendation"):**
      1. Legal: "you shouod be able to expand the legals like if they are normally 3 lines reduced to 2 lines or even
         one in the long banners" → el legal sigue lo más legible posible (como hoy) y, en anchas y banners, se puede
         volver a acomodar en menos renglones. Investigación aparte (agente), con opciones a Pedro.
      2. HERO en 768×1024 y altura extra en 720×1600: "middle point as long as it looks good" → a la mitad entre el
         acomodo de B13 (cada pieza en su lugar del fondo) y el de la tabla (bloque de arriba arriba, legal abajo, el
         HERO crece con la altura extra).
      3. 876×324: "whatever comes from the script takes precedence and if its different from the table have a warning
         saying that but leave it to the designer to choose" → se queda el orden del script, con un aviso.
      4. 320×50: "follow the table" → la mitad exacta de 640×100 (deja sin efecto «320×50 se queda igual» de B8).
      **Next Step:** hecho; falta que Pedro lo pruebe en la preview de `prisma` y elija cómo seguir con el legal (A/B/C).
      - [x] 1. 876×324 (familia ancha): aviso «la matriz pide texto · HERO · beneficios+CTA; este sigue el script»
            (no sale si la persona ya la editó).
      - [x] 2. Más alta que su maestro (familia «igual»: 768×1024, 720×1600; y las 9:16 cuando el PSD sólo trae 4:5):
            el acomodo de la tabla (arriba / HERO / abajo; el HERO toma la altura extra hasta ×1.5 y sin pasar de sus
            píxeles) mezclado a la mitad con el de hoy. El aviso de «forma» dice lo que se hizo.
      - [x] 3. Medidas que la matriz saca a escala de otra (320×50 ← 640×100; 720×1280 ← 1080×1920): si el maestro no
            tiene su forma, su acomodo es el de la base × el factor, y el legal crece si cabe sin tocar a nadie.
      - [x] 4. Pruebas · tsc · eslint · npm test · build · revisión · navegador y hojas de contacto con s33 y AP.
      **Review B26 (2026-10-21):**
        - Hecho: la tabla vive en `tabla-matriz.ts` (sin imports; la leen `acomodo.ts` y `matriz.ts`). 720×1280 y 320×50
          salen de su base × el factor cuando el maestro no tiene su forma (`aEscala`), con una nota gris. Más alta que
          su mesa (768×1024, 720×1600, 1080×1920 desde un 4:5): `acomodoAlto` (bloque de arriba arriba, legal abajo, el
          HERO crece con su pie fijo en su punto del fondo, hasta ×1.5 y sin pasar de ×1.25 sus píxeles), mezclado a la
          mitad con B13. 876×324: nota «distinto de la matriz… como el script del equipo» (se voltea con el lado del
          HERO; se va al editarla). Las notas (`esNota`) no cuentan en tarjeta, resumen ni editor.
        - Hojas de contacto antes/después (s33 y APGIANTCARDUGC 2, scratchpad b26/ y b26/despues/): HERO ×1.12 en AP
          720×1600, ×1.055 en AP 768×1024; tarjeta de s33 ×1.19 en 1080×1920, ×1.25 en 720×1600, ×1.09 en 768×1024.
          Las demás medidas, sin cambio. Repetido después de los últimos arreglos: las 12 medidas de los 2 PSD, iguales.
        - 320×50 = 640×100 × 0.5, como pidió Pedro: las letras quedan más chicas (s33: título 7.8 → 3.9 px, legal 5.9 →
          3.5 px; AP: título 5.1, subtítulo 5.0, legal 3.5). Dicho a Pedro una vez con la alternativa.
        - Navegador (localhost, sesión de Pedro, s33, 1440×900 y 1280×800): nota gris en 720×1600; 876×324 con su
          «Aviso común» y la nota; el resumen pasa de 7 a 6 «para revisar»; el editor de 320×50 abre; 0 errores en
          consola después de la marca. Pruebas: formatos 523/0, prisma 975/0, npm test y build verdes.
        - Arreglado de la revisión (5 pasadas + 2.ª vuelta de código): el HERO se salía 69 px de su punto (pie fijo);
          crecía poco (tope de píxeles 1.25); una búsqueda podía dar k negativo; posible recursión (`acomodarPropio`);
          la nota contaba como defecto en cada 876×324 (ahora nota, sólo en 876×324, con el lado correcto); zonas de los
          lados ignoradas; reparto del aire muerto; helpers duplicados; el legal podía crecer más alto que el área;
          editar sólo el orden borraba las notas; el texto decía que la matriz se aplicaba a cualquier medida más alta;
          una prueba negativa que nunca podía fallar (/más alta/ sin /i); el legal usa `mayor`; el grupo del HERO guarda
          el aire de abajo como el de arriba; sin nada arriba, el tope es el margen del maestro o la zona.
        - No arreglado (dicho): el legal en menos renglones espera la decisión de Pedro (A/B/C abajo). `capasDeMedida`
          en nítido no se protege de k ≤ 0 (de antes; hoy no se llega). `crecerPie` parte del tamaño ya puesto, así que
          con zona segura el legal puede salir algo más grande que antes (más legible: la regla del legal). Las dos
          copias de `entre` en las ediciones son de antes de B26. Los avisos de Sonner siguen sin `lang`.
      **Investigación del legal en menos renglones (2026-10-21, agente opus, sólo lectura; scripts en el scratchpad
      b26-legal/):** el legal es texto de caja (DiDiSans-Pro-Medium 16 px, 205 letras, 3 renglones) con saltos suaves del
      diseñador (U+0003, que `textoDe` vuelve "\n"), en su propia capa dentro de FOOTER junto a los iconos de las
      tiendas. Hoy los renglones se deciden una vez, a la escala del maestro (`maquetar`); ninguna medida re-acomoda.
      Ganancia estimada con las medidas de la tipografía real (sin dibujarla): 876×324 12.5 → 14.8 px (2 renglones),
      640×100 6.2 → 11.0 px (2, deja de marcarse), 320×50 3.1 → 5.5 px (sigue marcado); 1280×720 y 1200×627 ya están al
      tope. Un solo renglón nunca gana (~1,480 px de largo). Los iconos tienen que achicarse con el legal o no se gana
      nada. Sin la tipografía del cliente no se puede (queda como hoy y se dice). Opciones A (banners, M), B (todas las
      anchas + elegir renglones en el editor, L), C (sin tipografía, cortando los píxeles en palabras: adivina). Su
      recomendación: A.
      **Verificación:** 720×1600 (AP y s33): el bloque de arriba más cerca de arriba que hoy, el legal más abajo, el
      HERO más grande que hoy y sin encimarse; 768×1024: HERO ~×1.06; 876×324 con su aviso; 320×50 = 640×100 × 0.5
      (salvo el legal); las 6 que ya coincidían, sin cambio.
      **Comparación (2026-10-21, agente opus, sin cambios al repo; s33 y APGIANTCARDUGC 2, que sí trae 9:16 y 4:5
      visibles; scripts y 24 renders en el scratchpad de la sesión, b26/):**
      - Coinciden: 1080×1920 (AP; s33 no tiene 9:16 visible), 1200×1500, 1280×720, 1200×627, 600×500 (estructura),
        320×250.
      - 720×1280 «escala directa»: todo × 0.667 MENOS el legal (k 0.80 en AP, 0.83 en s33): lo agranda la «Regla del
        LEGAL» (más legible). Cambio chico: en la misma forma, no agrandarlo. Choca con esa regla de Pedro.
      - 768×1024 «hero gana presencia»: hoy todo a 0.64 sobre el fondo; el HERO no gana. Chico-mediano; choca con
        B13 ("they should look like the 1200x1500").
      - 720×1600 «expansión vertical»: hoy cada pieza en su lugar del fondo estirado: el bloque de arriba baja, 19 %
        vacío bajo el legal. Necesita una familia vertical nueva (el script del equipo tiene «tall»). Grande.
      - 876×324: hoy texto · beneficios · hero; la matriz pide copy · hero · beneficios+CTA. Chico; el orden de hoy
        viene del script del equipo (sin cita de Pedro).
      - 640×100: se arma solo desde el 4:5 (HERO de 6-9 % de ancho). La matriz pide diseñarlo primero: una mesa
        640×100 en el PSD ya se usaría como maestro para 640×100 y 320×50 (probado sintético).
      - 320×50 «escala directa 50 %» de 640×100: hoy sale del 4:5, no de 640×100. Mediano (derivar de otra medida
        de salida). Choca con «320×50 se queda igual» (B8) y con la regla del legal.
- [x] B27. El legal en menos renglones en las medidas anchas + elegir los renglones en el editor (Pedro, 2026-10-22:
      "Build option B: fewer legal lines on every wide size, plus a lines picker in the editor"; yo recomendé A, sólo
      banners: PEDRO_OVERRIDE en lessons.md). Sin migración (la elección va en la edición de cada medida, en el navegador).
      **Cómo (mi recomendación; alternativas en una línea abajo):** cada número de renglones es OTRA versión del pie
      (como hace `cambiarTextos` con un texto cambiado): el legal vuelto a escribir con los saltos del PSD juntos y la
      caja de párrafo al ancho mínimo que da N renglones (renglones parejos), los iconos de las tiendas a escala con el
      legal (la misma proporción de alto que en el PSD, del mismo lado y con el hueco a escala), el pie con su mismo
      centro y su mismo borde de abajo. Todo lo de después (acomodo, tarjeta, PNG, contraste, los dos PSD, ZIP) usa esa
      versión sin saber que cambió. En el PSD editable: el texto vivo con sus letras y su caja nuevas, y los iconos
      escalados como capas (no como imagen).
      Alternativas descartadas: (a) que el acomodo mueva las partes del pie sin otra versión del maestro (el texto nuevo
      igual hay que escribirlo, y lo de después tendría que saberlo en 6 lugares); (b) iconos al alto del legal (más
      grande el legal, pero cambia la proporción que eligió el diseñador).
      **Next Step:** hecho (commit en `prisma`, preview). Lo que sigue: que Pedro o el diseñador lo prueben con un PSD real
      y la tipografía del cliente; luego B4/B20.
      - [x] 1. `renglones.ts` (puro): qué legal se puede (pie con UN texto de caja, un estilo, que la página escribe, sin
            placa detrás, con lo demás del pie a un lado; si no, el porqué) y la versión del maestro con N renglones.
      - [x] 2. `revisarMedida`: en las anchas (más anchas que altas) prueba cada N y se queda con el legal más grande sin
            achicar lo demás (empate: los del PSD); la edición puede pedir N (`Edicion.renglones`). Devuelve el maestro
            usado y los renglones (PSD, automático, usados, opciones). Nota gris (no cuenta) cuando van menos que en el PSD.
      - [x] 3. La página: tarjeta, resumen, ZIP y PSD de cada medida con el maestro usado y su escritura; el PSD editable
            con los iconos escalados (`desde` de cada parte) y el texto con su caja nueva.
      - [x] 4. Editor: «Renglones del legal: Automático (N) · 1 · 2 · 3», en todas las medidas donde se puede; si no, el
            porqué. Guardar lo guarda; «Volver al automático» lo quita; B25 lo copia a las hermanas.
      - [x] 5. Pruebas · tsc · eslint · npm test · build · revisión · navegador con s33 (876×324, 640×100, 320×50,
            1280×720, y elegir a mano en 1080×1920) · PSD editable abierto con ag-psd.
      **Verificación:** con la tipografía, 640×100 de s33: legal en 2 renglones y ~11 px (hoy 6.2); 876×324: ~14-15 px;
      1280×720 y 1200×627 se quedan en 3 (ya al tope); las verticales, igual que hoy; elegir 1 o 2 en el editor cambia la
      tarjeta, se guarda, y «Volver al automático» regresa; sin la tipografía, todo igual que hoy y el editor dice por qué.
      **Review B27 (2026-10-22):**
      - Con la DiDi Sans (simulación en Node con la fuente real, s33): 876×324 va en 2 renglones (legal 12.5 → 14.8 px);
        640×100 en 2 (6.2 → 11.2 en la simulación; la página dice 9.8 px, abajo del mínimo de 10, así que su aviso
        sigue); 320×50 en 2 (3.5 → 5.6). 1280×720 y 1200×627 se quedan en 3 (ya al tope). Las altas, como el PSD. El AP
        da lo mismo. En la página: 3 notas grises, el resumen sigue en «6 para revisar», 0 errores en la consola.
      - Editor (navegador, s33): 640×100 ofrece «Automático (2)», «1», «3 · como el PSD» y dice la letra del legal
        (9.8 px; con 1 renglón baja a 6.5 px, porque el pie tiene que caber a lo ancho). 1080×1920 ofrece «Automático
        (3, como el PSD)», «1», «2» (16.0 px). Guardar, recargar y «Volver al automático»: probado antes de la ronda de
        arreglos de la revisión, no otra vez después.
      - Error que vi en el navegador después de la revisión: la tarjeta de una medida alta guardaba su resultado sin
        las opciones y el editor recibía sólo «3» («no se pueden cambiar»). Las opciones van ahora en la clave; prueba
        nueva con la tarjeta primero y el editor después (lessons.md).
      - Segunda pasada de revisión (re-verificación): confirmó los 5 arreglos y encontró 3 serios, arreglados:
        (1) el editor abría lo movido a mano del legal sobre otra forma cuando los renglones guardados no se podían usar
        (ahora lo suelta al abrir, como la tarjeta, y lo dice); (2) lo movido sobre el automático se guardaba sin
        renglones (ahora se guardan los de la forma con que se movió; sin renglones = la forma del PSD, que también
        cuida lo guardado antes de B27); (3) las opciones eran 1..6 y no las 6 de justo abajo del PSD (un legal de 8
        no ofrecía 7). También: la pieza del legal sin tipografías la dice la página (`legalDelPsd`), un PSD sin legal
        ya no dice «falta la tipografía», una versión que falla dos veces no se vuelve a pintar, y la nota sólo habla de
        lo movido si se movió. La copia a las hermanas (B25) usa la forma que usa la medida.
      - Navegador después de esos arreglos (s33, 640×100): mover el legal sobre el automático y guardar escribe
        `renglones: 2`; al volver a abrir, «Automático (2)» elegido y sin «Cambios sin guardar». Con lo guardado en 5
        renglones (no se ofrecen): la tarjeta dice «no se pueden usar ahora: va en 2, y lo movido… se deja de lado» y
        el editor abre con el legal en su lugar automático y la frase nueva. Sin renglones y con el legal movido: la
        tarjeta y el editor usan los 3 del PSD. 0 errores en la consola. Mis entradas de prueba se borraron.
      - PSD editable: el texto vivo con su caja nueva y los iconos escalados por partes, probado en Node con ag-psd
        (planDeMedida, boxBounds); la descarga en el navegador no la hice (descargar pide permiso).
      - Pruebas (después de todos los arreglos): formatos 552/0, prisma 975/0, npm test exit 0, build exit 0, tsc
        limpio, eslint sólo las 2 advertencias viejas de scripts/test-formatos.mjs.
      - Sin arreglar (anotado): cada versión se pinta dos veces (para la tinta del PSD editable y para la vista); cada
        versión ocupa ~7 MB de memoria; el párrafo del «por qué no» cambia de alto al escribir; no hay tamaño mínimo
        de los iconos de las tiendas al elegir a mano (el automático quita como mucho la mitad de los renglones);
        algunos ayudantes repetidos entre renglones.ts y cambios-texto.ts.
      - Necesita la tipografía del cliente cargada en «Texto nítido»; sin ella todo sale como antes y el editor dice
        por qué. El build de Vercel del preview: no revisado.
- [~] B28. Imagen plana → piezas movibles y textos editables con la tipografía del cliente (Pedro, 2026-10-27: "is
      there a way we can trace the elements and separate them so we are able to move them delete if needed or using
      didi fonts change texts"; eligió la opción 1: "Go with option 1. Run the Gemini reading test on the DiDi Card
      image first."). Plan: la IA LEE (caja, rol y letras de cada elemento) y NUESTRO código corta, rellena el hueco y
      reescribe el texto con la tipografía del cliente → el mismo `MaestroPsd` (fondo limpio + piezas) que da la puerta
      PSD, así editor, cambios de texto, medidas y PSD funcionan sin cambios. Pantalla de revisión para corregir cajas
      (= trazar a mano, la opción 3, como respaldo). Descartada la opción 2 (la IA de imagen redibuja con
      instrucciones): no usa la tipografía y puede errar números. Lo que no se pueda reescribir igual (degradado,
      contorno, texto sobre foto) queda como imagen movible, con aviso.
      · Prueba de lectura (scratchpad `plano-prueba/leer-plano.mjs` + `medir-plano.mjs`; anuncio DiDi Card × iPhone 18,
        1200×1500, fondo casi liso): gemini-3.8-flash, 2 corridas, 8 s y 18 s, < 1 ¢ cada una (tokens 1523/936 y
        1535/1135 + 1330 pensando; el precio exacto de 3.8 Flash no se revisó). La llave la pegó Pedro en la terminal
        (`read -s`); no está en la shell de Claude y `.env.local` está bloqueado.
        - Encontró los 14-15 elementos (la 2.ª separó el ícono de DiDi Finanzas de las tiendas). Cajas a 0-4 px de la
          tinta real; entre corridas se mueven ≤ 4 px (el teléfono 17 px: con o sin reflejo).
        - Letras: la 1.ª no las mandó (campo opcional); con `responseSchema` que las exige, las 7 exactas, legal
          incluido (2 renglones, acentos, %, comas).
        - No sirve para el peso (la 2.ª dijo "bold" a todo) ni para el color (#f04e17 vs #fc4c02 real; #2c0902 vs
          #38161d) → salen de los píxeles. La sombra suave de la tarjeta (≈25 px abajo) quedó FUERA de la caja en las 2
          → crecer cada caja desde los píxeles.
      · Tipografía para el laboratorio: `~/Desktop/formatos-prueba/DiDi Sans Pro/DiDiSansVariableVF/DiDiSansVariableVF.ttf`.
      · Laboratorio (Pedro, 2026-10-27: "Yes, build the lab test of the three edits on the DiDi Card ad."): corre en el
        navegador (el mismo canvas que la app; en el repo no hay librería de tipografías para Node), servidor local
        127.0.0.1:4787. Copia durable: `~/Desktop/formatos-prueba/b28-imagen-plana/` (lab/, resultados/, scripts de
        lectura). Sin IA: todo local.
        - Texto: alfa por "desmezcla" (color de la tinta sobre el fondo, y 0 si el color no está en esa recta) → orilla
          al 50 % → tamaño por el alto, espaciado por el ancho, lugar con ±0.5 px. El PESO se elige por la tinta (grosor),
          no por el IoU. Resultado: renglones oscuros = DiDi Sans Pro Medium, naranjas y precio = Bold, pagos y legal =
          Regular. IoU (lo sólido que coincide): 3 MSI 0.88 · DiDi Card 0.78 · precio 0.74 · Tu nuevo 0.74 · con tus
          cupones 0.70 · pagos 0.64 · legal 0.27-0.33. Helvetica como control: más baja en todos los grandes (0.31-0.74)
          → la letra del anuncio sí es DiDi Sans. La diferencia ×4 sólo marca las orillas de las letras.
        - Fondo: plano inclinado ajustado al anillo LIMPIO (16 px alrededor) + el grano del anillo; se borra la tinta
          + 10 px (las letras traen un halo suave), sin meterse en otro elemento que se queda. Brillo medio del hueco
          253.8 vs 254.0 del fondo de al lado: no se ve; con contraste ×10 se nota un rectángulo un poco más granoso.
        - Las 3 ediciones salen limpias (a-ediciones.png) y una versión con el bloque que queda centrado en el hueco,
          moviendo "Tu nuevo…" con SUS píxeles 69 px (b-ediciones-movido.png).
        - Límites vistos: (1) texto sobre una forma con sombreado (precio sobre la pastilla): el relleno plano deja un
          rectángulo tenue y tocó la orilla de abajo de la pastilla → rellenar sólo dentro de lo sólido de la forma, o
          redibujar la forma; (2) el legal (letra de ~9 px) no se puede confirmar con IoU (Helvetica sacó 0.35-0.42);
          (3) la alineación (centrada / izquierda) la puse a mano: la app la tiene que deducir o preguntar; (4) fondo de
          FOTO no probado (éste es liso) → ahí va la IA (~US$0.04); (5) sombras de objetos (la tarjeta) sin tocar: en el
          lab sólo se movió texto.
      **Pedro (2026-10-27): "Option 1: build B28 in the app, plain backgrounds first."** Plan de construcción:
      Diseño (mapa de la puerta PSD hecho por un agente, 2026-10-27): una imagen plana sale como el MISMO maestro que un
      PSD: UNA pieza por rol (el acomodo busca la pieza por rol, `acomodo.ts:581`, como las 7 carpetas de la guía), cada
      elemento leído es una PARTE de su pieza (`PartePsd`, igual que las subcarpetas), y un texto sobre una forma
      ("sobre") va en la parte de la forma. Cada texto es un `TextoPieza` con un `TextoCapa` de UN tramo (fuente
      PostScript de la biblioteca del cliente, tamaño, track, color, alineación, transform) y su tinta original
      (`caja` + `alfa`); `base` = la pieza sin sus letras. Así la "prueba contra Photoshop" de la página (`probar` →
      `compararAlfa`, escritura.ts) decide sola qué texto se puede reescribir: lo que no pase va como imagen, con su
      motivo. Nada de lo de después cambia; el PSD por medida cae al de capas planas (no hay original).
      - [x] 1. Lectura en el servidor: `POST /api/prisma/formatos/leer` (mismo gate, freno 20/10 min, PRISMA_FORMATOS_IA)
            → `lector()` en proveedor.ts (gemini-3.8-flash con `responseSchema`; precio de listas de terceros) →
            `limpiarLectura` (plano.ts: cajas a px, roles y tipos conocidos, letras limpias, «sobre» por id). Pruebas.
      - [x] 2. Píxeles (puro, plano.ts): ajustar cada caja a su tinta (+ sombra suave), color de fondo y de tinta,
            alfa de los textos por desmezcla y de imágenes/formas por diferencia con el fondo, fondo limpio (plano
            inclinado + grano, tinta + 10 px sin pisar a los vecinos), "fondo no liso" → aviso y parar (foto = después),
            piezas por rol con sus partes, `base` sin letras. Pruebas con imágenes sintéticas.
      - [x] 3. Texto contra la biblioteca (página, canvas): con `maquetar` + el medidor de la página, buscar fuente del
            cliente (peso por la tinta), tamaño (alto al 50 %), track (ancho) y lugar; arma el `TextoCapa`. La prueba de
            la página decide. Alineación: centrada si su centro cae a ≤ 2 % del centro de la mesa o de lo que tiene
            debajo; si no, izquierda. Pruebas con un medidor falso.
      - [x] 4. Página: la puerta PSD acepta PNG/JPG/WebP; reduce a 1600 px, lee, pantalla de revisión (cajas sobre la
            imagen, lista con rol, tipo y letras editables, quitar un elemento), y sigue al flujo de siempre. Nombre sin
            extensión; aviso propio en el PSD por medida.
            · Probado en localhost (2026-10-27) con la lectura guardada de Gemini en lugar de la ruta (en este navegador
              no hay sesión: la ruta da 401 «Inicia sesión», y la pantalla lo dice bien). Revisión: 15 elementos, 7
              textos; DiDi Sans en 6 (3 MSI Bold 12 % · DiDi Card Bold 26 % · Tu nuevo Medium 25 % · cupones Medium 37 %
              · precio Bold 31 % · pagos Regular 55 %), el legal de ~9 px como imagen (96 %). Continuar → 12 medidas.
              Editor 1080×1920: «12 MSI», quitar las dos líneas de cupones, «12 pagos de $3,999» → se ven en DiDi Sans;
              al guardar, «Texto cambiado en las 12 medidas» y la tarjeta «Editada a mano · Listo».
            · Arreglos de esta prueba: (a) la prueba sólo corría el texto a píxeles enteros; ahora las 3 tipografías
              que mejor empatan se prueban corridas a cuartos de píxel (como el laboratorio): el precio pasó de Medium
              a Bold (31 %). (b) `TEXTO_DIF_MAX_PLANO` 0.55 → 0.65: «3 pagos de…» con su DiDi Sans daba 0.551 y lado a
              lado se ve igual (la letra original es más gruesa y borrosa); el legal queda en 0.96. (c) Sin cliente, la
              revisión decía «todos van como imagen» aunque las tipografías que recuerda el navegador sí se prueban.
            · Pendiente fuera de B28: «Quitar» un texto es por medida (como en un PSD); para quitarlo en todas hay que
              repetirlo o usar «aplicar también a». (Arreglado en el reap: los textos del editor que decían «del PSD»
              ahora dicen «original», que sirve para las dos entradas.)
      - [x] 4b. PSD por medida de una imagen plana: hoy cae al de capas planas (texto como imagen). Por la regla de Pedro
            del 2026-10-19 (lo editable sigue editable en el PSD que se baja), los textos reescritos van como capas de
            texto vivo con su tipografía; lo demás, una capa por parte.
            · Hecho (2026-10-27): `textosVivos` (escritura.ts, comparte `listosDelDibujo` con `textoEscrito`) da cada
              texto con su tinta y su `TextoCapa` en px de la medida; `capasDeMedida` (nitido.ts) con `vivos` pone la
              base sin letras y los textos aparte (los quitados en esta medida, apagados, como el PSD editable);
              `psdDeMedida` los escribe como capas de texto (`textoDePsd`: tipografía, tamaño, color, track,
              interlineado, mayúsculas, alineación, caja) y no escribe la base vacía de un texto suelto. La página abre
              cada pieza en sus partes (una capa por elemento) y escribe con `invalidateTextLayers`.
            · Probado: el PSD de 1080×1920 del anuncio editado (capturado en la página, sin bajarlo) trae BACKGROUND +
              5 carpetas, cada elemento en su capa, «12 MSI» Bold, «12 pagos de $3,999» Regular, el precio Bold y
              «Tu nuevo…» Medium como texto vivo, y las dos líneas quitadas como texto apagado; sus capas visibles
              sobre blanco = la tarjeta. Aviso: «PSD de 1080×1920 listo… elige «Actualizar»». Sin probar: abrirlo en
              Photoshop (no hay Photoshop aquí).
      - [~] 5. Revisión (reap) + navegador en la preview con el anuncio DiDi Card: las 3 ediciones de Pedro hechas con
            el editor de siempre.
            · Reap 2026-10-27 (3 revisores en paralelo: salud y rendimiento, seguridad, accesibilidad y UI). Arreglado:
              seguridad (la ruta decodifica ≤ 2048 px por lado y revisa el peso del archivo; la llamada a Gemini con
              `maxOutputTokens` 12k, `maxItems` 60, corte si llega al tope, y se cancela si la persona cancela; sin
              `modelo` en la respuesta; letras sin caracteres invisibles ni de dirección; freno a
              `tipografiasDelCliente`); datos (un elemento sobre otro que va sobre otro ya no se pierde, los círculos
              de «sobre» se rompen; la prueba de tipografías y la nueva medida no dejan la pantalla colgada si fallan;
              tope de 16 MP y el de 600 MB del maestro); pantalla (un solo selector de cliente; «Continuar» justo
              después de corregir letras espera y sigue solo; foco al título al aparecer y a la fila siguiente al
              quitar, con aviso hablado; cada fila con su número para lector de pantalla; colores de rol a 4.5:1;
              avisos de la medida con números de la lista; costo como estimado; imagen con alto tope; la frase de
              arriba ya no dice «no se sube a ningún lado» para una imagen plana); textos del editor dicen «original».
              Prueba fina de tipografía: 8 corrimientos, no 24 (mismos resultados; la revisión 1.4 s, antes 1.8 s).
            · Sin arreglar (anotado): medir y probar siguen en el hilo de la página (un worker sería lo siguiente si
              una imagen grande se traba); la imagen se decodifica antes de revisar su tamaño (sólo afecta la pestaña
              de quien la sube); sin botón de «agregar tipografías» en la revisión (soltar archivos sí funciona); sin
              tope diario en la base para la IA (el PENDIENTE de la ruta, antes de producción); tope 0.65 deja pasar
              una tipografía parecida pero no la misma (la revisión enseña el %).
            · Preguntas para Pedro: ¿las tipografías «exclusivas» de un cliente son un límite de licencia (hoy
              cualquier rol de Prisma las baja de cualquier cliente activo, igual que con un PSD)? ¿La llave de Gemini
              está en un proyecto de Google con facturación (en la gratuita Google puede usar las imágenes)?
            · Sin probar: la ruta de lectura de verdad (en este navegador no hay sesión) y abrir el PSD en Photoshop.
      · Hecho 1-3 (2026-10-27, sin commit): `leer/route.ts` + `lector()` + `limpiarLectura`; `medirPlano` (figura = lo
        que el fondo no alcanza dentro de su caja + lo fuerte pegado; sombra = lo que oscurece, del elemento más
        cercano; fondo = plano + grano por hueco conectado; "no liso" si el anillo se aleja > 6 niveles) y
        `maestroDePlano` (una pieza por rol, partes, la pastilla sin letras como base); `capaDeTexto` +
        `alineacionDe` (puro) y `ajustarTextosPlano` en escritura.ts (prueba cada tipografía con la MISMA comparación
        que un PSD: `compararCon` + `pasa`); acción `tipografiasDelCliente` (todas las del cliente elegido).
        Con el anuncio DiDi Card en Node: medir 336 ms, maestro 85 ms, 5 piezas (HERO 2 partes, BRAND 3, TITULO 4,
        CTA 2, FOOTER 3), 26 MB; fondo + piezas en su lugar vs el original: 0.32 niveles de diferencia media, 0.9 % de
        píxeles > 12 (orillas de letras). Queda en el fondo un reflejo muy tenue bajo los teléfonos (más de 60 px).
      · Tope de la prueba para textos de imagen plana: con el de un PSD (0.30) sólo pasaban "3 MSI" y "DiDi Card".
        Medido con la cuenta de la app (laboratorio, 2026-10-27), mejor DiDi Sans vs mejor Helvetica: 3 MSI 0.13/0.36 ·
        DiDi Card 0.25/0.32 · Tu nuevo 0.29/0.42 · precio 0.30/0.81 · con tus cupones 0.38/0.47 · pagos 0.50/0.61 ·
        legal 0.92-1.07/0.83-0.93. → `TEXTO_DIF_MAX_PLANO` = 0.55 en su `TextoPieza.difMax` (la prueba de la página lo
        usa); el legal de ~9 px va como imagen. Sin probar en la app: su cuenta usa corrimientos enteros (el
        laboratorio, de 0.25 px), así que puede salir un poco más alto.
      **Verificación:** test-formatos verde con las pruebas nuevas · tsc y eslint limpios · build · en la preview: subir
      didi-card.webp → 15 elementos en la revisión → tarjetas por medida → en el editor "3 MSI" → "12 MSI" y "12 pagos de
      $3,999", quitar "con tus cupones de DiDi Card" → PNG. Sin migración ni deploy a producción.
      **Next Step:** commit af54d72 en `prisma`, push hecho 2026-10-27 (Pedro: "commit B28 to the prisma branch").
      PRISMA_FORMATOS_IA y GEMINI_API_KEY existen en Vercel Preview (prisma) (`vercel env ls`, sólo nombres). Falta:
      Pedro entra a la preview con su sesión y sube didi-card.webp de verdad. 1er intento: 502, Gemini rechazó
      `maxItems` del esquema (400 invalid argument); quitado (el tope lo pone limpiarLectura) y vuelto a subir.
      PREVIEW PROBADA 2026-10-27 (090bf78, sesión de Pedro, didi-card.webp real):
      - Lectura real: 200, 15 elementos, 7 textos, ≈ US$0.0111; letras exactas (las mismas del laboratorio).
      - Revisión: 6 textos con tipografía DiDi, legal como imagen (89 %). La biblioteca de la preview trae 12 DiDi
        con DiDiSansVariable: 3 de 7 eligieron la variable (precio Variable-Medium 30 % contra Pro-Bold 31 % en
        localhost). Comparado a 2.6×: el precio se ve igual al original.
      - Editor 1080×1920: «12 MSI», quitados «con tus cupones de» y «DiDi Card», «12 pagos de $3,999»; guardado,
        «Texto cambiado en las 12 medidas».
      - PSD 1080×1920 (5.5 MB, leído en la página): BACKGROUND + 5 carpetas, capa por elemento, textos vivos con
        las ediciones y DiDi Sans; los 2 quitados como capas de texto ocultas.
      HALLAZGOS (sin arreglar): (a) la pastilla del precio queda a 2 px del borde derecho en 1080×1920 y a 1 px en
      720×1280 (57 px en el original; su capa sale 3 px del lienzo); (b) bajo la caja de subida sigue el enlace
      «¿Sólo tienes una imagen plana? Usa Formatos con imagen plana» a la página vieja; (c) si la lectura falla, el
      mensaje sale dos veces; (d) la variable en el PSD pide que diseño tenga DiDi Sans Variable instalada.
      NO PROBADO: abrir el PSD en Photoshop.
      ARREGLADOS (Pedro: "fix the price pill edge, the old flat-image link and the double error message"):
      (a) acomodo.ts: en la familia «igual» el HERO crece dentro de un margen por lado (el menor entre el del
      diseñador × k y el de siempre) y `alAire` corre a lo ancho lo que quedó en el borde. Localhost con la
      lectura guardada: pastilla a 51 px del borde en 1080×1920 (antes 2), 34 en 720×1280 (antes 1), 33 en
      720×1600, 36 en 768×1024, 57 en 1200×1500 (igual); teléfonos a 54/36/35/61 px. (b) el enlace ahora dice
      «¿Tu imagen tiene fondo de foto o textura? Usa Formatos con imagen plana, que rellena el fondo con IA».
      (c) plano-lector quita la frase repetida: «La IA no pudo leer la imagen.» + «Reintenta.».
      Commit 2a7758e. PREVIEW 2026-10-27 (2a idea de Pedro, 2a lectura real, US$0.006): margen medido en la preview:
      precio 51/34/33/36 px (1080×1920, 720×1280, 720×1600, 768×1024), teléfonos 51/34/34/61, 1200×1500 igual.
      HALLAZGOS NUEVOS (sin arreglar): (d) la lectura cambia de una corrida a otra (temperature 0): esta vez 12
      elementos (los 3 logos en uno, el ícono y las tiendas en uno) y «con tus cupones de» como SUBTITULO; su caja
      queda DENTRO de la del TITULO y en 1080×1920 el acomodo alto la sube 15 px sobre su hueco: se encima a «3 MSI».
      No lo causó 2a7758e (el acomodo viejo da lo mismo, probado con 090bf78). (e) sale «2 textos cambiados en
      todas las medidas» (ediciones guardadas de la lectura anterior, mismo archivo) pero el lienzo muestra los
      textos originales: el aviso cuenta ediciones que ya no aplican (no revisado a fondo).
      (d) ARREGLADO (Pedro: "Go with 1 ... treat it as part of the headline (flat images only)"): limpiarLectura
      pasa al TITULO un SUBTITULO con un renglón del TITULO arriba y otro abajo (que lo cruzan a lo ancho); en la
      revisión se puede regresar. Localhost con la lectura guardada marcada así: la fila sale TITULO, «5 piezas», y
      en 1080×1920 «3 MSI» termina en 537 y «con tus cupones de» empieza en 548 (10 px, como el original).
      (e) causa vista: los textos guardados van por «id de la lectura + letras»; otra lectura del mismo archivo trae
      otros ids, así que no aplican pero el aviso los cuenta. ARREGLADO (Pedro: "fix the banner so it only counts
      saved edits that match a text in this reading"): `cambiosQueAplican` (cambios-texto.ts, la misma prueba que
      `conCambio`) cuenta el aviso y el toast del editor. Localhost: 1 que aplica + 2 de otra lectura → «1 texto
      cambiado»; sólo de otra lectura → sin aviso (antes «2»). Lo guardado no se borra.
      **Next Step:** commit + push a `prisma`.
- B17 (colchón): ESTACIONADO por Pedro (2026-10-19, "ignore the matress for now").
- iPad: sin más trabajo (Pedro, 2026-10-19: "it will very rarely be used on anything other than desktop"). Los
  pendientes de iPad de B19 (caché de 4 fondos, táctil real, zoom de Safari) quedan fuera.
- 3d (visión con Gemini) baja de prioridad: sólo sirve a la vía plana.
**Verificación:** `npm test` verde · fidelidad medida en los PSD reales · página A vs B revisada por Pedro · tsc,
eslint y build limpios. Sin migración nueva ni deploy.

**Plan (en orden):**
- [x] 1. Nano Banana 2.1 (`gemini-nano-banana-2.1`, salió 2026-10-06): la `gemini-3.1-flash-image` se apaga el
      **2026-10-29**. Imagen de salida a la mitad (US$30/M tokens: ~$0.034 1K · ~$0.050 2K), entrada ×3 (US$1.50/M,
      irrelevante: 1 imagen). Precios de fuentes secundarias (ai.google.dev bloqueado desde la sesión): la 1ª llamada
      real los confirma con usageMetadata. Sigue sin máscara → el pegado duro se queda. `generateContent` sigue (Google
      ya lo llama "legacy"; la doc nueva es la Interactions API) → confirmar en la prueba real.
- [ ] 2. Prueba con anuncios REALES (2-3 PSD + 2-3 planos de IA) con esa lista de medidas. Necesita de Pedro: los
      archivos + `GEMINI_API_KEY` con saldo como secreto del entorno de la sesión (no pegarla en el chat).
- [~] 3. Métodos gratis + pegar la lista.
  - [x] 3a. Pegar la lista del cliente (`leerMedidas`: "9:16 (1080*1920) 320*250 …" → elige EXACTAMENTE esas; reusa
        presets, el resto medida libre; rediseño queda apagado; fuera de límites se avisa).
  - [x] 3b. Recorte de fondo LISO (`bordesDe` sobre copia de 256 px → `recortable` por lado, 70 % de la franja,
        conservador; `encajar(..., recortable)` crece hasta que el contenido quepa, sin pasar de cover ni de 1×).
  - [x] 3c. Modo "extender" (gratis): cada lado repite su última línea + desenfoque suave; se sugiere cuando todos los
        lados a rellenar son lisos. Sin nada que rellenar → no se rellena ni se llama a la IA. 0078 (sin aplicar)
        acepta 'extender'. Prueba visual con anuncio sintético de degradado: 10/12 medidas de la lista limpias y
        gratis (320×50 y 640×100 siguen "rediseño" → paso 4).
  - [ ] 3d. Análisis del anuncio UNA vez (Gemini visión → cajas de titular/logo/CTA/producto/caras) para recortar
        también fondo de FOTO sin tocar el contenido. Necesita la llave + anuncios reales (paso 2).
  - [ ] 3e. Juegos de medidas guardados por cliente (necesita tabla/columna → va en una migración NUEVA: la 0078 ya
        está aplicada desde 2026-10-21 y no se puede editar).
- [ ] 4. Motor de acomodo (banner / vertical / cuadrado) con las piezas del anuncio sin redibujar — lo usan las 2 puertas.
- [ ] 5. Puerta PSD: leer capas en el NAVEGADOR (ag-psd) y subir sólo las capas necesarias; efectos que no se puedan
      dibujar → caer a la puerta de imagen plana con aviso.
- [ ] 6. IA UNA vez por anuncio (1-2 lienzos grandes, todos los tamaños se recortan de ahí) en vez de 1 por tamaño, con
      ajuste de color de la unión SÓLO del lado del relleno. Meta: ~$0.05-0.10 por anuncio con fondo de foto, $0 con liso.
- [ ] 7. (Último recurso) rediseño con IA marcado "borrador, revisar".
- Aparte: `src/lib/prisma/catalogo.ts` (lo que Prisma recomienda en Higgsfield) sigue con Nano Banana 2 → que lo
  proponga el Vigía o agregarlo cuando Higgsfield tenga la 2.1.

## 🔨 2026-10-02 — Prisma › Formatos (un anuncio terminado → N tamaños, original intocable) · rama `prisma`
Pedro: subo UN anuncio plano, marco 10-15 tamaños por plataforma, recibo cuadrícula + ZIP. El original sólo se escala
parejo (sin recorte, estirado ni redibujo); lo nuevo alrededor = IA, desenfoque o color.

**Decisiones de Pedro (2026-10-02):** una RUTA por tamaño (`POST /api/prisma/formatos/tamano`, 4 a la vez; las Server
Actions van de una en una por cliente, docs de Next 16 `server-actions.md`) · DOS tablas · PNG maestro + JPG q90 en el
ZIP · el botón nuevo se llama "Adaptar formatos" y la sección vieja pasa a "Adaptar el prompt a otro formato" · IA =
Gemini Nano Banana 2 (`gemini-3.1-flash-image`, llave que ya existe) CABLEADA PERO APAGADA hasta probarla.
**Proveedor:** Higgsfield NO tiene outpaint en su API (openapi de docs.higgsfield.ai: 8 rutas, ninguna) · fal descartado
(Pedro no quiere otro gasto) · prueba de Gemini 2026-10-02 → 402 "prepayment credits are depleted" (la llave sirve, la
cuenta prepago está en $0). Desenfoque probado: pixel-lock OK en 4 tamaños (script en el scratchpad de la sesión).
**Bug cazado en la prueba:** `composite({ blend: "source" })` de sharp vacía TODO lo que queda fuera del pegado → el
pegado duro es una copia de bytes sobre el RGBA crudo, no un modo de mezcla.

- [x] 0. Dependencias: `sharp` directo (ya venía con next) + `fflate` (ZIP en el navegador).
- [x] 1. `src/lib/prisma/formatos/geometria.ts` (puro): presets por plataforma, contain-fit, offset centrado, expansión
      por lado, cobertura → modo por omisión (≥50 % ia · 30-50 % blur · <30 % "Requiere rediseño", apagado), aviso si
      el original se agranda, lienzo de Gemini (proporción más cercana + tamaño 0.5K/1K/2K) y costo estimado.
- [x] 2. `src/lib/prisma/formatos/componer.ts` (server, sharp): escalar → relleno (ia | blur | color) → pegado DURO al
      final (copia de bytes) → verificación sobre el PNG releído → `pixel_lock_ok` + deriva de la IA. PNG + JPG q90.
- [x] 3. `src/lib/prisma/formatos/proveedor.ts`: interfaz + Gemini (REST generateContent, como looks-thumbs). Apagado
      con `PRISMA_FORMATOS_IA` ≠ "gemini".
- [x] 4. Migración **0078** (0076 = roles-diseno, 0077 = cambios-cliente en main): `prisma_formatos_lotes` + `prisma_formatos_salidas`, RLS master-only
      + grant service_role (patrón 0063/0070). `database.types.ts`. PGlite.
- [x] 5. Bucket privado `greenlight-formatos` en `setup-storage.mjs`.
- [x] 6. Servidor: `formatos-actions.ts` (crear lote → URL firmada de SUBIDA; confirmar; lote desde un resultado) +
      `POST /api/prisma/formatos/tamano`. Mismo gate/puedeTocar/saturado/fallo; Origin revisado en la ruta.
- [x] 7. UI `/prisma/formatos` + puerta en el estudio + botón "Adaptar formatos" en "¿Cómo salió?". Copy en español.
- [x] 8. Flag `NEXT_PUBLIC_PRISMA_FORMATOS_ENABLED` (encendido en dev).
- [x] 9. Tests: `scripts/test-formatos.mjs` (geometría de todos los presets + pixel-lock con proveedor de basura) en `npm test`.
- [x] 10. Reap → arreglos → `?demo=formatos` local.
- [ ] 11. Preview: push. Prueba real necesita "ship it" (0078 + bucket en el proyecto compartido), `GEMINI_API_KEY` +
      flag + `PRISMA_FORMATOS_IA=gemini` en Vercel › Preview, y saldo en la cuenta de Gemini.

**Verificación:** `npm test` verde · check:actions · lint · tsc · build · PGlite 0078 · local `?demo=formatos`.

### Review (2026-10-02)
- **Hecho y probado local:** `npm test` → aislamiento 74 migraciones OK · 26 "use server" OK · lib 481/0 · prisma 975/0
  · formatos 43/0 · db 543/0 · import 81/0 · sync 44/0. tsc y eslint limpios. `npm run build` exit 0, sin warnings.
  `?demo=formatos` revisado a 1440/1024/375: sin scroll horizontal, error de medida con role="alert".
- **Reap, dos rondas** (5 pases en paralelo + re-revisión de seguridad y de pantalla). Lo serio que se arregló:
  doble cobro por reclamo reiniciado (ahora UPDATE condicional en la base, no leer-y-escribir) · la ruta procesa la
  fila RECLAMADA (no la leída antes) · costo de la IA que se perdía si algo fallaba después, o si Gemini no devolvía
  imagen · memoria (la fuente se guarda codificada) · GIF sin tope de píxeles · lote duplicado desde un resultado
  (índice único parcial + 23505) · borrar el anuncio por un error de red · tarjetas que se quedaban "Armando…" para
  siempre (sondeo cada 5 s + "procesando" muerto a los 4 min se muestra como error) · resumen falso al fallar
  prepararSalidas · tope de 20 tamaños saltable · salir de la página sin aviso · enlaces vencidos (se refirman solos).
- **NO probado todavía (necesita "ship it" + Pedro):** la prueba real en la preview (anuncio real → 15 tamaños → ZIP →
  pixel-lock en cada tarjeta IA → costo en la tabla). La calidad de Gemini: **no checada** (402, cuenta en $0).

### Diferido (no bloquea la preview)
- [ ] Tope de gasto DIARIO de IA por persona y global, en la BASE (hoy el freno vive en memoria por instancia). ANTES de
      poner `PRISMA_FORMATOS_IA=gemini` en producción.
- [ ] Limpieza: lotes que se quedan en 'subiendo' y archivos huérfanos del bucket (cron).
- [ ] Un PNG con transparencia conserva sus huecos en v1 (el pixel-lock lo exige); opción futura: aplanar sobre el relleno.
- [ ] ZIP en streaming (hoy todo en memoria; ~20 tamaños × 2 archivos aguanta) y miniaturas WebP chicas en la cuadrícula.
- [ ] Revisar (sólo lectura) que ninguna policy de `storage.objects` del proyecto compartido exponga `greenlight-formatos`.
- [~] Avisos previos de npm audit: next 16.3.2 (crítico, ARREGLADO en main) y nodemailer (alto) — tarea aparte ya sugerida.
      · 2026-10-20 (Pedro: "do the fix"): next 16.3.8 listo en `chore/next-security-patch` (08fa0da, UN commit sobre
        main f78f651: next + eslint-config-next 16.3.2 → 16.3.8 y el lock). Probado en esa carpeta: npm test todo en 0
        fallas, build con "Next.js 16.3.8" exit 0, `npm audit` ya no marca next.
      · SHIPPEADO 2026-10-20 (Pedro: "ship it: push the Next.js 16.3.8 fix to main"): main f78f651 → 08fa0da (avance
        directo). Vercel: "Deployment has completed" (estado de GitHub del commit, success); runna-greenlight.vercel.app
        responde 200 (/login). Sin probar que ese dominio sirva ya este build (la herramienta de Vercel pide sesión). `prisma` sigue en 16.3.2 (su preview también); siguen marcados nodemailer (alto),
        sharp (alto), source-map-js (alto) y sprintf-js (moderado).

### Para la prueba real — necesita "ship it" de Pedro (en este orden)
1. [x] HECHO 2026-10-21 (Pedro: "Ship it: apply migration 0078 to the shared database and create the
   greenlight-formatos bucket, then check that an upload works"): `node scripts/migrate.mjs --only 20261005120002
   --project-ref ybbrpqzbedaxsmotgtkh` exit 0 (sin claims tomados ni pendientes). Antes: revisión de seguridad (Opus),
   nada bloqueaba; 0 políticas en storage.objects (revisado ese día). Verificado en la base: las 2 tablas (13 y 19
   columnas), RLS encendido, una política master-only cada una, permisos sólo para service_role (nada para anon ni
   authenticated), fila 20261005120002 en `produccion._migrations`.
2. [x] HECHO 2026-10-21: `node scripts/setup-storage.mjs --only greenlight-formatos` exit 0; en la base: privado,
   25000000, png/jpeg/webp. Prueba con sesión de Pedro en localhost: subir «prueba-claude.jpg» (480×358) llegó a la
   lista de tamaños en ~4 s (lote «listo», archivo en el bucket); 1 tamaño gratis (Meta 1080×1080, desenfoque) listo
   en ~5 s: «Original sin cambios», pixel_lock_ok true, US$0, PNG y JPG en el bucket, la imagen carga 1080×1080 por
   URL firmada. Quedan en la base esos datos de prueba (1 lote, 1 salida, 3 archivos), visibles sólo para master.
3. Pedro en Vercel › Preview: `NEXT_PUBLIC_PRISMA_FORMATOS_ENABLED=true` (requiere redeploy). Para IA además:
   `PRISMA_FORMATOS_IA=gemini` + `GEMINI_API_KEY`, y saldo en la cuenta de Gemini.
4. Prueba: anuncio real → 15 tamaños → ZIP → pixel-lock en cada tarjeta → `costo_real_usd` en la tabla.

## ✅ 2026-09-21 (2) — Login de CLIENTES con contraseña + Google + blindaje — SHIPPEADO (main f929fc3 → 24ece16, commit f6d99a4, sin migración)
Pedro: "wouldn't it be easier for the client to add a password on their sign up… after approved" + "use google or normal email password, have both options" + "make sure there's no workaround or URL that can bypass or lock them out".
- [x] /portal/login: **Google** + **correo y contraseña** (la contraseña la valida el NAVEGADOR con Supabase → límite
      por IP del cliente, no la IP compartida de Vercel) → `destinoTrasEntrar` decide: cliente aprobado → su portal;
      pendiente / revocado / equipo / sin acceso → cierra esa sesión y explica.
- [x] "Solicita acceso": nombre, correo, marca, **contraseña** → **código de 6 dígitos** al correo (prueba de que el
      correo es suyo; sin esto cualquiera pedía acceso "como ana@didi.com" con SU contraseña) → solicitud + aviso a admins.
- [x] "¿Olvidaste tu contraseña?" = mismo código → contraseña nueva. Sirve a los clientes de antes (sin contraseña).
- [x] Sin enlaces de un solo uso (Safe Links de Microsoft los gasta — confirmado en docs de Supabase). Aprobar = correo
      "tu acceso está listo" sin enlace. Una contraseña no verificada se neutraliza al aprobar (app_metadata marker).
- [x] Audit (Opus) arreglado: rutas públicas EXACTAS (`/login/tablero`, `/auth/…`, `/robots.txt/…` daban 200 en prod
      sin sesión), `marcarOrtografiaIgnorada` exige identidad + tope 200, una caída de BD ya no dice "acceso dado de
      baja", portal de otra marca → a SU portal, rechazos de Google de clientes → /portal/login (cookie corta, no
      query — la allowlist de Supabase no puede romper OAuth), signOut con scope "local" (no saca otras sesiones).
- [x] Verificado local (login ENCENDIDO, puerto 3002): rutas-trampa → /login; contraseña mala; código malo; foco;
      cookie de Google de un solo uso; móvil. tsc + eslint limpios.
- [x] Security review (Opus) de la reconstrucción: 0 takeover. Arreglado: contraseña sólo vale si pasó por el código
      (getCurrentUser + destinoTrasEntrar leen el `amr` de la sesión: contraseña en cuenta del EQUIPO o de cliente sin
      marca = sin identidad) · reset de contraseñas no verificadas al aprobar salta correos @runna (S.P.A.M compartido)
      · `/auth/confirm` ya no abre sesiones (enlaces viejos → mensaje) · el proxy también revisa perfil en rutas de
      portal (sesión sin perfil / baja = fuera) · 429 de Supabase ≠ "código incorrecto" · botones nunca se quedan
      en "Entrando…" · nota de reenvío honesta. Unit test del `amr` (11/11) + rutas + flujos en navegador OK.
- [x] `next build` limpio. **"ship it" de Pedro** → commit f6d99a4 → merge --no-ff a main (24ece16) → `git push origin main` → Vercel.
- [ ] DECIDE PEDRO (proyecto de auth COMPARTIDO con S.P.A.M): subir "Email OTP Length" a 8 y bajar "Email OTP
      Expiration" a ~900 s en Supabase → Auth → Email. El endpoint público de verificación de Supabase permite adivinar
      códigos directo (igual que con los enlaces de antes); 8 dígitos + 15 min lo vuelve impráctico.
- [ ] Opcional: límites DURABLES de códigos (tabla + RPC) y/o CAPTCHA (Turnstile) en pedir/confirmar código.
- [ ] Diferido con el candado @runna: la puerta del equipo acepta cualquier login por correo (no sólo Google).
- [ ] LIVE-VERIFY con testers reales (Pedro 2026-09-21: opción B): Claudia Aguilar y Hermann (DiDi, revocados) hacen
      "Solicita acceso" → código → Pedro aprueba en Invitaciones pendientes → la fila vuelve a "Activo" → entran con
      contraseña o Google. Si algo falla: pedir el mensaje EXACTO que vieron + la hora (para buscar en los logs de Vercel).
- Nota merge: `prisma` choca en `middleware.ts` (su PUBLIC_EXACT de /api/prisma/vigia vs rutas exactas) — trivial.

## ✅ 2026-09-21 — FIX PROD: el cliente aprobado no puede volver a entrar — SHIPPEADO (main b996640 → f929fc3, merge de `fix/portal-login` 361152f, sin migración)
Bug (foto de Pedro): cliente ya aprobado, sesión caducada → cae en el login de Google del EQUIPO, sólo con "solicita acceso".
- [x] Proxy: `/{slug}/portal` sin sesión → `/portal/login?next=…` (antes `startsWith("/portal")` nunca casaba → /login).
- [x] /portal/login abre en **"Mándame mi enlace"** (correo → enlace nuevo, sólo a clientes aprobados y activos; respuesta
      idéntica y en `after()` para no revelar quién es cliente); "¿Primera vez? Solicita acceso" como segundo camino.
- [x] "Solicitar acceso" de un cliente YA aprobado → le llega su enlace, no una solicitud nueva a los admins.
- [x] Cerrar sesión de un cliente → /portal/login. Copy de /login: "¿Eres cliente? Entra a tu portal".
- [x] Un solo helper `lib/auth/enlace-cliente.ts` (aprobación + re-entrada) — el formato del link vive en un solo sitio.
- [x] tsc + eslint + `next build` limpios; local con login ENCENDIDO: redirect, formulario, toggle, móvil, error de link.
      Security review (Opus): sin takeover ni open redirect; arreglados `*` en ilike, enumeración por respuesta/tiempo,
      enviar al correo guardado, validación de tipos.
- [ ] **LIVE-VERIFY de Pedro** (preview con login): como cliente real, pedir el enlace en /portal/login → llega el correo →
      entra a SU portal; abrir `/{slug}/portal?...` sin sesión → vuelve a esa página tras entrar; "Cerrar sesión" → /portal/login.
- [x] **Commit + ship** — "commit and ship" de Pedro (2026-09-21): commit 361152f → merge --no-ff a main (f929fc3) →
      `git push origin main` → Vercel. Al fusionar `prisma` con main más adelante, el CÓDIGO entra limpio (middleware.ts
      incluido); sólo chocan los `tasks/*.md` (como ya pasaba).
- [ ] Deuda (seguridad, M2): los límites del envío de enlaces viven en memoria (por instancia). Opciones: tabla de
      envíos (migración) o regla de rate-limit en Vercel Firewall para POST /portal/login. Decide Pedro.
- [ ] **DIFERIDO por Pedro** ("@runna is fine for now, we're using them for testing — we'll add the lock later"): aprobar
      una solicitud hecha con un correo del equipo (@runna.com.mx) convierte ese perfil en `client`. Candado pendiente en
      `aprobarInvitacion` (negar si `isAgencyEmail` o si el perfil ya existe con otro rol) + `sinComodines` no escapa `*`
      (PostgREST lo vuelve `%`) en los lookups de provision.ts. NO arreglar hasta que Pedro lo pida.

## 🔵 2026-09-16 (14) — HÜE Prisma · F6b VIGÍA (rama `prisma`, migración **0074** — necesita "ship it")
Pedro: "cant we do vigia? that one seems important and doesnt affect the rest no?" → sí: tablas, pestaña y job propios;
sólo toca el resto al APROBAR (con los mismos validadores del Hub).
- [x] **0074** `prisma_fuentes` (url https única, nombre, tool, origen oficial|comunidad, activa, último hash/texto/lectura/
      error) + `prisma_propuestas` (huella única = no se repite; tipo nota|regla|modelo|limite|fortaleza|deprecacion|codigo;
      origen; fuentes[]; resumen; contenido jsonb; cita literal + url + fecha; estado pendiente|aprobada|descartada;
      motivo; decidido por/cuándo) + función atómica para sumar una fuente. RLS master, service_role. Seed: 14 fuentes
      (docs oficiales + Help Center/blog de Higgsfield) generadas desde `FUENTES_BASE`.
- [x] `lib/prisma/vigia.ts` (puro): extraer texto legible (main/article), párrafos nuevos vs la última lectura, validar
      fuente, sanear propuestas (cita LITERAL del texto nuevo o se tira; contenido por tipo), huella, aplicar a la ficha /
      a una nota, visible = oficial o ≥2 fuentes (comunidad).
- [x] Lectura segura (server): https, sin IPs/hosts internos (y el DNS resuelto tampoco), redirecciones sólo al mismo
      host (máx. 3), 15 s, 2 MB, sólo html/texto. Sin cambio → cero llamadas a H.Ü.E; primera lectura = línea base.
- [x] H.Ü.E propone (tool_use): SÓLO lo nuevo (cercado como dato) + lo que Prisma ya sabe de esa herramienta; máx. 5
      por fuente; tope de llamadas por corrida.
- [x] Hub › Prisma › **Vigía**: fuentes (agregar/editar/pausar), "Revisar ahora", propuestas pendientes con cita y liga
      → Aprobar (escribe con validarRegla / validarFicha) / Descartar (motivo, no vuelve); historial.
- [x] `/api/prisma/vigia` (GET, `Authorization: Bearer CRON_SECRET`, sin secreto = 503) + ruta pública en el proxy +
      `vercel.json` cron semanal — sólo corre en PRODUCCIÓN (Pedro pone CRON_SECRET al pasar a producción).
- [x] Reap doble. Seguridad (Opus, 2 vueltas): 0 críticos. Arreglados: extracción LINEAL (antes regex cuadráticas: 2 MB
      hostiles ≈ 30 min → 1 ms), reglas del vigía nunca bloquean (también al aprobar) y la tarjeta enseña TODO lo que hacen,
      aprobar RECLAMA primero y devuelve a pendiente si falla (try/finally), tocar una herramienta sólo si nadie la editó
      (updated_at) y nunca sobre una ficha rara, filtro de notas/textos que le hablan a alguien, IPv6 sólo 2000::/3 sin
      túneles, redirección sin cambiar de puerto, ruta pública EXACTA, candado de corrida en la BD (0074:
      prisma_vigia_estado + tomar/soltar; botón con pausa de 120 s, cron sin pausa), 60 s por llamada, presupuesto 150 s,
      2 lotes por fuente y las menos recientes primero, minúsculas sólo A–Z. Salud (Sonnet): 1 crítico arreglado —
      cambios grandes se PERDÍAN (tope + marcar todo como leído) → lotes de 6 000 y se marca leído sólo lo leído (por
      posición); prompt con los `campo` válidos y las fortalezas de la herramienta; errores de guardado al log/resumen;
      try/catch en la UI. Aceptado: si el cron coincide con una revisión manual, esa semana la cubre la manual.
- [x] Smokes: lector contra Higgsfield real (ok) + IPs internas/rebinding/http (bloqueados); H.Ü.E con un cambio sintético
      ×2 (≈2.5k tokens c/u): ignoró el banner y la inyección, propuso sólo los 2 hechos reales con cita literal.
      test-prisma 947 · test-db 503 · npm test ✓ · lint 0 · build ✓ · navegador (?demo=vigia, 375 px sin desborde).
- [x] **SHIP 0074** — Pedro: "ship it" → `npm run migrate` (ref ybbrpqzbedaxsmotgtkh) → verificada: 14 fuentes, RLS en las 3
      tablas, 3 policies, anon/authenticated sin acceso a tablas ni funciones, service_role ejecuta, ledger 20260916120003.
      Línea base con `correrVigia(db, 0, { maxLlamadas: 0 })`: 14 leídas en 6 s, 0 errores, 0 llamadas, 0 propuestas,
      candado suelto. Desde la próxima revisión, sólo lo nuevo. Pendiente de Pedro al pasar a producción: CRON_SECRET.
### Verificación F6b
Tests puros (extracción, cambios, saneo con citas falsas, cada tipo, aplicar, huella, visible, validar fuente/hosts) ·
test-db 0074 (RLS, CHECKs, huella única, función) · npm test · tsc · lint · build · navegador (?demo=vigia) · reap doble
(seguridad Opus: SSRF, ruta pública, inyección) · smoke real de "Revisar ahora" con la BD de producción SÓLO tras
"ship it" · commit/push.

## 🔵 2026-09-16 (13) — HÜE Prisma · Higgsfield como plataforma (rama `prisma`)
Pedro: "go" al plan prompt-first (§ DECISIONES DE PEDRO abajo); Wan 2.7 fuera (sin uso desde junio). Sin migración esperada:
`tool` es text libre en todas las tablas (0063/0066/0070) y `prisma_herramientas.tool` sólo exige `^[a-z0-9_]{2,30}$`.
**Paso 4 — "¿Cómo salió?" más rápido** (el arrastre ya existía)
- [x] `src/lib/prisma/subida.ts` (navegador): lo que pase de 3.5 MB se achica ANTES de subir (lado largo ≤ 2048,
      JPEG) → adiós al error "pesa demasiado"; en trabajos de video se puede subir el VIDEO y se toma el cuadro del medio
      (video + canvas). Parte pura `medidaDestino(w, h, max)` con tests. El tope de visión vive AQUÍ (comun.ts lo re-exporta).
- [x] `como-salio.tsx`: pegar con ⌘V / Ctrl+V (copiar imagen en Higgsfield → pegar); nunca roba un pegado de texto;
      el input acepta video en trabajos de video; copy nueva. `?demo=resultado` ahora prueba la preparación (toast, sin servidor).
- [x] Paridad: `ref-uploader.tsx` (referencias del paso 3) achica igual — arriba de 3.5 MB la visión fallaba EN SILENCIO
      (subía sin ADN). Navegador: PNG de 52.5 MB pegado → JPEG 2.9 MB; webm → cuadro JPEG; mp4 roto → aviso, sin romper.
      Tests 778 · npm test ✓ · tsc 0 · lint 0 · commit 0a31361 (sin push aún).
**Paso 1 — prompts para los modelos del equipo, abiertos en Higgsfield**
- [x] Cada modelo del catálogo gana `url` (opcional, https, validada, editable en Hub): "Abrir {modelo} en Higgsfield"
      lleva a la página del modelo recomendado; sin url (filas viejas) → la de la familia. "Cómo llegar" reescrito para
      Higgsfield. Slugs VERIFICADOS en higgsfield.ai (navegador, 2026-09-16) → research.md.
- [x] Familias nuevas (ficha + compiler + validador + golden + recomendación): **seedream** (4.5 / 5.0 Lite; "Image N"),
      **seedance** (2.0 Mini para redes sin voz, 2.0 con voz o pantalla grande, 2.5 en la lista; planos con tiempo en la
      escena por bloques; sonido explícito), **gemini_omni** (instrucción conversacional, 16:9/9:16, 4–10 s). Van al
      FINAL de TOOLS_POR_JOB y con fortalezas debajo del líder → el routing de antes NO cambia (golden); se eligen a mano
      y se calibran en el Hub. "Higgsfield" (la familia vieja) se muestra como **Higgsfield DoP**.
- [x] **Image Auto** y **Kling 3.0 Motion Control** en el catálogo sólo para "¿en cuál lo generaste?" (no se recomiendan).
      Motion Control como TRABAJO (pide un VIDEO de referencia) = fase propia después.
- [x] **0072 (sólo datos) APLICADA 2026-09-16** con el "ship it" de Pedro (`npm run migrate`, ref ybbrpqzbedaxsmotgtkh; verificada: las 5 filas con sus páginas de Higgsfield, ninguna estaba editada) `…_0072_prisma_modelos_higgsfield.sql`: pone al día `modelos` de las 5
      filas de 0071 SÓLO si nadie las editó (`updated_by is null`); test-db lo prueba (fila editada intacta). Sin 0072 la
      app funciona (botón → página de la familia; "cómo llegar" viejo). **F6b Vigía pasa a 0073.**
- Verificado: test-prisma 863 · test-db 478 · npm test ✓ · tsc 0 · lint 0 · build ✓ · navegador (?demo=resultado: botón
  "Abrir Kling 3.0 Turbo en Higgsfield" → kling3_0; ?demo=herramientas: 8 pestañas, url por modelo, routing igual).
### Review (pasos 4 + 1)
- Reap seguridad (Opus): 0 críticos / 0 serios / 0 medios; 4 bajos → 3 ARREGLADOS: el pegado ignora campos de texto y
  diálogos abiertos; la página del modelo sólo acepta https://*.higgsfield.ai (una cuenta master robada no puede mandar el
  "Abrir" de todos a un sitio falso); una comilla recta dentro del diálogo se vuelve tipográfica (`dialogoCitado`, lo usan
  compiler y validador). 1 PENDIENTE (deuda chica): la "fuente" del Hub acepta http:// (no ejecuta nada; código de F6a).
- Reap salud (Sonnet): 2 serios → ARREGLADOS: Seedream no avisaba lo que quedó como "Avoid" (diagnostico.ts ~348: ahora las
  3 de imagen); el pegado global robaba pegados de otros campos/diálogos (arriba) + candado síncrono `enCurso` (dos pegados
  = una sola comparación facturable). 1 ABIERTO para Pedro/fuente: ¿"un solo movimiento de cámara" aplica a Seedance/Omni?
  (hoy sólo Kling/DoP; sin fuente para extenderlo).
- test-db encontró solo que las filas vivas de 0071 ya no igualan al catálogo → 0072 (sólo datos, no pisa lo editado).
- Final: test-prisma 866 · test-db 478 · npm test ✓ · tsc 0 · lint 0 · build ✓ · navegador (pegar en textarea = nada;
  pegar en la página = sube).

### Deep dive Higgsfield (Pedro: "read all and learn… so hue can way more accurately create prompts and guide designers")
- [x] Leído: Help Center (43 páginas) · blog de guías (~40, incl. case4k y full-ad-campaign) · skill de Seedance de Pedro
      → `tasks/higgsfield-guia-prompts-2026-09-16.md` (síntesis) + las dos notas crudas con URLs.
- [x] Seedance en BLOQUES (GLOBAL STYLE … POSITIVE LOCKS), `@imageN`, FOV en grados (`opticaDe`), cortes "0.0s to 3.0s" +
      HARD CUT; Omni con `@imageN` y orden sujeto → lugar/candados → cámara; validadores al día.
- [x] Writer: sección CRAFT (lo visible, inicio→fin, manos, cantidades, una luz, cámara exacta, un beat = una acción,
      sin nombres propios de terceros) · PROMPT_VERSION 2026-09-16.2.
- [x] "Paso a paso en Higgsfield" en cada resultado (`lib/prisma/pasos.ts`): modelo, casilla y orden de las refs,
      ajustes (720p/1K para probar, final con el mismo prompt), sonido, un consejo del modelo, subir lo que salió.
- [x] Reap doble. Seguridad (Opus): 0 críticos/serios; 1 medio + 3 bajos → ARREGLADOS (campos del writer en UNA línea con
      tope; captions sin @imageN ni "HARD CUT"; @imageN fuera de rango = error; HARD CUT sólo cuenta dentro de SHOTS; lente
      con tope antes de las regex; preset sólo de la lista). Salud (Sonnet): 3 serios → ARREGLADOS (sfx por plano y estilo
      del texto en Seedance/Omni; la regla "[Imagen N]" del writer ahora dice que cada herramienta usa su sintaxis) + Veo
      transición en orden en el paso a paso + key estable + Omni con varias fotos del mismo sujeto. Pendiente (viejo, no de
      esto): `marca.tono` no lo usa ningún compiler (sólo el writer). test-prisma 882 · npm test ✓ · lint 0 · build ✓.
- [x] Kling 3–15 s (Pedro: "change kling durations to 3-15 in the hub"): constantes [5,3,4…15] (5 = default), tope del Hub
      6 → 15 duraciones (`MAX_DURACIONES`), chips de duración en orden ascendente, writer 2026-09-16.4, **0073 (sólo datos)
      APLICADA y verificada** (fila viva de Kling = [5,3,4,6,…,15]; no estaba editada). F6b Vigía pasa a **0074**.

**Paso 2** — H.Ü.E elige lo más barato sin perder calidad + estimado en créditos (tasks/higgsfield-costos-2026-09-16.md).
Pedro (2026-09-16): "this is meant to help save costs but no sacrificing quality — don't avoid paid ones, just don't use
them if it's not needed". → REGLA: la CALIDAD/capacidad decide; el costo sólo desempata o elige entre modelos que ya
cumplen lo pedido. Sin migración (el costo por modelo se completa desde las constantes si la fila no lo trae).
- [x] Catálogo: `costo` por modelo {ilimitado, créditos típico/mín/máx} (base = histórico de Pedro + blog), editable en
      el Hub; filas viejas sin `costo` → el de la constante con el mismo id (el test "seed = constantes" sigue verde).
- [x] `lib/prisma/costo.ts`: estimado por intento + por pieza (3–5 intentos, blog) + USD (0.04/crédito, resumen de Pedro).
- [x] Modelo: si el rol pedido lo cumple también un modelo ILIMITADO de la misma herramienta (o el fino es más barato),
      ése; si no, el de siempre. Nunca baja de fino a rápido. Nano Banana → Pro (ilimitado).
- [x] Routing: (a) capacidad — descarta herramientas que no aceptan tantas referencias, esa duración o ese formato
      (hoy sólo avisaba después); (b) empate de fortaleza → la más barata. Los casos de siempre no cambian (golden).
- [x] UI: costo en "Úsalo en…" (paso 3 y resultado), en los botones de cambiar herramienta, y campos en el Hub.
- Datos de Pedro (2026-09-16): GPT Image 2.5 Flare y Sunburst = 3 créditos cada uno (NO ilimitados); GPT Image 2 = 6.5.
- Reap paso 2 — seguridad (Opus): 0 críticos/serios/medios; bajos arreglados (créditos redondeados a 2 decimales y sin
  microvalores; aviso en el log si una fila de modelos es ilegible). Salud (Sonnet): 1 serio arreglado — la capacidad
  sólo descarta por duración si la herramienta NO LLEGA, y Seedance ahora ofrece 4–15 s (Help Center) en vez de 5/10/15,
  así un 6 s ya no se corta a 5; comentario del desempate corregido (a igual precio pagado se queda el rápido); doble
  cálculo del costo en los botones quitado. test-prisma 904 · npm test ✓ · lint 0 · build ✓ · navegador ✓.
- Pendiente para Pedro: confirmar qué "GPT Image" es el ilimitado del plan (no es 2 ni 2.5).

### Verificación paso 2
Golden de routing intacto · tests de capacidad/empate/ilimitado/estimado · npm test · tsc · lint · build · navegador
(?demo=resultado, ?demo=herramientas) · reap doble · commit/push.
**Paso 3** — Performance › Evaluación: por diseñador y mes — piezas, vueltas y tiempo hasta el aceptado, créditos estimados.
### Verificación
Tests puros (medidaDestino; golden de los compilers nuevos; catálogo con url; routing/modelo) · npm test · tsc · lint ·
build · navegador con `?demo=` (pegar, video, abrir en Higgsfield) · reap doble (seguridad Opus + salud Sonnet) ·
commit/push a `prisma` (preview).

## 🔵 2026-09-15 (12) — HÜE Prisma · F5c: lo que pidieron los diseñadores (rama `prisma`, antes de F6b)
Pedro: "go in your order" + deep dive de Higgsfield (sitio + API, la quiere conectar a Prisma). Probablemente SIN migración.
1. [x] **Todo aviso se puede resolver** — `resolucionDe(aviso, acciones, "ahora" | "al_generar")` (diagnostico.ts): "arreglar"
       si ESTA pantalla aplica esa acción (ACCIONES_PASO3 / ACCIONES_RESULTADO = exactamente lo que cada `arreglar` aplica);
       "hue" si no tiene arreglo mecánico y es del prompt (juicio `hue_*`, validador, regla nota sobre idea/texto/acción/
       cámara/salida); si no, "entendido" ("ninguna" sólo para un bloquea). Resultado: "Arreglarlo con H.Ü.E" = refine con
       `instruccionDe` + evento aviso_aplicado. Paso 3: "Que H.Ü.E lo arregle" (toggle) → `avisosPedidos` (CÓDIGOS) → el
       servidor recalcula los avisos y pasa SU texto de arreglo al writer ("PRISMA CHECKS TO RESOLVE", cercado; PROMPT_VERSION
       2026-09-15.2). "Entendido" oculta (nunca un bloquea; el bloqueo no cambia) + "Mostrar N ocultos". Browser: ChatGPT +
       Impreso → el aviso de modelo trae "Entendido" (antes un "Arreglarlo" muerto); ocultar/mostrar ok, sin errores.
2. [x] **Entrevista a fondo** — "Profundizar (3 más)" hasta MAX_RONDAS = 3; 7 ids nuevos (mood, composicion, detalle, hora,
       vestuario, accion, color) — cada id se pregunta UNA vez; la ronda 2+ recibe lo contestado CERCADO (`<answer id>`) y lo
       preguntado en `<known>`; "una lista vacía es buena respuesta" → si no falta nada, "H.Ü.E ya tiene lo que necesita" y el
       botón se va. "Saltar" en ronda 2+ salta sólo ESA ronda. Respuestas guardan `ronda` (2/3) → Hub › Informe "Por rondas"
       (ideas por ronda máxima y cuántas llegaron a un resultado aceptado, contando sus copias). Browser (`?demo=entrevista`,
       rondas de muestra sólo dev): ronda 2 con "Ya contestaste…", ronda 3 sin "Profundizar".
3. [x] **Varias imágenes por casilla** — "+ Otra imagen (N de 6)" en producto/sujeto/estilo/escena/objeto/outfit/empaque
       (`ROLES_MULTI`; logo, pose, toma inicial/final: una). `MAX_REFS = 6` (servidor: tope y casillas de una sola imagen).
       Nano Banana: "[Imagen 1: …] and [Imagen 2: …]"; ChatGPT: "the first attached image … and the second attached image"
       (el validador exige cada una). `soltar_ref` quita sólo la ÚLTIMA de esa casilla; quitar la principal promueve la
       siguiente. Tope por herramienta (Veo/Kling 3) = el aviso "refs de más" de siempre. Subir imágenes en local exige
       sesión → cubierto por tests (compilan y validan con 2–3 del mismo papel).
- Tests F5c: test-prisma 770 · npm test ✓ · tsc 0 · lint 0.
- [x] Reap security (Opus): 0 críticos / 0 serios; 1 medio + 2 bajos → arreglados: "Arreglarlo con H.Ü.E" ya no va por
      refinarPrompt (anotaba texto de la máquina como `refinado` → aprendizaje y "copiado sin refinar" contaminados): acción
      propia `arreglarAviso(specId, promptId, codigo)` — el servidor busca el aviso guardado en ESE prompt, confirma que es
      "hue", arma la instrucción y anota `aviso_aplicado` (núcleo compartido `refinarNucleo`); `avisosPedidos` también se
      filtra con `resolucionDe` en el servidor; el tope de 6 refs se revisa antes de recorrer la lista; la IDEA del writer
      va cercada (`<idea>`) como todo texto humano. Pie de la entrevista en dos filas limpias.
- [x] Reap salud (Sonnet): paridad confirmada (ACCIONES_* = lo que cada `arreglar` aplica; etiquetas multi-imagen = lo que
      piden los validadores; rondas se resetean bien). 1 SERIO → arreglado y RE-VERIFICADO por el mismo revisor: el personaje
      y las "+ otra" — soltar el personaje vaciaba la principal y las extra quedaban en pantalla sin viajar al prompt; quitar
      con la X la foto del personaje lo dejaba elegido (previo a F5c). Ahora `elegirPersonaje` promueve la siguiente, la X
      sobre la foto del personaje lo suelta entero, y el arreglo soltar_ref usa `soltarPersonaje` (sin setRefs que se pisen).
      npm test ✓ (770) · tsc 0 · lint 0 · build ✓.
### 🟣 DECISIONES DE PEDRO (2026-09-15, respuestas del head de diseño) — mandan sobre F5d y F7
- **Plan de Higgsfield: Ultimate.** Pedro ya tiene la llave de la API (la pone ÉL en Vercel Preview/rama `prisma` +
  `.env.local` como `HIGGSFIELD_API_KEY_ID` / `HIGGSFIELD_API_KEY_SECRET`; yo no toco secretos).
- **Modelos que usa el equipo DENTRO de Higgsfield:**
  - Imagen: los ILIMITADOS del plan — sobre todo **Seedream 4.5**, **Nano Banana Pro**, **"auto"** y **Kling** (imagen).
  - Video: depende de la quema de créditos. Hoy **Kling 3.0** y **Kling Motion Control** (lo más barato con mejor resultado);
    **Seedance** = el mejor pero caro → poco, sobre todo cuando se necesita un cuadro en 4K; también **Google Veo 3.1 /
    Gemini Omni**. Modelos para **UGC realista**: aún sin descubrir (pendiente).
- **Higgsfield = default para TODAS las marcas.**
- **Sin tope de gasto.** En lugar del tope: **contador** de cuánto se gastó y cuánto QUEDA (saldo de créditos).
- **Nuevos pedidos:**
  1. **HÜE recomienda qué usar** según lo que el diseñador pide y busca: la mejor opción al MENOR costo sin sacrificar calidad
     (el routing de hoy elige por fortaleza — sumarle costo; los ilimitados del plan cuentan como costo ~0).
  2. **Estimado de costo ANTES de generar** ("¿cuántos créditos puede costar esto?") para que el diseñador sepa lo que gasta.
  3. **Admin › Evaluaciones, por diseñador y por mes:** cuántos prompts/assets generó, cuántas iteraciones o cuánto tiempo le
     tomó llegar a uno bueno, y cuánto gastó cada uno.
- ⚠️ **Hallazgo 2026-09-15 (OpenAPI público v2.0.0, `docs.higgsfield.ai/docs/openapi.json`):** la API con llave sólo trae
  modelos VIEJOS (Kling 2.1/2.5-turbo, Seedance v1, `/nano-banana`, Veo 3.1, Sora 2, Hailuo, Wan 2.5, Reve, Flux Kontext,
  Soul) y NO tiene costo, créditos, saldo ni webhook. Kling 3.0 / Seedream 4.5 / Nano Banana Pro / Seedance 2.5 / Gemini Omni
  aparecen en el CLI (`@higgsfield/cli`, login de usuario, `generate cost`; binario cerrado, backend sin documentar).
  **VERIFICADO (páginas de Higgsfield, 2026-09-15):** (1) "Unlimited access applies only on higgsfield.ai: outside it,
  generations always deduct credits" — API/CLI/MCP SIEMPRE cobran, aunque el modelo sea ilimitado en la web
  ([unlimited](https://higgsfield.ai/creator-hub/help-center/credits/what-are-unlimited-models-and-which-plans-include-them),
  [credits](https://higgsfield.ai/creator-hub/help-center/credits/how-credits-work)); misma bolsa de créditos que la web.
  (2) `POST /estimate/{ruta-del-modelo}` (misma llave) → `{"credits","usd"}` antes de generar
  ([billing](https://docs.higgsfield.ai/docs/concepts/billing-and-retention.md)); sólo para modelos de la API.
  (3) Saldo restante: SIN endpoint — sólo en la barra de higgsfield.ai. (4) El costo real por request no viene en el status.
  IDs del CLI (MODELS.md): kling3_0, seedream_v4_5, nano_banana_2 (= Nano Banana Pro), image_auto, seedance_2_5, veo3_1,
  gemini_omni, marketing_studio_video (modo `ugc`). "Kling Motion Control": NO encontrado → preguntar al head de diseño.
  → Generar DENTRO de Prisma volvería de pago lo que en la web es gratis. Recomendación a Pedro: prompt-first (F5d +
  HÜE barato-sin-perder-calidad + estimado + stats) y la llave sólo para `/estimate`; F7 en pausa. Pedro decide.
- **Pedro preguntó por un iframe** (generar en higgsfield.ai y que HÜE vea): **IMPOSIBLE, verificado** — higgsfield.ai manda
  `X-Frame-Options: SAMEORIGIN` + CSP `frame-ancestors 'self' *.higgsfield.ai` (curl -I, 2026-09-15); y aunque cargara, el
  navegador no deja leer un iframe de otro dominio. Extensión de navegador propia: técnicamente posible, NO recomendada
  (términos no legibles —página sólo JS—; /trust dice que combaten "coordinated bot usage"; frágil; toca la cuenta pagada).
- **Contador = GASTO ESTIMADO** (Pedro). Pedro pasa su **histórico de gasto** (higgsfield.ai → avatar → Manage Account →
  Usage) → costo real por modelo/ajuste = la tabla de costos del catálogo; + `/estimate` con la llave para los modelos de
  la API. **DIRECCIÓN ELEGIDA (Pedro, 2026-09-15): el ciclo — se sigue generando en higgsfield.ai.** SIN botón de "intentos":
  Pedro — "¿Cómo salió?" (F4) YA lo registra: el diseñador sube lo que salió y pide la revisión → Prisma CUENTA cuántas
  veces volvió. Datos que ya existen: `prisma_resultados` (cada subida + veredicto; `aceptado`), specs con `correccion_de`
  (corrección de H.Ü.E), evento `refinado`, evento `resultado_aceptado`. Por pieza (spec raíz): vueltas = subidas +
  correcciones + refinados hasta la aceptada; tiempo = spec raíz → aceptado. Gasto estimado = vueltas × costo del modelo
  (del histórico de Pedro + `/estimate`). Hacer la subida más rápida (pegar/arrastrar) sigue en pie.
- **Histórico recibido (2026-09-16)** → `tasks/higgsfield-costos-2026-09-16.md`: 1 crédito ≈ USD 0.04; Seedance 2.0 = 59 %
  del gasto (mediana 54 créditos vs Kling v3.0 6); lista de ilimitados del plan; 1,200 créditos/mes que no se acumulan;
  link de Kling 3.0 Motion Control. Plan por pasos (1 prompts por modelo · 2 HÜE barato-sin-perder-calidad + estimado ·
  3 stats en Evaluaciones · 4 subida más rápida) → espera el "go" de Pedro.

4. [ ] **F5d — Higgsfield como plataforma** (decisiones de Pedro ARRIBA: default para todas; modelos del equipo). Plan: "¿Dónde generas?" (Higgsfield por default) → el prompt se sigue escribiendo para el MODELO; el
       catálogo (F6a) gana, por modelo, "cómo llegar en Higgsfield" y los límites de Higgsfield cuando difieren (Kling 3.0
       ahí: hasta 15 s, audio nativo, hasta 6 cortes; Veo 3.1: 1–3 refs, 4/6/8 s, 16:9/9:16 = los nuestros); presets de
       cámara al día con la lista de Camera Controls (50+, hoy tenemos 19); ajustar el compiler de Nano Banana a la guía
       que publica Higgsfield (sujeto → composición → acción → lugar → estilo, restricciones explícitas, texto entre
       comillas + fuente). Modelos nuevos (Seedream 5.0, FLUX.2 con JSON y HEX, Soul 2.0/Soul ID, Seedance 2.5, MiniMax H3,
       Wan 2.7) = un compiler cada uno → sólo los que el equipo use. Probablemente sin migración (jsonb del catálogo).
- [x] **Investigación Higgsfield** → `tasks/higgsfield-research-2026-09-15.md` (fuentes citadas; research.md).
- [ ] **F7 — API de Higgsfield en Prisma** (plan; necesita llaves de Pedro en Vercel — yo no toco secretos): "Generar en
      Higgsfield" en el resultado → server action manda el prompt compilado + las referencias (upload firmado desde
      nuestro bucket) a la ruta del modelo → `request_id` → tabla nueva `prisma_generaciones` (spec, prompt, modelo,
      request_id, estado, costo, salidas; migración con "ship it") → estado por webhook (payload/firma sin verificar) o
      polling acotado → al completar, bajar las salidas a nuestro bucket (Higgsfield las guarda ≥7 días) y correr la
      comparación de F4 SOLA (el ciclo "sube lo que salió" se cierra sin que nadie suba nada). Costos: estimar antes
      (el CLI tiene `generate cost`; en la API, verificar), tope por persona/día, resolución y duración conservadoras
      por default; failed/NSFW no cobran. Antes de construir: leer el OpenAPI (`docs/openapi.json`), confirmar rutas y
      parámetros por modelo, rate limits, estado GA y precios reales con una llave de prueba.

### Verificación F5c
Tests puros por pieza (qué aviso lleva qué botón; rondas y tope; refs por rol y tope por modelo) · browser con `?demo=` en
cada pantalla · reap en paralelo (security Opus + salud Sonnet) · npm test · tsc · lint · build · commit/push a `prisma`.

## 🔵 2026-09-15 (11) — HÜE Prisma v1 · FASE 6 Vigía (rama `prisma`) — F6a HECHA (0071 APLICADA) · sigue F6b
Pedro: "let's start F6 vigia" → eligió **datos de herramienta primero** (F6a → F6b → F6c) y **botón "Revisar ahora" +
cron semanal cableado** que sólo corre al llegar a producción (Vercel cron llama a la URL de PRODUCCIÓN — docs
2026-08-11; Prisma vive en preview). Migraciones **0071** (F6a) y **0072** (F6b) — el plan viejo decía 0069/0070, ya usadas;
main termina en 0064. Cada una con su "ship it".

### F6a — los datos de cada herramienta, editables en el Hub (0071 `prisma_herramientas`)
- [x] **0071** (`20260915120001_…_0071_prisma_herramientas.sql`): `prisma_herramientas` (una fila por tool): `limites`,
      `fortalezas` (sólo las que el routing usa: imagen {texto_exacto, identidad}; video {voz, movimiento, rapidez}),
      `modelos` [{id, etiqueta, rol, como_llegar_es/en}], fuente, updated_by/at. RLS master, service_role escribe, CHECKs
      de forma y tamaño. **Seed GENERADO desde CATALOGO_BASE con fichaAFila** (no transcrito a mano).
- [x] `lib/prisma/catalogo.ts` (puro): `CATALOGO_BASE`, `catalogoDesdeFilas` (tolerante campo a campo; sin audio → voz 0),
      `validarFicha` (estricta, para el Hub), `fichaAFila`, `mejorEn` (empate → la primera), `modeloPorRol`. El catálogo
      viaja DENTRO de `cargarReglas` (misma caché de 60 s, una ida a la BD; sin la 0071 → constantes + warn en el log);
      `olvidarConocimiento()` al guardar en el Hub (también las reglas: antes esperaban hasta 60 s).
- [x] Consumidores con `cat` opcional (default = base): routing por fortaleza con el porqué nombrando a la ganadora;
      recomendarModelo elige ROL y el catálogo da el modelo (los porqués nombran las etiquetas del catálogo);
      duracionValida/duracionVeo (`opciones`), compilers Kling/Higgsfield (`topePalabras`: null = sin tope) y Veo,
      validar, diagnóstico (duración, formato, refs, audio) y writer (compila, valida y repara con el MISMO catálogo).
- [x] Cableado: page `/prisma` → `CatalogoProvider` (contexto) → Studio (sugerencia, chips de duración, "Úsalo en…",
      diagnóstico), Resultado, "¿Cómo salió?"; todas las actions; `subirResultado` valida el modelo contra el catálogo.
      `MODELOS_POR_TOOL` eliminado (vive en el catálogo).
- [x] Hub › Prisma › **Herramientas**: una herramienta a la vez; "Así elige Prisma" en vivo (con "(antes X)" al mover un
      número), fortalezas 0–5, límites, modelos (máx. 4; el primero de cada rol es el recomendado), fuente; "Valores del
      código"; guardar = vivo. Sin la 0071: valores del código y "Guardar" apagado.
- [x] Tests: test-prisma 730 (golden **2,432 combinaciones job × destino × pistas = routing de antes**, también leído desde
      el seed; ida y vuelta del seed; la base pasa la validación estricta; "ChatGPT sube caras" cambia la sugerencia; modelo
      nuevo en "Úsalo en…"; fila rara → base campo a campo; 8 rechazos del Hub; Kling tope 90 compila y valida >60; Veo 10 s;
      diagnóstico con duraciones/refs del catálogo) · test-db 474 (0071: RLS, policy, service_role, PUBLIC sin ACL, 5 filas,
      jsonb como datos, **seed == CATALOGO_BASE**, 6 CHECKs) · npm test ✓ · tsc 0 · lint 0. Browser (`?demo=herramientas`,
      sólo dev): bajar "caras" de Nano Banana a 2 → "Foto sin texto → ChatGPT Images (antes Nano Banana)", Guardar apagado
      en demo; 375 px ok; el estudio carga y el log dice "herramientas no disponibles (¿falta la 0071?)" → constantes.
- [x] Reap en paralelo — **security (Opus): 0 críticos / 0 serios / 0 medios**, 3 bajos; **salud (Sonnet): 0 críticos /
      0 serios** (paridad compilar/validar/diagnosticar/recomendar con el MISMO catálogo en las 20+ llamadas, cliente = servidor).
      Las dos coincidieron en lo mismo → arreglado: validación CRUZADA en el lector compartido (tolerante y estricto igual):
      Veo debe conservar 8 s (`VEO_SEGUNDOS_CON_REFS`), refs máx. ≥ `refsMinimas(tool)` (lo obligatorio del trabajo que más
      pide: 2/2/2/2/1), tope de palabras ≥ 30 (`MIN_PALABRAS`); "otro" no puede ser id de modelo (es la opción de "¿Cómo
      salió?"); surrogate suelto rechazado; `TARGET MODEL` cercado y la pista de tamaño sale del ROL del catálogo ("fast /
      precise tier"), no de nombres de modelo (`Recomendacion.rol`, `EntradaWriter.modeloRol`, PROMPT_VERSION 2026-09-15.1);
      CHECK de `modelos` a 16 000 bytes (un guardado válido con acentos no revienta en la BD); el editor del Hub con import
      dinámico en la demo (no viaja en el bundle de /prisma); pistas en el Hub (8 s de Veo, mín. de refs y de palabras).
      +11 tests (741). Aceptado sin cambio: `?demo=resultado` compila con la base (sólo dev).
- [x] **SHIP 0071** — Pedro: "ship it" → `node scripts/migrate.mjs` → aplicada. Verificada en prod (ybbrpqzbedaxsmotgtkh):
      5 filas, RLS on, 1 policy, anon/authenticated sin SELECT, service_role escribe, Veo [8,6,4], y **prod leído con
      catalogoDesdeFilas == CATALOGO_BASE** (nada cambió para los diseñadores). npm test ✓ · tsc 0 · lint 0 · build ✓.
- [ ] **LIVE-VERIFY de Pedro (preview, sesión master)**: Hub › H.Ü.E › Prisma › Herramientas → bajar "caras" de Nano Banana
      a 2 → "Así elige Prisma" dice "Foto sin texto → ChatGPT Images (antes Nano Banana)" → "Valores del código" → Guardar
      no se prende (sin cambios). (Si quiere probar un guardado real: subir y volver a bajar, o "Valores del código" + Guardar.)

### F6b — el vigía (0072 `prisma_fuentes` + `prisma_propuestas`)
- [ ] Fuentes editables (seed: las oficiales ya citadas — developers.openai.com, ai.google.dev, blog.google, klingai.com,
      higgsfield.ai); lectura segura (https, sólo el host de la fila, sin redirecciones a otro host, 15 s, 2 MB);
      texto → hash; sin cambio = cero llamadas al modelo; con cambio → H.Ü.E lee SÓLO lo que cambió (cercado como dato)
      + lo que Prisma ya sabe de esa herramienta → propone con cita literal + url.
- [ ] Propuestas (nota | regla | modelo | limite | fortaleza | deprecacion | codigo): aprobar escribe en prisma_reglas o
      prisma_herramientas con el MISMO validador del Hub; descartar guarda el porqué y no vuelve; `codigo` = ticket.
- [ ] "Revisar ahora" (master) + `/api/prisma/vigia` con CRON_SECRET (Pedro lo pone en Vercel al pasar a producción).
- [ ] Comunidad: una afirmación necesita 2 fuentes. Costo real medido en el smoke (×2, con una página sin cambios).

### F6c — lo que queda del plan §8
- [ ] Referencias revisadas (aspect vs destino, más de una cara, texto dentro de la ref, calidad) · ejemplos de oro por
      herramienta × job (editables).

## 🟢 2026-09-15 (10) — HÜE Prisma: `filaHermana` — UNA función para el spec hermano (rama `prisma`, SIN migración)
Pedro: "yes do A". La deuda que dejó el reap de salud de F5a (el linaje `correccion_de` se perdía porque 3 sitios copiaban
las columnas a mano).
- [x] `lib/prisma/hermano.ts` (puro): `filaHermana(origen, cambios)` construye la fila hermana; su tipo exige TODAS las
      columnas de `PrismaSpecRow` (`-?`), así que una columna nueva de una migración rompe tsc AHÍ hasta decidir si viaja
      (probado: columna de prueba → TS2741 en hermano.ts:22, revertido).
- [x] `variar`, `adaptarFormato` y `corregirResultado` la usan. `origen_spec_id` = siempre el id del original.
- [x] Divergencia arreglada: `adaptarFormato` copiaba `respuestas` (la entrevista) y `variar` no → el informe contaba la
      MISMA entrevista una vez por cada adaptación. Ahora ningún hermano la copia (nadie más lee esa columna: las
      respuestas ya van aplicadas en el spec).
- [x] Fuera el respaldo "antes de la 0066" en `variar` (la 0066 está en prod desde 2026-09-11: código muerto).
- [x] Tests: 9 checks nuevos en test-prisma (700 ✓) · npm test ✓ · tsc 0 · lint 0 · build ✓.
- [x] Las copias ya no cuentan como ideas (Pedro: "do the habits fix next"): `cargarHabitos` filtra
      `origen_spec_id is null` EN LA BD (con el tope de 60, filtrar después dejaba que las copias se comieran la ventana);
      el informe trae `origen_spec_id` y cuenta "Ideas (specs)" y la entrevista sólo con originales, pero `specPorId`
      sigue con TODOS (una corrección es copia y hace falta para "aceptado tras corrección"). Arregla también el
      histórico: adaptaciones de antes de filaHermana que traían la entrevista copiada. Test: fixture con una corrección
      y una adaptación vieja → ideas 3, entrevista 1/3/1 (701 ✓) · npm test ✓ · tsc 0 · lint 0 · build ✓. Sin browser:
      el informe exige sesión master y los hábitos una marca con specs — no se ven en local.
      Barrido: las demás lecturas de prisma_specs son por id, la idempotencia de corregir o el historial (ahí las copias
      SÍ van). Nota menor, sin arreglar: el aprendizaje puede elegir como "ganadores" dos prompts casi iguales (un
      original y su adaptación, si el diseñador copió ambos).

## 🟡 2026-09-15 (9) — HÜE Prisma v1 · FASE 5a: pulido sin briefs + el Look rebuild (rama `prisma`, 7a0f8c6, SIN migración · reap pendiente)
Pedro: "lets do your recommendation" + "include the look rebuild in phase 5a". Sin migración. Plan §5 plegados.
- [x] **El Look, rehecho** — `lib/prisma/looks.ts` (puro): ~30 "looks" por familia (producto / persona / libre / video /
      edición), cada uno fija luz + lente + ángulo + ambiente + estilo (+ movimiento en video); `looksPara(job)`,
      `lookSugerido` (idea + ADN + destino → uno pre-elegido "H.Ü.E sugiere"), `lookActivo`, `habitosDe` (lo que la marca
      más usa flota arriba). UI `components/prisma/looks-grid.tsx`: tarjetas con miniatura (generadas una vez con Nano
      Banana → `public/prisma/looks/*.jpg`) + "Ajustar" plegable con las filas de siempre (+ Ángulo). La marca pasa al
      paso 1 (así la entrevista y los hábitos SÍ la conocen). Las respuestas de la entrevista se ven con su etiqueta, no
      con el valor crudo en inglés.
- [x] **Adaptar a otros formatos** — `adaptarFormato(specId, destino)`: spec hermano con el destino/aspect nuevo,
      recompilado SIN modelo; bloque en el resultado. **Zonas seguras** story / TikTok en los 5 compilers (`compilers/zonas.ts`).
- [x] **Prompt primero, juicio después** — generar / refinar / otra versión devuelven el prompt al instante con los avisos
      deterministas; en video el juicio de H.Ü.E corre en segundo plano y los avisos llegan unos segundos después
      ("H.Ü.E está revisando…").
- [x] **Informe en el Hub** — `lib/prisma/informe.ts` (puro) + `hubPrismaInforme(dias)` + Hub › Prisma › Informe: prompts por
      herramienta y modelo, copiados sin refinar, refines por prompt, avisos mostrados vs aplicados, preguntas hechas vs
      contestadas, resultados subidos / aceptados a la 1ª / tras corrección, modelo recomendado vs usado, fallos por punto.
- [x] **A11y** del panel de avisos, la entrevista y el grid de looks (aria-pressed, nombres accesibles de "Arreglarlo" y
      de la fuente, grupos con etiqueta en la entrevista y conteo para lectores; `avisosDe` conserva `interno`: un aviso
      interno guardado ya no se le enseña al diseñador al reabrir).
- [x] Tests: test-prisma 658 (todos los looks × job × herramienta válidos = 200+ combinaciones; sugerencia con acentos y
      límites de palabra; hábitos; etiquetas llanas para cada valor; zonas seguras en NB/GPT/Veo/Kling y el tope de Kling;
      informe con fixture) · npm test ✓ · tsc 0 · lint 0 · build ✓. Browser: `?demo=entrevista` → paso 2 con el grid
      ("H.Ü.E sugiere" pre-elegido, "Ajustar" con Ángulo y etiquetas llanas), 375 px a dos columnas; `?demo=resultado` con
      "Adaptar a otros formatos" y la línea de formato; sin errores de consola.
- [x] Commit + push a `prisma` (7a0f8c6, preview).
- [x] Reap security (Opus): 0 críticos / 0 serios; 1 medio + 4 bajos → arreglados (0e86f0b+): los hábitos de marca sólo
      cuentan vocabulario conocido (el texto libre de "Otro…" nunca se vuelve chip sugerido de otra persona); la fila del
      look va al writer cercada como dato (`<look campo>`), no entre comillas de atributo; `revisarBien` con cubo propio
      "juicio" y sin repetir un juicio que ya corrió; `adaptarFormato` respeta el mismo "bloquea" que generar; tope de 120
      letras en los hábitos y `Object.hasOwn` en `etiquetaValor`. INFO aceptado: `listarPersonajes` (marcas + hábitos) para
      cualquier rol interno = modelo de agencia, ya documentado como diferido.
- [x] Reap salud (Sonnet): 0 críticos; 2 serios → arreglados (una versión o una adaptación de una CORRECCIÓN perdía el
      linaje `correccion_de` y el chip "Corrección" —y el informe la contaba como "a la primera"—: ahora viaja con el
      hermano y vuelve en la respuesta; el informe colgaba el spinner al repetir el periodo activo). Mejoras: el juicio en
      segundo plano ya no bloquea refinar/adaptar (era la gracia de F5a); la sugerencia de look se actualiza si la idea
      cambió y nadie ajustó el look; personas del informe = también quien sólo generó; semántica de "copiado sin refinar"
      documentada (a nivel de idea); `corregirResultado` no crea una segunda corrección si la anterior no se pudo abrir;
      la zona segura más corta (un prompt de story con texto y marca cabe en 160) + test de longitud.
- [x] **Miniaturas de los looks** — HECHO 2026-09-15: las 33 generadas (1 MB, 480 px, lazy) y `FOTOS_LISTAS = true`;
      browser: 200 en cada miniatura, sin errores de consola, 375 px a dos columnas. Única floja: `poster_grafico` trae
      letras falsas ("FES IER") pese al "no text" → regenerar sólo ésa si Pedro quiere (borrar el jpg y re-correr).
      Historia: el conector `nano-banana` apunta a un modelo retirado
      (gemini-2.5-flash-image-preview → 404); `scripts/looks-thumbs.mjs` las genera con gemini-3.1-flash-image por REST
      cuando haya `GEMINI_API_KEY` en la shell (Pedro la exporta; no va en el repo), y luego
      **2026-09-15: corrido → 33 × 429 `limit: 0` (free tier). Falta activar billing en el proyecto de AI Studio de
      esa llave (~$2.21 por las 33 a $0.067 c/u en 1K; prepago mínimo $5); luego re-correr el mismo comando.** Y luego `FOTOS_LISTAS = true` en
      looks.ts. Mientras, cada tarjeta enseña su degradado e ícono.

### Verificación F5a (Pedro, preview con login)
1. Paso 1: la marca se elige arriba. Paso 2: tarjetas de looks con foto; uno viene marcado "H.Ü.E sugiere"; "Ajustar" abre las filas.
2. Resultado: "Adaptar a otros formatos" → Story / Feed / Banner… un click cada uno, sin esperar a H.Ü.E.
3. Un video: el prompt aparece al instante y en unos segundos llegan los avisos del juicio.
4. Hub › H.Ü.E › Prisma › Informe: los números de los últimos 30 días.

## 🟢 2026-09-14 (8) — HÜE Prisma v1 · FASE 4: "sube lo que salió" (rama `prisma`, 390b013 · 0070 APLICADA)
Pedro: "lets go with phase 4". Plan §7: el diseñador sube lo que salió de la herramienta, H.Ü.E lo compara con lo pedido,
dice qué falló, ofrece un prompt de corrección (edita ESE resultado) o refinar el original, y se marca el resultado final
aceptado = la señal de aprendizaje más fuerte.
- [x] **0070** `20260914120002_greenlight_0070_prisma_resultados.sql`: tabla `prisma_resultados` (spec, prompt, client_id,
      tool, modelo, storage_path `prisma/out/…`, mime, caption, veredicto jsonb, score 0–100, aceptado, created_by), RLS
      master + grant service_role; `prisma_specs.correccion_de` (el spec que corrige un resultado). Sin storage.* en SQL.
- [x] **`lib/prisma/resultado.ts`** (puro): campos del veredicto (sujeto, texto, encuadre, luz, estilo, identidad, marca),
      `sanearVeredicto` (tolera array / string JSON / envoltorio), `scoreDe`, `detalleFallos`/`fallosDe` (sólo campos del
      enum), `specCorreccion` (spec hermano de edición sobre la imagen subida: job `correccion`, ref `resultado`).
- [x] **Job oculto `correccion`** (edición; no aparece en el wizard) + rol de ref `resultado`; compilers Nano Banana / ChatGPT:
      "Edit [Imagen 1]: {cambio}. Change only that…", sin cláusula de "no text" ni "photorealistic" impuestos.
- [x] **`compararResultado`** (writer.ts, tool_use `emitir_veredicto`, UNA llamada con la imagen): caption + lista
      cumple/no cumple con nota es/en + `refine` (qué pedirle al original) + `correccion_en` (la edición sobre ESTA imagen).
- [x] **Acciones** `prisma/resultado-actions.ts`: `subirResultado(form)` (gate, freno "vision", sniff, ≤ 5 MB, sube,
      compara, guarda fila + evento `resultado_subido` con los campos fallidos), `corregirResultado(id)` (spec hermano +
      prompt + evento `correccion_generada`, idempotente), `aceptarResultado(id, si)` (evento `resultado_aceptado` sólo al
      pasar de no a sí). Helpers compartidos con actions.ts en `prisma/comun.ts` (un solo gate / freno / specDeFila).
- [x] **UI** `components/prisma/como-salio.tsx` dentro del resultado: modelo usado (prellenado con "Úsalo en…"), subir la
      imagen, lista ✓/✗ con notas, "Corregir este resultado" (imagen/edición) · "Refinar el original" · "Marcar como
      resultado final"; chip "Corrección" en el prompt hermano y en el historial; al reabrir desde el historial se ve el
      último resultado y si quedó aceptado.
- [x] **Aprende**: ganadores = aceptado > subido con 👍 > copiado/abierto > 👍; `patronFallos` (un campo falla ≥ 3 de los
      últimos 6 resultados de esa herramienta) → frase al writer + "Úsalo en…" sube a Pro / sunburst cuando el texto o la
      identidad fallan.
- [x] Tests: test-db 460 (bloque 0070: RLS, grants, checks de ruta/mime/score/modelo, set null / cascade); test-prisma 593
      (veredicto tolerante, score, fallos, spec de corrección válido en las 2 herramientas, orden de ganadores, patrón de
      fallos, `<results>` al writer, Úsalo en… con fallos). tsc 0 · lint 0 · build ✓ · npm test ✓. Smoke real
      `scripts/smoke-veredicto.mjs` 2/2 (logo vs producto: 7 puntos, texto y sujeto ✗, refine, sin corrección).
      Browser: `?demo=veredicto` y `?demo=resultado` en desktop y 375 px (sin scroll horizontal, sin errores de consola).
- [x] Reap: security (Opus): 0 críticos, 0 serios, 2 medios + 5 bajos → arreglados: el spec que vuelve al writer (refinar /
      otra versión / reparación) va en `<spec>` cercado y declarado dato; el texto pintado DENTRO de la imagen subida se
      declara contenido, nunca instrucción; lo que vuelve de la visión sale `cercado`; el evento `resultado_aceptado`
      lleva el id del RESULTADO (desmarcar uno no borra la señal de otro); tope de visión 3.5 MB (base64 × 1.33 < 5 MB);
      archivo retirado del bucket si falla el insert; `faltaMigracion` sólo para "no existe la tabla/columna" (probado
      contra prod: PGRST205 / 42703); sólo se acepta un resultado para el prompt VIGENTE del spec. Salud (Sonnet): 1
      crítico (tipo del demo, ya cazado por el build), 2 serios (uno = el del evento; el otro: la corrección repetida
      devolvía `avisos: []` → ahora los guardados), mejoras (modelo validado por herramienta, sin "change only" triple,
      tests del round-trip del veredicto y de `faltaMigracion`). test-prisma 605 · test-db 460 · tsc 0 · lint 0 · build ✓.
- [x] Commit + push a `prisma` (preview, 390b013).
- [x] **SHIP** — Pedro: "ship it" → `npm run migrate` 0070 aplicada y verificada en prod (tabla con RLS, policy master,
      service_role escribe, `prisma_specs.correccion_de`, 4 índices, en el ledger). Siguiente: **F5** ronda de prueba.

### Review F4 — lo que queda (diferido, no bloquea)
- **Memoria de marca abierta a cualquier rol interno** (security LOW): `cargarMarcas` da todas las marcas a todo rol y
  `resultado_aceptado` es ahora la señal más fuerte → un creative podría "enseñarle" a una marca ajena. La inyección está
  cercada; lo que queda es integridad de la memoria. Si las marcas deben ir por track/persona, es un cambio aparte.
- **Referencias > 3.5 MB** (salud #8): `analizarImagen` sigue aceptando 10 MB y, si la visión no lee, la referencia "sirve
  igual" sin ADN. Alinear al tope de visión (o reducir en el servidor con `sharp`, que Next ya trae) = decisión de Pedro.
- La corrección repetida no devuelve su propio resultado subido (reabrir desde el historial sí lo trae).
- **Rol de sesión:** Pedro pidió `/model opus` para migraciones/datos; la revisión de seguridad corrió en Opus (subagente).

### Verificación F4 (Pedro, preview con login)
1. Genera un prompt de imagen, pégalo en Gemini/ChatGPT, baja la imagen y súbela en "¿Cómo salió?".
2. Debe aparecer la lista ✓/✗ (texto, encuadre, luz…) con una nota corta por punto y el modelo que usaste.
3. Si algo falló: "Corregir este resultado" → prompt hermano con chip "Corrección" que edita esa imagen; o "Refinar el original".
4. "Marcar como resultado final" → queda marcado; al reabrir desde el historial se ve.
5. Un video: sube un cuadro (captura) → veredicto; sólo ofrece "Refinar el original".

## 🟢 2026-09-14 (7) — HÜE Prisma: H.Ü.E se corrige solo + palabras llanas (rama `prisma`, 7080c45 · 0069 APLICADA)
Pedro: "if hue generated the prompt by itself shouldn't it adhere to this suggestions… why would it purposely do it wrong?" y
"Cenital / cine anamórfico… overly complicated".
- [x] **cerrarSpec** (writer.ts): compila → diagnostica → si hay avisos REPARABLES por el writer (prompt largo, dos
      movimientos, "avoid" sin positivo) UNA reparación con esos avisos + el conteo de palabras → gana la versión con menos
      problemas y, en empate, la más corta. Aplica a generar, refinar y otra versión. Las reglas del Hub viajan al writer.
- [x] **Andamio más corto** en Nano Banana / ChatGPT (técnica compacta, texto exacto en 8 palabras, marca corta, conservar
      corto, ≤ 3 positivos sin repetir idea, "photorealistic" sólo sin estilo, "Quality: high", segunda mención de una ref
      sin caption, deletreo "Spelled out:") → el caso de Pedro pasa de 162 a ~152 palabras sin reparación; el bloque
      estable pide una cláusula por campo y negativos canónicos (lista); "hands" → "hands kept out of frame".
- [x] **0069** `20260914120001_greenlight_0069_prisma_prompt_largo.sql`: tope de `prompt_largo` 120 → 160 (el andamio fijo
      pesa ~50; con 120 cualquier pieza con texto y marca "pasaba de largo").
- [x] `negativos_sin_mapear` es interno (señal para el Hub; el diseñador no lo ve). Etiquetas llanas en los chips de lente
      y regla de palabras llanas para las opciones de la entrevista.
- [x] Tests: test-prisma 541 (longitud con fixture normal ≤ 160 y estrés ≤ 210 para todos los jobs de imagen × 2
      herramientas). test-db 443. Smoke real 2×: 151–154 palabras, sin reparación, sin avisos visibles.
- [x] **SHIP** — Pedro: "ship it" → `npm run migrate` 0069 aplicada y verificada en prod (umbral 160, en el ledger).


## 🟢 2026-09-14 (6) — HÜE Prisma v1 · FASE 3: la entrevista (rama `prisma`, SIN migración)
Pedro: "ok lets start then" (tras acordar la Fase 6 "Vigía" y los plegados de la Fase 5 en el plan). Plan §2.
- [x] **`lib/prisma/entrevista.ts`** (puro): `necesitaEntrevista` (sin modelo: < 8 palabras siempre pregunta; ≥ 25 + refs +
      ≥ 3 chips de look no pregunta; "sin preguntas" manda), `sanearPreguntas` (ids del enum, 2–4 opciones, tope 3, omite
      las que la marca ya sabe), `sanearRespuestas` (una línea, 120 letras, campo del enum), `aplicarRespuestas` (llena
      luz/movimiento/lente/mood/estilo/duración/formato/idioma desde el CÓDIGO, sólo lo vacío), `detalleRespuestas`/`pares`.
- [x] **H.Ü.E pregunta** (`preguntarFaltante`, tool_use `emitir_preguntas`, `bloqueEntrevista` corto sin caché) → acción
      `entrevistar(input)`: gate → normalizar → heurística → (sólo si hace falta) freno + modelo; las ids "sabidas" de la
      marca no se preguntan. Smoke real: idea "la tarjeta en una mesa" → ángulo / fondo / luz con chips; con `yaSabidas`
      → ninguna. ≈ US$0.005 por entrevista.
- [x] **Al writer**: `DESIGNER ANSWERS` con cada `<answer about="id">` cercada, antes de la orden final; las respuestas con
      campo ya llegan aplicadas al look/duración/formato/idioma. Guardadas en `prisma_specs.respuestas` + evento
      `respondido` (`id=valor; …`). **Aprende**: `patronRespuestas` (misma respuesta ≥ 4 de las últimas 10 → "esta marca
      siempre contesta…" al writer y la pregunta deja de hacerse).
- [x] **UI**: paso "entrevista" entre 1 y 2 (`components/prisma/entrevista.tsx`: chips + "Otra…", "Saltar", "Sin preguntas,
      sorpréndeme (en este navegador)" en localStorage vía useSyncExternalStore, "Seguir con N respuesta(s)"); el botón
      Siguiente del paso 1 muestra "H.Ü.E está viendo qué le falta…"; cero preguntas salta invisible al paso 2; al seguir,
      las respuestas con campo aparecen como chips elegidos en el paso 2 (los valores que no están en la lista se ven como
      chip); punto extra pulsante en la barra; `?demo=entrevista` (sólo dev) para ver la pantalla sin sesión.
- [x] Tests: test-prisma 460 (+22): matriz de `necesitaEntrevista`, saneo (5 opciones → 4, id inventado fuera, campo raro
      → null, sabidas fuera), respuestas, aplicarRespuestas, detalle/pares, DESIGNER ANSWERS cercado y antes de la orden,
      patrón 4 de 5 sí / 3 de 5 no. Gates: tsc · lint · build · test-db 441 · isolation · actions. Navegador: paso 1 →
      spinner → paso 2 (sin sesión); `?demo=entrevista` → contestar 2 → "Seguir con 2 respuesta(s)" → los chips del look
      traen las respuestas.
- [x] Reap (Opus seguridad + Sonnet salud) → arreglado: separadores fuera del `detalle` + `pares()` sólo ids conocidas +
      tope y cerca `<known>`/`<learned>`; el gate de "bloquea" usa los valores ya aplicados; cubo propio para la entrevista
      (20/10 min) y para visión (30); la heurística corre ANTES de tocar la BD; recorte seguro de emojis (`recortar`);
      los `respondido` con su propia ventana; la heurística usa lo que existe en el paso 1 (idea + refs + ADN; los chips
      del look sólo si ya se eligieron); el servidor sólo aplica respuestas al look (formato/duración/idioma los decide el
      wizard); "la marca lo sabe" exige 2 personas (o 6 veces de una); 1,600 tokens para preguntas; un solo `armarInput`;
      "Regresar" en la entrevista; título sin número fijo; error crudo de visión sólo al log.
- [x] Gates finales: tsc · lint · build · test-prisma 473 · test-db 441 · isolation · actions. Commit + push a `prisma`.
- [x] **Pedro probó y "no pasó nada"** → causa: el modelo devolvió las preguntas como STRING JSON dentro del tool_use y el
      saneo (Array.isArray) las tiraba en silencio. Arreglo: `lib/prisma/json.ts` (`listaDe`/`objetoDe`) en preguntas,
      juicio, corrector y listas del spec + warn si hay tokens y 0 elementos; fallos/vacíos de la entrevista ahora se dicen
      con un toast; la sugerencia ortográfica sale AL ESCRIBIR (diccionario, 500 ms) y se ve también en la entrevista y en
      el paso 2. Reproducido 2×: 3 preguntas. test-prisma 483.
### Verificación F3 (Pedro, preview con login)
- Idea corta ("la tarjeta en una mesa") + Siguiente → aparecen 2–3 preguntas con chips; contesta y sigue → el look trae las
  respuestas; el prompt las respeta. Idea larga con referencias y 3 chips de look → no pregunta nada.
- "Sin preguntas, sorpréndeme" → no vuelve a preguntar en ese navegador; en el paso 2 hay un enlace para reactivarlas.
- Tras 4 generaciones de la misma marca contestando igual una pregunta, deja de hacerla.


## 🟢 2026-09-11 (5) — HÜE Prisma v1 · FASE 2: diagnóstico + ortografía (rama `prisma`, SIN migración)
Pedro: "yes and also add a grammar check specially when user writes text to make sure accents, and grammar are correct both in
english and spanish". Plan §3 + la ortografía como UN aviso más.
- [x] **`lib/prisma/diagnostico.ts`** (puro): `Aviso` {codigo, nivel, que, porque, arreglo, accion, fuente}; `REGLAS_BASE` (7:
      duracion_fuera, veo_8s_con_refs, aspect_no_soportado, refs_de_mas, dialogo_sin_voz, texto_en_video, dos_movimientos);
      reglas de la BD compiladas con `regexSegura` al LEER (una mala se descarta con warn); `evaluar` por campo (patrón y/o
      umbral, filtros tool/kind); `diagnosticarEntrada` (cliente, instantáneo) y `diagnosticar` (resultado: + reglas de
      `salida` + errores del validador + negativos sin mapear); `aplicarArreglo` (puro, idempotente); `bloqueado`.
- [x] **`lib/prisma/ortografia.ts`** (puro): diccionario de ≥ 200 acentos frecuentes en copy (sin palabras ambiguas), signos
      de apertura ¿ ¡, `idiomaDe`. + **H.Ü.E como corrector** (`revisarTexto`, tool_use `emitir_correccion`, mismo idioma,
      sin tocar marcas/números/mayúsculas) → acción `revisarOrtografia(campo, texto)` (gate + freno + tope; si el modelo
      falla, vale la capa determinista). Se revisa al SALIR del campo (texto en la pieza y diálogo); es sugerencia: «Usar»
      / «Dejar como está»; también entra como aviso en el paso 3 y se anota `aviso_aplicado` si se usa.
- [x] **Juicio de H.Ü.E** (`juzgarSpec`, tool_use `emitir_avisos`, ≤ 3, saneado): siempre en video al generar/refinar/
      variar; a petición en imagen con "Revísalo bien" (`revisarBien`). Smoke real: 3 avisos bien formados (abrazo+espejo,
      cámara rápida vs acción suave, reflejo) — con 900 tokens se cortaba: ahora 1,600 + frases ≤ 18 palabras + warn.
- [x] **Servidor**: `diagnosticoDe` en generar/refinar/variar (con juicio) y cambiarHerramienta/abrirSpec (determinista);
      se guarda en `prisma_prompts.avisos` y viaja en cada resultado; `InputGenerar.avisosAplicados` → eventos
      `aviso_aplicado`; `registrarEvento(…, "aviso_aplicado", codigo)` desde el resultado; `page.tsx` baja las reglas del
      Hub como `ReglaCliente[]`.
- [x] **UI**: `components/prisma/avisos.tsx` (`PanelAvisos` por nivel con ícono+texto, fuente oficial/comunidad con fecha,
      "Arreglarlo"; `SugerenciaTexto`); paso 3 con el panel (un `bloquea` apaga Generar), arreglos de un click (herramienta,
      duración, formato → `aspectOverride`, texto, diálogo, soltar ref, fusión → prompt de Nano Banana para copiar);
      resultado: el panel sustituye la lista cruda de errores, "Arreglarlo" = cambiar herramienta o refinar con la
      instrucción del arreglo, "Revísalo bien" en imagen. El spinner de "revisando" vive en la etiqueta (no mueve el layout).
- [x] Tests: test-prisma 395 (+59): acentos, mayúsculas, ¿¡, idioma, reglas base, reglas de BD (patrón/umbral/filtros/acción),
      regex mala descartada, bloquea primero, aplicarArreglo, diagnosticar sobre el resultado. Gates: tsc · lint · build ·
      test-db 439 · isolation · actions. Smoke real corrector: "Envio gratis a todo mexico, pidelo hoy y ahorrate" → todo
      acentuado por el diccionario; "Get you order deliver free todays" → "Get your order delivered free today" por H.Ü.E.
      Navegador: paso 3 muestra "Antes de generar → Texto en pantalla en un video → Arreglarlo" y al aplicarlo desaparece.
- [x] Reap (Opus seguridad + Sonnet salud) → arreglado: regex de las reglas acotada (≤ 2 repeticiones sin tope por RUTA +
      sondas de 22/120 letras + entrada acotada a 600/2,000) y el seed entero pasa por el filtro en el test; un aviso
      "bloquea" se impone también en el servidor ANTES de la llamada facturable; `registrarEvento(aviso_aplicado)` con freno,
      código válido y que exista en los avisos del prompt; el aprendizaje sólo lee copiado/abierto/variante/refinado;
      `avisosDe` valida el jsonb guardado (fuente sólo http(s)); freno propio para la revisión ortográfica; `revisarBien`
      con tope 20 y disponible cuando aún no hay juicio (video tras cambiar de herramienta); cercas en refinar/explicar/
      texto; ¿¡ en frases seguidas; diccionario sin ambiguos (leon/san) ni entradas nulas; `idiomaDe` con pesos (un "café"
      no vuelve español una frase inglesa); códigos reservados al guardar reglas; `useMemo` de las reglas; reset del último
      texto revisado; soltar la ref del personaje suelta el personaje; UUID en `explicar`.
- [x] **0068** `20260911120004_greenlight_0068_prisma_reglas_patron.sql`: el patrón de `texto_no_latino` con escapes \uXXXX
      (el crudo traía U+0600, un carácter de formato, y el filtro de lectura lo descartaba). test-db 441 · test-prisma 438.
- [x] **SHIP** — Pedro: "ship it" → `npm run migrate` 0068 aplicada y verificada en prod (patrón con escapes, en el ledger).
- [x] Commit 797d637 + push a `prisma`.
### Verificación F2 (Pedro, preview con login)
- Escribe "Envio gratis a todo mexico" en "¿Lleva texto la pieza?" y sal del campo → aparece «Envío gratis a todo México»
  con «Usar la sugerencia». En inglés: "Get you order deliver free" → corrección gramatical.
- Video con texto → aviso "Texto en pantalla en un video" → Arreglarlo quita el texto. Higgsfield con diálogo → "no genera
  voz" → Arreglarlo cambia a Veo.
- Generar un video → en el resultado aparecen los avisos del juicio de H.Ü.E (si hay algo que ver). Imagen → botón
  "Revísalo bien".
- Hub › Prisma: editar/crear una regla (p. ej. `hex_en_idea`) → recargar Prisma → el aviso cambia sin deploy.


## 🟢 2026-09-11 (4) — HÜE Prisma v1 · FASE 1: compilers al día + "Úsalo en…" (rama `prisma`, SIN migración)
Pedro: "start phase 1". Plan §6. Todo puro + probado; el writer y los compilers cambian, la BD no.
- [x] **De negativo a positivo** — `lib/prisma/positivo.ts` (`positivar` con mapa de 30 familias + `sinMapear`; `sustantivar`):
      Nano Banana / ChatGPT dicen "Keep the frame: …" y un "Avoid:" corto sólo con lo sin mapear; Kling mete hasta 2 positivos
      en la atmósfera; Veo recibe sustantivos + `negative_prompt` en una línea; el writer escribe negativos como sustantivos.
      La instrucción de foto de producto ya no dice "Avoid distortion…".
- [x] **Nano Banana 2/Pro** — slot `estilo` opcional (al final) en todos los jobs de imagen/edición ("Borrow only the visual
      style of [Imagen N]"); tipografía real cuando no hay estilo de texto; "2K resolution" sólo para impresión y banner.
- [x] **gpt-image-2.5** — `TAMANO_GPT` por aspect (múltiplos de 16, ratio ≤ 3:1, lado ≤ 1536); `texto-imagen.ts` `deletrear`
      (≤ 24 letras, conserva mayúsculas); ediciones "Change ONLY this: … Everything else … stays exactly as it is";
      `Quality: high|medium`; ordinales hasta "sixth".
- [x] **Veo 3.1** — duraciones [8, 6, 4] (8 default), `duracionVeo` fuerza 8 con referencias (chip + nota en el paso 3);
      `cortes` para 4 y 6 s; `duration_seconds` en el JSON; diálogo no inglés lleva `dialogue.note` de no traducir.
- [x] **Kling 3** — 60 palabras; `camara.ts` `movimientos()` → validador "Dos movimientos de cámara: elige uno" (Kling y
      Higgsfield, donde el cuerpo no puede contradecir el preset).
- [x] **"Úsalo en…"** — `lib/prisma/modelo.ts` `recomendarModelo` (NB2 vs Pro · flare vs sunburst · Veo vs Fast · Kling vs
      Turbo · Higgsfield) con etiqueta, porqué y cómo llegar; anticipo en el paso 3 y chip en el resultado (puro, cliente);
      el servidor lo guarda en `prisma_prompts.modelo_sug` y lo manda al writer como `TARGET MODEL`. `PromptSpec.destino`
      (filas viejas: fallback a `prisma_specs.destino` en `specDeFila`). `compilers/fusion.ts` listo para el arreglo de F2.
- [x] Tests: test-prisma 326 (+91) · test-db 439 · tsc · lint · build · isolation · actions. **Smoke real**
      `scripts/smoke-prisma.mjs` (3 specs, ≈ US$0.05): caché leído en la 2ª y 3ª llamada, 3 prompts válidos, negativos como
      sustantivos. Navegador: paso 3 muestra "Úsalo en · ChatGPT Images · sunburst" con texto y "Nano Banana Pro" al cambiar
      de herramienta; el resultado demo muestra "Kling 3.0 Turbo" + cómo llegar.
- [x] Reap (Opus seguridad + Sonnet salud) → arreglado: todo texto del cliente sale de `s0/sn` ya en UNA línea (`plano`) y
      DIALOGUE / LOOK / captions van cercados; idioma del diálogo en lista; roles de referencia validados contra el job; freno
      en `cambiarHerramienta`; `texto_en_imagen` del modelo con `plano` + tope; `esDestino` al leer + en `esSpec`; preset del
      Admin con `plano`; `modelo_sug` se calcula sobre el spec RESULTANTE (= lo que ve el diseñador); validador de Veo exige
      `duration_seconds` (8 con refs), `negative_prompt` y sustantivos; regex sin palabras sueltas (`dark`, `zoom`, `follows`,
      `hands`, `cuts`) + tests de falso positivo; Pro desde 3 refs; Higgsfield con tope duro; Kling sin coma colgante.
- [x] Gates finales: tsc · lint · build · test-prisma 336 · test-db 439 · isolation · actions. Commit + push a `prisma`.
- Pendientes menores (no bloquean): `modelo_sug` sin fallback si faltara la 0067 (hoy está aplicada; el ledger ordena);
  referencias subidas no ligadas a quien las subió (UUIDv4, riesgo bajo; namespacing por usuario cuando toque); nota de
  8 s sin `aria-describedby`; `duracion` manual se conserva al quitar la referencia (comportamiento defendible); el smoke
  no se tipa contra `EntradaWriter`.
### Verificación F1 (Pedro, preview con login)
- Generar una imagen con texto → el resultado dice "Úsalo en · ChatGPT Images · sunburst" (o "Nano Banana Pro" si eliges Nano)
  y el prompt de ChatGPT trae el texto deletreado y "Quality: high".
- Subir una referencia en "Darle movimiento a una foto" con Veo → el chip de duración sólo ofrece 8 s con la nota.
- Un prompt de Nano Banana ya no dice "Avoid: …" salvo lo que la marca pide evitar; dice "Keep the frame: …".


## 🟢 2026-09-11 (3) — HÜE Prisma v1 "el prompter perfecto" · FASE 0: Sora fuera, conocimiento dentro (rama `prisma`, commit 4bd71fa · 0067 APLICADA)
Plan aprobado: /Users/work/.claude/plans/ok-no-i-need-lexical-ocean.md (v1 = perfeccionar prompts; v2 generación in-app APARCADA).
Pedro: v1 sólo prompts · Sora se retira (OpenAI apaga la Videos API el 24-sep-2026) · entrevista ≤3 preguntas · Nano Banana 2
para iterar / Pro para la final · "sube lo que salió" en v1 · "perfecto" = ronda real con diseñadores.
- [x] **0067 `prisma_reglas`** (reglas + notas por herramienta, con fuente y fecha; seed ~40 filas) + `prisma_specs.respuestas` +
      `prisma_prompts.avisos` + `prisma_prompts.modelo_sug` + CHECK de `prisma_eventos.tipo` ampliado (una sola vez) + índice
      único parcial (copiado/abierto) + índice (client_id, tipo, created_at). RLS master + service_role.
- [x] **Sora fuera** sin migración de datos: `TOOLS` sin sora, `TOOLS_HISTORICAS` + `TOOL_SUCESORA` (filas viejas se leen
      como Veo), `VIDEO_TYPES` (los 11 tipos como vocabulario), `compilers/video-tipos.ts` (`estiloDeTipo`) usado por Veo y
      Kling, `sora.ts` borrado, validators/routing/copy/prompts/tests actualizados, chip "Tipo de video" para todo video.
- [x] **TOOL NOTES**: `cargarReglas` (data.ts, tolerante sin tabla) → `bloqueEstableCon(notas)` al final del bloque cacheado
      (topes 60 / 4,000 chars) → caché por `clave` en writer.ts → `prompt_version = PROMPT_VERSION+clave`.
- [x] **Hub › Prisma**: `prisma-reglas.tsx` (tabla, alta/edición, toggle, fuente obligatoria en notas, badge >90 días) +
      `hubPrismaReglas` / `guardarReglaPrisma` (regex validada, rechaza) / `activarReglaPrisma` en hue-actions.
- [x] Tests: test-db bloque 0067 · test-prisma (spec viejo con sora → veo; `estiloDeTipo` en Veo y Kling; `bloqueEstableCon`
      topes y posición). Gates: tsc · lint · test:prisma · test:db · isolation · actions · build. Reap + navegador.
### Verificación F0
- Reabrir desde el historial un spec guardado con `tool:'sora'` → se abre como Veo 3.1 con el aviso "Antes era Sora 2".
- Generar un video con tipo "Unboxing de producto" → el `style` de Veo y la capa de estilo de Kling lo llevan.
- Segunda generación seguida → `cache_read_input_tokens > 0` (TOOL NOTES no rompió el caché) — smoke con register-hooks.
- Pedro (sesión master): Hub › H.Ü.E › Prisma → editar una nota → la siguiente generación la refleja sin deploy.
- [x] Reap (Opus seguridad + Sonnet salud): 21 hallazgos → arreglados: upsert de eventos roto por el índice parcial (insert + 23505 +
      prueba en test-db), `clave` = huella del contenido (no max(updated_at)), override de TOOL NOTES acotado + `cercado` + rechazo de
      notas-instrucción, notas de herramienta retirada se descartan, CHECKs de clase en la BD, `fuente_tipo` oficial/comunidad,
      crear ≠ editar en el Hub (un código repetido no pisa), `abrirSpec` idempotente, `herramientaVigente` compartida, `versionCon`,
      errores planos + UUID en el Hub, confirmación inline al borrar, tope 6,000 chars con aviso "N notas no entran".
- [x] Verificado: tsc · lint · build · test:prisma 235 · test:db 439 · isolation · actions · navegador (sin Sora, chip "Tipo de video"
      en Veo y Kling, routing escena → Kling vertical / Veo YouTube) · smoke real: 2ª llamada `cache_read` 4,455 tokens.
- [x] **SHIP** — Pedro: "ship it" → `npm run migrate` 0067 aplicada y verificada en prod (26 filas: 7 notas + 19 reglas, 5 de
      comunidad; RLS + policy; 3 columnas nuevas; CHECK de eventos ampliado; índice único parcial; en el ledger).
- [ ] **LIVE-VERIFY de Pedro (preview, sesión master)**: Hub › H.Ü.E › Prisma → se ven las 26 filas → editar una nota → generar un
      prompt → la nota nueva ya viaja (sin deploy). Reabrir desde el historial un spec viejo de Sora → se abre como Veo 3.1 con
      el aviso "Antes era Sora 2".
- Pendientes que salieron del reap (van en su fase): F2 → re-validar `patron` al LEER (regexSegura + tope de 2,000 chars de entrada
  o worker con timeout) y tope por persona/prompt para los eventos no únicos; F5 → panel "vista previa de TOOL NOTES" en el Hub antes
  de guardar; alguna vez → `client_id/marca_id` en prisma_reglas si una nota debe ser por marca.

## 🟡 2026-09-11 — HÜE Prisma: presets de marca en Admin · personajes guardados · explicación por idioma (rama `prisma`, SIN push · migración 0065 PENDIENTE de "ship it")
Pedro: "1 yes · 3 yes · 4 yes · 2 (variantes) needs more thought · don't merge main yet". Tres builds acotados, cero cambios en main.
- [x] **A. Presets de marca (Admin › Marcas)** — `src/lib/prisma/preset.ts` = UNA sola normalización (la usan el lector `presetDe` en
      lib/prisma/data.ts y la acción de guardado: el que escribe y el que lee comparten la forma). Acción `guardarPrismaPreset`
      (canAdmin) en admin/actions.ts; editor inline por marca en marcas-tab.tsx (paleta hex, tono, evitar, formato por default).
      Sin migración: `marcas.prisma_presets` ya existe (0063).
- [x] **B. Personajes / productos guardados** — paso 3 del estudio: "Guardar uno nuevo" → nombre + foto (RefUploader) + notas en
      cualquier idioma → H.Ü.E propone la descripción EN INGLÉS (preview editable, 1 llamada barata, sin herramienta) → Guardar
      (`crearPersonaje`: valida cliente y forma exacta de la ruta de la foto, `created_by`). `retirarPersonaje` = active=false
      (el autor, o lead/admin/master — misma regla que `puedeTocar`). Al elegir un personaje con foto y slot `sujeto`/`producto`
      vacío, su foto entra como referencia. Sin migración (la descripción ya lleva lo que H.Ü.E vio en la foto).
- [x] **C. Explicación cacheada por idioma** — migración 0065: `prisma_prompts.explicacion` → `explicacion_es` + `explicacion_en`
      (backfill del prefijo "[es]\n" / "[en]\n"). `explicar()` lee/escribe la columna del idioma. Tolerante si la columna aún no
      existe en el preview (no cachea y avisa en el log del servidor; mismo patrón que `cargarMarcas` con prisma_presets).
- [x] Tests: test-prisma 161 (+41: normalizarPreset/validarPreset/presetDeMarca, foto↔slot, plano), test-db 407 (+7: 0065
      columnas + backfill). Gates: tsc 0 · lint 0 · isolation ✓ · actions ✓ · build ✓. Smoke REAL del modelo (loader nuevo
      `scripts/register-hooks.mjs`): describirPersonajeIA → 80 palabras en inglés, con el hex de la paleta, 3.9 s, ~$0.002.
- [x] Reap. Pass 0 (grep): UNA normalización del preset (lector y Admin), UNA regla de ruta de foto (RUTA_REF), UN gate de
      "¿puedo tocar?" (puedeTocar para specs y personajes), cero referencias a la columna vieja. Seguridad (Opus): 0 críticos,
      4 serios ARREGLADOS — (S1) ítems de la paleta del ADN sin tope → tope 40; (S2) la página mandaba a TODOS los internos los
      personajes + fotos firmadas de TODOS los clientes → ahora se piden al elegir la marca (`listarPersonajes`, gateada);
      (S3) inyección persistente vía descripción/notas/caption → `plano()` (una línea, sin controles) + cercas
      `<saved_subject>`/`<notes>`/`<photo_caption>` con la regla pegada; (S4) `crearPersonaje` confiaba en el client_id del
      navegador → ahora recibe marcaId y deriva el cliente en el servidor (patrón entradaDe). Menores arreglados: UUID en ids,
      errores crudos del proveedor/BD ya no llegan al diseñador (llamarSpec, explicarPrompt, guardarPrismaPreset), paleta
      SÓLO hex en servidor (= editor), `validarPreset` estricto en el write-path (rechaza, no recorta), flag prismaActivo en la
      acción y el botón de Admin, backfill de 0065 sin pérdida (sin prefijo → español). Salud (Sonnet): 1 serio ARREGLADO —
      guardar/retirar que termina DESPUÉS de cambiar de marca ya no toca la UI (generación `marcaGen` + cliente del
      personaje); aviso "cambiaste las notas después de la propuesta"; sangría del fragmento en marcas-tab.
      Navegador (local, sin sesión): estudio → paso 3 → bloque de personajes (vacío + "Guardar uno nuevo") → formulario →
      "Que HÜE lo describa" → toast "Inicia sesión para usar HÜE Prisma." (gate correcto, sin 500); `?demo=resultado` sigue;
      móvil sin desbordes; 0 errores de consola/servidor.
      Deuda anotada (no bloquea): sin throttle por identidad en las llamadas facturables (ya estaba pendiente); la ruta de
      la foto se valida por forma, no por dueño (acotado por UUID de 122 bits); 3 nombres para el preset
      (prisma_presets / prisma_preset / preset).
### Verificación
- Admin › Marcas: editar el preset de una marca → guardar → recargar y sigue → en Prisma, generar con esa marca mete la
  paleta/tono/evitar al bloque BRAND PRESET del writer.
- Prisma paso 3: crear personaje con foto → H.Ü.E propone la descripción en inglés → guardar → aparece en los chips ya
  seleccionado y su foto queda como referencia → generar → `sujeto` del spec = la descripción tal cual.
- Explicar en ES, luego EN, luego ES otra vez: 2 llamadas al modelo, no 3 (la 3ª sale de la columna).
- [ ] **SHIP** (necesita "ship it"): (1) ANTES de migrar, contar filas con explicación sin prefijo (el backfill las manda a
      español): `select count(*) from produccion.prisma_prompts where explicacion is not null` (hoy: 1 de 5); (2)
      `node scripts/migrate.mjs` (0065 al esquema produccion de Greenlight, ref ybbrpqzbedaxsmotgtkh); (3) `git add -A && git
      commit` + `git push origin prisma` (preview de Vercel). NO main. Si el código llega al preview ANTES que la 0065,
      "Explícame" sigue sirviendo (no cachea y avisa en el log).
- [ ] **LIVE-VERIFY de Pedro (preview, con login)** — no se puede en local (sin sesión las actions niegan):
      (a) Admin › Marcas › botón Prisma en DiDi Card → paleta (#ff6b1a), tono, evitar, formato → Guardar → recargar y sigue →
      en Prisma, generar con esa marca → el prompt refleja paleta/tono/evitar. Sin preset, la fila dice "usa el color de marca".
      (b) Prisma › paso 3 › marca DiDi Card → "Guardar uno nuevo" → nombre + foto de la tarjeta + notas en español → "Que HÜE
      lo describa" → propuesta en inglés → corregir → Guardar → aparece en los chips YA seleccionado y, en un trabajo con
      slot de persona/producto vacío, su foto entra como referencia (texto morado). Cambiar de marca lo suelta. Retirar
      (basura → confirmar) lo quita para todos. Un especialista NO ve el botón de retirar en uno ajeno; el lead sí.
      (c) Resultado › "Explícame este prompt" en ES → EN → ES: la 3ª sale al instante (sin llamada). En la BD:
      `explicacion_es` y `explicacion_en` llenas en esa fila.
- [x] **Decisión de Pedro — variantes**: "yes variants on demand plus just make sure hue does learn and improve automatic" (2026-09-11).

## 🟡 2026-09-11 (2) — HÜE Prisma: otra versión BAJO DEMANDA + H.Ü.E aprende solo (rama `prisma`, migración 0066 PENDIENTE de "ship it")
Pedro: variantes bajo demanda; que H.Ü.E aprenda y mejore automáticamente. Diseño: cero curaduría — la señal es lo que el
diseñador HACE (copiar, abrir en la herramienta, pedir otra versión, pedir un cambio, pulgar) y el writer la lee al generar.
- [x] **Migración 0066 `prisma_eventos`** (spec, prompt, cliente, job, tool, versión, quién, tipo copiado/abierto/variante/refinado,
      detalle; RLS master-only; service_role). Desnormalizada a propósito: la agregación por marca es UNA consulta.
- [x] **Captura** (`anotarEvento`, nunca bloquea; si falta la tabla, warn): copiar y "Abrir en" (registrarEvento desde el
      resultado), otra versión (en `variar`), refinar (en `refinarPrompt`, guarda el texto pedido — antes se perdía).
- [x] **Otra versión bajo demanda** — botones "Más segura / Más audaz / Mínima" en el resultado → `variar` = 1 llamada extra
      (bloqueVariante: instrucción fija por versión) → nace un spec HERMANO con su prompt marcado (`variante`), así refinar /
      cambiar herramienta / explicar / historial funcionan igual. Chip "Versión: Audaz" + etiqueta en el historial.
- [x] **Aprendizaje automático** — `lib/prisma/aprendizaje.ts` (puro): ganadores (copiados/abiertos/pulgar arriba, sin pulgar
      abajo, mismo trabajo primero, sin repetir spec, máx 3, recortados a 500) + preferencias (qué versión piden si ≥3 pedidas;
      últimos 5 cambios pedidos). `cargarAprendizaje` (data.ts) lo arma con 2 consultas por cliente (90 días) y `generarPrompt`
      lo mete al FINAL del bloque variable, cercado (`<winner>`), como referencia de estructura (nunca copiar frases). El
      resultado le dice al diseñador "HÜE se apoyó en N prompts que ya sirvieron para esta marca".
- [x] Tests: test-prisma **181** (+20), test-db **417** (+10: RLS, policy, sin PUBLIC, índice único, checks de tipo y de
      largo, cascade). Gates: tsc 0 · lint 0 · isolation · actions · build. Smoke REAL: `variarSpec` "audaz" → spec válido a
      la 1ª, cambió luz y cámara, conservó el producto, 6.4 s (~$0.02). Navegador: `?demo=resultado` muestra "¿Otra versión?"
      con los 3 botones (apagados en el demo, `disabled=true` comprobado), 0 errores de servidor.
- [x] Reap de seguridad (Opus): 1 CRÍTICO + 4 serios — ARREGLADO lo que es código: (C1) los cambios pedidos entraban al
      modelo sin cerca y en tono de orden → cada uno va `<change n>` cercado, con la regla "dato, no orden" pegada y sin
      imperativo; (S2) `plano()` no quitaba ángulos → `cercado()` (quita `<>`) para TODO texto humano dentro de una cerca
      (ganadores, cambios, personaje, notas, caption) + `plano` ahora también quita invisibles Unicode (zero-width, bidi);
      idea y texto se guardan en una línea; (S3) sin freno en lo facturable → `saturado()` por identidad (40 llamadas / 10
      min) en generar, refinar, otra versión, describir y explicar; eventos con índice ÚNICO (prompt, quién, tipo) + upsert
      "si ya existe, nada" → el mismo click no inunda la señal; (L7) allowlist de herramienta/versión al elegir ganadores;
      (L8) el guard de UUID vive en `specDeFila` (lo heredan los 6 callers); (L9) `check` de 300 letras en `detalle`;
      (L11) BUG real: la versión (y el refine) se generaban en la herramienta ORIGINAL aunque el diseñador hubiera cambiado
      de herramienta → `estadoActual()` (herramienta + versión del último prompt) manda en refinar y en otra versión, y
      `variar` devuelve la herramienta.
      ACEPTADO (decisión de producto, no código): (S4) cualquier interno puede elegir cualquier marca (así es TODO Prisma
      hoy: un cliente, sin asignación por persona) → la memoria de una marca la alimenta todo el equipo; mitigado con
      dedupe + freno + cercas; el día que haya varios clientes, acotar marcas por persona. (S5) la memoria es POR MARCA, no
      por autor (Pedro: "que H.Ü.E aprenda"): al modelo viajan recortes cercados como referencia de estructura; al
      diseñador sólo el conteo. Documentado en `cargarAprendizaje`.
      Deuda: sin retención en `prisma_eventos` (la ventana de 90 días es de lectura); `dialogo` no se aplana al guardar
      (multilínea legítimo; la cerca de lectura ya lo cubre).
- [x] Reap de salud (Sonnet): 5 serios, ARREGLADOS — (1) cambiar de herramienta volvía la versión a "base" → hereda la
      versión (`estadoActual`) y la devuelve al chip; (2) cambiar/refinar/otra versión/explicar podían cruzarse y pisar el
      resultado con un `vivo` viejo → un solo `ocupado` apaga todo mientras algo va al servidor; (3) la versión nueva no
      salía en el historial → `router.refresh()` cuando cambia el spec; (4) = C1 de seguridad (ya cercado); (5) aplanar
      los ganadores destruía la estructura que enseñan (tomas de Sora, JSON de Veo) → `cercadoMultilinea` conserva los
      saltos y quita ángulos/controles línea por línea. Mejoras: las 2 consultas del aprendizaje en paralelo; columna
      `prisma_specs.origen_spec_id` (0066) para saber de qué spec viene cada versión (tolerante si aún no existe); el demo
      apaga TODO lo que llama al servidor; `aria-busy` en todos los botones de acción; el chip de versión lleva su ícono.
      Gates finales: tsc 0 · lint 0 · test-prisma 183 · test-db 418 · lib 481 · import 81 · sync 44 · isolation · actions · build.
- [x] **SHIP de la 0066** — Pedro: "ship it" (2026-09-11). `npm run migrate` aplicó la 0066 al esquema `produccion` de
      Greenlight (ref ybbrpqzbedaxsmotgtkh): tabla con RLS + policy master + índice único + `prisma_specs.origen_spec_id`.
      Código ya en el preview (bff75ed): eventos y aprendizaje quedan ENCENDIDOS desde ahora.
- [ ] **LIVE-VERIFY de Pedro (preview)**: (d) resultado → "Más audaz" → nueva versión con chip "Versión: Audaz", herramienta
      igual a la que veías, historial con la etiqueta; refinar sobre ella sigue siendo audaz. (e) tras la 0066: copiar 2
      prompts de DiDi Card → generar otro de la misma marca → línea "HÜE se apoyó en N prompts…"; pedir 3 versiones → la
      siguiente generación trae la preferencia; en la BD `prisma_eventos` con copiado/abierto/variante/refinado.

## ✅ 2026-09-03 — LIVE REFRESH: la plataforma se refresca sola al cambiar estado/asignación (SHIPPEADO: main 62bb720 pusheado · migración 0062 APLICADA)
Pedro: "que nadie tenga que recargar para ver un cambio de estado o una tarea nueva asignada". Diseño: Realtime
**Broadcast desde la BD** (trigger por SENTENCIA en `ideas` + `idea_assignments` → `realtime.send` a un canal privado
POR PERSONA `greenlight:user:<profile_id>`), NO Postgres Changes (exigiría SELECT de `authenticated` sobre ideas y
reabriría el candado 0056). La policy de `realtime.messages` sólo compara `realtime.topic()` con `auth.uid()` — no toca
produccion. Navegador: `LiveRefresh` (layout) escucha su canal → debounce 400ms → `router.refresh()`; fallback al volver
a la pestaña (>15s) y al reconectar el socket. `Board` y la campana adoptan las props nuevas (antes `useState(initial)`
se quedaba viejo). Excepción ACOTADA en check-isolation para `realtime.send/topic` + policy `greenlight_*`.
Verificado: test-db 397/397 (fan-out real con `realtime.send` simulado: equipo activo + cuenta del cliente dueño; ajeno
y dados de baja NO; sin cambio real → 0 avisos; 2 asignaciones en 1 sentencia → 1 aviso), isolation, lint, tsc, build.
- [x] **SHIP** — `node scripts/migrate.mjs` (0062 ok) + `git push origin main` (6db13b3..62bb720). Pedro: "ship it" 2026-09-03.
- [x] **Post-ship**: Realtime del proyecto arrancado por primera vez (0 particiones → 5); smoke `realtime.send` inserta. Vercel Ready.
- [ ] **LIVE-VERIFY de Pedro** (el socket NO se puede probar en local: login apagado → sin sesión → sin suscripción):
      dos navegadores/personas; A mueve una tarea a "En revisión" o asigna a B → en B el tablero / mi-trabajo / la
      campana cambian solos en ~1s sin recargar; un texto a medio escribir en una tarea NO se pierde. Si no refresca:
      Supabase → Realtime → Settings → confirmar que el proyecto tiene Realtime encendido (default sí).

## 🟢 2026-09-03 — "Enviar a cliente" no desaparece al confirmar un cambio (código en main, SIN push · sin migración)
Pedro: confirmar un cambio del cliente borraba la barra "Enviar a cliente". Causa: la cancha del lead se medía por
cambios SIN RESOLVER; confirmar el último la vaciaba. Fix: se mide por cambios ENVIADOS esta ronda (resueltos o no),
en page.tsx (barra) y lib/cambios-pendientes (ocultar al especialista) — misma regla en ambas. Termina al enviar/reasignar.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro**: cliente pide cambios → como lead, confirmar TODOS los cambios en el panel → la barra
      "Enviar a cliente / Reasignar" SIGUE ahí → enviar cierra la ronda; y el especialista no ve la tarea hasta que se
      envíe/reasigne (no reaparece al confirmar el último).

## 🟢 2026-09-03 — Control de Cambios: el lead confirma desde el panel (código en main, SIN push · sin migración)
Pedro: confirmar sólo salía en el hover. Causa: `borrador`(=under_review) escondía el botón Confirmar Y compactaba
el cambio atendido. Fix: Confirmar visible para no-cerrados (salvo borrador OPEN); lo atendido sale expandido; header
y botón H.Ü.E usan `soloBorrador`. Render-check 6/6.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro**: en una tarea devuelta a revisión con un cambio "Atendido · por confirmar", el panel
      Control de Cambios muestra la tarjeta expandida con el botón "Confirmar" (sin pasar el ratón); confirmar la cierra;
      un borrador nuevo (sin enviar) sigue diciendo "sólo los ves tú" y sin Confirmar.

## 🟢 2026-09-03 — Portal Fase 2: drill-down por MARCA (código en main, SIN push · sin migración)
Marca→briefs→tarea. Marca=filtro (un brief abarca ambas; aparece bajo las dos con sus tareas de esa marca).
Auto-salto de niveles de 1 item. Back-nav. cargarPortal expone `marcas` + `marcaId` por tarea. Render-check 11/11.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro** (portal = cliente, no visible en local): entrar → grid de marcas (Card/Préstamos con
      #briefs); click marca → briefs de esa marca con conteos por estado + desplegable de tareas; click brief → la vista
      con las 3 pestañas filtrada a la marca; back-nav funciona; con 1 sola marca se salta directo a sus briefs; en móvil OK.

## 🟢 2026-09-03 — Portal: tarea sacada de Greenlit sale del portal (código en main, SIN push · sin migración)
Pedro: aprobada→Greenlit→admin la mueve a producción interna → reaparecía como "activa". Causa: el portal filtraba por
`published_at`, no por el estado ACTUAL. Fix: ESTADOS_PORTAL (published/in_corrections/delivered) en cargarPortal Y
cargarTareaPortal (link directo). Vuelve a producción interna → fuera del portal; re-publicada → reaparece.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro**: aprobar una tarea (Greenlit) → como admin/master moverla fuera de Greenlit a
      "En progreso" → en el portal del cliente DESAPARECE (no queda como activa); re-publicarla → reaparece por revisar.

## 🟢 2026-09-03 — H.Ü.E revisa ortografía en CADA envío a revisión + 3ª puerta gateada (código en main, SIN push · sin migración)
Pedro: al devolver a revisión tras corregir, H.Ü.E no revisaba. Causa: colgaba sólo del verbo submit_review; `devolver`
(in_corrections→under_review) se lo saltaba. Fix: ortografia + gate de cortinilla en submit_review Y devolver.
`faltaCortinilla` centralizado en lib/cortinilla → gatea las 3 puertas (submit, drag/moveTask, devolver).
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro**: tarea devuelta por el lead → especialista corrige → "Devolver a revisión" → H.Ü.E
      abre el diálogo de ortografía si hay faltas (igual que en el 1er envío); sin cortinilla, "Devolver a revisión"
      también se bloquea.

## 🟢 2026-09-03 — Portal Fase 1: 3 pestañas + listas de tarjetas (código en main, SIN push · sin migración)
Acordado con Pedro: por fases, marca-como-filtro. Activas = flujo de revisión; En revisión / Aprobadas = tableros
de tarjetas (?vista=) que abren la tarea (?tarea=). Fuente única de cubetas en lib/portal-bucket. Render-check 13/13.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro** (portal = cliente, no visible en local): las 3 pestañas; En revisión / Aprobadas
      muestran tarjetas; clic en una card abre la tarea completa; volver con la pestaña; Activas sigue siendo el
      flujo de revisión con flechas; en móvil el nav no se rompe.
- [ ] **FASE 2** (acordada, pendiente): nivel de MARCA como entrada — cards por marca (Card/Préstamos) con conteo
      de briefs → briefs del brand (filtrados a las tareas de esa marca) → la tarea. Marca = FILTRO sobre tareas
      (los briefs abarcan ambas marcas, no son dueños de una). Auto-saltar niveles de un solo item.

## 🟢 2026-09-03 — Cortinilla de cierre (legales) obligatoria para mandar a revisión (código en main, SIN push · sin migración)
Pedro: no se puede mandar a revisión sin legales. `requiereCortinilla(plantilla)` (guion/estatico sí, copies no).
Gate en servidor + las DOS puertas a under_review (botón submitForReview + drag/moveTask) + bloqueo en la UI.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro**: en un video/estático SIN legal, "Mandar a revisión" → bloqueado con "Agrega la
      cortinilla de cierre (legales)…" (botón y arrastre al carril "En revisión"); con legal (snippet o texto libre)
      → pasa normal; una tarea de COPIES se manda sin legal (no lleva cortinilla).

## 🟢 2026-09-03 — Portal: pestañas Activas / Aprobadas (código en main, SIN push · sin migración)
Pedro: una tarea aprobada se quedaba en la lista abierta. El filtro "Aprobadas" YA existía pero escondido en un popover
con default "Todas". Fix: dos pestañas visibles (Activas / Aprobadas) en el nav del portal, default Activas → la aprobada
sale del flujo. Toast de aprobar lo dice. Un link a una tarea ya aprobada abre en Aprobadas.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro** (portal = rol cliente, no visible en local con login apagado): como cliente, aprobar una
      tarea → desaparece de "Activas" y aparece en "Aprobadas" (con toast); el contador de cada pestaña cuadra; un enlace
      directo a una tarea aprobada abre en la pestaña Aprobadas; en móvil el nav sigue sin romperse (scroll horizontal ok).

## 🟢 2026-09-02 (noche 4) — Portal: el cliente ve sus cambios "En proceso" (código en main, SIN push · sin migración)
Commit del feat(portal). Tercer bucket `enProceso` (ronda!=null, resolved_at null) en portal-data → contexto cliente →
PanelControlCambios (grupo "En proceso", gris neutro). El panel ahora sale durante in_corrections.
- [ ] **SHIP** (necesita "ship it"; sólo `git push origin main`, sin migración).
- [ ] **LIVE-VERIFY de Pedro** (portal = rol cliente, no visible en local con login apagado): como cliente, "Pedir cambios"
      → el Control de Cambios muestra "En proceso" con lo que pediste (read-only, sin Quitar); al cerrar el equipo la ronda,
      pasan a "Aplicado"; el conteo del panel los incluye.

## ✅ 2026-09-02 (noche 3) — 3 features del reap de funcionalidad — SHIPPEADO + LIVE (main f8e9767, Vercel Ready)
Commit 689dc93. Pedro pidió construir 1, 2 y 3b; 3 (auto-link a clientes) se deja como está; 3a ya existía.
- [x] **1. Crear cliente en la app**: `crearCliente` (Admin › Clientes, sección "Empresas cliente", alta inline);
      tarjeta "Nuevo cliente" de /clientes → `/admin?tab=clientes` (sólo admin); admin-shell honra `?tab=`.
- [x] **2. Buscador global**: `buscar()` acotado por identidad + `SearchBox` (debounce, dropdown, teclado);
      oculto para el cliente. `slugify` extraído a `lib/slug`.
- [x] **3b. Invitación manual al equipo**: `enviarInvitacion` + botón de sobre por persona en Equipo (sin envío
      automático al dar de alta, decisión de Pedro).
- [x] **3a. Aviso al admin en solicitud de acceso**: ya lo hacía `solicitarAcceso` (in-app + email a admin/master
      activos). Verificado por lectura de código; sin cambios.
- [x] **SHIP** (2026-09-02 noche, "ship it"): push a main → deploy Production `dpl_G6E7Ks…` Ready, alias runna-greenlight.
      Verificado por el commit status de Vercel en GitHub (f8e9767 → success → esa deployment). CI (test) verde. Sin migración.
- [ ] **LIVE-VERIFY de Pedro (sesión autenticada, no visible en local con login apagado)**: Admin › Clientes crea
      una empresa (aparece en la lista y en /clientes, su slug es la URL); el botón de sobre en Equipo manda el
      correo (deshabilitado sin email); el buscador como lead sólo trae sus tracks, como especialista sólo lo suyo;
      un cliente NO ve el buscador en su portal.

## ✅ 2026-09-02 (noche) — REAP PRE-LANZAMIENTO (deep, repo entero) — SHIPPEADO + LIVE (main 977d7cf · 0061 aplicada)
6 agentes (invariantes · seguridad · salud/perf · a11y/UX · funcionalidad · tech-scout) + verificación propia.
2 críticos + 11 serios + ~25 mejoras arreglados. Gates: tsc 0 · lint 0 · lib 473 · db 377 · import 81 · sync 44 · build OK.
Llave pública re-probada en prod: 401 en todas las tablas y en `brief_estado`.
- [x] C1 un solo pool de asignación (`puedeSerAsignado` en lib/roles) en builder, sync, crearBrief e import-lote.
- [x] C2 "Recibe emails" resuelto desde el roster también para avisos por rol (profiles.notify_email era huérfana).
- [x] Baja de equipo propaga `active` al profile · proxy cierra sesión sin perfil/inactiva · portal cierra cliente revocado.
- [x] provision sin comodines · extraerGuion con identidad + tope · knownRows/getSyncMode con gate · roster sólo a quien asigna.
- [x] notif-email verifica sus updates + reclama `sending` atascados · email del cliente apunta al portal (ready_for_review).
- [x] Bundle excluye al especialista las tareas con cambios del cliente (`lib/cambios-pendientes`, compartido con tablero y Mi Trabajo).
- [x] Sync: filas "actualizadas" ya no se ofrecen (no había camino de update y decía éxito) · aterrizaje por rol en `/`.
- [x] Cabeceras de seguridad · noindex/robots · topes de texto · cerca `<peticion>` en validarCambios · scope en aplicarOrtografia ·
      tarea 404 si no es del cliente de la URL · toast si H.Ü.E no revisó · Slack apagado · verde sólo Aprobado (`--status-completed` → teal) ·
      loading ×6 · error.tsx raíz · phosphor→lucide · shadcn a devDeps · listarEquipo acotado · PreviewSlide muerto fuera · a11y (teclado, labels, confirm, 44px).
- [x] **SHIP** (2026-09-02 noche, "ship it" de Pedro): push → 0061 aplicada y verificada → merge `reap/asignar-rpc` → hotfix
      `/robots.txt` público (977d7cf). Prod: 200, cabeceras, robots Disallow, llave pública 401.
- [ ] **LIVE-VERIFY de Pedro (sesión autenticada)**: como lead, asignarse a sí mismo → SIN aviso "se te asignó"; dar de baja a
      alguien en Equipo → ya no entra; apagar "Recibe emails" como lead → no llegan correos de revisión; el builder de briefs ofrece
      a un especialista multi-track en ambos tracks y a un admin como lead.
- [ ] **Decisiones de Pedro** (no se tocó): crear clientes en la app (el botón dice "desde Admin" y Admin no lo tiene) · sheet por cliente
      (fallback hardcodeado a DiDi si falta SHEETS_SCRIPT_URL; prod lo tiene) · buscador global (stub en todas las páginas, portal incluido) ·
      "reenviar mi link" para clientes / invitación por correo al equipo · Papelera sólo master (admin borra pero no deshace) · [HECHO 2026-09-02] el cliente ya ve su lista de cambios "En proceso" tras "Pedir cambios" · rate limit por identidad en acciones de H.Ü.E + tope de gasto en la consola de Anthropic ·
      camino de UPDATE para filas del sheet que cambiaron.
- [ ] Deuda menor anotada: hex duplicados (#2d2b55/#d9d2f0, #00e676 fuera de var) · empty states ad-hoc en board/briefs · setup-storage no
      reconcilia buckets existentes · AUTH_ENABLED assert atado a VERCEL_ENV · CSP de scripts (nonces) · copy del tablero vacío para especialista.

## ✅ 2026-08-31 → 09-01 — Reap pre-launch · CANDADO RLS · Papelera · flujo (SHIPPEADO + LIVE)
18 commits · migraciones 0056–0059 aplicadas · gates: actions 21 · isolation 58 · lib 458 · db 346 · lint 0 err · build OK.
- [x] Reap de invariantes (repo entero, 5 agentes): colapsado el fork de renderers de DIÁLOGO; los
      cambios del cliente refrescan las superficies internas; gates de correcciones derivados del
      allowlist; `setLeads` muerto eliminado; a11y (Cerrar/toasts/tooltip/emojis→Lucide).
- [x] **0056 candado RLS** + `AUTH_ENABLED` que ruge + `profiles.active` aplicado de verdad + test de CI.
- [x] **0057 Papelera 30d** (sellar la raíz, purga perezosa, UI master-only) + sync que la respeta.
- [x] Hotfix 500 `"use server"` + **guard `check-server-actions.mjs`** en `npm test`.
- [x] Admin/master pueden ser LEAD · **0058** brief Greenlit (7 días, derivado) · correo de tarea propia.
- [x] **0059** `lead_tracks`→`tracks`: multi-track para especialistas + Workload por persona con pastillas.
- [x] Avisos → a la TAREA, clic = leído, tarea congelada en revisión, vuelta al tablero al mandar.

### Review — lo que queda (NADA bloquea el lanzamiento salvo el punto 1)
- [ ] **1. Paso de pruebas de Pedro** (la única puerta): Fases 2/3/4 · borrador de correcciones ·
      congelado en revisión (**necesita cuenta `creative`**) · correo de tarea propia (**necesita una
      SEGUNDA persona**: todo camino de aviso excluye al actor) · brief Greenlit y su vuelta al reabrir ·
      avisos · formato del diálogo en el portal · cliente revocado.
- [x] **2. Paso B del Workload** (2026-09-01, código puro, SIN deploy): pastilla de carga clicable → despliega
      inline las tareas de la persona en ese estado, cada una enlaza a `/{slug}/tareas/{id}`. El scope por track
      de quien mira se aplica a la TAREA (`idea.track ∈ tracks`, espeja `visibleParaRol`) → conteos + lista + total
      + por-cliente heredan el filtro; `count` se DERIVA de la lista. Cerró una fuga de CONTEO pre-existente (los
      conteos NO estaban acotados por track, sólo la lista de miembros). Lógica pura en `src/lib/workload.ts`
      (partida de `performance/data.ts`, patrón bundle.ts) con 12 tests incl. falso-positivo multi-track. Quité el
      acumulador muerto `porTrack`. Gates VERDES: tsc·eslint·lib 470·db 346·sync 44·isolation 58·actions 21·build.
      ⏳ LIVE-VERIFY (Pedro, sesión autenticada): abrir Performance→Workload como lead de UN track → una pastilla
      abre sólo tareas de SU track (nada del otro equipo aunque la persona sea multi-track); como admin/master ve
      todo; el enlace abre la tarea correcta; teclado (Tab→Enter abre/cierra, foco visible).
- [~] **3. Perf** (deuda conocida, no bloquea):
      - [x] **N+1 de `sync/import.ts`** (2026-09-02 pm, commit ee673da, LIVE): lotes → 12 consultas fijas por
            run (5 filas = 40 filas). Write-path en `src/lib/import-lote.ts` + test con base falsa (70 casos, en `npm test`).
      - [x] **Cap de `bundle-data.ts`** (2026-09-02 pm, commits cc1a3c5+842fa70, LIVE): migración **0060** vista
            `brief_estado` + `cargarBundles` en 2 fases. Migración aplicada y mergeado a main el 2026-09-02.
      - [x] **`cargarWorkload`: lecturas completas ACOTADAS** (2026-09-02): `idea_assignments` y `briefs` ya no
            se traen enteras (crecían con el histórico → truncación silenciosa al tope de PostgREST). Ahora patrón
            de 2 fases acotado al working set activo, igual que `cargarEvaluacion`. Resultado IDÉNTICO (perf pura).
            Gates verdes, sin migración.
- [~] **4. Dependabot + a11y** (parcial):
      - [x] **3 PRs SEGUROS aplicados** (2026-09-02, commit 64f2e50, cerrados a favor del commit — bases rancias,
            no merge ciego): grupo npm minor/patch (11 paquetes) + actions checkout/setup-node v7. Lock regenerado
            sobre main (guard `check-server-actions` intacto). npm audit 7→4 vulns. Gates verdes, sin migración.
      - [x] **Majors resueltos** (2026-09-02 pm, commit 6424531, LIVE): TS 7 rompe `npm run lint` (typescript-eslint
            rechaza 7.0) → **TypeScript 6.0.3**; **@types/node 24** (el del runtime). dependabot.yml ignora esos majors.
            PRs #4/#5 cerrados.
      - [x] **`npm audit fix`** (2026-09-02): 4 vulns transitivas → **0** (sólo lock, no-major). Commit e717129.
      - [~] **pulido a11y** (2026-09-02, parcial):
            - [x] `CommandDialog`/`command.tsx` MUERTO eliminado + dep `cmdk` quitada (−1 dependencia).
            - [x] `autoFocus` en el primer campo del request-form del portal.
            - [x] tap targets SEGUROS a 44px: CTAs de PortalAcciones (Aprobar/Pedir cambios/confirm) + chips
                  «Ver campo»/«Quitar» del panel de cambios (estaban ~24px, borde de AA → ahora min-h-9).
            - [x] **PortalNav a 44px (AAA)** (2026-09-02 pm, commit 97c597a, LIVE): controles y filas de popover
                  ≥44px; offset sticky MEDIDO (`--portal-nav-h`) en vez de `top-[7.5rem]`. Verificado desktop + móvil 375.
                  Nota pre-existente: en móvil las flechas quedan fuera de pantalla (fila con scroll horizontal).
            - [ ] nota Paso B: las pastillas del Workload y su lista quedan <44px en desktop (superficie interna, AA ok).
            - [ ] nota: el panel de cambios INTERNO (agency, desktop) tiene los mismos chips — bump opcional si se usa en móvil.
- [ ] **5. Decisión abierta**: hoy "borrador" = sólo `under_review`. Si el lead fija un cambio con la
      tarea EN PROGRESO, el especialista lo ve al instante (feedback deliberado). Pedro puede querer que
      NADA se vea hasta "Mandar cambios" — es un cambio de una línea.
- [ ] **6. No construir** (recomendación explícita): ajustes de notificación dentro del portal del
      cliente. Tiene UN evento, default ON; una pantalla de ajustes sólo da un switch para romperlo.


## ✅ 2026-08-27 — Read-time REAL: contar sólo lo hablado + 200 pal/min (SHIPPEADO + LIVE)
Pedro: los videos salían CORTOS — un guión "de 32s" leído relajado dura ~20s. El modelo
read-time sobre-estimaba por 2 razones: contaba etiquetas "(Actriz 1)"/negrita "**" (~13%
de tokens en prod) y asumía 150 pal/min (muy lento). Con el objetivo ya bajo, el video salía corto.
- [x] `soloHablado()` + `PALABRAS_POR_MINUTO=200`; `readTimeS = ceil(palabras habladas × 3/10)` (plantilla.ts).
- [x] Migración **0055**: trigger `set_plano_read_time` replica EXACTO + recalcula filas existentes.
- [x] hue-writer: prompt/feedback a 200 pal/min y "sin contar (Quién)". Tests: contract TS↔SQL con casos de etiqueta.
- [x] Gates VERDES: tsc 0 · lib 427 · db 319 (PGlite aplica 0055 y verifica el contrato).
- [x] Validado con datos reales: guión de prod 30s→19s (== la queja); a futuro ~55% más palabras → llena el tiempo.
- [x] **SHIPPEADO 2026-08-27**: migración 0055 aplicada (verificado: trigger vivo, filas recalculadas 49→33s / 30→19s) + código push `d3f36f7..9ea8b02` (Vercel auto-deploy). Ref ybbrpqzbedaxsmotgtkh (S.P.A.M compartido).

## 🟡 2026-08-27 — HÜE apunta al MEDIO del rango de duración (no al borde)
Problema (Pedro): los guiones fallan por tiempo; HÜE los deja pegados al tope (30-40 → sale a ~40).
Objetivo: HÜE deja SIEMPRE colchón bajo el tope. Rango ancho → centro (30-40 → 35).
Valor único → 4s menos + el número es TOPE DURO (30 → apunta a 26, jamás pasa de 30).
Regla unificada: objetivo = tope − max(4, mitad del rango); budget = objetivo − 2s legal.
- [x] `presupuestoDialogoS` (src/lib/plantilla.ts) + const `COLCHON_MIN_S=4`.
- [x] Comentarios doc (plantilla.ts + hue-writer.ts) + tests (test-lib.mjs) a semántica de colchón.
- [x] Gates VERDES: tsc 0 · eslint 0 · lib 421 pass. (Cambio 100% código, sin migración.)
- [x] Log lesson. ⏳ Falta: OK de Pedro + deploy (push, sin migración).

## 🔒 2026-08-27 (tarde) — REAP pre-launch: 16 hallazgos de paridad ARREGLADOS + deploy
Gates VERDES: tsc·eslint(0)·lib 417·db 318·sync 44·build. Sin migración (todo código).
- **C1 escalada de privilegios**: `moveTask` + menú/arrastre del tablero dejaban a un creativo auto-aprobar/publicar/
  entregar (rpc_move_task sólo checa rol en transiciones ilegales). FIX: `transicionRequiereLead` (allowlist doer)
  compartida por server + UI (menú Mover + droppable).
- **C2/C3 fuga cross-tenant**: `/clientes` y `/{slug}/sync` sin guard. FIX: guard por página + **client tether en el
  middleware** (un cliente sólo su `/{slug}/portal`; cualquier otra ruta lo regresa). El guard portal-a-portal ya estaba vivo.
- **C4/S3/S4/I1 multi-track (mi feature, audit incompleto)**: Workload, lista Briefs (filtroBundle), Entregas (cargarArchivo),
  guardarBrief usaban el track HOME → un lead veía el otro equipo. FIX: todos usan el grant efectivo (member.tracks/tracksVisibles).
- **C5/C6 render**: rangosLocutor ahora también bolea cues con dos puntos; legal-lectura envuelve el pretty en TextoRico.
- **S1** importRows con gate lead-track (paridad con crearBrief). **S2** 5 loaders de admin con `canAdmin`. **I2** scope en
  marcarVeredictoIgnorado. **I4** setLeads valida rol. **S5/I3** Mi Trabajo: correcciones/revisión ABREN la tarea (no botón
  inline divergente; ya no se aprueba con correcciones abiertas desde la lista).
- Tests nuevos: transicionRequiereLead, filtroBundle (incl. falso-positivo lead multi-track ve AMBOS), rangosLocutor colon.
- ⏳ LIVE-VERIFY: creative NO puede arrastrar a completed/published; cliente sólo su portal (probar /clientes, /otro/portal,
  /slug/sync → redirige/deniega); lead multi-track ve ambos equipos en Workload/Briefs/Entregas; legal con `**` sale en negrita.
- Cosmético diferido: WorkloadBoard aún pinta el header del track vacío para un lead de un solo track (sin fuga de datos).


## 🔵 2026-08-27 (tarde) — fixes UI + workflow cambios-cliente
- ✅ Sidebar ya NO auto-colapsa la sección del cliente al ir a Mi Trabajo (queda desplegada; colapso manual respetado).
- ✅ Pill "Esperando revisión" → ámbar (status-warning) + dot, antes gris casi invisible.
- ✅ Verificado: la negrita del diálogo (marca `**` + locutor "(…)") sobrevive el flujo (render la recomputa; writers preservan el formato).
- ✅ **HECHO + TESTEADO (SIN deploy) — #1 workflow cambios-cliente + warning Sin lead.** Gates: tsc·eslint·lib 398·
  db 318 (mig 0054 aplica)·sync 44. Falta: revisión de Pedro + deploy (mig 0054 + push). Live-verify: cliente pide
  cambios → sólo el lead la ve; banner "Cambios del cliente" (Enviar a cliente / Reasignar); reasignar la manda al esp;
  reenviar publica directo; tablero muestra "Sin lead" en tareas con esp sin lead + banner agregado.
- 🔨 ~~EN CURSO~~ (detalle de diseño, ya construido) — #1 workflow: cambios del CLIENTE van SÓLO al lead (sin columna-flag):
  - Señal `clientChangesPending` = tarea en `in_corrections` CON client_change enviados sin resolver (ronda not null,
    resolved_at null). Se computa en app (query), NO en el view (sin migración de view).
  - VISIBILIDAD: el especialista NO ve tareas `in_corrections + clientChangesPending` en Mi Trabajo/tablero hasta que
    se reasigne (pasa a in_progress). Lead/admin sí las ve.
  - ACCIONES del lead en esa tarea (in_corrections ya es EDITABLE por el lead → "hacer los cambios yo" = editar inline):
    · "Enviar a cliente" → RPC nueva `rpc_lead_reenvia_cliente`: resuelve los client_change + mueve in_corrections→
      published (override de lead con motivo claro, NO "fuera de flujo" ciego). = lead hizo los cambios, reenvía directo.
    · "Reasignar a especialista" → server action: asignarTarea(lead+esp) + rpc_task_start (in_corrections→in_progress) →
      el especialista lo trabaja normal → revisión → lead aprueba/envía. (notify_on_assignment le avisa al esp.)
  - task-actions: in_corrections + clientChangesPending → LEAD [Enviar a cliente, Reasignar]; ESP []. Sin client_change
    (cambios del lead) → ESP [Retomar] (igual que hoy).
  - MIGRACIÓN 0054 = SÓLO `rpc_lead_reenvia_cliente` (chica). Resto es TS.
  - FOLDED-IN: warning "Sin lead" (no bloqueante) para leads/admin en el tablero — chip "Sin lead" en tarjetas con
    especialistas pero sin es_lead (board_tasks.leads vacío) + banner agregado "N tareas sin responsable de equipo".
  - Tests: PGlite (rpc_lead_reenvia_cliente resuelve+publica; reasignar mueve a in_progress) + lib (task-actions branch).
- ⏳ ~~PRÓXIMO~~ (diseño previo, reemplazado por lo de arriba): cambios del CLIENTE van SÓLO al lead responsable (Pedro confirmó):
  cliente pide cambios → tarea a "En correcciones" en la cancha del LEAD; el especialista NO la ve (fuera de su Mi
  Trabajo/tablero) hasta que se le reasigne. El lead decide: (a) "Hacer los cambios yo" → lead es el doer → in_progress
  → edita → envía al cliente DIRECTO (sin ronda de revisión); (b) "Reasignar a especialista" → el especialista la trabaja
  → loop normal de revisión. Necesita: migración (señal clientChangesPending / lead-es-doer), TaskContext nuevo,
  filtro de visibilidad en Mi Trabajo + tablero, UI de 2 botones del lead, ruta lead-doer→enviar-cliente, tests.
- 🟡 EVALUANDO (Pedro preguntó, NO construir aún): warning que recuerde a leads+ asignar un LEAD a tareas sin lead
  antes de que se trabajen (hoy sólo se checa "sin responsable"=sin nadie; no distingue "sin lead").

## 🔴 2026-08-27 — Tablero locks + H.Ü.E tiempo + multi-track de leads (Pedro, deploy juntos)
✅ LOS 3 CONSTRUIDOS + VERIFICADOS. Gates VERDES: tsc·eslint(0)·test:lib 388·test:db 310·test:sync 44. Mig 0052 SIN aplicar.
⏳ Falta: deploy junto (push main + aplicar mig 0052) — Pedro dijo "deploy everything together" (autorizado).
✅ FOLLOW-UP HECHO (mig 0053): `fan_out_task_notification` ahora empata `my_track` por track HOME **o** grant
   (`new.track = any(lead_tracks)`) → un lead multi-track recibe avisos de AMBOS tracks. (rebasado sobre 0051, no 0050.)
✅ 2026-08-27 fixes B: Mi Trabajo "Retomar" abre la tarea (router.push, gated enCorrecciones); portal del cliente
   pinta el locutor "(Actriz 1)" en negrita POR RANGO (rangosLocutor+unirRangos en CampoLectura) sin romper offsets.
⏳ LIVE-VERIFY post-ship: en el tablero, asignar Lead+Especialistas respeta rol+track; H.Ü.E de una tarea 30-40s cabe
   en tiempo (barra ≤ cap, legal=+2s); un lead con grant de ambos tracks ve/asigna en los dos.
- **[A] Tablero asignación = MISMAS locks que el task section** ✅ HECHO+VERIFICADO (tsc/eslint/tests verdes, sin deploy):
  el picker del tablero era lista plana por `setAssignees` (0 validación → todos Especialista). Ahora Lead(rol `lead`)
  + Especialistas(rol `creative`) del track de la tarea, vía `asignarTarea` (re-valida rol+track+activo en server).
  `setAssignees` ELIMINADO. Sólo lead+ asignan (canAssign, ambas capas). — board.tsx, tablero/page.tsx, tablero/actions.ts.
- **[B] H.Ü.E respeta la duración** (bug: cap 30-40s → generó 48s → +legales=60):
  - Legal = SIEMPRE 2s (regla dura). `LEGAL_SECONDS=2` en plantilla.ts; page.tsx cortinillaS = tiene-legal?2:0 (antes readTimeS del texto → 12s).
  - Presupuesto de diálogo del writer = targetSec − 2 (reserva la cortinilla). + GUARD determinista: mide read-time del guión generado; si excede, retry correctivo (máx 2) que le da el sobrante exacto y le pide recortar. (prompt-plus-deterministic-guard)
- **[C] Multi-track de leads** (sólo rol `lead`; Pedro eligió "selectable"): mig `track_members.lead_tracks track[]` (null=usa track home).
  Identity computa `member.tracks` (lead: lead_tracks ?? [track]; creative: [track]; admin/master: global). Consumers→`tracks`:
  assertCanActOnTask, visibleParaRol (tablero), tracksVisibles (roles), briefs/nuevo. + soy.tracks. + Equipo admin: multi-select de tracks por lead (setLeadTracks, guard canAdmin).
- Deploy: push main (Vercel) + aplicar migración al ref de Greenlight. Test local ANTES.



## 🔔 Fase 3b (cliente) + backlog 1-5 — CONSTRUIDO + TESTEADO, migración 0051 SIN aplicar
Gates VERDES: tsc·eslint(0 err)·test:lib 380·test:db 310·test:sync 44·build. 21 archivos + mig 0051.
- **Fase 3b — notificaciones al CLIENTE** (mig 0051, SIN aplicar): antes el cliente NO recibía NADA al mandarle
  una pieza. Ahora `ready_for_review` al publicar → avisa a los perfiles cliente del cliente, título de cara al
  cliente + URL del PORTAL (bloque aparte del loop interno). Pref sembrada (existentes + trigger nuevos). Tests:
  publicar avisa al cliente, URL al portal, el cliente NO recibe el task_published interno. **UI de toggle en el
  portal: DIFERIDA** (el cliente sólo tiene 1 evento, default ON razonable; falta superficie de settings en el portal).
- **[1] Perf editor**: `Campo`+`CampoDoc` memoizados (cascarón delgado lee contexto → cuerpo memo con props estables);
  teclear re-renderiza SÓLO el campo editado. + touch target del pin de corrección ≥24px.
- **[2] a11y**: `FaltantesDialog`→`<Dialog>` (focus trap/Esc/restore) + labels de email + tope bulk; skip-to-content;
  h1 del portal `sr-only` en móvil; touch targets (icon-xs, X de referencia); aria-expanded en DiffTarea; label del
  input file KB; confirmar borrado de doc KB.
- **[3] Func**: "Ver campo" del legal ya no no-op (data-campo-key en cortinilla + legal-lectura) + mueve el foco;
  empty state de KB docs; tope "Agregar varias" del brief.
- **[4] Perf minor**: `firmarLote` (page.tsx, N signed-URLs → 1 batch); admin tabs con next/dynamic; `moveTask` 1 query
  (board_tasks.client_slug). `/clientes` NO se tocó (el layout ya fuerza dynamic → revalidate sería config muerta).
- **[5] DB minors** (en mig 0051): política de lectura en notification_deliveries (era deny-all); trigger de limpieza
  + CHECK en field_edits. `SnippetKind` += selling_point (código). CHECK de scope en snippets: DEJADO FUERA (las
  pruebas insertan snippets no-conformes → algún camino de creación no cumple el invariante; normalizar primero).
- **⏳ LIVE-VERIFY post-ship**: publicar una tarea → el cliente recibe el aviso (email) con link al portal; typing
  fluido en el editor; "Ver campo" del legal salta+enfoca; el brief dialog atrapa el foco.
- **Follow-ups**: UI de prefs en el portal (cliente); mover `reseed` a su propio contexto (elimina hasta el cascarón);
  normalizar caminos de creación de snippets → luego el CHECK de scope; changes_resolved como evento cliente distinto.



## 🔔 Preferencias de notificación por persona (0050) — CONSTRUIDO + TESTEADO, migración SIN aplicar
Cada quien decide QUÉ le llega por correo (por evento) + con qué SCOPE. La campana (in-app) sigue amplia
dentro del scope; el email es el canal curado. Arregla el firehose (un lead recibía TODA la actividad de todos
los tracks) y añade el aviso "se te asignó una tarea" (no existía).
- **Migración 0050** (`..._0050_notification_prefs.sql`, SIN aplicar): `notification_prefs`(profile×evento→email/slack) +
  `profiles.notify_scope`/`notify_watch_all` + seed de defaults por rol (existentes) + trigger AFTER INSERT que siembra
  a los NUEVOS (una vez, sin clobber en re-login) + trigger `task_assigned` en idea_assignments + `fan_out` scope-aware
  (lead→su track) + pata `watch_all` (opt-in del firehose).
- **Capa de envío**: `decisionEmail` (puro) + `notif-email` leen la pref por-evento; MANDA sobre el default del catálogo.
- **UI**: matriz en Mi perfil (`perfil-tab`): selector de Alcance (lead/admin), toggle "avísame de cada movimiento",
  switches de email por evento. Actions: `cargarMisPrefs`/`guardarPrefEvento`/`guardarNotifScope`/`guardarWatchAll`.
- **Defaults email**: admin=off (opt-in; la campana ya le muestra todo) · lead=submitted/changes/approved/published/brief ·
  especialista=task_assigned+changes. Scope: admin=all, lead=my_track, especialista=only_mine.
- **Tests**: test:lib 379 (eventPref MANDA), test:db 305 (task_assigned dispara, scope excluye otro track, watch_all recibe).
  tsc·eslint·build VERDES. **Migración 0050 NO aplicada** → ship = `npm run migrate` (pin ybbrpqzbedaxsmotgtkh) + push.
- **⏳ LIVE-VERIFY post-ship** (Pedro, con sesión): abrir Mi perfil como lead/especialista, cambiar toggles, confirmar que
  el correo respeta la matriz y que el lead ya no ve otros tracks.
- **Fase 3b (siguiente)**: notificaciones al CLIENTE (hoy el cliente NO recibe nada cuando le mandan una tarea a revisar) +
  sus toggles en el portal. La tabla de prefs ya es genérica (soporta clientes sin rework).



## 🌾 DEEP REAP 2026-08-26 — 6-agent audit (security · correctness · DB · perf · a11y · funcionalidad)
Baseline y post-fix VERDES: tsc · eslint (0 errores) · test:lib 375 · test:db 298 · test:sync 44 · build.
Cambios sin commitear aún (working tree) — Pedro revisa antes de push.

### ✅ ARREGLADO (Critical + Serious + quick-wins de alto valor)
- **[CRITICAL] Read/scope IDOR**: `tareas/[id]/page.tsx` + `tablero/page.tsx loadBoard` cargaban por id/cliente
  con sólo `canSee` → cualquier rol interno leía tareas de otro cliente/marca por URL + firmaba URLs del bucket
  privado. FIX: `assertCanActOnTask(id)`→notFound() + `visibleParaRol()` (creative→asignado, lead→track). ⚠️ CAMBIO
  DE COMPORTAMIENTO: el tablero ahora se ACOTA por rol (Pedro=master ve todo; Nils=lead sólo su track).
- **[SERIOUS] Fuga cross-marca de legal**: `legales-actions` guardaba client_id en filas de marca → legal de Card
  llegaba a Préstamos vía el writer. FIX: client_id=NULL en marca + `hue-writer` usa marca_id+global para legal.
- **[SERIOUS] IDORs de acción**: `validarCambios`, `aplicarSugerencia`, `referencias-*` (subir/link/quitar) sin
  `assertCanActOnTask/Row` → un lead escribía texto arbitrario / adjuntaba refs en tarea de otro track. FIX: gate en las 6.
- **[SERIOUS] Winners auto-synth no-atómico**: dos estrellados rápidos → 2 llamadas pagadas a Anthropic + lecciones
  duplicadas. FIX: reclamo atómico compare-and-set antes del modelo (espeja el camino de ediciones).
- **[SERIOUS] Edits auto-synth**: watermark sobre `generated_at` en vez de `imported_at` → ediciones no se minaban. FIX.
- **[SERIOUS] revalidatePath faltante** en 8 mutaciones estructurales (agregar/borrar plano/tema/copy, vaciarGuion,
  guardarCuota) → "guardó pero revierte al recargar". FIX: revalidate en las 8.
- **[data] Sync dedup**: `Tamaño`/`Plataforma` no dedupeados (sí `Duración`) → celda sucia → idea con 0 assets. FIX.
- **[MINOR] `revisarOrtografia`** sin scope gate; **guardrail** `sinInventar` sin NFC; **emoji regex** matcheaba
  `:100:` en `1:100:1` (borraba dígitos). FIX en los 3.
- **[a11y/func] quick wins**: confirm "Aprobar" del portal auto-enfocaba "Sí" (→ Cancelar); "Validar con H.Ü.E" daba
  veredicto falso en correcciones de legal (→ oculto, como copies); `aria-live` en el indicador de guardado (única
  afordancia de guardado); `break-words` en lectura client-facing; `not-found.tsx` de marca; quité dep sin usar
  `@dnd-kit/utilities`.

### 🔵 ESPERA "ship it" de Pedro
- **Migración 0049** (`..._greenlight_0049_scope_invariants.sql`) — repara datos de legal en prod (client_id→NULL en
  filas de marca) + CHECK scope↔ids en hue_instructions/hue_kb_documents (DB reap S1). NO aplicada.
  Ship = `npm run migrate` (pin `ybbrpqzbedaxsmotgtkh`). **Sin esto la fuga de datos VIEJOS del legal sigue** (el
  código ya no la produce, pero las filas malas existentes sólo se limpian con la migración).
- **Pre-ship (read-only)**: confirmar en prod los 4 triggers before_delete (`select tgname from pg_trigger where
  tgname like 'before_delete_%_correcciones'` → planos/estaticos/copy/tema), por si un 0046 local viejo se aplicó sin ellos.

### 📋 MENÚ diferido (deep-reap findings, no bloquean — decidir cuáles tomar)
- **Perf (heavy)**: board sin memoización (React.memo/useCallback/useMemo — re-render total al arrastrar);
  `WorkspaceProvider` re-renderiza 8 componentes por tecla (partir contexto, como ya se hizo en `correcciones/contexto`);
  lazy-load de `PegarGuion` (tabla emoji 39KB gzip carga en CADA tarea); `page.tsx` reusar `firmarLote`/`cargarRefs*`;
  `admin-shell` tabs con next/dynamic; `moveTask` usar `board_tasks.client_slug` (1 query menos).
- **a11y (medio)**: teclado no entra a la tarjeta de corrección (`campo-lectura`: `role="tooltip"` con controles +
  marks sin focus); `FaltantesDialog` (brief-builder) sin focus-trap → usar `<Dialog>`; skip-to-content; targets 20px;
  aria-expanded en DiffTarea; label en input file del KB; h1 del portal `hidden`→`sr-only` en móvil; "Ver campo" no mueve
  foco; labels en inputs de email del brief; confirmar borrado de doc KB / copy (paridad con tema).
- **Funcionalidad**: Copies NO puede adjuntar legal (CortinillaCierre no monta en DocumentoCopies); "Ver campo" del legal
  no-op (cortinilla-cierre sin `data-campo-key`); empty-state de KB docs; tope en "Agregar varias" del brief; CRUD de
  cliente top-level no existe (¿intencional?).
- **Tech-scout**: **[HIGH] rate-limit** en `portal/login solicitarAcceso` (endpoint público sin throttle → spam a admins);
  CI (.github/workflows con `npm run test` + tsc + Dependabot); (M2) política/comentario en `notification_deliveries`;
  (M3) trigger de limpieza + CHECK tabla en `field_edits`; (M4) `SnippetKind` en database.types.ts sin `selling_point`.

### ✅ BATCH 2 (2026-08-26 cont.) — rate-limit + Copies legal + top-5 perf/a11y/CI (gates VERDES, SIN pushear aún)
- **Rate-limit del portal público** (`solicitarAcceso`): por-IP (memoria) + circuit-breaker global durable (cuenta
  pending_invites recientes) + NO re-avisar a admins en re-envío del mismo correo. Cierra el vector de spam a buzones.
- **Copies legal** (decisión Pedro: SÍ): `<BloqueLegal>` (extraído de documento-guion, idea-level, editor vs Vista
  cliente anclable) montado en la rama copies de page.tsx; sugerencia determinista ahora lee headlines/descripciones de copies.
- **Perf**: WorkspaceProvider partido en 2 contextos por frecuencia (`useWorkspaceView` para hero/pestañas/detalles/
  banner/copies/correcciones → no re-render al teclear); board memoizado (memo Column/TaskCard/CardBody + tasksByStatus
  Map + handleProps estable); `PegarGuion` difiere la tabla de emojis 39KB (`await import` en el handler).
- **a11y**: la tarjeta de corrección (campo-lectura) ahora es teclado/lector accesible (role=dialog con controles,
  onFocus/onBlur en chips+marks, Escape cierra y devuelve foco).
- **CI**: `.github/workflows/ci.yml` (tsc·lint·test en PR + push a main) + `.github/dependabot.yml`. ⚠️ `test-sync.mjs`
  hace un fetch a un Google Sheet público → CI podría ponerse rojo raramente por red (follow-up: gatearlo en CI).
- **Decisión Pedro**: **Portal se queda por-CLIENTE** (un Partner ve todo lo de su cliente — intencional, NO tocar).

### 📋 QUÉ QUEDA (backlog tras batch 2, por importancia)
1. **Perf profundo**: memoizar CampoDoc/Campo + estabilizar los `onCambio` → que teclear re-renderice SÓLO el campo
   editado, no todo el subárbol del documento (el split de contexto ya frenó a los HERMANOS; falta el subárbol).
2. **a11y (medio)**: `FaltantesDialog` (brief-builder) → `<Dialog>` (focus-trap); skip-to-content; targets <24px
   (icon-xs, pin de corrección, X de referencia); aria-expanded en DiffTarea; label en input file del KB; h1 del portal
   `hidden`→`sr-only` en móvil; "Ver campo" no mueve foco; labels en emails del brief; confirmar borrado de doc KB/copy.
3. **Funcionalidad**: "Ver campo" del LEGAL no-op (falta `data-campo-key` en cortinilla-cierre/legal-lectura); tope en
   "Agregar varias" del brief; empty-state de KB docs.
4. **Perf menor**: page.tsx reusar `firmarLote`/`cargarRefs*` (N round-trips de storage); admin tabs con next/dynamic;
   `moveTask` usar `board_tasks.client_slug`; `/clientes` force-dynamic → revalidate.
5. **DB minors (ship-gated)**: M2 policy/comentario en notification_deliveries; M3 trigger+CHECK en field_edits; M4
   `SnippetKind` sin `selling_point`; CHECK de scope en snippets (tras auditar el dominio).
6. **CI hardening**: gatear el fetch de red de test-sync en CI (evitar rojos por red).

---

## 🧠 H.Ü.E HUB — selector de scope (marca/cliente) en KB + Cerebro — CONSTRUIDO + REAPEADO, SIN pushear
**Por qué:** la subida al KB y "Añadir lección" hardcodeaban `scope:"global"` (sin picker), pero el schema (0045)
y el writer YA soportan scope/client_id/marca_id. Sin picker, docs de DiDi Card y DiDi Préstamos se mezclaban.
SIN migración (columnas ya existen). Gates VERDES: tsc·eslint·**test:db 284**·test:lib 359·build.
- [x] `hue-actions.ts`: `hubTraining()` +`clientes` (clients+marcas agrupados) · `subirKb`/`crearInstruccion`
      resuelven scope vía `resolverScope`. `hue-training.tsx`: `<ScopeSelect>` reusable (Global·cliente·marca vía
      optgroup) en KBDocs (subida + badge por doc) y creación de lección. Reusa el patrón de biblioteca-tab.
- [x] **Reap Opus — CRITICAL arreglado (fuga cross-marca)**: `resolverScope` DERIVABA client_id=DiDi en docs de
      marca → el OR plano del writer (`client_id.eq.DiDi`) lo pescaba para AMBAS marcas → un doc de Card se filtraba
      a un guión de Préstamos. FIX: docs de marca guardan **client_id=NULL** (como los snippets legales por marca) →
      sólo `marca_id.eq` los pesca. **Test PGlite de aislamiento** (Card no llega a Préstamos y viceversa, +2).
      **SERIOUS**: `resolverScope` con scope marca/cliente sin id degradaba a global → ahora fail-closed (Fail).
- **Deuda (minors, no bloquean)**: síntesis dedupe por título cruza scopes (una lección de cliente podría suprimir
      una auto global homónima — raro, auto-lecciones son global) · no se puede re-scopear en EDIT (borrar+recrear;
      por diseño). Follow-on: mismo selector para estrellar Ganadores por marca (hoy vienen de Entregas, ya scopeados).

## 📄 Plantilla "Copies" (temas con cuota) — CONSTRUIDA + CLIENT-FACING (portal) — SIN pushear
**DECISIÓN de Pedro (2026-08-24): Copies ES entregable al cliente → va al portal para revisión/aprobación.**
S1 resuelto opción (b). Forma acordada: temas con cuota → el lead define temas + cuántos; el copy llena
headline+descripción, con contador X/cuota. Migración **0046** (`copies_temas` + `copies`). Reusa el patrón de
estaticos + el round-trip de correcciones de guión/estático. Gates VERDES: tsc·eslint·**test:db 282**·test:lib 359·build.
- [x] **Migración 0046**: `copies_temas` (idea_id, tema, cuota, orden) + `copies` (tema_id, headline, descripcion,
      orden). RLS explícita (2 saltos en copies: tema_id→copies_temas→idea_id), trigger+grant explícitos. PGlite-probada.
- [x] **Actions** (actions.ts): `Tabla` angosto + `TablaGuardable` (guardarCampo tabla-aware para copies, 2 saltos
      al idea_id); CRUD agregarTema/borrarTema/guardarCuota/agregarCopy/borrarCopy (gate canMoveStatus +
      assertCanActOnTask/Row, 2 saltos en assertCanActOnRow). Autoría (field_edits) NO cubre copies (Evaluación
      no puntúa copies aún — gap intencional).
- [x] **UI**: `documento-copies.tsx` (DocumentoCopies + TemaCard + CampoCopy con useAutoguardado, sin correcciones);
      contador X/cuota (verde al cumplir), stepper de cuota, add/del tema+copy con confirm. page.tsx: quitado el
      early-return "no construido" + loader de copies + branch del documento (dentro del body compartido).
- [x] **Reap fixes**: **S2** verCliente = read-only (un revisor en Vista cliente ya no borra un copy de un clic);
      **M4** cuota revierte si el server rechaza; **M7** prop vestigial quitado.
- [x] **S1 RESUELTO (b) — render de copies en el portal + round-trip de correcciones**:
      · `CorreccionTarget.tabla` + `TABLAS_VALIDAS` + `CampoLectura.tabla` ampliados con copies_temas/copies.
      · `DocumentoCopies` ahora tiene modo **lectura** (`CopiesLectura` → `CampoLectura` anclable) derivado de
        `verCliente`; reusado por el PORTAL y por la Vista cliente INTERNA (el revisor ve/gestiona los pins del
        cliente inline). CampoCopy (editor) ganó `data-campo-key` para que "Ver campo" salte también en modo editor.
      · `cargarTareaPortal` carga temas+copies; `TareaPortal` +plantilla +temas; `CuerpoDoc` ramifica a DocumentoCopies.
      · SIN migración nueva de tablas: `comments.target_tabla` es texto libre (sin FK/whitelist); el trigger de
        published_at es plantilla-agnóstico; page.tsx interno ya cargaba correcciones de cualquier target_tabla.
- [x] **Reap Opus (2 agentes, portal client-facing) — fixes aplicados**:
      · **A1 SERIO (integridad DB)**: 0046 se saltaba el trigger `before_delete` de limpieza de correcciones
        huérfanas que 0039 añadió a planos/estáticos → borrar un copy/tema dejaba pins con resolved_at=null (ronda
        no cierra, badge miente). FIX: enmendé **0046** con los 2 triggers (reusa la función genérica de 0039);
        test PGlite del borrado directo Y en cascada (+3 asserts → test:db 282).
      · **B1 SERIO (client-facing)** + **B2/B3**: Hero/DetallesTab/BottomBar ramificaban por `esEstatico` binario →
        copies salía como "Animado Video / 0 s / notas de guión". FIX: enhebrar `plantilla: Plantilla` por esos
        componentes (media="Copies", sin variante/duraciones/notas/read-time). `esEstatico` sólo donde la
        distinción es binaria (DocumentoTarea).
      · **A2/B(ii)**: "Copy N" indexaba sobre la lista filtrada → número inconsistente vs editor. FIX: índice sobre
        la lista COMPLETA en ambos modos.
      · **B6**: "Validar con H.Ü.E" (lee sólo planos/estáticos) oculto para copies (daría "(campo vacío)").
      · a11y: nombre de tema como `<h3>`.
- **Deuda anotada (minors, no bloquean)**: M1 (structural actions sin check de tarea cerrada — espeja gap de
      agregarPlano) · M3 (ortografía no revisa copies, intencional) · M5 (stepper closure stale en clicks rápidos) ·
      M6 (race de unique(orden) en add concurrente) · M8 (recargar el schema cache de PostgREST post-deploy) ·
      **A3** (chip "aplicado" no se ve si el fix vació/borró el copy — paridad con guión, el borrado ya lo cubre el
      trigger A1; el cambio sigue en el panel). Follow-ons: "Crear copies con H.Ü.E" (escribirCopies) · Validar
      copies-aware · autoría (field_edits)/Evaluación para copies.
- **⏳ LIVE-VERIFY post-ship (necesita una tarea Copies real en prod)**: crear Copies → llenar temas/copies →
      Enviar a cliente → abrir el portal (cliente): ve los copies, ancla un cambio, "Pedir cambios" → el equipo lo
      ve en el panel + inline (Vista cliente) → arreglar → re-revisión muestra "aplicado".

## ✍️ H.Ü.E Fase 2 — el WRITER "Crear guión" — CONSTRUIDO + REAPEADO, SIN pushear
Plan: `/Users/work/.claude/plans/dynamic-wondering-flame.md`. H.Ü.E ESCRIBE el guión/copy desde el brief,
consumiendo el Cerebro/KB/Ganadores de Fase 1. Reusa la preview→import de "Pegar guión" (coexisten; Pegar
se retira sólo cuando Crear esté perfeccionado — Pedro). Gates VERDES: tsc·eslint·test:db 270·test:lib 359·build.
Reap Opus aplicado. NO migración → ship = commit + push (sin migrate/setup:storage).
- [x] **`src/lib/hue-writer.ts`** (server-only): `reunirContextoTarea(ideaId)` reúne inputs de la tarea
      (concepto/comunicación/tópico/selling_points/peloteo p_*/plataformas/duración/track+voz/marca/brief/familia)
      + reglas (`reglas_para_tarea` con p_texto proxy → dispara CASHBACK/MSI) + legal sugerido (`legalSugerido`)
      + Cerebro (hue_instructions activas) + KB (extracted_text) + Ganadores (`cargarWinners`), TODO scopeado
      global+cliente+marca. `escribirGuion`/`escribirCopy`: Anthropic sonnet-5, tool forzado, prompt cache-split
      (prefijo estable = instrucciones+Cerebro+KB+ganadores; variable = datos de la tarea+reglas+legal).
- [x] **`writer-actions.ts`** (use server): `crearGuion(ideaId)`→PlanoParsed[] · `crearCopy(ideaId)`→EstaticoParsed.
      Gates: hasSupabase · ANTHROPIC_API_KEY · canMoveStatus · **assertCanActOnTask** (lee la tarea).
- [x] **UI**: `pegar-guion.tsx` gana `intent:"pegar"|"crear"`; el banner muestra AMBOS CTAs. "Crear" genera →
      cae en la MISMA vista previa editable (Reemplazar/Agregar) → import. Loading "H.Ü.E está escribiendo…",
      nudge distinto ("revisá datos/precios/legales"), fallback a pegar si falla.
- [x] **maxDuration=60** en la ruta de tarea (una generación de 16k tokens revienta el default).
- [x] **"Descartar guión"** (2026-08-23, follow-on): botón 1-clic con confirm 2 pasos que borra TODOS los
      planos (`vaciarGuion(ideaId)`, gate canMoveStatus + assertCanActOnTask; trigger 0039 limpia correcciones
      ancladas; setPlanos([]) en memoria). Sólo video/editable/con-planos. No toca assets. `documento-guion.tsx`.
- [x] **Reap Opus (fixes aplicados)**: **C1** fuga cross-cliente — el filtro de ganadores comparaba slug de
      MARCA vs slug de CLIENTE (nunca matcheaba) y caía a TODOS los clientes → ahora filtra por slug de CLIENTE
      real, SIN fallback. **S1** las 4 sub-queries del gatherer chequean `.error` (no degradar en silencio a
      "sin reglas/legal"). Menores: winners "ignora sus precios/legales"; reset de `escritoPorIA`; radio-group
      único por intent; `.order`+caps del prompt; rechazo de guión/copy vacío; aria-live en loading.
- **Deuda/notas**: Copies (tipo_asset) sigue sin template · el writer trabaja day-1 con Cerebro/KB/Ganadores
      vacíos (mejora al sembrarlos) · modelo Sonnet 5 (subir a Opus si la calidad no alcanza) · si hace falta,
      partir en pipeline 2-calls (outline→desarrollo).
- **PENDIENTE**: "ship it" (commit + push) → live-test de generación en el deploy (Pedro, en una tarea real).

## 🧠 H.Ü.E HUB — Fase 1 (HANDOFF-hue-hub-phase1.md) — ETAPA 1 CONSTRUIDA, SIN pushear
Plan aprobado: `/Users/work/.claude/plans/dynamic-wondering-flame.md`. Estrategia: STAGE IT (Pedro:
"whatever you recommend"). Etapa 1 = esquema + captura (bajo riesgo, datos going-forward YA). Etapa 2
(pendiente, tras review de Pedro) = HUB tab (analítica + training inputs + KB upload) + loop de síntesis.
Gates VERDES: tsc · eslint · **test:db 267** · **test:lib 359** · build. Reap adversarial (Opus) → 0 CRITICAL,
0 SERIO-vivo; findings aplicados (abajo). ⛔ **Nada a prod sin "ship it"** (migración 0045 + bucket + push).

### ETAPA 1 — hecho
- [x] **A · Migración 0045** (`20260821120003_greenlight_0045_hue_hub.sql`): 5 tablas `produccion.hue_*`
      (`hue_suggestions` bitácora de adopción · `hue_instructions` Cerebro versionado · `hue_kb_documents`
      KB+texto extraído · `hue_top_performers` ganadores · `hue_adaptations` auditoría auto). RLS master-only
      (`auth_role()='master'`), trigger `set_updated_at` EXPLÍCITO en hue_instructions, unique
      `(idea_id,correccion_id)` p/ idempotencia de veredictos. Seam `indexed_at` (SIN pgvector). PGlite-probada
      (CHECKs, unique, trigger pisa updated_at viejo, RLS niega asiento no-master + permite master).
- [x] **A′ · Bucket `greenlight-kb`** (privado, pdf/docx/txt/md) en `setup-storage.mjs`. Config sólo — NO corrido.
- [x] **A″ · `canHue`** (`role==='master'`) en roles.ts — gate propio del HUB (canAdmin deja entrar admins).
- [x] **B · Bitácora de adopción** (`src/lib/hue-log.ts`): cableada en validarCambios/aplicarSugerencia +
      revisarOrtografia/aplicarOrtografia. Veredictos = upsert idempotente por corrección (re-validate no
      duplica ni pisa decisión). Señal ignored: al confirmar corrección (contexto.tsx) + cerrar/enviar
      ortografía (acciones-tarea.tsx). **Cache split de validarCambios INTACTO** (logging tras la llamada,
      vía `after()`). Escribe por service_role.
- [x] **C · Estrella "top performer"** en Entregas (`entregas/actions.ts` + entregas-board.tsx): master/admin
      togglea; lead ve indicador read-only. Copy honesto ("la estrella la pones tú", "patrones de tus
      ganadores"). Trigger de síntesis = seam de Etapa 2.
- [x] **Reap fixes aplicados**: (SERIO observabilidad) `console.error` en cada catch de hue-log (un fallo
      silencioso dejaba de capturar sin señal); (MINOR) logging diferido con `after()` (no acopla latencia);
      (MINOR) `offered_at` = primer ofrecimiento (fuera del payload del upsert).
- **Deuda anotada (no bloquea)**: tipar `supabaseAdmin()` con `Database` (payloads sin chequeo de compilador —
      app-wide, fuera de alcance) · `ignorarOrtografia` hace N updates secuenciales (≤50, vía void) → batch · enum
      `decision='dismissed'` sin escritor (reservado) · dedupe/manejo de decision=null en la analítica de adopción (Etapa 2).

### ETAPA 2 — CONSTRUIDA (gates verdes, reap Opus aplicado; SIN pushear)
Deps nuevas: `unpdf`@1.8 + `mammoth`@1.12 (server-only, 0 impacto en el bundle cliente). Migración 0045
extendida (misma migración sin aplicar): `hue_settings.last_synth_at` + RPC `hue_top_snippets()`.
- [x] **D-1 Analítica** (`src/lib/hue-data.ts` `cargarHubIntelligence`+`cargarWinners`; tab Inteligencia):
      adopción validador vs ortografía (offered/applied/ignored+rechazadas), tareas limpias, correcciones/tarea,
      bounce (status_events→in_corrections), ciclo mediano, selling points/legales más usados (RPC SQL, no JS).
      Nav por mes (reusa `resolverMes`). Empty-states honestos + "próximamente" para métricas de texto libre.
      Filtros marca/brief/especialista = refinamiento futuro (anotado).
- [x] **D-2 Training inputs** (tab Entrenamiento): Cerebro (`hue_instructions` — crear/editar/activar/borrar,
      badge auto/manual, versión, reason); Biblioteca de Ganadores (guiones estrellados + su contenido);
      KB upload a `greenlight-kb` con extracción `unpdf`/`mammoth`/txt-md (`hue-kb-extract.ts`), lista/preview/borrar.
- [x] **E Loop de auto-aprendizaje** (`src/lib/hue-sintesis.ts`): job de síntesis (lee ganadores → propone
      lecciones `source='auto'` con reason) + auditoría (`hue_adaptations`) + switch global `auto_learn` +
      "Correr síntesis ahora". Seam de estrella→síntesis (after()). Copy honesto: "patrones observados", nunca causas.
- [x] **UI**: `src/components/admin/hue-hub/{hue-hub-tab,hue-intelligence,hue-training}.tsx`; tab master-only en
      admin-shell (esMaster) + gate real `canHue` server-side en cada action (`hue-actions.ts`).
- [x] **Reap Opus (0 CRITICAL) — fixes aplicados**: (S1) queries de métricas ya no tragan `error` → un fallo
      no se muestra como "mes vacío" falso (helper `must`, loaders devuelven Fail). (S2) revert DURABLE: la síntesis
      dedupe vs TODAS las lecciones (activas+inactivas) → una revertida no resucita. (S3) lecciones auto entran
      INACTIVAS (propose→master activa) + debounce `last_synth_at` (no re-sintetizar sin ganador nuevo). (S4)
      snippets agregados en SQL (RPC), no toda `idea_snippets` en JS. Menores: dismissed en el denominador de
      adopción, ext de KB saneada, checks de filas afectadas en editar/setAutoLearn, log de errores de storage.
- **Deuda anotada**: filtros marca/brief/especialista en analítica · dedupe semántico de parafraseos (hoy inactivas
      + dedupe exacto) · lock de síntesis concurrente (baja prob) · admin (no-master) dispara síntesis al estrellar
      con auto_learn on (aceptado: master opt-in) · tipar `supabaseAdmin()` con Database (app-wide).
- **Pendiente**: review de Pedro → "ship it" (migrar 0045 + `npm run setup:storage` + push) → live-verify del HUB.

## 🔥 CURRENT BATCH (2026-08-21) — 4 asks de Pedro — ✅ SHIPPED & VERIFICADO
Push `main` 0abcede → deploy PRODUCTION Ready (runna-greenlight.vercel.app). Migración 0044 aplicada
a prod + VERIFICADA: track nullable=YES; admin(Hermann)/master(Runna Advertising)→null; lead(Nils)/
creative(Christian)→normal. Tests 359 lib + 250 db; tsc + eslint limpios. Falta: live-test en el
navegador (Pedro logueado como master) de B/A/C/D — checklist abajo.
Orden ejecutado: B → A → C → D.

- **B — split botones doer/reviewer.** `submit_review` (y `start`/"Empezar") SÓLO al especialista
  (`isAssignee && !isLead`); el lead/admin/master es REVISOR → sólo aprobar/mandar cambios + enviar
  a cliente. Nils (lead) ya no ve "Mandar a revisión" (no hay a quién). Toca `lib/task-actions.ts`
  (`actionsFor` + `in_corrections` "Retomar" a especialista) + `acciones-tarea.tsx` (`accionesDe`
  in_corrections "Devolver" a especialista) + `scripts/test-lib.mjs` (línea 125 "lead sí empieza"
  CAMBIA: ahora lead NO empieza). ✅ HECHO
- **A — legal estático desde biblioteca.** Hoy la Cortinilla (biblioteca + sugerencia Phase-B) sólo
  se renderiza para VIDEO (`documento-guion.tsx:89 !esEstatico`). El estático sólo tiene el texto
  libre `legales_extra`. A-SAFE (pura adición, cero regresión): ungate la Cortinilla para estáticos
  en la vista de edición interna. FORK RESUELTO (Pedro eligió "retirar"): estáticos usan SÓLO la
  biblioteca (mismo bloque que video, titulado "Legales"). Retirado el campo inline `legales_extra`
  del documento + del "Pegar copy" (CAMPOS_ESTATICO) + se anula al parsear (no escribe columna oculta).
  Columna DB queda vestigial (no se dropea; portal-data la lee → null → no se muestra). ✅ A COMPLETO.
- **C — master/admin borran tareas y/o briefs.** ✅ HECHO. `eliminarTarea(cliente,ideaId)` en tarea
  actions + `eliminarBrief(cliente,briefId)` en briefs/actions (nuevo), ambos gate `canAdmin`. Cascada
  de FKs verificada contra el catálogo (borra planos/estáticos/assets/asignaciones/comentarios/refs/
  snippets; brief → ideas → todo). UI: BundleCard (footer, confirm 2 pasos) + SubHeaderTarea (junto a
  Volver, confirm 2 pasos, navega al tablero). NOTA: objetos de storage de refs quedan huérfanos (inocuo).
- **D — track nullable para admin/master.** ✅ HECHO (código). Migración 0044 (drop NOT NULL + backfill
  role in admin/master → null). PK ya era `id` (0008), track sólo tenía unique(track,name) que con null
  deja de aplicar a globales (ok). Código: provision (track null p/ globales), equipo-tab (grupo "Vista
  global" + selector Track oculto p/ globales + invariante optimista), guardar/crearMiembro (invariante
  track↔rol server-side), performance/data (workload sólo doers), perfil-tab/mi-trabajo/identity/soy
  (track nullable). ⚠️ MIGRACIÓN NO APLICADA A PROD — gate "ship it" (`npm run migrate`). Datos actuales:
  4 personas, todas track=normal; backfill pondrá null a admin+master (Pedro).

## ⏭️ NEXT FOCUSED BUILD (2026-08-21) — split lead/especialista AT MANUAL CREATION
Contexto: asignación de 2 niveles ya funciona POST-creación (editor in-task, Rünna tools) y en el
SYNC (import matchLead → es_lead=true; staged-card ya muestra picker "Lead" single de rol=lead). FALTA:
el BRIEF BUILDER manual todavía tiene un picker plano `asignacion` (pool combinado). Para separar
lead+especialistas al CREAR a mano hay que tocar el **RPC de Postgres `rpc_crear_brief`** — ahí se
insertan las idea_assignments (no en el app code). Plan:
- Migración: `rpc_crear_brief` acepta `lead_member_id` por tarea → inserta ese con es_lead=true y el
  resto de member_ids con es_lead=false. Actualizar su contract test (test-db).
- `TaskDraft`: add `lead: string[]` (single). `tarjetaEnBlanco` add `lead:[]`. `TaskPayload` add
  `lead_member_id`. `construirTarea` resuelve `first(t.lead)` → lead_member_id (defensivo: `t.lead ?? []`
  por los tests .mjs). `draftToSheetRow`: Asignación = [lead, ...especialistas] para missingRequired.
- task-card: chip "Lead" (single, leadsPool por track) + "Especialistas" (multi, especialistasPool).
  ChipKey add "lead". (El pool YA trae `role` — filtrar por rol+track.)
- Tests test-lib: literales de TaskDraft add `lead`; caso construirTarea con lead → es_lead.
- RIESGO: es el path crítico de creación → hacerlo con la suite verde como gate (test-db + test-lib).


## 🟢 ACTIVE (2026-08-21) — TRACK A: live-test go-live Fases 2/3/4 en prod
Go-live LIVE; Pedro logged in as master. Verificar los flujos construidos+reapeados end-to-end
en producción (RLS aún abierta a propósito — el hardening es Track C, después). DONE = cada fase
observada funcionando en vivo + verificada en la DB; cualquier bug → fix + lección.

**Fase 4 — Marca CRUD (Admin → tab "Marcas") — ✅ PASÓ (2026-08-21):**
- [x] CREAR (happy): Test QA creada; VERIFY DB OK (client=DiDi, slug `test-qa`, 0 refs).
- [x] GUARD borrar (negativo): borrar **Card** (34 snippets) → refusado; Card intacta en DB. ✅
- [ ] UNIQUE (opcional, no corrido): crear "Card" duplicada → "Ya existe…". (skip, no crítico.)
- [x] BORRAR (happy): Test QA borrada; VERIFY DB: DiDi de vuelta a 2 (Card, Préstamos). ✅
- [x] Gate admin (`getViewAs`) lee master autenticado como admin — confirmado (crear/borrar pasaron).
- [x] BUG UX pescado+arreglado+shipped [257c3fe]: dos papeleras idénticas por fila (quitar-logo vs
      borrar-marca) → quitar-logo pasó a ✕ en la miniatura; 1 papelera = borrar marca. Lección logueada.
**Fase 4 — User mgmt (Admin → tab "Equipo") — ✅ PASÓ (2026-08-21):**
- [x] add/edit/delete happy path — Pedro lo verificó él mismo (Test Persona, sin problemas).
- [~] Guards cross-role ("sólo master edita/borra admin") + historial ("tiene trabajo → desactiva"):
      CODE-VERIFIED (leí ambos guards en la función, no sólo el botón). Live-verify en TRACK C
      ("verify from the user's seat") — necesita 2º asiento admin (Nils) o historial sembrado.
- Nota: roster real = Runna Advertising (master, Pedro) + Nils Vera (admin, nils@runna.com.mx) —
  Pedro añadió a Nils a propósito (no es gap del reset).
**Fase 3 — Brief fail-safe:** crear brief nombrando agency-person que no existe → prompt de alta + email.
**Fase 2 — Client onboarding (el grande):** /portal/login pide acceso → aprobar en Admin →
magic-link → clic → aterriza ligado al portal del cliente correcto. Usar cliente de PRUEBA.
Guardrail: NO invitar clientes reales hasta terminar Track C (RLS lockdown).

## 🔒 (2026-08-21) Portal cliente = master+admin only (Pedro) — EN CURSO
El item "Portal" del sidebar (`/{slug}/portal`) NO es preview — es el portal FUNCIONAL
del cliente (fijar/quitar/enviar cambios). Pedro no quiere que un usuario de agencia actúe
"como el cliente" por accidente. La preview ya existe (Vista cliente/editor en la tarea).
- Decisión Pedro: dejar acceso a **master + admin** (quitar a **lead**); gatear server-side.
- HALLAZGO: el write-path YA está a salvo — las 3 acciones del portal
  (`clienteFijar/Quitar/EnviarCambios`) exigen `esSesionDelCliente()` = `role==='client'`
  + clientId==slug → un rol de agencia (incl. master/admin) NO puede escribir como cliente.
  Y la PÁGINA ya gatea con `canSee(role,'portal')` (server component) → quitar 'portal' de
  lead cierra nav + ruta de una.
- [x] roles.ts: quitar 'portal' de `lead` (master/admin siguen por NAV_ALL; client intacto).
- [x] Vista de agencia READ-ONLY (Pedro: master queda TOTALMENTE abierto para reproducir quejas):
      `puedeActuar = master || (client && suyo)` calculado en page.tsx → pasa a PortalTarea →
      (a) provider `editable = puedeActuar && published` (apaga select→cambio), (b) PortalAcciones
      barra de sólo-lectura si `!puedeActuar`. Server: `esSesionDelCliente`→`puedeActuarComoCliente`
      (permite master) en las 4 acciones. Neto: lead/creative fuera · admin VE read-only · master +
      client actúan. tsc/lint OK. Falta live-verify: master full (Pedro), admin read-only (Nils).

## 📥 (2026-08-21) Notion → Legales (sync + reglas + H.Ü.E) — APROBADO, en PoC
Fuente: página Notion (NO database) "Legales DiDi Préstamos & Card"
(id `201724f6-221e-8045-ace4-db7b6e590863`), conexión "Greenlight" (read-only) ya la comparte.
Es TEXTO → pull = PARSEAR bloques, no query. Estructura (de screenshots de Pedro):
2 toggles de marca (DiDi Préstamos / DiDi Card) → cada legal es un label subrayado + su cuerpo.
Los 5 legales + su trigger:
  P1 Préstamos general (Consulta) · P2 Préstamos promoción (*Aplican; trigger: promo)
  C3 Card general (Consulta; trigger: ni CASHBACK ni MSI) · C4 Card CASHBACK (*Aplican; trigger: "CASHBACK")
  C5 Card MSI (Aplican SIN *; trigger: "MSI" sin CASHBACK)
⚠️ C3/C4/C5 idénticos salvo las últimas 2 palabras (Consulta/*Aplican/Aplican) + el ASTERISCO
es significativo → pull VERBATIM, preservar `*`, sin "limpieza" de IA (fact-shaped).
Insight: los triggers son DETERMINISTAS (keyword CASHBACK/MSI/promo) → encajan en el motor
`reglas` (cond_texto_contiene + cond_marca_slug); H.Ü.E = red de seguridad, no el decisor.
Fases: A) sync legales→snippets con marca_id. **YA EXISTE** (no construir): el PILL de marca en
Biblioteca (biblioteca-tab.tsx:89-93, hoy ya muestra "Card" en el legal actual), el SELECTOR de
marca en el editor, y el PICKER por-marca en la tarea (page.tsx:305). Lo ÚNICO que falta de A = el
SYNC de Notion (poblar los otros 4 legales con su marca). B) reglas keyword→legal (motor reglas ya
existe). C) H.Ü.E sugiere en casos borrosos, human-confirm. (Opcional: colorear los pills por marca.)
Sync: key estable = notion block/page id (edit→update, no duplica); borrado en Notion→desactivar.
- [x] PoC read-only + verify: parser corrido contra el doc EN VIVO (transpile de notion-legales-parse.ts)
      → 5 legales verbatim (asteriscos/Consulta/*Aplican/Aplican intactos) + 1 nota. Estructura del doc:
      Préstamos anida el cuerpo como HIJO del label subrayado; Card usa bulleted_list_item HERMANO.
- [x] FASE A construida + shippeada (mig 0043 `notion_block_id` aplicada; parser puro + fetch server-only;
      `sincronizarLegales()` upsert por block-id + desactiva removidos, no toca los manuales; botón
      "Sincronizar" en Integraciones; `notionConfigurado`=Boolean(NOTION_TOKEN)).
      PENDIENTE: (a) Pedro añade NOTION_TOKEN a Vercel; (b) click Sincronizar en prod → verificar 5
      legales en DB; (c) desactivar el manual dup "Legal CAT — Card"; (d) Fase B (reglas keyword→legal), Fase C (H.Ü.E).
      ✅ (a) NOTION_TOKEN en Vercel + sync corrido: 5 legales verbatim en DB (marca correcta, asteriscos intactos).
      ✅ (b) verificado en DB. (c) dup "Legal CAT — Card" desactivado.
- [x] FASE B construida + shippeada: `legalSugerido()` puro (clasifica por título Notion, orden msi→cashback,
      determinista) + banner "Sugerido · Adjuntar" en la Cortinilla (Card: CASHBACK/MSI/general; Préstamos:
      general + promo como alternativa humana). Suggest-not-auto (compliance). Verificado logic vs 5 títulos reales.
- [x] BIBLIOTECA: opción de BORRAR legal (hard delete) con guarda de uso (bloquea si está en N tareas) + confirm.
      Nota: un legal de Notion re-aparece en el próximo sync (borrar también en Notion para retirarlo).
- Pendiente Fase C (H.Ü.E red de seguridad para casos borrosos) — futuro.

## 👥 (2026-08-21) Asignación de 2 niveles (lead + especialista) — EN CURSO
Modelo (Pedro): el sheet trae el LEAD (a futuro sólo el lead). El lead luego elige
especialista(s) del pool DENTRO de la plataforma. Esquema YA lo soporta:
`idea_assignments.es_lead` (bool) + role + assigned_by; la página de tarea ya lee es_lead.
Bug de raíz: el picker de Asignación sale de `vocab.ts ASIGNACION` (lista HARDCODEADA de 14
nombres pre-reset) en vez del pool vivo (`track_members`) → nadie real hace match → "no asignado".
Decisiones Pedro: (1) leads NO se auto-crean — si el nombre del sheet NO hace match con un lead
del pool → tarea se crea IGUAL marcada "sin lead" (manual), NO bloquea. (2) matching INTELIGENTE:
"Nils" (sheet) = "Nils Vera" (plataforma); insensible a acento/caso; SÓLO si es inequívoco.
- [ ] FASE 1 (sync/import.ts, acotado): pool con role+es_lead; matchLead inteligente (exact/prefix/
      token, unambiguous); match→es_lead=true+assigned_by; sin match→crear igual sin lead; dejar de
      bloquear por Asignación (sólo en el path de sync; ALWAYS_REQUIRED queda igual + su contract test).
      ASUNCIÓN a confirmar en test: lead pool = role lead/admin/master o es_lead (Nils=admin califica).
- [ ] FASE 2: retirar vocab.ts ASIGNACION → picker in-task del pool vivo; el lead asigna especialistas (es_lead=false).




## 📊 CONSTRUIDO (2026-08-20, 2º) — Evaluación: desglose POR BRIEF [Pedro, mockup aprobado] — SIN pushear
Sobre la Evaluación v2: la nota mensual ahora se desglosa POR BRIEF. Persona → abre → una nota por
brief (Cal/Efi/Overall) → abre un brief → sus criterios + las TAREAS de las que salió (chip rojo=con
notas, verde=limpia) + proceso del brief. SIN migración, SIN captura nueva (la tarea ya sabe su brief).
- [x] evaluacion.ts: extraído `puntuar(ideaIds,...)` (reusa el modelo binario+Eficiencia); IdeaInput +=
      briefId/briefLabel/code; tipos Puntaje/BriefEval/TareaEval; EvalMiembro += `briefs` (mensual =
      promedio ponderado por nº de tareas de los briefs → RECONCILIA). La mensual reusa `puntuar`.
- [x] performance/data.ts: ideas query += brief_id/naming_base/code; carga etiquetas de briefs (helper
      briefLabelDe); IdeaInput con briefId/briefLabel/code.
- [x] evaluacion-board.tsx: detalle de persona = "Nota por brief" (BriefRow colapsable) → criterios +
      chips de tarea (TareaChip) + proceso. El header de persona sigue con Calidad/Eficiencia/Overall.
- [x] Tests: asserts de brief (Ana 2 briefs bfV 9.2 / bfP 10; Caro 1 brief == mensual; conNotas/code).
- Gates: tsc·eslint·build·lib 356. NO se verificó en browser (el board necesita datos reales del mes
  para el desglose; lógica cubierta por tests). PENDIENTE "ship it" (sin migración → sólo push).

## 📊 CONSTRUIDO (2026-08-20) — Evaluación v2: Resolución + Eficiencia [Pedro, diseño aprobado] — SHIPPED 5d30cba
Gates VERDES: tsc·eslint·build·lib 342·db 246 (migración 0040 aplica limpia en PGlite). Todos los
asserts nuevos pasan (Ana 9.6/Beto 9.2/Caro 7.4 recomputados a mano y verificados). Reap: edge cases
OK (sin-autor→no penaliza · aplicado-sobre-client_change→ignorado por el grade · aplicado-sin-atender→
no cuenta · curvas clamp sin negativos). PENDIENTE "ship it" (migrar 0040 ANTES del push).
Grade en DOS ejes: **Calidad** (avg de 9 criterios binarios = 8 de contenido + "Resolución") +
**Eficiencia** (de rondas + cambios/ronda). **Overall = 0.70·Calidad + 0.30·Eficiencia**.
Decisiones de Pedro: Resolución binaria · atribuida al autor de la nota · sólo cuenta cuando el lead
APLICA la sugerencia de H.Ü.E sobre una nota ya atendida (no el veredicto crudo) · peso 70/30.
- [ ] **Migración 0040**: `comments.hue_aplicado_at timestamptz` (aditiva, sin backfill). PGlite test.
- [ ] **aplicarSugerencia** (validar-actions): tras el write del campo, sella `hue_aplicado_at=now()` en
      la corrección (best-effort; no bloquea el apply).
- [ ] **evaluacion.ts**: CorreccionInput/Atribuida += `reworkFallido` (hue_aplicado_at && atendido_at);
      criterio sintético "Resolución" (grupo nuevo "proceso"): por tarea, si alguna nota del autor tuvo
      reworkFallido → 0, si no → 10. Calidad = avg de los 9. Eficiencia = avg(score_rondas, score_cambios)
      con curvas ajustables (1 ronda=10, -3/extra; ≤2 cambios/ronda=10, -2/extra). Overall = 70/30.
- [ ] **tipos-cambio.ts**: GrupoCriterio += "proceso" + GRUPO_LABEL/TONO. (Resolución NO es una categoria
      que el revisor elige — es sintética; ScoreCriterio.slug pasa a string.)
- [ ] **performance/data.ts**: cargar hue_aplicado_at + atendido_at en las corrs → reworkFallido.
- [ ] **evaluacion-board.tsx**: fila "Resolución" en su grupo + mostrar Calidad · Eficiencia junto al Overall.
- [ ] **database.types.ts**: comments += hue_aplicado_at.
- [ ] Tests: lib (Resolución 0/10, curvas de Eficiencia, blend 70/30) + db (columna). Gates tsc·eslint·build.
- Nota: captura going-forward — Resolución = 10 para todos hasta que se apliquen H.Ü.E fixes (no es bug).
- PENDIENTE "ship it" → aplicar 0040 (`npm run migrate`, pin ybbrpqzbedaxsmotgtkh) ANTES del push.


## 🎨 CONSTRUIDO (2026-08-20) — Rediseño nav del portal del cliente [Pedro, mockup confirmado] — SIN pushear
Pedro dio 3 screenshots como TARGET (el 4º es referencia del espacio desperdiciado). Consolidar la
navegación de briefs/tareas en un HEADER STICKY compacto y usar ANCHO COMPLETO. Gates tsc·eslint·build
verdes. Verificado LIVE en browser (/didi/portal): nav sticky renderiza, dropdown "Ver detalle de tareas"
abre y muestra la tabla Estado·Tarea navegable, pager 1/2 + flechas, ancho completo, 0 error de consola.
- [x] **PortalNav (nuevo `portal-nav.tsx`, sticky top-16 z-30, ancho completo, UNA fila con overflow-x)**:
      logo + "Portal de Revisión" + dropdown de Brief (agrupado por mes con brief_date) + dropdown "Ver
      detalle de tareas" (tabla Estado·Tarea del brief, navega, cierra al elegir) + dropdown Filtro (funnel:
      Todas/Por revisar/En cambios/Aprobadas con conteos) + flechas ← N/M → (prev/next por la lista
      FILTRADA del brief; "– / N" si la abierta no está en el filtro). Popovers (shadcn/radix) controlados.
- [x] **Ancho completo**: portal-shell `max-w-5xl mx-auto` → `w-full` + padding. El (app) layout main NO
      tiene max-w; el cliente NO tiene sidebar → ancho de viewport completo (el admin sí ve sidebar en el
      preview, por eso mide ~1048 ahí). La columna del guión queda ~930px → su 2-col interno la mantiene
      legible; sólo ultrawide querría un cap (follow-up opcional).
- [x] **Restack sticky**: PortalNav top-16 z-30; PortalAcciones (Barra) → top-[7.5rem] z-20; panel de la
      tarea (portal-tarea) → lg:top-[11.75rem]. Bleed -mx-4/6/8 iguala el padding full-width.
- [x] **portal-data.ts**: PortalBrief += `date` (brief_date) para agrupar por mes.
- [x] Quitado el bloque viejo (header + pills de brief + TareaLista) — la lista vive ahora en el dropdown.
- Sin migración, sin cambios de datos server (sólo +date en el mapeo). PENDIENTE "ship it".

### Review (rediseño portal)
- Deuda menor: nav en móvil usa overflow-x scroll (una fila) — las flechas pueden quedar tras scroll en
  pantallas muy angostas; el portal se revisa sobre todo en desktop. Cap de columna de lectura sólo si
  Pedro lo pide para ultrawide. La etiqueta del brief usa el label existente (no el "DD/MM for <mes>" del
  mockup) — enriquecer es follow-up si lo quiere. Offsets sticky verificados a 1400px; re-mirar en móvil.


## 🔧 CONSTRUIDO (2026-08-20) — H.Ü.E: persistencia de Aplicar + compactar cambios + caching [Pedro] — SIN pushear
Tres cosas de la sesión de Pedro sobre "Revisar cambios con H.Ü.E". Gates VERDES (tsc·eslint 0-err
en archivos tocados·build·tests 44 pass). Smoke-verificado live: la página de tarea hidrata con el
nuevo anidamiento (panel "Control de Cambios" + botón H.Ü.E renderizan, CERO error de useWorkspace)
→ el swap de providers funciona en runtime. Aceptación de Pedro pendiente en el deploy (click de
Aplicar + correr H.Ü.E: no drivables en localhost — sin ANTHROPIC_API_KEY + handlers React flaky).
- [x] **1. Aplicar NO reinicia los demás veredictos.** Root cause: `aplicarSugerencia` termina en
      `window.location.reload()` → borra el Map `veredictos` (estado React) → hay que re-correr H.Ü.E
      (llamada pagada) tras cada Aplicar. FIX: parchear el campo EN MEMORIA (no reload). El
      CorreccionesProvider hoy envuelve al WorkspaceProvider (no puede `useWorkspace`) → **invertir el
      anidamiento en page.tsx** (Workspace afuera, Correcciones adentro, key=idea.id en Workspace).
      Luego `aplicarSugerencia(correccion, textoNuevo)`: server write → `setPlanos/setEstatico` del
      campo (`[targetCampo]=textoNuevo`) + quitar SÓLO su `aplicar` del veredicto (los demás intactos).
      Sin reload. Esto además ELIMINA las re-corridas redundantes = el mayor ahorro real de costo.
- [x] **2. Compactar cambios en el panel interno (panel.tsx).** Resueltos (atendido/confirmado) →
      pastilla compacta (label + veredicto + badge, 1 fila, click para expandir). Abiertos (rojo) →
      expandidos, pero sólo los PRIMEROS 5; el resto también compacto. Toggle manual `alternados`
      (XOR con el default, patrón de `colapsadas`) + chevron para re-compactar. Componente
      `TarjetaCompacta`. Sólo panel interno (el portal ya colapsa rondas + el cliente ve su pedido).
- [x] **3. Prompt caching en validarCambios.** Mantiene Sonnet 5 (la calidad es el punto: detectar el
      error nuevo es-MX; Haiku degrada justo ahí; ~1-2¢/llamada). Split del user content en
      [instrucciones estables + cache_control][bloques variables] → cachea el prefijo estable (tools +
      instrucciones) sin cambiar NI un byte del prompt tuneado. thinking sigue disabled.
- Gates: tsc·eslint(0 err en tocados)·build·tests 44. Smoke live OK. NADA a prod sin "ship it".

### Review (2026-08-20)
- No migración, no secreto nuevo. Mismo modelo de auth (aplicarSugerencia ya gateaba canOverrideStatus).
- El swap de providers (Workspace afuera) espeja al portal (que ya lo tenía así) → estructura probada.
  Beneficio extra: Correcciones ahora vive en el subtree con key=idea.id → sus veredictos se resetean
  por tarea (antes el provider exterior persistía entre tareas por nav client-side).
- Caching: si el prefijo estable no llega al mínimo cacheable del modelo, es no-op silencioso (sin error)
  — nunca empeora. El mayor ahorro real es el fix #1 (mata las re-corridas por reload).
- Deuda menor (opcional): misma técnica de caching en ortografia-actions y extraerGuion (mismo patrón),
  no tocadas — bajo volumen. Compactación del panel del PORTAL: follow-up si Pedro lo pide.

## 🔎 REAP full del flujo H.Ü.E (2026-08-20 pm) — Pedro: "Aplicar no mostró el cambio" [FIX-FIRST, SIN pushear]
Pedro probó Aplicar en prod: los demás veredictos SÍ sobrevivieron (fix #1 previo OK) pero el texto NO
apareció en el campo. Reap adversarial (Opus, subagente) sobre TODO el flujo validar→aplicar→display.
Root cause del reporte + 1 CRITICAL + varios SERIOS. Gates: tsc·eslint(0 err en tocados)·build verdes.
Smoke live: la página de tarea hidrata sin error (panel + botón H.Ü.E + toggle Vista; 0 error de hook/
useWorkspace en consola). Aceptación de Aplicar/H.Ü.E = Pedro en el deploy (sin API key local + clicks flaky).
- [x] **S1 (root cause del reporte) — el editor no repintaba.** `Campo` es uncontrolled (siembra su
      textarea una vez con `useState(valorInicial)`); parchear `ws.planos` no lo repinta, y como el tecleo
      reescribe `ws.planos`, un keystroke posterior lo revertía. FIX: nonce `reseed` por campo en el
      workspace (`bumpReseed`) → al aplicar sube y fuerza el REMOUNT sólo de ese `<Campo>` (key=nonce) →
      re-siembra `valorInicial` con el texto nuevo. La Vista cliente (CampoLectura) ya lo reflejaba sola.
      Esto TAMBIÉN mata el **falso auto-conflicto** que halló el reap (el remount deja `guardado`=texto
      nuevo = DB, así el compare-and-set del autosave ya no dispara "alguien más cambió este campo").
- [x] **CRITICAL — `aplicar` era un overwrite de TODO el campo, a ciegas y sin guarda.** El lead sólo veía
      la sugerencia de UNA línea, no el texto completo que se escribía → podía normalizar `$999`, tirar un
      legal `*` o reescribir cláusulas intactas de un clic. FIX (prompt + guarda determinista + humano):
      (a) el panel ahora MUESTRA el texto completo ("El campo quedaría así:") antes de Aplicar; (b) guardas
      en el parse: negrita perdida→null, contiene "(campo vacío)"→null, longitud >8000→null; (c) el prompt
      pide conservar `**` exactos. (Números/legales legítimamente cambian → no se pueden hard-guardar; los
      cubre el preview humano.) [[prompt-plus-deterministic-guard]]
- [x] **S2 — negrita borrada.** `aplicar` se generaba desde `sinNegrita` → perdía `**`. FIX: H.Ü.E ve el
      texto CON `**`, instrucción de conservarlos + guarda (a) de arriba.
- [x] **SERIO — write de 0 filas reportaba ok.** `aplicarSugerencia` (action) no tenía `.select()` ni check
      de filas → si el plano se borró, update tocaba 0 filas, error=null, "aplicado" en falso. FIX:
      `.select("id")` + error si `!escritos.length`.
- [x] **SERIO — compactación XOR posicional.** `alternados` (XOR contra un default que depende de la
      posición entre los 5) colapsaba sola una tarjeta expandida a mano al confirmar otra. FIX:
      `expandidoManual: Map<id,bool>` = intención ABSOLUTA (no XOR).
- [x] **MENOR — chip veredicto stale**: al aplicar se marca `hecho:'si'` (no sólo `aplicar:null`) → el chip
      no queda en "no parece hecho" contradiciendo. **MENOR — round bucketing**: null-ronda internas van a
      la ronda ACTUAL (no la 1). **MENOR — respuesta no parseable** → error (no "no hay pendientes"). **MENOR
      — revalidatePath** por patrón. **MENOR — estático**: patch en memoria sólo si `id` coincide.
- Deuda anotada (no arreglada, baja prob): de-dupe de ids de veredicto duplicados (el Map se queda con el
  último) — el subagente lo marcó baja probabilidad; si algún día pega, de-dupe/rechaza ids repetidos.
- PENDIENTE "ship it".



## 🔒 LAUNCH-HARDENING SET (activar cuando entre AUTH_ENABLED) — de la revisión de roles 2026-08-19
El modelo de roles es coherente A NIVEL rol, pero dos intenciones son sólo FILTROS de vista,
no permisos — hoy no muerde (app abierta a propósito), pero hay que volverlas reales al encender auth.
- [ ] **Gap 1 — Especialista = sólo sus tareas asignadas** es hoy sólo filtro de LO QUE VE. Las acciones
      de escritura (guardarCampo/borrarPlano/importar, start/submit_review, marcar atendido) gatean por
      `canMoveStatus` (cualquier interno), NO por `isAssignee`. Un especialista puede editar/mover una
      tarea que NO es suya si llega por URL. → hacerlas assignee-aware.
- [ ] **Gap 2 — Lead = DEPARTAMENTAL** [DECISIÓN Pedro 2026-08-19]: un lead sólo es dueño del trabajo de
      SU track; los aprobadores agency-wide son los ADMINS. Hoy aprobar/mandar-cambios/enviar-cliente y
      el tablero/briefs son agency-wide (isLead/canOverrideStatus sin scope). → scopear por track, igual
      que ya lo hace `tracksVisibles` en Evaluación. Admin/master siguen agency-wide. (Ver lessons.md.)
- [ ] **Security batch (diferido de la reap)** — server actions que confían sólo en el gate de página:
      sync/*, importRows, crearBrief (¡manda emails!), snippets de admin (texto legal global), lecturas de
      admin. Re-chequear rol server-side. Priorizar crearBrief + snippet legal (efectos reales ya hoy).
- Nota: estas 3 se construyen JUNTO con el login, no antes (añadirían fricción a una app abierta a propósito).



## 📋 PLAN (2026-08-19 noche, 4º) — Reap fixes: Quick wins + Perf + Integrity [Pedro] — SIN pushear
De la reap full-platform (tasks/reap-2026-08-19.md). Pedro eligió 3 de 4 batches (Seguridad diferida).
Orden: código primero (gate+ship), migración al final (PGlite → "ship it"). import.ts se toca UNA vez
(el fix de error tragado se absorbe en el rewrite batched de perf).

### Batch A — Quick wins (sin migración) — ✅ 5/6 (emoji diferido)
- [x] panel-revisiones-cliente.tsx: botón "Ver" (teclado) añadido.
- [x] Confirmación 2 pasos en las 3 acciones destructivas: borrar plano (BotonBorrarPlano),
      Aprobar del cliente (portal-acciones), quitar referencia (RefThumb + group-focus-within a11y).
- [x] topbar.tsx: avatar deriva iniciales de `soy` (ícono neutro sin soy) + aria-label; no más "PV".
- [~] emoji-map: DIFERIDO — parseGuion/parseEstatico/contarPlanos (que el cliente corre en preview)
      llaman a limpiarPegado→emojificar→EMOJI, así que se necesita en cliente; lazy = cascada async en
      funciones puras con test de contrato → no es "quick win", va como tarea propia.
- [x] (app)/error.tsx + global-error.tsx: pantallas de error en español + reintentar.

### Batch B — Perf pass (sin migración) — ✅ (rewrite de import diferido)
- [~] import.ts: rewrite completo del N+1 DIFERIDO (asignación de family/variant es stateful y el
      archivo NO tiene tests → riesgo alto en prod). HECHO en su lugar: `maxDuration=60` en sync/page
      (mitiga el timeout) + CHECK del error del upsert staged_rows (P1b: evita duplicados silenciosos).
- [x] entregas/page.tsx: briefs/idea_assignments scopeados con .in(...) a las ideas cargadas.
- [x] performance/data.ts: filtro ESTADOS_ACTIVOS en SQL (verificado == complemento de TERMINALES).
- [x] referencias-data.ts: createSignedUrls batched (1 llamada) — firmarLote + aVista.
- [x] contexto.tsx: useMemo del value + useCallback en run/validar del CorreccionesProvider.

### Batch C — Correctness/integrity — ✅ S1 + email (migración 0039 + PGlite); S2/S3 diferidos
- [x] S1: migración 0039 — trigger BEFORE DELETE en planos/estaticos borra correcciones ancladas
      huérfanas (desbloquea el cierre de ronda). PGlite test añadido (test-db 245 pass).
- [x] Email double-send: claim atómico en dispatchPendingEmails (pending→sending con .eq/.in/.select).
- [~] S2: DIFERIDO — es decisión de PRODUCTO (¿las "pedir cambios" de board cuentan en la rúbrica y bajo
      qué categoría?). No cambiar scoring sin decisión de Pedro.
- [~] S3: DIFERIDO — advisory lock exige recrear VERBATIM 3 RPCs de lifecycle (0010/0034/0038) para
      añadir 1 línea; race de baja probabilidad (equipo interno). Va como migración propia con test de
      concurrencia, no apurada dentro de 0039.
- Gates: tsc·eslint·build·lib 328·db 245·isolation 38. PENDIENTE "ship it": aplicar 0039
      (`npm run migrate`, pin ybbrpqzbedaxsmotgtkh) ANTES del push del código.


## 🔧 CONSTRUIDO (2026-08-19 noche, 3º) — Vuelta al cliente: "cambios listos + dónde se hicieron" [Pedro] — SIN pushear
Pedro: hizo el flujo, envió los cambios de vuelta al cliente, pero en el portal se ve SIN distinción
— debería decir "cambios listos para revisar" y mostrar CLARAMENTE dónde se hicieron. Hoy: la tarea vuelve
como `published` (idéntica a una nueva), y el portal sólo carga/pinta los pins BORRADOR (ronda null) →
los cambios ya atendidos (ronda!=null, closed) desaparecen. El cliente queda adivinando. Scope elegido:
FULL MIRROR (estado + banner + resaltado a nivel campo + panel read-only). SIN migración (los datos existen).
- [x] portal-data.ts: PortalTarea += `reReview` (lista); cargarPortal cuenta client_change aplicados por idea.
      TareaPortal += `revisiones: Correccion[]` (ronda!=null, closed, con target); cargarTareaPortal carga+mapea.
- [x] Ctx (contexto.tsx): += `revisiones?` + `revisionesDeCampo?` (opcionales; provider interno los omite).
- [x] correcciones-cliente-provider.tsx: acepta+expone revisiones/revisionesDeCampo.
- [x] campo-lectura.tsx: fila con revisiones → acento verde + chips "Cambio(s) que pediste — aplicado(s)"
      (reusa patrón chipHuerfana + tarjeta flotante); tarjeta variante read-only "Aplicado" (estado closed, cliente).
- [x] panel-revisiones-cliente.tsx (NUEVO): panel read-only colapsable, agrupado por ronda, Ver→salto+flash.
- [x] portal-acciones.tsx: prop `reReview`+`nRevisados` → copy "El equipo aplicó los N cambios que pediste…".
- [x] portal-shell.tsx: estado "Cambios listos" (verde CheckCheck) para published+reReview (vs "Por revisar").
- [x] portal-tarea.tsx: pasa revisiones al provider + renderiza panel (gated published) + reReview a la barra.
- [x] Reap (Opus) FIX-FIRST: **S1 divergencia de filtros** — el badge `conRonda` (lista) era MÁS LAXO que
      `revisiones` (vista): sin `resolved_at`/`target_campo` → un client_change legacy sin target (0036) en una
      idea published encendía "Cambios listos" pero la tarea abría VACÍA. Arreglado: mismo predicado exacto en
      ambas queries. (Set de fuga en prod hoy = 0 filas, pero la divergencia era real.) Resto del reap: limpio.
- [x] Gates: tsc·eslint·build verdes. Verificado LIVE en la tarea real DiDi/SPAPVOYSHOPPINGFUT (Plano 3·SFX):
      badge "Cambios listos", banner, panel Ronda 1 «canción chida»→Aplicado, chip verde en el campo. 0 errores consola.
- PENDIENTE: "ship it" para pushear (sin migración).

## Review (2026-08-19, 3º)
- Deuda: el badge de la lista ("Cambios listos") deja las tareas en el filtro "Por revisar" (bucketDe no
  distingue reReview). Aceptable — igual necesitan revisión. Si se quiere un filtro propio, es follow-up.
- Deuda arrastrada: page.tsx (tareas internas) aún tiene firma de refs inline → migrar a lib/referencias-data.ts.
- El banner de la barra de acción es `hidden sm:block` (móvil lo oculta); el panel carga el mismo mensaje y NO
  se oculta en móvil, así que el cliente móvil igual lo ve. Intencional.

## ✅ SHIPPED (2026-08-19 noche, 2º) — H.Ü.E analiza cambios del cliente + badge color de marca [Pedro] — commit d5bfb2c
Pedro corrigió mi decisión de "sin veredicto para cliente" (ver lesson). Sin migración.
- [x] validar-actions.ts: `.or(correction_request OR (client_change AND ronda not null))` → H.Ü.E analiza
      también los cambios del cliente. Verificado live: la query trae el client_change + las 2 internas.
- [x] VeredictoChip se muestra para cliente también (panel/campo/campo-lectura; antes gateado a !cliente).
- [x] BadgeCliente usa `color` = clients.brand_color del cliente (DiDi #ff6b1a naranja); threaded via
      CorreccionesProvider.marcaColor (page.tsx carga brand_color por slug). Fallback a --primary si null.
- [x] Gates: tsc·eslint·build. .or verificado contra prod (3 filas: 2 correction_request + 1 client_change con ronda).
- [x] SHIPPED: commit d5bfb2c, deploy Vercel success (sin migración).

## ✅ SHIPPED (2026-08-19 noche) — Cambios cliente first-class + lista colapsable + refs en portal [Pedro] — commit d70c73f (mig 0038 en prod)
Construido + reap (Opus) FIX-FIRST (3 SERIOS + 3 MINOR) + gates verdes. NO commiteado; migración 0038 SÓLO PGlite (falta "ship it" para aplicarla a prod).
- [x] Task 1 lista colapsable (portal-shell).
- [x] Task 2 client_change first-class: migración 0038 (ronda=marcador enviado; correction_next_round/
      rpc_task_approve/rpc_task_send_corrections/rpc_task_return_review cuentan client_change enviados;
      submit asigna ronda no resuelve; data-migration SCOPEADA a tareas activas). Código: revert aislamiento,
      client_change en `correcciones`, BadgeCliente, descartar/confirmarCampo incluyen client_change.
- [x] Reap FIX-FIRST: **S1** send_corrections/return_review no contaban client_change → botón "Pedir cambios"
      del lead reventaba (arreglado + test PGlite). **S2** clienteQuitarCambio usaba resolved_at→ronda.
      **S3** data-migration resucitaba tareas terminadas → scopeada a in_corrections/under_review. M4 doc,
      M5 notif, M6 drafts fantasma (portal query .not target_campo is null).
- [x] **Referencias en el portal** (Pedro): portal-data.ts carga+firma refs (helper nuevo `lib/referencias-data.ts`);
      portal-tarea.tsx las pasa (antes `{}`/`[]`). El cliente ve imágenes/videos de referencia.
- [x] Gates: tsc·eslint·lib 328·db 239·build. cliente-feedback.tsx borrado (muerto).
- PENDIENTE: (a) "ship it" → aplicar 0038 (`npm run migrate`, pin ybbrpqzbedaxsmotgtkh) ANTES del push; (b) verificar live.
- DEUDA: page.tsx aún tiene su copia inline de firma de refs → migrar al helper `referencias-data.ts` (post-reap).

## (histórico) plan — Cambios del cliente = correcciones de PRIMERA CLASE + lista colapsable [Pedro OVERRIDE]
Ver PEDRO_OVERRIDE en lessons.md. Pedro: los client_change deben tener el MISMO lifecycle interno
(atendido→confirmar→gate→rondas), única diferencia = badge "Cliente". Decisión: **lifecycle sí, Evaluación NO**
(sin categoría, no puntúa). Y la lista de tareas del portal COLAPSABLE.
- [x] **Task 1 — lista colapsable** (portal-shell.tsx TareaLista): toggle de colapso, muestra "revisando X"
      al plegar. tsc+lint ok.
- [ ] **Task 2 — client_change first-class**:
  - CLAVE: `ronda` = marcador draft/enviado (null=borrador, asignada=enviado) → libera `resolved_at` para el
    lifecycle (antes rpc_client_submit_changes ponía resolved_at=enviado → chocaba con "confirmado").
  - **Migración 0038** (PGlite ANTES de prod): (1) correction_next_round cuenta `correction_request OR
    (client_change AND ronda is not null)`; (2) rpc_task_approve resuelve ambos; (3) rpc_client_submit_changes:
    seleccionar drafts por `ronda is null`, asignar `ronda=correction_next_round` (una vez), NO tocar resolved_at,
    mover published→in_corrections; (4) data-migrate: client_change existentes con resolved_at set → asignar ronda
    + limpiar resolved_at (re-entran OPEN).
  - **Portal** (portal-data.ts): query de drafts `resolved_at is null` → `ronda is null`.
  - **Revertir mi aislamiento** (code): client_change vuelve al array `correcciones` (cliente:true), estado por
    timestamps; QUITAR cambiosClienteCorr/max-resolved-at + la tarjeta ClienteFeedback (ahora en el panel).
    contexto.tsx quita cambiosCliente/merge. campo.tsx quita csRev (vuelve a cs; badge "Cliente" en hover).
    campo-lectura.tsx quita exclusión de huerfanas + la rama read-only → acciones completas + badge. panel.tsx
    badge "Cliente" donde va la categoría. correcciones-actions.ts: descartar/confirmarCampo incluyen client_change.
  - VERIFY: PGlite (round-calc+approve+submit con client_change) + tsc/lint/build + reap adversarial + live.
  - Reglas: migrar SÓLO tras "ship it"; `npm run migrate` (pin ybbrpqzbedaxsmotgtkh); drop firma vieja si cambia args.


## ✅ CONSTRUIDO (2026-08-19 pm) — Correcciones a la derecha + cambios cliente resaltados + fixes [Pedro] — SIN pushear
Construido + reap adversarial (Opus) FIX-FIRST + gates verdes. NO commiteado/pusheado (falta "ship it").
- [x] #4 Panel de correcciones en columna DERECHA fija (2-col, `mostrarPanel ? grid : ""`, aside
      `lg:sticky lg:top-32`, stack en móvil). page.tsx.
- [x] #1 Cambios del cliente RESALTADOS en el plano (rojo): `cambiosCliente` aparte → `deCampo` los
      mezcla sólo para display; flag `cliente:true`; FUERA del gate/lifecycle (`csRev`). ClienteFeedback
      reubicado a la derecha + clicable (salta al campo). campo.tsx / campo-lectura.tsx / cliente-feedback.tsx /
      contexto.tsx / correcciones.ts / page.tsx.
- [x] #2 Bug scroll portal: PortalAcciones `top-0 z-30` → `top-16 z-20` (chocaba con el Topbar de la app).
- [x] #3 Mock del riel denso (15+ tareas): artifact **8d889afb** (Opción A grid / Opción B lista+filtros).
- [x] Reap (Opus) → FIX-FIRST: **S1 (serio)** cambios de cliente de rondas pasadas reaparecían como rojos
      permanentes (query sin scope de ronda) → filtrado a `max(resolved_at)` = ronda actual. **M2** non-inline
      CampoCorrecciones cs→csRev. **M3** pin badge/aria cs.length→csRev.length. **M4** excluir cliente de
      huerfanas + comentario. Todo verificado limpio: gate de aprobación NO incluye cliente; única acción
      destructiva (setEstado) inalcanzable sobre cliente; portal client sin regresión; layout sin clip.
- [x] Gates: tsc · eslint 0-err · lib 328 · db 234 · build.
- [x] SHIPPED #4/#1/#2 (commit e43b29e → main, sin migración). Pedro "ship it".
- [x] #3 riel: Pedro eligió **Opción B** (lista/tabla) → CONSTRUIDO en portal-shell.tsx (TareaRail→TareaLista:
      una fila por tarea estado·nombre·acción, encabezado fijo, filtro por estado, sin scroll horizontal).
      Gates tsc·eslint·build. Se pushea con "ship it and option B".

## (histórico) plan — Correcciones al lado del guión + fixes de UX
Pedro (feedback en live + aprobó un mockup: artifact 541fe65d). Cuatro cosas:
- **#4 Panel de correcciones a la DERECHA** (no al fondo): la página de tarea interna
  pasa a 2 columnas — documento (izq) + `PanelCorrecciones` FIJO (der, sticky), stack
  en móvil (desktop-first). Clic en corrección → salta+flash del campo (ya existe verCampo).
- **#1 Cambios del cliente RESALTADOS en el plano**: hoy `client_change` sólo sale como
  tarjeta arriba (ClienteFeedback) SIN ubicación. Fix: cargar los target_* del client_change,
  mapearlos a Correccion (kind='client_change', estado rojo), y ALIMENTAR `deCampo` con un
  ARRAY SEPARADO (no el de reviewer) → resaltan inline GRATIS. NO entran al gate/conteo de
  aprobación (que sólo cuenta reviewer correction_request). Panel: sección "Del cliente"
  (coral, sin acciones de lifecycle). Hover card: rama cliente (sin confirmar/descartar/categoría).
- **#2 Bug de scroll en el portal**: la barra sticky (PortalAcciones) se encima del contenido
  al hacer scroll. Fix CSS (z-index/width/bg). Archivo: portal-acciones.tsx / portal-tarea.tsx.
- **#3 Mock del riel denso** (15+ tareas): subagente en paralelo → HTML → publico artifact.

Piezas #1/#4: `correcciones.ts` (Correccion += kind; color cliente) · `contexto.tsx`
(cambiosCliente + merge en deCampo) · `page.tsx` (cargar target_* de client_change + 2-col
+ quitar ClienteFeedback redundante) · `panel.tsx` (sección cliente) · `campo-lectura.tsx`
(hover card rama cliente) · `campo.tsx` (verificar overlay pinta marcas cliente).
Reglas: key={idea.id} en providers (lección route-param) · NO tocar el gate de aprobación ·
reap adversarial antes de shippear · NADA a prod sin "ship it".
Verificación: tsc·eslint·lib·db·build + render-proof + navegación (route-param).



## ✅ SHIPPED (2026-08-19 pm) — Negrita en el guión pegado (bold detection) [Pedro "ship it"]
Commit **1750def** → push a main (auto-deploy Vercel). SIN migración. Verificado
antes de pushear (tsc · eslint · lib 328 · db 234 · build · 2 render-proofs react-dom/server).
Aceptación real PENDIENTE de Pedro en el deploy live: pegar un guión con `**…**` →
negrita en Vista cliente + portal; y confirmar que el editor muestra los `**` literales.
- [x] `src/lib/negrita.ts`: `partirNegrita` (runs por marcadores) · `sinNegrita` · `desmarcarNegrita`
      (texto limpio + rangos de negrita en coords limpias — base del fix S1).
- [x] `guion.ts` `limpiarPegado`: conserva negrita a mitad de línea, des-negrita el andamiaje
      inicio-de-línea, `__x__`→`**x**`. HEADER sin cambio (el andamiaje llega des-negritado).
- [x] `linkify.tsx`: `linkificarTexto()` + `<TextoRico>` (negrita+links) + `<Negrita>` (sólo negrita).
- [x] `documento-tarea.tsx`: pretty→`<TextoRico>`, DialogoContenido→`<Negrita>`, header→`sinNegrita`.
- [x] `campo-lectura.tsx`: TODO el modo interactivo en espacio LIMPIO (desmarcarNegrita) + negrita
      por RANGO (pintarNegrita) → resaltados de corrección NUNCA parten un par `**` (fix S1).
- [x] `ortografia-actions.ts` + `validar-actions.ts`: `sinNegrita()` antes del prompt (texto y cita).
- [x] `actions.ts` `extraerGuion`: prompt conserva `**`; `sinInventar(sinNegrita(limpio), sinNegrita(extraido))` (fix M2).
- [x] Tests: fixtures de negrita en guión + partirNegrita/sinNegrita/desmarcarNegrita.

### Review — reap adversarial (Opus) sobre el diff → FIX-FIRST
- **S1 (SERIO, arreglado + probado)**: correcciones ancladas por offset partían el par `**` en el
  portal del cliente (dejaban `**` literales + perdían la negrita en precios/ofertas). Fix: anclar el
  modo interactivo en espacio limpio + negrita por rango. Probado: `<mark><strong>$46,800</strong></mark>`,
  cero `**` en 3 escenarios (frase completa / subset / adyacente).
- **M2 (menor, arreglado)**: el `*`-budget de `sinInventar` se aflojaba con los `**` → contar sobre
  `sinNegrita`. **M3 (menor, NO arreglado)**: `__x__`→`**x**` false-positive en `foo__bar` literal —
  raro en copy es-MX y NO es regresión nueva (el código viejo también lo maltrataba). Aceptado.
- Verificación prod-safe (sin tocar prod, sin preview): componentes reales renderizados con
  `typescript` + `react-dom/server`. Patrón nuevo para verificar render cuando el preview falla.
- **Limitación conocida v1 (aceptada)**: (a) una línea de CONTENIDO que empieza con palabra en negrita
  pierde esa negrita inicial (heurística inicio-de-línea); (b) si el revisor selecciona en el EDITOR
  (textarea crudo) una frase INCLUYENDO los `**`, esa corrección no resalta en Vista cliente (degrada
  sin fugar `**`). Casos raros; el humano revisa la vista previa/campo.
- PENDIENTE de Pedro: **"ship it"** (migración: ninguna). Aceptación real = pegar un guión con
  `**…**` en el deploy live → negrita en Vista cliente + portal. Y confirmar en el editor que los `**`
  se ven literales (por diseño).

## (histórico) plan original — Negrita en el guión pegado
Pedro: al pegar el guión en "Pegar guión", parte del texto viene con marcadores
literales `**…**` (p. ej. `**$46,800 m.n.**`). Hoy `limpiarPegado` los BORRA
(guion.ts:82). Objetivo: conservarlos como markdown, y renderizarlos en **negrita**
en las vistas de lectura/cliente. Decisiones de Pedro (esta sesión):
- FUENTE: los `**` ya vienen como caracteres literales en el pegado (NO es formato
  rico de Google Docs) → se DESCARTA la captura de `text/html` en onPaste.
- SCOPE: TODOS los campos de texto del documento (planos + estático).
- MODELO: `**…**` viven DENTRO de los campos de texto existentes (SIN migración).
  Negrita real en vistas de lectura/cliente; las cajas de edición muestran los `**`
  literales (un textarea no puede pintar media-negrita — límite del navegador).
  H.Ü.E ve el texto con los `**` quitados para no descuadrar sus guardarraíles.

**Piezas:**
- [ ] `src/lib/negrita.ts` (NUEVO, puro): `partirNegrita(texto)` → runs {texto,fuerte};
      `sinNegrita(s)` → quita `**`. Sin deps (test node + bundle-safe).
- [ ] `src/lib/guion.ts` · `limpiarPegado`: dejar de borrar `**`; normalizar `__x__`→`**x**`.
      HEADER tolera `**` inicial (un "Plano N" en negrita NO debe perder el plano).
- [ ] `src/components/ui/linkify.tsx`: extraer `linkificarTexto()`; `<TextoRico>` (negrita+links)
      y `<Negrita>` (sólo negrita). Server-safe.
- [ ] `documento-tarea.tsx`: pretty → `<TextoRico>`; DialogoContenido → negrita;
      encabezado del plano → `sinNegrita` (display only).
- [ ] `campo-lectura.tsx`: cada segmento → `<Negrita>` (cliente/revisor ven negrita real).
- [ ] `ortografia-actions.ts` + `validar-actions.ts`: `sinNegrita()` al texto ANTES del prompt
      (evita que el `*`-counting de fixSeguro y la IA se confundan — lección brain-recall).
- [ ] `actions.ts` `extraerGuion`: instruir al extractor que CONSERVE `**bold**`
      (limpio ya trae `**`; `sinInventar` sigue OK por submultiset).
- [ ] `scripts/test-lib.mjs`: actualizar el test que esperaba borrar `**`; añadir fixture con
      negrita real (partirNegrita, parseGuion conserva `**`, `__`→`**`, sinNegrita).

**Verificación:** tsc + eslint + `npm run build` + `npm test`. DOM: pegar fixture con
`**$46,800 m.n.**` → cajas de edición muestran `**` → importar → `<strong>` en Vista
cliente + portal (querySelector, no innerText — preview flaky). Reap adversarial del diff.
**Limitación conocida (v1, aceptada):** si una ETIQUETA o un CUE de locutor viene TODO
en negrita (`**Copy in:**`, `**Actor:**`), la detección estructural puede fallar — lo caza
la vista previa humana. El caso real de Pedro es negrita en VALORES (mitad de línea), OK.

## ✅ SHIPPED (2026-08-19) — Portal v2 + H.Ü.E v2 + perf [Pedro]
Commits c90b17b, 6903b48, a6237f5, 8282125, fd25f99 → main. Migración **0037** en prod.
- Perf loader de tarea (batch queries + parallel signed URLs) + H.Ü.E en barra sticky.
- H.Ü.E v2: aparece al revisar (no atado a "sin cerrar"), valida la ronda completa,
  chips verde/ámbar/rojo con razón+**sugerencia** al hover, detecta cambio-hecho +
  problema-nuevo-introducido. Huérfanas confirmadas = "✓ Ya confirmado".
- Portal: cambios LOCALIZADOS del cliente (select→escribe, sin tipo) + botón sticky
  Aprobar⇄Pedir cambios + fallback emoji + **riel visual** de tareas + efectos.
- CampoLectura compartido con rama `esCliente` (ruta revisor byte-preservada, re-verificada).
- **CONFIRMADO en live (2026-08-19)** — las dos pendientes:
  (1) H.Ü.E «elementos»: da `parcial` (ámbar) + razón + sugerencia exacta "usa el elemento importante"
      (bug viejo 'no' resuelto). Pedro ACEPTÓ ámbar ("keep it") — NO tunear a 'si' (ver lección 08-19).
  (2) round-trip cliente: PROBADO en prod con txn rolled-back (DO+raise) → published→in_corrections
      + client_change creado+resuelto, 0 persistido. UI DOM-verificado la sesión pasada; puppeteo de
      clicks no fiable (limitación de herramienta, logueada) → se probó el DATA path en prod.
- Siguiente si Pedro quiere: empujar más el riel (tarjetas más grandes / thumbnails /
  más motion). Login sigue siendo el bloqueador para LIVE (binding cliente↔sesión).


## ✅ SHIPPED (2026-08-17 pm) — Workspace WYSIWYG unificado (Fase 1) [Pedro]
Commits 0004dbb→eb99971 (4), pusheados a main → deploy 54ih2ey18 **Ready** en prod.
Verificado en prod (curl): "Documento de la tarea" + "Ver como cliente" + "Diálogos"
×14 sirviéndose. UN documento que se ve como el slide del cliente pero editable EN SU
LUGAR (agencia); toggle "Editar / Ver como cliente" (lectura oculta vacíos, formatea
diálogo) reemplaza el preview lateral chico. `documento-tarea.tsx` nuevo + `Campo`
variante `inline` (conserva autoguardado/conflicto/correcciones). Iconos por sección:
motion AZUL / diálogos NARANJA. El resto de la página (Reglas/Nota/Pegar/Cortinilla/
cabecera/runna-details) quedó IGUAL.
- Reap adversarial (FIX-FIRST → resuelto): HIGH legales_extra sin onCambio (arreglado);
  LOW focus tapaba resaltado + scrollbar-gutter (arreglados); pin NO se recorta (confirmado).
- PENDIENTE (scope Fase 1, para el portal/Fase 2): "ver como cliente" NO muestra aún
  la Cortinilla en formato cliente ni oculta la Nota interna — es preview parcial; la
  vista cliente 100% aislada es el portal. Dead code para limpiar luego: `voz()` sin
  llamadas, `PreviewSlide` component sin render (sólo tipos), `referencia_url` legacy.

## ✅ SHIPPED (2026-08-17 pm) — H.Ü.E chequeo ortografía/gramática es-MX [Pedro]
Commits fb81ff8/edaf383/b25792f → main → deploy kc8aguhjt **Ready** en prod. Al clic en
"Mandar a revisión": H.Ü.E revisa los campos (es-MX, Sonnet tool-use), si hay errores
abre un diálogo con cada error + fix; "Aplicar" hace find-replace anclado + guardarCampo;
SIEMPRE hay "Enviar de todos modos" (surface + override, nunca bloquea). Sin clave/DB →
degrada a enviar directo. `src/lib/ortografia.ts` (guard `fixSeguro`, 15 tests) +
`ortografia-actions.ts` (revisar/aplicar) + `dialogo-ortografia.tsx` + intercept en
acciones-tarea.tsx.
- Verificado contra API real: 5 fixes es-MX correctos, "6% de CASHBACK*" intacto.
- Reap (FIX-FIRST → resuelto): HIGH fixSeguro comparaba dígitos pelados → aceptaba
  mover el punto decimal (1.5%→15%, $60,000→$60.000); ahora compara tokens numéricos
  CON separadores (+3 tests). LOW auth: aplicarOrtografia ya gatea rol + valida tabla.
- Guardarraíl: números (con separadores) + legales (* % $) intactos; legales_extra y
  cortinilla EXCLUIDOS del chequeo; el humano hace clic para aplicar.
- PENDIENTE menor (aceptado por diseño): reemplazo de 1ª ocurrencia (self-heal para
  typos repetidos); cross-instance del botón top+bottom = 2× llamada posible (envío
  idempotente server-side). Campo aplicado no se refleja en el editor hasta recargar
  (Campo es uncontrolled) — el fix SÍ se guardó; el envío se lleva la tarea igual.

## 🔜 CANDIDATOS (post estas 2 features, sin comprometer)
- Portal del cliente (Fase 2): "ver como cliente" 100% aislado (render de cortinilla en
  formato cliente + ocultar Nota interna) → ruta del portal + login + client_change.
- Limpieza: `voz()` sin uso, `PreviewSlide` component muerto (sólo tipos), `referencia_url`
  legacy no se muestra en el doc.
- (viejos) Slack notif · Notion sync · prefs notif por-usuario · legal de Préstamos.

## ✅ HECHO — H.Ü.E como EXTRACTOR format-agnostic (Opción 1) (2026-08-17)
Construido y verificado (tsc + build + 236 tests limpios). Pedro lo prueba en prod.
- `extraerGuion(texto)` (server action) reemplaza a `normalizarGuion`: usa Sonnet 5
  con tool-use forzado (`emitir_planos`, schema de 7 campos) → devuelve `PlanoParsed[]`
  ESTRUCTURADO (no texto con saltos). Lee CUALQUIER formato (tabla, bullets, screenplay,
  labels distintas, deck sin saltos) y lo mapea a los campos del plano.
- Guardarraíl `sinInventar(entrada, extraído)` en guion.ts: cada letra/dígito/marca
  (* % $) del extraído debe existir en la entrada (SUBMULTISET, no igualdad — el
  extractor descarta rótulos, así que el contenido es subconjunto). Caza inventar/
  cambiar/expandir; OMITIR lo caza la vista previa humana. (Distinto de `mismoContenido`,
  que exige IGUALDAD para el normalizador structure-only, ya retirado.)
- Cliente: el botón "Deja que H.Ü.E lo lea" ahora aparece también cuando el parser
  determinista saca 0 planos (formato desconocido), no sólo cuando perdió saltos. La
  vista previa que viene de H.Ü.E muestra una nota persistente: "revisá que no haya
  omitido nada". Determinista-primero sigue: el parser plano maneja el deck sin IA.
- PENDIENTE (Pedro): probar en prod contra varios formatos reales. Requiere
  ANTHROPIC_API_KEY (ya en Vercel; falta en .env.local para probar en localhost).



## 🚀 CAMINO A LIVE (aclarado con Pedro 2026-08-13)
Modelo: TODO es pre-launch salvo el **portal del cliente**, que es lo ÚLTIMO que se
construye antes de lanzar (depende de que el lado-agencia esté 100% listo). Luego
**login**, luego go-live. Orden agencia-side → portal → login → live.
- [x] **Workload** (antes "Carga"): tablero de capacidad por persona (estado+cliente).
      SHIPPED 4203559. (Pedro pidió el label en inglés "Workload".)
- [x] **Entregas** (agency-side v1): SHIPPED 5abbe88. Tablero global que consolida los
      2 stubs → una sección `/entregas` (GENERAL). Rastrea lo `published` (Con el
      cliente / En cambios / Entregado) por cliente. FALTA (con el portal): subdividir
      "Con el cliente" en revisando/aceptó — los estados finos los produce el portal.
- [x] **Portal del cliente** (ÚLTIMO pre-launch): el cliente ve lo `published`, pide
      Revisión/Cambios/Aprobado; alimenta el tablero de Entregas. SHIPPED.
- [x] **Login** — ✅ **SHIPPED + LIVE 2026-08-20** (commit 3918960 go-live + 3dd1b13
      copy). Google OAuth (equipo @runna.com.mx) + magic-link aprobado para clientes;
      identidad real (profiles→track_member) reemplazó los shims soy/view-as;
      AUTH_ENABLED=true en Vercel; migs 0041/0042 aplicadas; reset blank-slate corrido.
      Pedro entró como master (unique@runna.com.mx) y verificó login end-to-end.
      **PENDIENTE próxima sesión: correr el test en vivo de las Fases 2/3/4**
      (aprobar cliente→magic-link→binding portal · brief fail-safe · marca/user CRUD).
- [ ] Dato: **legal de Préstamos** (sólo Card sembrado; lo da Pedro, no inventar).
- POST-LAUNCH (no bloquean): **Copies** template (Pedro: post-launch) · Slack notif ·
  prefs notif por-usuario · F6 Notion (bloqueado en token) · API/MCP tokens.



## 🎨 IN PROGRESS (2026-08-12) — Design God Mode pass (Pedro: full pass = A+B+D)
4-dimension audit done via parallel agents (color/contrast, consistency, motion, typography).
Scope chosen: contrast fixes + unified <Pill> + motion. Dark-mode (C) deferred.

**Phase A+B — color/pill layer — ✅ SHIPPED (ff20540, live p69irdwen):**
- [x] globals.css: `--status-warning` (light+dark) + `--deck-blue/--deck-orange`
- [x] `src/components/ui/pill.tsx` — un componente: soft (tinte+tinta+punto) | solid (parSolido, AA garantizado, maneja hex Y var()) | status (darkened+blanco)
- [x] Convert name pills (ChipPersona), channels, avatars (perfil/actividad), equipo chip, notif count, asset-type panel gradients, deck bands (oscurecidas), status badges (bundle-card + board), amber-*→--status-warning
- [x] VERIFICADO en vivo: page de tarea 16→0 fails medibles; tablero AA; tsc+build
**Phase D — motion — ✅ CASI COMPLETO (e96902f, 57e8648):**
- [x] Keyframes gl-rise-in/gl-pop/gl-enter · autosave indicator (fade+auto-dismiss+✓) · pin de corrección pop · planos nuevos gl-enter
- [x] Tooltip delay 0→200ms · board drag pickup scale-1.03 · chevron rotante en rondas
- [ ] PENDIENTE (único): kill 2× reload()→optimistic insert (state plumbing, riesgo medio — el reload igual funciona con gl-enter). Board "landing confirm" opcional.
**Mobile nav — ✅ SHIPPED (57e8648):** <SidebarNav> reusable + <MobileNav> (hamburguesa + Sheet lateral) en la Topbar. Verificado a 375px.
**Type — ✅ COMPLETO:** [x] textarea 13→14px · [x] 8px→10px floor · [x] `.gl-eyebrow` en los 2 close-matches (los ~58 restantes tienen tamaños variados a propósito)
**Color menor — ✅:** [x] botones de corrección (Confirmar/Pedir cambio/Fijar) oscurecidos a AA. Pendiente opcional: unify DRY de los color-maps de correcciones (ya pasan AA).
**Headings — ✅:** [x] cada página con <h1> real (h2→h1); [x] h3/h4 mal usados como micro-labels → <p>.

### 🎨 DESIGN PASS COMPLETO (2026-08-12/13, live). Commits: 09b60f4→e3f3d10.
Contraste (Pill unificado, 0 AA fails en workspace) · motion (indicador, pin pop, enter,
tooltip, drag, chevron, reload→optimista) · mobile nav (hamburguesa+Sheet) · tipografía/
headings. Único opcional restante: DRY de color-maps de correcciones (cosmético).

## 🚧 IN PROGRESS (2026-08-11 pm) — "Pegar guión" importer (Feature 2)
Deck-script paste → parse → editable preview → confirm → atomic write. Both video
(N planos) y estático (fila única). Diseño: parser DETERMINISTA (verbatim) +
normalizador con IA guardado (structure-only) para el caso sin saltos de línea.
Respeta el PEDRO_OVERRIDE del parser: formato DEFINIDO + preview-then-confirm, no
adivina; campo no encontrado → blank.
- [x] **Paso 1 — parser** `src/lib/guion.ts` (parseGuion/parseEstatico/contarPlanos/
      mismoContenido). Gold test contra la muestra REAL de Pedro (6 planos DiDi).
      Mapeo: CTA→copy_in, Copy in múltiples unidos, dialogo→"(Quien) texto". Commit 4c0b068.
- [x] **Paso 2 — RPC + actions** mig 0030 `rpc_import_planos` (replace/append, atómico,
      read_time por trigger) + importarGuion/importarEstatico. 11 db tests. Commit e787157.
- [x] **Paso 3 — UI** `pegar-guion.tsx` (diálogo + preview editable + radio replace/append)
      montado en editor-tarea.tsx. Aviso de pegado-sin-saltos. Commit 21ac7e4.
- [x] ✅ **SHIPPED** (Pedro "apply + ship"): mig 0030 aplicada a prod — **S.P.A.M
      byte-idéntico 42/31/6**, GL ledger 28→29, RPC + grants live. Push a main →
      deploy Ready. RPC verificado en prod end-to-end (txn con rollback, 0 residuo).
- [x] **Paso 4 — normalizador con IA** (commit 8c113cf): botón "Arreglar con IA" →
      normalizarGuion (claude-sonnet-5, thinking off) re-inserta SÓLO saltos de línea +
      guardarraíl `mismoContenido` (rechaza si cambió cualquier carácter no-espacio) →
      re-parseo determinista. Dep `@anthropic-ai/sdk`; `ANTHROPIC_API_KEY` en .env.local.
      Verificado en vivo contra la API real (guard PASA, 6 planos, copy intacto).
      ⚠️ FALTA: (a) el "ship it" de Pedro para pushear; (b) agregar ANTHROPIC_API_KEY al
      env de Vercel (sin ella el path de IA en prod degrada a "no configurado").
- [ ] **Estático**: parser PROVISIONAL — falta la muestra real de estático de Pedro
      para fijar el gold test.



## ✅ DONE (2026-08-11 pm) — Descartar una corrección fijada (revisor cambió de opinión)
Feature 1 del next-session-prompt. Design locked with Pedro: **hard delete**, **anytime**,
behind a **two-step inline confirm**. NOT deployed yet — awaiting Pedro's "ship it".
- [x] Server action `descartarCorreccion(ideaId, commentId)` en `correcciones-actions.ts`
      — reviewer-only (`canOverrideStatus`), hard delete scoped by id+idea_id+kind (mirror `borrarPlano`).
- [x] `descartar(id)` wired into `CorreccionesProvider` context (toast "Corrección descartada").
- [x] Panel: reviewer-only **Descartar** (Trash2, `ml-auto`, destructive-ghost) → two-step
      confirm "¿Descartar? · Sí, descartar (danger) · Cancelar (autoFocus = safe default)".
      Added `tone="danger"` + `autoFocus` to `BtnAccion`.
- [x] DB test (test-db.mjs): delete self-heals — deleting one of two open keeps the round
      (no spurious bump); deleting the last open leaves 0 unresolved (button reverts, no strand).
- [x] Reap (5-pass): 1 a11y fix applied (autofocus the safe option). No other findings.
- [x] Gates: tsc clean · eslint clean (only pre-existing line-86 ternary warning) ·
      `npm test` 183+191+44 pass (incl. 4 new) · `npm run build` OK.
- [x] Live render check on task A12 (seeded 1 correction, panel + Descartar trigger render for
      reviewer, then cleaned up → A12 back to 0). ⚠️ Click-through NOT drivable: browser MCP can't
      reach React handlers this session (even the pre-existing round-collapse toggle didn't respond;
      read_page/screenshot blank). Interaction is trivial useState; logged the tooling limit in lessons.md.
### Review / follow-ups
- No migration (hard delete). No new secret surface. Same auth model as siblings (service-role + role gate).
- Descartar shows for the reviewer on ALL states (open/done/closed) per the "anytime" decision.
- Discard doesn't notify or move state (by design). Round math + morphing button self-heal on refresh.

## 🔨 IN PROGRESS (2026-08-10) — Correcciones localizadas + rol specialist_lead
Design locked with Pedro via clickable mockup (scratchpad/correcciones-mockup.html).
Building to a PREVIEW deploy (frontend on Vercel preview URL). DB migrations are
ADDITIVE to `produccion` only (S.P.A.M `public` untouched) but hit the shared LIVE
project → apply ONLY after Pedro's explicit "apply it".

DONE means: a Dept Head/Lead can pin a change to an exact field (plano/estático/
cabecera); the specialist sees it in-context (pin + hover/tap tooltip) and in a
grouped "Correcciones" panel with red/amber/green state; specialist marks
atendido → "Devolver a revisión" (notifies the lead); lead confirms each green;
button morphs Mandar-a-correcciones → Aprobar → Enviar a cliente (two-step);
`specialist_lead` role can assign but not review. Verified live, S.P.A.M 42/31/6.

- [x] **Mig 0027** (own file): `app_role += 'specialist_lead'` (written, PGlite-tested)
- [x] **Mig 0028**: comments target cols, `in_corrections→under_review` transition,
      `is_team()` += specialist_lead, rpc_add_correction (round calc),
      rpc_task_send_corrections, rpc_task_return_review, grants (PGlite-tested)
- [x] PGlite tests (round calc, two-sided state, new transition, notify, is_team) — 178 db pass
- [x] database.types.ts (manual): specialist_lead + master + comment cols
- [x] roles.ts: specialist_lead → VIEW_ROLES/labels/hint/NAV(=creative)/canAssign ONLY
- [x] brand.ts ALLOWED_TRANSITIONS += in_corrections→under_review (contract test caught the drift)
- [x] Server actions: agregarCorreccion, setEstadoCorreccion, confirmarCampo,
      mandarCorrecciones, devolverARevision
- [x] UI: lib/correcciones.ts + CorreccionesProvider + CampoCorrecciones (pin/tooltip/
      composer/confirmar) + PanelCorrecciones + morphing AccionesTarea + Devolver
- [x] tsc clean, build clean, 176 lib + 178 db pass, page smoke-tested (renders + UI mounts,
      graceful pre-migration)
- [x] Adversarial reap (subagent) — found 5 real + 1 pre-existing win, ALL fixed + regression-tested:
      (1) correction_next_round could return NULL via legacy board path → coalesce+scope+stamp ronda;
      (2) Aprobar left amber corrections unresolved forever → rpc_task_approve now closes the round;
      (3) no reopen for a confirmed correction → panel Reabrir for revisor on closed;
      (4) client_change latent desync → round calc scoped to correction_request + TODO;
      (5) master excluded from isLead (no "Enviar a cliente") → fixed. 182 db pass.
- [x] ✅ Applied Mig 0027+0028 to live `produccion` (Pedro "apply it" 2026-08-10). S.P.A.M
      byte-identical 42/31/6; GL ledger 25→27; enum + 4 comment cols verified live.
- [x] Live verification: inserted 3 test corrections (red/amber/green) on a real task,
      confirmed render + measured contrast in-browser, then DELETED them (comments back to 0).
- [x] CONTRAST PASS (Pedro flagged readability): amber aligned to --status-progress token;
      fixed a white-on-white hover (Confirmar btn); switched status badges to solid darkened
      pills + white text (colored-text-on-same-hue-tint failed AA — chips lesson); measured
      every element — all corrections elements now 4.5–13.2 (only the app's own muted eyebrow
      text is <4.5, app-wide & pre-existing).
- [x] Frontend PREVIEW deployed: https://runna-command-center-89pq973fn-pedros-projects-c43384db.vercel.app
      (Vercel SSO-protected — opens for Pedro). Prod untouched (no git push).
- [x] ✅ SHIPPED (Pedro "ship it" 2026-08-10): committed dfad2aa + pushed origin/main →
      Vercel auto-deployed prod. New code LIVE (prod SSR serves the panel + field anchors);
      no secret leak (service key + gmail pw both 0 in served HTML). Full flow verified live
      via PostgREST (14/14: mandar→devolver→pin→atendido→confirmar→aprobar).
- [x] Demo seeded on task SPAPFISHFILTER (31a14ee5, set to under_review, 3 [DEMO] corrections
      red/amber/green) so Pedro can SEE it in prod. REVERT PENDING: on "revert the demo" →
      delete [DEMO] corrections + restore status to in_progress (its original).
- [ ] Fill team emails in /admin ▸ Equipo so correction notifications actually send (today empty → skipped).
- [x] ✅ SHIPPED (a1c2fdc): Greenlight-branded NEON notification email (email-template.ts):
      navy wordmark header, per-type neon chip+accent (aprobada = logo green #00e676 on a dark
      pill so it glows like the wordmark — Pedro's pick "A"), chip text auto-picked by measured
      contrast, UTF-8, message box. Smart CTA: task emails → the specific task; brief → /mi-trabajo.
      Full send path verified live end-to-end (gate → routing → send → marked sent → cleaned up).
- [ ] Fill team emails in /admin ▸ Equipo so notifications actually send (today empty → skipped).

## 🔨 IN PROGRESS (2026-08-11) — Correcciones ancladas a SELECCIÓN de texto
Plan aprobado: /Users/work/.claude/plans/question-for-the-changes-glowing-hopper.md
Fidelidad "B" (Pedro): ancla = quote snapshot + resaltado en vivo best-effort (mirror
overlay) que se apaga al editar. Aditivo sobre las correcciones por-campo.
- [x] Mig 0029: comments += target_quote/target_start/target_end; rpc_add_correction extendido
      (DROP firma vieja de 9 args primero) + grants. PGlite test (187 db pass).
- [x] Tipos: CorreccionTarget/Correccion/database.types/page.tsx select/agregarCorreccion +
      helper puro resaltadosEnTexto (best-effort re-find). 183 lib pass.
- [x] UI: captura de selección (onSelect/mouseup/keyup) + popover "Pedir cambio aquí" +
      compositor con el quote; mirror overlay <mark> por estado detrás del textarea
      transparente (scroll-sync); quote en tooltip/panel. Desktop-first; botón de campo se queda.
- [x] tsc + build clean; page render smoke (graceful pre-migration, sin crash).
- [x] Reap adversarial — limpio en lo grande; 4 fixes aplicados: (1) mandar los params del
      quote SÓLO si hay quote (desacopla el path de campo-entero de la migración → no rompe si
      se despliega antes); (2) tinte read-only sólo si !hayResaltado (twMerge lo tapaba); (3)
      scrollbar-gutter:stable en textarea+mirror (alinea el <mark> con scrollbar); (4) botón de
      selección movido a top-left z-30 (no choca con la barra de campo). Todo verde.
- [x] ✅ SHIPPED (Pedro "apply it" + "ship it" 2026-08-11): Mig 0029 aplicada a live ANTES del
      push (S.P.A.M 42/31/6; GL 28; 1 sola rpc_add_correction, sin overload). Commit 1e2fb7d
      pusheado. Verificado END-TO-END EN PROD (runna-command-center.vercel.app): el <mark>
      resalta «6% de CASHBACK*», panel muestra el quote, best-effort drop al editar. Datos de
      prueba limpiados (copy_in restaurado, 0 correcciones). Feature LIVE.
- [ ] (follow-on, Pedro also asked) nicer Runna/Greenlight-branded notification
      email w/ CTA button to /mi-trabajo — AFTER corrections flow


Full plan: /Users/work/.claude/plans/flickering-plotting-brook.md (approved 2026-07-30)
Pipeline: lead intake → execution workspace (script editor) → lead review + Gary check → client portal (publish/approve) → delivery.
DB: S.P.A.M Supabase project `ybbrpqzbedaxsmotgtkh`, dedicated schema `produccion`. Migrations schema-scoped, tested locally first. NEVER touch `public` (live S.P.A.M).

## P0 — Scaffold ✅ DONE (2026-07-30)
- [x] Next 16.2 + TS + Tailwind v4 + shadcn/ui (radix base, lyra preset) at /Users/work/Projects/runna-command-center
- [x] @theme tokens in globals.css (Poppins/Inter/Geist Mono; status colors; pleca TT black/FB blue/GG green; type static light purple/normal dark purple/real DiDi orange; dark-ready)
- [x] Supabase client/server/proxy helpers scoped to `produccion` schema; middleware→proxy (Next 16 convention); dev-degrade when no env
- [x] Shell: deep-navy sidebar (dynamic client-section nav) + topbar; /clientes selector; /[cliente]/tablero placeholder (5-status colors verified); /login placeholder
- [x] Runna logos in public/brand; build clean; verified in browser (desktop + mobile)
- [ ] DESIGN.md file (tokens are in globals.css; formal DESIGN.md deferred to start of P1)
- [ ] Google OAuth wiring (needs Supabase env + auth.users verification) → P1
- [ ] Mobile nav toggle (Sheet) — sidebar hidden on mobile, no opener yet → P3
- [ ] .env.local not created (only .example) — needs real anon/service keys before any query

## P1 — Schema ✅ DONE (2026-07-30)
- [x] Migration 0001_init.sql: schema `produccion`, 9 enums, 25 tables (clients/marcas/briefs/waves/families/ideas/planos/assets/asset_versions/idea_assignments/snippets/references/vocab/size_platform_validity/comments/gary_reviews/status_events/activity/notifications+deliveries), indexes, per-table updated_at triggers, idea.code trigger, filename builder + trigger
- [x] 3 naming formulas (Real/Normal/Static) as build_filename(): NA-genero omission, static-no-duration, colon→x, version→filename, validated override, fixed RN
- [x] Migration 0002_rls_and_rpcs.sql: auth helpers (JWT-claim based), RLS on all 25 tables (team read + guarded write, client hard-scoped to published+own client), RPCs (rpc_generate_assets w/ validity matrix, rpc_submit_version, rpc_request_correction), status transition guard + status_events/activity logging, planos read-time trigger
- [x] Size↔platform validity as its own table (not vocab meta — sizes carry ':' which vocab CHECK forbids)
- [x] Roles: admin/lead/creative/delivery/client
- [x] seed.sql: 5 pods, 25 vocab, 17 validity combos, 3 snippets (anti-copy-paste), demo team + brief/family/idea/3 assets across statuses
- [x] TESTED: scripts/test-db.mjs via PGlite (no Docker) — 29 assertions pass (naming contract, RPCs, transitions, RLS enforcement). `npm run test:db`
- [x] src/lib/database.types.ts (hand-maintained until real gen)
- [ ] NOT DONE (needs live DB / Pedro): push migrations to remote (gated by "ship it"); verify S.P.A.M auth.users; real `supabase gen types`; seed real auth.users for team; delivery lock UI + notification enqueue (deferred to P4/P5 where those flows live)

## P2 — Lead intake ✅ DONE (2026-07-30)
- [x] 4-step intake wizard (src/components/intake/intake-wizard.tsx): Brief → Familia → Variante → Entregables, with stepper + draft state
- [x] Peloteo paste-parser (src/lib/peloteo.ts + peloteo-paste.tsx): live split into 7 fields, accent-insensitive headers, keeps inner ':'; raw always preserved. HERO moment verified in browser (7/7 detected)
- [x] Asset generator matrix (src/components/intake/asset-matrix.tsx): size×platform grid constrained by validity matrix (invalid combos blocked w/ Ban icon), respects idea's chosen platforms, live filename list. Verified: 3 correct filenames generated
- [x] TS filename builder (src/lib/filename.ts) — CONTRACT-tested vs DB build_filename across 75 combos (0 mismatch) + 16 lib assertions. `npm run test:lib`
- [x] Snippet picker (checkboxes from mock), briefs list page
- [x] Verified full flow in browser (desktop): all 4 steps, both hero moments, success toast, no console errors
- [ ] STUBBED until Supabase: persistence (Crear→toast, will call rpc_generate_assets); reference picker (URL dedupe) deferred to when references table is live; real vocab/marca options (currently MOCK_VOCAB)
- [ ] NOTE: form_input (browser tool) doesn't fire React onChange — use click+type for controlled inputs (logged)

## P3 — Kanban + execution workspace (3d)
- [ ] Kanban 5 states, filters, Realtime, grouped-by-idea cards
- [ ] Script editor: Plano blocks (Acción/Copy/GFX-SFX | Diálogo), hooks, SFX/GFX/EDICIÓN fields
- [ ] Live read-time per plano + total; contextual guideline chips + disappearing placeholders
- [ ] Auto-rendered slide-style preview (pleca view)

## P4 — Review loop (2d)
- [ ] Pre-submit checklist; Gary grammar check (Claude API es-MX, flags, override+log)
- [ ] Lead approve/corrections; V bump; threaded comments/@mentions; Storage uploads

## P5 — Notifications (1d)
- [ ] Outbox + dispatcher (Resend + Slack), cron reminders, client-action notifications

## P6 — Delivery + ops (1.5d)
- [ ] Auto ENTREGA FINAL on upload; delivery verification queue (/entrega-check)
- [ ] /entregas calendar; /carga workload; /admin (clientes/equipo/vocab/snippets)
- [ ] NOTA: los 4 enlaces (/carga, /entrega-check, /[cliente]/entregas, /admin) están marcados `soon: true` en `sidebar.tsx` — se ven "Pronto" y no navegan. Al construir cada página, quitar su `soon: true`.

## P7 — Client portal (2d)
- [ ] Magic-link auth (client role); published-only idea cards; Revisión/Cambios/Aprobado; threaded change requests; per-wave view

## P7.5 — Polish (0.5d)
- [ ] emil-design-eng motion pass; empty states; skeletons

## P8 — Gates + ship (1d)
- [ ] web-design-guidelines audit; huashu 5-dim ≥8/10; pre-delivery checklist; Playwright screenshots; code-reaper 5-pass
- [ ] Verification per plan: contract tests (filenames), RLS tests, RPC tests, 3 Playwright golden paths

## P2 revisions (2026-07-30, Pedro feedback)
- [x] Peloteo: replaced auto-detect parser with DEFINED labeled fields; Peloteo now = free Notas field (PEDRO_OVERRIDE logged)
- [x] Added missing sheet fields: Marca, Brief Name, Drive link, Concepto, Comunicacion, Selling points, Referencias, Duracion, Origen, Comentarios por rol
- [x] Clarified "letra de familia" with inline explainer + auto code
- [x] Tablero responsive: stacks vertically below lg
- [x] Removed dead parser code + tests
- [x] Deployed public prototype to Vercel for team testing
- [ ] Reference picker (URL dedupe) deferred until references table is live

## P2 rebuild — sheet fidelity (2026-07-30, round 2)
- [x] OFFICIAL NAME: Greenlight · by Rünna (renamed across app)
- [x] Extracted REAL dropdown lists from the xlsx data-validation rules (openpyxl) — no guessing
- [x] Real vs Normal track switch as the FIRST choice; drives Asignación / Tipo de Asset / Formato pools
- [x] All 21 sheet columns present with VERBATIM names
- [x] Asignación multi-select w/ sheet colors (Real: 10 people, Normal: 4)
- [x] New vocab discovered: EC platform, "2736 x 1260" size, AIGC video, GIF
- [x] Migration 0003: track_scope vocab, track_members, sheet-accurate vocab, norm_token fix, empty-token guard
- [x] Fixed: Género "N/A" now omitted correctly; hyphenated durations survive; no double underscores
- [x] Fixed: multi-select stale-closure bug (functional updaters)
- [x] Tests: 15 lib + 31 db (incl. 75-combo TS↔DB contract) all green; deployed

## P2 round 3 — answered by Pedro (2026-07-30)
- [x] EC + "2736 x 1260" = special cases, kept OPEN (no size↔platform restriction); rules only enforced for GG/FB/TT
- [x] Two Tipo de Asset validations CONFIRMED in file (rows 2-6 vs 7-22) — Sheets only shows the rule for the clicked cell. Using the full superset.
- [x] "Otro" free-text option added to ALL 8 dropdowns (custom chips, removable, flow into filenames)
- [x] Comentarios Leads stays as 3 fields (Creativo/Producción/Diseño) — confirmed
- [ ] UNVERIFIED: Enter-to-commit on the Otro input (browser tool can't dispatch key events). "Agregar" button IS verified. Test Enter manually in a real browser.

## Sheets sync (2026-07-30)
- [x] Parser + header guard (Google silently serves tab 1 on a bad name — blocked)
- [x] Semantic dedup (natural key + content hash); verified 0 dupes on re-sync
- [x] PROJECT = one tab (track + date). Migration 0005: briefs.track/source_tab/brief_date
- [x] Tab classification: project | template | control | unrecognized (shown, not skipped)
- [x] Apps Script connector (scripts/apps-script/Code.gs), secret via Script Properties
- [x] Project-based sync UI, newest first, verified live: 21 REAL + 11 NORMAL
- [x] Tests: scripts/test-sync.mjs — 40 assertions incl. live fetch
- [ ] PEDRO TO DO: deploy Code.gs on the sheet, set GREENLIGHT_SECRET, give me URL+secret
- [ ] Then: set SHEETS_SCRIPT_URL / SHEETS_SCRIPT_SECRET env, sync lists ALL projects
- [ ] Wire "Crear" to rpc_stage_row + idea creation (needs Supabase env)

## Deploy + security (2026-07-30)
- [x] Vercel prod env: SHEETS_SCRIPT_URL / SHEETS_SCRIPT_SECRET (encrypted, server-only)
- [x] Deployed sync + redesigned editable review cards to prod
- [x] FIXED prod secret leak (config passed as client-component prop → RSC payload)
- [x] Added `npm run check:leak [url]` regression guard; run after every env-touching deploy
- [ ] ROTATE SHEETS_SCRIPT_SECRET — it was publicly readable for ~4 min (Propiedades del script → update → tell me new value)
- [ ] Decide: app is PUBLIC (no auth). Add shared-password gate before wider sharing?

## Supabase LIVE (2026-07-31)
- [x] Migrations pushed to S.P.A.M project, schema `produccion` (29 tables) — S.P.A.M public/auth/history byte-identical before & after
- [x] scripts/migrate.mjs — own ledger `produccion._migrations` (db push unusable in a shared project)
- [x] scripts/check-isolation.mjs — fails build on cross-schema DDL or colliding versions; verified it catches all 4 violation types
- [x] Migration 0006: schema exposed via Management API + GRANTs to API roles
- [x] Seeded: 5 pods, DiDi + marcas, 37 vocab, 14 people, admin profile (bound to Pedro's existing auth account)
- [x] Sync "Crear" writes for real → 2 briefs, 9 familias, 32 ideas, 227 entregables from Brief 24/07
- [x] Dedup PROVEN across sessions: re-sync → "0 nuevas · 32 sin cambios · Todo al día"
- [x] Tablero reads live data — CORREGIDO: 32 tareas (una por fila), no 227; archivos como conteo dentro de la tarjeta (migración 0007)
- [ ] Assignment + drag-to-change-status (next)
- [ ] Client portal + "ver como cliente" for admin
- [ ] Auth stays OFF until pre-launch (Pedro's call; AUTH_ENABLED flag ready)

## Git (2026-08-04) ✅
- [x] `git init` en la carpeta del proyecto — antes todo vivía sin versionar dentro del repo de /Users/work
- [x] .gitignore: `.env*` fuera salvo `*.example`; también `.vercel`, `.next`, `supabase/.temp`
- [x] Verificado que ningún valor de .env.local aparece en los archivos versionados
- [x] 3 commits: init (99 archivos) · migración 0008 · tablero interactivo
- [ ] Crear repo remoto (GitHub) y push — pendiente de decidir cuenta/visibilidad

## Respuestas de Pedro (2026-08-04) — plantillas de trabajo
- **Copies** = temas con cuota. El lead define los temas y cuántos van por tema;
  el copy llena headline + descripción bajo cada uno, con contador por tema y total.
  Sale del Concepto real del sheet: "15 Headlines + descripción (5 por tema: …)".
- **Estáticos** = sólo COPY IN | REFERENCIA/IMAGEN. Los legales y el CTA viven en
  los chips de reglas contextuales, no como campos.
- **Preview** = ambos, en vivo. La persona asignada ve el slide actualizarse
  mientras escribe (panel al lado); el lead también al revisar.

## P3 — Tablero interactivo (2026-08-04)
- [x] Migración 0008: identidad de asignación (track_members.id), multi-persona
      sin rol, vista board_tasks, rescate de Asignación y Marca desde staged_rows
- [x] Asignar personas por tarjeta, pool acotado al track, chips con color del sheet
- [x] Arrastrar entre estados (@dnd-kit — NO estaba instalado, se instaló ahora)
- [x] Columnas ilegales se atenúan al arrastrar; canMove() en TS fijado contra
      transition_allowed() con contract test de 42 pares
- [x] Menú "Mover" además del arrastre (móvil + teclado)
- [x] Filtros: persona, brief, plataforma, marca
- [x] Import arreglado: ya escribe Asignación y Marca
- [x] 0008 aplicada a la base viva (2026-08-04, "deploy it"). Resultado idéntico
      al ensayo: 52 asignaciones en 30 filas, 32 marca_id, 0 sin match.
      S.P.A.M sin cambios: 42 public / 31 migraciones / 6 usuarios auth.
- [x] Verificado en navegador con datos reales y desplegado a producción:
      32 tarjetas (no 227) · A1 = "Flor, Mony" igual que el sheet · mover y
      asignar persisten (probado también CONTRA producción) · pool acotado al
      track · filtros 32 → TT 26 → TT+Card 13 idéntico a SQL · móvil sin scroll
      horizontal · sin secretos en el HTML servido
- [x] Corregidos 2 bugs que sólo se vieron en el navegador: hidratación de
      dnd-kit (id estable) y contraste de los chips (4/10 fallaban AA)
- [ ] **Sin login nadie es lead → ningún movimiento hacia atrás es posible.**
      A1 quedó en "En progreso" de una prueba y no hay forma de devolverlo.
      Cerrar antes de que el equipo lo use (¿"deshacer" explícito, o una
      identidad de lead que no exija login completo?).
- [ ] SIN filtro por pod: 0/32 tareas tienen pod_id y el sheet no trae esa columna.
      Decidir cómo se asigna un pod a una tarea antes de construir ese filtro.

## Flujo por botones + obligatorios (2026-08-04) — construido, SIN aplicar
Plan: /Users/work/.claude/plans/ahora-pregunta-q-opinas-drifting-wolf.md

- [x] `src/lib/required.ts` — obligatorios POR Tipo de Asset (video / images / copies)
- [x] Gate real en `import.ts` (server), checkbox deshabilitado y contador de
      bloqueadas en el panel. Nada se salta en silencio.
- [x] BUG: el importador inventaba entregables (`sizes.length ? sizes : ["9:16"]`)
      → 2 archivos fantasma `SINNAMING_9X16_TEXTO_STATIC_IDEAX1_...`. Copies
      ahora genera 0 archivos y el fallback desapareció.
- [x] Migración 0010: 4 verbos del flujo, fan-out de notificaciones por trigger,
      recipient_member_id, missing_required() espejo, board_tasks.member_ids
- [x] Identidad "Soy X" (cookie servidor, pool del sheet)
- [x] Botones por estado × rol × si es tu tarea; "Mandar cambios" exige texto
- [x] Tarjeta en correcciones: contorno rojo + tag, en SU columna
- [x] `/mi-trabajo` (antes 404) — correcciones primero
- [x] Campanita con contador del servidor
- [x] Tests: 46 lib + 81 db + 44 sync, 0 fallos
- [ ] **BLOQUEADO — faltan aplicar 0009 y 0010 a la base viva.** Hasta entonces
      la app no funciona contra producción (rpc_move_task no existe allá) y no
      se puede verificar en navegador.
- [ ] Después de aplicar: asignar responsable a las 2 tareas de Copies y
      limpiar sus 2 archivos fantasma.
- [ ] Trigger DEFERRED de obligatorios en la BD (migración futura), después de
      limpiar las filas legacy — hoy la puerta está en import.ts.

## Pendiente conocido: crear desde briefs
`intake-form.tsx` NO persiste nada — su onClick sólo hace
`toast.success("… (demo)")`. Pedro pidió obligatorios "desde sincronizar o desde
briefs"; la mitad de briefs no se puede cumplir hasta conectar ese formulario.
Es el momento natural para mover la creación a una RPC atómica (`rpc_create_task`),
que además resolvería el hueco del constraint de Asignación.

## Plantilla de trabajo (2026-08-05) — DESPLEGADO
Plan: /Users/work/.claude/plans/ahora-pregunta-q-opinas-drifting-wolf.md
Deck del cliente (leído entero, 45 slides): docs.google.com/presentation/d/1A65dKEPqURqoXpnNdcCMcpEtrMqBOio0KpHI5Sr1XxU

- [x] Ruta `/[cliente]/tareas/[id]` — la tarjeta del tablero por fin enlaza a algo
- [x] Plantilla de GUIÓN: Plano / Acción / Copy in / SFX / GFX / Edición | Diálogo
- [x] Plantilla de ESTÁTICO: Copy in (Título/Subtítulo/Botón CTA/Legales) | Referencia
- [x] Autoguardado por CAMPO con compare-and-set + resolución de conflicto
- [x] Reglas contextuales agrupadas POR PLATAFORMA (las 7, evaluables)
- [x] Read-time en vivo contra la Duración, con 3 estados
- [x] Preview tipo slide en vivo, pleca de degradado si es multiplataforma
- [x] Migraciones 0011 + 0012 aplicadas. S.P.A.M idéntico (42/31/6)
- [x] Rescatadas 15 referencias que el import venía tirando
- [x] Tests: 70 lib + 111 db + 44 sync
- [ ] **Copies sigue pendiente** — la página lo dice en vez de fingir. No existe
      en el deck (ese slide enlaza a otra hoja), así que sería UI inventada.
      Acordado: temas con cuota, headline + descripción, contador por tema.
- [ ] Curar los 33 selling points sembrados del deck — hay casi-duplicados a
      propósito ("Hasta 6% de CASHBACK*" vs sin asterisco son dos claims).
- [ ] Legales: sólo está el de Card. Falta el de Préstamos.
- [ ] El selector de legales/selling points desde la biblioteca todavía no se
      cablea a la UI (la tabla y las acciones ya existen).
- [ ] `src/lib/vocab.ts` sigue siendo copia hardcodeada de `vocab_terms` — dos
      fuentes de verdad para el mismo vocabulario.

## Parking lot
- Final product name (placeholder: Rünna On Deck)
- Blueprint v2 for team review (Pedro said "not yet" — revisit before launch)
- Dark mode v1.5; Pro upgrade decision when platform grows

## ✅ (2026-08-19 cont2) — Greenlit + Mi perfil al avatar [Pedro] — SHIPPED
- [x] Entregas: "Entregado" → "Greenlit" (Pill neón #00e676 + ✨) + fila con pleca/tinte verde; copys
      de conteo/descripción. (entregas-board.tsx, entregas/page.tsx)
- [x] Mi perfil FUERA del sidebar → menú del avatar top-right (DropdownMenu). canSee(mi-perfil) se
      mantiene para el guard de la página. (sidebar.tsx: quitado item + import UserRound; roles.ts comment;
      topbar.tsx: avatar → DropdownMenu con "Mi perfil").
- [x] Gates tsc·eslint·build·lib 328. Verificado LIVE (Greenlit en Entregas; Mi perfil abre desde avatar).
      PEDRO_OVERRIDE logueado (perfil/cuenta van en avatar, no en nav lateral).

## 📋 PLAN (2026-08-20) — Board lifecycle completo + Entregas archivo [Pedro]
Decisión: keep "Completado"→renombrar "Listo para enviar" (interno, teal, NO verde) + añadir
"Con Cliente" (published, azul #2563a8, drag-lock) + "Greenlit" (delivered ≤7 días, verde neón).
delivered_at YA existe (auto-stamp) → sin migración (verificar que el trigger vigente aún lo estampa).

### Fase 1 — Board (Tablero) ✅ CONSTRUIDO + verificado live (SIN pushear)
- [x] "Completado" → "Listo para enviar" (label del board), TEAL #0d9488 (no verde). boardLabel() helper.
- [x] Columna "Con Cliente" (published), azul #2563a8, drag-lock (useDraggable disabled + sin grip; el
      drop-in sigue = enviar a cliente; menú "Mover" del lead sigue). KANBAN_STATUSES += published,delivered.
- [x] Columna "Greenlit" (delivered), verde neón #00e676, filtro delivered_at ≤7 días (esGreenlitReciente).
      Loader trae delivered_at (query chica, sin migración — la vista board_tasks no lo exponía).
- [x] Auto-colapso de columnas vacías → tira vertical (writing-mode) cuando !dragging; expande al arrastrar.
- [x] Trigger delivered_at: verificado vigente (0009 lo estampa) + prod (1 delivered con fecha, ≤7d).
- [x] Verificado live: 7 columnas, colores exactos, Con Cliente=2 / Greenlit=1, colapso OK. Gates verdes.
- PENDIENTE: "ship it" (sin migración).

### Fase 2 — Entregas como ARCHIVO ✅ CONSTRUIDO + verificado live (SIN pushear)
- [x] Loader (entregas/page.tsx): delivered con delivered_at < hace 7 días, agrupado por BRIEF.
      Ya NO muestra con_cliente/en_cambios (eso vive en el tablero ahora).
- [x] Componente (entregas-board.tsx, reescrito, "use client"): brief cards expandibles (useState) →
      tareas dentro con code, naming, asignados, fecha de Greenlit, link para abrir/reabrir/consultar.
      Empty state cuando no hay >7d. Header "Archivo".
- [x] Verificado live (ventana ampliada temporalmente, revertida): brief card "Voyager Recreation Local
      - August" · DiDi · ✨1 Greenlit → expande a SPAPVOYSHOPPINGFUT · Greenlit 19 ago · link a la tarea.
- [x] Gates tsc·eslint·build. Sin migración. PENDIENTE "ship it".
- [x] DECISIÓN Pedro: archivo = REGISTRO COMPLETO de todos los delivered (no sólo >7d). Quitado el filtro
      de 7 días; ordenado por delivered_at desc, limit 1000 (deuda: paginar si crece). Recientes en board Y archivo.

## ✅ (2026-08-20) — "Control de Cambios" en el portal (formato interno) [Pedro] — SIN pushear
- [x] Rename ambos paneles → "Control de Cambios" (panel.tsx interno + panel del portal).
- [x] Portal: panel a la DERECHA (2-col sticky en desktop, mismo formato que el interno) + COLAPSABLE
      arriba en móvil (colapsado por defecto). portal-shell max-w-3xl→5xl; portal-tarea CuerpoTarea 2-col.
- [x] panel-control-cambios.tsx (nuevo): muestra los cambios del cliente — SIN ENVIAR (coral + Quitar) y
      APLICADOS (morado read-only, por ronda) + Ver campo (salto+flash). Sin H.Ü.E (esRevisor=false).
- [x] Borrado panel-revisiones-cliente.tsx (reemplazado). Gates tsc·eslint·build. Verificado live desktop+móvil.
- PENDIENTE: "ship it".

## 📋 PLAN (2026-08-20) — "Aplicar sugerencia" de H.Ü.E [Pedro]
Que el lead pueda aplicar la sugerencia de H.Ü.E directo al campo con un botón "Aplicar".
- [x] validar-actions + aplicarSugerencia action + contexto + panel: HECHO.
      aplicada; null si no hay algo concreto). schema + prompt + parse.
- [ ] Nueva server action aplicarSugerencia(ideaId, clienteSlug, correccionId, textoNuevo): role-check
      canOverrideStatus, resuelve el campo (target_tabla/fila/campo del comment, whitelist), escribe, revalida.
- [ ] contexto.tsx: Ctx += aplicarSugerencia; provider lo llama → window.location.reload() (re-siembra el campo).
- [ ] panel.tsx: cuando el veredicto trae `aplicar` (y esRevisor), muestra la sugerencia inline + botón "Aplicar".
- [ ] Gates + verificar. Nota: reload por simplicidad (el estado del workspace no re-siembra solo); follow-up sin reload.

## ✅ (2026-08-20) — "Aplicar sugerencia" de H.Ü.E — SIN pushear
- [x] H.Ü.E devuelve `aplicar` (texto completo del campo con la sugerencia). schema+prompt+parse.
- [x] aplicarSugerencia(ideaId, clienteSlug, correccionId, textoNuevo): role-check, resuelve campo (whitelist), escribe, revalida.
- [x] contexto: ctx.aplicarSugerencia → llama la action → window.location.reload() (re-siembra el campo).
- [x] panel: cuando el veredicto trae `aplicar` (esRevisor), muestra "H.Ü.E sugiere: …" + botón "Aplicar".
- [x] Verificado LIVE: corrí H.Ü.E en SPAPVOYTOURISM → veredicto + "H.Ü.E sugiere: …" + botón "Aplicar" renderizó.
      (NO cliqué Aplicar = escritura en prod; el write+reload es código gateado.) Gates tsc·eslint·build.
- Refinamiento posible: H.Ü.E a veces llena `aplicar` en sugerencias de "verificar" (no un cambio de texto);
  tunear el prompt para dejar aplicar='' salvo cambio concreto. Y follow-up: aplicar sin reload completo.
- PENDIENTE: "ship it".

## ✅ (2026-08-20) — Portal: panel junto a planos + no se corta + semáforo de cambios [Pedro] — SIN pushear
- [x] Sticky del panel: (1) ya no se corta → sticky top-32 (bajo la barra de acción) + max-h[calc(100vh-9rem)]
      + overflow-y-auto (scroll interno para paneles altos). (2) vive JUNTO A LOS PLANOS: Hero+Tabs a todo el
      ancho arriba; 2-col sólo alrededor del documento (portal-tarea CuerpoTarea reorganizado).
- [x] Color del flujo de cambios (semáforo): HECHO/APLICADO morado→AMARILLO (--status-progress) en el panel
      Control de Cambios y en los chips "aplicado" del campo. Solicitado=rojo (ya), aprobado=verde (ya).
      Sólo los ITEMS de cambio; badges de tarea y demás quedan igual (Pedro). Ver lessons.md.
- [x] Fix: wrapper del panel desktop era <aside> anidado sobre otro <aside> → <div>.
- [x] Verificado live (JS): Aplicado=amber rgb(148,95,6); panel sticky top-133 junto a planos; móvil oculto en desktop.
- [x] Gates tsc·eslint·build. PENDIENTE "ship it".

## 🟢 (2026-09-03) — HÜE Prisma: estudio de prompts (rama `prisma`, flag NEXT_PUBLIC_PRISMA_ENABLED) — COMMIT 98ad6dc + 0063 APLICADA
Plan aprobado: /Users/work/.claude/plans/ok-so-1st-having-radiant-jellyfish.md
Origen: teardown de rocoprompt.com (14 bots Gemini). Una idea → un prompt para cada herramienta.
Herramientas v1: Nano Banana · Veo 3.1 · Kling · Sora 2 · Higgsfield. Sólo prompt (generación in-app = v2, flag).
- [x] 1. NavKey `prisma` + sidebar (icono Sparkles, `soon` si el flag está apagado) + RESERVED + flags.ts; /prisma visible a creative+.
- [x] 2. lib/prisma: spec.ts (PromptSpec) + 5 compilers + validators + routing + tools + scripts/test-prisma.mjs (78 checks, en `npm test`).
- [x] 3. Migración `0063_prisma` APLICADA al esquema producción de Greenlight (proyecto ybbrpqzbedaxsmotgtkh) el 2026-09-04
      con `npm run migrate` tras el "ship it" de Pedro. Verificado: 5 tablas prisma_* con RLS, marcas.prisma_presets existe.
- [x] 4. writer.ts (Claude Sonnet 5, bloque estable cacheado, tool_use → PromptSpec, reparación 1 vez) + vision.ts (caption + ADN).
      Verificado VIVO desde scratchpad: spec válido a la 1ª, refine cambia sólo la luz, cache_read=3811 en la 2ª llamada.
- [x] 5. UI: 3 puertas → trabajo → 3 pasos → resultado (copiar, abrir en la herramienta, cambiar herramienta, explicar, refinar,
      pulgar) + historial + swatches con "sugerido desde tus referencias". Subida+visión verificadas en preview (caption + ADN).
- [x] 6. copy.ts ES/EN (ES default, toggle en localStorage vía useSyncExternalStore).
- [~] 7. Reap: tsc · eslint · build · test-lib · test-db · test-prisma en verde. Agentes de review (seguridad Opus + salud Sonnet)
      corriendo; pendiente aplicar hallazgos. Pantalla de RESULTADO no vista en vivo (necesita las tablas).
- [x] 8. Design pass (design-god-mode, 2026-09-04): identidad propia — espectro (un tono por herramienta), haz de prisma como
      firma (idle → escribiendo → listo en el color de la herramienta), Unbounded en títulos, puertas con tono, muestras del ADN,
      entradas escalonadas, "copiado" con anillo, mensajes rotativos al generar. Todo CSS (prisma.css), reduced-motion respetado.
      Demo dev-only `?demo=resultado` para ver el resultado sin sesión.
## Review
- Hecho 2026-09-04: commit 98ad6dc en `prisma` + push (preview de Vercel) + 0063 aplicada. main NO tocado (merge = deploy a prod,
  decisión de Pedro).
- Pendiente de Pedro: (1) `NEXT_PUBLIC_PRISMA_ENABLED=true` en el env de Preview de Vercel (sin él la nav dice "Pronto");
  (2) probar la pantalla de RESULTADO en el preview con login real; (3) probar con un diseñador dos trabajos reales; (4) decidir
  cuándo mergear a main.
- Deuda: personajes (prisma_characters) sin UI de alta (sólo lectura); variantes segura/audaz/mínima no construidas (la columna
  `variante` ya existe); `explicacion` cachea por idioma con prefijo "[es]"; presets de marca se editan a mano en la BD (falta UI en Admin).

## 2026-09-17 — Precios reales de Higgsfield + 0075
- [x] Precios leídos del botón Generate (sin sesión y con la cuenta de Rünna): Kling 3.0/Turbo, Seedance 2.0/Fast/Mini/2.5, Omni, Veo, DoP, Motion Control, Nano Banana Pro (ilimitado sólo con el interruptor, 1K/2K) → tasks/higgsfield-costos-2026-09-16.md
- [x] Seedance 2.0 Fast agregado; a igual precio gana el fino (PEDRO_OVERRIDE)
- [x] SHIP 0075 (DoP = Standard/Turbo/Lite; Kling Turbo con su página) — aplicada y verificada 2026-09-17: catálogo vivo = código 8/8
- [ ] Pedro: ¿qué modelo convertir en "365 Ilimitado"? (el plan permite uno más; Seedance 2.0 = 59 % del gasto)
- [ ] Pedro: quedan 15/1,200 créditos del mes

- [~] B29. Comentarios de los diseñadores (2026-10-28, con su PSD «SPGFAPPLE1PLATA- s7 s8.psd»). Hecho en `prisma`:
      · 1. Su PSD se rechazaba: la tarjeta del HERO tapa 15.2 % del recuadro semitransparente del SUBTITULO y el tope era
        2 %. Ahora lo tapado por una pieza de más arriba se RELLENA con su color de alrededor (`rellenoPct`, como en las
        partes) y sólo se rechaza arriba de `RELLENO_MAX_PCT` = 50 %; la sombra de otra pieza sigue con el tope de 2 %
        (`tapadaPct`). Con su PSD: usable, rearmado 0.00 %, el recuadro sale limpio. No aplica a imagen plana (ahí no hay
        piezas tapadas).
      · 2. 1080×1080 en la lista con la que arranca la pantalla (`MEDIDAS_INICIO`; `MEDIDAS_EQUIPO` siguen siendo las 12
        del script del equipo). «Subir otro archivo» también en la barra pegajosa de resultados (y así se llama el botón
        en las dos puertas, PSD e imagen plana). La guía de qué archivo sirve, plegada en «¿Qué archivo sirve?».
      Falta (esperando las respuestas de los diseñadores, mandadas por Pedro):
      · 3. HECHO (2026-10-28): «Entrega» arriba de las medidas: Ratios | Píxeles (EC), nunca se mezclan. Ratios =
        1200×1200 (1x1, GG), 1200×628 (191x1, GG), 1080×1920 (9x16, FB), 1080×1350 (4x5, FB) (`MEDIDAS_RATIO`); EC =
        las 12 + 1080×1080 de antes. `nombreSalida(…, entrega)`: en ratio el nombre lleva el ratio y la red de ese
        ratio; en EC la medida y `_EC_` (como sus archivos). Probado con su PSD: sale idéntico a su
        «SPGFAPPLE1PLATA_191x1_STOCK_STATIC_IDEA1_GG_V2_NOV26_RN». Falta preguntar: 16:9 (no está en su tabla; hoy
        sale en px), ¿1080×1080 sigue en EC?, y 1.91:1 es 1200×628 en ratio y 1200×627 en EC (se dejó así).
      · 4. Zonas seguras automáticas por red (hoy sólo 9:16, sólo con canal elegido, y en la forma del maestro no mueve
        nada). Falta: qué redes.
      · 5. HECHO (2026-10-28): «Mover el fondo» en la fila Fondo del editor: arrastrar en la vista o flechas, «Tamaño»
        100-300 % (+/−), «Fondo como el automático». `Edicion.fondo` = {z, cx, cy} relativo (sirve al copiar a otra
        medida; volteada se refleja), `aplicarEdicion` lo pone siempre cubriendo la medida. Probado con su PSD s7 en
        1200×627 (arrastre real con el ratón, guardado, la tarjeta y el PNG salen con el fondo movido). El PSD editable
        toma el fondo del acomodo (psd-editable.ts), no se abrió en Photoshop.
      · 6. Medidas muy horizontales: el legal sólo puede bajar de renglones (`conRenglones`: n < los del PSD) y necesita la
        tipografía del cliente; su captura decía «Sin cliente». Tamaño del legal a partir de un ejemplo. Falta: si
        eligieron DiDi.
        EJEMPLOS RECIBIDOS (Pedro, 2026-10-28, ~/Downloads/1.91x1.zip = 16 PNG 1200×628 GG; 320x50.zip = 8 PNG EC):
        1.91:1 (casi todos igual):
          - Marca arriba a la izquierda; título/beneficios en la mitad izquierda (~50 %); HERO a la derecha (~45 %),
            muchas veces sangrado al borde de abajo o de la derecha. Fondo de foto a todo lo ancho.
          - Legal ABAJO A LA IZQUIERDA, sólo en la columna del texto (~45-60 % del ancho), 2-3 renglones, letra ~14 px
            (renglón ~16 px). Insignias (DiDi Finanzas + Play/Apple) arriba del legal o a su izquierda en la misma fila.
          - Hoy Formatos («horizontal») pone el legal en una franja centrada a TODO lo ancho abajo y con los renglones
            del PSD (o menos). Debe: legal en la columna del texto, MÁS renglones (3), y el HERO libre hasta abajo.
        320×50 (fila, pero no la de hoy):
          - Columna izquierda: marca ARRIBA del título/precio (no en celda aparte). Centro: HERO (tarjeta), sangra
            arriba/abajo. Derecha: beneficio o botón arriba, insignias + legal abajo.
          - Legal: bloque de 3-4 renglones de ~100 px de ancho, letra de 1-2 px (no se lee), junto a las insignias,
            abajo a la derecha o bajo el título. Hoy Formatos lo pone en franja a todo lo ancho (hasta 24 % del alto).
          - OJO: hoy Formatos avisa cuando el legal queda ilegible; en 320×50 el equipo lo entrega así. Preguntar si
            en 320×50 (y 640×100) el aviso del legal chico se apaga.
        HECHO (2026-10-28, `acomodo.ts`): «horizontal» (1.91:1, 1280×720): texto pegado a la izquierda, legal abajo sólo
        bajo el texto (PIE_COLUMNA 20 % del alto), HERO con todo el alto. Banner (640×100; 320×50 sale a escala):
        [marca sobre título] · HERO · beneficios · [botón sobre legal] (PIE_BANNER 40 %); con PIE_MAS la última celda se
        ensancha. El legal puede ir en hasta RENGLONES_MAS = 2 renglones MÁS que en el PSD (y uno de un renglón ya
        entra). Con su PSD s7 en 1200×627: automático 3 renglones = 11.2 px con el título grande; 5 renglones = 14.3 px
        (como sus ejemplos) pero el texto se achica mucho, así que el automático se queda en 3 y 4/5 se eligen en el
        editor. Pedro (2026-10-28): "Keep title big", el automático se queda así. Y este PSD trae el teléfono en
        BACKGROUND (sale detrás del texto: el aviso ya lo dice).
- [~] B30. Imagen plana, más arreglos del 2026-10-28 (en `prisma`, probados en la preview con la imagen real de DiDi, beige):
      · El texto escrito en la revisión es un cambio de verdad (a6982d2); si va como imagen, la fila lo dice.
      · Un fondo que no se puede limpiar ya no rechaza la imagen (PEDRO_OVERRIDE): lo de ahí se queda fijo en el fondo
        (`medirPlanoFijo`, 5089a9e). Probado con la imagen gris de Pedro (pasó la lectura).
      · Precio blanco sobre la pastilla naranja/blanca: ya sale nítido, sin rectángulo (e15181f, ad13308, 6f27bf0):
        fondo = color más común DENTRO de la caja, tinta = más común de lo lejano, filas/columnas sin fondo no son tinta,
        y lo que contiene al texto cuenta como su fondo. Va como imagen (dos tamaños de letra), como en un PSD.
      · Sin mancha rosa al cambiar «3 pagos de» (cada texto se borra con su propio fondo); visto sólo en la vista
        chica del editor (236×295), no a tamaño real.
      Falta:
      · Los textos cambiados de una imagen plana se guardan con el id que inventa la IA, y cada lectura da ids
        distintos: al volver a subir la misma imagen, lo cambiado no vuelve (se vio con «12 pagos de / $9,000»).
        Guardarlos por las letras leídas + posición, no por el id.
      · Lo de «Aplica ahora» pálido en la captura de Pedro no salió en estas lecturas (salió nítido); sin reproducir.
      · RESPUESTAS de los diseñadores (2026-10-28, vía Pedro):
        - Dos entregas que NUNCA se mezclan: (a) RATIO = masters, artes nuevos o iteraciones en canales directos;
          el nombre lleva el ratio (1x1, 4x5, 9x16, 191x1). (b) PÍXELES = EC (external channel); el nombre lleva
          AnchoxAlto (1200x1200). La lista EC es la de `MEDIDAS_EQUIPO` (las 12).
        - Ratios por red (estáticos, Loans y Card igual): GG 1:1 = 1200×1200, 1.91:1 = 1200×628 · FB 9:16 =
          1080×1920, 4:5 = 1080×1350 · TT: vacío en su tabla. (Ojo: 1.91:1 es 1200×628 en ratio; la lista EC trae
          1200×627.) 16:9 lo mencionaron antes pero no está en la tabla: preguntar.
        - Zonas seguras: en 9:16 es OBLIGATORIO que toda la info quede dentro (botones de la red tapan). En las demás
          medidas es recomendación estética: unos px fuera no importa, sólo alejarse de los bordes del lienzo.
          Mandan un doc con las zonas seguras.
        - Falta aún: ejemplo terminado de 1.91:1 y 320×50; si eligieron DiDi como cliente; el doc de zonas seguras.

      · LEGAL Y PRECIO EDITABLES (2026-10-28, 4b8b9a0): el legal de una imagen plana se reescribe con la tipografía del
        cliente en un solo tamaño, en caja de párrafo (1/2/3 renglones, sin pixelarse); el precio de dos tamaños
        («$28,499 m.n.») es UN texto editable: el número sigue grande y «m.n.» chico. Probado en el navegador (6 de 6
        nítidos). SIN PROBAR: las opciones de renglones del legal plano en el editor.
      · LEGAL DE LA BIBLIOTECA (2026-10-28, 061f0c7): al «Continuar» la revisión, si el legal leído se parece (≥ 0.7
        de palabras en común, y le gana por 0.1 al segundo) a uno guardado del cliente, se pone ése, letra por letra,
        con «Deshacer»; si no, aviso de revisarlo. SIN PROBAR en el navegador con una imagen real.
      · BARRA DE TEXTO EN EL EDITOR (2026-10-28, Pedro: "like photoshop, word google docs"): tipografía (las cargadas),
        tamaño (− número +, px del original) y negrita, por texto, en todas las medidas, con «Volver al original».
        Viaja en los mismos `CambiosTexto` (llave `claveEstilo`). Al abrir el editor de un PSD se traen todas las
        tipografías del cliente. PROBADO en localhost con SPGFAPPLE1PLATA (DiDi): 2 familias, tamaño 35→50, otra
        familia, se guardó y salió en las 13 medidas (640×100 visto); «Volver a los textos originales» lo quita.
        Falta: Google Fonts que el cliente no tiene guardadas no salen en la lista (sólo las cargadas).
      · DOS ARREGLOS DE LA PRUEBA DE PEDRO (2026-10-28 noche):
        - El subtítulo de SPGFAPPLE salía «No se puede cambiar aquí: «Rectangle 6» está encima»: «Rectangle 6» es un
          recuadro de sólo contorno ENCIMA del texto. La regla veía cajas que se tocan; ahora mira píxeles
          (`pintaSobre` en psd.ts). PROBADO en localhost: 6 de 6 textos nítidos (antes 5) y el subtítulo se cambia.
        - En una imagen plana de forma rara (788×1262) con una copia grande, el botón de IA de «Quitar del fondo» no
          salía: ninguna proporción de la IA cabía. Ahora el recorte se sale del maestro (orilla repetida, no se pega).
          SIN PROBAR con la IA (en localhost está apagada y no tengo esa imagen): probarlo en la preview.
      · CACHÉ DE LECTURAS (2026-10-28, código en `prisma`; migración 0087 APLICADA 2026-10-28 con "ship it" de Pedro (86 aplicadas · 0 pendientes; tabla con RLS, sólo el servidor escribe)):
        `prisma_formatos_lecturas` (sha256 del archivo original + modelo → elementos crudos, w, h). La ruta /leer la usa
        antes de llamar a la IA (no cuenta para el tope de lecturas) y guarda la nueva; «Leer otra vez con IA» en la
        revisión pide otra y la reemplaza; la revisión dice «ya se había leído: misma lectura, sin costo». Sin la tabla,
        la ruta lee con IA como antes (el error se registra). Aplicar: `node scripts/migrate.mjs --only 20261028120001
        --project-ref ybbrpqzbedaxsmotgtkh` (sólo los 14 dígitos). PROBADO en la preview 2026-10-28 (Pedro, SPGFAPPLE1PLATA plano 1080×1350): 1 fila guardada (17 elementos, gemini-3.8-flash), la 2ª subida dijo «ya se había leído: misma lectura, sin costo». Era:
        subir la misma imagen dos veces (la 2ª dice «ya se había leído») y que los textos cambiados sigan.