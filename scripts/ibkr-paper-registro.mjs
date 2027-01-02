// Datos privados del robot IBKR paper que no pueden salir en los registros públicos de GitHub Actions. Viven en D1.
//   node scripts/ibkr-paper-registro.mjs guardar <fichero> <modo>   añade el registro de esta ejecución (las últimas 60)
//   node scripts/ibkr-paper-registro.mjs archivar                   copia libreta e histórico antes de un reinicio
import {existsSync, readFileSync} from 'node:fs';
import {cloudDatabase} from './cloud-db.mjs';

const LEER = {
  registro: "SELECT payload,updated_at FROM personal_datasets WHERE name='ibkr-paper-registro'",
  archivo: "SELECT payload,updated_at FROM personal_datasets WHERE name='ibkr-paper-archivo'",
  libro: "SELECT payload,updated_at FROM personal_datasets WHERE name='ibkr-paper-libro'",
  historico: "SELECT payload,updated_at FROM personal_datasets WHERE name='ibkr-paper'",
};
const ESCRIBIR = {
  registro: "INSERT INTO personal_datasets(name,payload,updated_at) VALUES('ibkr-paper-registro',?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at",
  archivo: "INSERT INTO personal_datasets(name,payload,updated_at) VALUES('ibkr-paper-archivo',?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at",
};
// una fila existente que no se puede leer es un error: no se sobrescribe
const leer = async (db, clave) => { const fila = await db.prepare(LEER[clave]).first(); return fila ? JSON.parse(fila.payload) : null; };
const escribir = (db, clave, datos) => db.prepare(ESCRIBIR[clave]).bind(JSON.stringify(datos), new Date().toISOString()).run();

export async function guardarRegistro(db, texto, modo, fecha = new Date().toISOString()) {
  const ejecuciones = (await leer(db, 'registro'))?.ejecuciones || [];
  ejecuciones.push({fecha, modo: String(modo || '').slice(0, 20), texto: String(texto).slice(-20000)});
  await escribir(db, 'registro', {ejecuciones: ejecuciones.slice(-60)});
}

export async function archivar(db, fecha = new Date().toISOString()) {
  const libro = await leer(db, 'libro'), historico = await leer(db, 'historico');
  if (!libro || !historico) throw new Error('No hay libreta o histórico que archivar');
  const copias = (await leer(db, 'archivo'))?.copias || [];
  copias.push({fecha, libro, historico});
  await escribir(db, 'archivo', {copias});                  // si no cupiera en la fila, falla y no se reinicia nada
  const guardado = (await leer(db, 'archivo'))?.copias?.at(-1);
  if (JSON.stringify(guardado) !== JSON.stringify({fecha, libro, historico})) throw new Error('La copia no coincide con el original');
  return copias.length;
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/ibkr-paper-registro.mjs')) {
  const [accion, fichero, modo] = process.argv.slice(2);
  const db = cloudDatabase();
  if (accion === 'guardar') { if (existsSync(fichero)) await guardarRegistro(db, readFileSync(fichero, 'utf8'), modo); console.log('Registro guardado en privado'); }
  else if (accion === 'archivar') { await archivar(db); console.log('Libreta e histórico archivados y comprobados'); }
  else { console.error('Uso: guardar <fichero> <modo> | archivar'); process.exit(2); }
}
