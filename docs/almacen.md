# Muelle 9

Ordenar un almacén espacial en primera persona, sin final: la carga cae revuelta al suelo, se coge, se coloca en baldas y cada balda completa se paga según
lo bien ordenada que esté. Luego lo hacen los robots, se abren salas con reglas raras y uno se muda a otra estación para empezar más fuerte.
Está en Click Noiz (`/control/#deriva`) y lo tienen todas las cuentas, como DERIVA.

## Dónde está cada cosa

- `control/almacen-model.js`: tablas y funciones sin estado. Salas, combinaciones (`judge`), etiquetas (`fits`), mejoras, técnicas, sellos, estrellas, leyes,
  reliquias, logros (`MEDALS`), retos (`FEATS`), objetivos (`STEPS`), pedido del día (`dayCargo`, `dayPlay`), almacenes abandonados (`rescue`) y `cleanSave`.
- `control/almacen/sim.js`: el motor (`Game`). No sabe nada de pantallas; deja lo que pasa en `ev`. `hold` son las cosas que se llevan en la bandeja: ni robots ni triturador las tocan.
- `control/almacen/hall.js`: la nave en 3D. Muebles (tres baldas cada uno), robots, drones, puertas con pasillo, ojos de buey, luz y partículas. Solo pinta lo que se le dice.
- `control/almacen/kit.js`, `things.js`, `lens.js`: el taller de piezas y materiales, los 64 objetos y 48 reliquias, y el brillo y color finales.
- `control/almacen/juego.js`: quien juega (andar, coger, colocar, avisos, tutorial, guardado, visitas). `panels.js` son los menús y `sound.js`, sonido y música hechos al vuelo.
- `functions/control/api/almacen/`: `partida.js` (guardar), `vecinos.js` (visitas y propinas) y `dia.js` (pedido del día).

## Reglas

- **Una balda** puntúa por color, por tipo y por número, una combinación de cada, y se multiplican. Las tres a la vez son una Obra maestra. Cada sala añade la suya (`esp`).
- **Robots**: solo llenan baldas con etiqueta. Lo hecho a mano vale más. A partir de cierta velocidad son drones.
- **Mudanza**: da sellos según lo ganado y borra salas y créditos; quedan reliquias, técnicas, retos y catálogo. Más adelante se sube de categoría y se ganan estrellas.
  Una estación puede tener una ley rara, con premio. Cada estación tiene otro planeta en la ventana (`WORLD`).
- **Fuera de la página** se cobra una parte de lo que dan los robots, hasta un número de horas que se amplía.
- **Pedido del día**: la misma carga para todos, tres intentos. La página manda los movimientos y el servidor calcula la puntuación: nadie puede mandar un número.
- **Visitas**: se recorre una copia del almacén de otra persona, en marcha, sin cambiarle nada. Una propina al día por vecino.
- **Retos** (`FEATS`): contrarreloj, sin mejorar nada, todo mal colocado a propósito y cosas raras. Cada uno da un 4 % para siempre.

## Lo que nunca se salta

- **El progreso no se pierde.** Si cambia la forma de la partida, sube `SAVE_VERSION` y migra en `cleanSave`. Los ids de salas, técnicas, reliquias, logros y retos no cambian.
- `almacen_saves`, `almacen_tips` y `almacen_days` no se tocan a mano. Una partida lleva versión: una pestaña vieja recibe un 409 y no pisa la nueva.
- `dayCargo` y `rescue` salen de una semilla: cambiar cómo se sortean cambia el pedido de hoy a mitad del día.
- Todo cambio de precios o ritmo pasa por el simulador: `node tools/almacen-sim/partida.mjs [horas] [semilla] [cosas por segundo a mano]`.
  Referencia: Biblioteca a los 4 min, primera mudanza sobre la media hora, Reactor sobre las 5 h y Archivo del Tiempo pasadas las 6,5 h, todo con un jugador que nunca se despista.
- Nada de DOM nuevo mientras hay un dedo puesto (`finger`), y ningún texto por debajo de 12 px.
- Al publicar sube `VERSION` en `control/deriva.js`, como en los demás juegos.

`node --test tests/almacen.test.mjs` cubre combinaciones, motor, guardado, almacenes abandonados (todos tienen solución con tres estrellas) y las tres API.
