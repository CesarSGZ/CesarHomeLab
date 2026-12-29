# Última Señal

Supervivencia en primera persona: una nave estrellada en un planeta con anillos, una baliza que no se puede apagar y una colmena
que viene cada noche. Está en Click Noiz (`/control/#deriva`), junto a DERIVA y Aniquilación Planetaria. Se juega solo o con amigos, sin final.

Los nombres internos vienen de la primera idea (una isla con faro): carpeta `control/marea/`, API `/control/api/marea/`, y claves
como `faro` (la baliza), `isle` (el planeta) o `madera` (polímero). **No se cambian**: están en las partidas guardadas.

## Dónde está cada cosa

- `control/marea-model.js`: todas las tablas (materiales, armas, piezas, bichos, jefes, sucesos, misiones, talentos, dificultad).
- `control/marea/sim.js`: el motor. Corre solo en casa de quien abre la partida. `events.js` le añade los sucesos de día,
  los repetidores, los obeliscos y las cajas negras; `island.js` hace el planeta y `base.js` lo construido y los choques.
- `control/marea/play.js`: quien juega (andar, apuntar, construir). `hud.js` es la interfaz y `menu.js` la entrada.
- `control/marea/brains.js`: cómo piensa todo lo vivo (la colmena, los animales, el ruido, las partidas de caza y las emboscadas). Son funciones
  sueltas que reciben el motor (`mind.mob(sim, m, dt)`), no métodos de `Sim`.
- `control/marea/nemesis.js`: El Rastreador, el enemigo con nombre que vuelve (ver abajo).
- Dibujo: `stage.js` (escena y calidad), `land.js` (terreno, hierba, mar, cielo), `props.js` (plantas, rocas, baliza, paredes y suelos), `machines.js` (las 13
  torretas y las ayudas de taller: `lathe`, `cut`, `hose`, `hex`, `led`), `works.js` (el resto de piezas), `goods.js` (materiales, comida, botín y proyectiles),
  `places.js` (los sitios del mapa, la moto y el dron), `view.js` (qué se pinta de lo que manda el motor), `guns.js` (armas y herramientas), `arm.js` (el brazo del traje, esculpido), `hands.js` (cómo se mueven en la mano), `suit.js` (el traje), `fx.js` (partículas),
  `happen.js` (sucesos) y `scenes.js` (llegada, despegue, piezas que se imprimen y árboles que caen).
- Criaturas y personas: `body.js` esculpe (volúmenes que se funden en una sola piel con huesos), `zoo.js` tiene moldes y colores, `hive.js` la colmena,
  `fauna.js` los animales, `lords.js` jefes, guardianes y colonos, `species.js` las junta (`raise`), `gait.js` las mueve (pasos con el pie clavado en el suelo,
  golpes, caídas) y `herd.js` las dibuja. Se cultivan en segundo plano con `zoo-worker.js` (también los brazos del traje, que entran en la cola como `brazo:…`) al cargar (unos 5 s para las 45; las del primer día, 1,6 s).
  La ropa y el equipo de cada colono están en `WEAR` y `dressed` (`lords.js`).
- `link.js` (jugar solo) y `net.js` (con otros, sobre `control/lines.js`). `functions/control/api/marea/` guarda partidas y salas.

## Reglas

- **Manda el motor.** Quien juega solo envía órdenes (`sim.apply(uid, {k, …})`), y el motor comprueba distancia, coste y sentido.
  Todo lo que cuelga de `S` viaja solo a los invitados como diferencias. Los avisos van con `sim.say(tipo, …)` y se pintan en `on()` de `play.js`.
- **Nunca se pierde progreso.** Un campo nuevo de `S` se pone en `tidy` (y se limpia en `cleanSave` si viene de fuera). Si la baliza se
  apaga se repite la noche: no se pierden ni base ni armas, y cada derrota seguida afloja un poco (`ease`, hasta un tercio).
- **Más gente, más difícil**: `crowd(p)` sube cantidad (45 % por persona), vida (25 %) y vida de jefes (65 %).
- Los tiempos de los sucesos van en `S.played`, nunca en la hora del reloj, para que valgan en pausa y para los invitados.
- **Estilo: realista, nunca de dibujos.** César lo pidió así (23-12-2026). Colores de tierra, piedra, corteza y metal gastado; nada de morados, rosas, cianes ni
  verdes ácidos, ni bolas lisas, ni brillos que no salgan de una luz de verdad. La interfaz es carbón, hueso y un solo naranja, sin esquinas redondas.
  El bosque tiene que ser denso: árboles, sotobosque, lianas y niebla entre los troncos.

## Cómo piensan (`brains.js`)

- `WAYS` dice, por especie, cuánto avisa antes de pegar (`wind`), cuánto se lanza, si corre a tirones, si zigzaguea, si se aparta de la mira y a qué distancia se
  queda. **Todo golpe se ve venir** y solo da a quien está delante: apartarse a tiempo siempre funciona. El aviso viaja en `atk(id, segundos)` y la animación dura lo mismo.
