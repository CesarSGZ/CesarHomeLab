# Última Señal

Supervivencia en primera persona: una nave estrellada en un planeta con anillos, una baliza que no se puede apagar y una colmena
que viene cada noche. Está en Click Noiz (`/control/#deriva`), junto a DERIVA y Guerra Orbital. Se juega solo o con amigos, sin final.

Los nombres internos vienen de la primera idea (una isla con faro): carpeta `control/marea/`, API `/control/api/marea/`, y claves
como `faro` (la baliza), `isle` (el planeta) o `madera` (polímero). **No se cambian**: están en las partidas guardadas.

## Dónde está cada cosa

- `control/marea-model.js`: todas las tablas (materiales, armas, piezas, bichos, jefes, sucesos, misiones, talentos, dificultad).
- `control/marea/sim.js`: el motor. Corre solo en casa de quien abre la partida. `events.js` le añade los sucesos de día,
  los repetidores, los obeliscos y las cajas negras; `island.js` hace el planeta y `base.js` lo construido y los choques.
- `control/marea/play.js`: quien juega (andar, apuntar, construir). `hud.js` es la interfaz y `menu.js` la entrada.
- Dibujo: `stage.js` (escena y calidad), `land.js` (terreno, hierba, mar, cielo), `view.js` (criaturas y piezas), `beasts.js` y
  `props.js` (modelos), `hands.js` (armas en la mano), `fx.js` (partículas), `happen.js` (sucesos) y `scenes.js` (llegada,
  despegue, piezas que se imprimen y árboles que caen).
- `link.js` (jugar solo) y `net.js` (con otros, sobre `control/lines.js`). `functions/control/api/marea/` guarda partidas y salas.

## Reglas

- **Manda el motor.** Quien juega solo envía órdenes (`sim.apply(uid, {k, …})`), y el motor comprueba distancia, coste y sentido.
  Todo lo que cuelga de `S` viaja solo a los invitados como diferencias. Los avisos van con `sim.say(tipo, …)` y se pintan en `on()` de `play.js`.
- **Nunca se pierde progreso.** Un campo nuevo de `S` se pone en `tidy` (y se limpia en `cleanSave` si viene de fuera). Si la baliza se
  apaga se repite la noche: no se pierden ni base ni armas, y cada derrota seguida afloja un poco (`ease`, hasta la mitad).
- **Más gente, más difícil**: `crowd(p)` sube cantidad (45 % por persona), vida (25 %) y vida de jefes (65 %).
- Los tiempos de los sucesos van en `S.played`, nunca en la hora del reloj, para que valgan en pausa y para los invitados.
- Estilo: lo humano es blanco, naranja y cian; la colmena, violeta oscuro, magenta y verde ácido.

## Sucesos y exploración

De día, desde el segundo, pasa una cosa cada vez lejos de casa (`HAPS`): lluvia de meteoritos, cápsula, caravana de la colmena,
el Errante, tormenta de iones, eclipse y floración. Acaban al anochecer. En cada planeta hay además 5 repetidores (se encienden
con material y sirven para viajar de día), 4 obeliscos (una bendición al día), 8 cajas negras (la historia de la colonia) y géiseres
que lanzan por los aires; con Espacio en el aire se planea.

## Cómo se prueba

- `node --test tests/marea.test.mjs`: motor, partidas guardadas, salas, sucesos.
- `node tools/marea-sim/bot.mjs [noches] [dificultad] [destreza 0-1] [personas] [semilla]`: un robot que juega como una persona. Referencias
  (20270109a): destreza 0,6 llega solo a la noche 20-23, de dos a la 22-30 y de cuatro a la 25-30.
- Todo suceso, pieza o pantalla nueva se mira en el navegador, también en móvil (844×390) y con dos personas en la misma partida.
- Calidades: baja, media, alta y Ultra (`QUAL`). La automática nunca elige Ultra. En la gráfica integrada, alta con 60 criaturas va a unos 37 fps.
