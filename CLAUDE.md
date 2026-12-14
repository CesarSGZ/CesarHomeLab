# CesarHomeLab

Web pública, Mission Control (Training, Backtest Lab, Galaxy, ServerCesar) y sus APIs en Cloudflare Pages. Se publica al fusionar en main.

## Carpetas (regla de César para todas las sesiones)

Todo lo que Claude genere o use como entrada vive bajo la carpeta `Claude` del Escritorio de cada PC
(en el PC de César: `C:\Users\cesar\Desktop\Claude`). Este repo está en `Claude\Proyectos\`. Datos de entrada,
descargas, vídeos, documentos y pruebas van en `Claude\Datos`, `Claude\Videos`, `Claude\Documentos` o `Claude\Temporal`,
nunca en carpetas sueltas de `C:\`, del perfil, de `Documents`, de `.cache` o de `Downloads`. Regla completa: `~\.claude\CLAUDE.md`.

## Thermal Lab: la presentación se mantiene sola

La página del Thermal Lab (`/control/#thermal`) y su presentación para todo el mundo (botón «Ver la presentación»,
`control/thermal-deck.js`) se pintan desde `control/data/terra-thermal-summary.json`. Las cifras salen de las medidas;
el relato, de la sección `story`. Cada vez que cambie algo del Thermal Lab (pruebas, modelos, piezas, ideas, página):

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
5. Cuenta a César qué has cambiado. `node --test tests/todo.test.mjs` cubre el modelo y la API.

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

## DERIVA: el tower defense de Mission Control

Sección `/control/#deriva`. Modo infinito de terror que se guarda al superar cada oleada. Mapa: sala del reactor (sin compuertas)
→ hangar amplio → conducto largo; los módulos (taller, laboratorio, refinería y, desde la 100, la torre de comunicaciones) traen
cada uno su zona amplia, que es por donde entran los Vítreos.

- **Progresión por eras hasta la 1000 y después infinita** (`ERAS`, `milestones()`, `unlocksAt()`): monstruos, jefes, mutaciones,
  torretas, robots, habilidades, investigación, llamadas de radio, misiones y brechas nuevas van llegando por oleada. El mapa cambia:
  brechas que se abren (`HATCHES[].from`), la torre cierra las que tapa (`blockedBy`) y la escarcha (`FROST_TIERS`, `frostLayout`) llena de
  cristal las zonas amplias **solo mientras dura la oleada** (`growFrost`/`meltFrost`; lo pidió César: entre oleadas estorbaba para construir), nunca
  sobre algo construido ni cerrando una entrada; construir encima de uno lo rompe. `decorTiles` es solo el decorado fijo. Eventos: nidos, tormentas, eclipse,
  grietas y corrupción (`waveEvents`). Desde la 1000, un logro nuevo cada cien oleadas (`infiniteAchievement`).
- **Flota**: favor por oleada desde la 20; la radio (tecla C) pide refuerzos (nave con marines aliados), suministros, bombardeo o el
  crucero (`CALLS`). Llamadas de socorro cada 6 oleadas desde la 30 (`missionFor`): una oleada en otra estación (`MISSIONS`, mapas
  propios). Durante la misión no se guarda nada; al volver se restaura la Lázaro, se devuelve lo construido allí y se paga la recompensa.
- **Equilibrio — regla de trabajo (lo pidió César): en CADA cambio de DERIVA, antes de fusionar:**
  0. **Mira lo que han jugado** (lo pidió César: se recopila para hacer el juego mejor): exporta las oleadas jugadas
     (`npx wrangler d1 execute cesar-mission-control --remote --json --command "SELECT username, wave, won, created_at, record_json FROM deriva_waves" > Datos/deriva/waves-AAAAMMDD.json`)
     y pasa `node tools/deriva-sim/telemetry.mjs` sobre ese fichero (ritmo, derrotas y destrozos por tramo, hitos, qué mata el reactor,
     de qué está hecha cada defensa) y `tools/deriva-sim/players.mjs` sobre las partidas. Usa eso para decidir qué ajustar.
  1. `node tools/deriva-sim/balance.mjs --players <copia de deriva_saves>` (≈ 5 min): óptimo, escalera, legado, cada pieza (marca
     ROTO si sola rinde ≥ 70 % de la mezcla, INÚTIL si nadie la usa y quitarla no cuesta), estrategias de una sola cosa y jugadores
     reales. Informe en `Escritorio/Claude/Datos/deriva/equilibrio-*.md`. La copia de las partidas:
     `npx wrangler d1 execute cesar-mission-control --remote --json --command "SELECT username, wave, updated_at, state_json FROM deriva_saves" > Datos/deriva/saves-AAAAMMDD.json` (solo lectura).
  2. Si el cambio toca números del combate, recalibra contra el **motor real**: `tools/deriva-sim/engine-bench.js` (en el navegador,
     página `Temporal/deriva-dev/index.html`): con el presupuesto e investigación de un perfil (`snap` del simulador) busca el
     presupuesto mínimo con el que cada defensa aguanta una oleada y compáralo con el margen del simulador en ese mismo presupuesto
     (debe salir ≈ 0,6, el umbral). Los `k`/`vs` de `TURRETS` y `EXPOSURE`/`REPAIR_EFF` salen de ahí.
  2b. **Margen de los jugadores de verdad (obligatorio si tocas la dificultad):** `tools/deriva-sim/field-bench.js` en
     `Temporal/deriva-dev/play.html?save=NOMBRE` juega en el motor su partida **de hoy** (copia recién bajada, reparada y con los robots repuestos) en
     la oleada que pidas, con vida ×K y daño ×D hasta que pierda, y con `spend` gastando lo que guardan. Reproduce la realidad (Peregrino: 21 s en
     el banco, 22 s de verdad). Compáralo con `deriva_waves`: quien lleva muchas oleadas con el reactor al 100 % tiene margen de sobra.
  3. **Partidas en curso:** `tools/deriva-sim/replay.js` en `Temporal/deriva-dev/play.html?save=NOMBRE&base=main|rama` (con un worktree
     de `main` en `Temporal/deriva-main`) juega la siguiente oleada real de cada jugador con la versión publicada y con la nueva.
     César aclaró: los cambios de dificultad pueden entrar de golpe en las partidas en curso; lo que nunca se pierde es el progreso
     (oleada, récord, lo construido y sus niveles, robots, investigación, logros). Comprueba que `normaliseSave` lo conserva todo.
  4. Reajusta la curva (`HP_STEPS`) si hace falta y repasa escalera y legado. Que el óptimo llegue lejísimos es normal.
- **Calibración con el motor (diciembre de 2026):** `CAL` en `evalWave` (≈ 1/3,8 en la 40, ≈ 1/2,2 desde la 80) y los `k`/`vs` de
  `TURRETS` salen de `engine-bench.js` con las integradas ya corregidas. Además: el simulador acierta en las oleadas 40–120 dentro de ×2 por tipo; lanzallamas,
  arco y raíl rendían más de lo que creía, el láser menos contra enjambres, y los robots solos pierden el reactor por los que corren
  hacia él (fuga, `leak`). Hallazgos que se arreglaron en el juego: las **torretas integradas** de módulos y reactor hacían el 99,9 %
  del daño desde la ~100 (ahora medio nivel de pulso por nivel de módulo); los **mecánicos** curaban una cantidad fija enorme
  (ahora un % de la vida, `mechanicRate`, tope `MECH_CAP` 5 %/s por objetivo compartido con las torres de reparación); compuertas
  ×1,6 por nivel; hangar de drones (ve invisibles), singularidad, escudo, torre de reparación, mortero, enjambre y bastión
  retocados porque nadie los usaba.
- **Simulador** `tools/deriva-sim/sim.mjs` (v3): cada oleada (`waveInfo`) trae vida por clase (enjambre, normal, pesada),
  reflectantes (solo caen ante robots y rifle), antirrobot (ante torretas y rifle), invisibles (focos), espejos, rompetorretas,
  apagadores y presión de daño. El jugador tiene todas las torretas, robots con especialidad, apoyo, rifle, misiones,
  investigación y legado. `evalWave`: la oleada dura lo que tardas en matar la clase en la que peor vas (media armónica) y mientras
  dura te rompen cosas. El óptimo rehace la defensa cada oleada (`bestMix`, búsqueda local que mira una oleada adelante para que no
  le aprendan ni se adapten). Un perfil de habilidad s (`profile(s)`) pierde (1 − s) del dinero en pulso y recoge, coloca, ilumina e investiga peor.
  `node tools/deriva-sim/sim.mjs` imprime la escalera (~1 min) y `tools/deriva-sim/base.mjs <oleada> [habilidad]` la base del óptimo (piezas, niveles, dinero y daño). Con el apretón, las irrupciones y los cazamecánicos (diciembre de 2026):
  óptimo sin legado 925; perfiles 0,5 → 143, 0,7 → 185, 0,85 → ~240; con legado el de la 250 hace 250 → 358 → 391. Los hitos son muros.
  El simulador da **segundo intento** en cada oleada (como el juego: rehace la defensa buscando más a fondo) y su desgaste crece con
  el apretón (`SQUEEZE_HITS` 0,6; más alto vuelve caótico al óptimo). Infravalora reparar: mecánicos y torres de reparación se validan
  en el motor (`ENGINE_CHECKED` en `balance.mjs`). `tools/deriva-sim/players.mjs <saves.json>` dice qué perfil tiene cada jugador real.
  (`only` en el perfil): desde la 60 rinden menos de la mitad que la mezcla y desde la 150 menos de un tercio.
- **Sin máximos absolutos**: reactor, módulos, investigación, robots, legado y cargas de fragata no tienen techo; los precios
  exponenciales limitan. El tope de cada investigación depende del laboratorio y de la oleada (`researchCap`). Donde un valor sin
  límite rompería el juego hay rendimientos decrecientes (`playerSpeedK`, `opticsK`, conversiones ×0,8 por nivel).
- **El apretón** (`RAMP`, `ramp(n)`, `RAMP_AFTER`, diciembre de 2026): Sepress llegó a la 262 en una sola partida con una defensa que
  en el motor real aguantaba **40× la vida** de los Vítreos sin perder nada (313 barricadas, compuertas 35, 26 mecánicos: nada se rompía).
  Lo que decide es su **daño** frente a tus reparaciones. Desde la 80, vida y daño suben sobre la curva: ×4/×40 en la 262, ×6/×60 en la
  300, se aplana hasta la 500 y vuelve a subir hacia la 900 (óptimo ≈ 850). Medido con su partida (`Temporal/deriva-dev/runner.js`,
  `go(K, D)` y `step`): en la 262 gana perdiendo 236 piezas y 25 robots; en la 300 (Leviatán) pierde. El reactor solo nota la raíz del
  daño extra (`coreRampK`): se pierde porque se rompe la defensa, no por un bicho que se cuela.
- **Por qué era fácil (12 de diciembre de 2026)**: los dos jugadores de la 283 llevaban 15-25 oleadas con el reactor intacto. (1) Los mecánicos
  curaban una compuerta de nivel 35-42 más rápido de lo que la rompía la oleada entera: los Vítreos se quedaban fuera para siempre. Ahora hay
  **fatiga del metal** (`hatchFatigue`: con el asedio los golpes pesan ×5 a los 30 s, ×17 al minuto). (2) Algún Vítreo acababa en el vacío, fuera del
  suelo, y la oleada no terminaba: `backToFloor`. (3) Guardan sin gastar tanto como vale su defensa o más. El apretón sube ahora a ×7/×70 en la 284 (antes ×5/×50)
  y después +1,2 % por oleada; el Leviatán baja `life` a 3,25 para quedarse igual. En el banco: ganan la 284 y pierden la 290 si no mejoran nada.