- Pegan a la vez dos por persona (`seats`, hasta cinco de noche avanzada); los demás rodean. Los tiradores necesitan verte: los troncos tapan.
- Los animales tienen carácter (`LIFE`): los lobos acechan en grupo, el jabalí embiste y se queda aturdido si da con un árbol, el oso ataca si invades su sitio.
- **Ruido**: talar, picar, correr y disparar suman (`noise`); se ve en la barra «Ruido». A la mitad avisan (`hear`); llena, viene una partida (`hunt`) desde donde no miras.
  Matarla entera da plasma. El primer día, antes de los 110 segundos, no viene nadie.
- **Emboscadas** (`snare`): lejos de casa, enterrados delante de ti hasta que pasas cerca (`erupt`).
- La luz de la baliza espanta a los animales. Los nidos duermen: acercarse agachado o andando permite pegar por sorpresa (doble daño).

## El Rastreador (`nemesis.js`)

- Un solo enemigo con nombre que aprende. `S.nem = {l, day, on, trail, den, won}`; `on`: 0 nada, 1 te caza, 2 huye, 3 en su guarida, 4 acorralado.
- Llega desde el día 4, de día y lejos de casa: acecha agachado, salta, y al 38 % de vida huye dejando un rastro de sangre hasta su guarida. Seguirlo y rematarlo
  da plasma, materia oscura y una reliquia a elegir. Si anochece antes, se cura y vuelve otro día con un nivel más, otro apodo (`NEM` en el modelo) y otra maña.
- Nunca muere de un remate ni «agotado»: un remate le quita un 13 %. Mientras está (`S.nem.on`) no hay sucesos, partidas de caza ni emboscadas.
- Bits de la foto de criaturas: 512 es él, 1024 acecha agachado, 2048 tumbado en la guarida. `sim.god(uid, 'nem', nivel)` lo trae.
- Al huir deja a medias lo que estuviera haciendo (`m.quit`, que mira `can()`): un golpe programado antes no puede devolverlo a la pelea.
- Referencia (40 duelos por caso, a pistola): en el nivel 1, esquivando 6 de cada 10 golpes, se ganan 39 en unos 40 segundos; esquivando 3 de cada 10, 27. En el
  nivel 3 (día 12) la pistola se queda corta (14 de 40) y con rifle se ganan 36.

## El primer día

`firstDay` en `events.js`, con `S.st.first`: a los 34 segundos se acerca una criatura suelta (enseña a esquivar) y al minuto y medio cae una cápsula cerca con una pistola
y 60 balas dentro. Al abrirla vienen unas pocas. Los demás sucesos empiezan el segundo día.

## Sucesos y exploración

De día, desde el segundo, pasa una cosa cada vez lejos de casa (`HAPS`): lluvia de meteoritos, cápsula, caravana de la colmena,
el Errante, tormenta de iones, eclipse y floración. Acaban al anochecer. En cada planeta hay además 5 repetidores (se encienden
con material y sirven para viajar de día), 4 obeliscos (una bendición al día), 8 cajas negras (la historia de la colonia) y géiseres
que lanzan por los aires; con Espacio en el aire se planea.

## El motor gráfico

- `glsl.js` tiene la luz de todo (`lit`), el aire, las sombras y las texturas de ruido; los uniformes compartidos son `GU`. `lens.js`
  hace el fotograma: tres anillos de sombra, HDR, oclusión, rayos, suavizado temporal, brillo y curva AgX. `TIER` dice qué lleva cada calidad.
- Las texturas (corteza, piedra, piel, quitina, metal…) se hacen en la gráfica al empezar (`bake.js`, `MAT` y `CUT`); no hay ni una imagen descargada. Los iconos se
  fotografían en otro lienzo que no las tiene: por eso su material lleva `PHOTO` y usa un tono liso.
- Capas: 0 sólido, 1 transparente, 2 sombra, 3 solo el anillo ancho. No se toca `ShaderChunk`: three.js lo comparten los tres juegos.
- `kit.js` modela con volúmenes. `FINE` marca el detalle: `k` lados, `edge` cantos, `soft` cuerpos hinchados (criaturas y personas).
  En `guns.js` las armas son perfiles recortados (`plate`) y piezas torneadas (`turn`); la boca tiene que caer donde dice `muzzle()` de `hands.js`.
- **Máquinas y sitios.** Cada torreta gira por `L.yaw`, apunta por `L.gun` y su tambor por `L.drum`; `MUZ` dice dónde está cada boca. Sin enemigo, buscan solas.
  `CLEAR` (`land.js`) pisa el suelo alrededor de cada sitio y quita la maleza; los sitios se recortan fuera de cámara (`seen`).
- **Brazos y golpes.** `arm.js` esculpe mano, antebrazo y brazo según cómo se agarra (`pole` un mango, `grip` una pistola, `under` por debajo). La mano gira en la
  muñeca (`WRIST`) y `reach()` de `hands.js` la orienta sobre el mango hasta que el antebrazo queda cómodo. Al cambiar un golpe de `BLOW`, comprobar que en el impacto la
  muñeca no se dobla más de unos 20°, que la mano se ve y que las dos manos caen sobre el mango (posiciones de `R` y `L` en `swap()`): un mango paralelo al antebrazo
  es lo que hacía que el brazo pareciera lanzarse hacia delante.
