# CesarHomeLab

Web pública, Mission Control (Training, Backtest Lab, Galaxy, ServerCesar) y sus APIs en Cloudflare Pages. Se publica al fusionar en main.

## Cómo empezar y terminar

- Este fichero lo leen Codex y Claude (`CLAUDE.md` solo lo importa). Las reglas se cambian aquí.
- Si existe `ESTADO.md` en la carpeta, léelo: es una nota local con lo pendiente. No se sube: el repo es público.
- Mira `git status` y `git log -10` antes de tocar nada. Cada IA trabaja en su propia rama; nunca dos en los mismos ficheros.

## Datos sensibles: nunca en el repo

Regla de César: este repo es público, y los datos sensibles se guardan de otra forma. Nada de nombres de familiares o contactos ligados a su vida,
direcciones, teléfonos, fechas personales, dinero, salud, contratos, mudanza, búsqueda de trabajo ni claves. Tampoco en pruebas, ejemplos, comentarios,
`AGENTS.md`, mensajes de commit, textos de PR, nombres de rama, registros de Actions ni artefactos: todo eso también es público.

- Los datos van en D1 (`personal_datasets`), que Cloudflare guarda cifrada, y se leen por la API con sesión o llave. Las claves, en secretos de Cloudflare o GitHub.
- Los ejemplos y las pruebas usan datos inventados. Las notas privadas, en `Claude\Documentos` del PC.
- Antes de cada commit y cada PR, repasa el diff y el texto con esta regla. Lo que se sube queda en el historial aunque luego se borre.

## Carpetas (regla de César para todas las sesiones)

Todo lo que Claude genere o use como entrada vive bajo la carpeta `Claude` del Escritorio de cada PC
(en el PC de César: `C:\Users\cesar\Desktop\Claude`). Este repo está en `Claude\Proyectos\`. Datos de entrada,
descargas, vídeos, documentos y pruebas van en `Claude\Datos`, `Claude\Videos`, `Claude\Documentos` o `Claude\Temporal`,
nunca en carpetas sueltas de `C:\`, del perfil, de `Documents`, de `.cache` o de `Downloads`. Regla completa: `~\.claude\CLAUDE.md`.

## Estética de Mission Control

Todas las secciones comparten letra (B612), colores y tarjetas. Los colores viven solo en `control/mission-tokens.css` (`--mc-*`, de día y de noche);
el menú, Home y las piezas comunes, en `control/mission.css`, que se carga la última. Cada grupo tiene su color en `--sec`: azul el día a día,
violeta los laboratorios, verde los sistemas y naranja los juegos. Una sección nueva usa esas variables, nunca colores propios, y nada por debajo de 12 px.

Home (`control/home.js`) no pide datos: cada sección llama a `HomeBoard.set(nombre, datos)` al pintarse y su tarjeta los dibuja.
Con esos mismos datos, el asistente de arriba resume el día: `say` tiene una frase por sección con su nivel (0 bien, 1 para mirar, 2 urgente).
Una sección nueva añade su tarjeta en `draw` y su frase en `say`. No usa ninguna IA ni gasta nada; la voz es la del navegador.
La app `/control/tareas/` comparte `todo.css` y los tokens: si cambian, sube su `?v=` en `control/tareas/index.html` y en `sw.js`.

## Thermal Lab: la presentación se mantiene sola

Proyecto cerrado el 25-12-2026: está en el grupo «Archivo» del menú (`story.closed` en sus datos). Lo de abajo solo hace falta si se reabre; OpenFOAM, ParaView, FanControl y PawnIO se desinstalaron ese día.
Para archivar otro proyecto: mueve su botón a `nav-group` `archive`, su tarjeta de la portada al final como `hb-closed`, y di arriba de su página cuándo y con qué conclusión se cerró.

La página del Thermal Lab (`/control/#thermal`) y su presentación para todo el mundo (botón «Ver la presentación»,
`control/thermal-deck.js`) se pintan, en español e inglés, desde `control/data/terra-thermal-summary.json`. Las cifras salen de las medidas;
el relato, de la sección `story`. La página y todos los gráficos están en `control/thermal-lab.js` (`window.ThermalCharts`, que también usa
la presentación). Predicciones (`story.prediction`): se escriben antes de medir con `publish_prereg.py` y no se cambian después; al medir,
se añade `meas` a cada pieza y `status: "done"`, acierte o falle. Cada vez que cambie algo del Thermal Lab (pruebas, modelos, piezas, ideas, página):