- **Hitos cada 50 oleadas** (`SETPIECES`, `setPieceFor`, `control/deriva/setpieces.js`): 20 encuentros del 50 al 1000 (Coloso Rey, Madre
  del Enjambre, Capitán Garra, Tirano, Ojo de la Tormenta, Leviatán, Devorador de Luz, Eclipse, Arquitecta, Guardián del Abismo,
  Colmena Madre, Hidra, Ser Primigenio, Coro, Gran Ariete, Nigromante, Heraldo de las Estrellas, Fauces Estelares, Prisma Roto, Eco);
  después vuelven («Retorno») más fuertes y con un ataque más. Cada uno: aviso, entrada de cine (columna de luz, «HITO · OLEADA N»),
  tres fases por vida con rugido, furia final si tardas (`enrage`), muerte larga y logro `hito_<id>`. Ataques avisados en el suelo
  (círculo o línea roja que se llena, `Hazards`): pisotón, derrumbe, embestida, rayo barredor, meteoritos, huevos que eclosionan,
  pilares que lo hacen invulnerable, pirateo de torretas (núcleo rojo encima), apagón de zona, drenaje del reactor (se rompe haciéndole
  daño), bajo tierra, reflejos (uno es el de verdad), cúpula (solo tu rifle le hace daño completo), llamadas, pozo de gravedad,
  cristales que pudren y tormenta. Ningún golpe quita más de un 8 % del reactor. Vida del jefe = `life` × `SP_K` × la vida de la
  oleada; el simulador lo suma (`waveInfo`). Los jefes normales usan dos ataques según lo que son (`bossKit`, a la mitad).
- **Momentos WOW** (`control/deriva/wow.js`, lo pidió César: «más llamativos y con repercusión, sin errores de guardado ni de
  posición»): un kit compartido: `impact` (dos fotogramas invertidos y quemados; menú de pausa → Destellos Fuertes/Suaves,
  `deriva:flash`; el bucle lo quita con `tickImpact`, nunca un temporizador), `shockwave` (anillo y cúpula que se expanden; a su
  paso inclina lo construido y lo devuelve —registro común `REST`, así dos ondas a la vez no lo dejan torcido— y, si se pide, empuja
  y aturde a los Vítreos: nunca jefes, solo a casillas `walkable`, aturdido con `holdT`), `cracks` (grietas que brillan, solo sobre
  suelo), `sunburst`, `implode`, `crystalRain`, `blackout` (velo `.dv-veil`, no toca luces del juego) y `sky` (onda en el cielo).
  Todo va en `g.hz` (se pausa y se limpia con la oleada; `fail()` también lo limpia) y nada toca el guardado. Dónde: hitos (presagio
  4 s antes donde va a entrar —grietas, chispas que se absorben, apagón—, entrada con impacto, onda que empuja y rayos, cada fase,
  furia con pulsos rojos y muerte en dos tiempos: implosión y supernova con tres ondas que empujan y aturden a todos los Vítreos
  cercanos y lluvia de cristal), jefes normales (entrada y muerte), irrupciones, desacople y los sucesos más duros (meteoro gigante,
  terremoto, láser orbital, apagón general, avalancha, reactor inestable).
- **Irrupciones** (`irruptionFor`, `irrupt`, `irruptEvent` en `setpieces.js`): algo revienta el casco de una zona (nunca la del reactor
  ni la del purificador, nunca una máquina): 5 s de aviso (zona en rojo, temblor, VERA), explosiones en cadena, todo lo construido
  ahí queda destrozado (reparable), los robots muy tocados y un boquete abierto; lo que cubre un escudo queda tocado en vez de roto.
  Entran así ocho hitos (`irrupt`: Coloso Rey, Tirano, Leviatán, Guardián del Abismo, Hidra, Ariete, Fauces, Eco) y, desde la 110,
  cada 20 oleadas entre hitos un bicho grande con escolta (110, 130, 170, 190…). Tienen tarjeta de novedad.
- **Contra los que reparan**: Carroñero (`scavenger`, 120, `mechhunter`: va a por mecánicos y torres de reparación, ×3 contra ellos)
  e Interferidor (`jammer`, 170: ningún mecánico repara a menos de 6 casillas; las torres de reparación están blindadas). Levantar el
  purificador lleva siempre 10 s. El bastión atrae a los cazamecánicos (taunt 5); la torre de reparación (650, energía 1, alcance 5)
  además levanta lo destruido cerca (uno cada 6 s, pagando).
- **Modelos y animaciones**: `beast()` (≈ 40 monstruos) con placas, cabeza y mandíbula, cresta de cristal, patas de dos tramos con
  garras y cola; animación compartida (mandíbula, cabeza, cola). Todos los Vítreos aparecen con un salto, se aplastan al recibir,
  se balancean al andar, se inclinan al atacar y al morir se hinchan, se derrumban y sueltan esquirlas (`dieFx`). Los jefes llevan una
  corona de cristales que orbita (`bossCrown`) y entran con ondas y escombros.
- **El Leviatán** (`leviathan()` y `animateLeviathan` en `models.js`; lo pidió César «mucho más guapo y épico», diciembre de 2026): dragón marino de
  ~21 casillas, cabeza con cuernos, capucha que se abre al atacar, bigotes y garganta encendida, y 19 anillos (`LEV_N`) con placas, cresta y aletas. El cuerpo
  sigue en el mundo el camino exacto de la cabeza (`e.trail`); lo que no ha salido del cráter sigue bajo el suelo. Entrada: sube en columna, ruge y baja
  (`e.intro`); al atacar (`e.castT`) una ola de luz va de la cola a la cabeza; su luz cambia por fase (azul, violeta, rojo); muere anillo a anillo (`wormDeath`).
  `parts.worm` le quita al motor el aplastado, la inclinación, el aro del suelo, la corona y el destello de impacto (con 21 casillas de cola no valen).
  Solo es dibujo: vida, daño y alcance no cambian. Fotos: `Temporal/deriva-dev/model.html` y `levshot.js`.
- **Jefes solo cada 50 oleadas, y que sean muros** (lo pidió César, 14 de diciembre de 2026; manda sobre lo que digan los puntos de abajo): ni jefes normales, ni
  Peregrino, ni Tragamundos en el resto (`bossesFor`, `setPieceFor`, `soloBossFor`; el test «no bosses on…» lo vigila). El Tragamundos es el de la 250
  (`EATER_AT`) y El Peregrino el de la 450 (`SOLO_AT`); la Tormenta y la Arquitecta pasan a la 1050 y la 1100, y todos vuelven cada `MILESTONE_CYCLE` (1100).
  Con el jefe viene un jefe normal de escolta y solo el 40 % de la horda (`MILESTONE_HORDE`; el botín que falta lo suelta él). **Carrera**: mientras vive, el
  reactor no se repara y cada `HEART_EVERY` s carga contra él (`strikeHeart`, `HEART_CORE`, cada golpe más fuerte, ~100 s de margen); quitarle un 3 % de vida
  (`HEART_CUT`) mientras carga corta el golpe. Nadie lo mata en menos de `GREAT_SECS`. Su vida es justo `life` × `SP_K` × 0,7/0,4 × la de su oleada (ya no hay
  suelo). Torretas, rifle y robots lo priorizan (`bossIn`; si llega al reactor acuden todos). Los **saltos de amenaza** van en la oleada siguiente (51, 76, 101… 301).
- **Que cada oleada haya que currársela** (lo pidió César, 14 de diciembre de 2026): en el 90 % de las oleadas sin god mode el reactor ni se tocaba. `RAMP` sube desde la
  20 (×1,15 en la 80, ×1,35 sobre lo anterior desde la 262) y la **veteranía se gasta** al pasar tu récord, media por oleada nueva (`veteranFull`, `veteranWaves`, `VET_FADE`):
  con récord 299 la 303 se jugaba como la 254 y una base la aguantaba con todo ×16. Medido con el jugador quieto: Sepress 292 con el reactor al 93 % y 192 piezas
  rotas, 297 al 43 %; CesarVapor 322 perdiendo 233 piezas y 332 perdiéndolas todas; Hijo del Verso gana la 50 y pierde la 72 si no juega.
- **Los grandes jefes** (`control/deriva/bosses.js` cuerpos, `control/deriva/grand.js` lo que hacen; los pidió César: «cada uno debe ser un buen muro
  y hacer cosas muy guapas»). `parts.grand` le quita al motor el aplastado, la inclinación, la corona, el aro y el destello; brillan con luz propia
  (`selfLit`, porque se pelea a oscuras) y cada uno muere a su manera (`e.deadT`). Comunes (`M.GREAT`): nadie los mata en menos de `GREAT_SECS`
  (60 s: quien vuelve de un renacer fundía al Tragamundos en 8 s, antes del primer mordisco), mientras viven el reactor no se repara (`atCore`) y
  le quitan un trozo cada vez mayor (`hurtHeart`: `BITE_CORE`, `FEAST_CORE`, `TOTAL_CORE`), así que son una carrera.
  · **El Tragamundos** (`worldeater`, `EaterRun`; oleada 250, `isEaterWave`, entra por `setPieceFor` con `eater: true`): no entra,
    se agarra por fuera al lado norte de una zona (`eaterSide`: fija por oleada y anunciada en la tarjeta; siempre el norte porque la cámara mira hacia
    allí y se le ve la cara) y la arranca a mordiscos con lo construido encima. Hay que llevar allí las mejores torretas: las que lo alcancen (y los robots de esa zona) le disparan
    a él primero (`bossIn`), y los robots se apartan del mordisco (`danger`). Ataques: mordisco, latigazo, escupitajo y tirón.
  · **Suelo devorado** (`eatTiles`, `applyEaten`, `mendFloor`, `save.eaten` = claves `tileKey`, que son **números**): la losa, los muros y lo de encima
    desaparecen y se ven las vigas. Ni tú, ni robots, ni marines pasáis (`walkable`) ni se construye (`canPlace`); los Vítreos trepan. Nunca junto a una
    máquina ni a una compuerta (`eatable`). Se queda así, también al recargar, hasta pagar `floorRepairCost` (va el primero en «Reparar todo»);
    entonces vuelve casilla a casilla y los restos de encima se pueden reparar.
  · **El Devorador de Luz** (350, `nightmaw`): `feast` (se bebe los focos 5 s; quitarle un 4,5 % de vida lo atraganta y lo aturde, si no, explota) y
    `shadows` (manos que agarran torretas). **El Eclipse** (400, `blacksun`): `moons`, `corona` y `totality` (arde lo que no tenga un foco a
    menos de `SAFE` 3,5 casillas). Los focos por fin importan.
  · Su vida es justo `life` × `SP_K` × la de la oleada; los demás hitos tienen un suelo (4 × la de la criatura) que casi siempre manda más que su `life`.
  · Medirlos: `field-bench.js` con `foe: 'tragamundos'` (o el id de cualquier hito) lo pone en la oleada que toque a ese jugador, y `boss: k` cambia
    solo su vida. Fotos: `Temporal/deriva-dev/bosshot.js` (en el juego) y `boss.html?t=<tipo>` (solo el modelo).
- **`adjustHit` no se llamaba** (arreglado el 14 de diciembre de 2026): desde que existen los hitos, pilares, cúpula, aturdido y «rompe el lazo» del drenaje no
  hacían nada. Los pilares caen solos a los 45 s para que ningún jefe quede imposible. Las medidas anteriores de hitos con esos ataques valen poco.
