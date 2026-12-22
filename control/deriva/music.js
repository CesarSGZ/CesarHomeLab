// DERIVA · the music. Procedural (Web Audio, no files): a jukebox of fast songs, several per era, and boss themes of their own.
// Each song is data (SONGS): key, mode, chords, tempo (preparing / fighting), drums, bass, riff, arpeggio and two hooks. The
// Music class plays any of them with the same band: punchy drums through their own compressor, distorted bass and guitar chugs,
// an acid line, supersaws, growls and choir, all pumping with the kick (duck).
// A fight is not a loop: it is a 32-bar song (groove → hook → break with a snare roll → drop), with fills every four bars and
// layers that enter with the heat (k: how much is going on). It starts on the beat the wave starts, with a crash.
// Everything is scheduled with explicit times (step(i, t, k)), so it can also be rendered offline (tools: OfflineAudioContext).
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
export const SCALES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygdom: [0, 1, 4, 5, 7, 8, 10], hungarian: [0, 2, 3, 6, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11],
};
// Sixteen steps per bar. Drums: X loud, x hit, o soft, . rest. Bass and riff: scale degrees over the chord (7 = octave, 6 = the
// note below the root), . rest. Hooks and arpeggio: degrees of the key (a = 10…), . rest; hooks last two bars (32 steps).
const D = { // drum grooves shared by the songs
  four: { k: 'X...X...X...X...', s: '....x.......x...', h: '..x...x...x...x.' },
  techno: { k: 'X...X...X...X..x', s: '....x.......x..o', h: 'o.x.o.x.o.x.o.xx' },
  dnb: { k: 'X.........X.....', s: '....X.......X...', h: 'x.x.x.x.x.x.x.xx' },
  dnb2: { k: 'X..x......X..x..', s: '....X..o.o..X..o', h: 'x.xxx.x.x.xxx.x.' },
  jungle: { k: 'X.x.......X.....', s: '....X..x.x..X.x.', h: 'x.x.x.x.x.x.x.x.' },
  metal: { k: 'X.xxX.x.X.xxX.x.', s: '....X.......X...', h: 'x...x...x...x...' },
  // Galloping double bass. It used to hit all sixteen steps, and at 160-186 bpm that sounded like a scratched record.
  blast: { k: 'X.xxX...X.xxX...', s: '....X.......X..o', h: 'x.x.x.x.x.x.x.x.' },
  gabber: { k: 'X...X...X...X.x.', s: '....x.......x...', h: '..X...X...X...X.' },
  hard: { k: 'X...X...X...X...', s: '....x.......x...', h: '..X...X...X...X.' },
  breaks: { k: 'X..X..x...X.x...', s: '....X.x...x.X..x', h: 'xxx.xxx.xxx.xxxx' },
  dembow: { k: 'X...X...X...X...', s: '...x..x....x..x.', h: 'x.x.x.x.x.x.x.x.' },
  swing: { k: 'X...X...X...X...', s: '....X.......X..o', h: 'x..xx..xx..xx..x' },
  buleria: { k: 'X.....x...X.....', s: '...x..x..x.x..x.', h: '..x...x...x...x.' },
  surf: { k: 'X...X...X.X.X...', s: '..X..XX...X..XX.', h: 'x.x.x.x.x.x.x.x.' },
  gated: { k: 'X.....X.X.......', s: '....X.......X...', h: 'x.x.x.x.x.x.x.xx' },
  march: { k: 'X...X...X...X...', s: 'x.xxx.x.x.xxx.xx', h: '....x.......x...' },
  half: { k: 'X.....x.X.......', s: '........X.......', h: 'x.xxx.x.x.x.xxxx' },
  steppa: { k: 'X.......X.x.....', s: '....X..o....X...', h: 'x..xx..xx..xx.xx' },
  indus: { k: 'X..xX...X..xX.x.', s: '....X.......X.xx', h: '..x...x...x.x.x.' },
  samba: { k: 'X..xX..xX..xX..x', s: 'x.x..x.xx.x..x.x', h: 'x.xxx.xxx.xxx.xx' },
  tribal: { k: 'X..x..X.X..x..X.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
};
export const SONGS = {
  neon: { name: 'Fuga de neón', root: 45, scale: 'aeolian', prog: [0, 5, 2, 6], bpm: [112, 138], drum: 'four', drum2: 'techno', perc: 'clap', bass: '0.00.00.0.00.07.', bassType: 'saw', arp: '02470247', hookA: '4...4.3.2...0...1.2.3.2.1...6...', hookB: '7.7.6.4.5...4...5.5.4.2.3.4.2...', lead: 'super' },
  fuga: { name: 'Salida de emergencia', root: 43, scale: 'dorian', prog: [0, 3, 5, 4], bpm: [116, 174], drum: 'dnb', drum2: 'dnb2', perc: 'shaker', bass: '0.....0...4.0...', bassType: 'reese', arp: '04274204', hookA: '7...6...4.......5...4...2.......', hookB: '9.7.9.7.6.4.....7.6.7.9.b.9.7...', lead: 'super' },
  martillo: { name: 'Martillo hidráulico', root: 41, scale: 'phrygian', prog: [0, 0, 1, 0], bpm: [118, 150], drum: 'techno', drum2: 'hard', perc: 'clang', bass: '.000.000.000.001', bassType: 'square', acid: true, arp: '00104010', hookA: '0.0.1.0...0.4.3.0.0.1.0...6.0...', hookB: '7.7.8.7...7.b.a.7.7.8.7...5.4...', lead: 'acid' },
  sierra: { name: 'Sierra de casco', root: 40, scale: 'phrygian', prog: [0, 1, 0, 3], bpm: [104, 164], drum: 'metal', drum2: 'blast', perc: 'clang', bass: '0.000.0.0.000.1.', bassType: 'saw', riff: '0.000.0.0.00.1.3', arp: '07170717', hookA: '7...8.7.5...4...3...4.3.1...0...', hookB: 'b.a.8.7.8.7.5.4.7.5.4.3.4.3.1.0.', lead: 'guitar' },
  acido: { name: 'Sangre ácida', root: 42, scale: 'phrygian', prog: [0, 0, 5, 6], bpm: [114, 148], drum: 'techno', drum2: 'four', perc: 'clap', bass: '0..0..0..0..0.0.', bassType: 'square', acid: true, arp: '07030715', hookA: '0.7.0.3.0.1.0.7.0.5.0.3.1.0.6.0.', hookB: '7.0.7.8.7.0.a.8.7.0.5.3.5.0.1.0.', lead: 'acid' },
  anillo: { name: 'Batalla en el Anillo', root: 40, scale: 'dorian', prog: [0, 3, 6, 4], bpm: [110, 156], drum: 'hard', drum2: 'four', perc: 'clap', bass: '.0.7.0.7.0.7.0.7', bassType: 'saw', arp: '024679', hookA: '4.4.4.5.4...2...1.1.1.2.1...6...', hookB: '9...8.7.8...7...6...5.4.5.6.7...', lead: 'super' },
  psico: { name: 'Estroboscopio', root: 42, scale: 'phrygdom', prog: [0, 0, 1, 0], bpm: [116, 146], drum: 'four', drum2: 'techno', perc: 'shaker', bass: '.000.000.000.000', bassType: 'pluck', acid: true, arp: '0172017401720175', hookA: '0.1.2...1.0.....0.1.2.4.2.1.0...', hookB: '7.8.9.8.7.....5.4.5.4.2.1.2.0...', lead: 'acid' },
  jungla: { name: 'Nido', root: 38, scale: 'harmonic', prog: [0, 5, 3, 4], bpm: [112, 170], drum: 'jungle', drum2: 'breaks', perc: 'tom', bass: '0.....0.0...4...', bassType: 'sub', growl: '..0...1...0.4...', arp: '04742047', hookA: '7.....6.4.......5.....4.2.......', hookB: '7.6.7.9.7.6.4...5.4.5.7.9...6...', lead: 'super' },
  acero: { name: 'Acero al rojo', root: 43, scale: 'aeolian', prog: [0, 5, 6, 4], bpm: [114, 155], drum: 'hard', drum2: 'techno', kick: 'dist', perc: 'clap', bass: '..0...0...0...0.', bassType: 'saw', arp: '02470247', hookA: '7.7.9.7...4.5...6.6.7.6...4.2...', hookB: 'b...9.7.9...b...c...b.9.7.6.4...', lead: 'super' },
  glaciar: { name: 'Glaciar', root: 42, scale: 'aeolian', prog: [0, 5, 2, 6], bpm: [104, 142], drum: 'four', drum2: 'techno', perc: 'shaker', bass: '..0...0...0...07', bassType: 'pluck', bell: true, arp: '0479b974', hookA: 'b...9...7...9...a...9...6.......', hookB: 'e.d.b.9.b...9...d.b.9.7.9.b.d...', lead: 'super' },
  leviatan: { name: 'Leviatán', root: 36, scale: 'harmonic', prog: [0, 5, 3, 4], bpm: [98, 152], drum: 'tribal', drum2: 'metal', perc: 'tom', choir: 0.8, bass: '0.0.0.0.0.0.0.0.', bassType: 'reese', riff: '0.0...0.0.0...4.', arp: '04740474', hookA: '7.......9.8.7...5.......7.5.4...', hookB: 'b.b.c.b.9.....7.8.8.9.8.7.....4.', lead: 'guitar' },
  eclipse: { name: 'Sol negro', root: 41, scale: 'phrygian', prog: [0, 1, 5, 1], bpm: [108, 176], drum: 'dnb2', drum2: 'dnb', perc: 'clang', bass: '0.......0.......', bassType: 'sub', growl: '0..0..1.0..0..31', arp: '01070103', hookA: '0.......1...0...7.......5...4...', hookB: '7.8.7...5.4.5...3.4.3...1.0.1...', lead: 'acid' },
  abismo: { name: 'Horizonte de sucesos', root: 43, scale: 'hungarian', prog: [0, 3, 4, 0], bpm: [110, 176], drum: 'dnb', drum2: 'breaks', perc: 'shaker', choir: 0.3, bass: '0.....0.......0.', bassType: 'sub', growl: '..0.0...3.0.0.4.', arp: '02340234', hookA: '4.3.2.3.0.......4.5.6.5.4.3.2...', hookB: '9.a.b...a.9.7...9.7.6.7.4.3.2...', lead: 'super' },
  coro: { name: 'Catedral en llamas', root: 38, scale: 'phrygdom', prog: [0, 1, 6, 5], bpm: [102, 160], drum: 'tribal', drum2: 'blast', perc: 'tom', choir: 1, bass: '0.0.0.0.0.0.1.1.', bassType: 'saw', riff: '0.00..0.0.00.1..', arp: '01240124', hookA: '0.1.2...4.2.1...0.1.2...5.4.2...', hookB: '7.8.9.b.9.8.7...8.7.5.4.5.4.2.1.', lead: 'guitar' },
  masalla: { name: 'Más allá', root: 41, scale: 'lydian', prog: [0, 1, 4, 5], bpm: [106, 150], drum: 'four', drum2: 'hard', perc: 'clap', choir: 0.5, bell: true, bass: '.0.0.0.7.0.0.0.7', bassType: 'saw', arp: '0246b642', hookA: '4...6...7...9...8...6...4.......', hookB: 'b...a.9.a...9...8.9.b...d.b.9...', lead: 'super' },
  rojo: { name: 'Código rojo', root: 41, scale: 'phrygian', prog: [0, 0, 1, 1], bpm: [120, 178], drum: 'hard', drum2: 'gabber', kick: 'dist', perc: 'clang', bass: '..0...0...0...1.', bassType: 'square', acid: true, arp: '00100131', hookA: '0.0.0.1.0.0.3.1.0.0.0.1.4.3.1.0.', hookB: '7.7.7.8.7.7.a.8.7.7.7.8.b.a.8.7.', lead: 'acid' },
  colapso: { name: 'Colapso', root: 45, scale: 'harmonic', prog: [0, 3, 5, 4], bpm: [112, 180], drum: 'breaks', drum2: 'jungle', perc: 'clang', bass: '0..0..0...0..4..', bassType: 'reese', growl: '....0...0...6.0.', arp: '0247b742', hookA: '7.9.b.9.7.6.7...5.7.9.7.5.4.2...', hookB: 'b.b.c.b.9.b.7...a.9.7.6.7.9.b...', lead: 'super' },
  // ---- Other worlds (21-12-2026, César: «nuevos tipos de músicas más originales») ----
  tablao: { name: 'Tablao en órbita', root: 40, scale: 'phrygdom', prog: [0, 1, 0, 6], bpm: [108, 148], drum: 'buleria', drum2: 'tribal', perc: 'palmas', bass: '0..0..0.0..0..1.', bassType: 'pluck', arp: '012421', arpType: 'guitar', hookA: '4.5.4.2.1.2.1.0.0.1.2.4.2.1.0...', hookB: '9.8.7.8.7.5.4.5.4.2.1.2.1.0.1.0.', lead: 'spanish' },
  cabaret: { name: 'Cabaret de latón', root: 43, scale: 'harmonic', prog: [0, 3, 4, 0], bpm: [104, 140], swing: 0.22, drum: 'swing', drum2: 'four', perc: 'clap', stabs: '......x...x.....', bass: '0...4...0...6...', bassType: 'pluck', arp: '0424', arpType: 'chip', hookA: '7..67..4..24....7..67..9..b9....', hookB: 'b..9b..9..7..4..6..76..4..2..0..', lead: 'brass' },
  arcade: { name: 'Última ficha', root: 45, scale: 'aeolian', prog: [0, 5, 2, 6], bpm: [118, 160], drum: 'hard', drum2: 'breaks', perc: 'shaker', bass: '0.7.0.7.0.7.0.7.', bassType: 'square', arp: '047b7470', arpType: 'chip', hookA: '7.b.e.b.9.7.6.4.5.7.9.7.6...4...', hookB: 'e.e.d.e.b...9...c.c.b.9.b...7...', lead: 'chip' },
  surfista: { name: 'Marea de asteroides', root: 40, scale: 'harmonic', prog: [0, 3, 4, 0], bpm: [116, 172], drum: 'surf', drum2: 'metal', perc: 'shaker', bass: '0.0.4.4.7.7.4.4.', bassType: 'pluck', arp: '0424', arpType: 'guitar', hookA: '0.0.2.2.3.3.4.4.7.7.6.6.4.4.2.2.', hookB: '7.8.9.8.7.6.7...4.5.6.5.4.3.4...', lead: 'surf' },
  dembow: { name: 'Perreo gravitacional', root: 42, scale: 'phrygian', prog: [0, 5, 6, 1], bpm: [92, 136], drum: 'dembow', drum2: 'dembow', perc: 'clang', bass: '0..0..0.0..0..0.', bassType: 'sub', growl: '......0.......1.', arp: '0474', hookA: '4..4..3.4..4..5.7..5..4.3..1..0.', hookB: '7..7..8.7..5..7.a..8..7.5..4..3.', lead: 'whistle' },
  ochenta: { name: 'Autopista de Tántalo', root: 41, scale: 'aeolian', prog: [0, 5, 6, 4], bpm: [100, 138], drum: 'gated', drum2: 'four', perc: 'tom', bass: '0.0.0.0.0.0.0.0.', bassType: 'saw', arp: '0247', bell: true, hookA: '7.......9...b...a.......9...7...', hookB: 'e...d...b.......9...b...a.9.7...', lead: 'super' },
  taiko: { name: 'Tambores del vacío', root: 38, scale: 'hungarian', prog: [0, 0, 3, 4], bpm: [96, 144], drum: 'tribal', drum2: 'march', perc: 'tom', choir: 0.7, bell: true, stabs: 'x...............', bass: '0.......0.0.....', bassType: 'reese', arp: '0424', arpType: 'guitar', hookA: '7.......6.4.....3...4.3.2...0...', hookB: 'b...9.7.6.......7.6.4.3.2...0...', lead: 'whistle' },
  // ---- The second record (22-12-2026, César: «músicas nuevas acordes al estilo de cada juego») ----
  sonda: { name: 'Sonda perdida', root: 45, scale: 'dorian', prog: [0, 3, 0, 6], bpm: [104, 140], drum: 'steppa', drum2: 'techno', perc: 'shaker', bell: true, low: 0.62, bass: '0..0....0..4..6.', bassType: 'sub', arp: '02473420', arpType: 'marimba', hookA: '4.....7.6...4...3.....5.4.......', hookB: '7...9.b.9...7...a...9.7.8.......', lead: 'theremin' },
  turbina: { name: 'Sala de turbinas', root: 40, scale: 'phrygian', prog: [0, 0, 5, 1], bpm: [110, 144], drum: 'indus', drum2: 'hard', kick: 'dist', perc: 'clang', bass: '0.00..0.0.00..1.', bassType: 'reese', riff: '0..0..0...0.1...', arp: '00700010', hookA: '4...3...4.5.4...2...0...3.1.....', hookB: '7.7.8.7...5.4...7.7.8.a...8.7...', lead: 'guitar' },
  capsula: { name: 'Cápsula de escape', root: 43, scale: 'aeolian', prog: [0, 5, 3, 6], bpm: [118, 172], drum: 'dnb', drum2: 'jungle', perc: 'shaker', bass: '0.....0...7.4...', bassType: 'reese', arp: '0474b474', hookA: '9.....7.9...b...7.....5.7.......', hookB: 'b...9.7.e...d...a...9.7.8...6...', lead: 'super' },
  organo: { name: 'Órgano del reactor', root: 38, scale: 'harmonic', prog: [0, 3, 5, 4], bpm: [102, 146], drum: 'half', drum2: 'four', perc: 'tom', choir: 0.6, bass: '0.......0...0.4.', bassType: 'saw', arp: '0247b742', arpType: 'organ', hookA: '7.8.7.6.7...4...7.5.7.a.b...8...', hookB: 'b.9.b.e.d...b...c.b.9.7.8.6.8...', lead: 'organ' },
  carnaval: { name: 'Carnaval en la bodega', root: 45, scale: 'dorian', prog: [0, 3, 6, 0], bpm: [108, 138], drum: 'samba', drum2: 'samba', perc: 'tom', stabs: 'x..x..x...x..x..', bass: '0..00..40..00..6', bassType: 'pluck', arp: '04240424', arpType: 'marimba', hookA: '4..5..7.7..5..4.6..8..6.4.......', hookB: '7..9..b.a..9..7.8..a..8.7.......', lead: 'brass' },
  contrarreloj: { name: 'Contrarreloj', root: 42, scale: 'harmonic', prog: [0, 5, 0, 4], bpm: [120, 164], drum: 'hard', drum2: 'breaks', perc: 'clap', bass: '0.0.0.0.0.0.4.6.', bassType: 'square', acid: true, arp: '0202070204020702', hookA: '0.0.2.0.4.0.5.4.0.0.2.0.6.4.1.0.', hookB: '7.9.7.b.7.9.7.6.7.9.7.c.b.8.6.7.', lead: 'chip' },
  mantis: { name: 'Danza de la mantis', root: 41, scale: 'hungarian', prog: [0, 0, 4, 3], bpm: [106, 142], swing: 0.12, drum: 'steppa', drum2: 'dembow', perc: 'palmas', low: 0.72, bass: '0..0..3.0..0..4.', bassType: 'pluck', growl: '........0..0....', arp: '01230321', arpType: 'marimba', hookA: '4.3.2.3.0.......4.3.4.6.7.......', hookB: '7.9.a.9.7...6...8.6.4.3.a.9.7...', lead: 'whistle' },
  aurora: { name: 'Aurora boreal', root: 41, scale: 'lydian', prog: [0, 4, 5, 1], bpm: [108, 148], drum: 'four', drum2: 'techno', perc: 'clap', choir: 0.4, bell: true, bass: '..0...0...0...4.', bassType: 'saw', arp: '02479742', hookA: '7.......b...9...8.......6...4...', hookB: 'e...d.b.9...b...c...b.9.8.......', lead: 'super' },
  plaga: { name: 'Plaga', root: 39, scale: 'phrygian', prog: [0, 1, 0, 1], bpm: [112, 174], drum: 'jungle', drum2: 'dnb2', perc: 'clang', low: 0.65, bass: '0..0......0.....', bassType: 'sub', growl: '0.0..0.1..0.3.1.', arp: '01080108', hookA: '7...8...7...3...8...7...5.......', hookB: 'b.a.8.7.8...7...c.a.8.a.8.......', lead: 'theremin' },
  forja: { name: 'Forja estelar', root: 40, scale: 'aeolian', prog: [0, 5, 6, 0], bpm: [106, 158], drum: 'metal', drum2: 'march', perc: 'tom', stabs: 'x.......x.......', bass: '0.00.00.0.00.00.', bassType: 'saw', riff: '0.00.00.0.00.4.2', arp: '02470247', hookA: '4...7...9...7...5...7...8.6.4...', hookB: 'b...9.b.e...b...d...b.d.b.......', lead: 'brass' },
  ultimaluz: { name: 'La última luz', root: 43, scale: 'harmonic', prog: [0, 3, 0, 4], bpm: [100, 152], drum: 'half', drum2: 'dnb', perc: 'tom', choir: 0.9, bell: true, low: 0.7, bass: '0.....0.0.......', bassType: 'reese', arp: '0424b424', hookA: '4.......7...6...5.......3.......', hookB: '7.......b...9...b...a...8...6...', lead: 'theremin' },
  // ---- Bosses ----
  duelo: { name: 'Duelo al sol negro', boss: true, root: 40, scale: 'phrygdom', prog: [0, 1, 6, 0], bpm: [158, 168], drum: 'buleria', drum2: 'metal', perc: 'palmas', choir: 0.8, stabs: 'X.....X.........', bass: '0..0..0.0..0..1.', bassType: 'reese', riff: '0..0..0.0..0..1.', arp: '012421', arpType: 'guitar', hookA: '7...8...9.8.7...5...4...2.1.0...', hookB: 'b.c.b.9.8.9.8.7.7.8.7.5.4.2.1.0.', lead: 'spanish' },
  opera: { name: 'Ópera de hierro', boss: true, root: 38, scale: 'harmonic', prog: [0, 5, 3, 4], bpm: [150, 160], drum: 'march', drum2: 'blast', perc: 'tom', choir: 1, stabs: 'X...X...X.X.X...', bass: '0.0.0.0.0.0.0.0.', bassType: 'reese', riff: '0.00..0.0.00..4.', arp: '04740474', hookA: '7...7.7.9...7...b...9...7...6...', hookB: 'e...d...b...9...b.a.9.7.6...7...', lead: 'brass' },
  coloso: { name: 'Coloso', boss: true, root: 38, scale: 'phrygian', prog: [0, 0, 1, 3], bpm: [168, 176], drum: 'metal', drum2: 'blast', perc: 'tom', choir: 1, stabs: 'X..x..X.........', bass: '0.000.000.000.1.', bassType: 'reese', riff: '00.00.00.000.1.3', arp: '07870787', hookA: '7.......8...7...5.......4...3...', hookB: 'b...c.b.a...8...7...8.7.5...4...', lead: 'guitar' },
  juicio: { name: 'Juicio final', boss: true, root: 36, scale: 'harmonic', prog: [0, 5, 3, 4], bpm: [156, 166], drum: 'hard', drum2: 'tribal', kick: 'dist', perc: 'tom', choir: 1, stabs: 'X.....X...X.....', bass: '..0...0...0...0.', bassType: 'reese', riff: '..00..00..00..44', arp: '0247b742', hookA: '7...9...b...9...c...b...9.8.7...', hookB: 'e...d.c.b...9...c.b.9...8.9.b...', lead: 'super' },
  depredador: { name: 'Depredador', boss: true, root: 41, scale: 'hungarian', prog: [0, 3, 0, 4], bpm: [174, 182], drum: 'dnb2', drum2: 'breaks', perc: 'clang', choir: 0.6, stabs: 'X.........X.....', bass: '0.......0.......', bassType: 'sub', growl: '0.0..3..0.0.4.6.', arp: '03420342', hookA: '0...3...4...3...2...0...6.......', hookB: '7.9.a.b.a.9.7...b.a.9.7.6.7.9...', lead: 'guitar' },
  tribunal: { name: 'El tribunal de hierro', boss: true, root: 38, scale: 'harmonic', prog: [0, 4, 5, 3], bpm: [146, 156], drum: 'half', drum2: 'metal', perc: 'tom', choir: 1, stabs: 'X...........X...', low: 0.65, bass: '0.0.0.0.0.0.0.0.', bassType: 'reese', riff: '0..00.0.0..00.4.', arp: '04740474', arpType: 'organ', hookA: '7...6...7...b...8.......6...8...', hookB: 'e...d.e.b...9...a...9.7.a...c...', lead: 'organ' },
  medusa: { name: 'Medusa', boss: true, root: 41, scale: 'phrygdom', prog: [0, 1, 0, 6], bpm: [164, 172], drum: 'jungle', drum2: 'dnb', perc: 'clang', choir: 0.7, stabs: 'X.....X.........', low: 0.5, bass: '0.....0.0.......', bassType: 'sub', growl: '..0.0..1..0.0.3.', arp: '01240124', hookA: '7.......8...7...5.......8.......', hookB: 'b...9...8...7...a...8...6.8.7...', lead: 'theremin' },
  engranaje: { name: 'Engranaje mayor', boss: true, root: 40, scale: 'phrygian', prog: [0, 0, 1, 5], bpm: [152, 162], drum: 'indus', drum2: 'blast', kick: 'dist', perc: 'clang', choir: 0.5, stabs: 'X..X..X.........', bass: '0.00.00.0.00.01.', bassType: 'square', riff: '0.00.00.0.00.013', arp: '07870787', hookA: '7.7.8.7.....4...7.7.8.a.........', hookB: 'b.a.8.7.8.a.b...a.8.7.5.7.......', lead: 'guitar' },
  // The one that comes alone: a heart that beats under a march that never stops.
  peregrino: { name: 'El Peregrino', boss: true, root: 38, scale: 'phrygdom', prog: [0, 1, 0, 5], bpm: [132, 140], drum: 'tribal', drum2: 'hard', perc: 'tom', choir: 1, bell: true, stabs: 'X...............', bass: '0..0..0.0..0..0.', bassType: 'reese', riff: '0..0..0.0..0..1.', arp: '01740174', hookA: '7.......8.......b.......9...8...', hookB: 'b...c...b...9...8...9...8...7...', lead: 'super' },
};
// Which songs an era plays: a different one each wave, in order, so two waves in a row never sound the same.
// The new record leads each era and the old songs stay among them.
const ERA_LISTS = [
  [1, ['sonda', 'neon', 'capsula', 'fuga', 'carnaval', 'arcade', 'ochenta']],
  [25, ['turbina', 'sierra', 'contrarreloj', 'surfista', 'sonda', 'martillo', 'capsula', 'acido', 'ochenta']],
  [100, ['carnaval', 'anillo', 'mantis', 'jungla', 'organo', 'cabaret', 'contrarreloj', 'tablao', 'turbina', 'psico']],
  [200, ['aurora', 'glaciar', 'plaga', 'dembow', 'forja', 'colapso', 'mantis', 'taiko', 'acero', 'capsula']],
  [300, ['organo', 'leviatan', 'forja', 'tablao', 'plaga', 'eclipse', 'ultimaluz', 'rojo', 'cabaret', 'turbina', 'glaciar']],
  [400, ['plaga', 'eclipse', 'mantis', 'taiko', 'turbina', 'rojo', 'ultimaluz', 'abismo', 'forja', 'dembow']],
  [500, ['ultimaluz', 'abismo', 'contrarreloj', 'colapso', 'organo', 'cabaret', 'plaga', 'leviatan', 'aurora', 'rojo']],
  [700, ['forja', 'coro', 'ultimaluz', 'tablao', 'plaga', 'abismo', 'organo', 'anillo', 'carnaval', 'leviatan']],
  [1000, ['aurora', 'masalla', 'ultimaluz', 'coro', 'capsula', 'abismo', 'mantis', 'eclipse', 'organo', 'colapso', 'sonda', 'taiko']],
];
export const songsFor = n => ERA_LISTS.filter(([from]) => (n || 1) >= from).pop()?.[1] || ERA_LISTS[0][1];
export const trackFor = n => { const l = songsFor(n); return l[Math.max(0, (n || 1) - 1) % l.length]; };
export const BOSS_SONGS = ['tribunal', 'coloso', 'medusa', 'duelo', 'engranaje', 'juicio', 'opera', 'depredador'];
export const bossSongFor = (n, solo = false) => (solo ? 'peregrino' : BOSS_SONGS[Math.floor((n || 0) / (n % 50 ? 1 : 50)) % BOSS_SONGS.length]);

const deg = c => (c === '.' ? null : parseInt(c, 16));
const AMP = { X: 1, x: 0.72, o: 0.4 };

export class Music {
  constructor(ctx, out, noiseBuf) {
    this.ctx = ctx; this.noiseBuf = noiseBuf; this.i = 0; this.bar = -1; this.fightBar = 0; this.mode = 'calm'; this.k = 0; this.kHeld = 0;
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    // Final tone: a bit less sub, a lot more air.
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 4200; air.gain.value = 6; air.connect(out);
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 130; low.gain.value = -3; low.connect(air);
    this.tone = air; this.out = G(1.12, low);
    // Reverb and an echo that always follows the tempo being played.
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3.2); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir; const vl = F('highpass', 260, 0.5, G(0.32, this.out)); this.verb.connect(vl);
    this.echo = ctx.createDelay(2); this.fb = G(0.3); this.echo.connect(this.fb); this.fb.connect(this.echo); this.echo.connect(G(0.3, this.out));
    // Drums: their own hard compressor, so the kick hits and the rest sits behind it.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.09; comp.connect(G(0.72, this.out));
    this.drums = G(1, comp);
    // Everything melodic goes through the duck, that dips with each kick; the sweep filter opens and closes it in the breaks.
    this.duck = G(1, this.out); this.sweep = F('lowpass', 18000, 0.8, this.duck);
    // Distortion that bends but never breaks: the curve covers inputs up to ±4 (a shaper clips flat whatever goes past its curve).
    const shape = (amount, to) => { const w = ctx.createWaveShaper(), c = new Float32Array(4097); for (let i = 0; i < 4097; i++) c[i] = Math.tanh((i / 2048 - 1) * 4 * amount) / Math.tanh(amount); w.curve = c; w.oversample = '2x'; w.connect(to); return G(0.25, w); };
    this.bassBus = shape(3, G(0.95, this.duck));
    this.gtrBus = shape(14, F('highpass', 110, 0.7, F('peaking', 1500, 0.9, F('lowpass', 4600, 0.7, G(1.15, this.duck)))));
    this.growlBus = shape(6, G(1.9, this.duck));
    this.acidBus = shape(5, G(1, this.sweep)); this.acidBus.connect(this.echo);
    this.arpBus = G(5.2, this.sweep); this.arpBus.connect(this.echo);
    this.leadBus = G(1.75, this.duck); this.leadBus.connect(this.verb); this.leadBus.connect(this.echo);
    this.kickShape = shape(4, G(0.62, this.drums));
    // Pad: four held voices, plus the same through three formants (the choir).
    this.padGain = G(0.5, this.sweep); this.padGain.connect(this.verb); this.padFilter = F('lowpass', 900, 1, this.padGain);
    this.choirGain = G(0, this.duck); this.choirGain.connect(this.verb);
    for (const [f, q] of [[720, 8], [1120, 10], [2500, 12]]) this.padFilter && (b => { b.connect(this.choirGain); (this.formants ||= []).push(b); })(F('bandpass', f, q));
    this.voices = [0, 1, 2, 3].map(() => { const g = G(0.055, this.padFilter); for (const b of this.formants) g.connect(b); const oscs = [-8, 8].map(d => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.value = 110; o.connect(g); o.start(); return o; }); return { g, oscs }; });
    this.use('neon');
  }
  stop() { for (const v of this.voices) for (const o of v.oscs) { try { o.stop(); } catch { /* already stopped */ } } this.tone.disconnect(); }
  use(id) { this.songId = SONGS[id] ? id : 'neon'; this.song = SONGS[this.songId]; this.next = null; }
  // Queue a song: it comes in on the next bar (or at once if it is the one that should be playing already).
  queue(id) { this.next = id === this.songId ? null : id; }
  get bpm() { const [a, b] = this.song.bpm; return this.song.boss ? a + (b - a) * this.k : this.mode === 'calm' ? a : b * (0.97 + 0.05 * this.k); }
  get stepDur() { return 60 / this.bpm / 4; }
  note(d, oct = 0) { const sc = SCALES[this.song.scale]; return this.song.root + 12 * oct + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); }
  chord() { const p = this.song.prog; return p[Math.max(0, this.bar) % p.length]; }
  // One sixteenth. k: the heat, 0 (preparing) to 1. Returns how long it lasts.
  step(t, k) {
    // The wave starts (or ends) on the beat, not at the end of the bar: the fight comes in with a crash on its first step.
    const want = k > 0.15 ? 'fight' : 'calm';
    if (want !== this.mode && this.i % 4 === 0) {
      this.mode = want; this.i = 0; this.bar = -1; this.fightBar = 0; if (this.next) this.use(this.next);
      if (want === 'fight') this.crash(t, 1); else this.impactTail(t);
    }
    const s = this.i % 16;
    if (s === 0) {
      if (this.next) { this.use(this.next); this.fightBar = 0; this.bar = -1; if (this.mode === 'fight') this.crash(t, 1); }
      this.bar++; this.k = k; if (this.mode === 'fight') this.fightBar = this.bar;
      const root = this.chord(), P = this.song, fight = this.mode === 'fight';
      [0, 2, 4, 7].forEach((d, j) => this.voices[j].oscs.forEach(o => o.frequency.setTargetAtTime(hz(this.note(root + d, j === 3 ? 0 : 1)), t, 0.03)));
      this.padFilter.frequency.setTargetAtTime(fight ? 1500 + 1800 * k : 700, t, 0.4);
      this.padGain.gain.setTargetAtTime(fight ? 1 : 1.5, t, 0.4); this.choirGain.gain.setTargetAtTime((P.choir || 0) * (fight ? 0.9 : 0.35), t, 0.5);
      this.echo.delayTime.setTargetAtTime(60 / this.bpm * 0.75, t, 0.02); this.fb.gain.setTargetAtTime(fight ? 0.22 : 0.4, t, 0.2);
    }
    // Swing: every other sixteenth comes late, the way a brass band walks.
    const dur = this.stepDur, sw = this.song.swing || 0; if (this.mode === 'fight') this.fight(s, t, dur); else this.calm(s, t, dur);
    this.i++; return dur * (s % 2 ? 1 - sw : 1 + sw);
  }
  // A sixteenth that arrived too late to be played (the game stalled): the song moves on without it, in time.
  skip() { const dur = this.stepDur; if (this.i % 16 === 0) { this.bar++; if (this.mode === 'fight') this.fightBar = this.bar; } this.i++; return dur; }
  // Preparing: the same song at walking pace: soft four on the floor, muted bass, arpeggio, and the hook now and then on bells.
  calm(s, t, dur) {
    const P = this.song, b = this.bar, root = this.chord();
    if (s % 4 === 0 && b >= 2) this.kick(t, 0.6, 'soft', dur);
    if (b >= 4 && s % 4 === 2) this.hat(t, 0.1);
    if (b >= 6 && (s === 4 || s === 12)) this.rim(t, 0.16);
    const bd = deg(P.bass[s]); if (bd != null && s % 2 === 0) this.bass(t, this.note(root + (bd === 6 ? -1 : bd), -1), 0.6, dur * 1.8, 'muted');
    if (s % 2 === 0) { const a = P.arp, d = deg(a[(this.i >> 1) % a.length]); if (d != null) this.arp(t, hz(this.note(root + d, 2)), 0.05, 0.2, 1400 + 900 * Math.sin(this.i * 0.045)); }
    if (b % 8 >= 4) { const d = deg(P.hookA[(b % 2) * 16 + s]); if (d != null) this.bell(t, hz(this.note(d, 2)), 0.1); }
  }
  // The fight, a song of 32 bars: 0-7 groove · 8-15 first hook · 16-19 break (skipped when it is burning) · 20-31 drop.
  fight(s, t, dur) {
    const P = this.song, k = this.k, root = this.chord(), c = this.fightBar % 32, hot = k > 0.8, brk = c >= 16 && c < 20 && !hot && !P.boss, drop = c >= 20 || (hot && c >= 8) || P.boss;
    const part = brk ? 'break' : drop ? 'drop' : c >= 8 ? 'hook' : 'groove', four = c % 4, last = four === 3, big = c % 8 === 7;
    if (s === 0) {
      if (c % 8 === 0 || c === 20) this.crash(t, part === 'drop' ? 1 : 0.7);
      this.sweep.frequency.cancelScheduledValues(t);
      if (brk) { this.sweep.frequency.setValueAtTime(c === 16 ? 500 : 500 + (c - 16) * 1600, t); this.sweep.frequency.linearRampToValueAtTime(500 + (c - 15) * 1600 + (c === 19 ? 8000 : 0), t + dur * 16); } else this.sweep.frequency.setTargetAtTime(18000, t, 0.02);
      if (c === 18 && brk) this.rise(t, dur * 32);
    }
    const g = D[drop && c % 8 >= 4 ? P.drum2 : P.drum], fill = last && s >= (big ? 8 : 12) && !brk;
    // Drums
    if (brk) {
      // The roll before the drop: eighths, sixteenths, and the last half bar in thirty-seconds.
      if (c >= 18) { const dens = c === 18 ? 2 : 1; if (s % dens === 0) this.snare(t, 0.2 + 0.5 * ((c - 18) * 16 + s) / 32); if (c === 19 && s >= 8) this.snare(t + dur / 2, 0.5); }
      else if (s === 0) this.kick(t, 0.8, 'soft', dur);
    } else {
      const ka = AMP[g.k[s]]; if (ka && !(big && s >= 12)) this.kick(t, ka, P.kick || 'punch', dur);
      const sa = AMP[g.s[s]]; if (sa && !fill) this.snare(t, 0.85 * sa);
      if (fill) { if (P.perc === 'tom') this.tom(t, 0.8, (s - 8) >> 1); else this.snare(t, 0.35 + 0.1 * (s % 4)); if (big && s >= 12) this.snare(t + dur / 2, 0.45); }
      const ha = AMP[g.h[s]]; if (ha) this.hat(t, 0.3 * ha, g.h[s] === 'X' || (drop && s % 4 === 2));
      if (drop && s % 2) this.hat(t, 0.12);
      if (P.perc === 'palmas' && 'x.xx.x.xx.x.x.xx'[s] === 'x') this.palma(t, s % 6 === 0 ? 0.42 : 0.26, s);
      if (P.perc === 'clap' && (s === 4 || s === 12)) this.clap(t, 0.4);
      if (P.perc === 'clang' && (s === 6 || s === 11) && c % 2) this.clang(t, 0.4, s);
      if (P.perc === 'shaker') this.hat(t, s % 4 === 2 ? 0.14 : 0.07);
      if (P.perc === 'tom' && 'x..x..x...x.x...'[s] === 'x') this.tom(t, 0.5, s);
    }
    // Bass, guitars, growl
    const at = d => (d === 6 ? -1 : d);
    if (!brk) { const d = deg(P.bass[s]); if (d != null) this.bass(t, this.note(root + at(d), P.root < 40 ? 0 : -1), 0.85, dur * (P.bassType === 'sub' || P.bassType === 'reese' ? 3 : 0.9), P.bassType); }
    if (P.riff && !brk && (part !== 'groove' || c >= 4)) { const d = deg(P.riff[s]); if (d != null) this.chug(t, this.note(root + at(d), P.root < 40 ? 0 : -1), 0.8, P.riff[(s + 1) % 16] === '.' ? dur * 1.7 : dur * 0.8); }
    if (P.growl && !brk) { const d = deg(P.growl[s]); if (d != null) this.growl(t, this.note(root + at(d), -1), 0.8, dur * 2.2, (this.i * 7) % 5); }
    if (P.acid && part !== 'groove') { const d = deg(P.hookA[(c % 2) * 16 + s]); if (d != null) this.acid(t, hz(this.note(d, 1)), 0.5, dur * 1.1, (c % 8) / 8 + k * 0.4, s % 4 === 0); }
    // Arpeggio in sixteenths, an octave higher in the last bar of four
    if (part !== 'groove' || c >= 4) { const a = P.arp, d = deg(a[this.i % a.length]); if (d != null) this.arp(t, hz(this.note(root + d, last && drop ? 3 : 2)), brk ? 0.2 : 0.15, dur * 1.6, 2200 + 3000 * k + 1800 * Math.sin(this.i * 0.05)); }
    // The hooks: A when it settles, B on the drop (with its octave when it burns)
    if (part === 'hook' || part === 'drop') {
      const h = part === 'drop' && c % 8 >= 4 ? P.hookB : part === 'drop' ? (c % 16 >= 8 ? P.hookB : P.hookA) : P.hookA, i = (c % 2) * 16 + s, d = deg(h[i]);
      if (d != null && !(P.acid && h === P.hookA)) { let len = 1; while (len < 8 && h[(i + len) % 32] === '.') len++; this.lead(t, hz(this.note(d, P.root < 40 ? 2 : 1)), 0.5, dur * Math.min(len, 6) * 0.95, P.lead, hot || P.boss); }
    }
    if (drop && !P.riff && (s === 0 || (s === 6 && c % 2) || s === 10)) this.stab(t, root, 0.3);
    if (P.stabs && P.stabs[s] !== '.') this.stab(t, root, P.stabs[s] === 'X' ? 0.75 : 0.5, true);
  }
  // ---------------- The band ----------------
  env(g, t, a, peak, len) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, len)); }
  osc(type, f, t, end, to, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  hiss(t, len, to) { const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; n.connect(to); n.start(t, Math.random()); n.stop(t + len); return n; }
  filt(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  gain(to) { const g = this.ctx.createGain(); g.connect(to); return g; }
  kick(t, v, kind, dur) {
    const g = this.gain(kind === 'dist' ? this.kickShape : this.drums), len = kind === 'dist' ? Math.min(0.24, dur * 2.6) : kind === 'soft' ? 0.2 : 0.24, o = this.osc('sine', 150, t, t + len + 0.02, g);
    o.frequency.setValueAtTime(kind === 'soft' ? 150 : 320, t); o.frequency.exponentialRampToValueAtTime(kind === 'soft' ? 60 : 85, t + 0.03); o.frequency.exponentialRampToValueAtTime(42, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.setValueAtTime(v, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (kind !== 'soft') { const c = this.gain(this.drums); this.env(c, t, 0.001, v * 0.35, 0.02); this.hiss(t, 0.03, this.filt('highpass', 2500, 0.7, c)); }
    // The pump: the rest of the band dips under the kick and comes back before the next one.
    const low = kind === 'soft' ? 0.6 : 0.28, rel = Math.min(0.17, dur * 2.6); this.duck.gain.setValueAtTime(low, t); this.duck.gain.linearRampToValueAtTime(1, t + rel);
  }
  snare(t, v) {
    const g = this.gain(this.drums); this.env(g, t, 0.001, v * 1.05, 0.17); g.connect(this.verb); this.hiss(t, 0.18, this.filt('highpass', 1400, 0.6, g));
    const b = this.gain(this.drums); this.env(b, t, 0.001, v * 0.7, 0.11); const o = this.osc('triangle', 260, t, t + 0.13, b); o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.06);
  }
  clap(t, v) { for (let j = 0; j < 3; j++) { const g = this.gain(this.drums); this.env(g, t + j * 0.011, 0.001, v * 0.95, j === 2 ? 0.14 : 0.02); if (j === 2) g.connect(this.verb); this.hiss(t + j * 0.011, 0.16, this.filt('bandpass', 1500, 1.1, g)); } }
  // Palmas: dry hands, sordas and claras by turns.
  palma(t, v, s) { const g = this.gain(this.drums); this.env(g, t, 0.001, v * 1.3, 0.05); g.connect(this.verb); this.hiss(t, 0.06, this.filt('bandpass', s % 2 ? 1150 : 2300, 1.8, g)); }
  hat(t, v, open = false) { const len = open ? 0.15 : 0.035, g = this.gain(this.drums); this.env(g, t, 0.001, v * 1.9, len); this.hiss(t, len + 0.02, this.filt('highpass', 7600, 0.8, g)); }
  rim(t, v) { const g = this.gain(this.drums); this.env(g, t, 0.001, v, 0.04); this.osc('square', 820, t, t + 0.05, this.filt('bandpass', 1700, 3, g)); }
  tom(t, v, s) { const f = [98, 82, 73, 110, 65][Math.abs(s) % 5], g = this.gain(this.drums); this.env(g, t, 0.002, v * 0.9, 0.34); g.connect(this.verb); const o = this.osc('sine', f, t, t + 0.36, g); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); const n = this.gain(this.drums); this.env(n, t, 0.001, v * 0.2, 0.05); this.hiss(t, 0.06, this.filt('bandpass', 700, 0.8, n)); }
  clang(t, v, s) { const f = 340 + (s % 5) * 55, g = this.gain(this.drums); this.env(g, t, 0.001, v * 0.22, 0.28); g.connect(this.verb); const o = this.osc('sine', f, t, t + 0.3, g), mg = this.gain(o.frequency); mg.gain.setValueAtTime(f * 5, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.2); this.osc('sine', f * 3.53, t, t + 0.3, mg); }
  crash(t, v) { const g = this.gain(this.drums); this.env(g, t, 0.002, v * 0.6, 1.7); g.connect(this.verb); this.hiss(t, 1.75, this.filt('highpass', 5200, 0.5, g)); const b = this.gain(this.out); this.env(b, t, 0.004, v * 0.5, 0.9); const o = this.osc('sine', 90, t, t + 0.95, b); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.8); }
  impactTail(t) { const g = this.gain(this.verb); this.env(g, t, 0.003, 0.5, 0.5); const o = this.osc('sine', 100, t, t + 0.55, g); o.frequency.exponentialRampToValueAtTime(38, t + 0.5); }
  rise(t, len) { const g = this.gain(this.out); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + len); g.gain.setValueAtTime(0.0001, t + len + 0.01); const f = this.filt('bandpass', 400, 2.5, g); f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7500, t + len); this.hiss(t, len + 0.02, f); }
  bass(t, m, v, len, type) {
    v *= this.song.low ?? 1;
    const f0 = hz(m < 28 ? m + 12 : m), end = t + len + 0.04;
    if (type === 'muted') { const g = this.gain(this.duck); this.env(g, t, 0.004, v * 0.5, len); const f = this.filt('lowpass', 420, 2, g); this.osc('sawtooth', f0, t, end, f); this.osc('sine', f0, t, end, g); return; }
    const g = this.gain(type === 'sub' ? this.duck : this.bassBus); this.env(g, t, 0.003, v * (type === 'sub' ? 1.5 : 0.6), len);
    if (type === 'sub') { this.osc('sine', f0, t, end, g); this.osc('triangle', f0 * 2, t, end, this.filt('lowpass', 500, 1, g)); return; }
    const f = this.filt('lowpass', 800, type === 'pluck' ? 9 : 4, g), top = type === 'pluck' ? 1900 : type === 'reese' ? 900 + 700 * this.k : 1300 + 1500 * this.k;
    f.frequency.setValueAtTime(top, t); f.frequency.exponentialRampToValueAtTime(type === 'reese' ? 420 : 170, t + len);
    if (type === 'reese') { this.osc('sawtooth', f0, t, end, f, -16); this.osc('sawtooth', f0, t, end, f, 16); } else this.osc(type === 'square' ? 'square' : 'sawtooth', f0, t, end, f);
    this.osc('sine', f0, t, end, g);
  }
  // Palm-muted power chord: root and fifth through a lot of distortion and a cabinet.
  chug(t, m, v, len) { const g = this.gain(this.gtrBus); this.env(g, t, 0.003, v * 0.55, len); const f = this.filt('lowpass', 2600, 1, g), r = hz(m < 33 ? m + 12 : m); for (const [x, d] of [[1, -5], [1.4983, 5], [2, 0]]) this.osc('sawtooth', r * x, t, t + len + 0.03, f, d); }
  // A bass that speaks: two saws through a resonant filter that opens and closes on every note, in a different shape each time.
  growl(t, m, v, len, shape) { v *= this.song.low ?? 1; const g = this.gain(this.growlBus); this.env(g, t, 0.004, v * 0.6, len); const f = this.filt('bandpass', 400, 3.2, g), r = hz(m < 33 ? m + 12 : m), a = [300, 1500, 500, 2300, 800][shape], b = [1800, 350, 2500, 450, 1300][shape]; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len * 0.5); f.frequency.exponentialRampToValueAtTime(a, t + len); const o = this.osc('sawtooth', r, t, t + len + 0.03, f, -12); this.osc('square', r * 1.005, t, t + len + 0.03, f, 12); const mg = this.gain(o.frequency); mg.gain.value = r * 1.2; this.osc('sine', r * 2, t, t + len + 0.03, mg); }
  acid(t, f0, v, len, open, accent) { const g = this.gain(this.acidBus); this.env(g, t, 0.002, v * (accent ? 0.75 : 0.5), len); const f = this.filt('lowpass', 500, 9, g); f.frequency.setValueAtTime(500 + 3600 * Math.min(1, open) * (accent ? 1.3 : 1), t); f.frequency.exponentialRampToValueAtTime(220 + 300 * open, t + len); this.osc('sawtooth', f0, t, t + len + 0.03, f); }
  // A plucked string: a hard attack and harmonics that die sooner the higher they are.
  pluck(t, f0, v, len, to, trem = 0) { const out = this.gain(to), L = Math.max(0.25, len); out.gain.setValueAtTime(1, t); if (trem) { this.osc('triangle', trem, t, t + L + 0.1, (g => { g.gain.value = 0.45; g.connect(out.gain); return g; })(this.ctx.createGain())); } for (let h = 1; h <= 5; h++) { const g = this.gain(out); this.env(g, t, 0.002, v / Math.pow(h, 0.9), L / Math.sqrt(h)); this.osc(h % 2 ? 'triangle' : 'sine', f0 * h * (1 + h * h * 0.0004), t, t + L + 0.1, g); } const n = this.gain(out); this.env(n, t, 0.001, v * 0.5, 0.018); this.hiss(t, 0.03, this.filt('bandpass', 2600, 1.2, n)); }
  arp(t, f0, v, len, cut) { if (this.song.arpType === 'marimba') { for (const [m, a, l] of [[1, 1, 0.3], [3.93, 0.3, 0.09]]) { const g = this.gain(this.arpBus); this.env(g, t, 0.001, v * 0.8 * a, l); this.osc('sine', f0 * m, t, t + l + 0.03, g); } return; } if (this.song.arpType === 'organ') { this.pipe(t, f0, v * 0.3, len, this.arpBus); return; } if (this.song.arpType === 'guitar') { this.pluck(t, f0 / 2, v * 0.55, 0.22, this.arpBus); return; } if (this.song.arpType === 'chip') { const g = this.gain(this.arpBus); this.env(g, t, 0.001, v * 0.5, len * 0.7); this.osc('square', f0, t, t + len, g); return; } const g = this.gain(this.arpBus); this.env(g, t, 0.002, v, len); const f = this.filt('lowpass', Math.max(300, cut), 4, g); this.osc('sawtooth', f0, t, t + len + 0.03, f, (this.i % 2 ? 6 : -6)); }
  lead(t, f0, v, len, kind, wide) {
    if (kind === 'guitar') { const g = this.gain(this.gtrBus); this.env(g, t, 0.005, v * 0.2, len + 0.1); const o = this.osc('sawtooth', f0, t, t + len + 0.14, g, -4), p = this.osc('sawtooth', f0 * (wide ? 1.4983 : 1), t, t + len + 0.14, g, 4), vg = this.gain(o.frequency); vg.connect(p.frequency); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f0 * 0.014, t + len); this.osc('sine', 6, t, t + len + 0.14, vg); return; }
    if (kind === 'spanish') { // rasgueo on the long notes: the chord brushed, then the note
      if (len > 0.3) for (let j = 0; j < 4; j++) this.pluck(t + j * 0.016, f0 * [0.5, 0.75, 1, 1.5][j], v * 0.5, 0.4, this.leadBus); else this.pluck(t, f0, v * 0.95, len + 0.2, this.leadBus); if (wide) this.pluck(t, f0 * 2, v * 0.35, len + 0.1, this.leadBus); return; }
    if (kind === 'surf') { this.pluck(t, f0, v * 1.1, len + 0.35, this.leadBus, 9); this.pluck(t + 0.004, f0 * 1.003, v * 0.6, len + 0.3, this.echo, 9); return; }
    if (kind === 'organ') { this.pipe(t, f0, v * 0.22, len, this.leadBus); if (wide) this.pipe(t, f0 / 2, v * 0.12, len, this.leadBus); return; }
    if (kind === 'theremin') { const g = this.gain(this.leadBus), from = this.slide && t - this.slide[1] < 0.25 ? this.slide[0] : f0 * 0.94; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.36, t + 0.035); g.gain.setTargetAtTime(0.0001, t + len, 0.05); const o = this.osc('sine', f0, t, t + len + 0.3, g), p = this.osc('triangle', f0, t, t + len + 0.3, this.filt('lowpass', 2600, 0.7, g)), vb = this.gain(o.frequency); vb.connect(p.frequency); for (const q of [o, p]) { q.frequency.setValueAtTime(from, t); q.frequency.exponentialRampToValueAtTime(f0, t + 0.07); } vb.gain.setValueAtTime(0, t); vb.gain.linearRampToValueAtTime(f0 * 0.018, t + 0.25); this.osc('sine', 6.2, t, t + len + 0.3, vb); this.slide = [f0, t + len]; return; }
    if (kind === 'chip') { const g = this.gain(this.leadBus); this.env(g, t, 0.001, v * 0.5, len + 0.04); const o = this.osc('square', f0, t, t + len + 0.06, g); if (len > 0.16) { const lfo = this.gain(o.frequency); lfo.gain.setValueAtTime(0, t + 0.08); lfo.gain.linearRampToValueAtTime(f0 * 0.02, t + 0.14); this.osc('square', 7, t, t + len, lfo); } o.frequency.setValueAtTime(f0 * 2, t); o.frequency.setValueAtTime(f0, t + 0.018); return; }
    if (kind === 'brass') { const g = this.gain(this.leadBus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.6, t + 0.03); g.gain.setTargetAtTime(v * 0.42, t + 0.05, 0.06); g.gain.setTargetAtTime(0.0001, t + len, 0.03); const f = this.filt('lowpass', 700, 2.2, g); f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(3600, t + 0.05); f.frequency.setTargetAtTime(1700, t + 0.08, 0.1); for (const d of [-9, 9]) { const o = this.osc('sawtooth', f0, t, t + len + 0.2, f, d); o.frequency.setValueAtTime(f0 * 0.94, t); o.frequency.linearRampToValueAtTime(f0, t + 0.035); } if (wide) this.osc('sawtooth', f0 / 2, t, t + len + 0.2, f); return; }
    if (kind === 'whistle') { const g = this.gain(this.leadBus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.75, t + 0.02); g.gain.setTargetAtTime(0.0001, t + len, 0.04); const o = this.osc('sine', f0 * 2, t, t + len + 0.25, g), vb = this.gain(o.frequency); vb.gain.setValueAtTime(0, t); vb.gain.linearRampToValueAtTime(f0 * 0.03, t + 0.2); this.osc('sine', 5.5, t, t + len + 0.25, vb); this.osc('triangle', f0, t, t + len + 0.2, this.filt('lowpass', 1800, 0.7, g)); return; }
    if (kind === 'acid') { this.acid(t, f0, v * 1.5, Math.min(len, 0.3), 0.9, true); return; }
    const g = this.gain(this.leadBus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.36, t + 0.006); g.gain.setTargetAtTime(v * 0.22, t + 0.02, 0.08); g.gain.setTargetAtTime(0.0001, t + len, 0.05);
    const f = this.filt('lowpass', 5200, 0.7, g); for (const d of [-19, -7, 6, 18]) this.osc('sawtooth', f0, t, t + len + 0.3, f, d); if (wide) this.osc('sawtooth', f0 * 2, t, t + len + 0.3, this.filt('lowpass', 4200, 0.7, g), 3);
  }
  // An organ pipe: octaves and a fifth that sound all together and stop at once.
  pipe(t, f0, v, len, to) { const g = this.gain(to); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setTargetAtTime(0.0001, t + len, 0.03); for (const [m, a] of [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.3], [4, 0.25]]) { const q = this.gain(g); q.gain.value = a; this.osc('sine', f0 * m, t, t + len + 0.2, q); } }
  stab(t, root, v, brass = false) { const g = this.gain(brass ? this.out : this.duck); this.env(g, t, 0.006, v * (brass ? 0.34 : 0.8), brass ? 0.55 : 0.2); g.connect(this.verb); const f = this.filt('lowpass', 3400, 1.5, g); f.frequency.setValueAtTime(brass ? 2600 : 4200, t); f.frequency.exponentialRampToValueAtTime(500, t + (brass ? 0.5 : 0.18)); for (const d of brass ? [-7, 0, 4] : [0, 2, 4]) for (const x of [-11, 11]) this.osc('sawtooth', hz(this.note(root + d, 1)), t, t + (brass ? 0.6 : 0.25), f, x); }
  bell(t, f0, v) { const g = this.gain(this.leadBus); this.env(g, t, 0.003, v, 1.1); const o = this.osc('sine', f0, t, t + 1.15, g), mg = this.gain(o.frequency); mg.gain.setValueAtTime(f0 * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.5); this.osc('sine', f0 * 3.01, t, t + 1.15, mg); }
}
