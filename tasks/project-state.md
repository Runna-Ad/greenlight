# Project state — Greenlight · by Rünna

> **2026-11-05: la rama `prisma` se dejó de usar (decisión de Pedro).** La carpeta principal está en `main`. Todo lo que abajo dice "en `prisma`" o "merge main → prisma" es historia: Prisma ya vive en `main` desde 2026-11-03. El trabajo nuevo sale de `main` en su rama y worktree.

> **Nombre único: GREENLIGHT** (2026-09-02). Antes el repo/proyecto se llamaba "runna-command-center"
> (Rünna Command Center); las menciones en el histórico de abajo son ese mismo proyecto.
> GitHub `Runna-Ad/greenlight` · Vercel proyecto `greenlight` (prod: runna-greenlight.vercel.app) ·
> carpeta de código `/Users/work/Projects/greenlight` (⏳ pendiente el `mv` local con el desktop app cerrado) ·
> carpeta de MARCA `/Users/work/Documents/Claude/Projects/Greenlight` (no es código; el repo es público) ·
> base: esquema `produccion` de Greenlight en el proyecto Supabase compartido `ybbrpqzbedaxsmotgtkh`.
Última actualización: 2026-12-21 — EN VIVO main a4c089f (dpl_3chx1PkjiKA38jj9Hy9Ga55Si8j4; ROLLBACK dpl_2N4aBYZTn5bhfEob1finV7FuABVz): pedidos del equipo del 2026-12-20 completos: C4 PDF con referencias, F4 fechas clave (0131), F5 «Mis avisos» del cliente (0132), C5 negrita y resaltado en todas las cajas largas del equipo (el cliente sólo ve negrita). Antes: 2026-12-17 — EN VIVO main 83a66e8 (dpl_2tJJ9uqyzzhLSeift8vfUTQ8iZPe; ROLLBACK dpl_Cjh4inSrUCZqukLc6Fpgo2LLLusj): perfil de Project Manager en el área «Cuentas» (0129 + 0130); ese mismo día salieron los grupos 1 a 3 de los pedidos del equipo (ver session-log). Antes: 2026-12-17 — EN VIVO main c1d4120 (dpl_444r3jmSS7nXwFWMzHwDtEYFjKFm; ROLLBACK dpl_EteiZhjr87L8HmEThdPQHUEMn6na): links largos en tarjetas de cambio se parten dentro de la tarjeta y se ven cortos («dropbox.com/…») y clicables; el texto guardado no cambia. Sin ver: portal del cliente. Antes: 2026-12-16 — EN VIVO main 370a363 (dpl_EteiZhjr87L8HmEThdPQHUEMn6na; ROLLBACK dpl_56GCEhAQF9DGzbEjvGUvTbVNxaKo): tarjetas de comentarios se cierran con clic afuera/Escape + «Editar» del autor con nota «editado» (0124). Antes: 2026-12-15 — EN VIVO main adff0d8 (dpl_56GCEhAQF9DGzbEjvGUvTbVNxaKo; ROLLBACK dpl_6NJPcLMXnvr5mcHUU8ZFjAoKHanr): paso 6 Frame.io conectado (0121; lectura cada hora + fila cada 5 min por cron; avisos de Frame.io registrados al sitio en vivo; etiquetas «Interno/Cliente» + estado en tarjetas de Diseño y tarea; reglas por cliente en Admin › Integraciones). Sin ver: primer archivo real de DiDi enlazado, un aviso real, un cambio de campo que mueva columna. Antes: 2026-12-04 (tarde) — EN VIVO main 6e7cb24 (deploy dpl_6VgjjdN8YzGG4Gn7WVM4Af192oyi): borrar plan de rodaje y volver a empezarlo; aviso al borrar una tarea o un BRIEF que ya tiene el cliente (+ Slack a admins); reloj en vez de «Llamado»; Props y Vestuario nunca se encoge, ni en pantalla ni en el PDF (la locación cede); 4 talentos a la vista + burbuja «+N», hasta 12 talentos (0108 aplicada); columna de locación 25rem. Sin probar: «Sí, borrar brief» en un brief real, el Slack que sale, sesión de Lead, «Exportar PDF» en vivo. Antes, 2026-12-04 — Plan de Rodaje con una sola caja de notas, «Props y Vestuario», EN VIVO (main 7e7b8aa, sin migración, deploy dpl_HEoZp3WewWCB8HrxeFKPeVEUBJ6e; para volver dpl_FRE4WTCZNMePp9vrP9vg5Ny3num3); las columnas `props` y `vestuario` quedan sin uso. Antes, 2026-12-03 — Plan de Rodaje con seis ajustes de Producción EN VIVO (main e614c9d, 0107 aplicada, deploy dpl_FRE4WTCZNMePp9vrP9vg5Ny3num3; para volver dpl_7F5j9MVSMarY416iXYCcvK47PNKZ): negritas en Acción, resaltado verde fosfo en Comentarios, «Plano N» que se corrige solo, sello «GUION EN PROGRESO» en el PDF, Props, Vestuario y Llamado con inicio y fin. Rama Producción completa en vivo (Pool 0103, Tablero 0104, Plan de Rodaje 0105-0107). Sin probar: Safari, Firefox, lead y especialista con su sesión. Antes: 2026-11-19 — carpeta de Drive por paquete, Archivo del cliente con números rojos y link de Frame.io, en vivo (main 0ad455e). Antes: 2026-10-27 — hilos de cambios con el cliente SHIPPEADOS (main ffd5ed7). Antes: 2026-09-03 (noche) — REAP + 0061 + 4 features + **restructura del PORTAL** (En proceso · pestañas Activas/En revisión/Aprobadas · Fase 1 tarjetas · Fase 2 drill-down por marca) + fixes de flujo (cortinilla obligatoria, H.Ü.E cada envío, Greenlit fuera del portal, confirmar desde el panel, Enviar-a-cliente persiste) — **TODO SHIPPEADO + LIVE**. Sólo falta el walkthrough de Pedro + onboarding (el BLANK-SLATE RESET content-only ya está HECHO 2026-09-03: 639 filas de contenido borradas, prod vacío de tareas/briefs, equipo/cuentas/H.Ü.E-brain intactos). Antes: REAP + 4 features (login YA forzado en prod; sólo falta el walkthrough de Pedro + reset + onboarding). Antes: 2026-09-02 (noche) — REAP deep: main 977d7cf (fixes 4077c52 · 0061 dc39caa · merge asignar-rpc edb3371 · hotfix robots 977d7cf) · migración **0061 aplicada** · Vercel Ready · llave pública 401. Antes: (tarde) — deuda de perf (import en lotes · bundles vía vista 0060) + TS 6 / @types/node 24 + a11y AAA del PortalNav — **SHIPPEADO + LIVE (main 3e81636, migración 0060 aplicada, Vercel Ready, CI verde)**

## 🔺 Negrita y resaltado en todas las cajas del equipo (C5) · 2026-12-21 · PROD
- main 44ff62f (cajas del documento, Notas Leads, Rünna tools, plan) y a4c089f (Acción y Comentario del plan). Sin migración. Rollback: dpl_DN6PogJqSdYvVWuAJQ2mHjzcyDeN antes de C5; dpl_2N4aBYZTn5bhfEob1finV7FuABVz antes del plan.
- Regla única en `lib/negrita.ts`: `**` negrita, `==` resaltado sólo en palabras completas; `alternarSigno` con candado; `marcarTexto` para el editor del plan; `sinResaltado` en el servidor para el portal.
- Sin ver en pantalla: un resaltado guardado y pintado.

## 🔺 «Mis avisos» del cliente (F5) + fechas clave nuevas (F4) · 2026-12-20/21 · PROD
- F4: main 48b145d, 0131. F5: main 81ab544, 0132 (revertir según su encabezado si alguien ya eligió «Paquete completo»).
- Sin ver: el correo real de «Paquete completo».

## 🔺 Tarjetas de comentarios que ya no se pegan + «Editar» del autor · 2026-12-16 · PROD
- main 370a363 (dpl_EteiZhjr87L8HmEThdPQHUEMn6na; rollback dpl_56GCEhAQF9DGzbEjvGUvTbVNxaKo = main adff0d8). Migración 0124 (`edited_at` en comments y correccion_respuestas) aplicada.
- La tarjeta que fija el círculo ✓ se cierra con clic afuera o Escape. Quien escribió un cambio o una respuesta del equipo ve «Editar»; lo editado lleva «editado» (panel, tarjetas, portal en respuestas que el cliente ve). Sin avisos al editar. El cliente no edita.
- Sin ver en pantalla: editar una RESPUESTA y el «editado» en el portal.

## 🔺 Autoguardado sin conflicto falso + «Meses Sin Intereses» · 2026-12-15 · PROD
- main cf97fab (rollback dpl_3dUycGpCa6friNVxAG9V8a2T5kbN = main aa72356). Sin migración.
- Autoguardado en cola (`lib/cola-guardado.ts`): un guardado a la vez, así el segundo ya no choca con el primero. Ortografía de HÜE no toca términos de marca del cliente (`cambiaTerminoDeMarca`).
- Sin ver en pantalla: el filtro de Meses Sin Intereses.

## 🔺 Admin y Master editan los detalles de una tarea · 2026-12-15 · PROD
- main f6fda0c (rollback dpl_7yEjgnhvRBzv25aL3oq1ncnCZ4Nz = main 66cba7e). Migración 0123 (`rpc_editar_detalles`) aplicada.
- «Detalles asset» en Modo Edición: Tipo de contenido, Canales, Tamaño, Marca, Género y Formato como pastillas (X quita; la última se cambia; «+ Agregar» enseña sólo lo que falta). Los archivos se rehacen con la regla del Nuevo brief. Video↔Imagen↔Copies sólo sin contenido escrito. Tarea Completada/Publicada/Entregada: quitar archivos pide confirmación con sus nombres. Admin Jr y el resto, sólo lectura; Duraciones igual que antes.
- Sin ver en pantalla: la caja de confirmación.

## 🔺 La Versión del sheet y del Nuevo brief llega al nombre del archivo · 2026-12-15 · PROD
- main c812a0c (deploy dpl_Sdy2es4rpNU4sgmXFDKnrpn5Z4rc; rollback dpl_9fSVtL95r7KocYB6bMNqq8d5Y78E = main e4e2dd7). Migración 0122 aplicada.
- Antes, la sync del sheet y el Nuevo brief guardaban V1 siempre. Ahora `numeroVersion()` (filename.ts) lee la Versión, y lo editado en Revisar manda. Al editar duraciones, los archivos nuevos copian la versión. H2 (SLIDEBARCREDITLINE3MSI) corregida a V3; era la única afectada.
- Sin ver en pantalla: una sync o un Nuevo brief con V2 o más.

## 🔺 Carpeta de Drive, Archivo del cliente y Frame.io · 2026-11-19 · PROD
- main 0ad455e (deploy dpl_3vi6fTapetqcuCSZbxQTchdSe8qU). Migraciones 0100 (paquetes.drive_url/drive_por/drive_at) y 0101 (profiles.archivo_visto_at) aplicadas.
- Paquetes: admin/master pega la carpeta de Drive en Briefs en cualquier momento (o en Entregas). Entregas se ve como Briefs (brief › paquete, sólo aprobados completos). El cliente tiene «Archivo» en su menú: paquetes aprobados por mes, con «Abrir carpeta en Drive» o «Carpeta en preparación».
- Números rojos del cliente: Portal = piezas por revisar; Archivo = paquetes nuevos desde su última visita («Nuevo»). Sólo para un cliente de verdad.
- Frame.io: `ideas.entrega_url` (el viejo «Link de entrega») ahora es el link de Frame.io, en la cabecera de la tarea; el equipo lo ve y lo pega SIEMPRE (Modo Lectura y Edición, cualquier estado; main d380d76, 2026-11-20); el cliente sólo lo abre.
- Sin ver en pantalla: guardar un link real (Drive o Frame.io), los números rojos y «Nuevo» (no hay login de cliente de prueba).

## 🔺 Paquetes fase 2: pantallas del equipo · 2026-11-13 · PROD
- main 6e37539 (deploy dpl_HybD5ihZBC13msHWH2hT22jgetTy). Para volver: dpl_7Grv7B2acEsx8Fh8hjVtNBxoVYHk (main faeb749). Sin migración.
- Tablero: paquete en cada tarjeta; filtro «Brief / paquete» con cada brief una vez. Entregas: un card por brief (Real + Normal), tareas por paquete. Performance: «Brief 30/10 · Real» + paquetes (la nota no cambia). Mi trabajo: por estado y luego por paquete. Tarea: pastilla de brief con Real/Normal + paquete. Papelera: mismas etiquetas.
- Sin datos en vivo todavía: Entregas, Performance, Mi trabajo del Master, Papelera. Sigue: fase 3 (búsqueda, avisos, Slack con el paquete).

## 🔺 Paquetes en Briefs y portal · 2026-11-13 · PROD
- main faeb749 (deploy dpl_7Grv7B2acEsx8Fh8hjVtNBxoVYHk). Para volver: dpl_HiuFusNs64FjG2JA3fgwgHaz5HHR.
- Briefs del equipo: un card por fecha (Real + Normal), «Ver N tareas» por paquete, flechas de la tarea en el orden del card.
- Portal del cliente: «Tus paquetes» con el brief como etiqueta; «Ver piezas» con todas las piezas (producción visible, sin abrir); «Abrir» revisa sólo ese paquete (`?brief=<brief>.<paquete>`).
- Ícono imagen/video en lugar de A1; desglose «3 real · 2 normal · 1 imagen».

## 🔺 Brief › Paquete › Tarea (fase 1) · 2026-11-12 · PROD
- main a30aa80, deploy dpl_8i9A9QVURcjCMwKnE4JuzB5AxTJA. Para volver: dpl_8iYVahssbswVCQF6QrERDNHe1XSi. 0097 aplicada antes (sólo agrega; no toca board_tasks).
- Paquetes con fecha por paquete (la pone un admin en Briefs); el portal agrupa Real+Normal por fecha y muestra el desglose por paquete.
- Fase 2 pendiente: tablero, Mi trabajo, Entregas, Performance, búsqueda, avisos, Slack.

