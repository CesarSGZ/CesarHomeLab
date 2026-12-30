# DERIVA: el tower defense de Mission Control

Reglas de trabajo y detalle técnico del juego. Léelo entero antes de cambiar nada de DERIVA y actualízalo con cada cambio.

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
  (`EATER_AT`) y El Peregrino el de la 450 (`SOLO_AT`); de la 1050 a la 1500 hay diez más (ver «De la 1000 a la 1500»), y todos vuelven cada `MILESTONE_CYCLE` (1500).
  (El escolta se distingue del grande, lo pidió César el 17 de diciembre de 2026: `escort` en el plan de la oleada, cuerpo azul acero con escudos girando
  (`escortLook`), rótulo «ESCOLTA DE…» con su vida encima, presentación propia y su aviso en la tarjeta de la próxima oleada.)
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
  `matrixWorldAutoUpdate`); con 80 vivos más que el tope, como mucho `detail` (140 con la Multitud al máximo, ver «Núcleo gráfico») se dibujan enteros y el resto son cristales de su
  color en un único `InstancedMesh` (`impostors`), y en multitud los Vítreos normales no hacen sombra. Rejilla de vecinos
  (`buildGrid`, `near`) para empujarse y para los impactos de bala; los robots eligen objetivo cada 0,2-0,3 s. Medido: 478 Vítreos
  amontonados en pantalla, de 42 a 28 ms por fotograma; 300 repartidos, ~7 ms.
- **Fluidez** (16 de diciembre de 2026, César: «tienen demasiado lag; antes nunca se bugeaba»). Qué pasaba, medido con las partidas de ese día: cada torreta y barricada se dibujaba pieza a
  pieza (4087 órdenes de dibujo y 22 500 objetos por fotograma en la 348) y cada una subía su propia copia del modelo a la gráfica (3371, solo 470 distintas), que no se liberaba al reconstruir: cuanto
  más construías y más oleadas seguidas jugabas, peor.
  · **Dibujo en serie** (`control/deriva/batch.js`, `Batcher`): justo antes de dibujar recorre la escena, se salta lo que queda fuera de cámara (`userData.cull`: alcance en casillas; `REACH` para las torretas)
    y junta las mallas con la misma geometría y material en un `InstancedMesh`. El juego sigue creando sus mallas sueltas como siempre. Se dibuja con `drawFrame()`, nunca con `renderer.render(g.scene…)`.
    Para que algo entre en una serie debe compartir: `mat()`, `glowMat()`, `geom()` y `lightPool(…, true)`. Un material propio que cambia de opacidad va suelto; `userData.noBatch` lo deja fuera y `userData.plain` ni lo mira.
    Comprobado píxel a píxel contra el dibujo normal (`game.batcher.on = false`): menos del 0,13 % cambia.
  · **`bake()` comparte** la geometría idéntica (`sharedGeo`) y las series sin usar devuelven su memoria. **Nunca añadas una luz a mitad de partida**: recompila todos los shaders (el meteorito del desacople congelaba el juego).
  · Las barras de vida las pinta la gráfica (`Bars`), no cientos de `div`. No leas `offsetHeight` en cada fotograma (`toolsH` ya lo guarda). `dist2d` en vez de `Math.hypot`.
  · **Nada de animaciones CSS ni filtros en lo que se mueve sobre la escena** (llaves, flechas): cada una es una capa aparte del navegador. A HijoDelVerso le salía un cuadro negro que iba y venía al reparar (versión
    `20261225b`, con cientos de barras en la página y una docena de llaves latiendo). No se pudo reproducir en AMD ni NVIDIA; se quitaron las dos cosas. El latido de las llaves es ahora un cambio de color (`blink`).
  · **Núcleo gráfico** (`control/deriva/fluidez.js`, `Nucleo`; lógica pura, con tests; menú de pausa → Fluidez): cinco sistemas con cuatro niveles (Nitidez, Sombras, Luces, Chispas, Multitud). En automático, VERA mide los
    fotogramas y baja o sube un nivel hasta llegar a 60, 45 o 30; lo protegido (`guard`) va lo último. Luces y quitar sombras recompilan, así que solo cambian entre oleadas (`owe`). Si tras cuatro bajadas no
    mejora y el juego está casi parado, el límite es la pantalla: lo devuelve todo (`cap`). A mano, repartos hechos (Bonito, Equilibrado, Veloz, Patata) o barra a barra. Se guarda en el aparato (`deriva:nucleo`), no en la partida.
    Solo toca la imagen. **No reduzcas los pasos de simulación para ganar velocidad**: a x5 con pasos de 1/36 s la misma oleada rompía un 15-20 % menos.
  · Medido a 1080p en una gráfica integrada, oleada 348 de CesarVapor con toda la calidad: de 20-21 a 29-55 imágenes por segundo (según lo cargado que esté el PC), y 61 en automático. Órdenes de dibujo: de 4087 a unas 500-700.
  · Medirlo: `perf.js` (por partes), `live.js` (fotogramas enteros) y `soak.js` (oleadas seguidas: errores, memoria, cosas que se quedan ocultas), en `Temporal/deriva-dev`. Con el panel del navegador oculto
    `requestAnimationFrame` va frenado y esa cifra no vale: hay que llamar a `frame()` a mano.
- **Fluidez, segunda vuelta** (24 de diciembre de 2026, `20270125a`; César: «ultra optimizado para que no haya lag en ordenadores de bajo rendimiento»). Medido por turnos contra lo publicado, en la misma máquina
  y con toda la calidad en una gráfica integrada (1600×900): oleada 366, de 27 a 19 ms por fotograma; con el procesador cuatro veces más lento, la 1000 pasa de 229 a 109 ms y la simulación, de 128 a 38.
  · **La simulación gasta la mitad**: los campos del suelo (`walkMap`, `walkable`, `chaseStep`, `robotGoalStep`…) son listas planas, no `Map`; y cada Vítreo, torreta, robot y disparo nace con todos sus campos en el
    mismo orden (`fichas.js`: `Foe`, `Piece`, `Bot`, `Shot`). **Un campo nuevo por objeto se declara ahí**: si aparece a mitad de partida, el navegador deja de saber qué forma tiene y va mucho más lento.
  · **La luz es una foto** (`luz.js`, `Luz`): cada foco, disparo, explosión y Vítreo grande pinta un disco de luz en una foto de la estación vista desde arriba, y toda superficie la consulta (`lit(material)`, lo pone el Batcher).
    Antes cada luz de verdad encarecía todos los píxeles. Caben 1400, las paredes las paran y no recompilan nada. Solo quedan de verdad el cielo, el sol y la linterna. Una luz nueva se añade en `stationLights` o con `luz.flash(…)`.
  · **Los efectos van en un solo dibujo** (`destellos.js`, `Destellos`): disparos, rayos, ondas, chispas y fogonazos son datos (`ringFx`, `glowFx`, `lightning`, `drawShots`), sin mallas propias. Dos iguales en el mismo sitio se quedan en uno
    (`sameFx`) y a un mismo blanco le caen como mucho ocho rayos a la vista: con cientos de torretas todo era una mancha blanca. Solo toca lo que se ve, no el daño.
  · **El Batcher junta más cosas**: lo transparente con color propio (`Veil`: las losas y ondas de los jefes, que llegaban a 450 dibujos), los suelos y muros de todas las zonas (`Joint`, `userData.join`) y lo que no se mueve
    (`userData.still`: barricadas, focos, minas, restos, escarcha) solo se recorre de verdad una vez cada 24 fotogramas. Si cambias algo que está quieto, sube `userData.stamp`.
  · Lo repetido se comparte: restos (`V.wreck`), cristales de escarcha (`V.frost`), puntos de nivel (`pips`). Los cuerpos pasan por `V.bake`.
  · Las cifras enormes salen de `cifras.js` (`fmt`: K, M, B, T, Qa… hasta Vg). Nunca `toLocaleString` para dinero.
  · **Jugar partidas enteras sin navegador**: `tests/helpers/sin-pantalla.mjs` monta el motor de verdad en Node (`station(save)` → `{ g, M, pass }`) y `tools/deriva-sim/partida.mjs` juega una carrera con un robot que construye, mejora, cae y
    vuelve (`career.js`): `node tools/deriva-sim/partida.mjs <partida.json|nueva> --oleadas 8 --manos 0.7 --semilla 1`. Con `--motor <carpeta control de otra copia>` compara dos versiones.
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
- **Versión nueva** (20270101a, lo pidió César el 21-12-2026: había jugadores en versiones de varios días antes). Cada 4 minutos el juego lee
  `deriva.js` sin caché (`api.latest`, `checkVersion`); si hay otra, sale el botón verde **Actualizar** arriba (nunca recarga en mitad de
  una oleada), la portada lo dice y entrar desde la portada o la bienvenida la carga sola (`updateGame`: guarda y recarga). Cada partida
  guarda con qué versión se jugó (`save.ver`) y el ranking lo enseña, en naranja si es antigua.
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
  (90 en total, `TROPHIES`, id `jefe:poder`). Son retroactivos: `trophiesPending` mira el récord, así que quien ya iba lejos elige los suyos al entrar. Cuando el jefe vuelve (1500 después), un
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
  (`installTitans`). Ya no queda ninguno que sea una criatura normal agrandada, ni pasada la 1000 (`eones.js`). `Temporal/deriva-dev/titans.html` los retrata y `titest.js` fuerza sus ataques y apunta los errores que `Hazards` se traga.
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

## La gran actualización del 21-12-2026 (20270102a)

Todo lo pidió César de una vez; lo que no se ve en el código:

