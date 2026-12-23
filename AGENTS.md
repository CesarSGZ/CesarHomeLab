# CesarHomeLab

Web pública, Mission Control (Training, Backtest Lab, Galaxy, ServerCesar) y sus APIs en Cloudflare Pages. Se publica al fusionar en main.

## Cómo empezar y terminar

- Este fichero lo leen Codex y Claude (`CLAUDE.md` solo lo importa). Las reglas se cambian aquí.
- Si existe `ESTADO.md` en la carpeta, léelo: es una nota local con lo pendiente. No se sube: el repo es público.
- Mira `git status` y `git log -10` antes de tocar nada. Cada IA trabaja en su propia rama; nunca dos en los mismos ficheros.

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
La app `/control/tareas/` comparte `todo.css` y los tokens: si cambian, sube su `?v=` en `control/tareas/index.html` y en `sw.js`.

## Thermal Lab: la presentación se mantiene sola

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
checklists con secciones, como la mudanza a Ingolstadt) y Rutinas (cosas diarias con racha). Una sola barra añade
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

## Mudanza: el plan del traslado a Ingolstadt

Sección `/control/#mudanza` (`control/mudanza.js`, `mudanza.css`, `mudanza-model.js`; API `functions/control/api/mudanza/status.js`).
El repo es público: **el plan nunca va en el código**. Vive en D1 (`personal_datasets` 'mudanza': `{plan, ticks}`) y se carga
desde la propia sección con «Actualizar el plan» (fichero `mudanza-plan.json`). Ese JSON lo genera
`Claude\Documentos\Relocation Ingolstadt\mudanza-plan.py`: para cambiar el plan, edita los `ITEMS` de ese script, ejecútalo
y pide a César que lo cargue. Lo que él marca (`ticks`) se guarda aparte y sobrevive a un plan nuevo; usa ids estables.
Cada tarea: `id`, `section`, `title`, `due`, `approx` (fecha aproximada, sale con ≈), `deadline` (plazo de verdad, se pone en
rojo al pasar), `state` (done, doing, wait, todo, optional), `who`, `how`, `doneOn`. `node --test tests/mudanza.test.mjs`.

## Empleo: la búsqueda de trabajo de María

Empleo (`/control/#empleo`) sigue la búsqueda de trabajo de María: RRHH / Talent Acquisition cerca de Múnich e
Ingolstadt, en puestos donde no se pida alemán. Cuatro pestañas: Ofertas (con nota de encaje del 0 al 100 y sus
motivos), Candidaturas (fase, follow-ups), Resultados (tasas por versión de CV, canal, mensaje, ubicación del CV,
antigüedad de la oferta, día y hora) y Ajustes (versiones del CV, robot y llave). El modelo y todas las operaciones
están en `control/empleo-model.js` (`applyOps`, `scoreOffer`, `stats`); la página, la API y el robot usan el mismo.

- **Robot** (`scripts/empleo-buscar.mjs`, `.github/workflows/empleo-buscar.yml`): 4 veces al día entre semana lee la
  Agencia de Empleo alemana (`pc/v6/jobs` y `pc/v4/jobdetails`) y Arbeitnow, puntúa con `scoreOffer` y sube lo que
  pasa de 35 **y cumple `fits`**: solo área de Múnich e Ingolstadt, nada escrito en alemán ni que pida alemán
  (lo pidió César). En cada pasada borra las ofertas nuevas suyas que ya no pasen las reglas (`stillFits`) y cierra
  como `ghosted` («Sin respuesta (+1 mes)») las candidaturas enviadas que llevan más de un mes sin respuesta ni
  cambios (`closeGhosted`; cualquier cambio desde la página pone `touched`). Usa el secreto `EMPLEO_KEY`. Sin la
  llave, `node scripts/empleo-buscar.mjs` solo enseña lo que subiría.
- **CVs**: cada versión guarda su fichero (PDF o Word, hasta 1,3 MB) en su propia fila de D1 (`empleo-cv:<id>`), nunca
  en el repo. La página lo sube con `{"action":"cv-upload",...}` y lo descarga con `GET /control/api/empleo/status?cv=<id>`.
- **LinkedIn no se lee con el robot.** Cuando César pida buscar ofertas, búscalas tú (búsqueda web) y añádelas.
- César aplica a mano. Claude no envía candidaturas ni usa la cuenta de LinkedIn de María.