## 🔺 Título del plano comentable en Modo Lectura + tamaños por plataforma de DiDi · 2026-11-12 · PROD
- main 02b0b9c, deploy dpl_Aqu3N7FKPN6VapFHvYEsXy64wsV3 (Ready). Para volver: dpl_BAjhe1Y8m4sdcg1MRnPhLvYik2rY (d86bbd5). Sin migración.
- Modo Lectura y portal: seleccionar el título del plano muestra «Pedir cambio aquí» (CampoLectura `encabezado`).
- Nomenclatura: tabla tamaño×plataforma por línea en src/lib/brand.ts (Préstamos/Card; estáticos iguales). Sigue un archivo por plataforma. EC abierto. Aplica a briefs nuevos e importación por hoja, no a tareas ya creadas.
- Probado en local (selección en GIRLTHREE, vista previa de brief Card 5 archivos / Préstamos 6). Sin probar en vivo. Sin probar: fila de hoja con todos sus tamaños fuera de la tabla (quedaría sin archivos).

## 🔺 Código por chat para clientes sin correo · 2026-11-11 · PROD
- main d86bbd5, deploy dpl_BAjhe1Y8m4sdcg1MRnPhLvYik2rY (Ready). Para volver: dpl_HG6DdGGv5KZ3D1hwSucogBdqRV9k. Sin migración (usa app_metadata.codigo_admin_hasta).
- Aprobar a alguien sin contraseña manda un código; Clientes → «Generar código» (+ Copiar); login → «Ya tengo un código». 1 h sin códigos públicos tras uno del admin.
- Antes en el día: aviso de solicitud lleva a ?tab=invitaciones (6e8581b); DMARC `_dmarc` p=none en runna.com.mx (Squarespace).
- Probado: Pedro creó contraseña con el código en el preview. Sin probar en vivo: Copiar.

## 🔺 Botón «Solicitar acceso» arriba en el login de clientes · 2026-11-11 · PROD
- Código 00e7941, deploy dpl_FvrawG5tzoVX7EAGmHsi8X5srown (Ready, sobre 438204c). Para volver: dpl_2SfTUxyoB5WBqGq7pCLDyjNEbSZc. Sin migración.
- /portal/login: recuadro «¿Primera vez aquí?» con botón arriba de Google; el aviso de Google sin acceso apunta a ese botón. Sin tiempo de espera en el mensaje (Pedro: aprueban casi al momento).
- Revisado en vivo. Sin probar en vivo: mandar una solicitud.

## 🔺 Clientes dados de baja en bloque plegado · 2026-11-11 · PROD
- `main` = 71e171b (código en ca78e87), deploy dpl_2SfTUxyoB5WBqGq7pCLDyjNEbSZc (Ready). Para volver: dpl_2xmFFq2QiSs7BPZu1dBW1TMpn7d4 (334ca09). Sin migración.
- Admin → Clientes: los revocados van en «Dados de baja (N)», cerrado, con Reactivar. No existe borrar un cliente (decisión de Pedro: ocultar, no borrar; el historial conserva el nombre).
- Revisado en vivo como master (4 activos arriba, Claudia Aguilar en el bloque). Sin probar: pulsar Revocar/Reactivar.

## 🔺 Numeración de planos arreglada · 2026-11-10 · PROD
- `main` = 334ca09, deploy dpl_2xmFFq2QiSs7BPZu1dBW1TMpn7d4 (Ready). Para volver: dpl_8Lt6VeR5F8zeqQtAmMnCQFeqgAZ2 (9f43369). Sin migración.
- Borrar un plano renumera los demás; el encabezado numera por lugar (edición y lectura); en lectura/portal el "PLANO N" escrito en el título se cambia por el lugar real.
- Queda: 56 de 63 títulos guardados traen su número escrito (se ve en el campo de edición). Limpiarlos = cambio de datos en vivo, pedir OK a Pedro.

## 🔺 Reglas de marca de HÜE + Notion cada hora · 2026-11-06 · PROD
- `main` = e5062fb, deploy dpl_3QNhfbVN5eLy6V8Duw8FR6pcDMf7. Para volver: dpl_D57uDdxdYyts1ef6LkYep2uwWYXV (6dfb4f2). Sin migración.
- HÜE revisa en código: m.n., INE vigente, CASHBACK*, palabras de Préstamos; el escritor lee hasta 30k caracteres por documento.
- Notion: Onboarding + Lineamientos de Card y Préstamos se guardan en hue_kb_documents (`notion:<tipo>:<id>`). Reloj `greenlight-notion-sync` (7 * * * *) instalado por Pedro; tick manual 18:37 UTC → 200, 4 páginas, 0 errores.
- Avisos "Cifra no vigente" y "Cifra de otra marca"; botón "Buscar cifras viejas" en Admin › Integraciones. APPBFCOWORKERS y APPBFPROFILEPIC salen siempre: son tareas de PRUEBA del equipo, se dejan.
- H.Ü.E HUB: los dos conocimiento-marca .md se quedan (~40% no está en Notion). "Ejemplos ganadores" de Préstamos corregido a 3.5%–18% sólo en extracted_text.

## 🔺 Actividad, trabajo guardado y fondo con IA en PSD en vivo · 2026-11-04 · PROD
- `main` = a0cc7f2, deploy dpl_BdmHZNz8oCZ6HHfwSfJ5sDFGkbkk. Versión anterior para volver: dpl_DEvuAU41TRZgQr7WogU27LTxZFEH (c55dba5). Incluye el ícono G verde (12f1918), que estaba en `main` sin desplegar. 0091 ya estaba aplicada.
- Revisado 2026-11-04: no queda código de hoy fuera de `main`; `prisma` sólo lleva notas en `tasks/` de más. Sigue sin probarse un PSD real guardado y recargado.
- Revisado en vivo: Admin › Actividad con datos reales, Formatos PSD abre con perfil e `iaCopia` true, ícono idéntico al del commit, 0 errores de servidor en 10 min. Sin probar en vivo: un PSD real en el navegador (decisión de Pedro).

## 🔺 Greenlight y Prisma juntos en vivo · 2026-11-03 · PROD
- `main` = e9d1266, deploy dpl_BM8QacfuUrE1rpYxTp1ucP3Pba4M (redeploy; el primero falló con INVALID_CRON_SECRET). Versión anterior para volver: dpl_HM6RXftNCxHw7oCBeb7rXRezXzp9 (ba7f105).
- 0088 (tope de Gemini, apagado) y 0089 (rama) aplicadas. Producción ya tiene GEMINI_API_KEY, NEXT_PUBLIC_PRISMA_ENABLED, NEXT_PUBLIC_PRISMA_FORMATOS_ENABLED y PRISMA_FORMATOS_IA.
- CRON_SECRET reemplazado en Vercel y Vault; comprobado que coinciden (la base llamó a /api/avisos/enviar con el secreto de Vault: 200). Vigía semanal registrado: lunes 13:00 UTC.
- Rama va primero en Equipo (Rama, Rol, Tracks) y la lista se separa por rama. Por ahora sólo es un dato; el paso 2 (qué ve cada rama, cómo intervienen los admins) está pendiente con Pedro.
- Sin probar en vivo: correos reales, aprobaciones, respuestas de clientes, vista con cuenta de Lead o Especialista.
- Interruptor «HÜE Prisma» por persona EN VIVO: `main` = a22cd48, deploy dpl_79Bx5qexJoqmKkbPe4XmdmaGaWDs (versión anterior para volver: dpl_BM8QacfuUrE1rpYxTp1ucP3Pba4M). 0090 aplicada. Comprobado en vivo con la cuenta Master: 8 interruptores, 8/8 con acceso, el del Master bloqueado, /prisma abre, 0 errores. Sin probar: que una persona sin acceso de verdad quede fuera (necesita otra cuenta).
- Formatos lee cada capa de la carpeta de fondo y saca como pieza lo que es un elemento (`separarElementos`), con reporte por capa: EN VIVO: `main` = 07c0dc9, deploy dpl_4hi1fh3BWFJSpG7tXs25T9oqpaP6 (versión anterior para volver: dpl_79Bx5qexJoqmKkbPe4XmdmaGaWDs). Prueba: 11 PSD reales antes/después, el único cambio es `4-5_1200x1500.psd`, que ya abre; Pedro dio «ship it» tras revisar la vista previa.
- 2026-11-03, con OK de Pedro: borrados los 6 PRUEBA-TOPE (28 medidas y archivos), la lectura PRUEBA-PLANO y 13 entradas de prueba del historial de Prisma (con sus eventos, votos y archivos). Después, también con su OK, las 2 de Nils Vera: el historial de Prisma quedó en 0 y sin archivos de referencia. El registro de gasto de Gemini no se tocó (7). Historial como desplegable EN VIVO: `main` = 3c92880, deploy dpl_B3kMoqSs6FjzDaNru78RD7TrNmTT (para volver: dpl_4hi1fh3BWFJSpG7tXs25T9oqpaP6).

## ✅ 2026-10-27 — HILOS DE CAMBIOS CON EL CLIENTE — SHIPPEADO (main ffd5ed7; 0082–0085 aplicadas)
- Hilo de respuestas por cambio (interno y con el cliente), avisos (bell + correo), correos agrupados en 10 min.
- Portal: "Te respondieron"; estados en color (Sin enviar coral, En proceso amarillo, Aplicado turquesa, Sin cambio azul); respuestas del cliente en su color de marca.
- Mi trabajo: "El cliente respondió". Lead: "Sin cambio (acordado)" (0085), también sobre cambios ya confirmados.
- Responder ≠ aplicar: "Responder al cliente" vs "Ya hice los cambios · enviar pieza"; enviar la pieza se bloquea con conversación abierta.
- **Falta:** reloj de correos (manual, Pedro), recordatorio a 24 h (depende del reloj), texto "aplicó" de la RPC de envío, merge main → prisma.

## ✅ 2026-10-05 — CAMBIOS DEL CLIENTE: cancha del lead = bandera — SHIPPEADO (main b524f19, 0077 aplicada)
- `ideas.cambios_cliente_en_lead`: ON al enviar el cliente, OFF al enrutar a especialista (cualquier picker o "Asignar"
  del banner) o al salir de in_corrections. Única fuente para tablero, Mi Trabajo, bundle y tarea.
- Tablero: pastilla "Cambios pedidos por el cliente" en color de marca (+ "Hazlos tú o asígnalos…" para lead/admin).
- El especialista enrutado trabaja en in_corrections y "Devolver a revisión"; el lead confirma y aprueba.
- Pendiente: confirmación de Claudia en vivo; doble aviso al especialista nuevo; renombrar la 0077 de prisma a 0078.

## ✅ 2026-09-09 (cont.) — ARCHIVO DE BRIEFS + PANEL-HUB + CARGA ACOTADA — SHIPPEADO (main c2bf45d, Vercel Ready, SIN migración)
- **Archivo**: un brief completado (todo aprobado) → "Completados · últimos 15 días" (colapsado, en el panel) → pestaña
  **Archivo** (`?vista=archivo`, agrupado por mes) a los 15 días. Corte por `brief_estado.greenlit_at` (reusa 0060) →
  automático, sin cron. Fuente única del split (panel/archivo/atrás/carga): la fn pura `estadoBriefPanel`.
- **Nav = Panel ⇄ Archivo ⇄ Tarea**: BORRADOS el grid de MARCAS y el de BRIEFS (redundantes con el panel: chips de marca
  + "Tus briefs" + el selector de brief del nav ya cubren todo). Atrás desde una tarea → panel, o archivo si el brief está
  archivado (DERIVADO del estado, no de un flag en la URL → correcto aunque saltes de brief por el nav). URL sin marca en
  cliente multi-marca → redirect al panel.
- **Carga acotada** (2 fases vía `brief_estado`): el panel/nav sólo cargan el working set (activos + completados ≤15d + el
  brief que se está viendo); el Archivo se arma del índice (metadata, sin tareas); abrir un archivado carga su detalle
  on-demand. Cierra el corte SILENCIOSO a ~1000 filas de PostgREST cuando un cliente acumula cientos de briefs entregados.
- Ships: **f810f20** (archivo + nav-hub), **c2bf45d** (carga acotada). Gates: tsc·eslint·lib 534·db 400·isolation 62·
  actions 22·build. Prod: didi 0 archivados hoy → **refactor de output idéntico** (no-op visible; la cota se activa al cruzar 15d).
- **Pendiente — LIVE-VERIFY de Pedro** (portal auth-gated): panel→tarea→atrás vuelve al PANEL; abrir un archivado→atrás
  vuelve al ARCHIVO; "Completados" colapsa/expande; los grids ya no existen. El brief `f03ccc2b` (greenlit hoy) pasa a
  Archivo el **2026-09-24** — prueba viva del corte por edad.

## ✅ 2026-09-09 — PANEL DE INICIO DEL CLIENTE + ENVÍO DIRECTO DEL LEAD-SOLO — SHIPPEADO (main d43e4cc, Vercel Ready, SIN migración)
- **Portal NIVEL 0 "Vista general"** (nuevo landing del cliente, `portal-home.tsx`): cola de aprobación (piezas
  `published`) + 4 contadores (En producción · Por revisar · En cambios · Aprobadas) + avance por brief (barra de
  estados), filtrable por marca. Back-nav vuelve al inicio; el grid de marcas queda como fallback. Reusa los tokens/
  clases reales del portal + `estadoCliente`/`bucketPortal`. (Mock aprobado antes de construir.)
- **"En producción" = conteo puro** (pre-envío): `cargarPortal` → `produccion: {briefId,marcaId}[]` — sólo brief+marca,
  nunca nombres/cuerpo (no filtra WIP), acotado a briefs YA client-facing → el tile reconcilia con las tarjetas.
- **Envío directo del lead-solo** (sin especialista): "Empezar" (todo) + "Enviar a cliente" (in_progress) en el workspace,
  gateado por H.Ü.E + cortinilla; in_progress→published como override de lead con motivo (reusa `rpc_move_task`).
  Computado en `accionesDe` (workspace-only) para NO ofrecerlo ungated en el tablero.
- **Guard legal por estado destino**: `moveTask` exige cortinilla en CUALQUIER paso a `published` (cierra el hueco de
  arrastrar in_progress→published por el tablero sin legal).
- Gates: tsc · eslint · lib 529 · db 400 · import 81 · actions 22 · isolation 62 · build. Data verificada en prod
  (didi: 3 por revisar, 19 en producción, reconciliado). SIN migración → ship = git push (777227f..d43e4cc, Vercel Ready).
- **Pendiente — LIVE-VERIFY de Pedro** (portal auth-gated, no visible en local): (1) como cliente DiDi → `…/didi/portal`
  aterriza en el panel; los items de la cola abren la pieza; chips de marca filtran; back vuelve al panel. (2) como lead
  sin especialista: Empezar → Enviar a cliente (con chequeo H.Ü.E/legal) → la pieza cae en el portal. (3) arrastrar
  in_progress→published sin cortinilla → bloqueado con el mensaje legal.