- **Oleadas sin fin** (23-12-2026, `cureFoe`, `MEND`; `wearOut`, `WEAR`). César: «los monstruos no bajan la vida y se curan tanto que se vuelve una oleada infinita». Cada cantor curaba un 4 %/s
  a todos los de alrededor, también a otros cantores, y sumaba sin límite. Ahora **toda** cura de un Vítreo pasa por `cureFoe`: 2,5 %/s como mucho entre todas las fuentes y medio
  «tubo» de vida en total por criatura (jefes 0,4 %/s y un cuarto). Además, 110 s después de salir el último, los que quedan ya no se curan, les entra cada vez más daño, se
  desmoronan solos y muerden más el reactor. Medido con su partida en la 366: publicado, 2 de 3 veces seguía sin acabar a los 500-600 s. Una cura nueva **tiene que usar `cureFoe`**.
- **Reactor asediado** (`updateCoreSiege`, `corePulseFire`, `healCore`; `CORE_HEAL_CAP`, `coreCrowdK`, `corePulse`). Medido en su oleada 366: diez mecánicos curaban
  el reactor más deprisa de lo que lo hería una veintena, y nada cerca podía matarlos. Mientras le pegan cura como mucho un 0,6 %/s entre todos, la multitud muerde más y el
  núcleo descarga sobre ellos. Todos los autónomos van a por quien le pega (`coreIn`, `nearestOf`); los que te siguen se quedan contigo.
- **Robots** (`ROBOT_GROW`, `robotRank`, `ageRobots`): crecían ×1,4 por nivel frente a ×1,45 de las torretas. `tools`: el daño real por unidad se mide con `wdmg`, no con las cifras nominales.
- **Energía** (`powerParts`): saltos en cada hito (`energyJumps`, por récord), módulos nuevos y pecios con energía propia (`MODULE_POWER`), y desde `PARITY_WAVE` (400) toda
  torreta gasta 1 (`structPower`: nunca uses `STRUCTURES[x].power` a pelo). `armonia` iguala el daño por arriba (`PARITY_FULL`); `parityHp` sube la vida de los Vítreos hasta ×1,6 en la 460 para compensarlo.
- **Módulos**: `asalto` (se compra desde la 375), `canon` (420) y `colmena` (470), en `deriva/modulos.js`. El mapa pasó de ±50 a ±80 (`GRID`): lo único guardado por clave de
  casilla es `eaten`, que se convierte si la partida no lleva `gk`.
- **Armería** (`RIFLE_PARTS`, `rifle()`, `deriva/armeria.js`): cuatro ranuras; todas las piezas cambian algo por algo. El modelo 3D es el mismo en el panel y en primera persona (`dressGun`).
- **Asalto a la estación de un amigo** (`deriva/asalto.js`, pestaña «Asaltar» de Fragatas; API `raids?base=`, acciones `assault` y `seen`, tabla `deriva_assaults`). Mundo aparte como las
  incursiones (`g.raid`). A él no se le toca nada. Equilibrio en `HARD`: contra una base parecida, mandar a todos a lo bruto pierde y mandar con cabeza gana.
- **Vítreos con don** (`GIFTS`, `addGifts`, `deriva/dones.js`): van además de la oleada (`extra`: no cuentan en `waveLife`), un 9 % de su vida, hasta 20. Todo lo que hacen avisa antes. El primer
  intento (14 % y curas sin límite) convertía la 366 de César en una pelea de siete minutos: una curandera cura a cada uno dos veces como mucho.
- **Jefes ordinarios** (`deriva/lords.js`): nueve eran la misma caja en otro color. El golpe (coger impulso y embestir) sale del reloj del ataque (`blow`; en el motor, para las demás criaturas).
- **Música**: nueve temas nuevos con instrumentos propios (`pluck`, metales, 8 bits, surf, silbido, palmas) y `swing`.
- **Medido** (`field-bench` en paralelo con las partidas de ese día): Sepress 296 y HijoDelVerso 188, igual que antes; César 366–368, un poco más duro que lo publicado (reactor al 88–97 % en vez de 97–99 %).

## Aniquilación Planetaria (modo estrategia, 20270104a)

Lo pidió César el 21-12-2026: estrategia en tiempo real a escala de planetas, en vivo con otros o contra bots. Es un juego propio dentro de DERIVA
(nombres, piezas y reglas nuestros), no una copia de ninguno. Se abre desde el título. No toca la partida de Oleadas ni guarda nada en ella.

- **Reglas** (`deriva-orbital.js`): sin pantalla y **deterministas**: todos simulan la misma partida y solo viajan las órdenes. Nada de `Math.random`, `Date`, senos ni
  potencias ahí dentro (cada navegador los redondea a su manera): azar con `rnd(S)`, y solo sumas, productos y raíces. El estado `S` es JSON puro (`pack`/`unpack`).
  Una orden nueva se comprueba en `order()`: llega de otra persona. `S.ev` solo sirve para dibujar.
- **Pantalla** (`deriva/orbital.js`, `orbital-models.js`, `orbital-world.js`, `orbital-light.js`, `orbital-fx.js`; la música, en `control/score.js`): solo lee `S` y manda órdenes con `net.send`. Mientras está abierta, `game.war` duerme a la estación.
- **Red** (`deriva/orbital-net.js`, `functions/control/api/deriva/salas.js`; tablas `deriva_rooms` y `deriva_room_msgs`): quien crea la sala reparte un turno cada 0,2 s. Conexión directa
  entre navegadores (una orden tarda unos 0,15 s); si no hay en 3 s, por el servidor (unos 3 s por orden: se juega, pero lento). Cada 25 turnos se compara un número y a quien se
  descuadra se le manda la partida entera. El estado se numera con `S.t`, el turno **jugado**, nunca con el último repartido. Quien se va deja un bot y puede volver desde la lista;
  si se va el anfitrión, cada uno sigue por su cuenta contra bots.
- **Probar**: `node --test tests/deriva-orbital.test.mjs tests/deriva-orbital-red.test.mjs`; equilibrio con `tools/orbital-sim/partida.mjs` y `niveles.mjs` (cada nivel de bot gana al
  anterior; las partidas entre bots duran de 9 a 40 minutos según el sistema). `tools/orbital-sim/obediencia.mjs` manda grupos a sitios difíciles y cuenta cuántos llegan.

**Reforma del 22-12-2026** (César: mejores gráficos, que las unidades obedezcan y no se atasquen, menos mecánico, más mecánicas del género, progresión más lenta y música tranquila):

- **Obediencia**: antes llegaba a su sitio el 100/98/87/18/98 % (base, tras pelea, destino inalcanzable, ochenta juntos, otra isla); ahora entre el 99 y el 100 % en las cinco. Si se
  toca el movimiento (`go`, `steer`, `crowd`, `reach`), se vuelve a pasar. Un destino al que no hay camino se cambia por el punto más cercano y se avisa (`far`).
- **Escalones** (`tier` 1, 2 y 3): el Comandante y los obreros hacen lo básico; la fábrica avanzada da constructores avanzados, y solo ellos levantan lo gordo; la forja hace titanes. En partidas
  entre bots: primera fábrica avanzada a los 4,5-5,5 min, fusión sobre los 7, primer titán hacia los 20.
- **Mecánicas**: patrulla, posturas (libre, firme, sin disparar), formación en línea arrastrando, reciclar chatarra, descarga del Comandante, muros, minas, transporte, titanes, señales al equipo y
  construcción por zonas o en línea. Lo que falta está al final de la sección.
- **Dibujo**: cada pieza es una malla instanciada con sus partes móviles en el sombreador (`an`, `mot`: paso, amplitud, giro de torreta, obra). `Light` pone la luz (HDR, brillo, tono). Tres calidades, a mano en
  el menú (`deriva:orbital-q`) o bajando solas si van más de 32 ms por fotograma. En `sim()`, `S.ev` se vacía **antes** de aplicar las órdenes: si no, se pierden sus avisos.
- **Música**: `sound.calm(true)` al entrar y `calm(false)` al salir. Las canciones de Oleadas no cambian.

**Ampliación del 22-12-2026, 20270105a** (César: que sea completo como los grandes del género: planetas grandes, sistemas, crear el escenario, empezar en mundos distintos,
investigación, motores en las lunas, pantalla completa):

- **Sistemas** (`MAPS`, `cleanSystem`, `systemOf`): ocho hechos y el creador (`deriva/orbital-menu.js`): hasta `MAX_BODIES` cuerpos de radio 16 a 145, con mar, montañas, mineral, a quién orbitan,
  motores que hacen falta y si se puede empezar ahí. El tope de tamaño total es `MAX_AREA`. Los sistemas guardados viven en el navegador (`deriva:orbital-sys`). Lo que llega de
  otra persona pasa siempre por `cleanSystem`, también en el servidor.
- **Aterrizaje** (`S.land`): con alguna persona en la partida y sin aterrizaje automático, cada uno elige zona (o cualquier suelo) antes de empezar; a los 120 s aterriza solo. Cada bando puede
  tener su mundo (`at`), su Comandante (`cls`, `CLASSES`), equipo y color; el invitado cambia los suyos con la acción `me` de la sala. Hay una prueba de que nadie cae encima de otro en ningún mapa.
- **Lunas**: cada cuerpo pide sus motores (`need`, según el tamaño). Con todos puestos se lanza contra un mundo o se lleva a la órbita de otro (`sm`, `o: 1`) con lo que tenga encima.
  Si pierde un motor por el camino, se queda. Rompe el mundo entero (`breaks`) salvo que sea de las que mueve un solo motor y mida menos del 34 % de su radio: esa deja un cráter (`scars`). El Perforador (`dr`) rompe el mundo en el que está, y el
  arma de un mundo de cristal pide sus cinco resonadores.