- **Reparar tiene tope** (`REPAIR_CAP`, `repairCap`; César: «a veces cuesta una millonada y a veces es tan barato»): costaba el 40 % de lo invertido y cada nivel
  vale ×1,7, así que un lanzacohetes de nivel 45 pedía 14 billones (600 oleadas de ingresos tras renacer) y una barricada 6. Ahora una pieza o compuerta nunca
  pasa del 4 % de lo que da una oleada, y el botón y el modo Reparar dicen en qué se va el dinero (`repairNote`).
- **La 300 es el gran muro** (Leviatán, `life` 0,13 desde el 14 de diciembre de 2026, pensado para vencerlo con cinco trofeos; antes 0,22: se planta en el reactor, donde recibe unas 5 veces menos que los demás): en el simulador, el óptimo la pasa justo, un Sepress que juegue perfecto también y uno
  bueno pero no perfecto o tal como juega hoy, no. El test «wave 300…» lo vigila. (Las medidas de motor de antes del 8 de diciembre de
  2026 valen poco para los hitos: la invulnerabilidad de entrada de sus jefes no se gastaba nunca, ver «Jefe solitario».)
- **No infravalores a los jugadores** (lo pidió César): el dinero solo dice poco; quien ha llegado a la N sin perder y sin legado juega
  al menos como `skillFor(N)`. `players.mjs` y `balance.mjs` dan las dos cosas y se quedan con la mayor. Sepress (261 sin perder) es
  habilidad ≈ 0,93, no el 0,6-0,7 que decía su dinero; CesarVapor ≈ 0,69, SuperSanti86 ≈ 0,42.
- **Curva exponencial sin mesetas** (`RAMP` acaba en la 300 y luego `RAMP_AFTER` +0,8 % de vida y daño por oleada, ×2,2 cada 100):
  hasta diciembre de 2026 la curva se aplanaba entre la 300 y la 600 y quien pasaba al Leviatán volaba hasta la ~750. Ahora un
  jugador como Sepress se para hacia la 300 sin legado y renaciendo avanza ≈ 50 por partida (255 → 338 → 414 → 449…); el óptimo
  sin legado se queda hacia la 350 (`balance.mjs` avisa fuera de 300-500).
- **Jefe solitario: El Peregrino** (`pilgrim`, `SOLO`, `soloBossFor`, `SoloRun` en `setpieces.js`; lo pidió César): en la 280 y cada
  100 (380, 480…, nunca en un hito) viene él solo: ni sucesos, ni variantes, ni meteoritos, ni nidos, ni fragatas, ni abordajes
  (`waveSchedule` vacío; `noSolo` da la oleada que sustituye). Entrada larga: «UNA SOLA FIRMA», latidos que hacen temblar la estación,
  la compuerta por la que entra se pone al rojo y revienta, columna de luz y su nombre. Va recto al reactor atravesando lo construido
  (`def.solo`), cada 1,5 s suelta una onda (`shock`) que aparta, aturde (`r.stunT`) y daña robots, marines y a ti, y revienta
  barricadas y daña torretas a su alrededor; ataques: Paso del Peregrino (`stride`), derrumbe y meteoritos. Solo el frío lo frena:
  cada golpe que ralentiza le suma frío (`chill`, crio, balas con Escarcha de los enjambres, barricadas eléctricas) y su velocidad es
  `soloSpeedK(chill)` (la barra del jefe la enseña). En el reactor le pega un ~5 % cada 1,6 s y mientras lo toca no se puede reparar.
  Habla (subtítulos dorados `PEREGRINO:`). Al morir, su corazón sube como una luz y revienta; deja el botín de la oleada
  (`soloLoot`); logros `hito_peregrino` y `peregrino_lejos` (sin tocar el reactor). Vida = `SOLO.life` (0,34) × la oleada que
  sustituye (`soloLife`). Hasta el 12 de diciembre de 2026 era 0,046, medido con la partida de Sepress en la 261 y sin reparar: a los dos que llegaron
  les duró 22 y 26 s sin tocar el reactor (César: «demasiado fácil»). Ahora, medido con sus partidas de ese día y el jugador quieto: pelea de
  70-120 s y reactor en las últimas. Un solo objetivo no recibe nada del daño en área: el simulador lo cuenta con `SOLO_FOCUS` y el frío con `SOLO_REF`. Arreglado de paso: la invulnerabilidad de entrada
  y de fase de los jefes de hito no se gastaba nunca (solo lo hacía `bossEvo`), así que eran intocables.
- **Multitudes** (`MAX_ALIVE` 520, antes 320): lo que queda fuera de cámara ni se anima ni se recalcula (`offscreen`,
  `matrixWorldAutoUpdate`); con más de 220 vivos, como mucho `DETAIL_MAX` (140) se dibujan enteros y el resto son cristales de su
  color en un único `InstancedMesh` (`impostors`), y en multitud los Vítreos normales no hacen sombra. Rejilla de vecinos
  (`buildGrid`, `near`) para empujarse y para los impactos de bala; los robots eligen objetivo cada 0,2-0,3 s. Medido: 478 Vítreos
  amontonados en pantalla, de 42 a 28 ms por fotograma; 300 repartidos, ~7 ms.
- **IA sin atascos**: quien persigue algo concreto va recto si la línea está libre y, si no, por los pasillos (`clearLine`,
  `chaseStep`: mapa de distancias desde el objetivo, compartido 1,5 s); 4 s sin avanzar y suelta el objetivo (`noChase`). Medido con
  `watchStuck` (`Temporal/deriva-dev/runner.js`): de 19 bichos atascados por oleada a 0 en tres partidas reales.
- **El simulador especializa los robots** contra cada oleada (`bestSpec`: daño × cadencia, área y perforación contra enjambres,
  vida y provocación para los tanques).
- **Efectos**: estela en los disparos, chispas al impactar, fogonazo y retroceso en las torretas, cristales en el lomo de los
  modelos antiguos (`crystalize`), contador de rachas (`streakAdd`: RACHA, CARNICERÍA, MASACRE, EXTERMINIO, APOCALIPSIS) y destello
  del reactor al superar una oleada.
- **Algo nuevo todo el rato** (el test «something new…» exige que entre la 200 y la 1000 nunca pasen 20 oleadas sin novedad; hoy el
  hueco más largo es de 15). Además de hitos, irrupciones y desacoples (ahora anunciados como novedad en la 215):
  · **Sucesos** (`STATION_EVENTS`, `stationEventsFor`, `EVENT_RUN` en `setpieces.js`), 24 de la 205 a la 775, cada uno con su
    animación: lluvia de cristal, fallo de gravedad (`gravK`), fuga de plasma, nube negra, sobrecarga, grietas, marea ácida, tormenta
    solar (`solarOff`), reactor inestable, ecos (`echoes`), lluvia de chatarra, apagón general, campo magnético (`magnet`), meteoro
    gigante, hambre del cristal, interferencia total (`jamAll`), eclipse rojo, cielo abierto, pozos del vacío, sed de sangre (`bloodK`),
    suelo corrupto (`corrupt`), terremoto, láser orbital y avalancha. Debutan en su oleada y luego vuelven tres de cada cinco; nunca en un
    hito; después de la 1000, dos a la vez. El simulador los cuenta (`sim`: presión, fuego perdido, pérdidas).
    Un golpe de suceso quita como mucho `EVENT_HIT_CAP` (22 %) de la vida de lo que toca: hasta diciembre de 2026 se le aplicaba `breakK`
    (×12 en la 244) y cada cristal de la Lluvia de cristal mataba una torreta de un golpe (a CesarVapor le arrasaba las del reactor).
    `Temporal/deriva-dev/whohits.js` dice quién rompe las torretas cercanas al reactor en una oleada.
  · **Monstruos nuevos de la 210 a la 980** con modelo propio (`beast` con alas): Kamikaze de cristal, Tortuga de cuarzo, Mimético,
    Escindido (`splits`: se parte al morir), Arponero, Escudero (`shieldaura`: mitad de daño a su alrededor), Saltavacío, Ala gélida,
    Titán de cristal, Sirena negra, Gusano de casco, Hidra menor, Espectro de plasma, Coloso del vacío, Ángel de cristal,
    Llamaestrellas, Fauces nulas y Anomalía (`anomaly`: tres habilidades al azar de otros).
  · **Variantes** (`variantFor`, desde `VARIANT_FROM` 310, cada 10 oleadas fuera de los hitos, para siempre): un monstruo que ya existe
    con nombre, color y tres habilidades prestadas, igual para todos (semilla de la oleada). Con tarjeta de novedad.
- **Registro de oleadas** (`deriva_waves`, `POST /control/api/deriva/log`, `normaliseWaveLog`): al acabar cada oleada (ganada o
  perdida) la página manda una fila: resultado, duración, reactor, pérdidas, intento, hito o irrupción, reparto del daño, qué mató el
  reactor, la defensa (torretas por tipo, nivel medio, robots, barricadas, compuertas, reactor) y los ahorros. Además, unidad a unidad
  (`units`, `normaliseUnits`): cada torreta [tipo, x, z, nivel, daño, bajas, viva, zona], cada barricada, cada robot [tipo, nivel,
  especialidad, zona, daño, bajas, reparado], caídos, compuertas, máquinas, marines aliados y el jugador; más investigación y módulos.
  Los contadores por oleada (`wdmg`, `wkills`, `wrep`) se ponen a cero al empezar cada una. Solo números de juego; una fila por oleada
  cada 20 s como mucho (hasta 128 KB). `tools/deriva-sim/telemetry.mjs` lo resume en `Datos/deriva/jugado-AAAA-MM-DD.md`.
- **Música** (`control/deriva/music.js`; la pidió César «con más tipos y más frenética», diciembre de 2026). 21 canciones como datos (`SONGS`:
  tono, modo, acordes, tempo en calma/combate, ritmos de `D`, bajo, riff, arpegio y dos melodías de 32 pasos) que toca una sola banda
  (`Music`): batería con su compresor, bajo distorsionado, guitarras, línea ácida, supersierras, «growl», coro; todo respira con el
  bombo (`duck`). 17 de oleada (135–186 ppm, techno, drum & bass, metal, hardstyle, psytrance…) y 4 de jefe (`coloso`, `juicio`,
  `depredador` y `peregrino`). Cada era tiene su lista (`ERA_LISTS`) y **cada oleada cambia de canción** (`trackFor`); pausa → Canción salta a
  otra. El combate es una canción de 32 compases (base → melodía → corte con redoble → golpe fuerte), no un bucle, y entra en el
  tiempo con un platillo. `setTension` sube con los Vítreos vivos, el jefe y el reactor en peligro (bloque `spaceMood`). `setBoss(on, {wave, solo})`
  pone el tema de jefe hasta el final de la oleada. `audio.js` guarda los efectos y los mandos. No se puede oír desde aquí: se mide
  con `Temporal/deriva-dev/render-music.html` (OfflineAudioContext: volumen, picos, golpes/s) y `render-extra.js` (cada instrumento solo, y la
  música vieja para comparar: sonaba 10 dB más floja y sin agudos).
  **No se raya ni se satura** (César lo notó): las notas se escriben por delante (`ahead`, 0,35 s y hasta 1,6 s si el juego se atasca, como a x5) y
  las que ya llegan tarde se saltan (`skip`), porque antes salían todas de golpe; test «the music never plays late notes…». Las distorsiones
  aguantan entradas de ±4 sin recortar. Nada de 16 bombos por compás a más de 150 ppm: suena a disco rayado. Los efectos tienen su propio
  compresor (las bajas aplastaban la música) y un mínimo de tiempo entre iguales (`every`). `Temporal/deriva-dev/saturation.js` lo mide por canción.