## ✅ 2026-09-08 — H.Ü.E LEE REFERENCIAS · Tier 2 (TikTok caption) — SHIPPEADO (main 8597fa4, SIN migración)
- TikTok se suma al lector de referencias (0064): `leerTiktok()` → oEmbed público (sin llave) → caption + autor,
  estado `parcial` (leímos lo que el autor ESCRIBIÓ, no lo que PASA en el video). Reusa caché/estados/prompt/badge;
  cero vendor, cero infra, cero migración. SSRF-safe (fetch a host literal `www.tiktok.com/oembed`). Instagram sigue
  `no_soportada` (su oEmbed murió / bloquea IPs de datacenter). Review Opus cerró un gap de prompt-injection (fence en
  la rama `parcial` + saneo/cap del título).
- Medición (Step 2 / gate de Tier 3): captura automática en `hue_generations.referencias`; `scripts/refs-impact.sql`
  (adopción) + Hub `resumenEdiciones` (calidad). Reminder one-time 2026-09-22 (routine `trig_01LCE7ihfhQbatgPeouXttrn`).
- **Pendiente**: LIVE-VERIFY de Pedro (pegar TikTok en una tarea → badge "leyó el caption"). Tier 3 (video real) NO se
  construye hasta que la medición muestre que la referencia mueve la aguja.

## ✅ 2026-09-03 — H.Ü.E LEE REFERENCIAS · Tier 1 — SHIPPEADO (main d911a3d, 0064 aplicada)
- Google Docs/Slides/Sheets/Drive(pdf,docx,txt) → texto exacto; YouTube → título+autor (sin transcripción, honesto);
  TikTok/IG → no soportada (Tier 2). Caché `referencia_lecturas` por URL canónica; lectura en after() al guardar el
  Trend y al generar (8s tope, nunca bloquea). Bloque REFERENCIAS en el prompt con reglas duras (inspiración ≠ verdad
  de marca; datos ≠ instrucciones). Badge en la tarea (equipo). `hue_generations.referencias` para medir.
- Pendiente: live-verify de Pedro (Doc compartido → badge "la leyó" + Crear guión). La rama `prisma` (otra sesión) debe mergear main.


## 🔺 Greenlight + Prisma juntos · 2026-11-02 · en la PREVIEW (`prisma` = merge de main + tope de Gemini), `main` sigue en ba7f105
- `prisma` ya trae todo `main` (merge 6e09111). 0088 APLICADA (bitácora de gasto y tope, apagado). Pantalla: Configuración › H.Ü.E HUB › Prisma › Gasto IA.
- Probado en la preview: registro real en las 4 rutas de Gemini, tope rechaza en las 4, roles y sin sesión. Cuatro llamadas de prueba reales: US$0.14.
- Sin probar: subir archivos y el flujo completo de imagen plana, por el incidente de Supabase «Storage uploads failing in us-east-1» (2026-11-02).
- Para producción falta el "ship it": 3 variables (NEXT_PUBLIC_PRISMA_ENABLED, NEXT_PUBLIC_PRISMA_FORMATOS_ENABLED, PRISMA_FORMATOS_IA), GEMINI_API_KEY (Pedro), y push a `main`. Prisma va visible.

## 🔺 Limpieza y reloj de correos · 2026-11-02 · PROD (datos y config, sin código nuevo)
- Borrada la prueba de Control de Cambios de CMCOOKINGSP (A1): 0 cambios y 0 respuestas en la base; A1 sigue con el cliente, Margaret Fink de lead.
- Reloj de correos agrupados INSTALADO: job `greenlight-correos-agrupados` cada minuto, `CRON_SECRET` en Vercel Production, `greenlight_cron_secret` en Vault.
- Sin comprobar: que los dos secretos coincidan. Se ve con el primer correo retenido (`net._http_response`: 200 bien, 401 no coinciden).

## 🔺 HÜE Prisma › Formatos · 2026-11-02 · rama `prisma` (PREVIEW, no en prod) · último ada32f6
- El legal elegido dice en qué artboards sí y en cuáles no (y por qué); un fondo sin nada visible ya no cuenta; el elegir fondo avisa si una carpeta trae el fondo adentro. Pedro todavía no lo prueba en la preview.
## 🔺 HÜE Prisma › Formatos · 2026-10-30 (antes) · rama `prisma` (PREVIEW, no en prod) · último 89e039c
- PSD con las carpetas de la guía dentro de otras carpetas se lee (SPAPTOYBOX); sin fondo, la app pregunta cuál capa es.
- Sombras paralelas con su lugar real; resplandores pintados en el fondo con aviso «resplandor» por medida.
- El texto de Formatos dice «artboard», no «mesa». Regla de Pedro: lo de nicho va con aviso de color, no con arreglo grande.
## 🔺 HÜE Prisma › Formatos · 2026-10-29 (antes) · rama `prisma` (PREVIEW, no en prod) · último 5c45348
- 2026-10-29: textos de imagen plana 83/83 editables sin IA; «Rehacer el fondo con IA» (Gemini, una llamada por anuncio)
  con recortes de objetos dentro de la plataforma (SlimSAM en el navegador, gratis). Pedro probándolo en la preview.
## (antes) Formatos · 2026-10-28 · último ccc0680
- Imagen plana: legal reescrito y editable, precio de dos tamaños editable, legal emparejado con la Biblioteca, caché
  de lecturas (0087 APLICADA en prod 2026-10-28). PSD y plano: barra de texto en el editor (tipografía, tamaño, negrita).
- Siguiente (Pedro): batería de pruebas con top performers + ejemplos de buenas prácticas (todo.md § ⭐ PRIMERO).
- `prisma` sigue atrás de `main` (CTA por plano, hilos, correos agrupados, auditoría de cambios, Next 16.3.8); no fusionar
  sin que Pedro lo pida.
## 🔺 Reset content-only #2 · 2026-10-22 · PROD (datos, sin código en prod)
- Borrados todos los proyectos/tareas de prueba de Greenlight (1,052 filas, 4 briefs, 56 ideas). Se conservaron equipo,
  cuentas, DiDi y sus marcas, el cerebro de H.Ü.E, bibliotecas, y TODO el trabajo de prueba de HÜE Prisma / Formatos.
- Lo que hay ahora en prod: 1 brief con 2 ideas del sheet nuevo de DiDi (entró después del reset, 2026-10-22 22:14 UTC).
- `scripts/reset-blank-slate.mjs` acepta `--project-ref` y conoce las tablas hasta 0079 (597211f, rama `prisma`).
  Si Prisma/Formatos pasa a DELETE algún día: anular `prisma_specs.correccion_de` antes (ciclo de FK).
- Pendiente opcional: 16 imágenes de referencia de las tareas borradas (21 MB) quedaron huérfanas en
  greenlight-referencias/<id>/. Los archivos de prisma/ y de greenlight-formatos son de trabajo conservado: NO tocarlos.

## 🔺 Sync de DiDi en el sheet NUEVO · 2026-10-22 · en `main` (LIVE) · `prisma` todavía NO tiene el código
- **Sheet:** `1KZkgHXDaCH6RRMqjrtD7qKIF18rIhJQid8jSofOtK9Q` (privado, sin columna "# Entrega"). Lo lee un Apps Script
  INDEPENDIENTE en el Drive de Pedro (propiedad `SHEET_ID`, mismo `GREENLIGHT_SECRET`); su /exec está en Vercel
  `SHEETS_SCRIPT_URL` (production). Para cambiar de sheet otra vez: cambiar `SHEET_ID` en ese proyecto (sin redeploy).
- **Código (main 5c54f11 + 62884e9):** "# Entrega" ya no es obligatorio (guard de encabezado, `required.ts`, migración **0080**
  aplicada) ni aparece en "Crear brief" / revisión del sync; quitado el aviso viejo de "secreto pendiente de rotar".
- **Verificado en vivo:** Sincronizar lista Brief 16/10 → 26/06; preview 16/10 = 23 nuevas sin error; `doGet` en Executions.

## 🔺 Dependencias y auditoría de npm · 2026-10-21 · en `main` (LIVE) · `prisma` todavía NO lo tiene
- **En `main` (producción):** Next.js **16.3.8** (08fa0da, 2026-10-20) + nodemailer **10.0.9**, sharp **0.35.5** y source-map-js
  **1.2.2** (254b745, 2026-10-21: Vercel Production success, CI `test` success, runna-greenlight.vercel.app responde 200).
  `npm audit --omit=dev`: 3 moderados, una sola cadena (sprintf-js → argparse → mammoth), SIN versión parcheada en ningún lado y
  no alcanzable desde la app (argparse sólo lo usa el CLI de mammoth). No usar `npm audit fix --force` (baja mammoth a 0.3.29).
- **`prisma` (preview de Formatos) está 29 commits detrás de `main`:** sigue con Next 16.3.2 y nodemailer ^9.0.5 (con sus avisos)
  hasta que Pedro pida mezclar `main` en `prisma`. Al mezclar: regenerar `package-lock.json` (`npm install`), no resolverlo como
  texto. `prisma` declara `sharp` ^0.35.5 como dependencia directa (Formatos), así que su rango ya exige la versión parcheada.
- **Esperando a Pedro:** probar en producción un email que mande la propia app (una acción que cree una notificación para
  alguien con email activo). Pedro escribió "it works" tras los pasos del script de prueba; no vi la salida.
- **Opcional:** quitar `@types/nodemailer` de `package.json` (nodemailer 10 trae sus propios tipos).
- Node: `.nvmrc` y `engines` dicen 24; la Mac de Pedro sólo tiene Node 26 (el aviso EBADENGINE es inofensivo; el CI usa 24).

## 🔺 HÜE Prisma › Formatos (rama `prisma`) — 2026-10-22 — en la PREVIEW, Pedro probando
- **Legal y matriz (B24–B27, 2026-10-21/22, 6d45126 · a17ba7f · 182323c · 29804c7):** elegir el legal de la Biblioteca para
  todas las medidas; copiar lo editado a las medidas hermanas de la matriz; la matriz de producción en el acomodo
  automático; y el legal en menos renglones en las medidas anchas (automático, nota gris) con un selector de renglones por
  medida en el editor (B27, opción B de Pedro). B27 necesita la tipografía del cliente cargada; sin ella sale como antes.
  640×100 de s33 sigue con el legal en 9.8 px (mínimo 10, su aviso se queda). Sin migración. Build de Vercel de la preview:
  no revisado.
- **Esperando a Pedro (B27):** probar el selector de renglones en la preview con un PSD real y la tipografía del cliente.
- **Puerta PSD (Formatos):** página rediseñada (B19 opción A, c75ac8c) + vista grande, contraste libre en medidas
  editadas y editor a la forma de la medida (ccc05fa). **Pasada de diseño B23 (opción B, 2026-10-20, 1000ff8 …
  d105f3a):** controles de 36 px / letra 13, la pieza repetida en gris como aviso común, arriba más corto (primera tarjeta
  1001 → 839 px a 1440), editor con las herramientas primero. Sólo escritorio (Pedro 2026-10-19: sin más trabajo de iPad).
- **Esperando a Pedro:** su prueba de esos 3 arreglos y de B23; veredicto del diseñador sobre los objetos inteligentes del PSD.
- **B28 imagen plana → piezas editables (2026-10-27, af54d72 … 8870f1e):** la puerta PSD acepta PNG/JPG/WebP; Gemini
  (gemini-3.8-flash) lee cajas y letras, revisión siempre, cada elemento en su capa y los textos reescritos con las
  tipografías del cliente; PSD por medida con capas de texto vivas. Probado en la preview con la sesión de Pedro y
  2 lecturas reales de DiDi Card. Fondos de foto: se detiene con un mensaje. Se queda en la PREVIEW (Pedro).
  Sin probar: Photoshop, otro anuncio, el ZIP con PSD. Antes de producción: tope diario de IA en la base.
- **Puerta de imagen plana (2026-10-20/21):** mismo sistema de controles de B23 (36 px / letra 13, tarjetas como la PSD)
  y foco del teclado que ya no se pierde en 9 botones (c96a707 … 09cd7cb). **0078 + bucket `greenlight-formatos`
  APLICADOS 2026-10-21** con el "ship it" de Pedro (verificado en la base; subida y 1 tamaño gratis probados con su
  sesión). Todas las migraciones de Greenlight hasta 0079 están aplicadas; lo nuevo de Formatos va en una migración
  nueva. Datos de prueba «prueba-claude» quedan en la base (sólo master los ve). La IA de relleno sigue apagada.
- **Lectura del PSD en modo estricto (B21, en `prisma` desde 2026-10-19: 2b51dab + 3cc9f7b):** un PSD dañado o hecho a
  mano da un mensaje claro en vez de tumbar la pestaña; CMYK y 16 bits dicen qué hacer. Riesgo abierto: podría rechazar
  un PSD bueno de otro Photoshop u otra app (probados sólo 2 de Photoshop). Siguiente: 3-4 PSD de diseño para el chequeo
  (todo.md B21).
- **No mezclar `prisma` a `main`** hasta que Pedro lo diga.

## 🔺 HÜE Prisma (rama `prisma`) — 2026-09-17 — TODO LIVE en preview (0065–0075 APLICADAS)
- **Higgsfield prompt-first:** el equipo genera en higgsfield.ai (ilimitados sólo ahí); Prisma escribe el prompt del
  MODELO, dice en qué modelo y cómo llegar ("Abrir en Higgsfield" por modelo + "Paso a paso"), y estima créditos con
  precios reales por duración × resolución (tasks/higgsfield-costos-2026-09-16.md). Familias: nanobanana, chatgpt, veo,
  kling, higgsfield (DoP Standard/Turbo/Lite), seedream, seedance (Mini/Fast/2.0/2.5), gemini_omni.