- **Investigación** (`TECH`, `TECH_COST`, laboratorio): once ramas de tres pasos para todo el bando. Se puede quitar en los ajustes (`OPTS`: aterrizaje, cómo se pierde, economía, investigación, tope de unidades, recompensa).
- **Rutas en mundos enormes**: a más de 36 casillas se comparte un camino por bloques de 16; cerca, uno pequeño; y en campo abierto se va recto sin pedir camino. Las memorias (`T.fields`, `T.near`) tiran
  **lo más viejo**, nunca todo: vaciarlas de golpe hacía recalcular 38 000 caminos. `around()` reparte las piezas en cubos para no mirar a todas en cada disparo. Con 2300 piezas en guerra: de 212 a unos 45 ms por paso (hay 100).
- **Bots**: el Comandante no se aleja de casa y se retira herida; con mucho mineral hacen más silos, más titanes y mandan la luna; sueltan los misiles de tres en tres, porque uno lo para un paraguas.
  Medido el 22-12 entre bots: Normal 9–1 a Fácil, Difícil 18–6 a Normal, Brutal 7–2 a Difícil.
- **Pantalla completa**: botón y Mayús+F. Salir de ella no abre la pausa de Oleadas.
- Sin hacer: segunda vista en pantalla, ejército compartido entre aliados y repetición de la partida.

**Tercera entrega, 20270106a** (César: círculos que se vean, pausa, tropas rápidas, mejores gráficos, tutorial, ver a los bots y mundos enormes con mar):

- **Entrada «Click Noiz»**: la sección se llama como la comunidad y al abrirla se elige juego (`toTitle()` en `engine.js`, `.dv-modes`; portadas en `deriva/img/`). `titleStation()` es la portada de siempre de DERIVA.
  Un juego nuevo es otra tarjeta ahí. El de estrategia se llama Aniquilación Planetaria (César, 29-12-2026); hasta entonces, Guerra Orbital. En el código sigue siendo `orbital`.
- **Lo que se ve al elegir** (`orbital-hud.js`): elegir y construir arrastrando dibuja su círculo sobre el suelo; Alt o el botón Caja/Círculo cambia la forma. Pausa con opciones; contra bots el tiempo se para.
- **Choques** (`orbital-break.js`): caída, rotura en trozos y onda. Solo dibuja; las reglas no cambian.
- **Economía**: de flujo, como la del género: mineral y energía por segundo, y si falta algo todo va más lento a la vez. Las proporciones entre extractor, planta, fábricas y tropas salen de comparar
  las tablas públicas del original; lo avanzado rendía poco para su precio y se subió.
- **Velocidad**: tierra ×1,36, mar ×1,4, aire ×1,22 y órbita ×1,25, y giran más rápido. Si se vuelve a tocar, pasar `obediencia.mjs`.
- **Bots en el mar**: hacen astilleros, barcazas y flotas si su mar tiene al menos 300 casillas y el 10 % del mundo. `spotFree` descarta los yacimientos donde no se puede construir (se atascaban pidiéndolo).
- **Mundos únicos enormes**: `pontos` (R 140, 66 % mar) y `pangea` (R 136, 42 % mar), ocho bandos y sin lunas.
- **Tutorial** (`orbital-tutor.js`): doce pasos con comprobación, también con el dedo. **Mirar** (`this.watch`): todos los bandos pueden ser bots; la cámara va sola a donde se pelea hasta que la mueves.
- **Mando de administrador** (`orbital-god.js`): solo con permiso del servidor y en guerras sin más personas, porque cambia `S` directamente y descuadraría a los demás.
- **Calidad**: automática de serie (`pace()`), o baja, media y alta a mano (`deriva:orbital-graf`). La alta lleva sombras de 4096, oclusión ambiental, nitidez, hierba (`orbital-grass.js`) y relieve fino del suelo.
- **Lo que cuesta dibujar un mundo**: casi todo es el sombreado del suelo. `tiles()` lo parte en cuadrados y `cull()` no manda lo que tapa el horizonte, tampoco los árboles; en baja y media el relieve sale de
  derivadas (`FAST`) en vez de leer más texturas. En la gráfica integrada del PC de César, Pangea a 1366×768: alta 27 fotogramas por segundo, media 43 y baja 47.
- **Medido entre bots** (cuatro partidas por pareja): Normal 3–1 a Fácil, Difícil 4–0 a Normal, Brutal 4–0 a Difícil (en dos mapas). Diez mapas simulados sin valores raros.

**Música nueva y bots que no se paran, 20270107a** (César: música nueva para todos los juegos, acorde al estilo de cada uno):

- **DERIVA** (`deriva/music.js`): once canciones de oleada y tres de jefe nuevas, delante en la lista de cada era; las de antes siguen entre ellas. Instrumentos nuevos: `theremin`, `organ` y arpegio de
  `marimba`; ritmos `half`, `steppa`, `indus` y `samba`. `low` baja los graves de una canción que tape al resto.
- **Aniquilación Planetaria** (desde `20270129m` solo de reserva, si no baja la música grabada: ver esa versión) (`control/score.js`, `ORBITAL`): una orquesta pequeña con un tema por tipo de mundo y otro de menú. Tres capas según el combate: calma (cuerdas, arpa y melodía a ratos),
  alerta (chelos) y guerra (tambores, trompas y coro). Cambia al acabar la frase de ocho compases; entre el menú y la guerra, en el compás siguiente. `finale()` cierra con victoria o derrota.
- **Juego de las Puertas** (`PUERTAS`, el mismo fichero): un tema por fase. Suena solo dentro de una sala, con la página delante y tras tocar algo; el botón «♪ Música» la quita y se recuerda.
- **Al componer**: cada compás empieza en una nota de su acorde, y hay una prueba que lo comprueba. Todo lo toca el navegador, salvo Aniquilación Planetaria, que lleva la suya grabada.
- **Bots parados** (fallo desde 20270105a): si veían algo caro en una luna, mandaban allí a todo el ejército sin tener cómo cruzar, la orden fallaba y la guerra se quedaba quieta para siempre (Gran Mundo,
  desde el minuto 25). Y con las bases en islas distintas (Pontos) llenaban el tope con tropas de tierra que no cruzan: ahora, a partir de 20, solo barcos y aviones. `target(true)` solo mira el mundo propio mientras haya un rival en él, y desde el minuto 25 van a la base más cercana. Hay prueba.

## El Pasillo (quitado)

Hubo un segundo modo, El Pasillo (tower defense clásico por niveles, 17-12-2026). César pidió el 21-12-2026 quitarlo del todo: no le gustaba.
Se borraron sus ficheros, su botón, su progreso (`save.pasillo` ya no se guarda) y su sitio en el ranking. No lo recuperes.

## Primera persona

Botón **1.ª persona** o **F2**, en preparación y en combate, con teclado y ratón (ni en el móvil ni en las incursiones). La hizo ChatGPT (PR 237 a 239) como
una escena aparte, oscura, con todos los Vítreos iguales y las torretas como cajas; César pidió el 17 de diciembre de 2026 que se vieran bien los enemigos y las torres y
que lo que pase sea lo mismo que desde arriba. Desde entonces:

- **Es la misma escena** (`helmet.js`, `render`): `g.batcher` dibuja `g.scene` con la cámara de los ojos, así que modelos, rayos, peligros y ataques de jefe salen solos, también los que
  se añadan. Solo cambian la luz (siempre hay un mínimo, salvo en el eclipse), la niebla lejana y el cielo, y se esconden tu marine y lo que tengas encima. Al terminar el fotograma se
  deja todo como estaba. Lo que pasa no se vuelve a dibujar aparte.
- **El interior es propio** (`shell.js`; César: «se supone que estás en una estación»): alrededor del mismo suelo, paredes de 4,4 en las salas (ventanales y techo de cristal entre vigas: se ve el
  espacio y los jefes que no caben) y de 3,2 en los pasillos, que van cerrados; marcos y nombre en cada compuerta y cartel de la sala a la que entras. Es solo decorado, no choca ni decide nada;
  se rehace al cambiar el suelo, un agujero, lo que se come un jefe o un módulo que se suelta. Nadie se marca ni se apunta a través de una pared (`clearView`).
- **Mismo ritmo y misma dificultad**: sin cámara lenta (antes iba a 0,72×), siempre a x1. Medido con `parity()` (`.claude/deriva-dev/fp.js`): oleada 84 de HijoDelVerso, 30 s, mismo sitio,
  tres semillas: reactor al 100 %, 64–94 piezas perdidas y 0,5–2,8 % del daño del marine, igual en las dos vistas.
- **Puntería** (tecla T, `AIMS`): *con ayuda* (de serie: la bala se dobla hacia quien está a menos de ~4° de la mira), *automática* (además dispara sola a lo de delante, a 7,5 casillas
  como desde arriba) y *libre*. `think()` decide en cada paso; `shotAt()` da rumbo e inclinación. La bala sale del ojo y se ve salir del cañón (`muzzle`).
- **Altura de los ojos** `EYE_HEIGHT` = 1,8: por encima de barricadas y torretas (1,1 a 1,5) y de los muros (1,2), para ver el combate entero.
- **Visor** (un `canvas`): vida y nombre de los que importan, vida de lo tuyo dañado, ✕ en lo roto, compuertas que ceden, triángulos alrededor de la mira con cuántos hay donde no miras,
  arco rojo hacia quien te pega, radar (lo de delante, arriba) y plano con Tab. Mayús marca el camino al reactor; un monolito se marca solo.
- **Manos**: 1–9 elige torreta, clic la pone donde miras (la rueda cambia el nivel), B repara y F mejora lo que tienes delante, al precio de siempre. Los paneles `build`, `select` y `dozer` no se abren.
- Una elección o caer te sacan; **vuelves solo** al terminar (`resume`). F2 o Escape salen de verdad.
- El detalle de la multitud cuenta solo a los que están en pantalla (`helmet.sees`). Usa el Núcleo gráfico como la otra vista. En la oleada 348 de César, 2,7 ms por fotograma frente a 5,6 desde arriba (dibujo y preparación, con interior).
- **Todo lo iluminado desaparecía un instante** cuando el Núcleo gráfico cambiaba las sombras: el mapa de sombras se tiraba y no se rehacía hasta varios fotogramas después. `drawFrame` lo
  rehace en el acto. Pasaba en las dos vistas, desde que hay Núcleo gráfico (PR 234).