Cuando César pida algo de Empleo («busca ofertas», «hazme la carta para…», «apunta que apliqué a…»):

1. Necesitas la llave (empieza por `empleo_`). La crea él en Empleo → Ajustes. Pídela con `request_credential`
   para el host `cesar-solla.pages.dev` (cabecera `Authorization: Bearer`); nunca en el chat.
2. Leer: `GET https://cesar-solla.pages.dev/api/empleo` devuelve `summary` (ofertas nuevas de mejor a peor con id,
   candidaturas abiertas, follow-ups y lo que funciona) y todo el documento (`offers`, `apps`, `cvs`, `runs`).
3. Añadir ofertas que encuentres: `POST /api/empleo` con
   `{"ops":[{"op":"offers.add","offers":[{"source":"claude","ext":"<url>","title":"…","company":"…","location":"…","url":"…","posted":"YYYY-MM-DD","score":80,"reasons":["Selección / TA","Oferta en inglés"],"lang":"en","track":"A","note":"por qué encaja"}]}]}`.
   Puntúa como `scoreOffer` (puedes importarlo y pasarle título y descripción).
4. Carta de presentación o notas para una oferta: `{"op":"offer.put","offer":{"id":"<id>","letter":"Dear …","note":"…","cv":"CV-B"}}`.
   Cartas en inglés y cortas. El repo es público: el CV y la situación de María no van aquí; pídeselos a César.
5. Registrar una candidatura: `{"op":"app.put","app":{"company":"…","title":"…","date":"YYYY-MM-DD","time":"HH:MM","offer":"<id oferta>","channel":"Web empresa","cv":"CV-A","location":"madrid","daysPosted":2,"lang":"en","message":true}}`;
   cambiar de fase: `{"op":"app.put","app":{"id":"<id>","phase":"interview"}}` (fases en `PHASES`).
6. Cuenta a César qué has cambiado. `node --test tests/empleo.test.mjs` cubre el modelo, el robot y la API.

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
Modos: Oleadas (el infinito) y Guerra Orbital (estrategia en vivo por salas, `control/deriva-orbital.js` y `control/deriva/orbital*.js`).
**Antes de tocar DERIVA, lee entero `docs/deriva.md`**: ahí están las reglas de equilibrio, los sistemas y cómo se prueba.
Cada cambio del juego se documenta allí, no aquí. Lo que nunca se salta:

- Nunca se pierde el progreso de un jugador: se migra (`SAVE_VERSION`, `migrate()`) y los ids de los logros no cambian.
- Las tablas de partidas en D1 (`deriva_saves`, `deriva_waves`) son de solo lectura.
- Todo cambio pasa por el simulador y, si toca la dificultad, por las partidas reales de hoy en el motor.
- Al publicar, sube `VERSION` en `control/deriva.js` y el `?v=` en `control/index.html`.
- Nada de comentarios `//` a mitad de una línea de código.

## Última Señal: la supervivencia de Click Noiz

Click Noiz (`/control/#deriva`) abre en una portada con los juegos: Última Señal, DERIVA y Guerra Orbital (`GAMES` en `control/deriva.js`).
Última Señal vive en `control/marea/`, `control/marea-model.js` y `functions/control/api/marea/`. **Antes de tocarlo, lee `docs/ultima-senal.md`.**
Valen las mismas reglas que en DERIVA: el progreso se migra y `marea_saves` es de solo lectura. Usa la misma `VERSION`.

## Cuentas: invitados que solo juegan

Las cuentas que no son la de César (perfil `standard`) solo ven DERIVA: ni Home ni ningún otro dato o API. César las gestiona en
`/control/#cuentas` (`control/cuentas.js`, API `functions/control/api/admin/users.js`, capacidad `users:admin`): crear una cuenta,
ponerle la contraseña que quiera o generar una. La contraseña temporal se ve en el panel (tabla `admin_temp_passwords`) hasta que
la persona la cambia al entrar; la que elija después solo existe como hash (PBKDF2 con `AUTH_PEPPER`) y nadie puede leerla.
Claude no puede crear cuentas escribiendo en D1 a mano: sin el pepper del servidor no se puede calcular el hash.