1. Añade una línea a `story.timeline` con la fecha y qué se hizo, en lenguaje sencillo.
2. Cada prueba nueva de la campaña de canales va también como fila en `story.ab_tests.rows` (cifras de `tools/thermal-bench/analyze.py`); así sale en la gráfica de antes y después. La CPU se compara con `cpu_*_WpC` = 1 / `rth_core_C_per_W` (media de los núcleos), no con los vatios: a 87 °C los vatios dependen de en cuántos núcleos reparte Windows la carga. Cada fila lleva `lesson_es`/`lesson_en`, y `story.ideas_next` y `story.cfd_plan` se revisan con cada prueba.
   Revisa `story.next_steps` (siempre debe quedar uno en `next`), `story.phases`, `story.cfd_gate`, `story.conclusions` y `story.uses`.
3. Sube `story.updated` y `generated_at`. Una idea o modelo nuevo necesita su `plain_es`.
4. `node --test tests/thermal-story.test.mjs` comprueba que no falte nada.
5. El modelo 3D sale de `tools/terra-cfd/build_geometry.py` (no edites `geometry` a mano). Si cambias `control/thermal-viewer.js`, recompila `thermal-viewer.bundle.js` (ver `tools/terra-cfd/README.md`) y sube el `?v=` en `control/index.html`.

## Tareas: Claude puede leer y cambiar las listas de César

Tareas (`/control/#todo` y la app `/control/tareas/`) sustituye a Microsoft To Do, con el estilo de Mission Control.
Tres pestañas: Hoy (rutinas, lo que toca, próximos 14 días, proyectos), Listas (tareas, compra, ideas y proyectos:
checklists con secciones, como una mudanza) y Rutinas (cosas diarias con racha). Una sola barra añade
todo: una fecha al final la pone en el calendario y `#lista` la manda a esa lista. Los pasos se abren en la fila.
El modelo y todas las operaciones están en `control/todo-model.js` (`applyOps`); la página y la API usan el mismo.

Cuando César pida algo sobre sus tareas («añade…», «marca… como hecho», «crea una checklist para…»):

1. Necesitas su llave (empieza por `tareas_`). La crea él en Tareas → Desde Claude → «Que Claude lo actualice».
   Pídela con `request_credential` para el host `cesar-solla.pages.dev` (cabecera `Authorization: Bearer`);
   nunca en el chat.
2. Leer: `curl -s https://cesar-solla.pages.dev/api/tareas` devuelve `summary` (texto con ids) y las listas.
3. Crear o actualizar una checklist: `POST /api/tareas` con `{"text": "# 🇩🇪 Nombre\n## Sección\n- [ ] tarea 15/01/2027\n- [x] hecha"}`.
   Si la lista ya existe (mismo nombre), solo añade lo nuevo y marca lo que venga con `[x]`.
4. Cualquier otro cambio: `POST /api/tareas` con `{"ops": [...]}`, por ejemplo
   `{"op":"task.put","list":"<id lista>","task":{...tarea completa con su id...}}`,
   `{"op":"habit.log","id":"<id rutina>","date":"YYYY-MM-DD","done":true}`, `{"op":"task.delete","id":"..."}`.
   Para editar una tarea, léela primero y manda la tarea entera con el cambio.
5. El repo es público: el contenido de las listas nunca va en el código, solo en D1 (con esta API o pegándolo en la página).
6. Cuenta a César qué has cambiado. `node --test tests/todo.test.mjs` cubre el modelo y la API.