### Vista táctica (20261230a)

- En escritorio, la previsión agrupa las entradas programadas en 28 intervalos. El botón de inicio queda accesible con listas largas. F3 oculta y recupera herramientas durante el combate. Conservar la vida del marine, la integridad del reactor y las habilidades. Revisar también F3 → F2 → F2 y el final de oleada.
- **Que todo quepa** (lo pidió César): `fit()` en `.claude/deriva-dev/fp.js` dice qué se sale de la pantalla o pisa a otra cosa. Pásalo a 1024×640, 1366×650 y 1920×940, preparando, en combate y con jefe. La barra del jefe va debajo de los recursos y la de construir se encoge en vez de cortarse.
- tactical.js agrupa los haces en una llamada y reutiliza recursos para los anillos del reactor y las explosiones. models.js contiene los detalles del suelo y la estación. Al medir, comparar con la misma semilla, base, resolución y paso de simulación. Medir aparte tiempo entre fotogramas y preparación en CPU. Las pruebas específicas están en tests/deriva-umbral.test.mjs.

## Navidad de 2026: fusión, piezas nuevas, retos y oleadas con regla (20270126a)

Primer lote de lo que pidió César el 24-12-2026: más contenido, probado con partidas simuladas, sin perder nada de lo que ya funciona. Todo esto se abre poco a
poco con las filas `gen: 2` de `DRIP`: `save.drip2` es la oleada en que cada partida las conoció, así quien va por la 365 las recibe repartidas en treinta oleadas
y quien empieza, a su hora (`opensAt`). Las pruebas están en `tests/deriva-novedades.test.mjs` y juegan de verdad con `helpers/sin-pantalla.mjs`.

- **Fusión** (`piezas.js`, `s.fu` en cada pieza): cuatro torretas iguales pasan a ser una Mk II, cuatro Mk II una Mk III y cuatro Mk III una Mk IV (`FUSE_AT`: desde la
  110, 260 y 500). Solo se unen **cuatro que se tocan**, en fila o en cuadrado de 2×2 (`mates`, `groups`): nunca se coge una que esté en otro sitio. Por cada nivel pega `FUSE_K` (×1,6) sobre las
  cuatro, aguanta `FUSE_HP` (×1,5) y llega una casilla más; gasta la energía de las cuatro. Dispara a varios a la vez para que no se desperdicie el golpe. Igualar niveles cuesta la
  diferencia. Se deshace gratis («Separar»). El botón de Estación une solo los grupos ya preparados. Sirve para el lag (una base de la
  oleada 1000 pasa de 2052 piezas a 321) y para ver mejor la base. `fu` va siempre de último parámetro en las funciones del modelo.
- **Cuatro piezas que hacen lo que ninguna torreta**, con tope por oleada (`pieceMax`): cinta (`belt`, empuja a quien la pisa; F o el botón la gira), escotilla
  (`trap`, tira al vacío a quien cabe), grúa (`crane`, coge a uno y lo suelta sobre los demás) y altavoz (`speaker`, golpea con el ritmo de la música). Las dos
  primeras son `flat`: no cierran el paso ni entran en `structAt`. Ayudan, pero no sustituyen a las torretas: solas mueven el reactor de 0,5 a 0,7-1.
- **Retos** (`retos.js`, `CHALLENGES`, `challengeFor`): uno pequeño en cada oleada sin jefe, visible antes de empezar y en el cuadro de la oleada. Pagan esquirlas, más
  cuanto más larga es la racha (`challengePay`), y cada cinco seguidos cae una cápsula junto al reactor (`openCapsule`: tres torretas suben un nivel, todo reparado
  o el botín de una oleada). Fallar uno solo corta la racha.
- **Última carga** (`CHARGE`, `Retos.lastCharge`): cuando ya no entra nadie más y quedan pocos (o pasan 38 s), los que quedan corren a la vez a por el reactor: fuerzan
  las compuertas, van a la velocidad justa para llegar juntos en unos 18 s, reciben el doble y muerden la mitad. Si aun así aguantan 26 s, se desgastan (`WEAR.rush`).
  Quita el minuto y medio de perseguir rezagados: con las partidas de hoy cada oleada acaba entre 8 y 55 s antes y se gana igual. No hay carga con jefe vivo.
- **A los mandos** (`mandos.js`): Intro con el ratón sobre una torreta, en plena oleada, te mete dentro. Cada tipo se maneja a su manera (el riel se carga y se suelta, el láser
  se mantiene, el mortero se apunta al suelo…). Pega 1,5 veces tu arma más 2,5 veces la torreta; lo que atraviesa pierde un 22 % por criatura. Los golpes a ti van a la torreta. En
  primera persona ves el cañón por delante. Intro, clic derecho o esquivar para salir.
- **Oleadas con regla** (`reglas.js`, `RULES`, `ruleFor`): una de cada ocho (`n % 8 === 5`, nunca con jefe, suceso, desacople, irrupción ni tema). Concierto (dispara en el
  golpe), suero gigante, la bola de demolición, bucle temporal (ecos tuyos repiten lo que hiciste) y fallo de simulación (píxeles y monedas con puntuación). `Reglas.end`
  deja siempre el juego como estaba: lo comprueba una prueba con las cinco. La recreativa cambia `g.pixel`, que además dibuja menos.

Para comprobar partidas enteras: `node tools/deriva-sim/partida.mjs <partida.json> --oleadas 3 --manos 0.7 [--motor <otra carpeta control>]` juega con alguien al mando y compara
dos versiones. La partida de quien no toca nada no sirve para medir la dificultad (regla de César: medir con alguien jugando).

## Aniquilación Planetaria: sistemas nuevos, obras en línea y aviones quietos (20270129b)

Lo pidió César el 29-12-2026.

- **Elegir otro juego no hacía nada**: el motor guardaba el aviso de volver a la portada en `this.home` y la escena de la estación lo pisaba. La escena es ahora `mainScene` (hay una prueba).
  `play('war')` también funciona con una estación a medias: la guarda y la cierra antes.
- **Aviones quietos**: en `idle()` van a su puesto y se quedan parados en el aire (`e.rest`). Solo la patrulla (P) los tiene volando; si ven a alguien, atacan y vuelven.
- **Obras que no se estorban**: `fitPlace()` busca el sitio libre más cercano (hasta 9 casillas, sin cambiar de isla) contando edificios, vetas y las obras en la cola (`planned()`). Lo usan la silueta
  del ratón y la orden `bd` de los jugadores; los bots eligen su sitio como antes. Los muros, las vetas y los polos no se mueven de donde se piden. Si al llegar alguien ha ocupado el sitio, se corre una vez.
- **Arrastrar una obra hace siempre una fila**; con Alt, un círculo. Los extractores, al revés: círculo que coge las vetas de dentro y, con Alt, línea (César, 29-12). Lo pedido y sin empezar se ve como una silueta azul. El botón Caja/Círculo solo cambia cómo se eligen unidades.
- **Al aterrizar**, los sitios se numeran 1, 2, 3 y las vetas salen escritas debajo (antes el número eran las vetas).
- **Sistemas** (`MAPS`, por dificultad): Tierra Firme, Las Gemelas (`apart`: cada equipo en su mundo), Mil Millas (`isles`: `islesOf` pone una isla por bando y tres islotes más por cada una), Pangea,
  Cielo de Piedra, La Corona, Los Siete y Duelo en Kepler. Los anteriores llevan `old: true`: no se ofrecen, pero no se borran, porque los usan el tutorial y las salas ya creadas. Tipo de mundo nuevo: `sabana`.
- **Equilibrio** (`node tools/orbital-sim/duelos.mjs [mineral] [nivel]`: todas contra todas con el mismo mineral). La Tormenta ganaba a todo: menos vida y daño. Ascua, un poco menos. Tirador, más barato.
  La fragata Delfín lleva antiaéreos y cargas contra submarinos; Narval y Mantarraya, mejor defensa antiaérea. El Espejo solar cuesta 1.300 (900). Una luna que cae abre un cráter algo menor
  (`CRATER`) y un gigante gaseoso solo da para cinco cosechadoras (`GAS_ROOM`). Bots en los sistemas nuevos (dos partidas por pareja): cada nivel gana 2–0 al de abajo.

**Bots nuevos e iconos por tipo, 20270129c** (César: los cuatro niveles difíciles, que se adapten, un Brutal de locura con estrategias sucias, y reconocer cada unidad de un vistazo):

- **Cómo piensan** (`think`, sección «Bots» de `control/deriva-orbital.js`): `look()` recuerda en `s.ai` lo que han visto del enemigo (nunca miran donde no ven) y `rate()` da a cada unidad un valor contra ese ejército con la tabla
  `COUNTER`. La tabla sale de duelos a igual coste: si cambian las cifras de una unidad, se rehace con `tools/orbital-sim/duelos.mjs tabla`. Con eso deciden qué fabrican, qué defensas ponen y por qué lado, cuándo atacan y a quién. Mandan exploradores y sondas,
  saquean extractores, juntan la tropa antes de golpear, se retiran a repararse y bombardean lo caro sin antiaéreos.