- **Armas.** Pintura oscura y mate (`SHELL`, `HOT`), textura fina (`FINE.tex` 4,6) y visores de cristal oscuro con su punto. Nada de cuadrados de luz ni metal claro: al sol parecen juguetes.
  Rifle, subfusil y ballesta llevan una mira abierta (`reflex`), y pistola y escopeta, alza y punto. Al apuntar se mira a través de ellas: `SIGHT` (`hands.js`) dice a qué altura
  está cada una y tiene que coincidir con el punto dibujado; entonces la interfaz esconde su cruz (`hands.eye`). El francotirador usa la mira de la interfaz.
- **Criaturas.** `B.f` pone carne, `B.dig` la quita, `B.close` da una malla más fina a una zona (caras, manos) y `B.near`/`B.hit` dicen dónde está la piel, para
  apoyar correas y placas. `crisp` corta los colores en la costura (ropa) y `paint` pinta petos, capas y bandas. De lejos, `coarse` junta los puntos que caen en
  la misma celda (`FOLD`, por calidad): sin eso, sombras y manadas cuestan el triple.
- **Efectos.** Lo que va «por el suelo» (manchas, la onda y el límite de la baliza) se calcula punto a punto sobre lo que se ve, nunca con una malla puesta encima:
  una malla corta el terreno en placas. `fx.stain` mancha el suelo (sangre, hollín), `fx.arc` son rayos con ramas, `waveM` la onda de choque. Lo roto cae a trozos (`BITS`, `rubble`).
  Un jefe entra con su cartel (`enter`) y su manera de llegar (`arrive`); no ataca hasta pasados 2,6 segundos.
- La niebla de lejos (`THICK`) es la misma en árboles, suelo y criaturas: si se cambia en uno, se cambia en todos.
- El brillo se ajusta solo en **todas** las calidades (`iris` en `lens.js`). Sin él, en Bajo el día parece de noche.
- En Bajo y Medio `tri` lee la textura de un solo lado (`TRI3`): con eso Bajo vuelve a 60 fps en una gráfica integrada con 178 piezas y 60 criaturas.

## El traje

- Reglas en `sim.js` («The suit»), manejo y dibujo en `suit.js`, tabla `SUIT` en el modelo. `p.charge` y `p.ab` se guardan; lo demás es pasajero (`own(p)`).
- Se carga matando, con rachas y con esquivas o guardias en el momento justo. Llena, Z (o botón central) lanza la habilidad elegida en Equipo:
  onda (baliza 1), dron (2), campo (3) y rayo (4).
- Con menos del 25 % de vida por un golpe a mano, una criatura corriente se tambalea y se remata con E: cura y da más plasma. Los jefes
  pierden el equilibrio al quitarles un 20 % de vida a mano. Bit 256 de la foto de criaturas: tambaleándose o derribado.
- Movimiento: espacio dos veces, propulsores; mantenido, planea; Q corriendo, se desliza; saltar contra un borde, trepa; Y, moto (baliza 2); V, escáner.
- El robot de equilibrio llega a la misma noche con traje y sin él (14 noches, dos semillas).

## Planos

`PLANS` en el modelo: refugio, muralla, torre y casa. Se paga entero o no se empieza, y se monta pieza a pieza (`raise`). `planParts` gira celdas,
aristas y esquinas, cada una a su manera; una prueba monta los cuatro en las cuatro direcciones. Un plano nuevo solo necesita su lista de partes.

Ojo con los nombres en `Sim`: una regla que se llame como un campo (`this.plan` es la noche que viene) lo tapa y rompe las partidas guardadas de
noche. Hay una prueba que lo vigila. Las tablas del modelo van sin prototipo (`__proto__: null`) para que una orden con un nombre raro no cuele nada.

## Cómo se prueba

- `node --test tests/marea.test.mjs`: motor, partidas guardadas, salas, sucesos.
- `node tools/marea-sim/bot.mjs [noches] [dificultad] [destreza 0-1] [personas] [semilla]`: un robot que juega como una persona. Referencias
  (20270111a): destreza 0,6 llega solo a la noche 15-25 y de dos a la 25; con 0,3 aguanta doce noches sin perder ninguna.
- El rendimiento se compara siempre con la versión publicada, en la misma escena y en el mismo momento: base grande, 60 criaturas y gráfica integrada. Hay que
  mirar aparte las sombras: se dibujan hasta tres veces por fotograma y cada pieza nueva cuenta en todas.
- Todo suceso, pieza o pantalla nueva se mira en el navegador, también en móvil (844×390) y con dos personas en la misma partida.
- Calidades: baja, media, alta y Ultra (`QUAL`). La automática nunca elige Ultra. En la gráfica integrada, alta con 60 criaturas va a unos 37 fps.
