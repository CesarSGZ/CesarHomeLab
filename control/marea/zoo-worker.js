// ÚLTIMA SEÑAL: grows the creatures apart, and the arms of the suit, so that the game does not stop while it happens. In: which one. Out: its bones and its skin, at three distances.
import { raise } from './species.js';
onmessage = async e => { const { t, q } = e.data; try { const o = t.startsWith('brazo:') ? { q, lod: [(await import('./arm.js')).limb(t)] } : raise(t, q), L = []; for (const l of o.lod) for (const a of Object.values(l)) L.push(a.buffer); postMessage({ t, o }, L); } catch (x) { postMessage({ t, bad: String(x?.stack || x).slice(0, 600) }); } };
postMessage({ up: 1 });