- **Economía:** primero manos. Lo que frenaba al bot viejo era tener el mineral lleno y nadie que lo gastara. Una gran obra a la vez mientras es pequeño, y ninguna si tiene menos ejército que quien viene (`thin`, `heavy`).
- **Niveles** (`LEVELS`): Fácil ×1,2 de economía y piensa cada 2 s; Normal ×1,5 y 1,2 s; Difícil ×1,9 y 0,8 s; Brutal ×2,5 y 0,5 s. La ventaja es de recursos y reflejos, no de visión.
- **Trampa de las arañas** (solo Brutal, `tricks`): si ve al Comandante con poca guardia, o le sobra mineral, junta decenas de Arañas explosivas y las lanza todas contra ella. Contra una base bien defendida no lo intenta: medido, ahí pierde partidas.
  Una Araña explosiva con objetivo ya no revienta contra el primer edificio que toca, tampoco la del jugador. Hacen falta unas 35-50 a los 3 minutos y más de 70 a los 7.
- **Medido** (partidas entre bots): el Brutal nuevo gana 29 y pierde 1 (y una sin acabar) contra el de antes en ocho mapas; en Pangea, siempre desde el primer puesto. Entre niveles, en duelo: Normal 4–1 a Fácil, Difícil 5–0 a Normal, Brutal 4–1 a Difícil; en corona, 3–0, 2–0 y 1–0 (tres sin acabar en 13 minutos). El Fácil nuevo
  gana 4–1 al Normal de antes.
- **Carga:** `crowd`, `go` y `sight` descartan rápido lo lejano (`WIDEST`); la partida sale idéntica y un 20 % más barata. Ocho Brutales a la vez siguen siendo mucho: unos 10 ms por paso a los 4 minutos y más de 30 a los 6.
- **Iconos** (`orbital-roles.js`): un dibujo y un color por oficio (constructor, asalto, antiaéreo, bombardero, kamikaze…), iguales sobre la unidad, en las tarjetas y en el arsenal. El borde dice dónde se mueve: círculo en tierra, rombo en el aire,
  casco en el mar y hexágono en órbita; su color es el del bando. De lejos se juntan con su número. Ajustes → «Iconos sobre las unidades»: siempre, solo de lejos o no. Una unidad nueva coge su oficio de sus cifras (`roleOf`).
- **Varios constructores, una obra:** si uno la termina antes de que lleguen los demás, estos siguen con lo siguiente en vez de hacer otra al lado; y si el sitio se ocupa, todos se corren al mismo.
- **Móvil apaisado:** el juego mide lo que la pantalla y los paneles ya no se pisan ni se cortan.

## Las tarjetas de novedades no paran el juego (20270127b)

La tarjeta de la oleada 333 y las de los siete encuentros especiales (412, 478, 535, 635, 712, 785 y 875) daban error al ganar la oleada anterior: les faltaba la lista
de rasgos o de ataques. Ahora una tarjeta que no se puede dibujar se salta (`renderNews`) y `tests/deriva-tarjetas.test.mjs` dibuja las de las 1500 oleadas.

## De la 1000 a la 1500 (20270127a)

Segundo lote de lo que pidió César el 24-12-2026: «por lo menos hasta la oleada 1500 tiene que haber muchísimo contenido». Entre la 1000 y la 1500 nunca pasan 26
oleadas sin algo que no se haya visto (lo vigila `tests/deriva-lejos.test.mjs`).

- **Diez jefes, uno cada 50 oleadas** (`control/deriva/eones.js`; las piezas para montar cuerpos, en `cuerpos.js`, que comparte con `titans.js`). Cada uno tiene su cuerpo, su
  forma de moverse, un ataque que no usa nadie más y tres trofeos: el Ojo de la Tormenta (1050, solo se está a salvo dentro del ojo), la Arquitecta (1100, dibuja cañones que
  se borran pisándolos), el Ermitaño (1150, se pone tus mejores torretas de concha y te las devuelve), la Marea Gris (1200, 360 cubos que comen barricadas y se vuelven
  martillo), el Tahúr (1250, tres cartas en el suelo y eliges tú), Cetus (1300, bucea bajo la estación y salta), el Recaudador (1350, aspira tu chatarra), el Péndulo (1400,
  nunca se para), el Otro Jugador (1450, un cursor gigante que selecciona tu base) y LÁZARO, la primera (1500, la estación original en pie).
  `SetPieceRun.live` es lo que hace cada uno en cada paso y `SetPieceRun.fell`, al caer. Lo que se lleva el Recaudador se guarda en `run.gold` y `save.vault`: vuelve siempre,
  también si pierdes, abandonas o cierras la página (`refund`, `normaliseSave`). Las torretas prestadas llevan `s.lent`.
- **Doce sucesos** (`control/deriva/lejos.js`), y cada uno cambia lo que haces durante medio minuto: No parpadees (1015, los que miras son de piedra), El Público (1035, ojos que
  piden cosas), El suelo quema (1065), La flor (1085, cura a quien controla su círculo), Frente de tiempo (1125), Reactores de mentira (1165), Tregua (1215, cantan «Noche de
  paz»; una habilidad la rompe), Los que quedaban (1315, seis personas corren al reactor), El trilero (1365, cambia tus torretas de sitio y las devuelve), Cable suelto (1385,
  se coge y es una manguera de rayos), Punto de guardado (1435, a los veinte segundos vuelve todo como estaba menos el dinero) y Títulos de crédito (1465, las letras aplastan).
  Lo que cambian (velocidad, posición, `g.truce`) se deshace en el `end` de su efecto, que `hz.clear()` llama siempre.
- **Encadenados** (mutación, 1285): van de dos en dos y casi la mitad del golpe se lo lleva el otro (`bondOf`, `chains`).
- Pasada la 1000 había dos sucesos en cada oleada y por eso las **oleadas con regla** no salían nunca: ahora una de cada ocho queda libre para ellas (`stationEventsFor`).

Medido con la partida de César crecida hasta cada jefe y todo fusionado, con alguien jugando (`partida.mjs --manos 0.7`): duran de 170 a 230 segundos; dos se pierden por poco
y las demás se ganan con el reactor entre el 21 y el 78 %.

## El Domador (20270128a)

Una jaula lanzada en plena pelea (tecla «+», habilidad `cage`) se queda con el Vítreo más raro que muera dentro: una cría que lucha con el jugador, crece y se funde con otra.
Reglas puras en `control/deriva-tamer.js`; figura, instintos y panel Corral en `control/deriva/domador.js` (`class Tamer extends Mercs`). Pruebas: `tests/deriva-domador.test.mjs`.

- **Cuándo abre:** en la oleada 40 de una partida nueva; en las avanzadas, una oleada después de llegar (`DRIP`, `save.drip3`). No sale en misiones ni en asaltos.
- **Jaula:** abierta 6 s, una por oleada (dos con 22 especies). Si no cae nadie dentro, no se gasta.
- **Corral:** caben 8, de nivel 1 a 30, y luchan de 2 a 4 según las especies conocidas. Escalones (`PET_STEPS`): 3 fundir, 8 vuelven antes, 14 tercera correa, 22 dos jaulas, 32 jaula ancha, 44 más brillantes, 58 cuarta correa.
- **Instintos:** 13, uno por familia de Vítreos (`INSTINCTS`); al fundir dos, la cría conserva el cuerpo de una y suma el instinto de la otra. Una especie nueva cae en uno sola (`instinctOf`).
- **Fuerza, medida y ajustada; no subirla:** parte del daño total en las oleadas 366-368: crías 2-6 %, tres de nivel 18 un 7-13 %, cuatro al máximo 12-17 %. Aguantan 14-28 s en lo más gordo (`petStand`) y vuelven en 12 s.
- **Nada se pierde:** ni al caer, ni al perder la oleada, ni al empezar de nuevo (allí el nivel tiene tope por oleada). `cleanPets` limpia la partida al cargar.
- **Primera persona:** el nombre encoge con la distancia, la cría no tapa la vista si se te echa encima y la captura la dice el visor.

## El Mercader extraño (20270128b)

Cada 40 oleadas (12, 52, 92…), entre una y la siguiente, atraca alguien junto al reactor y ofrece tres tratos: se coge uno o ninguno. Se va al empezar la oleada.
Reglas en `control/deriva-merchant.js` (`save.trader`), figura y mostrador en `control/deriva/mercader.js`. Pruebas: `tests/deriva-mercader.test.mjs`.

- **Cuándo:** abre en la 52 (`DRIP`, `gen: 3`, cuatro oleadas después en partidas avanzadas; la primera visita llega en cuanto abre). Nunca justo antes ni después de un jefe, ni en misiones, ni en la vuelta tras caer. Los trofeos van antes.
- **La oferta se guarda** y sale de la oleada (`rng`), así que recargar no la cambia. `dealOk` descarta lo que no se puede cumplir.
- **Tratos:** barajar (−6 a la mejor torreta, +9 al azar), jefe suelto en la próxima oleada (oleada y media de chatarra si se gana; si se pierde, desaparece), la música por tres oleadas (oleada y media de esquirlas), la sombra (+6 % de carrera; se puede devolver en otra visita), la caja (se abre a las diez oleadas ganadas) y cambiar a uno del corral por una especie nueva.
- **Regla:** ningún trato vale mucho más de una oleada y media de ingresos.
- El jefe suelto entra en `buildSchedule` con `caged: true` y en la clave de `waveSchedule`. La música se calla con `Sound.silence`, sin tocar el volumen guardado.
- Los bots eligen al azar (`career.js`) y las pruebas apagan la pantalla con `g.chooseDeal = () => false`.

## Manos, brillo y muertes (20270128b)

- **Primera persona** (`control/deriva/manos.js`, `class Hands`): brazo izquierdo esculpido sobre el rifle, retroceso con dos muelles, el arma va un poco por detrás de la mirada, suelta vapor al dejar de disparar y la mano se suelta para lanzar habilidades o construir. Solo es imagen: ni daño, ni cadencia, ni puntería.
  El brazo sale de `control/marea/arm.js`, horneado en `control/deriva/brazos.js` con `node tools/deriva-brazos.mjs` (los invitados no pueden leer los ficheros de Última Señal). Pruebas: `tests/deriva-manos.test.mjs`.
