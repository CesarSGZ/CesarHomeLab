// DERIVA · the glossary of the Bitácora: what each thing you run into IS, what it does and what to do about it, by subject (the
// «Por oleadas» view of the same panel keeps the news in order). Only what has already come up to your wave is shown; the rest
// counts as «por descubrir». Names and facts come from the model's lists (STATION_EVENTS, THEMES, MUTATIONS…), so a new event or
// theme appears here by itself; TIPS adds the advice (the test «the glossary…» asks for one for each).
import * as M from '../deriva-model.js';

export const GLOSSARY_SECTIONS = [['build', '⛭', 'Torretas: fusionar y combinar'], ['pet', '❦', 'Tus crías'], ['fall', '↺', 'Caer y volver más fuerte'], ['crystal', '❄', 'Cristales'], ['event', '⚠', 'Sucesos de la estación'], ['theme', '≋', 'Oleadas especiales'], ['threat', '☠', 'Amenazas y cambios'], ['mutation', '✹', 'Vítreos alterados'], ['attack', '◎', 'Ataques de los jefes'], ['station', '⌂', 'Tu estación']];

// What to do about each one.
export const TIPS = {
  ev: {
    cristales: 'Saca a tus robots de los círculos. Las torretas no se pueden apartar: cada cristal les quita como mucho una quinta parte de la vida, y los mecánicos y las torres de reparación lo arreglan.',
    gravedad: 'Todo va más lento, también ellos: buen momento para reparar. No cuentes con correr.',
    plasma: 'Saca a los robots de la zona naranja. Quema también a los Vítreos: si están dentro, déjalos.',
    nube: 'Daño en área (lanzallamas, arco, mortero) donde pase, y focos: debajo no se ve nada.',
    sobrecarga: 'Las marcadas con un círculo van a reventar. Repara en cuanto pase, y no pegues unas torretas a otras.',
    grietas: 'Son nidos: dispara a las grietas, no solo a lo que sale de ellas. Cuanto antes las cierres, menos salen.',
    acido: 'Torre de reparación o mecánicos en esa zona. El ácido también frena a los Vítreos: aprovéchalo.',
    solar: 'Los escudos no funcionan mientras dura. Aparta a los robots de los círculos.',
    reactor: 'Las ondas llegan a 6 casillas del reactor: ahí dentro, pocas torretas y buenas.',
    ecos: 'Remata rápido y con daño en área: los espectros atraviesan las compuertas.',
    apagon: 'Focos, bengalas (E) y balizas tácticas. Tus torretas no ven a los acechadores sin luz.',
    meteoro: 'Seis segundos de aviso: saca a los robots. Los escudos aguantan parte del golpe.',
    interferencia: 'Los mecánicos se paran, las torres de reparación no: ten alguna.',
    cielo: 'Todos vuelan: las compuertas y las barricadas no sirven. Arco, pulso y cohetes.',
    sangre: 'Concentra el fuego: lo que no matas, se cura.',
    temblor: 'Se resienten piezas al azar cada tres segundos. Reparación constante.',
    chatarra: 'Cada pecio da chatarra y hace daño donde cae. Merece la pena: solo aparta a los robots.',
    magnetico: 'Las torretas disparan más despacio y los robots más deprisa. Que los robots lleven el peso.',
    hambre: 'Rompe los cristales: cada uno pudre la torreta que tiene al lado hasta que cae.',
    eclipserojo: 'Más rápidos y más fuertes durante veinte segundos. Guarda la granada, el orbital y el escudo para ahora.',
    pozos: 'Lo arrastran todo, también a los Vítreos: un mortero sobre el pozo hace estragos.',
    corrupto: 'Mátalos fuera de las manchas moradas. Encima, se curan.',
    orbital: 'La línea roja dice por dónde pasa. Saca a los robots de ahí.',
    paso: 'La línea azul dice dónde va a rozar. Saca de ahí a los robots; lo que quede, se rompe.', horizonte: 'Camina contra las flechas. Los Vítreos que van a favor llegan antes: refuerza ese lado.', silencio: 'Quédate cerca de la luz y del reactor. Cada siete segundos grita uno y apaga las torretas de alrededor.', gemela: 'Aparta a los robots del círculo. Después, protege a los tres supervivientes: pelean contigo.',
    avalancha: 'Daño en área en todas las entradas, y las compuertas enteras antes de empezar.',
    estatuas: 'El abanico blanco es tu mirada: lo que entra en él no se mueve. Colócate de cara a la puerta más llena y no le des la espalda.', publico: 'Lee lo que piden arriba y hazlo antes de que se acabe la barra. Con tres aciertos, propina.', quema: 'Súbete a una casilla azul antes de que el suelo se ponga blanco. Puedes esquivar de una a otra.',
    flor: 'Quédate dentro del círculo, o manda robots: en verde, cura lo tuyo. Nueve segundos en total y da fruto.', frente: 'Remata en el lado azul, que apenas se mueven. En el dorado disparan más tus torretas, pero ellos corren.', mentira: 'Deja que piquen y dispara alrededor de los reactores falsos: ahí se quedan clavados.',
    tregua: 'Si vas bien, no toques nada y deja que acaben la canción. Si vas mal, rómpela con una granada o con lo que tengas (en primera persona, también disparando).', huida: 'Ve a buscarlos y limpia el camino hasta el reactor. Con cuatro a salvo, tus torretas disparan más rápido.', trilero: 'No persigas a las torretas: vuelven solas. Cubre tú el hueco que dejan.',
    cable: 'Entra en el círculo amarillo para cogerlo y apunta: electrocuta hasta a siete a la vez. No te alejes más de diecisiete pasos.', guardado: 'Gástalo todo: lo que te rompan vuelve. Lo que cobres por matarlos no se deshace.', creditos: 'Ponte entre línea y línea. Deja que las letras les pasen por encima.',
  },
  theme: {
    chatarra: 'La buena: doble de chatarra. Gasta antes en defensa y recoge.', enjambre: 'Lanzallamas, arco y mortero. El láser y el raíl, casi de adorno.', acorazada: 'Láser (hace el triple a los blindados), raíl y tiradores.',
    fantasma: 'Focos por todo el recorrido y balizas tácticas, que los ven.', cazadores: 'Bastiones delante y los robots cerca de las torretas, nunca solos.', asedio: 'Barricadas delante, escudos y torres de reparación detrás.',
    relampago: 'Bobinas de arco, barricadas y compuertas reforzadas: hay que frenar la primera ola.', tormenta: 'La tarjeta de la próxima oleada dice qué torreta se apaga. Refuerza otro tipo antes de empezar.',
    sabotaje: 'Torretas junto al purificador y las demás máquinas.', aereo: 'Repartir torretas por todo el camino: no se paran en ninguna puerta.', colosos: 'Láser, raíl y tiradores. El daño en área se queda corto.',
    plaga: 'Mecánicos cerca de los robots y área alrededor del reactor.', nocheeterna: 'Luz en todas partes: sin ella no disparas a casi nadie.', catedral: 'Cada disparo te vuelve en parte. Reparte el fuego, usa robots y tu rifle.', espejos: 'Los espejos devuelven parte del daño a quien dispara: tu rifle y los robots, mejor que las torretas.',
  },
  mut: {
    turretproof: 'Robots, marines o tu rifle.', botproof: 'Torretas o tu rifle.', armored: 'Láser y raíl.', fast: 'Bobinas de arco y barricadas.', regen: 'Concentra el fuego para que no les dé tiempo.', shielded: 'Más daño por golpe: raíl, láser, mortero.',
    splitter: 'Daño en área para limpiar las dos mitades.', vampire: 'Que no lleguen a tocar nada: frénalos lejos.', phasing: 'Muchas armas a la vez: alguna los pilla sólidos.', unstoppable: 'Nada los frena: daño puro.', chained: 'Daño en área, o mata primero al más débil de la pareja.', volatile: 'Mátalos lejos de tus torretas.',
  },
};
const ATTACKS = {
  fists: ['Se arranca los puños y los lanza donde más torretas tienes. Se clavan y luego vuelven a él en línea recta.', 'Primero el círculo, después la línea: saca a tus robots de las dos.'],
  broadside: ['Su nave dispara desde fuera: tres filas de proyectiles que avanzan por la zona.', 'La fila se mueve siempre en la misma dirección. Cruza por donde ya ha caído.'],
  sinkhole: ['Cava bajo tus torretas. A los cuatro segundos el suelo se abre y les quita un 70 % de vida.', 'Si le quitas un 2 % de vida antes, lo deja. Guarda el orbital para ese momento.'],
  locusts: ['Nubes de langostas que van de torreta en torreta comiéndoselas.', 'Acércate a menos de cuatro casillas un segundo y tu rifle las dispersa. Si no, duran diez.'],
  heads: ['Cada cabeza elige una torreta o un robot cerca y lo muerde, una tras otra. Empieza con tres y acaba con siete.', 'Lejos de su cuerpo no muerde: no pelees con ella a once casillas de lo bueno.'],
  erase: ['Una franja de la estación deja de existir ocho segundos: las torretas de dentro no disparan (ni reciben daño).', 'Sal de la franja antes de que se cierre: dentro pierdes media vida.'],
  hymn: ['Golpea por anillos a su alrededor, al compás: cerca, lejos, cerca.', 'Suena el anillo que se ilumina. Entra y sal con el ritmo.'],
  stampede: ['Una manada de espectros cruza la zona en franjas paralelas.', 'Entre franja y franja cabes tú y caben tus robots.'],
  reap: ['Da la vuelta entera con la guadaña, y después levanta como espectro lo que tengas roto cerca.', 'Pegado a él no te alcanza. Repara lo roto antes de que venga, o aléjalo de ello.'],
  constellation: ['Clava estrellas en el suelo, las une con líneas y las enciende a la vez.', 'Fíjate en las líneas, no en las estrellas: los huecos entre ellas son seguros.'],
  devour: ['Aspira lo que tiene delante durante tres segundos y cierra la boca. Cada robot que se traga lo cura.', 'A su espalda no tira nada. Aparta a los robots.'],
  refract: ['Dispara en estrella, gira un poco y repite, tres veces.', 'Colócate en el hueco y da un paso hacia donde estaba el rayo cuando se apague.'],
  memory: ['Lanza a la vez dos ataques de jefes que ya venciste.', 'Reconócelos por el color y piensa primero en el que te pilla más cerca.'],
  cocoon: ['Escupe seda a tus torretas y las envuelve en capullos: no disparan, y a los diez segundos revientan en crías.', 'Dispárale a los capullos: tienen poca vida y la torreta vuelve al momento.'],
  nuptial: ['Se eleva hasta que no la ves, nada le da, y cae en picado sobre lo que más tengas junto.', 'El círculo rosa dice dónde. Vacíalo y ten torretas alrededor: al caer se queda quieta un momento.'],
  gale: ['Bate las alas hacia tu grupo más denso: te empuja a ti y a tus robots, apaga bengalas y tus torretas disparan a la mitad.', 'Sal del cono por un lado, no hacia atrás.'],
  tentacles: ['Un tentáculo en cada zona. Mientras quede uno en pie, el ojo está cerrado y solo recibe una quinta parte del daño.', 'Por eso hay que tener defensa en todas las zonas. Al caer el último, el ojo se abre: 8 s con un 50 % más de daño.'],
  grasp: ['Cada tentáculo agarra tu mejor torreta a su alcance y la hunde en siete segundos.', 'Corta el tentáculo antes: la torreta sale ilesa.'],
  maelstrom: ['Un remolino te arrastra a ti y a tus robots hacia el pozo; al parar, escupe rocas por toda la estación.', 'Corre hacia fuera y de lado. Después, fuera de los círculos.'],
  ink: ['Lanza tinta sobre tus torretas: las apaga unos segundos.', 'Las que tienen un foco a menos de 3,5 casillas se la sacuden enseguida.'],
  gaze: ['El ojo mira una franja entera: las torretas se quedan de piedra ocho segundos y los robots, aturdidos.', 'La franja se marca dos segundos antes. Reparte torretas en varias direcciones.'],
  bite: ['Arranca un trozo de suelo con todo lo que hay encima y sacude el reactor, cada vez más.', 'El círculo rojo dice dónde muerde: saca a los robots y a ti. Lo único que lo para es matarlo.'],
  lash: ['Uno de sus látigos cae en línea recta sobre lo que tengas más junto.', 'La línea roja avisa. Reparte las torretas.'],
  spew: ['Escupe por toda la estación los trozos que ha masticado.', 'Fuera de los círculos.'],
  feast: ['Se bebe la luz de tus focos durante cinco segundos. Si se llena, la suelta en una explosión enorme a su alrededor y le arranca un trozo al reactor, mayor cada vez.', 'Todo el fuego a la vez: si le quitas un 4,5 % de vida mientras bebe, se atraganta, queda aturdido y la luz vuelve.'],
  shadows: ['Manos de sombra salen del suelo, agarran tus torretas y las apagan mientras las estrujan.', 'No pueden agarrar lo que tiene un foco a menos de 3,5 casillas. Una bengala también las quema.'],
  moons: ['Sus lunas dejan la órbita y caen sobre lo que tengas más junto.', 'Los círculos violetas son grandes: sal en cuanto salgan.'],
  corona: ['Brazos de fuego que giran a su alrededor.', 'La línea dice dónde empiezan. Aléjate más de once casillas o gira con ellos.'],
  totality: ['El ojo se cierra, todo se apaga y, al abrirse, arde lo que no esté iluminado. El reactor también, más cada vez.', 'Se salva lo que tenga un foco a menos de 3,5 casillas (los círculos dorados). Lánzate una bengala y pon focos entre las torretas y uno junto al reactor (le duele la mitad).'],
  slam: ['Un pisotón en un círculo a su alrededor.', 'Aparta a los robots del círculo rojo.'], quake: ['Varios círculos por el suelo que se hunden uno tras otro.', 'Sal de los círculos y saca a los robots.'],
  charge: ['Embiste en línea recta y se lleva por delante lo que pille.', 'La línea roja dice por dónde: no estés ahí.'], beam: ['Un rayo que barre la zona girando.', 'Muévete en el sentido del giro o ponte lejos.'],
  meteors: ['Rocas sobre tus torretas y robots.', 'Mira los círculos: ahí cae una.'], eggs: ['Pone huevos que, si eclosionan, sueltan un enjambre.', 'Rómpelos antes de que se abran: laten más rápido cuanto menos falta.'],
  pylons: ['Levanta pilares de cristal. Mientras quede uno, es invulnerable.', 'Olvídate del jefe y rompe los pilares: al caer el último se queda aturdido y recibe un 50 % más.'],
  hack: ['Te roba torretas unos diez segundos: disparan contra ti, con un núcleo rojo encima.', 'Destruye el núcleo rojo y vuelven a ser tuyas.'], blackout: ['Deja una zona a oscuras y sin energía.', 'Ten defensa en las zonas de al lado.'],
  drain: ['Se engancha al reactor y lo drena.', 'Hazle mucho daño seguido: el rayo se rompe.'], burrow: ['Se mete bajo tierra y sale en otro sitio.', 'Sigue el círculo: por ahí sale.'],
  split: ['Crea copias de sí mismo. Solo una es la de verdad.', 'Solo la de verdad baja la barra de vida. Las falsas revientan al morir: que caigan lejos de tus torretas.'], shield: ['Se encierra en una cúpula que para casi todo.', 'Tu rifle y tu granada le hacen daño completo: acércate tú.'],
  summon: ['Llama a otros Vítreos.', 'Daño en área alrededor del jefe.'], pull: ['Un pozo de gravedad que arrastra todo hacia él.', 'Aléjate antes de que se abra.'], crystal: ['Brotan cristales junto a tus torretas y las van pudriendo.', 'Rómpelos: cuanto más tiempo, más se come.'],
  storm: ['Rayos que apagan torretas por toda la zona.', 'No pongas toda la defensa junta.'],
};
// The questions people ask first: a button each, above everything.
export const HOT = [['Fusionar', 'fusion'], ['¿Se suman?', 'stack'], ['Mascotas', 'pets'], ['Caer', 'falling'], ['Energía', 'energy']];
const pc = v => `${Math.round(v * 100)} %`;
// `at`: the system of DRIP it belongs to (each game opens it at its own wave). `keys`: other words people look for it by. `panel`: where it is done.
const FACTS = [ // everything that is not in a list of the model
  { id: 'fusion', sec: 'build', from: 110, at: 'fusion', name: 'Fusionar torretas', keys: 'fusion fundir juntar unir mk ii iii iv mejorar evolucionar', log: 'gear:fusion',
    what: `Cuatro torretas iguales que se tocan se unen en una sola, más fuerte: una Mk II. Cuatro Mk II hacen una Mk III (desde la oleada ${M.FUSE_AT[1]}) y cuatro Mk III, una Mk IV (desde la ${M.FUSE_AT[2]}).`,
    list: [['Cómo se ponen:', 'cuatro del mismo tipo pegadas, en fila o en cuadrado de 2×2. Nunca se coge una que no esté tocando.'], ['Cómo se hace:', 'fuera de la oleada, toca una de ellas. Se marcan en amarillo las cuatro que se van a unir y ves antes y después.'],
      ['Las que disparan:', `el daño de las cuatro y un ${pc(M.FUSE_K - 1)} más, un ${pc(M.FUSE_HP - 1)} más de vida y una casilla más de alcance.`], ['Baliza:', 'el doble de radio y una cuarta parte más de ventaja.'], ['Escudo:', `el doble de radio, y quita un ${pc(1 - M.shieldK(1))} del daño en vez de un ${pc(1 - M.shieldK(0))}.`],
      ['Amplificador:', 'el doble de radio y la mitad más de daño. Ojo: cuatro sueltos se suman entre ellos; fusionados cubren cuatro veces más sitio.'], ['Torre de reparación:', 'el doble de radio y cura una cuarta parte más.'],
      ['Cuesta:', 'nada, salvo igualar los niveles si son distintos. Gasta la energía de las cuatro.'], ['Después:', 'la puedes mover donde quieras o separarla otra vez en cuatro, gratis.']],
    todo: 'Pon desde el principio las torretas iguales en bloques de 2×2. Te sobran tres casillas por fusión: úsalas para más torretas o para lo que las ayuda.' },
  { id: 'stack', sec: 'build', from: 1, name: '¿Qué se suma y qué no?', keys: 'balizas dos juntas acumular superponer apilar solapar stack ventaja',
    what: 'Cuando a la misma torreta le llegan dos ayudas iguales:', list: [['Balizas: no se suman.', 'Cuenta solo la mejor. Dos en el mismo sitio es tirar una.'], ['Escudos: no se suman.', 'Cuenta solo el mejor.'], ['Amplificadores: sí se suman.', 'Cada uno añade su daño entero.'],
      ['Torres de reparación: casi nada.', `Entre torres y mecánicos, nada se cura más de un ${pc(M.MECH_CAP)} de su vida por segundo.`], ['Altavoces: sí.', 'Dos a la vez en el mismo sitio pegan un 60 % más.'], ['Cosas distintas: siempre.', 'Baliza, amplificador y escudo se ayudan entre ellos: lo mejor es que una torreta tenga uno de cada.']],
    todo: 'Toca cualquier torreta: en «Lo que le llega» ves qué la ayuda ahora mismo y si otra más serviría.' },
  { id: 'beacon', sec: 'build', from: M.RESEARCH.balizas.wave, name: 'Baliza táctica', keys: 'balizas radar invisibles cadencia', what: 'Las torretas y los robots de alrededor disparan más rápido (un 20 %, hasta un 60 % con niveles) y llegan más lejos. Además ve a los invisibles.', todo: 'Una en el centro de cada grupo de torretas, separadas: dos juntas no se suman. Fusionada cubre el doble de radio.' },
  { id: 'shieldp', sec: 'build', from: 50, name: 'Escudo (la pieza)', keys: 'escudos cupula proteger irrupcion', what: 'Lo que cubre recibe la mitad de daño y aguanta las irrupciones: queda tocado en vez de destrozado.', todo: 'Sobre lo que más te cueste reponer y delante, donde pegan. Dos juntos no se suman; fusionado quita más daño y cubre el doble de radio. Las tormentas solares lo apagan.' },
  { id: 'medbayp', sec: 'build', from: M.RESEARCH.nanoreparacion.wave, name: 'Torre de reparación', keys: 'curar curacion medico reparar', what: 'Cura sin parar todo lo que tiene alrededor y, durante la oleada, levanta una pieza destruida cada 6 segundos (pagando).', todo: 'Una por grupo, detrás de las torretas. Mejor repartidas que juntas.' },
  { id: 'ampp', sec: 'build', from: 500, name: 'Amplificador', keys: 'amplificadores daño', what: 'Las torretas de alrededor hacen un 40 % más de daño, y más con cada nivel. Varios sí se suman.', todo: 'Pon varios tocando a tus mejores torretas. Gastan mucha energía: compáralo con poner otra torreta.' },
  { id: 'master', sec: 'build', from: M.RESEARCH.obramaestra.wave, name: 'Obra maestra', keys: 'estrella mejor torreta', what: `Con la investigación Obra maestra eliges una torreta: hace el triple de daño y llega ${M.MASTER.range} casillas más lejos.`, todo: 'Elige una ya fusionada: el triple se aplica a la Mk entera.' },
  { id: 'spread', sec: 'build', from: 5, name: 'Repartir los robots', keys: 'robots salas grandes brechas zonas soldados mecanicos', what: 'El botón «Repartir por las salas grandes» (tecla H) pone en cada sala grande los mismos robots de cada tipo, hasta donde alcance. En pasillos y salas pequeñas no deja a nadie.', todo: 'Úsalo al comprar robots nuevos. Si una brecha te preocupa, arrastra alguno más a esa sala en el Mando → Robots.' },
  { id: 'pets', sec: 'pet', from: 40, at: 'tamer', name: 'Mascotas: cómo se consiguen', keys: 'mascota cria crias domador jaula corral bicho capturar atrapar animal vitreo', log: 'gear:tamer', panel: ['corral', 'Abrir el corral'],
    what: 'Son Vítreos que capturas y luchan de tu parte.', list: [['1. Lanza la jaula', 'en plena oleada, con la tecla «+», donde más estén cayendo.'], ['2. Mátalos dentro.', `Durante ${M.CAGE_SECS} segundos, lo que muera dentro cuenta. Te quedas con uno: el más raro, y mejor si es de una especie que no tienes.`], ['3. Ya es tuya.', `Sale una cría que va al corral. Caben ${M.PET_MAX}.`], ['4. Elige quién lucha', 'en el panel Corral: dos a la vez al principio, hasta cuatro según tu colección.']],
    todo: 'Una jaula por oleada: guárdala para cuando vengan élites o algo que no tengas. Los jefes no se pueden capturar.' },
  { id: 'petgrow', sec: 'pet', from: 40, at: 'tamer', name: 'Mascotas: cómo crecen y qué hacen', keys: 'mascota cria nivel instinto pierden mueren correa seguir libre', panel: ['corral', 'Abrir el corral'],
    what: `Las que luchan suben de nivel con las oleadas que ganas, hasta el ${M.PET_LV}. Cada especie tiene un instinto: congelar, embestir, curar torretas, sacar chatarra…`, list: [['Si caen,', 'se esconden y vuelven solas a los pocos segundos. Nunca las pierdes, ni al caer tú.'], ['«Va contigo»', 'pelea a tu lado. «Va por libre» busca donde hay más enemigos.'], ['Colección:', 'cada especie nueva cuenta para abrir cosas: fundir, más correas, dos jaulas, una jaula más grande.']],
    todo: 'Lleva una que frene o congele y otra que cure las defensas: ayudan más que dos que solo muerden.' },
  { id: 'petfuse', sec: 'pet', from: 40, at: 'tamer', name: 'Mascotas: fundir dos en una', keys: 'mascota cria fusionar hibrido mezclar', panel: ['corral', 'Abrir el corral'],
    what: `Dos crías de nivel ${M.PET_FUSE} o más se unen en un híbrido con los dos instintos. Se abre al tener ${M.PET_STEPS[0].at} especies distintas.`, todo: 'Pulsa «Fundir…» en la que quieras conservar (se queda su cuerpo y su nombre) y elige la otra, que desaparece. Un híbrido no se vuelve a fundir.' },
  { id: 'falling', sec: 'fall', from: 20, name: 'Caer (antes, renacer)', keys: 'renacer morir perder reiniciar legado volver empezar derrota', log: 'mech:falls',
    what: `Perder dos veces la misma oleada no es empezar de cero: vuelves al último jefe vencido (o ${M.FALL_BACK} oleadas atrás, lo que quede más cerca) y vuelves más fuerte.`, list: [['Te llevas', `toda la estación reparada, ${M.RESCUE_WAVES} oleadas de chatarra y tu récord convertido en legado, para siempre.`], [`Durante ${M.FREE_SELL_WAVES} oleadas`, 'vendes al 100 % y mueves gratis: es el momento de rehacer la base en bloques y fusionar.'], ['También', 'puedes cambiar un trofeo y firmar un pacto.']],
    todo: 'Más allá de la 250 se cuenta con que caerás alguna vez. Gasta el legado (tecla K) antes de seguir y cambia lo que falló, no solo los niveles.' },
  { id: 'wall', sec: 'fall', from: 20, name: 'Si te atascas en una oleada', keys: 'atascado dificil imposible consejo ayuda ganar', what: 'Subir niveles deja de bastar. Lo que da el salto:', list: [['Fusiona', 'las torretas iguales y usa el sitio que queda libre.'], ['Combina:', 'baliza, escudo y torre de reparación en cada grupo.'], ['Mezcla tipos:', 'los Vítreos aprenden a resistir lo que más usas.'], ['Reparte', 'robots por las salas grandes y lleva dos crías.'], ['Cae', 'y gasta el legado si ya lo has probado todo.']], todo: 'Después de perder, mira en el informe qué zona cedió primero y arregla esa.' },
  { id: 'frost', sec: 'crystal', from: M.FROST_TIERS[0], name: 'La Escarcha (los cristales que crecen en el suelo)', log: 'event:frost', what: `Bloques de cristal que brotan en el suelo libre de las zonas grandes al empezar cada oleada y se deshacen al acabarla. Hay más desde las oleadas ${M.FROST_TIERS.join(', ')}.`, todo: 'No hacen daño: son paredes que cambian por dónde pasan los Vítreos. Nunca crecen sobre lo que has construido ni tapan una entrada, y entre oleadas puedes construir donde quieras. Si en plena oleada te estorba uno, construye encima y se rompe.' },
  { id: 'evil', sec: 'crystal', from: 205, name: 'Cristales malignos', what: 'Brotan pegados a tus torretas y las van pudriendo hasta que caen. Los ponen algunos jefes y el suceso «Hambre del cristal».', todo: 'Se rompen como un Vítreo más. Dispárales tú si tus torretas están ocupadas.' },
  { id: 'crystallizer', sec: 'crystal', from: 200, name: 'Cristalizador', foe: 'crystallizer', what: 'Un Vítreo que congela las torretas que toca: se quedan heladas y no disparan.', todo: 'Mátalo antes de que llegue y ten torretas de sobra.' },
  { id: 'rain', sec: 'crystal', from: 205, name: 'Cristales que caen del techo', log: 'ev:cristales', what: 'Es el suceso «Lluvia de cristal»: cada cinco segundos, cuatro esquirlas sobre tus torretas y robots, durante cuarenta.', todo: 'Robots fuera de los círculos, y reparación para las torretas.' },
  { id: 'nests', sec: 'crystal', from: 150, name: 'Nidos', log: 'event:nests', foe: 'nest', what: 'Bultos de cristal que brotan dentro de tus zonas al empezar la oleada y sueltan Vítreos sin parar.', todo: 'Rómpelos los primeros: mientras vivan, salen más.' },
  { id: 'holes', sec: 'threat', from: M.ENEMIES.drill.from, name: 'Agujeros en el casco', what: 'Los abren los perforadores, los abordajes y las irrupciones. Por ahí siguen entrando.', todo: 'Suéldalos entre oleadas: cuentan en «Reparar todo».' },
  { id: 'irr', sec: 'threat', from: M.IRRUPT_FROM, name: 'Irrupciones', log: 'irrupciones', what: 'Algo enorme atraviesa el casco de una zona y destroza lo que hay construido en ella. Nunca la del reactor ni la del purificador.', todo: 'Cinco segundos de aviso, con la zona en rojo: saca a los robots. Un escudo deja las piezas tocadas en vez de rotas.' },
  { id: 'detach', sec: 'threat', from: M.DETACH_WAVE + 15, name: 'Desacoples', log: 'detach', what: 'Un meteorito parte el pasillo de un módulo y el módulo entero se separa hasta el final de la oleada.', todo: 'Solo se llega con portales. Lo de dentro tiene que aguantar solo: no lo dejes sin torretas.' },
  { id: 'meteors', sec: 'threat', from: 30, name: 'Meteoritos y escombros', log: 'event:meteors', what: 'Cortan un pasillo: ni tú ni tus robots pasáis, los Vítreos sí. Las torretas que pilla quedan rotas debajo.', todo: 'Pulsa los escombros para despejarlos y luego repara lo que había debajo. O usa portales.' },
  { id: 'storms', sec: 'threat', from: 250, name: 'Tormentas iónicas', log: 'event:storms', what: 'Rayos que apagan todas las torretas de una zona unos segundos.', todo: 'Reparte la defensa entre zonas y ten robots: a ellos no los apagan.' },
  { id: 'eclipse', sec: 'threat', from: 400, name: 'Eclipse', log: 'event:eclipse', what: 'Una de cada cuatro oleadas es a oscuras.', todo: 'Focos en todos los caminos, bengalas y tu linterna.' },
  { id: 'rifts', sec: 'threat', from: 500, name: 'Grietas', log: 'event:rifts', what: 'Se abren dentro de las zonas grandes: los Vítreos salen ya dentro, sin pasar por las compuertas.', todo: 'Defensa también en el centro de las zonas, no solo en las puertas.' },
  { id: 'pirates', sec: 'threat', from: 150, name: 'Abordajes piratas', log: 'event:pirates', what: 'Una nave se pega al casco, abre un boquete y suelta asaltantes armados.', todo: 'Investiga Antiabordaje y Mamparos. Después, suelda el agujero.' },
  { id: 'church', sec: 'threat', from: 300, name: 'La Iglesia del Cristal', log: 'event:church', what: 'Fanáticos que se inmolan contra tus torretas, acólitos que curan e inquisidores que ponen a tus robots de su parte.', todo: 'Mata primero a los acólitos, y que los inquisidores no se acerquen a tus robots. La investigación Fe ayuda.' },
  { id: 'corruption', sec: 'threat', from: 1000, name: 'Corrupción', log: 'event:corruption', what: 'Cada cien oleadas sube un nivel: más rápidos, más élites y más mutaciones.', todo: 'No se quita. Es el precio de seguir.' },
  { id: 'solo', sec: 'threat', from: M.SOLO_AT, name: 'El Peregrino', log: `solo:${M.SOLO_AT}`, foe: 'pilgrim', what: 'Un jefe que viene solo y camina recto hacia el reactor, atravesando lo que haya.', todo: 'Solo el frío lo frena: enjambres con Escarcha, bobinas de arco y barricadas electrificadas. Los robots, lejos de él.' },
  { id: 'eater', sec: 'threat', from: M.EATER_AT, name: 'El Tragamundos', log: `hito:${M.EATER_AT}`, foe: 'worldeater', what: 'Se agarra por fuera al lado norte de una zona y la arranca a mordiscos, con lo que haya encima. Cada mordisco sacude el reactor más que el anterior y, mientras siga ahí, el reactor no se repara.', todo: 'La tarjeta dice qué zona: lleva allí tus mejores torretas, al alcance del borde pero no pegadas, y los robots. Tienes unos dos minutos. El suelo comido se queda así hasta que lo pagas en «Reparar todo».' },
  { id: 'race', sec: 'threat', from: 50, name: 'Los jefes: una carrera', log: 'hito:50', what: 'Hay jefe cada 50 oleadas. Mientras vive, el reactor no se puede reparar y cada poco se lanza a por él: carga un momento y le da un golpe, cada vez más fuerte. Ninguno cae en menos de un minuto.', todo: `Guarda la granada, el orbital y la supernova para cuando cargue: si le quitas un ${M.HEART_CUT * 100} % de vida en ese momento, pierde el golpe. Y entra a la oleada con el reactor entero.` },
  { id: 'elite', sec: 'mutation', from: 5, name: 'Élites', what: 'Los que llevan un aura roja: más vida, más daño y mejor botín.', todo: 'Que los reciba tu zona más fuerte.' },
  { id: 'hatch', sec: 'station', from: 1, name: 'Compuertas', what: 'Por donde entran. Mientras aguantan, se amontonan fuera a tiro de tus torretas.', todo: 'Refuérzalas en el Mando → Compuertas. Rotas, entran sin parar.' },
  { id: 'energy', sec: 'station', from: 1, name: 'Energía', what: 'Cada torreta y cada robot gasta. El límite lo pone el reactor.', todo: 'Sube el reactor (+5 por nivel). Las barricadas, los focos y las minas no gastan.' },
  { id: 'wear', sec: 'station', from: 100, name: 'Desgaste', what: 'Cuanto más avanzas, más daño hacen los Vítreos a tus torretas y robots (no al reactor ni a las compuertas).', todo: 'Mecánicos, torres de reparación, escudos y barricadas delante.' },
  { id: 'air', sec: 'station', from: M.MODULES.lab.unlock, name: 'Oxígeno', what: `Lo da el purificador del invernadero. Si lo rompen, queda aire para ${M.OXYGEN_SECS} segundos: después no disparas y los robots se apagan.`, todo: 'Defiende el purificador. Cualquier mecánico cercano va a arreglarlo antes que nada.' },
];
const RULE_TIPS = {
  concierto: 'En primera persona o a los mandos de una torreta puedes esperar al golpe: ahí es donde se nota el triple. Los altavoces, si tienes, van con la misma música.',
  suero: 'No lo gastes en un pasillo vacío: espera a que haya multitud y camina por en medio. Caen tres.',
  bola: 'La esquiva es el golpe más fuerte. Apunta a un pasillo largo: rodando recto aplasta a la fila entera, y en las torretas rebota sin perder fuerza.',
  bucle: 'Los primeros dieciséis segundos son los que más veces se repiten: colócate donde más vengan y no pares de disparar.',
  arcade: 'La cadena aguanta dos segundos entre moneda y moneda. Pasa por donde caen los de élite: siempre sueltan.',
};
const MECH_TIPS = { aimed: 'No te quedes quieto durante la oleada. Esquiva (Espacio) si ves el círculo rojo a tus pies y guarda el escudo para cuando te rodeen.', encounters: 'Lee la tarjeta antes de empezar: ganarlos va más de entenderlos que de tener más daño.', thin: 'Ahora importa a quién disparas: láser, raíl y tiradores rinden más, y el área algo menos. Mira los letreros y mata primero a quien cura, protege o apaga torretas.', gear: 'Sube primero la granada y el escudo. Para monolitos y grupos, la de racimo; para cabecillas, el orbital.', alert: 'No hay que hacer nada: es la medida de lo bien que vas. Si se te atraganta una oleada, la alerta baja y la siguiente viene más floja.', monolith: 'En cuanto VERA avise, ve. Un portal en cada zona grande te ahorra el paseo, y la granada le quita casi la mitad.', raids: 'Sube antes a tus robots de nivel: bajan todos contigo. Allí, esquiva (Espacio) a través de los golpes: mientras esquivas nada te toca.', leads: 'La tarjeta de la próxima oleada dice quiénes vienen. Láser, raíl y tiradores para ellos; el área, para el resto.', trophies: 'Elige lo que arregle tu punto flojo: si te rompen la defensa, algo que la levante; si te sobra aguante, daño contra jefes.', pacts: 'Mira qué haces ya mejor que nadie y firma el que lo premie: con muchos robots, Hijos del acero; sin barricadas, Puertas abiertas.', falls: 'No dejes para luego la venta al 100 % y el mover gratis: duran cinco oleadas.', bossrace: 'Ten torretas de un solo objetivo también cerca del reactor, y guarda la granada y el orbital para cuando cargue.', robotfix: 'Dos o tres mecánicos cerca de donde pelean los demás.', adapt: 'Que ni torretas ni robots pasen del 70 % del daño.', frigates: 'Si te mandan una, derríbala: te quedas con lo que costó.', threat: 'Guarda dinero para esas oleadas.', learn: 'Cuatro tipos de arma o más. La tarjeta de la próxima oleada dice a qué resisten ya.', horde: 'Lanzallamas, arco, mortero y enjambres.', bossevo: 'Cuanto más tarde vuelve, más trucos trae: míralo en el bestiario.' };