- **Bienvenida** (`showWelcome`): al abrir el juego, «Bienvenido de nuevo a la estación»: cifras, la última oleada, bromas según cómo
  vas (`welcomeLines`), el próximo hito con el nombre oculto hasta vencerlo, jefes por descubrir, el pique del ranking y lo que ha cambiado.
- **Curva** (`HP_STEPS`, tramos de 50 oleadas ajustados con el simulador sobre la media de cinco perfiles): el margen de todos baja
  igual (×0,82 cada 100 oleadas) y desde la 2100 la cola infinita sigue bajando parecido. Jefes: daño con `bossK` (1 + n/500) y vida
  con `bossHpK` (los gigantes, comprimidos con exponente 0,85 hacia `BOSS_REF`), para que una oleada de jefes sea un muro parecido
  sea cual sea el jefe. Investigaciones tardías: su tope cuenta desde la oleada en que se abren (`researchCap`).
- **Desgaste** (`breakK`, `BREAK_STEPS`): multiplica el daño de los Vítreos contra torretas y robots (no contra ti, el reactor ni las
  compuertas). Sin él, desde la ~300 las torretas de un buen jugador eran indestructibles. Ajustado para que el ritmo de destrozos
  de un jugador top sea constante. Los espejos devuelven la mitad de cada impacto, pero como mucho `MIRROR_BACK` (2 %) de la vida de
  quien dispara (antes borraban cualquier defensa en segundos). Explosivos (+10 %) sustituye a Balística en morteros, minas y cohetes
  (antes se sumaban y los morteros lo dominaban todo).
- **El guardado no tira nada** (`SAVE_CAPS`: 5000 construcciones, 2000 focos y 2000 minas; niveles sin techo práctico): hasta diciembre de
  2026 `normaliseSave` se quedaba con las 400 primeras construcciones, focos y minas a 200 y torretas a nivel 500, y el servidor cortaba
  a 64 KB; Sepress, con 400, perdía al recargar todo lo que colocaba. Ahora lo que pase de los topes se devuelve en chatarra (solo lo
  válido, nunca lo falsificado), los niveles de robot por encima del taller también, `POST /save` acepta 900 KB y responde `kept`
  (cuántas construcciones guardó de las enviadas): si guarda menos, la página avisa. Test «saving never drops what you built».
- **El avance de los jugadores nunca se borra.** Si cambias el formato del guardado, sube `SAVE_VERSION` y añade el paso en
  `migrate()` de `control/deriva-model.js` (lo que ya no encaje se devuelve como chatarra, como al pasar de v2 a v3). Los logros
  conservan su `id`: no renombres ni quites ids de `ACHIEVEMENTS`. El test «old saves are migrated, never wiped» lo vigila.
- `control/deriva-model.js`: todo lo compartido (mapa, `DECOR`, compuertas, enemigos, torretas con energía, robots, habilidades,
  investigación, legado, oleadas, logros, `normaliseSave`/`migrate`). Los cambios de contenido o equilibrio van aquí.
- `control/deriva/engine.js` (motor, HUD, controles de teclado y táctiles), `models.js` (vóxeles, `bake()` funde las piezas para que
  quepan cientos de monstruos, decorado, texturas) y `audio.js` (música y efectos con Web Audio). `control/deriva.js` lo carga al abrir
  la sección. Si cambias el juego, sube `VERSION` en `deriva.js` y los `?v=` de `deriva.css`/`deriva.js` en `control/index.html`.
- **Fragata en la base rival** (`frigateArrive`, `updateFrigates`, `frigateBoard`, modelo `V.frigateShip(cargo)` con la carga a la
  vista): diana roja donde se acoplará, llega del espacio (3 s), se acopla con las garras y cuenta 8 s con la bodega abriéndose;
  si aguanta baja y aborda (bombas que vuelan a las torretas, piratas por la rampa, cápsulas de torreta, esferas de EMP y furia) y
  se va; derribada, se estrella. Al mandarla, el hangar enseña la nave en 3D con esa carga y qué hará (`frigatePreviewHtml`,
  `Portrait`), y al lanzarla sale volando.
- **Novedades** (`newsFor`, `enemyTraits`, `seedKnown`, `save.known`): en preparación, una tarjeta por cada cosa nueva (enemigo con
  su modelo 3D, rasgos y cómo pararlo; investigaciones que ya se pueden hacer; mutaciones, brechas, eventos, radio, misiones,
  módulos, temas, eras, reliquias) que se queda hasta pulsar «Entendido». Lo que aparece a mitad de oleada sin aviso (abordajes,
  carga de fragatas, invocaciones) sale en una tarjeta pequeña 16 s. En partidas viejas lo ya disponible no se anuncia.
- **Demoler y reparar en masa** (los dos primeros botones de la barra, rojo y verde, «Mantén y arrastra»): **Demoler** (Supr/Retroceso)
  quita lo que pisas al arrastrar y devuelve lo que daría venderlo (`setDozer`, `dozeTo`, `sellThing`); filtro: solo barricadas, también
  focos y minas, o todo; nunca módulos, máquinas ni la guarnición de las misiones. **Reparar** (B, modos `fix-*`, `isFix`) repara lo
  dañado o destruido que pisas pagando `repairCostOf` (todo con compuertas, solo torretas o solo barricadas); su panel dice cuánto hay
  y cuánto cuesta cada grupo y trae «Reparar todo de una vez» (`repairAll`). El botón de la barra cuenta las piezas dañadas.
- **Construir arrastrando y duplicar** (lo pidió César): con cualquier herramienta, mantener y arrastrar pone una en cada casilla libre
  (`dragBuild`, `dragTo`, `endDrag`; ratón y táctil) hasta quedarse sin chatarra o energía, y al soltar dice cuántas y cuánto. **Duplicar** en el
  panel de cada torreta, barricada, foco, mina o robot (`duplicate`): mismo tipo y nivel (los robots, también especialidad y órdenes),
  con el precio total en el botón.
- **Favor** (arriba, junto a esquirlas, desde la oleada 20; al pulsarlo abre la radio): los jugadores acumulan miles, así que la radio tiene
  límites por oleada (`save.calls`, `callsUsed`, `callSpent`, `callCost`): una cápsula de suministros por oleada y cada bombardeo cuesta el doble que el
  anterior. Sin ellos, 6000 favores compraban la chatarra de miles de oleadas.
- **Bestiario** (panel propio, tecla I, botón ☠ de la columna): el Vítreo elegido en grande y girando en 3D (retrato `panel` con
  `enemy:<tipo>:spin`), su tipo, desde qué oleada, qué hace y sus rasgos con cómo pararlo (`enemyTraits`), y debajo la cuadrícula de
  todos los vistos (`save.seen`) para elegir (`bpick`). Antes era una lista de texto al final de Hitos y nadie lo encontraba.
  Entradas visibles: botón «☠ Bestiario» en la bienvenida (`wbest`) y «Verlo en el bestiario» en la tarjeta de enemigo nuevo; la columna
  de paneles enseña siempre el icono de cada panel y, en ventanas de hasta 1100 px (donde se esconden los nombres), el nombre al pasar el ratón.
- **El cielo** (`control/deriva/space.js`, `SpaceFx`; lo pidió César: «más bonito, interactivo y en sitios distintos según avanzas»):
  la Lázaro deriva por sectores según la oleada (`SECTORS`, `sectorFor` en el modelo; 14 hasta la 1000 y luego uno desconocido cada
  100 con sus colores): Órbita de Tántalo, Cinturón Roto (25), Nebulosa Carmesí (60), El Anillo (100), Ruinas de Kepler (150), Nebulosa
  de Escarcha (200), Mar de Tormentas (250), Cementerio de Naves (300), Sol Negro (400), Abismo (500), Jardín de Cristal (600), Catedral
  del Coro (700), Lluvia de Estrellas (850) y Más allá (1000). Cada uno se anuncia (tarjeta «RUMBO NUEVO» y Bitácora) y se llega con un
  salto (las estrellas se estiran, `warp`). El cielo es un shader a pantalla completa pegado a la cámara: nebulosas a un tercio de
  resolución en una textura (`nebRT`, `NEB_FS`) y encima, a resolución completa, tres capas de estrellas que titilan y lo grande de
  cada sector (enana roja, eclipse con corona, agujero negro que dobla la luz, galaxia, auroras, tormenta de iones). Se pinta el último
  con prueba de profundidad: donde está la estación no cuesta nada (medido: 0 ms en la estación, ~1,7 ms con todo cielo a 1020×764).
  Debajo de la estación, objetos 3D que se colocan con `at(x, y, zs)` (la cámara mira a 47°: lo hondo se desplaza hacia atrás):
  planetas con bandas, atmósfera, anillos y lunas, asteroides, satélites, flota y piratas, cascos muertos, la estación Kepler rota,
  cristales, agujas, galaxias, restos de supernova, esporas, cometas, estrellas fugaces, batallas lejanas y un leviatán que pasa.
  Hay más cuanto más avanzas (`richness`). Reacciona: con un jefe o el reactor bajo se tiñe de rojo, la tormenta y las batallas se
  encienden en oleada, al ganar cae una lluvia de estrellas (`celebrate`). Clic en el vacío (fuera del suelo): onda y estrellas
  fugaces; en un asteroide lo revienta; en una nave acelera; en un planeta, luna, satélite o casco, VERA dice qué es. El ratón mueve el
  cielo un poco (paralaje). Sonidos en `Sound.space`.
- **Glosario de la Bitácora** (`control/deriva/glossary.js`, vista por defecto del panel ✎, lo pidió César): qué es cada cosa, qué hace y **qué hacer**,
  por temas (cristales, sucesos, oleadas especiales, amenazas, alterados, ataques de jefe, estación), con buscador y, arriba del todo, lo
  que trae la próxima oleada (`inWave`). Solo sale lo que ya ha aparecido. Sucesos, temas y mutaciones entran solos desde las listas del modelo,
  pero cada uno necesita su consejo en `TIPS` (el test «the glossary…» lo exige). Los avisos de la tarjeta de la próxima oleada (ⓘ) abren su
  entrada (`gloss`), y ahora incluyen los sucesos. La vista «Novedades por oleada» es la Bitácora de antes.
- **Bitácora** (panel propio, botón ✎ de la columna, sin tecla porque no quedan letras libres; también desde la bienvenida): todo lo
  que el juego ha anunciado y todo lo que ha llegado hasta tu oleada, para releerlo, por oleada (lo más reciente arriba) y con filtros
  (Nuevo, Mecánicas, Sucesos, Enemigos, Hitos, Investigación, Radio y misiones, Estación y reliquias). Sale de `logbook(save)` en el
  modelo, que rehace las tarjetas de `newsFor` desde las listas (mutaciones, `EVENTS`, `STATION_EVENTS`, hitos, variantes, módulos…),
  así que nunca hay que guardarlas. Las mecánicas que no tenían tarjeta (`MECHANICS`: robots solo con mecánicos, adaptación, fragatas,
  saltos de amenaza, aprendizaje, hordas, jefes que evolucionan y cada nivel de la Escarcha) ahora la tienen. Leído o no se guarda entrada a entrada (`save.logSeen`, ids de `logbook`) y en el bestiario
  criatura a criatura (`save.bread`, `unreadBeasts`): todo empieza sin leer (también en partidas viejas, lo pidió César), el botón de
  cada panel lleva un contador rojo y cada entrada o Vítreo tiene «Marcar como leído/no leído», más «Marcar todo como leído» y «como
  no leído». En el bestiario, lo sin leer sale arriba con un punto amarillo y elegir un Vítreo lo marca como leído. Algo nuevo que se anuncie
  debe salir también en `logbook` (el test «the logbook…» lo vigila).