- **Brillo** (`control/deriva/brillo.js`): halo alrededor de lo que brilla. Solo con los cinco sistemas del Núcleo gráfico al máximo (`Nucleo.shines`), y es lo primero que se quita si faltan fps (`glow`, se recuerda en el equipo; «Bonito» lo devuelve). Se suma sobre la imagen ya dibujada: apagado, el coste es el de antes. Encendido, 1,4 ms en una gráfica integrada y nada medible en una buena.
- **Muertes** (`control/deriva/muertes.js`): seis maneras según la familia (`wayOf`): saltan, caen del aire, vuelcan, revientan, se van en humo o se quiebran. Solo mueven el cuerpo que ya existe.
- **Entradas:** los grandes sacuden la compuerta al pasar (`barge`).

## Manadas al reactor y jefes 850-1450 (20270128c)

- **Problema:** desde la 450 las oleadas normales acababan con el reactor al 100 %. Subir vida y daño a todos no lo arreglaba y hacía imposibles los jefes.
- **Manadas** (`addPacks`, `PACK`): cada oleada normal desde la 450 aparta un 12 % de su peso (18 % desde la 850) para dos grupos de los que van al reactor, cada uno por una compuerta, al 35 % y al 70 % de la oleada. De la 1 a la 449 las oleadas son idénticas a las de antes (`tests/deriva-manadas.test.mjs`, con huella).
- **Coraza:** torretas, robots y aliados juntos solo abren una parte de su vida por segundo (`packSecs`: 18 s, 40 s desde la 1200), valgan lo que valgan. Los disparos y habilidades del jugador la atraviesan, hasta un 30 % por golpe. No hacen caso a señuelos ni cebos. Se responde con frío, muros y yendo tú.
- **Mordisco** (`packBite`): del 0,6 % al 1 % del reactor por golpe; cuando ya han quitado un cuarto en esa oleada, casi nada. Solas no tumban el reactor.
- Se ven con un aro naranja; la ficha de la oleada lo avisa y VERA dice por qué compuerta entran.
- **Jefes:** más vida y presión del 850 al 1500 (menos el 1400). Del 500 al 800, igual.
- **El Peregrino (450)** moría a cuarenta casillas del reactor porque el frío lo dejaba al 10 % de velocidad, tuviera la vida que tuviera. Ahora rompe el hielo en cada fase (`SOLO_CHILL.min`: 34 %, 60 % y 90 %) y llega al final del combate.
- **El Otro Jugador (1450) y LÁZARO (1500):** duran más (`secs`: 80 y 100 s como mínimo) y su golpe al reactor cuesta más de cortar (`cut`: 4,2 % y 3,7 %). Subir solo la vida no hacía nada: la defensa les cortaba todos los golpes.
- Medido con una partida crecida y alguien al mando (0,7), reactor al ganar: 450 0,49-0,84 · 850 0,46 · 1000 0,17 · 1100 pierde y 0,33 · 1450 0,46-0,69 · 1500 0,58. Oleadas normales: media 0,93, mínimo 0,27.
- Para mirar qué les pasa: contar mordiscos y distancia mínima al reactor por manada, no solo si se gana.

## Pantalla completa y Esc (20270129a)

- `control/deriva/pantalla.js`, compartido por los tres juegos. En pantalla completa el navegador se queda con Esc salvo que la página lo pida (Keyboard Lock). Chrome y Edge lo dan; mantenerlo pulsado sale siempre, y eso no se puede quitar.
- **Brave lo tiene apagado por sus escudos** (`navigator.keyboard` es `null`); Firefox y Safari no lo tienen. Ahí se explica una vez por visita: apagar los escudos en la página o usar F11. Con F11 el juego llena la ventana él solo y Esc es suyo.
- Si aun así el navegador saca de la pantalla completa, el juego sigue llenando la ventana, hace lo que haría Esc y vuelve con el siguiente clic.

## Aniquilación Planetaria: nombres, titanes, portales y PC flojo (20270129d)

- **Nombres** (los de ahora están en `20270129m`; César, 29-12-2026): Comandante; robots Obrero, Soldado, Enjambre, Araña explosiva, Bastión, Tirador, Mecánico y Coronel; blindados Explorador, Constructor Blindado,
  Rodador, Antiaéreo, Ascua, Constructor Veloz, Coloso y Trueno; aire Colibrí, Ibis, Halcón, Águila, Moscardón, Albatros, Cóndor y Pelícano. Los ids no cambian (`capitana`, `chispa`, `batidor`…).
- **Luna que cae**: en `worlds()` se guarda dónde ha dado (`b.fell`) y se rompe ahí. `Fall` pinta un chorro por propulsor y la cola de fuego, que solo se enciende en los últimos 5,5 s;
  `Shock` corre por el suelo desde el golpe y deja el cráter caliente; `Break` con `quick` es la luna deshecha. En GLSL, nunca `pow()` de un valor interpolado sin `clamp`: da NaN y el brillo lo convierte en bolas blancas.
- **Piezas que se mueven** (`orbital-models.js`): patas de araña (`CREEP1/2`), rodillas (`KNEE1/2`), aro del portal (`GATE`) y latido (`PULSE`). `piece(k, true)` es la misma pieza con menos caras:
  se usa de lejos y en calidad baja. Los titanes la llevan siempre buena en media y máxima.
- **Calidad**: PC flojo (-1), baja, media, máxima y automática, que empieza en máxima en PC y baja sola si va lento. Se guarda en `deriva:orbital-graf`; los ajustes sueltos (resolución, sombras,
  hierba, chispas, límite de imágenes, destellos), en `deriva:orbital-gfx`. Con 400 unidades a 1920×1080 en una gráfica integrada: máxima 65 ms, media 45, baja 23 y PC flojo 14.
  Casi todo el coste es de píxeles (el suelo), no de piezas: lo que más ayuda es bajar la resolución.
- **Ocho personas**: caben en los sistemas de 8 plazas. Las pruebas meten a ocho a la vez en la sala y comparan la partida paso a paso. Antes, el octavo podía quedarse fuera con «Esa sala no existe»
  (seis reintentos no bastaban) y la lista daba por llena una sala con sitio. Si quien creó la sala se va, la partida se acaba para todos; si se va otro, sigue un bot y puede volver.
- **Quién puede entrar**: todas las cuentas ven DERIVA y Aniquilación Planetaria. Última Señal sigue pidiendo `games:all`.

### Colas, sitios por jugador y la caída del Comandante (`20270129e`)

- **Colas**: cada unidad y cada fábrica guardan hasta `QUEUE` (400) órdenes. Antes eran 60 y lo que pasaba de ahí se perdía sin decir nada; ahora, si se llena, sale un aviso (`full`).
  Con el tope de unidades alcanzado, las fábricas esperan y siguen solas cuando cae alguna; desde `20270129f` también se avisa.
- **Sitio y equipo de cada jugador** (`sys.seats`, `[{b, x, y, z, team}]`, hasta 8): en el creador, «Dónde sale cada jugador». Se elige un jugador y se toca el mapa plano del mundo (`drawMap`, `putSeat`), que rechaza
  mar, montaña, islas pequeñas y sitios a menos de 12 unidades; `spread` los reparte. `cleanSystem` los limpia y fija la semilla de esos mundos, porque un sitio no vale en otro terreno.
  `seating` dice qué sitio tiene cada bando y `takeSeat` lo cambia: quien manda en la sala puede intercambiarlos, un invitado solo coger uno libre. El equipo va con el sitio.
  Quien tiene sitio no elige zona; si lo tienen todos, no hay fase de aterrizaje. Un sistema sin sitios funciona como siempre.
- **La caída** (`deriva/orbital-drop.js`): la cápsula baja ardiendo, frena, golpea, se abre en cuatro pétalos y sale el Comandante. Es solo dibujo: en las reglas ya está en el suelo. Dura 5 s y se salta con
  cualquier tecla o clic. Solo se ven las cápsulas de tu bando y tus aliados, para no delatar dónde cae el rival. Si se entra tarde o se vuelve a entrar, no sale.

### La estrella en el centro (`20270129i`)

- Con dos o más mundos «Alrededor de la estrella», en el centro hay una estrella (`S.star`, su radio) y cada mundo tiene su órbita. Antes el primero hacía de centro. Con uno solo, ese mundo es el centro y no hay estrella (`S.star` 0).
- En la vista del sistema la luz sale de la estrella (`makeStar`, `lamp`, `sunV` de cada mundo), lo no explorado se aclara (`WIDE`) y se esconden los botones de construir. Desde el suelo todo sigue igual: el sol del cielo. Solo cambia lo que se ve, no las reglas.

### Mapamundi y sitios en cualquier sistema (`20270129h`)

- **Mapamundi** (`orbital-mini.js`): abajo a la derecha en PC y arriba a la derecha en móvil. Es el mundo en vista, plano y con la base propia en el centro. Enseña lo que sabe el bando (niebla incluida), sus unidades, los enemigos a la vista con una raya hacia donde van, los edificios enemigos recordados (cuadro hueco), dónde nos atacan (aro rojo) y lo que abarca la cámara. Clic o arrastrar lleva la vista; clic derecho manda a lo elegido. Se pliega y se acuerda. Se repinta 8 veces por segundo (0,07 ms).
- **Sitios en cualquier sistema**: en los ya hechos van en `setup.seats` (`systemOf` los une y fija el terreno con `fixGround`); en los propios, dentro de `sys.seats`. El mapa sale en la propia preparación, en solitario y en sala. Al añadir, quitar o cambiar de equipo, `arrange()` mantiene un sitio por jugador, y manda el equipo del jugador. Cambiar de sistema los borra.
- «Equipos juntos, rivales lejos» (`gather`): cada equipo junto, y los equipos en las puntas opuestas del mundo elegido. «3 contra 1 Brutal» lo monta entero: en sala deja huecos libres para los amigos y solo rellena con bots en solitario.