## Mudanza: el plan del traslado

Sección `/control/#mudanza` (`control/mudanza.js`, `mudanza.css`, `mudanza-model.js`; API `functions/control/api/mudanza/status.js`).
El repo es público: **el plan nunca va en el código**. Vive en D1 (`personal_datasets` 'mudanza': `{plan, ticks}`) y se carga
desde la propia sección con «Actualizar el plan» (fichero `mudanza-plan.json`). Ese JSON lo genera
`mudanza-plan.py`, en la carpeta de la mudanza de `Claude\Documentos`: para cambiar el plan, edita los `ITEMS` de ese script, ejecútalo
y pide a César que lo cargue. Lo que él marca (`ticks`) se guarda aparte y sobrevive a un plan nuevo; usa ids estables. Una tarea con `own: true` se añadió en la web: tampoco se pierde al cargar un plan nuevo (`keepOwn`).
Cada tarea: `id`, `section`, `title`, `due`, `approx` (fecha aproximada, sale con ≈), `deadline` (plazo de verdad, se pone en
rojo al pasar), `state` (done, doing, wait, todo, optional), `who`, `how`, `doneOn`. `node --test tests/mudanza.test.mjs`.

## Empleo: la búsqueda de trabajo

Empleo (`/control/#empleo`) tiene cuatro pestañas: Ofertas (con nota de encaje y sus motivos), Candidaturas, Resultados y Ajustes.
El modelo y todas las operaciones están en `control/empleo-model.js` (`applyOps`, `scoreOffer`, `stats`); la página, la API y el robot usan el mismo.

- **Privado:** quién busca, qué, dónde y cómo se puntúa no está en el código. Son los ajustes de búsqueda (`search`), en D1
  (`personal_datasets` 'empleo-search'). `compile()` los convierte en reglas y las pruebas usan unos inventados.
  Las instrucciones con detalle y la copia de los ajustes están en el PC de César, en la carpeta de Empleo de `Claude\Documentos`
  (`INSTRUCCIONES-IA.md`, `empleo-ajustes.json`): léelas antes de trabajar en Empleo. Si no las tienes, pídeselas.
- **Robot** (`scripts/empleo-buscar.mjs`, `.github/workflows/empleo-buscar.yml`): lee los ajustes con el secreto `EMPLEO_KEY`, sube lo que encaja,
  quita lo suyo que ya no pasa las reglas y cierra lo que lleva un mes sin respuesta. Sin ajustes no hace nada. Los registros de GitHub son públicos:
  solo recuentos, nunca ofertas ni empresas. En local: `EMPLEO_AJUSTES=<fichero> node scripts/empleo-buscar.mjs`.
- **Pendiente de verdad** (`toDo`): solo lo que la empresa ya ha contestado y sigue abierto (llamada, entrevista, oferta). Es lo único que avisa en Home,
  con qué hacer y el enlace. Llevar una semana sin respuesta no es una tarea: sale plegado y opcional.
- **CVs**: cada versión en su propia fila de D1 (`empleo-cv:<id>`), nunca en el repo.
- **API** (`https://cesar-solla.pages.dev/api/empleo`, llave `empleo_` pedida con `request_credential`, nunca en el chat): `GET` devuelve `summary`,
  el documento y `search`; `POST` acepta `{"ops":[...]}` (`offers.add`, `offer.put`, `app.put`…) o `{"search":{...}}` para cambiar los ajustes.
- Claude no envía candidaturas ni usa cuentas de otras personas. `node --test tests/empleo.test.mjs` cubre el modelo, el robot y la API.

## Training y Google Health

Los datos de la pulsera llegan por la API oficial de Google Health, solo lectura. `functions/_lib/google-health.js` lleva el permiso (OAuth con PKCE) y la lectura;
`control/google-health.js` traduce cada tipo de dato, sin red; `functions/api/google-health.js` es la vuelta desde Google. Todo acaba en el mismo documento de salud
que Health Connect (`control/health-model.js`, operación `google`).