// Every entry, unlocked or not.
export function allEntries() {
  const out = FACTS.map(f => ({ ...f }));
  for (const e of M.STATION_EVENTS) out.push({ id: `ev:${e.id}`, sec: 'event', from: e.from, name: e.name, what: e.text, todo: TIPS.ev[e.id], log: `ev:${e.id}` });
  for (const [id, r] of Object.entries(M.RULES)) out.push({ id: `rule:${id}`, sec: 'theme', from: M.DRIP.find(d => d.id === `r_${id}`).from, name: r.name, what: r.text, todo: RULE_TIPS[id], log: `gear:r_${id}` });
  for (const [id, t] of Object.entries(M.THEMES)) out.push({ id: `theme:${id}`, sec: 'theme', from: t.from, name: t.name, what: t.text, todo: TIPS.theme[id], log: `theme:${id}` });
  for (const [id, f] of Object.entries(M.GIFTS)) out.push({ id: `gift:${id}`, sec: 'mutation', from: f.from, name: `Don: ${f.name}`, what: f.text, todo: 'Se la reconoce por el anillo y la corona de ese color. Dispárale primero.', color: f.color });
  for (const m of M.MUTATIONS) out.push({ id: `mut:${m.id}`, sec: 'mutation', from: m.from, name: m.name, what: m.text, todo: TIPS.mut[m.id], color: m.color, log: `mut:${m.id}` });
  for (const m of M.MECHANICS) if (!m.id.startsWith('frost')) out.push({ id: `mech:${m.id}`, sec: 'threat', from: m.from, name: m.name, what: m.text, todo: MECH_TIPS[m.id], log: `mech:${m.id}` });
  const first = {}; for (const sp of [...M.SETPIECES].sort((a, b) => a.n - b.n)) for (const a of sp.phases.flat()) { const k = a.split(':')[0]; first[k] ??= sp.n; }
  for (const [id, [what, todo]] of Object.entries(ATTACKS)) out.push({ id: `atk:${id}`, sec: 'attack', from: first[id] || 50, name: M.spAttackName(id), what, todo });
  return out;
}
export function glossary(save) {
  const reach = Math.max(save.best || 0, (save.wave || 0) + 1), all = allEntries().map(e => (e.at ? { ...e, from: M.opensAt(save, e.at) } : e)), now = new Set(inWave((save.wave || 0) + 1, save)), open = all.filter(e => e.from <= reach || now.has(e.id));
  return { hidden: all.length - open.length, entries: open.sort((a, b) => a.from - b.from || a.name.localeCompare(b.name, 'es')) };
}
// What of all this the coming wave brings (ids of entries), so the panel can put it first.
export function inWave(n, save) {
  if (save.mission) return [];
  const ids = [], ev = M.waveEvents(n), th = M.waveTheme(n), sched = M.waveSchedule(n, save), has = f => sched.some(f);
  for (const e of M.stationEventsFor(n)) ids.push(`ev:${e.id}`);
  if (th) ids.push(`theme:${th.id}`);
  if (M.soloBossFor(n)) ids.push('solo');
  if (M.setPieceFor(n)) ids.push('race'); if (M.isEaterWave(n)) ids.push('eater');
  if (M.irruptionFor(n)) ids.push('irr');
  if (M.detachFor(n, save)) ids.push('detach');
  if (M.isThreatJump(M.effWave(save, n))) ids.push('mech:threat');
  for (const b of M.boardingsFor(n, save)) ids.push(b.faction === 'pirates' ? 'pirates' : 'church');
  if (ev.nests) ids.push('nests'); if (ev.meteors) ids.push('meteors'); if (ev.storms) ids.push('storms'); if (ev.eclipse) ids.push('eclipse'); if (ev.rifts) ids.push('rifts'); if (ev.corruption) ids.push('corruption');
  const sp = M.setPieceFor(n); if (sp) for (const a of new Set(sp.phases.flat().map(x => x.split(':')[0]))) if (ATTACKS[a]) ids.push(`atk:${a}`);
  if (has(e => e.type === 'crystallizer')) ids.push('crystallizer');
  for (const id of Object.keys(M.GIFTS)) if (has(e => e.gift === id)) ids.push(`gift:${id}`);
  for (const m of M.MUTATIONS) if (has(e => e.mutation === m.id)) ids.push(`mut:${m.id}`);
  return [...new Set(ids)];
}