### Órbita alta, alcances y Suprimir (`20270129g`)

- **Altura de la órbita** (`orbit(R)` en `deriva/orbital.js`): 0,4 del radio del mundo, entre 18 y 42 (desde `20270129k`); antes eran 9 en todos. Solo es dibujo: en las reglas, las distancias se miden sobre el suelo, así que
  el equilibrio no cambia. Lo lanzado sube desde el cosmódromo. `limb` calcula si algo alto se ve por encima del horizonte.
- **Hilo** (`Hud.thread`): cada cosa en órbita cuelga de un hilo con un hexágono en el suelo. Si queda por encima de la cámara, ese hexágono la sustituye y se puede elegir.
- **Alcances** (`reaches`, `Hud.reach`): al elegir algo se ve hasta dónde dispara; en órbita, naranja lo que cubre en el suelo y azul arriba. Varias juntas hacen un solo contorno. Sin armas, lo que ve. Con armas
  orbitales elegidas, el círculo que sigue al ratón enseña qué cubrirían allí. Vale para enemigos, solo mientras se ven.
- **Suprimir** (orden `sd`, `scuttle`): explota lo propio elegido, unidades y edificios. El Comandante y el botón «Destruir» piden confirmar en 4 s.

### Viajes, recogidas y lunas que parten planetas (`20270129k`)

- **Regla:** `breaks(luna, mundo)` decide si se rompe el planeta. La usan las reglas, el menú de la luna y el aviso del suelo. Los bots no tiran una luna donde haya un Comandante de su equipo.
- **`deriva/orbital-trips.js`** (`Trips`), solo dibujo: `path` es la curva entre dos mundos (sale recto hacia arriba y rodea los planetas), `draw` pinta lo que viaja en el planeta y en el sistema, y `wide`
  pone la ruta, cuántas unidades van y cuánto falta. Un portal se ve en el sistema como un destello de un mundo a otro.
- **Subir y bajar:** las reglas dejan las notas `aboard` y `ashore`. La nave baja casi al suelo, un haz sube a cada soldado y al llegar los deja uno a uno.
- **Luna:** `skyAt` da su sitio en cada fotograma, también al cambiar de órbita, y pasa por encima de lo que haya en medio (`dodge`). Los últimos 5,6 s la cámara se coloca sola si se mira la luna o el planeta (`seat`);
  se recupera al tocarla. Desde otro sitio sale un aviso y la L lleva allí. `strike` es el golpe; `CRACK` (2,6 s), lo que tarda en abrirse. Los trozos de corteza se mantienen enteros y solo se suelta una parte.
- **Comandantes** (`caps`): estrella del color de su dueño en el mapamundi, la lista de mundos, el sistema y el planeta, con su nombre. Los rivales, solo si se ven; si no, la estrella hueca marca dónde se vieron por última vez.
- **Ancla:** daño 135 (70), alcance 18 (10), visión 21 (16) y vida 2.800 (2.600). Cuesta 1.300 (1.100) y sigue siendo la más lenta.

### Fusión de cerca, robots por salas, qué se suma y dificultad (`20270129l`)

- **Repartir (H)** (`spreadRobots`): los mismos de cada tipo en cada sala grande (`bigZones`), hasta donde alcance; lo que sobra de un tipo sigue donde acabó el anterior, así que ninguna sala tiene
  más de uno de diferencia. Los mecánicos también; el Guardián se queda contigo. Cada robot tiene su sitio dentro de la sala.
- **Qué se suma:** balizas y escudos, no (cuenta el mejor); amplificadores, sí; torres de reparación, casi nada (`MECH_CAP`). Lo dicen los textos, la Bitácora y, en el panel de cada pieza, «Lo que le llega» (`helpHtml`).
- **Fusión de lo que ayuda:** el doble de radio por nivel y además más efecto: baliza y torre de reparación ×1,25, amplificador ×1,5, escudo `shieldK` (quita 50 %, 60 %, 68 %, 74 %). `shielded` usa el radio
  de la fusionada (antes no lo hacía). El panel enseña una tabla de antes y después (`fuseTable`) y marca en amarillo las cuatro que se unirían (`mark`).
- **Bitácora:** tres secciones nuevas (fusionar y combinar, tus crías, caer) y botones directos (`HOT`). `keys` son otras palabras con las que se busca; `at` usa la oleada en que cada partida abrió ese sistema.
- **Dificultad** (`EDGE`, `edge(n)`): va encima del apretón, desde la oleada 30. En tres días se habían ganado 67 oleadas de 67, casi todas con el reactor entero, y en el motor las partidas de ese día
  aguantaban ×4 de vida y ×2,5 de golpe. Medido con `partida.mjs --manos 0.7` y esas partidas: sin fusionar, la de la 307 baja al 27-34 % del reactor y fusionando se queda en 82-100 %. Los jefes
  no la llevan: ya eran un muro. `sim.mjs` la descuenta, porque no juega fusión, equipo, trofeos ni crías: la dificultad de verdad se mide en el motor (`--fusion 1` une torretas como alguien que piensa).
  Partidas enteras desde la oleada 1 (cuatro, con más y menos habilidad): nada aprieta hasta la 110, primera caída entre la 122 y la 133, y las siguientes hacia la 150-180 y la 200, cada vez más lejos.

### Ejércitos, misil nuclear, creador en 3D y música grabada (`20270129m`)

- **Nombres claros** (César: «un antiaéreo que se llame antiaéreo, y avanzado si es más tocho»): cada cosa se llama por lo que hace. Solo cambian `name` y los textos de `UNITS` y `BUILDS`; los ids, nunca. Una pieza nueva sigue la regla.
- **Organizar el ejército** (`deriva/orbital-squad.js`): barra fija abajo con lo que tienes por clase (constructores con los parados, tierra, aire, mar, órbita, transporte, titanes, misiles) y tus grupos. Un clic elige, y así se
  llega a lo que vuela o está en órbita sin acertarle. En el panel, los tipos de lo elegido son botones que filtran. Formar (J) o arrastrar con el derecho coloca por papel: lo duro delante, lo de largo alcance detrás, constructores al final.
- **Obedecer:** el clic derecho es `mv`: van aunque estén peleando. Avanzar peleando es K o Alt y clic derecho (`am`). `tools/orbital-sim/obediencia.mjs` lo mide y tiene que dar 100 %.
- **Misil nuclear** (`NOVA`, `STOCK`, orden `aq`): se dice cuántos se fabrican, sin parar o ninguno (`e.aq`), y `pz` para cualquier fábrica (`e.hl`): parada no gasta. En el centro (`core`) muere todo menos los titanes, también el
  Comandante. El vuelo es de verdad (`deriva/orbital-nuke.js`): sale del silo, deja estela, se le puede seguir (I) y acaba en hongo. Quien lo recibe ve los círculos y la cuenta atrás.
- **Tiempos según la distancia:** `trip` (naves), `novaTime` (misil) y `smashTime` (luna) salen de lo lejos que están los mundos en ese momento (`bodyAt`) y de lo que haya que rodear. `bodyAt` y `skyAt` tienen que dar el mismo sitio.
- **Luna que cae:** los primeros `TURN_SECS` gira hasta que sus propulsores miran al revés de donde va; luego acelera. Al partirse un mundo muere todo lo que había encima, y sus piezas salen volando (`fling`).
- **Sol y planetas:** la luz viene de donde está la estrella y se la ve pasar desde el suelo. Los mundos se mueven en el cielo como en el sistema.
- **Recoger:** naves elegidas y clic derecho en las unidades (o arrastrar un círculo), o unidades elegidas y clic derecho en la nave. Órdenes `pk` y `ld`.
- **Recarga:** lo que dispara a golpes enseña un anillo que se llena y, en su panel, los segundos.
- **Titanes:** `TS` en `orbital.js` es su tamaño al dibujarlos; las reglas usan `big`. Tienen barra de vida con nombre, aviso al nacer y explosión propia.
- **Bots:** «Principiante» es `LEVELS[4]` para no mover los guardados; el orden de la lista es `LEVEL_ORDER`. Brutal (`dread`) supone a qué mundo va una luna por lo que tiene cada bando en cada uno, sin mirar nunca `smash.t`, y saca de
  allí al Comandante; de un misil lo aparta. Medido: Principiante pierde 0–2 con Fácil y Brutal gana 2–0 a Difícil.
- **Creador de sistemas** (`deriva/orbital-studio.js`): los mundos de verdad en 3D, todo el sistema o uno solo, con los sitios numerados; clic en el suelo y ahí sale el jugador elegido. Tiene su propio renderizador, que se cierra al
  salir (`drop`). Solo rehace el mundo que cambia. Un sistema con cuatro sitios vale para dos: en la sala se elige cuántos jugáis (`many`) y los que sobran quedan vacíos sin perderse.
- **Música:** la compone y graba `tools/orbital-music/compone.py` (numpy, scipy, numba y ffmpeg; medio minuto por tema), sin muestras ni nada de nadie. Cinco temas de 40 compases, el de menú y uno por familia de mundos (`WORLD`), en tres
  capas que encajan: calma, alerta y guerra. `deriva/orbital-music.js` las mezcla con el combate (`levels`) y solo baja las del tema que suena. Cada fichero trae la vuelta y cuatro segundos de eco, para que no se note la costura.
- **Partículas:** en `orbital-fx.js` y `orbital-break.js` la luz va acotada entre 0 y 60 y la opacidad entre 0 y 1. Sin eso, un valor negativo acaba en una bola de color por culpa del brillo.

### Explosión nuclear en volumen, nivel Dios y torres claras (`20270129n`)

