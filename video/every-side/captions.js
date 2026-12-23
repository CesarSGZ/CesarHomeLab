// Titles over the picture. window.at(t) sets every element for one instant and
// returns a key that only changes when the picture does.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = x => 1 - Math.pow(1 - clamp(x), 4), inn = x => Math.pow(clamp(x), 3);
const el = (cls, html = '', p = document.body) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; p.append(e); return e; };

// from, to, position, lines [class, text, extra delay], options
const LIST = [
  [.3, 2.2, { left: 120, top: 150 }, [['h', 'Most people'], ['h', 'see an aircraft.']], 'sky'],
  [3.7, 6.05, { left: 120, top: 96 }, [['h', 'I see every system'], ['h', 'inside it.']], 'sky'],
  [8.75, 11.85, { left: 120, bottom: 84 }, [['h', 'Aerospace Systems Engineer']], 'sky', 'low'],
  [12.08, 13.25, { left: 112, bottom: 84 }, [['w', 'Data']], 'sky'],
  [14.95, 16.85, { left: 960, top: 352 }, [['b', 'Procurement and supply chain'], ['s', 'SAP BW, HANA and BI'], ['s', 'Airbus, 2022 to 2023']], 'sky'],
  [17.95, 19.2, { left: 120, top: 92 }, [['h', 'Every part in its place.']], 'sky'],
  [19.28, 20.5, { left: 112, top: 92 }, [['w', 'Power']], 'sky'],
  [20.9, 24, { left: 120, bottom: 62 }, [['b', 'Eurodrone powerplant'], ['s', 'Requirements,'], ['s', 'verification and test']], 'sky'],
  [24.2, 26.35, { left: 120, top: 92 }, [['m', 'Icing. Bird strike.'], ['m', 'Engine integration.']], 'sky', 'top'],
  [26.5, 27.95, { left: 112, top: 80 }, [['w', 'Programme']], 'sky'],
  [28.5, 31.1, { left: 120, bottom: 74 }, [['m', 'Project Management Office'], ['s', 'A330 MRTT and strategic R&amp;D programmes']], 'sky', 'low'],
  [36.35, 38.2, { left: 120, top: 92 }, [['h', 'From February 2027']], 'sky'],
  [38.45, 45.5, { left: 120, bottom: 74 }, [['h', 'Avionics Systems Engineer'], ['s', 'Airbus Defence and Space, Manching, Germany', .25]], 'sky', 'low'],
  [38.75, 40.72, { left: 120, top: 92 }, [['w', 'Tornado']], 'sky'],
  [40.86, 43.12, { left: 120, top: 92 }, [['w', 'Eurodrone']], 'sky'],
  [43.26, 45.5, { left: 120, top: 92 }, [['w', 'Ravenstorm']], 'sky'],
  [45.7, 47.95, { left: 120, top: 92 }, [['h', 'Three generations.'], ['h', 'One nervous system.', .55]], 'sky'],
  [48.15, 50.2, { left: 120, top: 92 }, [['m', 'PMP certified'], ['m', 'MSc and BSc in Aerospace Engineering', .12], ['m', 'Five languages', .24]], 'sky', 'top'],
  [50.4, 52.3, { left: 120, top: 92 }, [['h', 'One engineer.'], ['h', 'Every side of the aircraft.', .3]], 'sky', 'top'],
  [53.5, 61, { left: 120, top: 150 }, [['n', 'César Solla González'], ['b', 'Aerospace Systems Engineer', .15], ['s', 'cesar-solla.pages.dev', .9], ['s', 'cesarsollagonzalez@gmail.com', 1.0], ['s', 'linkedin.com/in/cesarsgz', 1.1]], 'sky']
].map(([a, b, pos, lines, tone, scrim]) => {
  const g = scrim ? el(`scrim ${scrim}`) : null, c = el(`c ${tone || ''}`); for (const [k, v] of Object.entries(pos)) c.style[k] = v + 'px';
  const L = lines.map(([k, html, d = 0]) => { const l = document.createElement('span'); l.className = `l ${k}`; l.innerHTML = `<span>${html}</span>`; c.append(l); return [l.firstChild, d]; });
  if (lines.some(l => l[1].includes('pages.dev'))) c.children[2].style.marginTop = '46px';
  return { a, b, c, g, L };
});

// The plan from above: lane names, milestones and the line of today.
const P0 = 31.2, lanes = [['Scope', 892], ['Schedule', 726], ['Cost', 562], ['Risk', 396], ['What comes next', 226]].map(([k, y], i) => { const e = el('lane', `<span class="l"><span>${k}</span></span>`); e.style.left = '196px'; e.style.top = (y - 104) + 'px'; return [e.querySelector('span span'), i, e]; });
const today = el('', '<b>Today</b>'); today.id = 'today';
const dias = [[470, 878], [760, 712], [640, 547], [980, 878], [900, 383], [1180, 712]].map(([x, y]) => { const d = el('dia'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.x = x; return d; });

window.at = t => {
  let key = '';
  for (const q of LIST) {
    const on = t >= q.a && t < q.b; q.c.classList.toggle('on', on); const e = inn((t - (q.b - .24)) / .24);
    if (q.g) { const o = clamp((t - q.a + .15) / .4) * (1 - clamp((t - q.b + .2) / .25)); q.g.style.opacity = o; key += o.toFixed(3); }
    if (!on) continue; key += LIST.indexOf(q) + ':';
    q.L.forEach(([s, d], i) => { const u = out((t - q.a - d - i * .07) / .62); s.style.transform = `translateY(${((1 - u) * 112).toFixed(2)}%)`; key += u.toFixed(4) + ','; });
    q.c.style.opacity = 1 - e; key += e.toFixed(3) + ';';
  }
  const p = t - P0, live = p > 0 && p < 4.8, ex = 1 - inn((p - 4.5) / .28);
  lanes.forEach(([s, i, e]) => { const u = live ? out((p - .35 - i * .42) / .6) : 0; e.style.visibility = live && u > 0 ? 'visible' : 'hidden'; s.style.transform = `translateY(${((1 - u) * 112).toFixed(2)}%)`; e.style.opacity = ex; key += u.toFixed(3); });
  const x = 330 + clamp((p - 1.1) / 3.4) * 1190, tv = live ? out((p - 1.1) / .5) : 0; today.style.visibility = tv > 0 ? 'visible' : 'hidden'; today.style.left = x + 'px'; today.style.transform = `scaleY(${tv})`; today.style.opacity = ex; key += live ? x.toFixed(1) : '';
  dias.forEach(d => { const u = live ? clamp((x - d.x) / 70) : 0, v = u <= 0 ? 0 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2); d.style.visibility = v > 0 ? 'visible' : 'hidden'; d.style.transform = `rotate(45deg) scale(${v.toFixed(3)})`; d.style.opacity = ex; });
  return key;
};
await document.fonts.load('700 100px B612'); await document.fonts.load('400 50px B612'); await document.fonts.ready; document.title = 'ready';
