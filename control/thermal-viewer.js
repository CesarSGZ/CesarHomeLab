import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

// Visor 3D del Fractal Terra. Todo sale de `geometry` en terra-thermal-summary.json
// (lo genera tools/terra-cfd/build_geometry.py). Ejes del dato: x delante→detrás,
// y panel de la gráfica→panel del procesador, z suelo→arriba (mm).

const shell = document.getElementById('thermal-3d-shell');
const canvas = document.getElementById('thermal-3d-canvas');
const fallback = document.getElementById('thermal-3d-fallback');
const readout = document.getElementById('thermal-component-readout');
const legendBox = document.getElementById('thermal-3d-legend');

// La página cambia de idioma con `lang` en #thermal y avisa con el evento `thermal-lang`
const page = document.getElementById('thermal');
const isEs = () => page?.lang === 'es';
const L = (o) => (isEs() ? o.label_es : o.label);

const S = 0.01;
let CASE = { x: 343, y: 153, z: 198 };

// Colour by what each part does…
const ROLE = {
  heat: { color: 0xff8f66, label: 'Heat source', label_es: 'Da calor' },
  fan: { color: 0x52d9ff, label: 'Fan', label_es: 'Ventilador' },
  duct: { color: 0x2ec4a6, label: 'Printed duct', label_es: 'Canal impreso' },
  structure: { color: 0x9fb2bb, label: 'Structure', label_es: 'Estructura' },
  porous: { color: 0x8a969c, label: 'Cables / grille', label_es: 'Cables y rejillas' },
};
// …or by how sure we are of where it is.
const CERTAINTY = {
  measured: { color: 0xc9ff3d, label: 'Measured / official', label_es: 'Medido u oficial' },
  official: { color: 0xc9ff3d, label: 'Measured / official', label_es: 'Medido u oficial' },
  photo: { color: 0x52d9ff, label: 'From photos', label_es: 'Sacado de fotos' },
  assumed: { color: 0xa98be0, label: 'Assumed', label_es: 'Supuesto' },
};
const HEAT_TINT = { GPU: 0xff8f66, CPU_COOLER: 0xff6f4f, RAM: 0xf2c14e, PSU: 0xffb36b };
const AIR_IN = 0x52d9ff;
const AIR_OUT = 0xff8f66;

if (shell && canvas) {
  let initialized = false;
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting) && !initialized) {
      initialized = true;
      observer.disconnect();
      initViewer().catch((error) => {
        console.error('Terra 3D viewer:', error);
        canvas.hidden = true;
        fallback.hidden = false;
      });
    }
  }, { rootMargin: '120px' });
  observer.observe(shell);
}

// mm del dato → mundo (Y arriba)
const P = (x, y, z) => new THREE.Vector3((x - CASE.x / 2) * S, (z - CASE.z / 2) * S, (y - CASE.y / 2) * S);
const boxCentre = (b) => P(b.min[0] + b.size[0] / 2, b.min[1] + b.size[1] / 2, b.min[2] + b.size[2] / 2);
const boxSize = (b) => [b.size[0] * S, b.size[2] * S, b.size[1] * S];