- **Bienvenida**: se cierra siempre: la tarjeta se desplaza si no cabe (antes `overflow:hidden` dejaba el botón fuera en ventanas bajas
  y solo se podía cerrar en pantalla completa), X fija arriba, Esc y clic fuera (`overlayBackdrop`).
- Reglas que pidió César: el marine dispara solo; las torretas no bloquean al jugador; nada se repara solo; vender devuelve todo lo
  invertido salvo lo roto; mover cuesta poco (`moveCost`, 8 %); se puede comprar una torreta ya a un nivel (`buyCost`); focos y minas no ocupan casilla; Esc cierra menús antes que la pantalla completa; jugable en móvil.
- **Información progresiva**: la barra solo enseña lo que ya puedes usar o investigar y lo siguiente que llega; hitos, radio,
  robots e investigaciones lejanas se ocultan hasta `horizon(n)` (en la 25 se ve hasta la 100). Los módulos se anuncian desde
  `unlock / 4` (`moduleVisible`). Cada línea de investigación pide un nivel de laboratorio (`lab`, `researchLab`, `labUnlocks`).
- **Robots**: niveles (`robotUpgradeCost`, tope `robotMaxLevel` según el taller), dos especialidades por tipo desde el nivel 5
  (`ROBOT_SPECS`) y patrulla por zonas (modo `patrol` con `zone` = id de `AREAS`). Los mecánicos reparan lo más cercano a ti y
  desde el nivel 3 levantan lo destruido pagando la reparación.
- **Mando** (`/control/#deriva`, tecla U, desde la oleada `MANDO_WAVE`): daño y bajas de cada torreta y robot (`dmg`, `kills`,
  `wdmg` de la última oleada, guardados en la partida), quién rinde más y menos y mejoras en masa (`massUpgrade`). Los robots se
  pueden renombrar (`cleanName`) y cambian de aspecto con nivel y especialidad (`robotLook`).
- **Puestos**: un robot mandado a una zona (`patrol`) se queda en su punto (`post`) y elige por niveles (`zoneTier`): su zona (o
  a 4 casillas del puesto), las zonas vecinas (`zoneNbrs`), a menos de 18 casillas y solo si todo eso está tranquilo, cualquier
  sitio. Los mecánicos igual con las reparaciones (salvo el purificador, urgente a 30 casillas) y dejan un trabajo lejano si en casa hay algo. Los módulos (desde nivel 2) y el reactor (desde 3) llevan torreta integrada (`moduleGun`). Las balas
  propias pasan un poco el casco para alcanzar a quien rompe compuertas o perfora. El mando también es la consola (-4, -4) del reactor.
- **Intentos**: cada oleada se juega como mucho dos veces (`MAX_TRIES`, `save.tries` cuenta al empezar, así recargar no da
  intentos gratis). Perderla la segunda vez marca `save.lost` y solo queda empezar de nuevo (con el ímpetu del récord).
  Esc solo cierra menús, todos a la vez; nunca sale de pantalla completa (bloqueo de teclado en Chrome/Edge).
- **Láser cazatanques** (lo pidió César: «muy potente contra los súper tanques»): apunta primero a los tanques a tiro (`isTank`:
  jefes, blindados ≥ 0,3 y los de 800+ de vida; la misma clase «pesada» del simulador) y les hace `LASER_TANK_K` (×3). En el
  simulador `vs` pesados 3,5 → 10,5. **Los jefes de hito y El Peregrino no** (`spBoss`; en el simulador `spHeavy`, su parte de la vida
  pesada, sigue a 3,5): con el bonus contra ellos un jugador como Sepress pasaba el Leviatán y la 300 dejaba de ser el muro.
  Equilibrio: el óptimo le dedica un 9-17 % y solo rinde un 48 % de la mezcla (bien).
- **Ranking**: «torretas» ya no cuenta barricadas ni portales (Sepress salía con 473, eran 111 torretas y 362 barricadas); ahora
  enseña torretas y barricadas por separado.
- **Contraataques**: Cazarrobots (`robothunter`, triple daño a robots y marines), Zapador (`sapper`, revienta torretas) y Lancero
  (`lancer`, dispara más lejos que una torreta básica). Desde la 35/45 parte de cada oleada es `turretproof`/`botproof` (20 % del
  daño de torretas/robots): no se gana con una sola cosa. Vida ×2 desde la 30 (`hpScale`), más daño y +25 % de enemigos.
- **Saltos de amenaza**: cada 25 oleadas desde la 50 (`THREAT_STEP`, `isThreatJump`) la vida enemiga sube de golpe (antes de la
  100 ×1,3 sobre una base ×1,1; después ×1,35 sobre ×1,25) y el daño ×1,5 sobre ×1,15; entre saltos la curva es más plana.

- **Legado automático** (lo pidió César, nada que comprar): todo sale del récord de partidas anteriores (`save.legacy`, se fija al
  empezar de nuevo): `legacyPerks(récord)` → veteranía (récord/6 niveles: 21 oleadas con récord 100, 54 con 1500), casco y
  chatarrero (récord/20), herencia y archivista (récord/10), contactos, escolta (20) y arsenal (30). Lo comprado antes con recuerdos se
  conserva (`mergePerks`, gana lo mayor). Al volver a empezar, el ímpetu del récord y empezar más adelante te suben rápido.
- **Fragatas:** el precio va por la economía de la oleada del rival (`cargoCost(id, lvl, oleadaDelRival)`), así que quien va más
  adelante manda cosas mucho más tochas; efectos ×1,45/×1,3/×1,35 por nivel. Una por oleada (`RAID_PER_WAVE`) y solo en el primer
  intento (`frigateArrives`). Si el rival pierde: 1,5× y le roba hasta el 20 % de su chatarra (máx. 3× el precio) y el 15 % de sus
  esquirlas (`raidLoot`, también de la copia para repetir). Si la derriba, se queda con lo que costó.
- **Hordas hasta la 350, y después pocos y duros** (`horde(n)`, `HORDE_FROM` 60, `HORDE_EXP` 1,43): desde la 60 cada criatura de la lista se convierte en `horde(n)` copias más débiles (`hk` = 1/horde de
  vida, daño y botín; los jefes vienen enteros): ≈ 1100 en la 120, 4000 en la 300. Desde `HORDE_PEAK` (350; lo pidió César el 14 de diciembre de 2026: «menos vítreos pero más difíciles, que se vea lo que hace cada uno») bajan en
  quince oleadas a 1,6 copias: de unos 5000 a 600, con la vida y el daño de todos los que faltan, un 22 % más grandes. La oleada pesa lo mismo. Medido en el motor con la partida de César (`field-bench.js`, opción `up`: niveles de
  más): con las mismas defensas se gana y se pierde en los mismos sitios que antes, con 125-220 vivos a la vez en vez de 524. `shout()` pone sobre cada uno lo que está haciendo (cabecillas siempre; todos desde la 351).
  Los poderes que cuentan bajas usan `killWeight`. Vivos a la vez, como mucho `MAX_ALIVE`. `waveSchedule` se cachea (devuelve copias) y `waveLife` cuenta `hk`.
- **Móvil**: la tarjeta de la próxima oleada sale plegada, los paneles llevan símbolos (`RAIL_GLYPH`) en vez de letras del
  teclado y la cabecera es compacta (CSS bajo `.dv-stage.is-touch`, `max-width:760px`). Los paneles grandes (mando, investigación, taller…) ocupan
  toda la pantalla bajo la cabecera y esconden joystick y barras; los de construir, desmontar y seleccionar son una hoja baja
  (`.has-sheet`) que deja ver el mapa. La X es de 44 px y la cabecera del panel se queda fija al hacer scroll (`data-name` del panel).
- **Instalaciones** (`FACILITIES`, `facilityOn`): en la zona amplia de cada módulo. **Purificador de oxígeno** desde que acoplas
  el laboratorio: si lo rompen, el aire dura `OXYGEN_SECS` (75 s); sin aire (`noAir`) no puedes disparar ni usar habilidades, los
  robots se apagan (menos los mecánicos) y los marines aliados pierden `SUFFOCATE` (1,5 %/s); tú no mueres. Se repara siempre (×1,5),
  cualquier mecánico a menos de 30 casillas acude antes que a nada (`urgent` en `repairTargets`) y el aire se rellena cada oleada.
  Con `hidroponia` (110) su jardín da esquirlas (`gardenShards`). Muelle (`mineria`, 130): `miningScrap`. Desguace (`prensa`, 150):
  `salvageK`. Las máquinas ocupan 3×3 (`machineFootprint`); lo de debajo se aparta (`freeTileNear`). Al pulsarlas, panel con cifras.
- **Aguante del marine**: su vida crece con el daño de los Vítreos (`playerHpK` incluye `dmgScale/2`), Coraza de cristal (30,
  hasta −60 % de daño, `marineArmor`) y Sifón vital (60, se cura al matar con el rifle, `marineLeech`).
- **Barricadas**: tope propio (`wallMaxLevel`, Muralla +4 niveles por nivel, máx. 5) y habilidades (`wallPerks`, todas con techo):
  Púas de cristal (40), Barricada electrificada (80, descarga en área que frena) y Barricada trampa (150, explota al caer).
- **Desacoples** (`detachFor`, desde `DETACH_WAVE` 200, oleadas 215, 235…): a mitad de oleada un módulo acoplado se suelta; su
  pasillo es vacío (`detachKeys`: ni tú ni los robots pasáis, salvo con portales). Los Vítreos de dentro atacan lo que haya allí;
  si no queda nada, flotan por el espacio hacia el reactor (`e.float`). Se vuelve a acoplar al acabar la oleada.
  **De cine** (lo pidió César, sin bugs ni colisiones): `DETACH_FALL` (2,6 s) antes cae un meteorito sobre el pasillo (círculo rojo que
  se llena, VERA avisa; su caída va con el reloj de la oleada, así que aterriza justo al romperse), explosión en cadena, el pasillo se
  rompe en losas y planchas que caen al vacío, bordes al rojo que se enfrían y el módulo entero (sus zonas con todo lo de dentro) se
  aleja `DETACH_DIST` (1,8) casillas y se queda flotando; al acabar vuelve y se suelda. **Solo se mueve lo que se ve**: el juego deja
  todo donde estaba (el pasillo cortado, como antes); al dibujar se desplaza lo que está en el módulo (`warpBegin`/`warpEnd` sobre los
  hijos de la escena, `warpVec` en partículas, impostores, rayos láser, relámpagos y etiquetas) y los clics se devuelven a su casilla
  (`unwarpVec` en `hoverTile`). El desplazamiento va suave por el pasillo y fuera del casco cerca del módulo (`detachF`), así nada salta.
- **Jefes que evolucionan** (`bossTier`, `BOSS_EVO`, `bossTitle`): 40 oleadas después de su debut y luego cada 80 ganan Furia,
  Coraza de cristal (invulnerable 3 s cada 15), Prole (crías) y Onda de choque (apaga torretas). El simulador lo cuenta (`bossEvoK`).
- **Familias tardías** (`FAMILY`, 160–400): Fotónica, Pirotecnia, Física de tormenta, Colmena, Pulso cuántico, Blindaje pesado y
  Puntería de élite, cada una hasta +60 % (`familyLevelK`, con techo: sin él el simulador se iba a la oleada 3000). Temas nuevos:
  Asalto aéreo (175), Pisada de colosos (220), Plaga (250), Noche eterna (350) y Catedral de cristal (450).
