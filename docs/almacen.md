# Muelle 9

Ordenar un almacén espacial en primera persona, sin final: la carga cae revuelta al suelo, se coge, se coloca en baldas y cada balda completa se paga según
lo bien ordenada que esté. Luego lo hacen los robots, se abren salas con reglas raras y uno se muda a otra estación para empezar más fuerte.
Está en Click Noiz (`/control/#deriva`) y lo tienen todas las cuentas, como DERIVA.

## Dónde está cada cosa

- `control/almacen-model.js`: tablas y funciones sin estado. Salas, combinaciones (`judge`), etiquetas (`fits`), mejoras, técnicas, sellos, estrellas, leyes,
  reliquias, logros (`MEDALS`), retos (`FEATS`), objetivos (`STEPS`), pedido del día (`dayCargo`, `dayPlay`), almacenes abandonados (`rescue`) y `cleanSave`.
- `control/almacen/sim.js`: el motor (`Game`). No sabe nada de pantallas; deja lo que pasa en `ev`. `hold` son las cosas que se llevan en la bandeja: ni robots ni triturador las tocan.
- `control/almacen/hall.js`: la nave en 3D y todo lo que se mueve en ella: objetos, robots, drones, puertas, grúa, ventana y partículas. Solo pinta lo que se le dice.
- `control/almacen/room.js`: cómo está hecha cada sala. `LOOK` (suelo, paredes, estantería, luces), `SCANS` (qué objeto escaneado es cada tipo y cómo se tiñe), `DRESS`, `FREE` y `SWAP` (lo que hay por ahí).
  `hall.load(o)` trae lo que necesita una sala y se espera siempre antes de `hall.build(o)`. Si un modelo no llega, sale el dibujado de `things.js`.
- `control/almacen/scan.js`: lee los modelos, las superficies y la luz de `control/almacen/m/`, y tiene sus materiales.
- `control/almacen/motion.js`: cómo se mueve cada cosa (cae, rueda, viaja por la cinta, la lleva un robot). Nada se queda en el aire ni dentro de otra cosa.
- `control/almacen/space.js`: lo que se ve por la ventana. `WORLD` son los siete mundos; el cielo, el planeta con sus nubes y su noche, la luna y los anillos salen de un solo dibujo a pantalla completa. También el material de las naves.
- `control/almacen/fleet.js`: cómo es cada nave (`FLEET`), cada cliente con su traje (`CAST`) y las máquinas pequeñas (`TOOLS`).
- `control/almacen/life.js`: lo que pasa sin que nadie toque nada: naves que esperan, atracan con remolcadores y se van; clientes que suben por el ascensor, esperan y recogen su pedido; el ricachón del yate; cajas que trae un dron; la fregona; tráfico y avistamientos.
- `control/almacen/kit.js`, `things.js`, `lens.js`: el taller de piezas, los objetos y reliquias dibujados, y lo último de la imagen (sombra de contacto, brillo y color).
- `control/almacen/juego.js`: quien juega (andar, coger, colocar, avisos, tutorial, guardado, visitas). `panels.js` son los menús y `sound.js`, sonido y música hechos al vuelo.
- `functions/control/api/almacen/`: `partida.js` (guardar), `vecinos.js` (visitas y propinas) y `dia.js` (pedido del día).

## Objetos y materiales reales

Los modelos, superficies y luz son de Poly Haven (polyhaven.com), con licencia CC0: se pueden usar sin citar. Los originales pesan 263 MB y no están en el repo;
`tools/almacen-assets/build.py <carpeta de originales> [id…]` los reduce según `list.json` y escribe `control/almacen/m/` (17 MB; la primera sala pide 6,5 y cada una de las demás, entre 1 y 2).
El navegador los guarda un año: si cambia algún fichero de esa carpeta, sube `VER` en `scan.js`.
El color de un objeto tiene que leerse sin mirar la etiqueta: tras cambiar un tinte en `SCANS`, míralo con los ocho colores.