async function initViewer() {
  const response = await fetch('/control/data/terra-thermal-summary.json', {
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Geometry request failed: ${response.status}`);
  const model = (await response.json()).geometry;
  const [cx, cy, cz] = model.case.outer_body_mm;
  CASE = { x: cx, y: cy, z: cz };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.minDistance = 2.2;
  controls.maxDistance = 11;
  controls.addEventListener('change', render);

  scene.add(new THREE.HemisphereLight(0xe6fbff, 0x10171a, 1.7));
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa98be0, 0.9);
  rim.position.set(4, 1, -3);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);
  const selectable = [];
  const colorables = [];
  const explodables = [];
  const panelGroup = new THREE.Group();
  root.add(panelGroup);

  const tint = (part, mode) => {
    if (mode === 'certainty') return (CERTAINTY[part.certainty] || CERTAINTY.assumed).color;
    if (part.role === 'heat') return HEAT_TINT[part.id] ?? ROLE.heat.color;
    return (ROLE[part.role] || ROLE.structure).color;
  };
  const mat = (part, opts = {}) => {
    const opacity = opts.opacity ?? 0.35;
    const material = opts.line
      ? new THREE.LineBasicMaterial({ transparent: true, opacity })
      : new THREE.MeshStandardMaterial({
        transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.15,
        depthWrite: opacity > 0.7, side: opts.side ?? THREE.FrontSide,
      });
    material.color.setHex(tint(part, 'role'));
    colorables.push({ material, part });
    return material;
  };
  const pick = (mesh, part) => {
    mesh.userData.part = part;
    selectable.push(mesh);
    return mesh;
  };

  addDesk(root, model.case);
  addCaseFrame(root, model.case, panelGroup);
  for (const panel of model.panels || []) addPanel(panelGroup, panel, model.case);

  const OFFSETS = {
    GPU: [0, 0, -1.2], GPU_FAN_1: [0, 0, -1.2], GPU_FAN_2: [0, 0, -1.2], GPU_FAN_3: [0, 0, -1.2],
    GPU_DUCT: [0, 0, -2.05], SPINE: [0, 0, -0.35], RISER: [0, -0.35, -0.9],
    MOTHERBOARD: [0, 0, 0.45], RAM: [0, 0.15, 1.0], CPU_COOLER: [0, 0, 1.2], CPU_FAN: [0, 0, 1.2],
    CPU_DUCT: [0, 0, 2.05], PSU: [-0.35, 0, 1.3], PSU_FAN: [-0.35, 0, 1.3],
    BOTTOM_FAN: [0, -0.9, 0], BOTTOM_GRILLE: [0, -0.55, 0], TOP_FAN: [0, 0.9, 0],
    CABLES_GPU: [-0.5, 0, -0.85], CABLES_MAIN: [0, 0.1, 0.75], CABLES_BOTTOM: [0, -0.45, 0.75],
  };
  for (const part of model.components) {
    const group = new THREE.Group();
    group.userData.offset = new THREE.Vector3(...(OFFSETS[part.id] || [0, 0, 0]));
    root.add(group);
    explodables.push(group);
    if (part.fan) addFan(group, part, mat, pick);
    else if (part.shape?.type === 'rings') addGpuDuct(group, part, mat, pick);
    else if (part.shape?.type === 'tube') addCpuDuct(group, part, mat, pick);
    else if (part.shape?.type === 'disc_grille') addDiscGrille(group, part, mat, pick);
    else if (part.role === 'porous') addCables(group, part, mat, pick);
    else if (part.id === 'RAM') addRam(group, part, mat, pick);
    else if (part.id === 'SPINE') addSpine(group, part, mat, pick);
    else if (part.id === 'CPU_COOLER') addCooler(group, part, mat, pick);
    else if (part.id === 'RISER') addBlock(group, part, mat, pick, 0.04);
    else addBlock(group, part, mat, pick);
  }

  const flow = new THREE.Group();
  root.add(flow);
  addAirflow(flow, model);

  // Cables con su recorrido (fotos) y los volúmenes porosos que los representan en el CFD
  const cableGroup = new THREE.Group();
  root.add(cableGroup);
  for (const cable of model.cables || []) addCableRoute(cableGroup, cable, mat, pick);
  const porousCables = explodables.filter((g, i) => model.components[i]?.id.startsWith('CABLES_'));

  // ---------- Aire del CFD: líneas de corriente animadas (OpenFOAM, malla de 2 mm) ----------
  const cfdGroup = new THREE.Group();
  root.add(cfdGroup);
  const cfdCache = {};
  const cfdTime = { value: 0 };
  const ductGroups = explodables.filter((g, i) => ['GPU_DUCT', 'CPU_DUCT'].includes(model.components[i]?.id));
  ductGroups.forEach((g) => { g.userData.componentId = model.components[explodables.indexOf(g)].id; });
  const cfdKey = document.getElementById('thermal-cfd-key');
  let cfdCase = 'off';
  let inView = true;
  new IntersectionObserver((entries) => { inView = entries.some((e) => e.isIntersecting); }).observe(shell);
  let raf = 0;
  let last = 0;
  async function loadCfd(name) {
    if (!cfdCache[name]) {
      const res = await fetch(`/control/data/cfd/${name}-streams.bin`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`CFD ${name}: ${res.status}`);
      cfdCache[name] = cfdLines(await res.arrayBuffer(), cfdTime);
    }
    return cfdCache[name];
  }
  function tick(now) {
    raf = 0;
    if (cfdCase === 'off') return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    if (inView && !document.hidden) {
      cfdTime.value += dt;
      render();
    }
    raf = requestAnimationFrame(tick);
  }
  async function showCfd(name) {
    cfdCase = name;
    document.querySelectorAll('[data-thermal-cfd]').forEach((peer) => setPressed(peer, peer.dataset.thermalCfd === name));
    cfdGroup.clear();
    const on = name !== 'off';
    flow.visible = !on && (document.querySelector('[data-thermal-flow]')?.getAttribute('aria-pressed') ?? 'true') !== 'false';
    // Canales montados en cada caso: S04 y S05 sin canales, S06 solo el de la CPU, el resto los dos
    const ducts = { s04: [], s05: [], s06: ['CPU_DUCT'] }[name] ?? ['GPU_DUCT', 'CPU_DUCT'];
    ductGroups.forEach((g) => { g.visible = !on || ducts.includes(g.userData.componentId); });
    if (cfdKey) {
      cfdKey.hidden = !on;
      const label = cfdKey.querySelector('b');
      const btn = document.querySelector(`.thermal-view-cfd [data-thermal-cfd="${name}"]`);
      if (label) label.textContent = btn?.textContent || name.toUpperCase();
    }
    if (on) {
      try {
        cfdGroup.add(await loadCfd(name));
      } catch (error) {
        console.warn(error);
      }
      if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    }
    render();
  }
  // Delegado: la sección del CFD pinta sus propios botones después de que arranque el visor
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-thermal-cfd]');
    if (!button) return;
    const inViewer = button.closest('.thermal-view-controls') !== null;
    if (!inViewer) shell.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showCfd(button.dataset.thermalCfd);
  });

  // ---------- UI ----------
  let mode = 'role';
  function renderLegend() {
    if (!legendBox) return;
    const entries = mode === 'certainty'
      ? [CERTAINTY.measured, CERTAINTY.photo, CERTAINTY.assumed]
      : [ROLE.heat, ROLE.fan, ROLE.duct, ROLE.structure, ROLE.porous];
    legendBox.setAttribute('aria-label', mode === 'certainty' ? 'How sure each position is' : 'What each part does');
    legendBox.innerHTML = entries.map((e) => `<span><i style="background:#${e.color.toString(16).padStart(6, '0')}"></i>${L(e)}</span>`).join('');
  }
  const toggle = (selector, onClick) => document.querySelectorAll(selector).forEach((button) => button.addEventListener('click', () => onClick(button)));
  const setPressed = (button, on) => { button.setAttribute('aria-pressed', String(on)); button.classList.toggle('active', on); };

  toggle('[data-thermal-colour]', (button) => {
    document.querySelectorAll('[data-thermal-colour]').forEach((peer) => setPressed(peer, peer === button));
    mode = button.dataset.thermalColour;
    for (const { material, part } of colorables) material.color.setHex(tint(part, mode));
    renderLegend();
    render();
  });
  const panelsButton = document.querySelector('[data-thermal-panels]');
  panelGroup.visible = panelsButton ? panelsButton.getAttribute('aria-pressed') === 'true' : true;
  toggle('[data-thermal-panels]', (button) => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    setPressed(button, on);
    panelGroup.visible = on;
    render();
  });
  toggle('[data-thermal-opaque]', (button) => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    setPressed(button, on);
    setPanelsOpaque(on);
    if (on && panelsButton && panelsButton.getAttribute('aria-pressed') !== 'true') panelsButton.click();
    render();
  });
  toggle('[data-thermal-cables]', (button) => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    setPressed(button, on);
    cableGroup.visible = on && !exploded;
    porousCables.forEach((g) => { g.visible = on; });
    render();
  });
  toggle('[data-thermal-flow]', (button) => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    setPressed(button, on);
    flow.visible = on && cfdCase === 'off';
    render();
  });
  let exploded = false;
  toggle('[data-thermal-explode]', (button) => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    setPressed(button, on);
    exploded = on;
    cableGroup.visible = !on && document.querySelector('[data-thermal-cables]')?.getAttribute('aria-pressed') !== 'false';
    for (const group of explodables) group.position.copy(on ? group.userData.offset : new THREE.Vector3());
    flow.visible = !on && cfdCase === 'off' && (document.querySelector('[data-thermal-flow]')?.getAttribute('aria-pressed') ?? 'true') !== 'false';
    cfdGroup.visible = !on;
    render();
  });

  const presets = {
    iso: [4.6, 3.1, 4.3],
    gpu: [0, 0.3, -5.6],
    board: [0, 0.3, 5.6],
    top: [0, 6.4, 0.01],
  };
  toggle('[data-thermal-camera]', (button) => {
    document.querySelectorAll('[data-thermal-camera]').forEach((peer) => setPressed(peer, peer === button));
    setCamera(presets[button.dataset.thermalCamera]);
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', (event) => { down = [event.clientX, event.clientY]; });
  canvas.addEventListener('pointerup', (event) => {
    if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(selectable, false).find((h) => isVisible(h.object));
    if (hit) showPart(hit.object.userData.part);
  });

  function setCamera(position) {
    // En pantallas estrechas la caja no cabe a la distancia normal
    const aspect = shell.clientWidth / Math.max(shell.clientHeight, 1);
    camera.position.fromArray(position).multiplyScalar(Math.min(1.5, Math.max(1, 1.3 / aspect)));
    controls.target.set(0, 0, 0);
    controls.update();
    render();
  }
  function resize() {
    const width = Math.max(shell.clientWidth, 1);
    const height = Math.max(shell.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  }
  function render() { renderer.render(scene, camera); }

  renderLegend();
  document.addEventListener('thermal-lang', renderLegend);
  const cablesOn = document.querySelector('[data-thermal-cables]')?.getAttribute('aria-pressed') !== 'false';
  cableGroup.visible = cablesOn;
  porousCables.forEach((g) => { g.visible = cablesOn; });
  new ResizeObserver(resize).observe(shell);
  setCamera(presets.iso);
  resize();
  window.__terraViewer = { scene, camera, render, setCamera };
}

function isVisible(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

// ---------- Case ----------
const PANEL_MATS = [];
function panelMaterial(opacity = 0.22) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x86a58a, transparent: true, opacity, roughness: 0.8, metalness: 0.3,
    side: THREE.DoubleSide, depthWrite: false,
  });
  material.userData.baseOpacity = opacity;
  PANEL_MATS.push(material);
  return material;
}
function setPanelsOpaque(on) {
  for (const material of PANEL_MATS) {
    material.opacity = on ? 1 : material.userData.baseOpacity;
    material.transparent = !on;
    material.depthWrite = on;
    material.needsUpdate = true;
  }
}

function addDesk(root, kase) {
  const feet = kase.feet?.height_mm || kase.feet_mm || 20;
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.4), new THREE.MeshStandardMaterial({ color: 0x1a2326, roughness: 0.95 }));
  desk.rotation.x = -Math.PI / 2;
  desk.position.copy(P(CASE.x / 2, CASE.y / 2, -feet));
  root.add(desk);
}

// Contorno de la caja con las dos aristas superiores redondeadas (radio oficial de las fotos)
function addCaseFrame(root, kase, group) {
  const r = kase.top_edge_radius_mm || 0;
  const w = CASE.y / 2;
  const h = CASE.z / 2;
  const profile = new THREE.Shape();
  profile.moveTo(-w, -h); profile.lineTo(w, -h); profile.lineTo(w, h - r);
  if (r) profile.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  profile.lineTo(-w + r, h);
  if (r) profile.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  profile.lineTo(-w, -h);
  const shell = new THREE.ExtrudeGeometry(profile, { depth: CASE.x, bevelEnabled: false, curveSegments: 10 });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shell, 25), new THREE.LineBasicMaterial({ color: 0x9fbf98, transparent: true, opacity: 0.85 }));
  edges.scale.setScalar(S);
  edges.rotation.y = Math.PI / 2;   // extruido a lo largo de x
  edges.position.copy(P(0, CASE.y / 2, CASE.z / 2));
  root.add(edges);
  // Las dos aristas superiores redondeadas también son chapa (se ven al poner los paneles opacos)
  if (r) {
    for (const [yc, start] of [[CASE.y - r, Math.PI * 1.5], [r, Math.PI]]) {
      const edge = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, CASE.x * S, 8, 1, true, start, Math.PI / 2), panelMaterial());
      edge.rotation.z = -Math.PI / 2;   // eje del cilindro a lo largo de x
      edge.position.copy(P(CASE.x / 2, yc, CASE.z - r));
      group.add(edge);
    }
  }
  // Frontal macizo y listón de nogal hasta la mesa (botón y USB-C)
  const front = new THREE.Mesh(new THREE.ShapeGeometry(profile, 10), panelMaterial(0.28));
  front.scale.setScalar(S);
  front.rotation.y = Math.PI / 2;
  front.position.copy(P(-0.5, CASE.y / 2, CASE.z / 2));
  group.add(front);
  const feet = kase.feet?.height_mm || 20;
  const walnut = new THREE.Mesh(new THREE.BoxGeometry(0.04, (feet + 16) * S, CASE.y * S), new THREE.MeshStandardMaterial({ color: 0x7a4d2a, roughness: 0.7 }));
  walnut.position.copy(P(-2, CASE.y / 2, (16 - feet) / 2));
  root.add(walnut);
  // Botón de encendido y los dos USB-C del listón
  const io = kase.front_io;
  if (io) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x2c3438, metalness: 0.6, roughness: 0.35 });
    const b = io.power_button;
    const button = new THREE.Mesh(new THREE.CylinderGeometry((b.diameter / 2) * S, (b.diameter / 2) * S, 2 * S, 32), metal);
    button.rotation.z = Math.PI / 2;
    button.position.copy(P(-5, b.y, b.z));
    root.add(button);
    const port = new THREE.MeshStandardMaterial({ color: 0x0d1012, roughness: 0.6 });
    for (const u of io.usb_c) {
      const shape = new THREE.Shape();
      shape.absarc(-3, 0, 1.6, Math.PI / 2, Math.PI * 1.5, false);
      shape.absarc(3, 0, 1.6, -Math.PI / 2, Math.PI / 2, false);
      const slot = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), port);
      slot.scale.setScalar(S);
      slot.rotation.set(Math.PI / 2, -Math.PI / 2, 0, 'YXZ');
      slot.position.copy(P(-4.05, u.y, u.z));
      root.add(slot);
    }
  }
}

// Ranura de extremos redondos en un rectángulo (x0..x1, y0..y1), con el eje largo en la dimensión mayor
function roundSlot(x0, x1, y0, y1) {
  const path = new THREE.Path();
  const horizontal = x1 - x0 >= y1 - y0;
  const r = (horizontal ? y1 - y0 : x1 - x0) / 2;
  if (horizontal) {
    const yc = (y0 + y1) / 2;
    path.moveTo(x0 + r, y0); path.lineTo(x1 - r, y0);
    path.absarc(x1 - r, yc, r, -Math.PI / 2, Math.PI / 2, false);
    path.lineTo(x0 + r, y1);
    path.absarc(x0 + r, yc, r, Math.PI / 2, Math.PI * 1.5, false);
  } else {
    const xc = (x0 + x1) / 2;
    path.moveTo(x1, y0 + r); path.lineTo(x1, y1 - r);
    path.absarc(xc, y1 - r, r, 0, Math.PI, false);
    path.lineTo(x0, y0 + r);
    path.absarc(xc, y0 + r, r, Math.PI, Math.PI * 2, false);
  }
  return path;
}

function addPanel(group, panel, kase) {
  if (panel.openings) return addRear(group, panel);
  const g = panel.grille;
  if (!g) return;
  const material = panelMaterial();
  let mesh;
  if (panel.face === 'y-' || panel.face === 'y+') {
    // Lateral: baja hasta la mesa en los extremos (patas) con un corte a 45° entre medias
    const f = kase.feet || { height_mm: 20, legs: [{ x: [0, 30] }, { x: [CASE.x - 30, CASE.x] }], chamfer_mm: 20 };
    const hgt = f.height_mm;
    const c = f.chamfer_mm;
    const r = kase.top_edge_radius_mm || 0;
    const shape = new THREE.Shape();
    const [l0, l1] = [f.legs[0].x[1], f.legs[1].x[0]];
    shape.moveTo(0, -hgt); shape.lineTo(l0, -hgt); shape.lineTo(l0 + c, 0); shape.lineTo(l1 - c, 0); shape.lineTo(l1, -hgt);
    shape.lineTo(CASE.x, -hgt); shape.lineTo(CASE.x, CASE.z - r); shape.lineTo(0, CASE.z - r); shape.lineTo(0, -hgt);
    g.rows_x.forEach((x, k) => {
      const gap = k % 2 === 0 ? g.gap_z.even : g.gap_z.odd;
      for (const [z0, z1] of [[g.slot_z[0], gap[0]], [gap[1], g.slot_z[1]]]) shape.holes.push(slotPath(x, z0, z1, g.slot_w));
    });
    mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 4), material);
    mesh.position.copy(P(0, panel.face === 'y-' ? -0.5 : CASE.y + 0.5, 0));
  } else if (panel.face === 'z+' || panel.face === 'z-') {
    const r = panel.face === 'z+' ? (kase.top_edge_radius_mm || 0) : 0;
    const shape = new THREE.Shape();
    shape.moveTo(0, r); shape.lineTo(CASE.x, r); shape.lineTo(CASE.x, CASE.y - r); shape.lineTo(0, CASE.y - r); shape.lineTo(0, r);
    if (g.slots) {
      for (const s of g.slots) shape.holes.push(roundSlot(s.x[0], s.x[1], s.y[0], s.y[1]));
    } else {
      g.rows_x.forEach((x, k) => {
        const gap = k % 2 === 0 ? g.gap_y.even : g.gap_y.odd;
        for (const [y0, y1] of [[g.slot_y[0], gap[0]], [gap[1], g.slot_y[1]]]) shape.holes.push(slotPath(x, y0, y1, g.slot_w));
      });
    }
    mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 4), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(P(0, 0, panel.face === 'z+' ? CASE.z + 0.5 : -0.5));
  }
  if (!mesh) return;
  mesh.scale.setScalar(S);
  group.add(mesh);
}

// Trasera: chapa con los huecos de la I/O (abiertos del todo o con rejilla)
function addRear(group, panel) {
  const sheet = new THREE.Shape();
  sheet.moveTo(0, 0); sheet.lineTo(CASE.y, 0); sheet.lineTo(CASE.y, CASE.z); sheet.lineTo(0, CASE.z); sheet.lineTo(0, 0);
  for (const o of panel.openings) {
    const hole = new THREE.Path();
    hole.moveTo(o.y[0], o.z[0]); hole.lineTo(o.y[1], o.z[0]); hole.lineTo(o.y[1], o.z[1]); hole.lineTo(o.y[0], o.z[1]); hole.lineTo(o.y[0], o.z[0]);
    sheet.holes.push(hole);
  }
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sheet), panelMaterial());
  // Plano y-z en x = L: el eje X del shape es y del dato (mundo z), el Y del shape es z (mundo y)
  mesh.rotation.y = -Math.PI / 2;
  mesh.scale.setScalar(S);
  mesh.position.copy(P(CASE.x + 0.5, 0, 0));
  group.add(mesh);
  for (const o of panel.openings) {
    if (o.porosity >= 1) continue;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry((o.y[1] - o.y[0]) * S, (o.z[1] - o.z[0]) * S),
      new THREE.MeshStandardMaterial({ color: 0x20262a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    plate.rotation.y = Math.PI / 2;
    plate.position.copy(P(CASE.x - 2, (o.y[0] + o.y[1]) / 2, (o.z[0] + o.z[1]) / 2));
    group.add(plate);
  }
}

// Ranura con extremos redondos centrada en x, de a a b (coordenadas del plano del panel)
function slotPath(x, a, b, w) {
  const r = w / 2;
  const path = new THREE.Path();
  path.moveTo(x - r, a + r);
  path.lineTo(x - r, b - r);
  path.absarc(x, b - r, r, Math.PI, 0, true);
  path.lineTo(x + r, a + r);
  path.absarc(x, a + r, r, 0, Math.PI, true);
  return path;
}

// ---------- Parts ----------
function addBlock(group, part, mat, pick, opacity = 0.32) {
  const geometry = new THREE.BoxGeometry(...boxSize(part.box));
  const mesh = pick(new THREE.Mesh(geometry, mat(part, { opacity })), part);
  mesh.position.copy(boxCentre(part.box));
  group.add(mesh);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), mat(part, { line: true, opacity: 0.9 }));
  edges.position.copy(mesh.position);
  group.add(edges);
}

function addCooler(group, part, mat, pick) {
  addBlock(group, part, mat, pick, 0.18);
  const b = part.box;
  const fins = 18;
  const finDepth = b.size[1] - 18;
  const finGeometry = new THREE.BoxGeometry(0.006, b.size[2] * S * 0.94, finDepth * S);
  const material = mat(part, { opacity: 0.6 });
  for (let i = 0; i < fins; i += 1) {
    const fin = pick(new THREE.Mesh(finGeometry, material), part);
    fin.position.copy(P(b.min[0] + 4 + i * (b.size[0] - 8) / (fins - 1), b.min[1] + 3 + finDepth / 2, b.min[2] + b.size[2] / 2));
    group.add(fin);
  }
}

function addRam(group, part, mat, pick) {
  const b = part.box;
  const m = part.modules || { count: 2, size_mm: [7, b.size[1], b.size[2]], pitch_mm: 9.5 };
  for (let i = 0; i < m.count; i += 1) {
    addBlock(group, { ...part, box: { min: [b.min[0] + 0.5 + i * m.pitch_mm, b.min[1], b.min[2]], size: [m.size_mm[0], m.size_mm[1], m.size_mm[2]] } }, mat, pick, 0.6);
  }
}

function addSpine(group, part, mat, pick) {
  const b = part.box;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(b.size[0], 0); shape.lineTo(b.size[0], b.size[2]); shape.lineTo(0, b.size[2]); shape.lineTo(0, 0);
  for (const [x0, z0, x1, z1] of [[150, 22, 332, 180], [14, 28, 132, 176]]) {
    const hole = new THREE.Path();
    hole.moveTo(x0, z0); hole.lineTo(x1, z0); hole.lineTo(x1, z1); hole.lineTo(x0, z1); hole.lineTo(x0, z0);
    shape.holes.push(hole);
  }
  const mesh = pick(new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(part, { opacity: 0.18, side: THREE.DoubleSide })), part);
  mesh.scale.setScalar(S);
  mesh.position.copy(P(b.min[0], b.min[1] + b.size[1] / 2, b.min[2]));
  group.add(mesh);
}

function addFan(group, part, mat, pick) {
  const f = part.fan;
  const r = (f.diameter / 2) * S;
  const fanGroup = new THREE.Group();
  if (f.frame) {
    // Marco cuadrado oficial con el agujero redondo de las aspas
    const side = f.frame;
    const shape = new THREE.Shape();
    const c = side / 2;
    shape.moveTo(-c + 4, -c); shape.lineTo(c - 4, -c); shape.quadraticCurveTo(c, -c, c, -c + 4);
    shape.lineTo(c, c - 4); shape.quadraticCurveTo(c, c, c - 4, c); shape.lineTo(-c + 4, c);
    shape.quadraticCurveTo(-c, c, -c, c - 4); shape.lineTo(-c, -c + 4); shape.quadraticCurveTo(-c, -c, -c + 4, -c);
    const hole = new THREE.Path();
    hole.absarc(0, 0, f.diameter / 2 + 1, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: f.thickness, bevelEnabled: false, curveSegments: 32 }), mat(part, { opacity: 0.55 }));
    frame.scale.setScalar(S);
    frame.position.z = -(f.thickness / 2) * S;
    fanGroup.add(pick(frame, part));
  }
  fanGroup.add(pick(new THREE.Mesh(new THREE.TorusGeometry(r, f.frame ? 0.012 : 0.02, 8, 48), mat(part, { opacity: 0.95 })), part));
  fanGroup.add(pick(new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat(part, { opacity: 0.07, side: THREE.DoubleSide })), part));
  const hub = pick(new THREE.Mesh(new THREE.CylinderGeometry(r * f.hub_ratio, r * f.hub_ratio, Math.max(f.thickness * S, 0.03), 20), mat(part, { opacity: 0.85 })), part);
  hub.rotation.x = Math.PI / 2;
  fanGroup.add(hub);
  const bladeMaterial = mat(part, { opacity: 0.5, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i += 1) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i * Math.PI * 2) / 7;
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(r * (0.95 - f.hub_ratio), r * 0.22), bladeMaterial);
    blade.position.x = r * (f.hub_ratio + 0.95) / 2;
    blade.rotation.x = 0.55;
    pivot.add(pick(blade, part));
    fanGroup.add(pivot);
  }
  fanGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dataAxis(f.axis));
  fanGroup.position.copy(P(...f.centre));
  group.add(fanGroup);
}

const dataAxis = (a) => new THREE.Vector3(a[0], a[2], a[1]).normalize();

function ringGeometry(rOut, rIn, depth) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 });
}
// Extruido en +Z local = +y del dato (de la rejilla hacia dentro)
function ringMesh(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(S);
  mesh.position.copy(P(x, y, z));
  return mesh;
}

function addGpuDuct(group, part, mat, pick) {
  const s = part.shape;
  const y0 = part.box.min[1];
  const material = mat(part, { opacity: 0.9 });
  const wall = ringGeometry(s.r_out, s.r_in, s.height);
  const flange = ringGeometry(s.flange_r, s.r_in, s.flange_t);
  for (const x of s.centres_x) {
    group.add(pick(ringMesh(wall, material, x, y0, s.centre_z), part));
    group.add(pick(ringMesh(flange, material, x, y0, s.centre_z), part));
    for (const dz of s.ears_z) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(16 * S, 13 * S, 2 * S), material);
      ear.position.copy(P(x, y0 + 1, s.centre_z + dz));
      group.add(pick(ear, part));
    }
  }
  for (let i = 0; i < s.centres_x.length - 1; i += 1) {
    const web = new THREE.Mesh(new THREE.BoxGeometry((s.centres_x[i + 1] - s.centres_x[i] - 2 * s.r_in + 3) * S, 30 * S, s.height * S), material);
    web.position.copy(P((s.centres_x[i] + s.centres_x[i + 1]) / 2, y0 + s.height / 2, s.centre_z));
    group.add(pick(web, part));
  }
}

function addCpuDuct(group, part, mat, pick) {
  const s = part.shape;
  const material = mat(part, { opacity: 0.9 });
  const yPanel = part.box.min[1] + part.box.size[1];
  group.add(pick(ringMesh(ringGeometry(s.r_out, s.r_in, s.height), material, s.centre_x, part.box.min[1], s.centre_z), part));
  group.add(pick(ringMesh(ringGeometry(s.flange_r, s.r_in, s.flange_t), material, s.centre_x, yPanel - s.flange_t, s.centre_z), part));
  for (const dx of s.ears_x) {
    const length = Math.abs(dx) - s.r_out + 8;
    const ear = new THREE.Mesh(new THREE.BoxGeometry(length * S, 16 * S, 2 * S), material);
    ear.position.copy(P(s.centre_x + Math.sign(dx) * (s.r_out + length / 2 - 4), yPanel - 1, s.centre_z));
    group.add(pick(ear, part));
  }
}

function addDiscGrille(group, part, mat, pick) {
  const s = part.shape;
  const material = mat(part, { opacity: 0.9 });
  const centre = P(...s.centre);
  for (let i = 1; i <= s.rings; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry((s.diameter / 2) * (i / s.rings) * S, ((s.wire_mm || 1.2) / 2) * S, 6, 48), material);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(centre);
    group.add(pick(ring, part));
  }
  for (let i = 0; i < 4; i += 1) {
    const wire = new THREE.Mesh(new THREE.BoxGeometry(s.diameter * S, (s.wire_mm || 1.2) * S, (s.wire_mm || 1.2) * S), material);
    wire.rotation.y = (i * Math.PI) / 4;
    wire.position.copy(centre);
    group.add(pick(wire, part));
  }
}

// Mazos de cables: un volumen poroso y unos cuantos cables con una semilla fija (no son los reales)
function addCables(group, part, mat, pick) {
  const b = part.box;
  const volume = new THREE.Mesh(new THREE.BoxGeometry(...boxSize(b)), mat(part, { opacity: 0.05 }));
  volume.position.copy(boxCentre(b));
  group.add(pick(volume, part));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(volume.geometry), mat(part, { line: true, opacity: 0.35 }));
  edges.position.copy(volume.position);
  group.add(edges);
}

// Un cable: tubo redondo (o cinta plana para el riser) siguiendo los puntos del recorrido
function addCableRoute(group, cable, mat, pick) {
  const part = { ...cable, role: 'porous', basis: `${cable.from} → ${cable.to}` };
  const curve = new THREE.CatmullRomCurve3(cable.points.map((p) => P(...p)), false, 'centripetal');
  const material = mat(part, { opacity: 0.95 });
  let geometry;
  if (cable.flat) {
    // Cinta: ancho a lo largo de x (la cinta va en el plano y-z)
    const w = (cable.flat[0] / 2) * S;
    const samples = curve.getPoints(60);
    const pos = [];
    const idx = [];
    samples.forEach((p, i) => {
      pos.push(p.x - w, p.y, p.z, p.x + w, p.y, p.z);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    material.side = THREE.DoubleSide;
  } else {
    geometry = new THREE.TubeGeometry(curve, 80, (cable.diameter / 2) * S, 10, false);
  }
  group.add(pick(new THREE.Mesh(geometry, material), part));
}

// ---------- Airflow ----------
function addAirflow(flow, model) {
  for (const part of model.components) {
    if (part.exhaust?.face === 'z+') {
      const b = part.box;
      flow.add(arrow(P(b.min[0] + b.size[0] / 2, b.min[1] + b.size[1] / 2, b.min[2] + b.size[2] + 1), new THREE.Vector3(0, 1, 0), 0.22, AIR_OUT));
    }
    if (!part.fan) continue;
    const f = part.fan;
    const axis = dataAxis(f.axis);
    let origin;
    if (part.id.startsWith('GPU_FAN')) origin = P(f.centre[0], -45, f.centre[2]);
    else if (part.id === 'CPU_FAN') origin = P(f.centre[0], CASE.y + 45, f.centre[2]);
    else if (part.id === 'PSU_FAN') origin = P(f.centre[0], CASE.y + 35, f.centre[2]);
    else if (f.flow === 'intake') origin = P(...f.centre).sub(axis.clone().multiplyScalar(0.5));
    else origin = P(...f.centre).add(axis.clone().multiplyScalar(0.18));
    flow.add(arrow(origin, axis, 0.45, f.flow === 'intake' ? AIR_IN : AIR_OUT));
  }
}

// Mapa de color del aire: 19 °C azul → 36 °C rojo (como el vídeo del CV). El aire de la caja no pasa de ~36 °C:
// con la escala hasta 60 todo salía azul y no se veía dónde se calienta.
const T_STOPS = [[19, 0x3b7bd8], [22, 0x5fb0f0], [25, 0xa8dcf5], [28, 0xeef2f4], [31, 0xf6a46b], [34, 0xe0482b], [37, 0xa01528]];
function tempColor(t, out) {
  let i = 1;
  while (i < T_STOPS.length - 1 && t > T_STOPS[i][0]) i++;
  const [t0, c0] = T_STOPS[i - 1];
  const [t1, c1] = T_STOPS[i];
  const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  out.setHex(c0).lerp(new THREE.Color(c1), k);
  return out;
}

// Líneas de corriente del CFD (formato de tools/terra-cfd/openfoam/export_streams.py).
// Cada vértice lleva su "fase" = tiempo que tarda el aire en llegar ahí: un pulso de luz recorre
// la línea a la velocidad real del aire.
function cfdLines(buffer, time) {
  const view = new DataView(buffer);
  const nLines = view.getUint32(0, true);
  const nPts = view.getUint32(4, true);
  const counts = new Uint16Array(buffer, 8, nLines);
  const offset = 8 + nLines * 2 + (nLines % 2 ? 2 : 0);
  const data = new Int16Array(buffer, offset, nPts * 5);
  const pos = new Float32Array(nPts * 3);
  const col = new Float32Array(nPts * 3);
  const phase = new Float32Array(nPts);
  const index = [];
  const c = new THREE.Color();
  let k = 0;
  for (let l = 0; l < nLines; l++) {
    const n = counts[l];
    let travel = Math.random() * 3;
    for (let j = 0; j < n; j++, k++) {
      const x = data[k * 5] / 10, y = data[k * 5 + 1] / 10, z = data[k * 5 + 2] / 10;
      const v = P(x, y, z);
      pos.set([v.x, v.y, v.z], k * 3);
      tempColor(data[k * 5 + 3] / 100, c);
      col.set([c.r, c.g, c.b], k * 3);
      if (j > 0) {
        const dx = (data[k * 5] - data[k * 5 - 5]) / 10000, dy = (data[k * 5 + 1] - data[k * 5 - 4]) / 10000, dz = (data[k * 5 + 2] - data[k * 5 - 3]) / 10000;
        const speed = Math.max(0.03, (data[k * 5 + 4] + data[k * 5 - 1]) / 2000);
        travel += Math.hypot(dx, dy, dz) / speed;
        index.push(k - 1, k);
      }
      phase[k] = travel;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `attribute float phase; attribute vec3 color; varying vec3 vColor; varying float vPhase;
      void main(){ vColor = color; vPhase = phase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float time; varying vec3 vColor; varying float vPhase;
      void main(){
        float w = fract((vPhase - time) / 0.45);
        float pulse = smoothstep(0.0, 0.08, w) * (1.0 - smoothstep(0.08, 0.6, w));
        gl_FragColor = vec4(vColor * (0.8 + 0.45 * pulse), 0.07 + 0.93 * pulse);   // la línea casi no se ve: manda el pulso
      }`,
    transparent: true,
    depthWrite: false,
  });
  return new THREE.LineSegments(geometry, material);
}

function arrow(origin, direction, length, color) {
  const group = new THREE.Group();
  const head = 0.13;
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, length - head, 10), material);
  shaft.position.y = (length - head) / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, head, 14), material);
  cone.position.y = length - head / 2;
  group.add(shaft, cone);
  group.position.copy(origin);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return group;
}

// ---------- Readout ----------
const NAME_ES = {
  GPU: 'Gráfica, ZOTAC RTX 5070 Ti', GPU_FAN_1: 'Ventilador 1 de la gráfica', GPU_FAN_2: 'Ventilador 2 de la gráfica', GPU_FAN_3: 'Ventilador 3 de la gráfica',
  GPU_DUCT: 'Canal impreso de la gráfica', CPU_DUCT: 'Canal impreso del procesador', SPINE: 'Columna central', RISER: 'Cable que une la placa y la gráfica',
  MOTHERBOARD: 'Placa base, Gigabyte B850I AORUS PRO', RAM: 'Memoria, Corsair Vengeance DDR5', CPU_COOLER: 'Disipador del procesador, Thermalright AXP90-X47',
  CPU_FAN: 'Ventilador del procesador, Noctua NF-A9x14', PSU: 'Fuente, Corsair SF850', PSU_FAN: 'Ventilador de la fuente',
  BOTTOM_FAN: 'Ventilador de abajo, mete aire', BOTTOM_GRILLE: 'Rejilla del ventilador de abajo', TOP_FAN: 'Ventilador de arriba, saca aire',
  FRONT_FRAME: 'Marco delantero', PSU_BRACKET: 'Soporte de la fuente', SLOT_BRACKET: 'Soporte trasero de la gráfica',
  CABLES_GPU: 'Cables de la gráfica', CABLES_MAIN: 'Cables entre la fuente y la placa', CABLES_BOTTOM: 'Cables del suelo',
};
function showPart(part) {
  const es = isEs();
  const size = part.box?.size?.map((v) => Number(v).toLocaleString(es ? 'es-ES' : 'en-GB', { maximumFractionDigits: 1 })).join(' × ');
  const facts = [size && `${size} mm`, part.heat_W && `~${part.heat_W} W`].filter(Boolean).join(', ');
  const sure = CERTAINTY[part.certainty];
  readout.innerHTML = `<strong>${esc((es && NAME_ES[part.id]) || part.label)}</strong><span>${esc(facts)}</span>`
    + `<span>${esc(es ? `Posición: ${sure ? sure.label_es.toLowerCase() : '—'}` : part.basis || '')}</span>`;
}
function esc(value) {
  return String(value).replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);
}