- **Tutorial** (`TUTORIAL`, `tutorialStep`): solo la primera partida (sin récord ni legado). Ocho pasos en las 5 primeras oleadas;
  «Siguiente oleada» espera a que hagas el paso si te lo puedes permitir, y el botón que toca brilla (`.dv-hl`). Se puede saltar.
- **Puesto de mando** (`mandoHtml`): pestañas Resumen (igualar y +1 por grupo), Análisis (`lastbb`, se guarda), Torretas, Robots
  (fabricar, especializar, mandar a zonas con un desplegable, por tipo), Barricadas, Compuertas, Investigación, Marines y Zonas.
  Zonas con orientación y color (`zoneName`, `zoneColor`). «Ver» mueve la cámara sin cerrar el panel; cámara libre con la rueda.
- **Rifle del marine** (`rifle()`, investigaciones de la categoría Marine): Gatillo rápido (12, hasta +40 % de cadencia),
  Disparo en abanico (20: 3, 5 o 7 balas, las laterales al 25 %), Cristal explosivo (35), Punta de diamante (50, atraviesa hasta 3),
  Rebote de esquirla (70, hasta 2 rebotes al matar) y Disparo de supernova (90: cada 8 disparos uno cargado que atraviesa la fila y
  explota). Todo con techo (máx. ≈ ×19 el rifle básico según `rifleK`): con más, el ímpetu del legado lo convertía en un atajo.
- **Torre de comunicaciones**: precio según tu economía (`dockCost('radio')`, mínimo 150 000). Su pista recibe escuadrones de
  marines fuertes cada `squadEvery` s durante la oleada (`squadSize` 4+, `squadK`, investigación `escuadrones`; cada misión de socorro cumplida los refuerza, `fleetThanks`); el simulador
  los cuenta. Los favores siguen pagando las llamadas de la radio (tecla C).
- **Misiones = minijuegos** (`missionPlan`, `missionPay`): Vega y Orfeo «Guarnición» (defensa ya montada, presupuesto de la estación,
  paga 60–130 % según el reactor), Kepler y Halcón «Aguantar» (60–120 s sin parar, paga por segundos, +30 % al final). Tu chatarra no
  se toca y lo que construyas allí se queda allí; la radio enseña cuánto se gana y de qué depende.
  Que se vea para qué sirven (César no lo veía): la radio empieza por la llamada con las tres ganancias (`missionWhy`: chatarra en oleadas
  tuyas con las bajas incluidas, que son casi todo lo que se gana: una misión paga más o menos una oleada entera, `killLoot`; favor ≥ 3 oleadas y escuadrones +4 % para siempre), allí la tarjeta da los tres pasos, arriba se ve lo que cobrarías ahora
  (`missionPayLine`) y al volver sale el informe (`missionReport`). `missionPlan` anuncia justo lo que se paga (en misión no cuenta la veteranía).
- **Mezclar es obligatorio**: los Vítreos **aprenden** (`learnK`, `learnUpdate`, `learnResist`, `save.learn`): desde la 60 (a fondo
  en la 150) recuerdan con una media móvil qué tipos de torreta y robot les hicieron más daño y resisten lo que pasa del 25 % (un
  solo tipo acaba en ~30 %; cambiar de arma cada oleada no cuela). La tarjeta lo enseña. **Oleadas temáticas** (`THEMES`,
  `waveTheme`, una de cada cuatro desde la 35): Lluvia de chatarra (buena, ×2 chatarra), Marea de enjambre, Columna acorazada,
  Oleada fantasma, Cacería, Asedio, Relámpago, Tormenta magnética (un tipo de torreta sin energía, `stormed`) y Noche de espejos.
- **Compuertas y barricadas** (cuentan en el simulador: opciones `hatch` y `wall` del reparto): los Vítreos de tierra se paran a
  romperlas delante de tus torretas (más daño tuyo, menos destrozos). Las compuertas no sufren `breakK`; las barricadas sí. Sin
  ellas el óptimo rinde un 70–95 %: ayudan, no son obligatorias. Las barricadas tienen niveles como cualquier estructura y las
  compuertas no tienen tope fijo (`hatchMax` = 20 + oleada/5 + 2·Ingeniería; el guardado nunca baja un nivel). Mando → pestaña
  **Muros**: todas +1, todas al nivel de la mejor y reparar compuertas (`massHatch`, `repairHatches`, `massWall`).
- **Aporte, no solo daño** (Mando → Análisis): cada torreta y robot guarda lo que repara (`rep`/`wrep`: mecánicos y torres de reparación)
  y lo que frena (`slw`/`wslow`, `slowCredit`: segundos de frenado puestos por crio, balas con Escarcha y barricadas eléctricas, una
  copia de horda cuenta su parte y un jefe ×4), por oleada y desde siempre, en la partida (`record`). El aporte = su parte del daño +
  0,6 × su parte de lo reparado + 0,6 × su parte del frenado; «rinde N×» y los colores del mapa salen de ahí, y la barra de cada tipo
  enseña los tres trozos. Balizas, amplificadores y escudos salen aparte como apoyo (no se miden así). Consejos de reparación y frío.
- **Mando → Robots → Por zona** (`robotBoardHtml`, `moveRobotTo`, `bigZones`): un minimapa de la estación a escala. Desde el Mando los
  robots solo se mandan a las 5 zonas grandes (las `wide`: hangar, desguace, invernadero, muelle y plataforma), también en el desplegable.
  Cada zona grande lleva una ficha por robot destinado (tipo, especialidad, nivel) y cada robot es además un punto donde está ahora.
  Clic en una ficha o en una zona: la cámara va allí sin cerrar el panel (no mueve nada). Se mueve solo arrastrando la ficha a otra zona
  (soltar en la misma no hace nada) o, en táctil, ficha + «Mover aquí». Los destinados a pasillos salen debajo para reasignarlos.
- **Paneles con memoria**: cada panel se reabre en el mismo punto del scroll (`panelScroll`), y el Mando además en la misma pestaña y
  vista, también tras recargar (`deriva:mando`). El Mando es más grande (hasta 900 px de ancho).
- **Llaves de reparar**: la capa del mundo (llaves, flechas) va por debajo de paneles y tarjetas, y como mucho se ven 12 llaves (las
  urgentes primero), nunca encima de un panel abierto.
- **Mando → Análisis** (pestaña por defecto, `analysisHtml`): mapa táctico SVG (zonas en rojo según el daño recibido, compuertas por
  nivel, torretas ● y robots ■ con tamaño = daño y color = rendimiento frente a coste: su parte del daño ÷ su parte de la chatarra
  invertida), barras de rendimiento por tipo, fuego frente a castigo por zona (`zoneHurt`, `zoneKills`) y sugerencias con botón
  (mover o vender lo que rinde poco, zona sin fuego, compuertas, lo aprendido, lo destruido, lo que no disparó).
- **Cámara**: solo se mueve sola para lo importante (jefes, fragatas, final de oleada), nunca si te estás moviendo ni más de una
  vez cada 10 s (`autoFocus`). Lo demás (compuerta caída, torreta destruida) es un aviso en el borde de la pantalla que se puede
  pulsar (`ping`). Menú de pausa → Cámara automática: siempre, solo lo importante (por defecto) o nunca (`deriva:cam`).
- **Robots que aguantan**: Autorreparación (se curan solos, hacia un 4 %/s, `robotRegen`) y Reconstrucción (al acabar la oleada el
  taller repone a los caídos pagando el 60 % × 0,85 por nivel, `rebuildK`, y vuelve a dejar pagar sus reparaciones). Para que no
  se queden atrás al final: ×1,4 de daño y ×1,33 de vida por nivel, Ingeniería también sube su nivel máximo y tienen sus líneas
  Actuadores (cadencia, oleada 100) y Sincronía (daño, oleada 200, precio como Resonancia).
- **Robots**: tope (`robotCap`: 2 + 1 cada 2 niveles de taller + 2 por nivel de la investigación `hangarrobots`, sin máximo fijo; al cargar, los que sobran se devuelven en chatarra y se quedan los más fuertes). No crecen solos con la oleada. Desde la 30 (`ROBOT_NO_REPAIR_WAVE`) no se pueden pagar sus reparaciones: solo los mecánicos los reparan (a soldados y entre ellos).
- **Pantalla completa**: se pide sobre el propio juego (`enterFullscreen`, no sobre toda la página: se descolocaba) con el bloqueo de Esc pedido antes. Si el navegador la cierra con Esc, el juego pasa a `is-max` (llena la ventana)
  y vuelve a la pantalla completa real con el siguiente clic o tecla. Solo F o el botón la quitan.
- **Hasta la 1000 y más**: Invocatormentas (450), Sanguijuela del núcleo (500), Caparazón errante (550), Reina del enjambre (600),
  Ser del vacío (650), Sirena (700), Ariete (750), Nigromante (800), Prisma (900) y Abisal (1000). Jefes enormes: la Hidra (600, le
  salen cabezas), las Fauces Estelares (900, `pull`) y el Dios de Cristal (2000, `summonboss`).
- **Después de la 1000** (algo nuevo cada 50-100 oleadas, combinando habilidades que ya existen): Llamamareas (1100, arrastra),
  Gigante de escarcha (1200, congela torretas), Tormenta de esquirlas (1300, ráfagas y EMP), Devoraluz (1400, invisible, se come
  los focos y va al reactor), Cantor del vacío (1600), Baluarte (1700, embiste y devuelve daño), Señor de la colmena (1800) y Hereje
  (1900, convierte robots). Mutaciones: Fase (1150, intangible a ratos), Imparable (1350, no se frena) y Volátil (1650, revienta al
  morir). Jefes: la Marea (1250), el Juez (1750) y el Origen (2500). Eras nuevas: La Marea, El Vacío, El Juicio, El Cristal eterno
  y El Origen. Logros `marea`, `juez` y `origen`.

- **Bestiario tardío**: Enjambrillo, Bruto, Escupidor, Sombra, Bombardero, Guardián de cristal, Coloso menor, Fantasma, Parásito
  (`latch`), Disruptor (balas `emp` que apagan torretas en área), Devorador de núcleos (`corerunner`, ×4 al reactor), Espejo
  (`mirror`, devuelve la mitad del daño) y Desguazador (`shredder`). Jefes nuevos: Tirano (200), Arquitecta (450, `meteorcall`) y
  Vacío (1500, `blackout`). Los modelos tardíos salen de `beast()` en `models.js`.

- **Abordajes**: piratas (150) y la Iglesia del Cristal (300) llegan en naves, abren un boquete y entran (`boardingsFor`). Los humanos
  (`human`) nunca salen en la oleada normal. La Iglesia convierte robots (`converts`) e invierte los controles (`excommunicates`).
  Defensas: `antiabordaje`, `mamparos`, `fe`. **Adaptación** (`adaptation`): si un tipo de defensa hace más del 70 % del daño,
  la siguiente oleada le resiste un 40 % (`save.adapt`).
- **Taller y mando**: robots se compran ya a un nivel (`robotBuyLevels`) y los caídos se reponen (`fallen`). Los caídos se guardan en
  la partida (`save.fallen`, hasta `FALLEN_MAX` 200, con nivel, especialidad, nombre y puesto): hasta diciembre de 2026 solo vivían en
  la página y se recordaban los 10 últimos, así que al recargar (o si caían más de 10 en una oleada, incluso con Reconstrucción) se
  perdían para siempre; Sepress perdió así 33 robots y CesarVapor 10 (lista en `Datos/deriva/robots-perdidos-20261209.json`).
  Reponer un caído no pide energía libre (lo pidió César): se puede ir por encima del reactor; mientras tanto no se construye ni
  se fabrica nada que gaste energía (lo que no gasta, como las barricadas, sí). El mando va por
  pestañas (`mandoTab`: resumen, torretas, robots, zonas).