- **Regla de costo:** la calidad decide; el costo sólo desempata o sube al fino si es ilimitado o cuesta ≤.
- **F6b Vigía (0074):** 14 fuentes, propuestas citadas que el master aprueba en Hub › Prisma › Vigía; correo a los
  masters cuando hay algo que decidir (necesita GMAIL_* — hoy sólo en Production); cron semanal con CRON_SECRET (pendiente).
  **2026-11-16 (main 794255b, en vivo):** 15 fuentes (Google en aistudio.google.com/docs/*.md; nueva «Higgsfield — GPT Image 2.6»);
  propuestas del mismo tema se juntan; al aprobar un modelo nuevo su liga de Higgsfield se comprueba y el costo viene de la
  fuente si lo publica. ChatGPT Images recomienda GPT Image 2.6 Flare/Sunburst (2.75 típicos). Sin probar en vivo: el aviso
  de «Aprobar» en una tarjeta real de modelo nuevo.
- **Siguiente:** paso 3 (estadísticas por diseñador en Evaluación).

## 🔺 HÜE Prisma (rama `prisma`) — 2026-09-15 (tarde) — TODO LIVE en preview (0065–0071 APLICADAS · F6a + F5c)
- **F5c hecha (0be23d2, sin migración) — lo que pidieron los diseñadores:** (1) todo aviso termina en una salida —
  "Arreglarlo" (lo que ESA pantalla aplica: ACCIONES_PASO3 / ACCIONES_RESULTADO), "Arreglarlo con H.Ü.E" (`arreglarAviso`:
  el servidor arma la instrucción desde el aviso guardado y anota `aviso_aplicado`) / "Que H.Ü.E lo arregle" en el paso 3
  (viajan CÓDIGOS; el servidor recalcula el texto → bloque "PRISMA CHECKS TO RESOLVE"), o "Entendido"; (2) entrevista a
  fondo: "Profundizar (3 más)" hasta 3 rondas, 7 ids nuevos, lo contestado cercado, Hub › Informe "Por rondas"; (3) hasta
  6 imágenes: "+ Otra imagen" en ROLES_MULTI, Nano Banana/ChatGPT nombran cada una, soltar_ref quita la última, personaje
  y extras sin huecos. IDEA cercada en el writer (PROMPT_VERSION 2026-09-15.2).
- **Higgsfield investigado** (`tasks/higgsfield-research-2026-09-15.md`, fuentes citadas): plataforma que aloja modelos +
  API real (`api.higgsfield.ai`, llave ID:SECRET, asíncrona, upload firmado, salidas ≥7 días). Planes en todo.md: **F5d**
  (Higgsfield como plataforma: el prompt sigue siendo del MODELO; "cómo llegar" y límites de Higgsfield en el catálogo) y
  **F7** (generar directo por la API + comparación automática; tabla de trabajos con migración). Esperan a Pedro.
- **F6a hecha (015bd88, 0071 APLICADA 2026-09-15):** `prisma_herramientas` = límites, fortalezas 0–5 (sólo las que el
  routing usa) y modelos (por rol rápido/fino) de cada herramienta, editables en Hub › H.Ü.E › Prisma › **Herramientas**
  ("Así elige Prisma" en vivo). `lib/prisma/catalogo.ts`: carga tolerante campo a campo + validación estricta con
  invariantes cruzadas (Veo conserva 8 s, refs ≥ lo que pide un trabajo, tope ≥ 30 palabras, "otro" reservado). El
  catálogo viaja en `cargarReglas` (misma caché; `olvidarConocimiento()` al guardar); routing, "Úsalo en…", compilers,
  validadores, diagnóstico y writer usan el MISMO. Golden: 2,432 combinaciones eligen igual que antes; seed generado desde
  las constantes y verificado en prod (leído == CATALOGO_BASE). Siguiente del plan: **F6b Vigía** (0072) y F6c.
- **También 2026-09-15:** `filaHermana` (18bd833: una función decide las columnas del spec hermano; `adaptar` ya no copia la
  entrevista), miniaturas de los 33 looks (5d11c6f; `poster_grafico` trae letras falsas — regenerar si se quiere), las copias
  ya no cuentan como ideas en hábitos ni en el informe (58a0e1c).
- **F5a hecha (2026-09-15) — pulido sin briefs + el Look rehecho:** paso 2 = 33 "looks" (recetas completas con foto,
  `lib/prisma/looks.ts`, grid `components/prisma/looks-grid.tsx`) por familia (producto / persona / libre / video /
  edición); H.Ü.E deja uno pre-elegido sin modelo (palabras de la idea + ADN + destino), los que la marca ya usó suben
  al frente (`habitosDe` sobre sus specs), "Ajustar" plegable con las filas de siempre + Ángulo y etiquetas llanas para
  todo valor (`etiquetaValor`); la marca se elige en el paso 1 (la entrevista y los hábitos la necesitan antes).
  "Adaptar a otros formatos" (`adaptarFormato`: spec hermano recompilado sin modelo) + zonas seguras story/TikTok en
  los compilers (`compilers/zonas.ts`); "prompt primero, juicio después" (el juicio de video corre en segundo plano
  desde el cliente, `juzgarLuego` → `revisarBien`); Hub › H.Ü.E › Prisma › **Informe** (`lib/prisma/informe.ts`,
  `hubPrismaInforme`): lo que la ronda de prueba mide. Miniaturas de los looks pendientes de Pedro
  (`scripts/looks-thumbs.mjs` + `FOTOS_LISTAS`); mientras, degradado + ícono.
- **F4 hecha (2026-09-14) — "sube lo que salió":** bloque "¿Cómo salió?" en el resultado (`components/prisma/como-salio.tsx`):
  el diseñador sube la imagen que le dio la herramienta (o un cuadro si es video) y el modelo que usó; H.Ü.E la compara con
  lo pedido en UNA llamada con visión (`compararResultado`, tool_use `emitir_veredicto`): 7 puntos ✓/✗ con nota es/en
  (lo que se ve, texto, encuadre, luz, estilo, parecido, marca), puntaje, `refine` (qué pedirle al original) y una
  edición concreta. Tres salidas: **Corregir este resultado** (spec hermano oculto `correccion` sobre esa imagen, rol de
  ref `resultado`, compilado sin modelo, chip "Corrección"), **Refinar el original** (dispara el refine con el texto de
  H.Ü.E) y **Marcar como resultado final** (toggle; evento `resultado_aceptado`). Aprende: ganadores = aceptado > subido
  con 👍 > copiado/abierto > 👍; `patronFallos` (un punto falla ≥ 3 de los últimos 6 en una herramienta) → frase al writer
  y "Úsalo en…" sube a Pro/sunburst cuando falla el texto o el parecido. Acciones en `prisma/resultado-actions.ts`;
  helpers compartidos con actions.ts en `prisma/comun.ts`. **Migración 0070** (`prisma_resultados` +
  `prisma_specs.correccion_de`) APLICADA en prod (2026-09-14, "ship it"). `?demo=veredicto` (dev) enseña el bloque.
  Smoke real `scripts/smoke-veredicto.mjs` (logo vs spec de producto: 7 puntos, texto y sujeto ✗, 2/2).
- **Tras la prueba de Pedro (2026-09-14):** la salida de un tool_use puede venir como string JSON (lib/prisma/json.ts,
  `listaDe`); la ortografía se sugiere al escribir; **H.Ü.E se corrige solo** con sus propias reglas antes de enseñar el
  prompt (`cerrarSpec`: prompt largo, dos movimientos, "avoid" sin positivo); andamio de los compilers de imagen ~50
  palabras; 0069 sube `prompt_largo` a 160; chips y opciones de la entrevista en palabras llanas.
- **F3 hecha (2026-09-14):** la entrevista (`lib/prisma/entrevista.ts` + `components/prisma/entrevista.tsx`): ≤ 3 preguntas con
  chips antes de escribir, cero cuando la idea ya lo dice todo (heurística sin modelo), respuestas al writer como datos
  cercados, la marca aprende sus respuestas fijas (≥ 4 de 10 y ≥ 2 personas) y deja de preguntar. Plan actualizado con la
  **Fase 6 "Vigía"** (fuentes + job semanal + propuestas + límites/fortalezas como datos) y los plegados de la Fase 5
  (adaptar a formatos, zonas seguras, prompt primero). Siguiente tras F4: **F5** ronda de prueba + plegados, luego **F6** Vigía.
- **F1 hecha (66f7fb5):** compilers al día (negativo → positivo, Nano Banana 2/Pro con slot de estilo, gpt-image-2.5 con
  tamaños reales y deletreo, Veo 8/6/4 con 8 forzado con refs, Kling 60 palabras + un movimiento) y "Úsalo en…"
  (`lib/prisma/modelo.ts`, guardado en `prisma_prompts.modelo_sug`). Smoke real `scripts/smoke-prisma.mjs`.
- **F2 hecha (797d637, 0068 aplicada):** diagnóstico (`lib/prisma/diagnostico.ts`: 7 reglas base + reglas del Hub, avisos
  con arreglo de un click, guardados en `prisma_prompts.avisos`, un "bloquea" también en el servidor), ortografía
  (`lib/prisma/ortografia.ts` diccionario + H.Ü.E corrector, sugerencia al salir del campo) y juicio de H.Ü.E
  (`juzgarSpec`: siempre en video, "Revísalo bien" a petición). Siguiente: **F3** entrevista (≤ 3 preguntas; sin migración).
- **v1 "el prompter perfecto" — FASE 0 hecha (4bd71fa, 0067 aplicada):** plan aprobado en
  `/Users/work/.claude/plans/ok-no-i-need-lexical-ocean.md` (v1 = perfeccionar prompts; v2 = generar assets in-app, APARCADA).
  Sora 2 retirada (OpenAI apaga su API el 24-sep-2026): filas viejas se leen como Veo 3.1 (`TOOLS_HISTORICAS`/`TOOL_SUCESORA`/
  `herramientaVigente`), sus 11 tipos de video son vocabulario para Veo y Kling. `prisma_reglas` (0067) = conocimiento VIVO por
  herramienta: notas con fuente/fecha/oficial-comunidad que entran al bloque cacheado del writer como TOOL NOTES (override
  acotado, topes 60/6,000, `prompt_version = versión+huella`), y reglas para el diagnóstico (F2). Hub › H.Ü.E › **Prisma** =
  CRUD master-only con validación estricta. Eventos: insert + 23505 (índice parcial ≠ árbitro de ON CONFLICT por PostgREST).
  Siguiente: **F1** compilers al día (NB2/Pro, gpt-image-2.5, Veo 3.1, Kling 3) + "Úsalo en…" (sin migración).
Qué es: el generador de prompts de diseño (una idea → un prompt listo para cada herramienta: Nano Banana, ChatGPT Images, Veo,
Kling, Sora, Higgsfield). Vive SÓLO en la rama `prisma` (preview de Vercel, flag `NEXT_PUBLIC_PRISMA_ENABLED`); NO se mergea a
main hasta que Pedro lo diga (más pruebas y mejoras pendientes). Su migración 0063 (tablas `prisma_*` + `marcas.prisma_presets`)
YA está en el esquema `produccion` de prod. main va 9 commits adelante (0064 referencias, archivo, nav-hub); al mergear, main → prisma primero.
- **2ª tanda (working tree):** otra versión BAJO DEMANDA (Más segura / Más audaz / Mínima = 1 llamada extra, spec hermano) y
  H.Ü.E APRENDE SOLO: `prisma_eventos` (0066) captura copiar/abrir/versión/cambio; al generar, el writer recibe ganadores y
  preferencias de la marca (cercados). Freno por identidad en lo facturable. 0066 aplicada (2026-09-11): encendido.
- **1ª tanda (LIVE en preview, commit fb1107c, 0065 aplicada):** presets de marca editables en Admin › Marcas (botón "Prisma"; `lib/prisma/preset.ts` = una
  sola forma, lectura tolerante / guardado estricto) · personajes-productos guardados en el paso 3 (alta con foto + notas → H.Ü.E
  propone la descripción en inglés → el diseñador corrige → guardar; retirar; la foto entra como referencia; se piden por marca)
  · explicación del prompt cacheada POR IDIOMA (migración **0065**: `explicacion_es` + `explicacion_en`).
- **Pendiente de Pedro:** "ship it" (0065 + push a `prisma`), live-verify en el preview (todo.md), decisión de variantes
  (segura/audaz/mínima: 1.8× el costo por prompt si son 3 de golpe; recomendación: bajo demanda) y de "aprender de las
  elecciones" (capturar copiado/abierto/refinado → ganadores por marca+trabajo en el writer).
- **Deuda:** sin throttle por identidad en llamadas facturables; ruta de foto validada por forma (no por dueño); 3 nombres para
  el preset; `prisma_jobs` (generar dentro de la app) vacía detrás de flag.
- Gates al cierre: tsc 0 · lint 0 · test-prisma 161 · test-db 407 · isolation · actions · build.

## ✅ 2026-09-03 — LIVE REFRESH (0062) — SHIPPEADO + migración aplicada
- La plataforma se re-lee sola al cambiar estado / asignación / papelera / alta-baja de tareas (Pedro: "que nadie
  tenga que recargar"). **Realtime Broadcast desde la BD**: trigger por SENTENCIA en `ideas` + `idea_assignments` →
  `realtime.send` a un canal privado POR PERSONA (`greenlight:user:<profile_id>`); policy `greenlight_live_propio` en
  `realtime.messages` sólo con `auth.uid()` — el candado 0056 sigue intacto. Equipo activo recibe todo; cuenta de
  cliente sólo lo de su cliente. `LiveRefresh` (layout) → debounce 400ms → `router.refresh()`; fallback al volver a la
  pestaña (>15s) y al reconectar. Board y campana adoptan props nuevas (sin pisar acciones optimistas en vuelo).
- Excepción ACOTADA en check-isolation para `realtime.send/topic` + policy `greenlight_*`. test-db simula
  `realtime.send` y prueba el fan-out real (399/399).
- **Pendiente**: LIVE-VERIFY de Pedro con dos personas (el socket no se prueba en local: login apagado → sin sesión).

## ✅ 2026-09-03 (noche) — Restructura del PORTAL + flujo de revisión — SHIPPEADO + LIVE
- **Portal del cliente**: 3 pestañas (Activas=por revisar · En revisión=in_corrections · Aprobadas=delivered);
  En revisión/Aprobadas como listas de tarjetas; **Fase 2** drill-down por MARCA (Card/Préstamos → briefs → tarea,
  marca=FILTRO porque los briefs abarcan ambas; auto-salto de niveles de 1 item; back-nav). Cubetas en lib/portal-bucket.
- **Cambios "En proceso"** visibles al cliente durante in_corrections. Tarea sacada de **Greenlit** a interno sale del portal.
- **Flujo de revisión**: cortinilla (legales) OBLIGATORIA para mandar a revisión (gateada en las 3 puertas: submit/drag/devolver);
  H.Ü.E revisa CADA envío a revisión; el lead confirma un cambio DESDE el panel (atendido sale expandido); confirmar ya no
  borra "Enviar a cliente" (la cancha del lead dura hasta enviar/reasignar, no hasta confirmar).
- **Verificación**: render-check aislado por componente (portal/task-view son role-gated, no se ven en local con login off).

## ✅ 2026-09-03 — Follow-ups del reap — SHIPPEADO + LIVE
- **3 features** (689dc93, LIVE): crear cliente en Admin, buscador global acotado por identidad, invitación manual al equipo.
- **Portal "En proceso"** (48686f5, LIVE, sin migración): el cliente ve sus cambios enviados-sin-resolver durante in_corrections.
- **Estado de lanzamiento:** login YA encendido/forzado en prod (AUTH_ENABLED=true). Falta SÓLO: walkthrough autenticado de
  Pedro, decisión de blank-slate reset, onboarding de equipo + DiDi. H.Ü.E spend cap: pospuesto por Pedro.

## ✅ 2026-09-02 (noche) — REAP PRE-LANZAMIENTO (deep) — SHIPPEADO + LIVE (main 977d7cf, 0061 aplicada)
- **main** (LIVE): `4077c52` fixes (auth cerrada: proxy/portal/baja de equipo/provision; un solo pool
  de asignación; "Recibe emails" honesto; email del cliente al portal; bundle con la misma regla que tablero;
  cabeceras de seguridad; noindex; topes; a11y…) · `dc39caa` migración **0061** + tests. Ver session-log/todo.
- **Ship hecho en ese orden:** push → 0061 aplicada (ref ybbrpqzbedaxsmotgtkh, verificada) → merge `reap/asignar-rpc`
  → hotfix robots público. Rama borrada.
- **Verificado en prod (sin cambios):** llave pública → 401 en todas las tablas y en `brief_estado`; prod Ready.
- **Pendiente de Pedro (producto):** crear clientes en la app · sheet por cliente · buscador global (stub) ·
  reenviar link a clientes / invitar equipo por correo · Papelera para admin · lista de cambios visible para el
  cliente tras "Pedir cambios" · rate limit + tope de gasto de H.Ü.E · update de filas del sheet.

## ✅ 2026-09-02 (tarde) — SHIPPEADO + LIVE: perf import/bundles · TS 6 · a11y PortalNav · review Opus (migración 0060 aplicada)
- **`main`** (pusheado): import del sheet en lotes (12 consultas fijas por run; write-path en
  `src/lib/import-lote.ts` + `scripts/test-import.mjs` con base falsa, en `npm test`) · PortalNav a 44px con offset
  sticky MEDIDO (`--portal-nav-h`) · TypeScript **6.0.3** + @types/node **24** + `dependabot.yml` ignora majors de
  esos dos · 0 vulns. PRs #4/#5 cerrados.
- **Rama `perf/bundles-sql`** (1 commit): migración **0060** vista `produccion.brief_estado` + `cargarBundles` en 2
  fases (briefs en curso → tareas sólo de ésos). Shippear = `npm run migrate` (ref `ybbrpqzbedaxsmotgtkh`) ANTES
  de mergear/pushear. Sin esto la lista de briefs sigue leyendo TODOS los board_tasks del cliente (cap silencioso).
- **Review de seguridad (Opus) aplicado**: pestaña sin equipo ya no cae a "real" (un lead de Normal podía crear
  tareas de Real con una pestaña inventada); recuento en BD antes de borrar un brief vacío (cascade vs import
  concurrente); claves con comillas se apartan; cargarBundles revienta en vez de listar vacío si falta la vista.
- **Decisiones mías a confirmar**: TS 6 (no 7: typescript-eslint rechaza 7.0 → lint roto en CI) · @types/node del
  runtime (24) · el import no cuelga tareas de un brief en la papelera (crea uno vivo).
- Deuda de perf conocida: **cerrada** (Workload, import, bundles). Queda el cosmético móvil del PortalNav (flechas
  fuera de pantalla en fila con scroll horizontal — pre-existente).

## 🔧 2026-09-02 — Paso B + housekeeping + perf (SHIPPEADO + LIVE, sin migración)
- **Workload (Performance → sub-tab)**: la pastilla de estado ahora ES un botón que despliega inline las tareas de
  la persona en ese estado (enlaza a la tarea). Scope por track del que mira aplicado a la TAREA → conteos + lista +
  total heredan el filtro (`count` derivado de la lista). Cerró una fuga de conteo pre-existente (los conteos no
  estaban acotados por track, sólo la lista de miembros). Lógica pura en `src/lib/workload.ts` (partida de
  performance/data.ts, patrón bundle.ts) con tests, incl. el falso-positivo multi-track.
- **Perf de `cargarWorkload`**: `idea_assignments` y `briefs` ya no se leen enteras — patrón de 2 fases acotado al
  working set activo, igual que `cargarEvaluacion` (evita la truncación silenciosa al tope de PostgREST). Idéntico.
- **Deps**: 11 paquetes minor/patch bumpeados (Next 16.3, React 19.2.8, Anthropic SDK 0.120, etc.) + GitHub Actions
  checkout/setup-node v7. Dep **`cmdk` eliminada** (con `CommandDialog`/command.tsx, 100% muertos). **0 vulnerabilities**
  (npm audit fix). Majors DIFERIDOS: TypeScript 7 (#5), @types/node 26 (#4).
- **a11y**: `autoFocus` en el request-form del portal; tap targets a 44px en los CTAs de PortalAcciones y los chips
  del panel de cambios. Pendiente (AAA): controles del PortalNav — acoplados al offset sticky `top-[7.5rem]`.
- **Deuda de perf que queda**: N+1 de `sync/import.ts` (write-path, sesión propia) y cap de `bundle-data.ts`
  (necesita vista/RPC en SQL = migración, deploy-gated).

## 🔒 Postura de seguridad (2026-09-01) — CANDADO ECHADO, SHIPPEADO + LIVE
- **⚠️ EL "BUILD-THEN-LOCK" YA TERMINÓ. La llave pública NO entra a `produccion`.** La migración **0056**
  revocó `usage` + todos los privilegios de tablas/secuencias/rutinas a `anon` y `authenticated`, revirtió
  los DEFAULT PRIVILEGES de la 0006 (lo nuevo nace cerrado) y habilitó RLS en toda tabla que no la tenía.
  `service_role` conserva todo — por ahí va la app entera. **Verificado en prod: 0 objetos con grant
  público, 0 tablas sin RLS.** No re-conceder a anon/authenticated en NINGUNA migración futura: el test
  "Candado RLS 0056" (test-db) truena si se reabre.
- **Por qué así y no con políticas RLS por tabla:** el 100% de los datos va por SERVICE-ROLE y la anon key
  sólo se usa para AUTH (login Google, logout, magic link, getUser) — cero queries de datos, sin Realtime.
  Escribir políticas para `authenticated` habría duplicado el modelo de permisos en SQL para un camino
  que la app no usa: dos fuentes de verdad que driftan.
- **NO era teórico:** con la anon key sacada del bundle desplegado, `board_tasks` devolvía tareas REALES
  (2,355 bytes, todos los clientes) SIN login. **Las VISTAS no tienen RLS**, y la 0006 concedió el esquema
  asumiendo que RLS filtraría. Tras la 0056: 401 `permission denied for schema produccion` en todo.
- **La frontera de autorización sigue siendo el CÓDIGO** (service-role se salta RLS): los gates de rol y
  `assertCanActOnTask` son lo que manda; RLS es el segundo cerrojo por si alguien vuelve a conceder.
- `AUTH_ENABLED`: en producción (VERCEL_ENV) la app REVIENTA si no vale exactamente "true" — el muro de
  login ya no se puede apagar en silencio.
- **`profiles.active` YA SE APLICA**: "Revocar" en Clientes no revocaba nada (se escribía y nadie lo leía).
  Ahora `getCurrentUser` niega identidad a un perfil inactivo y las dos puertas de auth lo sacan.

## 🗑 Papelera de 30 días (0057) — SHIPPEADO + LIVE
- Borrar una tarea o un brief SELLA (`deleted_at`/`deleted_by`), ya no destruye. El **Master Builder**
  restaura 30 días desde /admin → Papelera. Purga PEREZOSA al abrirla (sin cron, decisión de Pedro).
- Se sella SÓLO la raíz (`ideas`/`briefs`): a los hijos se llega por su padre, así que quedan
  inalcanzables solos e intactos para restaurar. Filtrar ~10 loaders de lista, no 54.
- Borrar un brief se lleva su árbol con el MISMO timestamp; restaurar devuelve exactamente ese árbol.
- A PROPÓSITO sin filtrar: el contador de `eliminarMarca` (una tarea recuperable sigue usando la marca) y
  la numeración de variantes del import (reusar un número colisionaría al restaurar).
- **El sync lo respeta**: "ya sincronizada" = HAY UNA TAREA VIVA detrás (no que exista el vínculo), así
  una tarea borrada se puede reimportar del sheet y al restaurarla el vínculo vuelve a valer solo.

## 🟢 Brief GREENLIT (0058) + multi-track para todos (0059) — SHIPPEADO + LIVE
- Un brief con TODAS sus tareas vivas entregadas queda **Greenlit**: distintivo + 7 días en /briefs y
  después vive sólo en Entregas. DERIVADO de sus tareas (reabrir una lo devuelve solo); `briefs.status
  ='archived'` sigue SIN usarse a propósito. La ventana de 7 días es UNA constante compartida con el
  tablero (`MS_VENTANA_GREENLIT`).
- `track_members.lead_tracks` → **`tracks`**: el grant multi-track vale para CUALQUIER doer (lead o
  especialista), lo fija un admin+ en Equipo. Sin grant se cae al track HOME.
- Workload: **UNA fila por persona** con rol y tracks como PASTILLAS (ya no secciones por equipo) y la
  carga se acumula por track DE LA TAREA. Workload y Evaluación acotan por GRANT, no por track home.
- ⚠️ Al renombrar una columna, Postgres NO reescribe el cuerpo de las funciones (es TEXTO): la 0059
  RE-CREA `fan_out_task_notification`. Verificado en prod: 0 funciones citan `lead_tracks`.

## 🛡 Guard nuevo en CI: `scripts/check-server-actions.mjs` (en `npm test`)
- Un archivo `"use server"` SÓLO puede exportar funciones async. Exportar una constante NO falla el build
  cuando sólo la importan otros archivos de servidor — **revienta en RUNTIME** al evaluar el módulo y
  tumba la primera server action de esa ruta (pasó en prod el 2026-09-01 con `export const CAMPOS`).
  Las constantes/tipos compartidos van a un módulo puro: `lib/campos.ts`, `lib/papelera.ts`, `lib/equipo.ts`.
- **Cliente (Partner) amarrado a su portal**: el MIDDLEWARE confina al rol `client` a `/{slug}/portal`; cualquier otra ruta lo
  regresa. Además cada página interna tiene su guard `canSee`/`canAdmin` (se taparon los 2 huecos: `/clientes`, `/{slug}/sync`).
  El portal valida la MARCA (no ve la de otro cliente).
- **Gate por transición**: `transicionRequiereLead(from,to)` (allowlist de doer) — compartido por `moveTask` (server) y el
  tablero (menú Mover + droppable). Un creativo NO puede auto-aprobar/publicar/entregar (antes el arrastre lo saltaba).
- **Multi-track de leads**: TODO scoping por track (enforcement Y lectura: assertCanActOnTask, visibleParaRol, tracksVisibles,
  briefs, Workload, lista Briefs, Entregas, guardarBrief, notif fan_out) usa el grant efectivo `member.tracks`/`lead_tracks`.
- **REAP mejorado**: `~/.claude/skills/beast-mode-dev` ahora tiene Pass 0 (barrida de paridad cross-surface) + modo "invariant
  sweep" (todo el repo, no sólo el diff). Correrlo otra vez antes del launch real.

## 🧩 Multi-track de leads (mig 0052) — SHIPPEADO + LIVE
- Un lead puede tener grant de 1 o 2 tracks (`track_members.lead_tracks`); un admin lo elige en Equipo (multi-select). La
  identidad computa `member.tracks` (grant | [track home]). Emails multi-track vía fan_out (mig 0053).

## 🔁 Cambios del CLIENTE → cancha del LEAD (mig 0054) — SHIPPEADO + LIVE
- Cliente pide cambios → tarea a in_corrections, SÓLO el lead la ve (el especialista la pierde de su lista hasta reasignar).
  Lead: "Enviar a cliente" (edita y reenvía directo, `rpc_lead_reenvia_cliente`) o "Reasignar a especialista". + warning
  "Sin lead" (no bloqueante) en el tablero para tareas con especialistas pero sin lead.


## 🔔 Sistema de notificaciones (2026-08-26) — SHIPPEADO + LIVE (migs 0050 + 0051)
- **Preferencias por persona**: cada quien elige QUÉ le llega por CORREO (por evento) + SCOPE (todo/mi-track/sólo-mío).
  La campana (in-app) es amplia dentro del scope; el email es el canal curado (se decide en la capa de envío,
  `notif-email`/`notif-routing`, por `notification_prefs`). Matriz de toggles en **Mi perfil**. Defaults por rol.
- **Arregla el firehose**: un lead ya sólo recibe la actividad de SU track (antes: todos los tracks). `notify_scope`.
- **Evento nuevo `task_assigned`** (trigger en idea_assignments) + **`watch_all`** (opt-in "avísame de cada movimiento").
- **Cliente (Fase 3b, mig 0051)**: el cliente AHORA recibe `ready_for_review` al publicar (email + link al PORTAL) —
  antes no recibía nada. Prefs de cliente sembradas. (Toggle en el portal: diferido — el cliente tiene 1 evento default-ON.)
- Fan_out scope-aware con pata de watchers + bloque aparte para el cliente. Tablas: `notification_prefs`,
  `profiles.notify_scope`/`notify_watch_all`. Todo probado en PGlite (test:db 310).

## 🔒 Deep reap 2026-08-26 — SHIPPEADO + LIVE (mig 0049)
- Cerrado un **IDOR de LECTURA crítico** (cualquier rol interno leía tareas de otro cliente por URL); fuga cross-marca
  de legal; IDORs de acción (validar/aplicar/referencias/ortografia); races de synth pagadas; 8 revalidatePath; sync dedup.
- Mig 0049 (CHECK scope↔ids en hue_*). Detalle en todo.md (sección DEEP REAP) y lessons.md.

## ⚙️ CI (2026-08-26) — VERDE
- `.github/workflows/ci.yml` (tsc·lint·test en PR + push a main) corre en **Node 24** (los tests importan `.ts`, requiere
  type-stripping nativo). `.nvmrc=24`. El fetch en vivo de test-sync se omite en CI (flakey). PR #6 dependabot cerrado.
- ⚠️ Quedan 5 PRs de Dependabot (incl. MAYORES: typescript 7, @types/node 26) — decidir cerrar/agrupar/ignorar.

## 🧠 H.Ü.E aprende de tus EDICIONES (#4) — 2026-08-26 — SHIPPEADO + LIVE (mig 0048)
- 2º motor de aprendizaje (junto al de Ganadores). Captura el borrador de H.Ü.E (`hue_generations`,

## 🧠 H.Ü.E aprende de tus EDICIONES (#4) — 2026-08-26 — SHIPPEADO + LIVE (mig 0048)
- 2º motor de aprendizaje (junto al de Ganadores). Captura el borrador de H.Ü.E (`hue_generations`,
  `imported_at` sellado en `importarGuion`), diffea borrador→publicado (`hue-diff.ts`, computado en código),
  mina patrones de ESTILO de las correcciones → propone lecciones `auto_edit` al Cerebro (mismos seatbelts).
- HUB (`hue-training.tsx`): toggle `auto_learn_edits` (independiente), "Correr síntesis de ediciones", métrica
  "% del borrador se conserva" + visor de diff borrador→publicado por tarea.
- Guards: masking de cifras al corpus, `esCambioDeEstilo` (no minar cambios de sólo-números), scope al cliente
  del corpus (no global), sólo mina borradores IMPORTADOS + editRate en (0,0.7). Debounce compare-and-set atómico
  en el auto-trigger (no bucle de llamadas a la API). Reap Opus: 4 serios arreglados.
- Migración **0048** (`hue_generations` + `imported_at`, `hue_instructions.source += auto_edit`, `hue_settings`
  += `auto_learn_edits`/`last_synth_edits_at`). Aplicada a prod.

## 🔧 Fixes de la sesión 2026-08-26 — SHIPPEADO + LIVE (sin migración)
- **Guardado persiste al recargar**: `guardarIntake`/`guardarSellingPoints` faltaba `revalidatePath` → Next servía
  caché vieja (parecía "no guardó", pero la BD sí tenía el valor). Arreglado.
- **Selling Points** movido de Detalles → **Rünna tools** (team-only). "Consideraciones" → **"Dile a H.Ü.E qué
  quieres"**, y el writer AHORA lo lee (`combinarConsideraciones`; antes leía `comentarios_creativo`, nulificado
  al consolidar en `peloteo_raw`).
- **Sync sin lead**: `missingBloqueante` (missingRequired − Asignación) → filas sin lead ya NO se bloquean, se
  marcan "sin lead" y siguen seleccionables (la UI espeja al import).
- **Legal pedir cambios**: `LegalLectura` (target `ideas/legal`) en portal + Vista cliente interna → el cliente
  ancla cambios sobre el legal como un plano; el equipo los ve/gestiona. Sin tabla nueva.
- **Rünna tools en Vista cliente**: la pestaña ya no desaparece — atenuada + EyeOff + "· interno", clickable.
- **Apps Script lee CHIPS de Drive**: `Code.gs` usa el servicio avanzado Sheets (`chipRuns.chip.richLinkProperties.uri`)
  — `getLinkUrl()` no expone los chips de archivo. Requiere el servicio "Google Sheets API" activado (ya lo hizo Pedro).


## 🔧 Fixes de brief + Apps Script + reglas de H.Ü.E (2026-08-25) — SHIPPEADO + LIVE
- **Referencias (`BotonReferencia`)**: se guardaban sólo en la 1ª edición. Causa: el editor se desmonta al colapsar
  en botón y re-sembraba el compare-and-set con el `valorInicial` ORIGINAL → conflicto espurio en la 2ª edición.
  Fix: sembrar del valor VIVO. Check chiquito → botón "Listo". (`7530f99`)
- **Campo Selling Points (nuevo)**: `ideas.selling_points` no tenía editor tras crear el brief. Añadido en la
  pestaña Detalles ("Resumen de brief"), **team-only** (oculto en Vista cliente/portal — prop omitida + gate
  `!lectura`). `guardarSellingPoints` (actions.ts): compare-and-set a nivel app + guard por id (NO array `.eq`,
  que PostgREST no compara fiable — `duracion` usa RPC por eso). Campo de un solo autor, TOCTOU documentado. (`7530f99`)
- **Apps Script lee ligas Drive** (`scripts/apps-script/Code.gs`, `a577d3b`): `readTab` lee
  `getRichTextValues().getLinkUrl()` SÓLO en la columna Referencias y anexa la URL escondida del chip/hipervínculo
  ("etiqueta\nURL" → botón "Ver referencia"). Antes gviz CSV y `getDisplayValues()` sólo veían el texto visible.
  **DiDi ya estaba en apps_script mode en prod** (env `SHEETS_SCRIPT_*` de hace 25 días); el bug era el Code.gs viejo.
  Live: nuevo deploy /exec (`AKfycby…`), `SHEETS_SCRIPT_URL` actualizada por CLI, secreto reseteado por Pedro,
  redeploy `ray21v4li`. Sync lista TODAS las pestañas.
- **H.Ü.E writer — reglas de selling points** (`hue-writer.ts`, `465aeae`): usa los selling points del brief si
  cumplen el KB, si no → elige del KB; reformular OK pero cifras/legales EXACTOS; en video 1er plano (3-5s) siempre
  un selling point o el servicio. Anti-invención ampliado a "brief O KB — nunca inventado".
- **Gates**: tsc·eslint·test:lib 365·test:db 288·test:sync 44·build. **Sin migración nueva.**
- **Pendiente**: LIVE-VERIFY (Pedro) de los 4 puntos. Si un chip Drive no da botón → fallback plain-URL.


## 📄 Plantilla "Copies" (temas con cuota) — 2026-08-24 — CONSTRUIDA + CLIENT-FACING — SIN pushear
- El único tipo de entregable sin plantilla (la página decía "no construido"). Forma: temas con cuota → el lead
  define TEMAS + cuántos copies; el copy llena headline+descripción, con contador X/cuota.
- **DECISIÓN Pedro 2026-08-24: Copies ES entregable al cliente** → va al portal para revisión/aprobación (S1=b).
- Migración **0046** (`copies_temas` + `copies`, RLS/trigger/grant explícitos + **triggers before_delete de limpieza
  de correcciones huérfanas**, como 0039; copies llega por tema_id → 2 saltos al idea_id). Actions: `TablaGuardable`
  (guardarCampo tabla-aware) + CRUD gateado. UI `documento-copies.tsx` con DOS modos: editable (CampoCopy autosave)
  y **lectura** (`CampoLectura` anclable), derivado de `verCliente` — reusado por el portal Y la Vista cliente interna.
- **Portal client-facing**: `cargarTareaPortal` carga temas+copies; `TareaPortal` +plantilla +temas; `CuerpoDoc`
  ramifica a `<DocumentoCopies>`. Round-trip de correcciones completo (cliente ancla pins → equipo ve/gestiona →
  re-revisión) reusa la maquinaria genérica: `comments.target_tabla` texto libre, `TABLAS_VALIDAS`/`CampoLectura`/
  `CorreccionTarget` ampliados con copies. Hero/DetallesTab/BottomBar ahora ramifican por `plantilla` (no `esEstatico`).
- Reap **2×Opus** (round-trip/auth + rendering/types): 1 SERIO de integridad DB (triggers de limpieza faltantes en
  0046 → arreglado + test) + 3 fugas del flag `esEstatico` binario (copies como "Video/Animado/0 s" → arreglado) +
  Copy-N index + Validar oculto para copies. Authz/round-trip/transiciones limpios.
- Gates: tsc·eslint·**test:db 282**·test:lib 359·build. **Migración 0046 NO aplicada a prod.**
- Pendiente: LIVE-VERIFY post-ship (crear una Copies real → portal → pin → re-revisión). Detalle + minors en todo.md.


## ✍️ H.Ü.E Fase 2 — writer "Crear guión" (2026-08-22) — CONSTRUIDO + REAPEADO, SIN pushear
- **Qué es**: H.Ü.E ESCRIBE el guión (video → planos) o el copy (estático → título/subtítulo/CTA) desde el
  brief de la tarea, consumiendo lo que Fase 1 hizo entrenable (Cerebro, KB, Biblioteca de Ganadores). Es el
  sucesor "escribir de cero" del flujo "arreglar un guión pegado". COEXISTE con "Pegar guión"/"Pegar copy"
  (se retira Pegar sólo cuando Crear esté perfeccionado — Pedro).
- **Arquitectura**: `src/lib/hue-writer.ts` (server-only) reúne el contexto (inputs de la tarea + reglas de
  marca vía `reglas_para_tarea` + legal sugerido + Cerebro/KB/Ganadores, TODO scopeado global+cliente+marca) y
  llama a Claude (sonnet-5, prompt cache-split). `writer-actions.ts` (`crearGuion`/`crearCopy`, gate
  canMoveStatus + assertCanActOnTask). Devuelve el MISMO `PlanoParsed[]`/`EstaticoParsed` que `extraerGuion` →
  cae en la preview→import ya probada (el humano revisa antes de escribir; `sinInventar` NO aplica a un writer).
  UI: `pegar-guion.tsx` gana `intent:"crear"`; el banner muestra ambos CTAs. `maxDuration=60` en la ruta.
- **Reap Opus**: 0 crítico de exfiltración; fix clave = fuga cross-cliente en el fallback de ganadores (filtro
  por slug de CLIENTE, sin fallback) + gatherer falla honesto (chequea `.error`). Menores aplicados.
- **Gates**: tsc·eslint·test:db 270·test:lib 359·build. SIN migración → ship = commit + push.
- **Pendiente**: "ship it" → live-test de la calidad de generación en el deploy (Pedro, tarea real).
  Day-1 escribe desde el brief aunque el Cerebro/KB/Ganadores estén vacíos; mejora al sembrarlos.

## 🧠 H.Ü.E HUB — Fase 1 COMPLETA (2026-08-21) — CONSTRUIDA + REAPEADA, SIN pushear (gate "ship it")
- **Qué es**: hace a H.Ü.E medible y entrenable. Etapa 1 = ESQUEMA + CAPTURA (plumbing going-forward).
  Etapa 2 = el HUB tab master-only (analítica + Cerebro/Ganadores/KB) + loop de auto-aprendizaje. Ambas
  construidas. Plan: `/Users/work/.claude/plans/dynamic-wondering-flame.md`; detalle en todo.md (sección 🧠).
- **Etapa 2 (el HUB)**: tab master-only en `admin-shell` (gate real `canHue` en cada action de `hue-actions.ts`).
  · **Inteligencia** (`hue-data.ts`): adopción de sugerencias (validador/ortografía), tareas limpias,
    correcciones/tarea, bounce, ciclo mediano, top selling points/legales (RPC SQL). Nav por mes. Empty-states honestos.
  · **Entrenamiento**: Cerebro (editor `hue_instructions` versionado + activar/revert + badge auto/manual),
    Biblioteca de Ganadores (guiones estrellados + contenido), KB upload (`greenlight-kb` + extracción
    unpdf/mammoth/txt-md → `extracted_text`), switch auto_learn + "Correr síntesis ahora".
  · **Loop** (`hue-sintesis.ts`): al estrellar (auto_learn on) o a mano, H.Ü.E mina patrones de los ganadores
    → propone lecciones `source='auto'` **INACTIVAS** (el master las activa) + auditoría `hue_adaptations`.
    Honestidad: "patrones observados", nunca causas. Seatbelt: visible + revert durable + switch.
  · Deps nuevas: `unpdf`/`mammoth` (server-only, 0 impacto bundle cliente). Migración 0045 extendida
    (`hue_settings.last_synth_at` + RPC `hue_top_snippets`).
- **Reap Opus (0 CRITICAL en ambas etapas)** — fixes clave: metric queries fallan honesto (no "mes vacío" falso);
  revert durable (dedupe vs todas las lecciones); auto-lecciones inactivas + debounce; snippets agregados en SQL.
- **Gates**: tsc·eslint·**test:db 270**·**test:lib 359**·build. Migración 0045 NO aplicada a prod.
- **Pendiente**: review de Pedro → "ship it" = `npm run migrate` (pin ybbrpqzbedaxsmotgtkh) + `npm run setup:storage`
  (bucket greenlight-kb) + commit (git add explícito) + push → live-verify del HUB (necesita las tablas en prod).
- **Migración 0045** (`20260821120003_greenlight_0045_hue_hub.sql`) — 5 tablas `produccion.hue_*`:
  `hue_suggestions` (adopción validador+ortografía) · `hue_instructions` (Cerebro versionado) ·
  `hue_kb_documents` (KB + `extracted_text`; seam `indexed_at`, sin pgvector) · `hue_top_performers`
  (ganadores estrellados) · `hue_adaptations` (auditoría auto). RLS master-only (`auth_role()='master'`),
  trigger updated_at explícito en hue_instructions, unique `(idea_id,correccion_id)` p/ idempotencia.
  **NO aplicada a prod** — `npm run migrate` (pin ybbrpqzbedaxsmotgtkh) va con el "ship it".
- **Bucket `greenlight-kb`** (privado) añadido a `setup-storage.mjs` — NO corrido aún (Etapa 2 lo usa).
- **Captura** (`src/lib/hue-log.ts`, service_role, `after()`-diferida, catches con console.error): adopción
  de sugerencias (offered→applied/ignored, upsert idempotente por corrección) en las acciones H.Ü.E; el
  cache split de validarCambios quedó intacto. **Estrella "top performer"** en Entregas (master/admin).
- **Gate `canHue`** (role==='master') en roles.ts. Tipos `Hue*` a mano en database.types.ts.
- **Gates**: tsc·eslint·test:db 267·test:lib 359·build. Reap Opus: 0 CRITICAL; findings menores aplicados
  (console.error en catches, after(), offered_at=primer-ofrecimiento). Deuda en todo.md.
- **Pendiente**: review de Pedro de Etapa 1 → "ship it" (migrar 0045 + setup:storage + push) → construir Etapa 2.

## 🟢 2026-08-21 — batch B/A/C/D (commit 0abcede, prod Ready + mig 0044 verificada)
- **Roles/flujo**: los botones de flujo se parten por DOER vs REVISOR. Especialista asignado
  (`isAssignee && !isLead`) ve Empezar/Mandar a revisión/Retomar; lead/admin/master sólo revisa
  (Aprobar/Mandar cambios/Enviar a cliente). Fuente: `lib/task-actions.ts` `actionsFor` + `esEspecialista`.
- **Legal del estático**: usa la MISMA biblioteca que el video (bloque `CortinillaCierre`, titulado
  "Legales", con sugerencia Phase-B). El campo libre `estaticos.legales_extra` se RETIRÓ de la UI
  (documento + Pegar copy); la columna DB sigue existiendo pero vestigial (no se escribe/muestra).
- **Borrado (master/admin)**: `eliminarTarea(cliente,ideaId)` (tarea actions) + `eliminarBrief(cliente,
  briefId)` (`briefs/actions.ts` nuevo), gate `canAdmin`, confirm 2 pasos. Cascada de FKs hace el resto
  (verificado). Storage de refs NO se limpia (huérfano inocuo).
- **Track nullable (admin/master = global)**: mig **0044** aplicada a prod. `track_members.track` ahora
  nullable; admin/master → null (vista global, sin equipo); lead/creative conservan track. Equipo tiene
  grupo "Vista global · Admins y Master"; el selector Track se oculta para roles globales; el invariante
  track↔rol se enforcea en `guardarMiembro`/`crearMiembro` + `provision`. Workload (performance/data)
  excluye no-doers. Tipos nullable en identity/soy/equipo/perfil.
- Estado datos prod (4 personas): admin Hermann Fink=null, master Runna Advertising=null, lead Nils
  Vera=normal, creative Christian M=normal.
- **Falta**: live-test en navegador de los 4 (Pedro como master).



## 🟢 GO-LIVE — login real en vivo (2026-08-20, commits 3918960 · 3dd1b13 · 7695455)
- **La app ya NO es pública.** `AUTH_ENABLED=true` en Vercel; el middleware (`proxy.ts`)
  exige sesión salvo en `/login`, `/auth`, `/portal/login`.
- **Identidad real**: Google OAuth (equipo `@runna.com.mx`) → `provisionAgencyLogin`
  (profile + track_member idempotente) → `getCurrentUser()` (JWT sub → profiles →
  track_member). Los shims `gl_soy`/`gl_view_as` quedaron gutted (delegan a la sesión).
  Clientes entran por magic-link **aprobado** (pending_invites → aprobar → generateLink).
  `unique@runna.com.mx` = master (sembrado). Migs **0041** (pending_invites) + **0042**
  (track_members_profile_uq) aplicadas a prod. Reset blank-slate corrido (754 filas, KEEP intactas).
- **Verificado en vivo**: Pedro entró como master; provisioning correcto en DB
  (profiles.role=master + track_member ligado). `/clientes` ahora DB-backed (fix 7695455)
  muestra 0/0/0 real tras el reset (antes: MOCK_CLIENTS congelado 4/37/3).
- **PENDIENTE (próxima sesión)**: test en vivo de Fases 2/3/4 — aprobar cliente→magic-link
  →binding portal · brief fail-safe (añadir agency people faltantes) · marca/user CRUD en Admin.

## 📊 Evaluación (v2 + por brief) — 2026-08-20 (commits 5d30cba mig 0040 · 5707ef5)
- Grade en DOS ejes: **Calidad** = avg de 9 criterios binarios por tarea (8 de contenido + **Resolución
  de cambios**) + **Eficiencia** (de rondas/tarea + cambios/ronda, curvas ajustables en `evaluacion.ts`).
  **Overall = 0.70·Calidad + 0.30·Eficiencia**.
- **Resolución** = 0 si alguna nota del autor tuvo rework fallido = el lead APLICÓ la sugerencia de H.Ü.E
  sobre una nota YA atendida. Se sella en `comments.hue_aplicado_at` (mig 0040) al aplicar. Going-forward:
  10 para todos hasta que fluyan H.Ü.E-applies. Se califica la ACCIÓN del lead, NO el veredicto crudo de H.Ü.E.
- **Desglose por brief**: la nota mensual se descompone por brief (persona → brief → tareas + criterios);
  la mensual es el promedio ponderado por nº de tareas → reconcilia. `puntuar()` reusado mes/brief.
- Lib pura + 356 tests. Curvas de Eficiencia (RONDA_IDEAL/PENAL, CAMBIOS_IDEAL/PENAL) y peso 70/30 son
  constantes AJUSTABLES en `evaluacion.ts` — calibrar con un mes real.

## 🤖 H.Ü.E "Aplicar sugerencia" (2026-08-20, commits b2725b7 + d6041f9)
- El lead puede APLICAR la sugerencia de H.Ü.E directo al campo. Flujo endurecido tras reap adversarial:
  el panel MUESTRA el texto completo que quedaría ("El campo quedaría así:") antes de aplicar (no un
  overwrite a ciegas) + guardas deterministas (no aplica si perdería negrita, si trae "(campo vacío)",
  o si len>8000). Aplica EN MEMORIA sin recargar (nonce `reseed` remonta el `<Campo>` uncontrolled),
  conservando los demás veredictos; el write server checa 0 filas (`.select`).
- **Modelo H.Ü.E = `claude-sonnet-5`** en las 3 llamadas (validarCambios, ortografia, extraerGuion),
  thinking off, tool-use forzado. validarCambios usa prompt caching (prefijo estable). NO bajar a Haiku
  (la calidad es-MX es el punto). Deuda: mismo caching en ortografia/extraerGuion (opcional, bajo volumen).
- Panel de correcciones interno: compacta los cambios resueltos y los abiertos >5 (pastilla, click expande).

## 🖥️ Portal del cliente — nav (2026-08-20, commit 2b2f0e3)
- Navegación consolidada en un HEADER STICKY compacto (`portal-nav.tsx`): dropdown de Brief (agrupado por
  mes) + "Ver detalle de tareas" (tabla Estado·Tarea navegable) + filtro por estado + flechas ← N/M →
  que recorren las tareas (filtradas) del brief. Layout de ANCHO COMPLETO (w-full, sin max-w central).
- 3 barras sticky apiladas sin colisión: nav `top-16` · PortalAcciones `top-[7.5rem]` · panel `lg:top-[11.75rem]`.
- Follow-ups abiertos (Pedro: "fine as is"): etiquetas "DD/MM for <mes>", pasada de móvil.

## ✨ Marca / nav (2026-08-19 cont2, commit 4b4701b)
- **Entregas**: el estado aprobado-por-cliente se muestra como **"Greenlit"** (verde neón del logo
  #00e676 + ✨, fila resaltada) en vez de "Entregado". `--greenlight`/`--greenlight-ink` ya en tokens.
- **Mi perfil** vive en el menú del avatar (Topbar, top-right), NO en la nav lateral (todos los roles).
  Regla: acciones de cuenta/sesión → avatar; nav izquierda = secciones. (El "¿Quién eres?/Ver como"
  sigue en el sidebar "Sesión" por decisión previa de Pedro.)

## 🔎 Reap full-platform (2026-08-19) + fixes aplicados
- Auditoría de 7 lentes en `tasks/reap-2026-08-19.md`. 0 CRITICAL reales; codebase sólido.
- Fixes shipeados (commits 8eaa140 / 10e54a9 / f6233e7, migración 0039): vuelta al cliente
  ("cambios listos + dónde"), quick wins (confirmaciones destructivas, avatar, error.tsx, Ver
  teclado), perf (scoping entregas/performance, signed URLs batched, contexto memoizado, sync
  maxDuration + fix duplicados), integrity (trigger de correcciones huérfanas + claim atómico
  de emails), roles (Mi perfil admin/master + tooltip H.Ü.E).
- **Launch-hardening set** (construir JUNTO con el login — ver todo.md): Gap 1 escritura del
  especialista → assignee-scoped · Gap 2 **lead → track-scoped** (DECISIÓN: lead departamental,
  admins agency-wide) · batch de seguridad (server actions re-chequean rol).
- **Diferidos con razón**: emoji-map lazy (cascada async), rewrite N+1 de import (test primero),
  S2 (scoring de board — decisión), S3 (advisory lock de ronda — migración con test de concurrencia).

## Camino a LIVE (aclarado con Pedro 2026-08-13; avance 2026-08-19)
TODO es pre-launch. Orden: agencia → **portal** → **login** → live.
- Lado-agencia: core loop ✅ · Performance (Workload+Evaluación) ✅ · Entregas ✅
  · Correcciones tipadas + hover cards ✅.
- **H.Ü.E v2 (validador de cambios) ✅**: aparece en el MOMENTO de revisar (tarea no
  entregada con cambios de la ronda), valida la ronda completa; por cada cambio un CHIP
  (verde/ámbar/rojo) con razón + **sugerencia** al hover; detecta que un cambio se hizo
  Y avisa el problema nuevo que dejó (gramática/concordancia). Advisory — el lead
  confirma. Migraciones 0034/0035 (tipos+field_edits) ya en prod.
- **Portal del cliente ✅ v2** (`/[cliente]/portal`): briefs + **riel visual de tareas**
  (no dropdown) + Vista cliente read-only + **cambios LOCALIZADOS** (el cliente
  selecciona texto → escribe, sin tipo de cambio; `client_change` anclado al campo) +
  **botón sticky Aprobar⇄Pedir cambios** (migración 0037: rpc_client_add_change /
  rpc_client_submit_changes). Emojis pintan (fallback en el font-stack). Efectos: glow
  de marca, riel escalonado, hover-lift, fade al cambiar. Preview-gated: confía en el
  slug de la URL — falta el binding cliente↔sesión.
  ⚠️ A CONFIRMAR en el deploy live: veredicto H.Ü.E del caso «elementos» + round-trip
  completo del cliente (dev local se puso inservible — ver session-log/lecciones).
- Falta para LIVE: **Login** (Google/@runna.com.mx → roles reales; hace desaparecer
  `view-as`/`soy` y da el binding real del portal) · dato **legal de Préstamos** (Pedro).
- **Going-forward** (se llenan con el uso real, no son bugs): Evaluación/autoría
  (`field_edits` empieza vacío; se llena cuando los especialistas trabajen bajo su
  identidad real, rol `creative`) · datos tipados de correcciones.
- Post-launch (no bloquean): Copies template · Slack notif · prefs notif por-usuario
  · F6 Notion (bloqueado en token) · API/MCP tokens · surface `approval` del cliente
  en la tarea (hoy sólo se muestra client_change) · rúbrica: score AI de craft.
- Nav: `RESERVED` en sidebar DEBE listar toda ruta general de primer nivel; al
  agregar una página general nueva, agrégala ahí (si no → sección de cliente fantasma).

## Sistema de diseño (design pass 2026-08-13)
- **`<Pill>`** (`src/components/ui/pill.tsx`) — pastilla ÚNICA de toda la app (reemplazó
  ~10 a mano). `parSolido(color)` garantiza texto ≥4.5:1 para cualquier color
  (oscurece el fondo si un tono medio no pasa). Modos: color dinámico soft/solid |
  status semántico. **Toda pastilla nueva usa `<Pill>`** — no re-inventar el contraste.
- **Contraste**: 0 fails AA medidos en el workspace (auditor por DOM en vivo). Tokens
  nuevos: `--status-warning`, `--deck-blue/orange`. Bandas deck oscurecidas a AA.
- **Motion**: reduced-motion-safe global (globals.css). Autoguardado animado+auto-descarte,
  pin de corrección pop, entrada de items, drag pickup/landing, acordeón rondas.
  **reload→optimista**: agregarPlano/importarGuion/importarEstatico devuelven la fila
  creada; el editor actualiza estado sin recargar (con fallback a reload si el refetch
  falla — ver lección refetch-tras-write).
- **Mobile nav** (<768px): `MobileNav` (hamburguesa + Sheet) en la Topbar.
- **Tipografía**: textarea principal 14px; piso 10px; `<h1>` por página; `.gl-eyebrow`.
- Pendiente cosmético: DRY de los 2 color-maps duplicados de correcciones (ya pasan AA).

## Qué es
App interna de producción de anuncios que reemplaza el Google Sheet de DiDi + el
deck de Google Slides de 45 slides. Multi-cliente. UI en español. Pipeline:
intake → workspace de trabajo → revisión → aprobación → enviar a cliente → (portal).

## Stack
Next 16.2 (App Router, `proxy.ts` no `middleware.ts`) · React 19 · Tailwind v4
(`oklch()`) · shadcn/ui · @dnd-kit · Supabase · Vercel
Fuentes: Poppins (títulos) · Inter (datos) · Geist Mono (nombres de archivo) ·
Unbounded (wordmark)

## Desplegado
- **2026-09-21 (2) — main 24ece16** (merge de `fix/client-password-login`, sin migración): clientes entran con **Google o
  correo + contraseña**; pedir acceso / olvidé contraseña = **código de 6 dígitos** al correo; aprobar = aviso sin enlace;
  contraseña sólo vale si pasó por el código (amr + app_metadata.clave_verificada); rutas públicas EXACTAS; /auth/confirm
  ya no abre sesiones. Pendiente de Pedro: OTP length 8 + expiry ~15 min en Supabase (compartido con S.P.A.M).
- **2026-09-21 — main f929fc3 LIVE** (merge de `fix/portal-login`, sin migración): el cliente aprobado vuelve a entrar —
  `/{slug}/portal` sin sesión → `/portal/login?next=…` (antes caía en el login de Google del equipo), /portal/login abre
  en "Mándame mi enlace", logout del cliente → /portal/login. Verificado en prod con curl (redirect, página, copy, /tablero
  → /login). Falta la prueba de Pedro con un correo de cliente real (que llegue el enlace y entre a su portal).
- **https://runna-greenlight.vercel.app** — dominio de prod ACTUAL (alias → deploy más reciente).
  Login ON (`AUTH_ENABLED=true`) → `/` da 307 a `/login`. ⚠️ El viejo `runna-command-center.vercel.app`
  ya NO sirve (404) — corregido 2026-08-21 al verificar el ship del HUB.
- Deploy: **`git push main` → auto-deploy** (Vercel git-connected). Funciona
  porque el repo es **PÚBLICO** — se hizo público justo para esto (Hobby NO
  auto-deploya repos PRIVADOS de org; ver lección). Verificado 2026-08-06: un
  push genera solo el deploy `…-git-main-…`. `npx vercel --prod --yes` queda
  como respaldo manual.
- Repo: **`github.com/Runna-Ad/runna-command-center`** — público (org Runna-Ad)

## Base de datos (LIVE)
- Proyecto Supabase **S.P.A.M** `ybbrpqzbedaxsmotgtkh`, esquema propio **`produccion`**
- S.P.A.M vive en `public` (42 tablas) y NO se toca — `npm run check:isolation`
  mata cualquier migración que mencione `public.`/`storage.` (por eso el bucket
  se crea fuera de migraciones). **S.P.A.M verificado idéntico**: 42 tablas / 31
  migraciones / 6 usuarios, antes y después de todo.
- Migraciones: ledger propio en `produccion._migrations`, `npm run migrate`
  (NUNCA `supabase db push` — dañaría el historial de S.P.A.M).
- **Migraciones aplicadas 0001–0028** (OJO: **no existe 0017** — era la de
  Notion, que se difirió; la numeración salta 0016→0018. F6/Notion cuando se
  haga usa un timestamp NUEVO, no 0017). Últimas: **0022** `rpc_crear_brief`,
  **0023** enum `app_role += 'master'`, **0024** `track_members += role/email/
  slack_user_id` + helpers RLS con master, **0025** canal `email` activo +
  `track_members.notify_email`, **0026** `rpc_notificar_brief`, **0027** enum
  `app_role += 'specialist_lead'` (archivo propio), **0028** correcciones
  localizadas: columnas de destino en `comments` (target_*, ronda, atendido_at/by,
  resolved_member_id) + transición `in_corrections→under_review` + `is_team()` +=
  specialist_lead + RPCs rpc_add_correction/send_corrections/return_review +
  rpc_task_approve ahora CIERRA la ronda (resuelve lo pendiente), **0029**
  correcciones ancladas a selección (comments += target_quote/start/end;
  rpc_add_correction extendido, firma vieja de 9 args DROPeada), **0030**
  `rpc_import_planos(idea_id, planos jsonb, modo)` — inserta N planos de un guión
  pegado en UNA transacción (replace/append; read_time por trigger). Aplicada a
  prod 2026-08-11, **S.P.A.M byte-idéntico 42/31/6**. La próxima migración usa un
  timestamp NUEVO ≥ 20260812120001.
- **Storage**: bucket privado `greenlight-referencias` (creado con
  `npm run setup:storage`, fuera de migraciones). Imágenes se sirven por signed
  URL firmada por render. Verificado: privado (acceso público = 400).

### Datos actuales (cliente DiDi, marcas Card + Préstamos)
briefs=2 · ideas(tareas)=32 · assets(archivos)=227 · track_members=14
snippets legal=1 (sólo Card) · references(links del sheet)=15

## Integraciones
- **Google Sheets** vía Apps Script (solo lectura). `scripts/apps-script/Code.gs`.
- **Anthropic (H.Ü.E)** — dep `@anthropic-ai/sdk`; `ANTHROPIC_API_KEY` en Vercel
  env (falta en `.env.local` → H.Ü.E no corre en localhost). Server action
  `extraerGuion` (Sonnet 5, thinking off, tool-use forzado `emitir_planos`) — extractor
  format-agnostic que lee CUALQUIER formato pegado → PlanoParsed[]. Reemplazó a
  `normalizarGuion`. (Pedro: la key está bien, NO rotar.)
- **Vercel env**: SHEETS_SCRIPT_URL/SECRET, NEXT_PUBLIC_SUPABASE_URL/ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY, GMAIL_USER/APP_PASSWORD, APP_URL, ANTHROPIC_API_KEY.
  (Falta NOTION_TOKEN/NOTION_DB_ID para F6.)
- `.env.local` local tiene las mismas; los scripts node lo cargan a mano.
- **URL de prod: UNA sola canónica** — hoy **`runna-greenlight.vercel.app`** (ver "Desplegado" arriba;
  `runna-command-center.vercel.app` se retiró el 2026-08-21). Se eliminó el alias manual `-pedro-3338-`
  que se quedaba stale (era caché-inmune, causó confusión). Ver lección Vercel-alias.

## Nuevo 2026-08-12
- **Importador "Pegar guión" / "Pegar copy"** (Feature 2, shipped): CTA prominente
  ARRIBA del cuerpo del workspace → diálogo (alto fijo, body scrollable, header/
  footer pinned) → pega el guión del deck → vista previa EDITABLE (una tarjeta por
  plano, radio Reemplazar/Agregar) → confirma → escritura atómica (`rpc_import_planos`).
  Parser determinista `src/lib/guion.ts` (parseGuion/parseEstatico/contarPlanos).
  `limpiarPegado` des-markdowniza (tabla/negrita/`<br>`) Y emojifica (mapa COMPLETO
  de 3.4k shortcodes `src/lib/emoji-map.ts`, generado por scripts/gen-emoji-map.mjs) →
  el deck de DiDi con emoji parsea DETERMINISTA (sin IA). Para formatos raros o 0
  planos, botón **"Deja que H.Ü.E lo lea"** → `extraerGuion` (extractor format-agnostic,
  Opción 1) → PlanoParsed[] estructurado, guardarraíl `sinInventar` (SUBMULTISET:
  no inventa/altera; omitir lo caza la vista previa). Verificado en prod por Pedro
  (guión DiDi + emoji). Estático: parser PROVISIONAL (falta muestra real de Pedro).
- **Descartar una corrección fijada** (revisor cambió de opinión): botón trash con
  confirmación en dos pasos en el panel; server action `descartarCorreccion` (hard
  delete, la ronda se auto-cura). Y **"Pedir cambio" de campo entero sólo en campos
  VACÍOS** (con texto, la selección lo cubre; un campo vacío igual se puede flaggear).

## Qué funciona (workspace COMPLETO — construido esta sesión)
- **Clientes** → espacio por cliente.
- **Sincronizar**: descubre/clasifica/previsualiza/importa del sheet. Dedup probado.
- **Briefs** = vista de BUNDLES: card por brief con sus tareas; clic → workspace.
- **Tablero** = kanban por estado, interactivo (arrastrar, asignar, filtros).
  Las tarjetas YA NO tienen botones de flujo (drag + auto-move); traen ícono de
  tipo de asset. "Mover" para teclado/móvil.
- **Workspace de tarea** (`/[cliente]/tareas/[id]`) — la pieza central:
  - Flechas ← n/N → para recorrer el bundle (lib/bundle.ts = fuente única).
  - Barra de acciones arriba y abajo: Empezar → Mandar a revisión → (lead)
    Aprobar/Mandar cambios → Enviar a cliente. Botón con gradiente. Auto-move al
    escribir (rpc_task_start).
  - **Rünna details** (colapsable, SÓLO INTERNO — no se construye para rol
    cliente): Nombres de archivo (calculados por la BD) + Lead/Team + Link de
    entrega prominente (de ahí saldrá el botón "Abrir entregable" del cliente) +
    Prioridad.
  - **Cabecera fusionada**: logo marca + topic + Content Type (ícono) + Channels
    + Formato ratio (pastillas) + Duración (editable, reescribe los nombres) +
    Resumen del brief + Trend + Notas.
  - **Campos pre-llenados del SHEET** (editables): Resumen ← Concepto ·
    Trend ← Referencias (como "Referencia 1, 2…" clicables) · Notas ← Peloteo.
    Comentarios Leads → subtítulo bajo el título (interno). Cualquier URL en
    texto mostrado es clicable (`<Linkify>`).
  - **Cuerpo**: planos (guión) con Acción/Copy in/SFX/GFX/Edición/Diálogo +
    referencias drag&drop por plano (imágenes suben, videos por link) + read-time.
    Estático: COPY IN (título/subtítulo/CTA) + dropzone de imágenes.
  - **Reglas contextuales** (chips con tooltip del detalle), agrupadas por plataforma.
  - **Cortinilla de Cierre**: legales de biblioteca (picker) + texto libre.
  - **Preview del cliente** en vivo: Resumen/Trend/Notas, Acción rotulada,
    diálogo por locutor `(Actor)` → **Actor:** "…", planos separados, cortinilla.
- **Nombres de archivo**: contrato TS↔BD probado con 75 combos.
- **Diseño**: 2 pases de Design God Mode (elevación/sombras teñidas + radio de
  marca en primitivas + EmptyState + skeletons + login pulido). Contraste AA.
- **Constructor de brief nuevo** (`/[cliente]/briefs/nuevo`): pool de tarjetas +
  3 gestos de duplicación (copiar campo · copiar varios · duplicar tarjeta).
  Persiste atómico vía `rpc_crear_brief`. Lógica pura en `src/lib/intake-crear.ts`.
- **Referencias al cliente**: el preview "Como lo verá el cliente" muestra las
  imágenes/videos de referencia por plano/estático (signed URL).
- **Panel `/admin`** (5 pestañas): Perfil · **Equipo/roles** (track_members con
  rol/email/slack, edición inline, Master Builder, carga, alta/desactivar) ·
  **Actividad** (feed de status_events) · **Integraciones** (estado del Sheet +
  rotar secreto + Notion) · **Biblioteca** (CRUD de snippets por kind). Sin login:
  atributos de persona en track_members, listo para el login vía profile_id.
- **Correcciones localizadas** (0027/0028, shipped 2026-08-10): el Dept Head/Lead
  fija un cambio a un CAMPO exacto (pin sobre el campo + tooltip hover/tap/foco);
  el especialista lo ve en contexto + en el panel "Correcciones" (agrupado por
  ronda, rojo/ámbar/verde), lo marca atendido y **Devuelve a revisión** (dispara
  el aviso al lead). El botón del revisor MUTA: Mandar a correcciones → Aprobar →
  Enviar a cliente. Reusable tal cual para el portal del cliente (mismo modelo,
  kind `client_change`, entra por `published→in_corrections`). Piezas:
  `lib/correcciones.ts` (puro) · `components/tarea/correcciones/*` (Provider, panel,
  campo-correcciones) · `<Campo>` consume el contexto · `AccionesTarea` muta ·
  server actions en `tareas/[id]/correcciones-actions.ts`.
  - **Anclaje por SELECCIÓN** (0029, shipped 2026-08-11): el revisor resalta un
    substring de un campo y la corrección se ancla a esa FRASE (target_quote = ancla
    de record; offsets best-effort). Resaltado en vivo por MIRROR OVERLAY detrás del
    <textarea> transparente (`<mark>` por estado, re-encuentra el quote por contenido;
    se apaga si el texto cambia). Helper puro `resaltadosEnTexto`. El botón de campo
    entero sigue para notas de campo. Desktop-first.
- **Rol `specialist_lead`** (Especialista Lead): un especialista que ADEMÁS asigna
  tareas (canAssign) — NUNCA revisa/aprueba. En roles.ts + is_team (no is_lead).
  Cadena: Dept Head/Lead (revisa+aprueba+envía) · Especialista Lead (asigna) ·
  Especialista (trabaja).
- **Email de notificación REDISEÑADO** (`lib/email-template.ts`, 2026-08-10):
  branded Greenlight, chip+acento neón por tipo (aprobada=verde-logo en pastilla
  oscura), CTA inteligente (email de tarea → la tarea; brief → /mi-trabajo), UTF-8.

## Qué NO existe todavía
- **F6 · Biblioteca Notion** — bloqueado en el token de integración + link de la
  base. La tabla destino (`snippets`) + el picker + el CRUD de Biblioteca en
  /admin ya existen; falta cablear la sincronización con Notion.
- **Emails de notificación — YA FUNCIONAN** (Gmail SMTP, sender `unique@runna.
  com.mx`, dispatcher inline con `after()` en el Vercel de Greenlight). Salen en
  nuevo-brief · a-revisión · cambios · aprobada · enviada-al-cliente. **Falta
  sólo llenar el `email` de cada persona en /admin ▸ Equipo** (hoy vacíos → esas
  notificaciones se marcan `skipped`). NOTA (Pedro): esto es POR DISEÑO — al salir
  a live la columna `email` se reinicia vacía y se llena SOLA cuando cada quien
  hace login. No es pendiente ni se llena a mano. Env
  (Vercel + `.env.local`): `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `APP_URL`.
- **Slack** de notificación — pendiente (el enum de canal lo contempla; falta el
  sender). Prefs por-evento por usuario — pendiente (hoy un toggle global
  `notify_email` por persona).
- **API / MCP con tokens para Claude** — no existe (greenfield: API + auth de
  token + tabla hasheada). Es su propia fase.
- **Portal del cliente** — no construido (fuera de alcance). "Enviar a cliente"
  deja la tarea en `published` pero el cliente aún no tiene dónde verla. `portal/
  page.tsx` lo dice honestamente.
- **Copies** — plantilla no construida (la página lo dice; no existe en el deck).
- **Login** — apagado a propósito hasta pre-lanzamiento (`AUTH_ENABLED` listo).
  Con auth off, identidad = cookies `gl_soy`/`gl_view_as` resueltas en servidor.
- **Menú lateral**: Carga, Entregas por revisar, Entregas siguen apagados con
  "Pronto" (no navegan). **Configuración YA está construido** (se le quitó
  `soon`). Al construir cada uno de los otros, quitar su `soon:true` en
  `src/components/shell/sidebar.tsx`.
- **Sin backward-move** sin un lead mientras auth esté off.

## Riesgos / deuda conocida
1. ~~SIN REMOTO GIT~~ **RESUELTO (2026-08-06)** — repo en
   `github.com/Runna-Ad/runna-command-center` (org Runna-Ad, público) y
   **Vercel git-connected**: `git push main` auto-deploya a producción (verificado).
   La CLI sigue como respaldo. NOTA: el repo es público — no commitear secretos.
2. `SHEETS_SCRIPT_SECRET` estuvo público ~4 min (ya corregido) — rotar.
3. ~~App pública sin login~~ **RESUELTO (2026-08-20)** — login real en vivo
   (`AUTH_ENABLED=true`). Ver sección "🟢 GO-LIVE" arriba. Queda el test en vivo de
   Fases 2/3/4 para la próxima sesión.
4. `database.types.ts` es manual, no generado.
5. `src/lib/vocab.ts` es copia hardcodeada de vocab_terms/track_members (2 fuentes).
6. Sólo el legal de **Card** está sembrado; falta el de **Préstamos** (dato
   financiero — lo da Pedro, o llega por Notion).
7. `references.url` es único GLOBAL (sin client_id) — coherente hoy, decible
   antes del 2º cliente.
8. **PROD-SAFETY**: NO usar datos de prod como campo de pruebas. Un par de veces
   escribí en campos reales para verificar y tuve que restaurar desde el sheet.
   Probar con dev local o borrar sólo por id propio verificando conteo.

## Tests
`npm test` → isolation + lib (124) + db/PGlite (141) + sync/red en vivo (44).
Los de red (sync) son intermitentes por naturaleza — re-correr antes de investigar.