- **Explosión** (`deriva/orbital-boom.js`): la nube es un volumen de verdad. Un rayo la cruza por cada punto de la pantalla y suma hollín, fuego en las grietas y luz del sol; los pasos dependen de la calidad y bajan solos si el PC no llega.
  `Nukes.blast` la crea para misiles, titanes y lunas; `war` a true solo en los misiles: onda de polvo, fuegos que duran, brasas y tropas por los aires (`took`).
- **Daño** (`NOVA`): en `core` muere todo al instante; de ahí a `r` la onda (`trans` de clase `shock`) avanza `wave` casillas por segundo y daña al llegar, menos cuanto más lejos.
- **El terreno se queda tocado:** las reglas guardan los impactos en `body.nukes` (los ocho últimos). `groundAt` hace el cráter, `char` quema los árboles y el sombreador del suelo pinta la ceniza y lo fundido, que se enfría.
- **Dios de la Aniquilación Planetaria** (`LEVELS[5]`, el último de `LEVEL_ORDER`): `sees` lo ve todo. Desde `20270129p` juega con los mismos recursos que todos y gana pensando (abajo).
- **Brutal** (`mind`): recuerda qué le mata y qué le funciona (`tally`, `learn`, `lesson`), prueba planes y repite los que salen bien (`PLANS`, `verdict`: recto, pinza, cebo, masa), maneja la batalla (`battle`: concentra el fuego y retrocede
  disparando), junta misiles, bombarderos y ejército en el mismo golpe, y vuelve a casa cuando van a por su Comandante. Con el mineral a tope deja de poner extractores y levanta silo y titanes (`sated`): antes lo tiraba.
  Cada parte se apaga para medirla: `duelo-bots.mjs 3 3-spend` (también `-mind`, `-hands`, `-plans`, `-lesson`, `-watch`). Medido: manejar la batalla, 25–7; gastar el mineral, 12–4.
- **Escalera medida:** Fácil 4–0 Principiante, Normal 13–3 Fácil, Difícil 3–1 Normal, Brutal 5–1 Difícil.
- **Unidades:** el francotirador baja de 700 a 650 y la coraza del Comandante (`PLATE`) frena los disparos grandes que no sean de un titán: veinticinco francotiradores lo mataban de una andanada. `COUNTER` sale de `duelos.mjs tabla`; hay que regenerarla al tocar una unidad.
- **Torres:** cada una dice en la tarjeta a qué dispara (`hitTag`) y Arsenal → Defensa abre con «Qué pones contra qué» (`GUARDS`). El lanzamisiles de crucero sobraba: `old: true`, ya no se construye pero las partidas guardadas cargan.
  `tools/orbital-sim/torres.mjs` mide cada torre contra cada unidad y `fortaleza.mjs`, un bot contra una base muy defendida.

### Dios contra siete (`20270129o`)

`LEVELS[5].genius` enciende una cabeza propia; ningún otro nivel la usa, y las partidas entre los demás salen idénticas a las de antes. Todo pasa por `order`, como si lo pidiera un jugador.

- **Mira a cada rival por separado** (`census`): dónde está su Comandante, qué tropas y torres tiene cerca y cuánto antiaéreo. Elige una presa (`victim`): la más barata de matar para lo cerca que está, así que ataca cuando su ejército ha salido.
- **La plaga:** arañas explosivas, las justas para esa Comandante y su guardia. Mientras esperan son minas que andan contra quien se acerque.
- **El ala:** todos los bombarderos sobre la Comandante con menos antiaéreo, y luego la siguiente. Entre islas es su guerra principal, con silos.
- **Lluvia:** misiles nucleares sobre ejércitos en marcha, apuntando a donde van a estar.
- **Partir el planeta** (`gambit`): con tres o más rivales en su mundo y otro donde refugiarse, levanta catapulta y taladro destructor, saca a su Comandante y lo enciende. Sale el aviso de siempre: hay 75 segundos para tirar el taladro o huir.
- **Exilio:** si la acorralan se va a otro mundo con sus constructores y sigue desde allí. **Cañón de cristal:** en mapas con mundo de cristal pone los cinco puntos y borra el mundo con más rivales.
- **Se mide** con `node tools/orbital-sim/siete.mjs 7 llanura,pangea 5 500` (rivales, mapas, semillas, segundos); se apagan partes con un quinto valor, como `plague-gambit` (también `sky`, `isles`).
- **Medido:** contra seis gana 10 de 12; contra siete, 5 de 13 (Llanura 1–2, Pangea 1–4, Islotes 3–2). Con los rivales repartidos por varios mundos (Los Siete, La Corona) gana casi siempre: no se ayudan a tiempo.

### Mismos recursos para todos y un Dios que piensa (`20270129p`)

César: todos los bots con los mismos recursos y que solo cambie la inteligencia; el Dios, capaz de ganar a seis Brutales en cualquier mapa y adaptarse; un duelo de dioses, largo. Lo de `eco`, `hands` y `room` de las secciones de arriba ya no existe.

- **Niveles** (`LEVELS`): ninguno tiene más mineral, energía, manos ni tropas que una persona. Cambia cada cuánto piensan (`think`), lo que saben elegir (`wit`), lo que usan (`focus`, `tricks`, `mind`, `genius`) y `slack`: cuántas veces dejan parado un robot o una fábrica. Es lo que más separa los niveles; pensar más despacio casi no se nota.
- **El Dios ve todo el mapa** (`sees`). Es información, no recursos, y es la única ventaja que le queda.
- **Su plan** (`ark`, constantes en `ARK`, cada una se puede probar con `DIAL`):
  - Si comparte mundo con rivales, abre rápido, embarca a su Comandante con robots y se muda (`X.h`) a un mundo sin rivales, mejor si es una luna que puede partir el de ellos. Si ya está sola, se queda.
  - Mira dónde hay más rivales y con qué acabar con ellos: `moon` (propulsores en la luna y lanzarla, con ella en vuelo si hace falta) o `fleet` (plataformas Ancla que saltan sobre el Comandante peor defendido; `toll` calcula cuántas hacen falta y vuelve a cerrar filas entre golpe y golpe). Entre islas, astillero y barcazas para las vetas del mar y luego la flota.
  - Después del golpe caza a los que escaparon. Sin vetas libres mejora las que tiene (`extractor2`).
  - Se defiende según lo que viene: pulsos, espinos, soldados, agujas y avispas contra lo que esté en órbita, antimisiles, y rompe propulsores y taladros ajenos (`alarm`). Se aparta de los misiles (`duck`). Si no puede aguantar, se muda al mundo con menos peligro (`peril`); siempre deja una nave a su lado.
  - Sin luz (`X.dim`), todas las manos a un generador. Sin robots, primero un taller.
  - Sin mundo al que huir (un solo planeta sin mar) usa la cabeza general y la plaga de arañas (`blitz`).
- **Dios contra Dios:** se queda en casa, levanta agujas antes de que haga falta y, si pasan 6,5 minutos sin caídas (`xlate`), suma la cabeza general: titanes, silos y ejército.
- **Trampas al medir:** el Dios se pierde si `ark` devuelve `true` sin haber mirado los misiles; y en `funde` una partida a la que se le acaba el tiempo no cuenta, así que da segundos de sobra.
- **Medido:** con semillas nuevas, contra seis Brutales aliados en siete mapas: gana 24 de 27, pierde 2 (Gemelas e Islotes) y una queda sin acabar. Contra seis Brutales sueltos, 9 de 10. Uno contra uno, 8–0 a Brutal. Dios contra Dios, doce duelos: de 12 a más de 30 minutos, unos 18 de media. Entre niveles (6 a 8 partidas por pareja): Fácil 7–1 Principiante, Normal 8–0 Fácil, Difícil 6–2 Normal, Brutal 5–3 Difícil; después se acercó un poco Fácil y se alejó Difícil (Brutal 3–1). Siete bots a la vez, unos 9 ms por paso de media en lo más cargado.

### Cola al momento, patrullas por zona y planetas enteros (`20270129q`)

César: los clics seguidos en la cola se perdían; patrullar debía coger una zona o un planeta; arrastrar extractores se cortaba en el borde; ver los propulsores que pide cada luna; constructores que aceleren los misiles.

- **Clics perdidos:** el panel se rehacía con cada cambio de la cola y, si pasaba entre pulsar y soltar, el navegador no daba clic. Ahora la cola se cambia sin rehacer el panel (`counts`), lo pedido se cuenta al instante (`queueUp`, `waiting`; `heard` lo descuenta cuando la orden se juega) y, si aun así desaparece el botón, el clic se da en `pointerup`.
- **Patrulla por zona:** `pa` con `r`. Cada uno va de un sitio a otro del círculo (`roam`); con `r` igual a dos radios del mundo, por todo él. Los sitios son siempre los mismos de cada zona, para que compartan camino. No persiguen a nadie muy fuera. Una fábrica con zona manda allí lo que hace.
- **Arrastrar más allá del borde** (`Hud.sweep`): el círculo sigue por detrás hasta coger el mundo entero. Vale para extractores, patrulla, chatarra y recoger tropa.
- **Muchos extractores:** una sola orden `bd` con `l` (números de veta), ordenada de cerca a lejos. Las vetas a las que ese constructor no llega (`gets`) no se encargan y se dice cuántas son.
- **Propulsores:** la lista de mundos enseña los que tienes y los que pide cada luna (`.ow-eng`).
- **Silos:** los constructores ya podían ayudar, pero se iban si no había misil encargado y el panel no contaba su ayuda. Ahora se quedan y se ve cuántos ayudan y el tiempo real. Medido: 185 s solo, 40 s con diez avanzados. A los bots no les cambia nada: sus partidas salen idénticas.
- **Brutal también usa todo:** en seis partidas de tres Brutales lanzó misiles en todas y estrelló una luna en una. En el mismo número, Difícil estrelló dos lunas.