- Secretos de Cloudflare: `GOOGLE_HEALTH_CLIENT_ID` y `GOOGLE_HEALTH_CLIENT_SECRET`. El permiso se guarda cifrado en D1 y nunca sale del servidor. Si cambia el secreto, hay que volver a conectar.
- Se lee al abrir Training, como mucho cada 10 minutos, repasando los 3 últimos días; la primera vez, 90. No hay tareas programadas.
- El histórico anterior se trae una sola vez, hacia atrás (`pastLink`, acción `google-past`): la página lo pide por tramos hasta terminar, con unas 30 peticiones por llamada
  por el límite de Cloudflare. Los pasos van primero y dicen dónde empieza todo. Google limita a 14 días los tramos de pulso y minutos activos, y a 90 el resto.
- `days` guarda un registro por día, `hours` el pulso medio de cada hora y `moves` las actividades. Nada se borra.
- La comida es un permiso aparte (`nutrition.readonly`): las guías de Google lo nombran, pero su lista técnica no.
- Sin datos no se enseña ni se pide nada. `node --test tests/google-health.test.mjs`, con datos inventados.

### Salud y Gimnasio

Training tiene dos lados. Salud (`control/health-panel.js`): Tu día, Métricas, Análisis y Cuerpo. Gimnasio: Hoy, Plan, Patrones y Evolución. Abre en Salud, salvo a mitad de un entreno.
`control/health-insights.js` es la lógica, sin red ni pantalla: catálogo de métricas (`METRICS`; una nueva va ahí, en `FIELDS` y en `TYPES`), históricos, cambios y relaciones.
Las relaciones se comparan contra los días de alrededor y los del mismo día de la semana, con corrección por mirar muchas a la vez, y nunca se cuentan como causa.

`control/health-coach.js` responde a cómo va: peso y objetivo con su margen, lo que come según la báscula, el déficit de cada semana y por qué cambia, los días sin apuntar,
corazón, sueño, mañana y hallazgos. `control/health-coach-panel.js` lo dibuja. Toda estimación lleva su margen, no es un diagnóstico y, si faltan datos, dice cuáles.
Pruebas: `node --test tests/health-insights.test.mjs tests/health-coach.test.mjs`.

### Libra y la copia en Google Sheets

- `functions/_lib/libra.js` lee y escribe en Libra con el código que César genera allí (Ajustes, Libra Cloud, Libra Cloud API). Se guarda cifrado con `TOKEN_ENCRYPTION_SECRET` o,
  si no está, con el secreto de Google. Libra manda sobre el peso de Google. Lo que no se puede subir espera en `pending`. La API es experimental.
- `functions/_lib/health-sheet.js` copia en su Sheet las pestañas «Salud», «Salud actividades» y «Salud pulso por horas»: solo las filas que cambian, y nunca borra.
  Necesita la versión de `training-backend/Code.gs` con `guardarTabla_`; con una anterior, la app dice que falta actualizar el script.

## Training como app de Android

`/control/entreno/` es Training solo en la página, el mismo código que la sección de Mission Control. La app de Android (`tools/training-apk/`) la abre y añade lo que un
navegador no puede: el descanso pita con el móvil bloqueado y se instala sus versiones nuevas. Los datos y las conexiones son del servidor: no hay nada que conectar en la app.

- Los cambios de Training llegan solos a la app. `control/entreno/sw.js` guarda la página entera para abrir sin cobertura; su versión la calcula la compilación con el contenido de los ficheros.
  Si Training carga un fichero nuevo, añádelo a `SHELL` (la prueba avisa).
- Solo si cambia algo de `tools/training-apk/` hace falta una APK nueva: `bash tools/training-apk/construye.sh <versión> "Qué trae"`, con un número mayor que el de
  `control/entreno/app.json`. Al publicarla, la app enseña el aviso y se actualiza.