- **Fragatas entre jugadores** (récord ≥ `FRIGATE_WAVE`, tecla J): eliges rival, una de sus próximas oleadas (`raidWindow`) y la
  carga (`CARGO`: blindaje, bombas, saqueadores, robots torreta, furia, EMP). Precio según tu economía (`cargoCost`), fuerza según
  su oleada (`frigateEffects`). Llega como enemigo `frigate` que suelta la carga a los 8 s si no la derriban; el rival la ve venir.
  API `GET/POST /control/api/deriva/raids` (tabla `deriva_raids`, se crea sola): `send`, `resolve` (lo manda el atacado al acabar
  la oleada) y `claim` (botín `raidReward`, hasta 1,5×; las que caducan devuelven el 80 %).
- **Caja negra de VERA**: cada oleada guarda `bb` (daño al reactor por enemigo, curva del reactor, pérdidas, cronología, reparto del
  daño propio); al perder, `reportHtml()` lo cuenta con veredicto, gráfica y consejos.
- **Torres de apoyo**: Torre de reparación (`medbay`, oleada 45: cura en área un 3 %/s, hasta 12 %) y Baliza táctica (`beacon`,
  oleada 70: +20 % de cadencia y alcance a torretas y robots cercanos, hasta +60 %). Se aplican en `updateSupport` y `boostMap`.
- **Meteoritos y portales**: desde la 30, cada 5 oleadas cae un meteorito en un pasillo (`CORRIDORS`, `meteorsFor`): escombros
  (`save.rubble`) que bloquean al jugador, robots y marines pero no a los Vítreos, hasta despejarlos (`rubbleCost`). Los portales
  (`portal`, por parejas en orden de construcción) los usan el jugador, los robots y los marines (BFS con aristas de portal).
- **Reliquias**: una cada 10 oleadas del récord, para siempre (`RELICS`, `relicAt`, `relicK`); bonos pequeños que se acumulan.
- **Ímpetu del récord** (legado): por debajo del récord todo lo del jugador pega, aguanta y gana mucho más (`momentum`), enorme al
  empezar y nulo entre el 80 y el 95 % del récord.
- **Caer** (sustituye al renacer; lo pidió César el 14 de diciembre de 2026: «el renacer es insuficiente y aburrido», «que sea divertido, rápido y te ayude a
  progresar»): perder una oleada dos veces ya no devuelve 100 oleadas atrás. `fallSave` (modelo) → `fall()` (motor): vuelves al último jefe vencido o `FALL_BACK` (25)
  oleadas atrás, lo que quede más cerca (`fallWave`), con **toda la estación reparada**, `RESCUE_WAVES` (3) oleadas de chatarra y una «fragua» para cambiar un trofeo
  (las dos cosas solo si de verdad has perdido: volver a propósito no paga, si no era dinero infinito), `FREE_SELL_WAVES` (5) oleadas de vender al 100 % y mover gratis,
  el récord convertido en legado y tres pactos a elegir. «Empezar de cero» conserva logros, récord, trofeos y sellos. Con el simulador: habilidad 0,93 → 255, 298, 332, 356, 374, 388, 406.
  La veteranía bajó (`VET_WAVES` 13, se gasta media oleada por cada una nueva): con la de antes la 303 era un paseo y la 332 se lo llevaba todo.
- **Trofeos de jefe** (`control/deriva-powers.js` datos, `control/deriva/powers.js` lo que hacen, `hall.js` pantallas): cada hito vencido da a elegir **uno de tres poderes** para siempre
  (66 en total, `TROPHIES`, id `jefe:poder`). Son retroactivos: `trophiesPending` mira el récord, así que quien ya iba lejos elige los suyos al entrar. Cuando el jefe vuelve (1100 después), un
  segundo de los tres. Además cada trofeo da +10 % de daño a los hitos (`TROPHY_EDGE`) y −6 % de sus golpes (`TROPHY_GUARD`): están para vencer al siguiente jefe. Los que son un simple
  multiplicador van en `mods` y los aplica el modelo (`powK`, también en los paneles); el resto, en `powers.js`: los de reloj en `CLOCK` y los demás en los ganchos que llama el motor (`hit`, `after`,
  `kill`, `struct`, `blow`, `lost`, `robotDown`, `hatchDown`, `saveCore`…). Hacen daño como **parte de la vida** de cada Vítreo (`dmgOf`), no con tu economía: valen igual en cualquier oleada.
  Cristales girando alrededor del reactor (uno por trofeo, se enciende al saltar) y fila de iconos bajo el número de oleada. `Temporal/deriva-dev/powtest.js` los prueba uno a uno.
- **Pactos** (`PACTS`, 14): una regla que cambia cómo juegas hasta vencer al siguiente jefe (`pactGoal`): algo se complica (`curse`), algo se dispara (`boon`) y, si lo cumples, un **sello** para siempre
  (hasta 3 veces cada uno) y cuatro oleadas de chatarra. Tres a elegir, uno de cada dureza (`pactOffers`), uno a la vez, solo cerca del récord (`pactBlock`); romperlo deja sin pactos hasta ese jefe.
  Quien ya iba lejos cuando llegaron tiene sellos gratis (`freeSeals`: uno por cada 100 oleadas de récord, máx. 3). En misiones no cuenta nada de esto.
- **Medido en el motor con las partidas de ese día** (jugador quieto; `field-bench.js` admite `tro`, `seals` y `pact`): Sepress sin trofeos pierde la 300 con el Leviatán al 91-99 %; con sus cinco y
  gastando lo que guarda la **gana** con el reactor al 5-22 %. CesarVapor: 301 gana perdiendo 16 piezas, 310 perdiendo 197, 320 perdiendo las 332.
- **Cabecillas** (`addLeads`, `LEAD_FROM` 40, `LEAD_TAGS`; César: «hay tantos que los efectos de los que vienen apenas se notan porque los destrozo»): en cada oleada normal, dos o tres tipos mandan
  dos cabecillas cada uno: la vida de muchos en un solo cuerpo (3 % de la oleada cada uno, quitada a la horda), más grandes, con corona y un letrero de qué hacen. Salen en la tarjeta de la próxima oleada.
- **Pecios que se acoplan solos** (`MODULES` con `auto`, `autoDocks`, `autoDock`): Arsenal (520), Capilla (620), Criptas (720) y Puente de mando (820). Nadie pregunta: traen una zona amplia y tres
  brechas cada uno (tapan alguna de las de antes), y una máquina que ayuda mientras siga en pie (daño de torretas, esquirlas, Vítreos más lentos, habilidades y robots; todo con techo). Un módulo del
  que cuelga otro (`needs`) nunca se desacopla.
- **Sucesos rehechos** (`control/deriva/events.js`; César: «que sean mucho más visibles y espectaculares»): cada uno tiene aviso a pantalla completa 3 s antes con icono y qué hacer, tarjeta con cuenta atrás
  bajo el número de oleada, la pantalla teñida (`tint`) y algo cruzando el aire (`weather`), y su escena en 3D. `Temporal/deriva-dev/evshot.js` los retrata todos.
- **Jefes rehechos** (`control/deriva/deep.js`): La Madre del Enjambre (100: capullos sobre tus torretas, vuelo nupcial en picado, vendaval, y en la última fase se arranca el vientre, del que nace una heredera) y
  El Guardián del Abismo (500: un ojo en un pozo y un tentáculo en cada zona; con alguno en pie el ojo está cerrado y recibe una quinta parte). El Leviatán baja a `life` 0,13 y la Madre a 0,6.
  `clone()` copia `userData` como JSON: las piezas que anima un jefe van en `parts` (o en listas paralelas), nunca como objetos dentro de `userData`.
- **Iconos** (`control/deriva/icons.js`): todos los del juego, dibujados a mano en 24×24 con el mismo estilo (`icon(nombre, color)`, `entryIcon` para la Bitácora, `fromEmoji` para lo que antes era un
  emoji). Los de torretas, robots, criaturas y módulos son **fotos de su modelo 3D** (`thumbs.js`, `thumb('turret:pulse')`; se dibujan una vez, un par por fotograma). Algo nuevo necesita su icono.
- **Torretas** (`control/deriva/turrets.js`): cada tipo con su silueta y su color (`TURRET_COLOR`) en la peana, las luces y la boca; placas al nivel 10, oro al 25 y cristales al 50 (`l10`/`l25`/`l50`).
- **Incursiones al planeta** (`control/deriva-raids.js` datos, `control/deriva/raid.js` motor; las pidió César el 14 de diciembre de 2026): desde la 375 y cada 150 (`raidWave`), panel
  Planeta → «Bajar»: tú con **copias** de todos tus robots, cinco salas (emboscada, cuatro corazones, cerradura, guardián, arena) y una mercenaria al final. Si ganas se viene a la estación; si
  pierdes, otra vez 25 oleadas después (`RAID_RETRY`; siempre espera la primera sin ganar, así nadie se salta ninguna). Es un mundo aparte: `g.phase = 'raid'`, su propia escena, criaturas, balas
  y reloj (`frame()` sale antes de tocar nada de la estación), y al volver se repone todo; lo único que se guarda es el intento al bajar (`raidStart`) y el premio al ganar, antes de la tarjeta.
  Vida y daño van en **unidades** (1 = lo que el grupo entero quita en un segundo; tú un tercio, los robots el resto), no en números de la oleada: se juega igual en la 375 que en la 3000.
  Dureza en `HARD`, ajustada con `Temporal/deriva-dev/raidbot.js` (`rb.js`): el bot llega siempre a la jefa y gana 2 de 8. Entre salas, una ayuda de tres (`RAID_BOONS`).
- **Mercenarias** (`MERCS`, `control/deriva/mercs.js`): Brasa, Boreal, Zarza, Voltia y Umbra. No gastan energía ni mueren (vuelven en 25 s), tres habilidades cada una, nivel con chatarra y
  una estrella por volver a ganar su fortaleza. Pegan como **parte de la vida** de cada Vítreo: las cinco juntas hacen ≈ 12 % del daño en la 313. Van en `g.allies` con `merc: true`. Fotos: `heroes.html`.
- **Equipo** (`GEAR`, `control/deriva/gear.js`): granada, bengala, orbital, escudo y bomba de vacío suben de nivel con chatarra y se bifurcan en el 5. Desde la 60 su daño es solo parte de la vida (antes un orbital hacía
  1100 veces la de un Vítreo normal en la 328). La recarga tiene **suelo** (`COOL_FLOOR`, `coolK`): con Reflejos 48 el escudo volvía en 0,9 s y duraba 4, así que el marine era inmortal. El escudo ya no es
  invulnerabilidad: aguanta una parte de tu vida. Exoesqueleto tiende a ×5 (`exoK`) y los golpes de una horda pesan más en ti (`youK`). La bomba de vacío va en la **V** (la B es reparar); refuerzos, en la coma.
