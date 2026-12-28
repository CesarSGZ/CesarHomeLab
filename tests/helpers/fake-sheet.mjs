// The real training-backend/Code.gs over a spreadsheet in memory.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function fakeSheet(key = 'invented-key-of-tests', tabs = { Rutina: [['h']], Alternativas: [['h']], Registro: [['h']] }) {
  const size = {};
  const page = name => {
    size[name] ||= 100;
    const at = (r, c) => tabs[name][r]?.[c] ?? '', columns = () => Math.max(1, ...tabs[name].map(r => r.length)), quiet = () => range;
    let range;
    const make = (r, c, nr = 1, nc = 1) => (range = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => at(r - 1 + i, c - 1 + j))),
      setValues(v) { if (r + nr - 1 > size[name]) throw new Error('outside the sheet'); if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('size'); v.forEach((x, i) => x.forEach((y, j) => { (tabs[name][r - 1 + i] ||= [])[c - 1 + j] = y; })); return this; },
      setNumberFormat: quiet, setFontWeight: quiet, clearContent() { this.setValues(Array.from({ length: nr }, () => Array(nc).fill(''))); },
      sort(k) { const l = tabs[name].slice(r - 1, r - 1 + nr).sort((a, b) => (String(a[k - 1]) < String(b[k - 1]) ? -1 : 1)); tabs[name].splice(r - 1, nr, ...l); }
    });
    return { getLastRow: () => tabs[name].length, getLastColumn: columns, getMaxColumns: () => Math.max(26, columns()), insertColumnsAfter() {}, getMaxRows: () => size[name], insertRowsAfter(_, n) { size[name] += n; }, setFrozenRows() {}, setFrozenColumns() {}, getRange: make, deleteRow: n => tabs[name].splice(n - 1, 1), getDataRange: () => make(1, 1, tabs[name].length, columns()) };
  };
  const book = { getSheetByName: n => (tabs[n] ? page(n) : null), insertSheet: n => { tabs[n] = []; return page(n); }, getNumSheets: () => Object.keys(tabs).length };
  const box = { SpreadsheetApp: { getActive: () => book }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => key }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) }, Session: { getScriptTimeZone: () => 'Europe/Madrid' }, Utilities: {}, Logger: { log() {} } };
  vm.createContext(box); vm.runInContext(readFileSync(new URL('../../training-backend/Code.gs', import.meta.url), 'utf8'), box);
  return { tabs, post: body => box.doPost({ postData: { contents: body } }) };
}