- En el móvil se llama César Health. El icono, en píxeles, lo dibuja `tools/training-apk/icono.py`: cambia ahí el dibujo y vuelve a construir. El paquete `app.homelab.training` no se cambia nunca: sería otra app.
- La clave de la firma vive fuera del repo, en el PC de César. Sin ella no se puede actualizar una app ya instalada: no se pierde y no se sube.
- Pruebas: `node --test tests/training-app.test.mjs` y, tras construir, `mvn test -Dcache.android=<carpeta con android-all.jar>` en `tools/training-apk/prueba`.

## CV: la página pública y el vídeo

La página (`index.html`), el CV para imprimir (`cv.html`) y los dos PDF salen de un solo fichero: **`cv-data.js`**. Ahí están los
puestos, estudios, idiomas, habilidades y los textos que cambian con la fecha. Nadie escribe «actualidad» a mano: el navegador
decide, con la fecha de Berlín, qué puesto es el actual, cuánto dura cada uno, qué PDF se descarga y qué dice el resumen en inglés,
alemán y español. El puesto de Avionics Systems Engineer (Manching) empieza solo el 1 de febrero de 2027.

Cuando César pida un cambio del CV:

1. Edita `cv-data.js` y ejecuta `node scripts/build-cv.mjs` (reescribe las zonas `<!-- cv:... -->` de los dos HTML, que no se
   tocan a mano) y `node scripts/build-cv-pdf.mjs` (los dos PDF; usa Edge y Playwright).
2. Míralo en otro día con `/?date=2027-02-01`, sin 3D con `/?no3d`, en día y noche, en móvil y en PC. Que nada se pise.
3. Si cambias `cv.css`, `cv.js`, los vídeos o las imágenes, sube `VERSION` en `cv.js` y los `?v=` de `index.html`.
4. `node --test tests/cv.test.mjs` avisa si los HTML o los PDF se han quedado viejos.

- **Puesto nuevo:** añádelo arriba en `ROLES` con `start`, cierra el anterior con `end` y repasa `texts()` y `print()`.
  La página enseña un capítulo 3D por puesto de Airbus; si el nuevo no tiene, hace falta otro momento en `assets/cv/stage-show.js`.
- **Habilidades:** cada una dice dónde se usó y su nivel (`work`, `study`, `lab`, `next`). `match` son las palabras que busca el
  comparador de ofertas (`assets/cv/jobcheck.js`) en inglés, alemán y español. Nunca se añade nada que César no pueda demostrar:
  lo que falta sale como «Not covered» y esa honestidad es parte de la gracia.
- **Colores:** cada disciplina tiene el suyo en toda la página y en el vídeo: azul sistemas, verde programa, violeta datos. Lo decide `discipline`
  en `ROLES` y `STUDIES` (`data-d` en el HTML). El naranja es solo para botones y para «hoy». La foto de las tres bandas sale de `video/every-side/disciplines.mjs`.
- **Duraciones:** años redondos («3 years», nunca «2 years 9 months»); por debajo de un año, meses. Los totales dicen «more than» o «almost» (`span`, `about`).
- **La película solo está al final**, junto al contacto. «Email me» va en la portada y en el contacto; «Login», discreto, en la cabecera y al pie.
- **Nada privado:** ni sueldo, ni dirección, ni teléfono, ni contrato, ni nombres internos de Airbus. De los aviones, solo lo publicado.
- **Vídeo:** 60 s, en `assets/brief/` (AV1 y H.264, menos de 25 MB cada uno). Cómo se hace, en `video/every-side/README.md`.
  Las tomas y el máster están en `Claude\Videos\cv-every-side`: así se cambia una escena sin repetir todo el render.
- **Vídeos en iPhone:** Safari solo reproduce si el servidor manda trozos y Cloudflare no lo hace solo; lo resuelve `functions/assets/[[path]].js` para
  todos los `/assets/*.mp4`. Nada que mantener a mano: el tamaño de cada vídeo lo apunta `scripts/build-pages-dist.mjs`.