- **Monolitos** (`Monoliths`, desde la 120): pocos y terribles (lo pidió César): uno, en una de cada ocho oleadas. Solo lo rompe el marine. A los 20 s late y luego cada 12: muerde el reactor (8 %, 13 %, 18 %… `monoBite`, sin comprimir), cura un tercio a los Vítreos y apaga torretas a 7 casillas.
- **El marine puede morir** (`youFeel`, `YOU_PER_SEC`, `youRegen`, `youHunted`, `aimAtYou`, 14 de diciembre de 2026): con Exoesqueleto y Coraza un golpe de la 328 quitaba un 0,2-0,7 % y en dos oleadas la vida no bajaba del 94 %. Los golpes pequeños se comprimen (como `coreShare`), todos juntos
  quitan como mucho un 30 % por segundo, se cura menos solo, algunos Vítreos te persiguen y desde la 100 cada 7-11 s te apuntan y caen tres disparos donde estés (la Coraza no los para; el escudo y moverse, sí). Cada derribo en la misma oleada tarda más. Medido: bot que anda, 1-2 muertes por oleada; quieto, 4.
- **Arrastrar es un tirón, no un salto** (`tug`): medio segundo con cuerda visible, una vez cada 3 s como mucho, y la esquiva lo corta. Antes movía un 35 % de la distancia en un fotograma y parecía un teletransporte. Los `btn` con precio llevan `.lbl` y `.amt`; los saltos de nivel son `.dv-step`.
  quieto no salga gratis: medido con la partida de César en la 330, 37 % de reactor sin tocarlos y 100 % rompiéndolos.
- **Alerta** (`alertAfter`): cada oleada ganada con el reactor ≥ 90 % sube un nivel (+3,5 % de vida, +6 % de daño, +1 % de chatarra, máx. 30); si baja del 60 % o se pierde, baja. No cuenta para los jefes de hito ni en misiones.
- **Lo nuevo entra poco a poco** (`DRIP`, `opensAt`, `save.drip`; César: «no quiero que sea todo de golpe»): a quien ya iba lejos cada sistema se le abre unas oleadas después del anterior. Un sistema nuevo va aquí.
- **El reactor se nota** (`coreShare`): los niveles le daban vida sin fin y un golpe normal le quitaba el 0,00008 %; ahora lo que queda por debajo del 0,2 % se comprime (entero desde la 200). Los golpes de los jefes no cambian.
- **Reparar** (`REPAIR_ALL`, `repairK`): la estación entera en ruinas nunca cuesta más del 35 % de los ingresos de una oleada y cada pieza paga su parte; si no llega, la flota lo fía (`save.debt`) y se cobra al superarla.
- **Energía**: además del reactor, la estación gana sola con el récord (`wavePower`: +1 cada 4 desde la 100 y +3 cada 5 desde la 350). Por eso `RAMP` y `RAMP_AFTER` (1,7 % por oleada) son algo más duros.
- **Torretas evolucionadas** (`EVOLUTIONS`): solo pulso (salta a cuatro y MARCA, +15 %) y arco (**valla de rayos** entre bobinas a 8 casillas, frena y ELECTRIZA, +20 %; `fence`). Hacen mejores a las **otras**, nunca a su propio tipo.
- **Torretas retiradas** (14 de diciembre de 2026, César: «mejor tener menos cosas y que sean más distinguibles y útiles»): crio, hangar de drones y singularidad, con sus investigaciones (`RETIRED`, `RETIRED_RESEARCH`). `normaliseSave` devuelve
  todo lo gastado y deja `save.giveback` para la tarjeta. La que frena es la bobina de arco (`chillHit`); la baliza ve a los invisibles a 6 casillas.
- **De la 333 a la 1000** (`control/deriva-encounters.js` datos; lo pidió César: «nuevos bosses, habilidades, monstruos… repartidos hasta la 1000»). Regla: pocas cosas y cada una inconfundible.
  · **Grandes encuentros** (`ENCOUNTERS`, `encounterFor`; 412 tren, 478 cazadora, 535 gemelas, 635 titiritera, 712 relojero, 785 acorazado, 875 reflejo; vuelven cada 700): no son muros (no cargan contra el reactor), cada uno se gana a su manera.
    `EncounterRun` hereda de `SetPieceRun`; lo propio está en `KIT` (`deriva/encounters.js`), los cuerpos en `foes.js` y **cómo entran tocando la estación** en `stage.js` (`STAGE`: `omen` y `arrive`; nada de columnas de luz genéricas). `def.driven`: los mueve su
    run, no el motor. Sus piezas (`spRole: 'piece'`) también. En esas oleadas solo viene el 40 % de la lista (`ENCOUNTER_HORDE`) y nada más (ni sucesos, ni temas, ni desacoples).
  · **Criaturas con truco** (`freaks.js`, `def.freak`): Mudanzas (se lleva una torreta; si escapa queda rota, nunca perdida), Campanero, Gólem de chatarra, Bola de demolición, Faro negro, Matrioska y **El Dorado** (`goldFor`, sorpresa desde la 333). `cleanup` devuelve todo al acabar.
  · Habilidades: Tiempo muerto (455, tecla `<`) y Exotitán (690, tecla `.`). Investigaciones: Obra maestra (610, `s.star`, `MASTER`), Último latido (760). Sucesos: 815, 865, 915 y 965.
- **Vuelta rápida** (`save.back`, `BACK_BOONS`, `backSkip` en `deriva-powers.js`; César: «que las superes con la mecánica de renacer, que sea dinámica, divertida y no aburrida»): tras caer, cada oleada ganada despeja 5, 3 o 2 de golpe según cómo quede el reactor, cobradas todas,
  y da a elegir una de tres mejoras hasta vencer al siguiente jefe. Volver 25 oleadas son 6 combates. Solo si has perdido de verdad.
- **Curva tardía** (`RAMP_AFTER`, ahora tramos `[desde, vida, golpes]`): con el 1,7 % fijo la vida crecía un 11,5 % por oleada y los ingresos dan para un 7,7 %; nadie pasaba de la 480. Desde la 500 va un pelo por encima de lo que puedes comprar.
- **Medir jugando, no quieto** (`field-bench.js`: `play: true`, `gear`, `res`, y `natural` en `Temporal/tp/fb.js`: lo que compra la economía de cada oleada): con el jugador quieto todo parecía difícil, y con alguien a los mandos ganaba siempre al 100 %. Desde la 358 tú hacías el 52-61 %
  del daño: con ocho veces menos Vítreos, lo que quita «parte de la vida» valía por siete. Ahora `shareK(n)`, la granada reparte entre diez (`blow`), suelo de recarga de la granada 0,75 y los escuadrones a la mitad. **Objetivo: con `natural` + 0 se gana por poco o se pierde; con +2 o +3 se pasa.**
- **Tu marine** (`control/deriva/hero.js`): ocho armaduras según la media de sus investigaciones (`marineTier`); se ve en el panel Equipo.
- **Marines de la flota** (`control/deriva/marines.js`): seis oficios (fusilero, granadero, médica, tirador, escudera, zapador) que caen por parejas en cápsulas, cada una en la zona que más falta hace. Si no avanzan en 1,4 s saltan con el propulsor.
- **Trece jefes con cuerpo propio** (`control/deriva/titans.js`: Coloso Rey, Garra, Tirano, Colmena Madre, Hidra, Primigenio, Coro, Gran Ariete, Nigromante, Heraldo, Fauces, Prisma y Eco), cada uno con un ataque que no tiene nadie más
  (`installTitans`). Ya no queda ninguno que sea una criatura normal agrandada, salvo la Tormenta y la Arquitecta (1050 y 1100). `Temporal/deriva-dev/titans.html` los retrata y `titest.js` fuerza sus ataques y apunta los errores que `Hazards` se traga.
- **Escombros**: lo que había debajo queda roto y se repara al despejar (antes desaparecía por la mitad de su precio).
- **La interfaz se mide sola** (`--tools`, `--tl`, `--abil` en `.dv-stage`): barra, habilidades, tarjeta, avisos y paneles se colocan con las alturas de verdad. Las llaves de reparar se juntan en una con número y no tapan el HUD.
- **God mode**: solo la cuenta con la capacidad `deriva:god` (CesarVapor). **Escondido** (lo pidió César): sin botón hasta pulsar F9 (en el móvil,
  cinco toques rápidos en el número de oleada); lo mismo lo esconde (`showGod`). Al recargar vuelve a estar escondido. «Turbo x10» pone la oleada a x10 y añade x10 al botón de velocidad (pasos de hasta 0,05 s). El servidor lo dice en `GET /save` (`god: true`);
  nadie más puede saber que existe ni que se usa (el ranking no lo muestra). Con dinero infinito todo es gratis, pero lo que se guarda en el servidor
  es siempre el dinero real (`godOn.bank`), que vuelve al quitarlo.
  **Ranking**: `GET /control/api/deriva/ranking` (solo números de juego).
- Guardado: una fila por cuenta en D1 (`deriva_saves`, se crea sola), `GET`/`POST /control/api/deriva/save` con versión optimista.
  **Conflictos** (dos pestañas o PC y móvil): si al guardar el servidor responde 409, la página lee su copia y, si ha jugado más
  (`stats.kills` mayor, solo sube), la carga y avisa (`adoptServer`); si la nuestra ha jugado más, la guarda encima. Antes la
  pestaña vieja sobrescribía siempre (podía borrar progreso hecho en otro sitio). Fragatas: cobrar es atómico en el servidor (dos
  clics pagaban dos veces) y ni mandar ni cobrar se puede durante una misión ni una oleada (en la misión el dinero se restaura al volver).
- **Pasada de bugs (diciembre de 2026)**: `Temporal/deriva-dev/bugwatch.js` juega la siguiente oleada real de una partida y vigila
  errores, posiciones NaN, Vítreos, robots y marines atascados, cosas fuera del suelo. Arreglado: a x2/x3/x5 los temporizadores
  (`after`: sucesos, avisos de hito, efectos) iban a tiempo real y se desfasaban; ahora siguen la velocidad del juego y se paran en
  pausa. Salir al menú, repetir o perder del todo a mitad de oleada (`restoreSnapshot` → `abortWave`) borra sus temporizadores,
  banderas (gravedad, tormenta solar, interferencia…), el desacople y los efectos: antes saltaban en la oleada siguiente. Los marines
  aliados solo van a por Vítreos que pisan suelo de la estación (esperaban en la pista a uno que estaba fuera del casco) y cambian
  de hueco si en 3 s no se acercan.
- **`node --check` no basta**: lee el fichero como script clásico y dejó pasar (diciembre de 2026) una línea cuyo `}` se había comido un
  comentario `//` puesto a mitad de línea; en el navegador el juego no cargaba («Unexpected token '{'»). El test «every game module
  parses as an ES module» importa cada módulo como hace el navegador. Nunca pongas un comentario `//` a mitad de una línea de código.
  `Temporal/deriva-dev/prod-loader.html?save=NOMBRE` carga el juego con el cargador real (`deriva.js`) y la API simulada.
- Probar sin desplegar: `Claude\Temporal\deriva-dev\index.html` monta `engine.js` con guardado en localStorage (servir
  `Escritorio\Claude` con `python -m http.server`). `node --test tests/deriva.test.mjs`.

## Cuentas: invitados que solo juegan

Las cuentas que no son la de César (perfil `standard`) solo ven DERIVA: ni Home ni ningún otro dato o API. César las gestiona en
`/control/#cuentas` (`control/cuentas.js`, API `functions/control/api/admin/users.js`, capacidad `users:admin`): crear una cuenta,
ponerle la contraseña que quiera o generar una. La contraseña temporal se ve en el panel (tabla `admin_temp_passwords`) hasta que
la persona la cambia al entrar; la que elija después solo existe como hash (PBKDF2 con `AUTH_PEPPER`) y nadie puede leerla.
Claude no puede crear cuentas escribiendo en D1 a mano: sin el pepper del servidor no se puede calcular el hash.