Los planetas se fabrican con `tools/almacen-assets/planets.py` (relieve, mares, nubes y luces, todo calculado; nada descargado). `py tools/almacen-assets/planets.py <carpeta> [mundo…]`; con `--small`, a la mitad de tamaño para probar.

Avistamientos: ocho cosas raras que cruzan la ventana de vez en cuando (`EGGS`, en el modelo). Al tocarlas quedan apuntadas en Colección → Logros; sus ids no cambian nunca.

## Rendimiento

Tres calidades (`TIERS`). En automático se empieza en alta, o en media con móvil o gráfica integrada, y se baja sola si no llega a 48 imágenes por segundo.
Lo más caro es lo que se calcula por píxel: luces puntuales, sombras y `lens.js`. Lo cercano se dibuja primero (`renderOrder`) y las sombras se rehacen una vez cada dos imágenes.

## Reglas

- **Una balda** puntúa por color, por tipo y por número, una combinación de cada, y se multiplican. Las tres a la vez son una Obra maestra. Cada sala añade la suya (`esp`).
- **Robots**: solo llenan baldas con etiqueta. Lo hecho a mano vale más. A partir de cierta velocidad son drones.
- **Mudanza**: da sellos según lo ganado y borra salas y créditos; quedan reliquias, técnicas, retos y catálogo. Más adelante se sube de categoría y se ganan estrellas.
  Una estación puede tener una ley rara, con premio. Cada estación tiene otro planeta en la ventana (`WORLD`, en `space.js`).
- **Fuera de la página** se cobra una parte de lo que dan los robots, hasta un número de horas que se amplía.
- **Pedido del día**: la misma carga para todos, tres intentos. La página manda los movimientos y el servidor calcula la puntuación: nadie puede mandar un número.
- **Visitas**: se recorre una copia del almacén de otra persona, en marcha, sin cambiarle nada. Una propina al día por vecino.
- **Retos** (`FEATS`): contrarreloj, sin mejorar nada, todo mal colocado a propósito y cosas raras. Cada uno da un 4 % para siempre.

## Que se entienda y se pueda pulsar

- Con el ratón en la cámara no se puede pulsar nada: **C** (o Alt) lo suelta sin parar el juego y lo devuelve. Todo botón que se ve jugando tiene además su tecla, escrita en él (F, Esc, H, B, T, Tab). Uno nuevo también la necesita.
- Planos, Colección y Mudanza abren con una explicación en tres pasos (`guide`, en `panels.js`) que se pliega al leerla. Colección enseña cuánto multiplica cada parte (`bonusOf`, la misma cuenta que usa el juego) y Planos, qué conviene comprar (`bestPlan`).

## Lo que nunca se salta

- **El progreso no se pierde.** Si cambia la forma de la partida, sube `SAVE_VERSION` y migra en `cleanSave`. Los ids de salas, técnicas, reliquias, logros y retos no cambian.
- `almacen_saves`, `almacen_tips` y `almacen_days` no se tocan a mano. Una partida lleva versión: una pestaña vieja recibe un 409 y no pisa la nueva.
- `dayCargo` y `rescue` salen de una semilla: cambiar cómo se sortean cambia el pedido de hoy a mitad del día.
- Todo cambio de precios o ritmo pasa por el simulador: `node tools/almacen-sim/partida.mjs [horas] [semilla] [cosas por segundo a mano]`.
  Referencia: Biblioteca a los 4 min, primera mudanza sobre la media hora, Reactor sobre las 5 h y Archivo del Tiempo pasadas las 6,5 h, todo con un jugador que nunca se despista.
- Nada de DOM nuevo mientras hay un dedo puesto (`finger`), y ningún texto por debajo de 12 px.
- Al publicar sube `VERSION` en `control/deriva.js`, como en los demás juegos.

`node --test tests/almacen.test.mjs` cubre combinaciones, motor, guardado, almacenes abandonados (todos tienen solución con tres estrellas) y las tres API.