- **Carrera en 3D:** WebGL2 sin librerías en `assets/cv/stage*.js`, movida con el scroll. Sin WebGL2 o con `?no3d` salen fotos; con «ahorro de datos» la portada no baja su vídeo.
- `theme.css` y `theme.js` son compartidos con Mission Control; la página pública solo usa `theme.js`.

## DERIVA: el tower defense de Mission Control

Sección `/control/#deriva` (`control/deriva.js`, `control/deriva/`, `control/deriva-model.js`, `tools/deriva-sim/`). El modo de siempre son las Oleadas (el infinito).
Modos: Oleadas (el infinito) y Aniquilación Planetaria (estrategia en vivo por salas, `control/deriva-orbital.js` y `control/deriva/orbital*.js`).
**Antes de tocar DERIVA, lee entero `docs/deriva.md`**: ahí están las reglas de equilibrio, los sistemas y cómo se prueba.
Cada cambio del juego se documenta allí, no aquí. Lo que nunca se salta:

- Nunca se pierde el progreso de un jugador: se migra (`SAVE_VERSION`, `migrate()`) y los ids de los logros no cambian.
- Las tablas de partidas en D1 (`deriva_saves`, `deriva_waves`) son de solo lectura.
- Todo cambio pasa por el simulador y, si toca la dificultad, por las partidas reales de hoy en el motor.
- Al publicar, sube `VERSION` en `control/deriva.js` y el `?v=` en `control/index.html`.
- Nada de comentarios `//` a mitad de una línea de código.

## PDF: Stirling PDF en ServerCesar

Sección `/control/#pdf` (`control/pdf.js`, API `functions/control/api/pdf.js`, capacidad `pdf:use`, solo César). Stirling PDF corre en ServerCesar y
solo se llega por Tailscale; la sección lo muestra dentro. Su dirección es privada: está en D1 (`personal_datasets` 'pdf'), nunca en el repo.

## Última Señal: la supervivencia de Click Noiz

Click Noiz (`/control/#deriva`) abre en una portada con los juegos: Muelle 9, Última Señal, DERIVA y Aniquilación Planetaria (`GAMES` en `control/deriva.js`).
Los invitados ven Muelle 9, DERIVA y Aniquilación Planetaria. Última Señal pide `games:all`, que solo tiene César, y `gameAllowed` (`functions/_lib/auth.js`) corta también sus ficheros y APIs.
Última Señal vive en `control/marea/`, `control/marea-model.js` y `functions/control/api/marea/`. **Antes de tocarlo, lee `docs/ultima-senal.md`.**
Valen las mismas reglas que en DERIVA: el progreso se migra y `marea_saves` es de solo lectura. Usa la misma `VERSION`.

## Muelle 9: ordenar un almacén en primera persona

En Click Noiz, para todas las cuentas. Vive en `control/almacen/`, `control/almacen-model.js` y `functions/control/api/almacen/`. **Antes de tocarlo, lee `docs/almacen.md`.**
Mismas reglas que DERIVA: el progreso se migra, las tablas `almacen_*` son de solo lectura, los precios pasan por `tools/almacen-sim/` y usa la misma `VERSION`.

## Cuentas: invitados que solo juegan

Las cuentas que no son la de César (perfil `standard`) solo ven Click Noiz, con Muelle 9, DERIVA y Aniquilación Planetaria: ni Home ni ningún otro dato o API. César las gestiona en
`/control/#cuentas` (`control/cuentas.js`, API `functions/control/api/admin/users.js`, capacidad `users:admin`): crear una cuenta,
ponerle la contraseña que quiera o generar una. La contraseña temporal se ve en el panel (tabla `admin_temp_passwords`) hasta que
la persona la cambia al entrar; la que elija después solo existe como hash (PBKDF2 con `AUTH_PEPPER`) y nadie puede leerla.
Claude no puede crear cuentas escribiendo en D1 a mano: sin el pepper del servidor no se puede calcular el hash.
