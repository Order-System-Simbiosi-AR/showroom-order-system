import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FORMAT, PROJECT_BASE, REVISION, DIM, GRID_X, GRID_Z, HALL, UNPRINTED_COLOR, SURFACES, CUSTOMIZABLE_SURFACES, isCustomizable, WALLS, COLUMN, PRESETS, blankState} from './model.js';

const $ = id => document.getElementById(id);
const number = n => n.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const icons = {cube:'M12 3 21 8v9l-9 5-9-5V8l9-5Zm-9 5 9 5 9-5M12 13v9',plan:'M4 4h16v16H4V4Zm0 6h10V4m0 6v10m0-5h6',walk:'M13 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-4 17 2-7-3-3 2-5 4 1 3 4h4M6 9l-3 3m9 1 4 4v5',folder:'M3 6h6l2 2h10v12H3V6Zm0 0V4h6l2 2h7',save:'M4 3h13l4 4v14H3V3h1Zm3 0v6h10V3M7 21v-8h10v8',help:'M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',close:'m6 6 12 12M6 18 18 6',camera:'M8 5 6 8H3v13h18V8h-3l-2-3H8Zm8 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0',expand:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',layers:'m12 3 10 6-10 6L2 9l10-6ZM2 14l10 6 10-6',image:'M3 3h18v18H3V3Zm0 13 5-5 4 4 3-3 6 6M7 7h.01',focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 12h8m-4-4v8',upload:'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7',rotate:'M3 10a9 9 0 1 1 3 9M3 4v6h6',flip:'M12 2v20M9 6l-6 6 6 6V6Zm6 0 6 6-6 6V6Z',lock:'M6 10h12v11H6V10Zm2 0V6a4 4 0 0 1 8 0v4m-4 5v2'};
document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[el.dataset.icon] || icons.cube}"/></svg>`;});

const states = Object.fromEntries(SURFACES.map(s => [s.id, blankState(s)]));
const images = new Map(), faces = new Map(), labels = new Map(), colliders = [];
const options = {truss: true, hall: true, codes: true};
let selected = 'A2', mode = 'orbit', viewKind = 'overview', needsRender = true, toastTimer;
let projectName = PROJECT_BASE, dirty = false;
let renderer, scene, camera, controls, stand, truss, hall, selectionOutline;
let yaw = 0, pitch = 0, lastTime = performance.now(), walkPointer = null, downPoint = null;
const keys = new Set(), raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();
const rotationEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const direction = new THREE.Vector3(), normal = new THREE.Vector3(), point = new THREE.Vector3();
const groups = [['alta', 'Teli alti 343 cm'], ['bassa', 'Parete bassa 250 cm']];
const groupLabel = {alta: 'Telo grafico · altezza 343 cm', bassa: 'Parete bassa · altezza 250 cm'};

// ---------- Nome e versione del progetto ----------
// "Showroom Order System 01" → "Showroom Order System 02". Senza numero parte da 01.
function parseName(name) {
  const m = String(name || '').trim().match(/^(.*?)[\s_-]*(\d+)$/);
  return m ? {base: m[1].trim() || PROJECT_BASE, num: m[2]} : {base: String(name || '').trim() || PROJECT_BASE, num: null};
}
function nextName(name) {
  const {base, num} = parseName(name);
  if (num === null) return `${base} 01`;
  return `${base} ${String(Number(num) + 1).padStart(Math.max(2, num.length), '0')}`;
}
function setStatus(text) {$('save-status').textContent = text; $('save-status').title = text;}
function markDirty() {if (!dirty) {dirty = true; setStatus(`${projectName} · modifiche non salvate`);}}

const list = $('surface-list');
$('surface-count').textContent = `${CUSTOMIZABLE_SURFACES.length} grafiche · 4 lati`;
$('model-revision').textContent = REVISION.label;
for (const [group, title] of groups) {
  const heading = document.createElement('h3'); heading.className = 'surface-group-title';
  heading.innerHTML = `<span>${title}</span><span>${SURFACES.filter(s => s.group === group).length}</span>`; list.append(heading);
  for (const s of SURFACES.filter(s => s.group === group)) {
    const b = document.createElement('button'); b.className = 'surface-row'; b.dataset.id = s.id; b.setAttribute('aria-label', `${s.id} · ${s.name}`);
    b.innerHTML = `<span class="surface-id">${s.id}</span><span class="surface-copy"><strong>${s.name}</strong><small>${number(s.w)} × ${number(s.h)} m</small></span><span class="assigned-dot" aria-hidden="true"></span>`;
    b.addEventListener('click', () => selectFace(s.id, true)); list.append(b);
  }
}

function toast(text) {$('toast').textContent = text; $('toast').style.display = 'block'; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').style.display = 'none', 4200);}
function current() {return SURFACES.find(s => s.id === selected);}
function download(blob, name) {const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);}
function pack(name) {return {format: FORMAT, version: 1, modelRevision: REVISION.id, name, savedAt: new Date().toISOString(), surfaces: structuredClone(states), options: {...options}};}

function loadImage(src) {return new Promise((resolve, reject) => {const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('Non riesco a leggere questa immagine. Prova un JPG, PNG o WebP.')); image.src = src;});}
function readData(file) {return new Promise((resolve, reject) => {const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(new Error('Impossibile leggere il file.')); r.readAsDataURL(file);});}
async function normalizeImage(file) {
  if (!/\.(jpe?g|png|webp|svg)$/i.test(file.name) || !file.type.startsWith('image/')) throw new Error('Scegli un’immagine JPG, PNG, WebP o SVG.');
  if (file.size > 35 * 1024 * 1024) throw new Error('L’immagine supera 35 MB. Esporta una copia più leggera per l’anteprima.');
  const image = await loadImage(await readData(file)); const scale = Math.min(1, 3072 / Math.max(image.naturalWidth, image.naturalHeight));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(image.naturalWidth * scale)); cv.height = Math.max(1, Math.round(image.naturalHeight * scale));
  cv.getContext('2d').drawImage(image, 0, 0, cv.width, cv.height);
  const data = cv.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', .94); return {data, image: await loadImage(data)};
}
function validateProject(data) {
  if (data?.format !== FORMAT || data.version !== 1 || !data.surfaces || typeof data.surfaces !== 'object') throw new Error('Questo file non è un progetto dello Showroom Order System.');
  const next = {};
  for (const s of SURFACES) {
    const v = data.surfaces[s.id] || blankState(s);
    if (v.data !== null && v.data !== undefined && (!/^data:image\/(jpeg|png|webp);base64,/i.test(v.data) || v.data.length > 50 * 1024 * 1024)) throw new Error(`Immagine non valida per ${s.id}.`);
    next[s.id] = {...blankState(s), data: v.data || null, fileName: String(v.fileName || '').slice(0, 160), fit: ['cover', 'contain', 'stretch'].includes(v.fit) ? v.fit : 'cover', zoom: Math.max(.5, Math.min(2.5, Number(v.zoom) || 1)), offsetX: Math.max(-100, Math.min(100, Number(v.offsetX) || 0)), offsetY: Math.max(-100, Math.min(100, Number(v.offsetY) || 0)), rotation: [0, 90, 180, 270].includes(v.rotation) ? v.rotation : 0, flip: !!v.flip, color: /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : s.color};
  }
  return next;
}
async function applyProject(data, fallbackName) {
  const next = validateProject(data);
  const loaded = await Promise.all(SURFACES.map(async s => [s.id, next[s.id].data ? await loadImage(next[s.id].data) : null]));
  images.clear(); for (const [id, image] of loaded) if (image) images.set(id, image);
  for (const s of SURFACES) {states[s.id] = next[s.id]; refreshSurface(s);}
  for (const key of ['truss', 'hall', 'codes']) if (typeof data.options?.[key] === 'boolean') options[key] = data.options[key];
  projectName = String(data.name || fallbackName || PROJECT_BASE).replace(/\.json$/i, '').slice(0, 120); dirty = false;
  setStatus(`Progetto: ${projectName}`);
  applyOptions(); updateEditor(); updateCounts(); needsRender = true;
}

// ---------- Modello 3D ----------
function material(color, other = {}) {return new THREE.MeshStandardMaterial({color, roughness: .82, ...other});}
const backFinish = material('#f3f2ee'), metal = material('#9aa1a3', {metalness: .5, roughness: .42}), hallMat = material('#d9d7d0', {roughness: .95, transparent: true, opacity: .16, depthWrite: false}), dark = material('#4a4e49');
function box(w, h, d, x, y, z, mat, parent = stand, collision = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  if (collision) colliders.push({x, z, w, d, parent}); return m;
}
function lineSegments(points, color, parent) {
  const geo = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color})); m.userData.noHit = true; parent.add(m); return m;
}
// Trave o montante di americana: 4 correnti e diagonali a zig-zag su ogni faccia (sezione 29 cm).
function trussMember(axis, cx, cy, cz, len, parent) {
  const s = DIM.truss, c = .04, o = s / 2 - c / 2;
  const at = (along, a, b) => axis === 'x' ? [cx + along, cy + a, cz + b] : axis === 'z' ? [cx + a, cy + b, cz + along] : [cx + a, cy + along, cz + b];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const p = at(0, a * o, b * o), dims = axis === 'x' ? [len, c, c] : axis === 'z' ? [c, c, len] : [c, len, c];
    box(...dims, ...p, metal, parent).userData.noHit = true;
  }
  const pts = [];
  for (let t = -len / 2; t < len / 2 - 1e-6; t += s) {
    const t1 = Math.min(t + s, len / 2), tm = (t + t1) / 2;
    for (const f of [-1, 1]) for (const v of ['a', 'b']) {
      const p = (along, w) => v === 'a' ? at(along, f * o, w) : at(along, w, f * o);
      pts.push(p(t, -o), p(tm, o), p(tm, o), p(t1, -o));
    }
  }
  // Diagonali come tubi (Ø 2,4 cm) invece di linee sottili: istanziati per non appesantire il render.
  const n = pts.length / 2, tube = new THREE.InstancedMesh(DIAG_GEO, metal, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = pts[2 * i], b = pts[2 * i + 1], A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
    q.setFromUnitVectors(up, d.normalize()); m4.compose(A.add(v.set(...b)).multiplyScalar(.5), q, new THREE.Vector3(1, l, 1)); tube.setMatrixAt(i, m4);
  }
  tube.userData.noHit = true; parent.add(tube);
}
const DIAG_GEO = new THREE.CylinderGeometry(.012, .012, 1, 6);
function buildModel() {
  stand = new THREE.Group(); scene.add(stand);
  truss = new THREE.Group(); hall = new THREE.Group(); stand.add(truss, hall);
  // Pavimento dello showroom, con griglia da 1 m per leggere le dimensioni.
  const tile = document.createElement('canvas'); tile.width = 1316; tile.height = 887; const ctx = tile.getContext('2d'); ctx.fillStyle = '#cfcec7'; ctx.fillRect(0, 0, 1316, 887);
  ctx.fillStyle = '#bdbcb3'; for (let x = 0; x <= 1316; x += 100) ctx.fillRect(x, 0, 2, 887); for (let z = 0; z <= 887; z += 100) ctx.fillRect(0, z, 1316, 2);
  const floorTex = new THREE.CanvasTexture(tile); floorTex.colorSpace = THREE.SRGBColorSpace; floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(DIM.width, DIM.depth), new THREE.MeshStandardMaterial({map: floorTex, roughness: 1})); fl.rotation.x = -Math.PI / 2; fl.position.set(DIM.width / 2, .002, DIM.depth / 2); fl.receiveShadow = true; fl.userData.noHit = true; stand.add(fl);
  // Pannelli: la grafica è un piano separato davanti, il retro resta verniciato.
  for (const w of WALLS) box(w.w, w.h || DIM.height, w.d, w.x, (w.h || DIM.height) / 2, w.z, backFinish, stand, true);
  box(COLUMN.w, COLUMN.h, COLUMN.d, COLUMN.x, COLUMN.h / 2, COLUMN.z, dark, stand, true);
  // Americana: montanti H 343 sui 12 nodi e travi su tutte le linee della griglia.
  for (const gx of GRID_X) for (const gz of GRID_Z) trussMember('y', gx + DIM.truss / 2, DIM.height / 2, gz + DIM.truss / 2, DIM.height, truss);
  const beamY = DIM.height + DIM.truss / 2;
  for (const gz of GRID_Z) trussMember('x', DIM.width / 2, beamY, gz + DIM.truss / 2, DIM.width, truss);
  for (const gx of GRID_X) trussMember('z', gx + DIM.truss / 2, beamY, DIM.depth / 2, DIM.depth, truss);
  // Muri del padiglione: ad est e a sud, resi trasparenti per non coprire la vista.
  const east = box(HALL.thickness, HALL.height, 16, HALL.eastX + HALL.thickness / 2, HALL.height / 2, 4.5, hallMat, hall); east.userData.noHit = true; east.castShadow = false;
  const south = box(16.5, HALL.height, HALL.thickness, 5.2, HALL.height / 2, HALL.southZ + HALL.thickness / 2, hallMat, hall); south.userData.noHit = true; south.castShadow = false;
  colliders.push({x: HALL.eastX + HALL.thickness / 2, z: 4.5, w: HALL.thickness, d: 16, parent: hall}, {x: 5.2, z: HALL.southZ + HALL.thickness / 2, w: 16.5, d: HALL.thickness, parent: hall});
  const door = [[6.2, 0, 8.95], [6.2, 2.1, 8.95], [6.2, 2.1, 8.95], [7.3, 2.1, 8.95], [7.3, 2.1, 8.95], [7.3, 0, 8.95]]; lineSegments(door, '#8c8a82', hall);
  for (const s of SURFACES) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshStandardMaterial({color: '#fff', roughness: .9, polygonOffset: true, polygonOffsetFactor: -1}));
    mesh.position.set(...s.p); mesh.rotation.y = s.ry; mesh.userData.surface = s.id; mesh.receiveShadow = true; stand.add(mesh);
    const max = 3072, r = s.w / s.h; const cv = document.createElement('canvas'); cv.width = Math.round(r >= 1 ? max : max * r); cv.height = Math.round(r >= 1 ? max / r : max);
    const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); mesh.material.map = texture;
    faces.set(s.id, {mesh, canvas: cv, texture, oriented: null, orientedKey: null});
    const label = document.createElement('button'); label.className = 'face-label'; label.textContent = s.id; label.setAttribute('tabindex', '-1'); label.addEventListener('click', e => {e.stopPropagation(); selectFace(s.id, true);}); $('face-labels').append(label); labels.set(s.id, label);
    refreshSurface(s);
  }
  selectionOutline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({color: '#e8700a', depthTest: true})); stand.add(selectionOutline);
}

function refreshSurface(s) {
  const f = faces.get(s.id); if (!f) return; const state = states[s.id], ctx = f.canvas.getContext('2d'), w = f.canvas.width, h = f.canvas.height;
  const image = images.get(s.id);
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = state.color; ctx.fillRect(0, 0, w, h);
  if (image) {
    const key = `${state.rotation}/${state.flip}/${state.data.length}`;
    if (!f.oriented || f.orientedKey !== key || f.image !== image) {
      const swapped = state.rotation % 180 !== 0; const cv = document.createElement('canvas'); cv.width = swapped ? image.height : image.width; cv.height = swapped ? image.width : image.height;
      const cx = cv.getContext('2d'); cx.translate(cv.width / 2, cv.height / 2); cx.rotate(state.rotation * Math.PI / 180); cx.scale(state.flip ? -1 : 1, 1); cx.drawImage(image, -image.width / 2, -image.height / 2);
      f.oriented = cv; f.orientedKey = key; f.image = image;
    }
    const im = f.oriented; let dw, dh;
    if (state.fit === 'stretch') {dw = w * state.zoom; dh = h * state.zoom;} else {const scale = (state.fit === 'contain' ? Math.min(w / im.width, h / im.height) : Math.max(w / im.width, h / im.height)) * state.zoom; dw = im.width * scale; dh = im.height * scale;}
    const ox = state.offsetX / 100 * Math.max(Math.abs(dw - w) / 2, w * .25), oy = state.offsetY / 100 * Math.max(Math.abs(dh - h) / 2, h * .25);
    ctx.drawImage(im, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
  } else {
    const [r, g, b] = state.color.slice(1).match(/../g).map(v => parseInt(v, 16)); const light = (r * .3 + g * .6 + b * .1) > 145; ctx.fillStyle = light ? '#7f8779' : '#e9dfd4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = Math.min(h * .3, w * .18); ctx.font = `500 ${fs}px Arial`; ctx.fillText(s.id, w / 2, h * .46);
    ctx.font = `${Math.min(fs * .23, w * .045)}px Arial`; ctx.fillText(`${number(s.w)} × ${number(s.h)} m`, w / 2, h * .46 + fs * .85);
  }
  f.texture.needsUpdate = true; needsRender = true; if (s.id === selected) updatePreview();
}
function updatePreview() {
  const s = current(), state = states[selected], f = faces.get(selected); if (!f) return;
  const hasImage = !!state.data; $('empty-preview').hidden = hasImage; $('art-thumb').hidden = !hasImage;
  if (hasImage) {const cv = document.createElement('canvas'); const k = Math.min(360 / f.canvas.width, 260 / f.canvas.height); cv.width = Math.max(1, Math.round(f.canvas.width * k)); cv.height = Math.max(1, Math.round(f.canvas.height * k)); cv.getContext('2d').drawImage(f.canvas, 0, 0, cv.width, cv.height); $('art-thumb').src = cv.toDataURL('image/webp', .85);}
  $('art-preview').style.background = state.color; $('art-ratio').textContent = `${number(s.w)} × ${number(s.h)} m`;
}
function selectFace(id, fromList = false) {
  if (!faces.has(id)) return; selected = id; document.querySelector('.editor-scroll').scrollTop = 0; updateEditor(); updateSelection();
  document.querySelectorAll('.surface-row').forEach(b => {const active = b.dataset.id === id; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', String(active));});
  labels.forEach((el, key) => el.classList.toggle('selected', key === id)); document.querySelectorAll('.map-id').forEach(el => el.classList.toggle('selected', el.dataset.id === id));
  if (window.innerWidth <= 1150 && fromList) document.querySelector('.surface-panel').classList.remove('open');
  if (window.innerWidth <= 640 && fromList) $('editor').classList.add('open'); needsRender = true;
}
function updateEditor() {
  const s = current(), st = states[selected]; if (!s) return; const hasImage = !!st.data;
  $('face-group').textContent = groupLabel[s.group]; $('face-id').textContent = s.id; $('face-title').textContent = s.name; $('face-size').textContent = `${number(s.w)} × ${number(s.h)} m`;
  $('face-description').textContent = s.description; $('face-source').textContent = s.source; $('selected-caption').textContent = `${s.id} · ${s.name}`; $('mobile-selected').textContent = `${s.id} · Grafica`;
  $('upload-label').textContent = hasImage ? 'Sostituisci immagine' : 'Carica immagine'; $('file-name').textContent = st.fileName || 'JPG, PNG, WebP o SVG'; $('remove-image').hidden = !hasImage;
  $('fit').value = st.fit; $('zoom').value = st.zoom * 100; $('zoom-value').textContent = `${Math.round(st.zoom * 100)}%`; $('offset-x').value = st.offsetX; $('offset-y').value = st.offsetY; $('offset-x-value').textContent = st.offsetX; $('offset-y-value').textContent = st.offsetY;
  $('base-color').value = st.color; $('flip-image').classList.toggle('active', st.flip); $('flip-image').setAttribute('aria-pressed', String(st.flip));
  $('image-settings').classList.toggle('disabled', !hasImage); $('image-settings').querySelectorAll('button,input,select').forEach(el => el.disabled = !hasImage); updatePreview();
}
function updateSelection() {
  if (!selectionOutline) return; const s = current(), f = faces.get(s.id); normal.set(0, 0, 1).applyEuler(f.mesh.rotation);
  selectionOutline.position.copy(f.mesh.position).addScaledVector(normal, .006); selectionOutline.rotation.copy(f.mesh.rotation); selectionOutline.scale.set(s.w, s.h, 1);
}
function updateCounts() {
  let total = 0; document.querySelectorAll('.surface-row').forEach(b => {const filled = !!states[b.dataset.id].data; if (filled) total++; b.querySelector('.assigned-dot')?.classList.toggle('filled', filled);});
  $('assigned-count').textContent = `${total} / ${CUSTOMIZABLE_SURFACES.length} grafiche caricate`; $('assigned-progress').style.width = `${total / CUSTOMIZABLE_SURFACES.length * 100}%`;
}
function applyOptions() {
  truss.visible = options.truss; hall.visible = options.hall; $('show-truss').checked = options.truss; $('show-hall').checked = options.hall; $('show-codes').checked = options.codes; $('face-labels').hidden = !options.codes; needsRender = true;
}

// ---------- Viste ----------
function setMode(next, preset) {
  keys.clear(); mode = next; viewKind = preset ? 'custom' : next === 'plan' ? 'plan' : next === 'walk' ? 'walk' : 'overview'; controls.enabled = next !== 'walk'; $('scene').classList.toggle('walk', next === 'walk');
  $('walk-tools').hidden = next !== 'walk'; $('dpad').hidden = next !== 'walk';
  $('overview-btn').classList.toggle('active', next === 'orbit'); $('plan-btn').classList.toggle('active', next === 'plan'); $('walk-btn').classList.toggle('active', next === 'walk');
  for (const [id, value] of [['overview-btn', 'orbit'], ['plan-btn', 'plan'], ['walk-btn', 'walk']]) $(id).setAttribute('aria-pressed', String(next === value));
  const v = preset || PRESETS[next === 'walk' ? 'center' : next === 'plan' ? 'plan' : 'overview']; camera.fov = next === 'walk' ? 67 : v.fov || 43; camera.updateProjectionMatrix(); camera.position.set(...v.p);
  if (next === 'walk') {
    camera.position.y = DIM.floor + DIM.eye; const dir = new THREE.Vector3(...v.target).sub(camera.position).normalize(); yaw = Math.atan2(-dir.x, -dir.z); pitch = Math.asin(dir.y); applyLook();
    $('nav-hint').textContent = 'W A S D / frecce: cammina · trascina: guarda · Shift: più veloce'; $('view-caption').textContent = 'Ad altezza visitatore'; $('minimap-mode').textContent = 'Clicca per spostarti';
  } else {
    controls.minPolarAngle = next === 'plan' ? 0 : 0.04; controls.maxPolarAngle = Math.PI * .495; controls.target.set(...v.target); controls.update(); if (!preset) fitModel();
    $('nav-hint').textContent = next === 'plan' ? 'Trascina per cambiare angolo · clicca una parete per selezionarla' : 'Trascina per ruotare · rotella per avvicinarti'; $('view-caption').textContent = next === 'plan' ? 'Vista dall’alto' : 'Vista generale'; $('minimap-mode').textContent = '13,16 × 8,87 m';
  }
  needsRender = true;
}
function applyLook() {rotationEuler.set(pitch, yaw, 0, 'YXZ'); camera.quaternion.setFromEuler(rotationEuler); needsRender = true;}
function canStand(x, z) {
  if (x < -6 || x > 20 || z < -6 || z > 14) return false;
  for (const b of colliders) {if (!b.parent.visible) continue; const r = .19; if (x > b.x - b.w / 2 - r && x < b.x + b.w / 2 + r && z > b.z - b.d / 2 - r && z < b.z + b.d / 2 + r) return false;} return true;
}
function move(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  let r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); if (!f && !r) return;
  const len = Math.hypot(f, r); f /= len; r /= len; const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.2 : 1.6) * dt;
  const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * speed, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * speed;
  if (canStand(camera.position.x + dx, camera.position.z)) camera.position.x += dx; if (canStand(camera.position.x, camera.position.z + dz)) camera.position.z += dz; needsRender = true;
}
function focusFace() {
  const s = current(), f = faces.get(s.id); normal.set(0, 0, 1).applyEuler(f.mesh.rotation);
  const distance = Math.max(3.5, s.w * .67); const target = f.mesh.getWorldPosition(new THREE.Vector3()); const pos = target.clone().addScaledVector(normal, distance); pos.y = 2.0;
  setMode('orbit', {p: pos.toArray(), target: target.toArray(), fov: 66}); $('view-caption').textContent = `Vista ${s.id}`; needsRender = true;
}
function isVisible(o) {while (o) {if (!o.visible) return false; o = o.parent;} return true;}
function pick(e) {
  const rect = renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1); raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(stand.children, true).filter(h => isVisible(h.object) && !h.object.userData.noHit); const hit = hits.find(h => h.object.isMesh); if (hit?.object.userData.surface) selectFace(hit.object.userData.surface, true);
}
function resize() {
  if (!renderer) return; const rect = $('scene').getBoundingClientRect(); if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height); camera.aspect = rect.width / rect.height; camera.updateProjectionMatrix();
  if (stand && controls && camera.position.distanceToSquared(controls.target) > .001 && (viewKind === 'overview' || viewKind === 'plan')) fitModel(); needsRender = true;
}
function fitModel() {
  // Inquadra tutto anche quando il canvas è stretto.
  const bounds = new THREE.Box3(new THREE.Vector3(-.5, 0, -.5), new THREE.Vector3(DIM.width + .5, DIM.trussTop + .03, DIM.depth + .4));
  const target = new THREE.Vector3(DIM.width / 2, viewKind === 'plan' ? 0 : 1.5, DIM.depth / 2); const axis = camera.position.clone().sub(controls.target).normalize(); let distance = 10;
  const corners = []; for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) corners.push(new THREE.Vector3(x, y, z));
  for (let i = 0; i < 60; i++) {
    camera.position.copy(target).addScaledVector(axis, distance); camera.lookAt(target); camera.updateMatrixWorld();
    const fits = corners.every(v => {const p = v.clone().project(camera); return Math.abs(p.x) < .93 && p.y < .84 && p.y > -.76 && p.z < 1;}); if (fits) break; distance *= 1.06;
  }
  controls.target.copy(target); controls.maxDistance = Math.max(50, distance * 1.8); controls.update(); needsRender = true;
}
function updateLabels() {
  const width = $('scene').clientWidth, height = $('scene').clientHeight; scene.updateMatrixWorld(); camera.updateMatrixWorld();
  for (const s of SURFACES) {
    const el = labels.get(s.id), f = faces.get(s.id); if (!el) continue; if (!options.codes) {el.style.display = 'none'; continue;}
    normal.set(0, 0, 1).applyEuler(f.mesh.rotation); f.mesh.getWorldPosition(point); point.y += s.h * .34; direction.subVectors(camera.position, point).normalize();
    if (normal.dot(direction) < .05) {el.style.display = 'none'; continue;}
    point.addScaledVector(normal, .025); const projected = point.clone().project(camera);
    if (projected.z > 1 || projected.z < -1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > .94) {el.style.display = 'none'; continue;}
    const dist = camera.position.distanceTo(point); raycaster.set(camera.position, point.clone().sub(camera.position).normalize()); raycaster.far = dist - .04;
    const obstructed = raycaster.intersectObjects(stand.children, true).some(hit => hit.object.isMesh && hit.object !== f.mesh && isVisible(hit.object) && !hit.object.userData.noHit); raycaster.far = Infinity;
    el.style.display = obstructed ? 'none' : 'flex'; if (!obstructed) {el.style.left = `${(projected.x * .5 + .5) * width}px`; el.style.top = `${(-projected.y * .5 + .5) * height}px`;}
  }
}
function updateMap() {
  camera.getWorldDirection(direction); const angle = Math.atan2(direction.x, -direction.z) * 180 / Math.PI;
  $('camera-marker').setAttribute('transform', `translate(${camera.position.x} ${camera.position.z}) rotate(${angle})`); $('camera-marker').style.display = mode === 'walk' ? '' : 'none';
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.045, (now - lastTime) / 1000); lastTime = now;
  if (mode === 'walk') move(dt); else controls.update();
  if (needsRender) {renderer.render(scene, camera); updateLabels(); updateMap(); needsRender = false;}
}

// ---------- Pianta ----------
function buildMap() {
  const svgNS = 'http://www.w3.org/2000/svg', mk = (tag, attrs, parent) => {const el = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v)); parent.append(el); return el;};
  const base = $('map-base'); mk('rect', {x: 0, y: 0, width: DIM.width, height: DIM.depth, fill: '#eae8e1'}, base);
  for (const gx of GRID_X) mk('rect', {x: gx, y: 0, width: DIM.truss, height: DIM.depth, fill: '#d3d6cf'}, base);
  for (const gz of GRID_Z) mk('rect', {x: 0, y: gz, width: DIM.width, height: DIM.truss, fill: '#d3d6cf'}, base);
  mk('line', {x1: HALL.eastX, y1: -.5, x2: HALL.eastX, y2: HALL.southZ, class: 'plan-hall'}, base); mk('line', {x1: -.5, y1: HALL.southZ, x2: HALL.eastX, y2: HALL.southZ, class: 'plan-hall'}, base);
  mk('rect', {x: COLUMN.x - COLUMN.w / 2, y: COLUMN.z - COLUMN.d / 2, width: COLUMN.w, height: COLUMN.d, fill: '#4a4e49'}, base);
  for (const s of SURFACES) {
    const dx = Math.cos(s.ry) * s.w / 2, dz = -Math.sin(s.ry) * s.w / 2; mk('line', {x1: s.p[0] - dx, y1: s.p[2] - dz, x2: s.p[0] + dx, y2: s.p[2] + dz, class: 'plan-wall'}, base);
    const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.ry); const t = mk('text', {x: s.p[0] + n.x * .75, y: s.p[2] + n.z * .75, class: 'map-id'}, $('map-surfaces')); t.textContent = s.id; t.dataset.id = s.id;
    t.addEventListener('click', e => {e.stopPropagation(); selectFace(s.id, true);});
  }
}

// ---------- Interfaccia ----------
function wireUI() {
  $('overview-btn').onclick = () => setMode('orbit'); $('plan-btn').onclick = () => setMode('plan'); $('walk-btn').onclick = () => {setMode('walk'); $('walk-preset').value = 'center'; $('scene').focus();};
  $('focus-face').onclick = focusFace; $('walk-preset').onchange = e => {setMode('walk', PRESETS[e.target.value]); $('scene').focus();};
  for (const [id, key] of [['show-truss', 'truss'], ['show-hall', 'hall'], ['show-codes', 'codes']]) $(id).onchange = e => {options[key] = e.target.checked; applyOptions(); markDirty();};
  $('help-btn').onclick = () => $('help-dialog').showModal(); $('help-dialog').addEventListener('click', e => {if (e.target === $('help-dialog')) {const r = $('help-dialog').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('help-dialog').close();}});
  $('open-surfaces').onclick = () => document.querySelector('.surface-panel').classList.toggle('open'); $('close-surfaces').onclick = () => document.querySelector('.surface-panel').classList.remove('open');
  $('open-editor').onclick = () => {document.querySelector('.editor-scroll').scrollTop = 0; $('editor').classList.toggle('open');}; $('close-editor').onclick = () => $('editor').classList.remove('open');
  $('fullscreen-btn').onclick = async () => {try {if (document.fullscreenElement) await document.exitFullscreen(); else await $('viewport').requestFullscreen();} catch {toast('Usa il comando schermo intero del browser.');}};
  document.addEventListener('fullscreenchange', () => {resize();});
  $('capture-btn').onclick = () => {selectionOutline.visible = false; renderer.render(scene, camera); renderer.domElement.toBlob(blob => {if (blob) download(blob, `${projectName}-vista-${new Date().toISOString().slice(0, 10)}.png`); else toast('Impossibile salvare la vista.');}, 'image/png'); selectionOutline.visible = true; needsRender = true;};
  const showPicker = () => $('image-input').click(); $('upload-btn').onclick = showPicker; $('art-preview').onclick = showPicker; $('art-preview').onkeydown = e => {if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); showPicker();}};
  async function upload(file) {
    if (!file) return; const id = selected; const button = $('upload-btn'); button.disabled = true;
    try {const result = await normalizeImage(file); states[id] = {...blankState(SURFACES.find(s => s.id === id)), data: result.data, fileName: file.name, color: states[id].color}; images.set(id, result.image); refreshSurface(SURFACES.find(s => s.id === id)); if (selected === id) updateEditor(); updateCounts(); markDirty(); toast(`Immagine applicata a ${id}.`);} catch (error) {toast(error.message);} finally {button.disabled = false;}
  }
  $('image-input').onchange = async e => {await upload(e.target.files[0]); e.target.value = '';};
  $('art-preview').addEventListener('dragover', e => {e.preventDefault(); $('art-preview').classList.add('drag-over');}); $('art-preview').addEventListener('dragleave', () => $('art-preview').classList.remove('drag-over'));
  $('art-preview').addEventListener('drop', async e => {e.preventDefault(); $('art-preview').classList.remove('drag-over'); await upload(e.dataTransfer.files[0]);});
  $('remove-image').onclick = () => {images.delete(selected); states[selected].data = null; states[selected].fileName = ''; refreshSurface(current()); updateEditor(); updateCounts(); markDirty();};
  let queued = false; const refreshCurrent = () => {if (queued) return; queued = true; requestAnimationFrame(() => {queued = false; refreshSurface(current());}); markDirty();};
  $('fit').onchange = e => {states[selected].fit = e.target.value; refreshCurrent();};
  $('zoom').oninput = e => {states[selected].zoom = Number(e.target.value) / 100; $('zoom-value').textContent = `${e.target.value}%`; refreshCurrent();};
  for (const [id, key] of [['offset-x', 'offsetX'], ['offset-y', 'offsetY']]) $(id).oninput = e => {states[selected][key] = Number(e.target.value); $(`${id}-value`).textContent = e.target.value; refreshCurrent();};
  $('base-color').oninput = e => {states[selected].color = e.target.value; refreshCurrent();};
  $('rotate-image').onclick = () => {states[selected].rotation = (states[selected].rotation + 90) % 360; refreshCurrent();}; $('flip-image').onclick = () => {states[selected].flip = !states[selected].flip; refreshCurrent(); updateEditor();};
  $('reset-transform').onclick = () => {Object.assign(states[selected], {zoom: 1, offsetX: 0, offsetY: 0, rotation: 0, flip: false}); refreshCurrent(); updateEditor();};
  // Salva: scarica un nuovo JSON con il numero di versione successivo.
  $('export-btn').onclick = () => {const name = nextName(projectName); download(new Blob([JSON.stringify(pack(name))], {type: 'application/json'}), `${name}.json`); projectName = name; dirty = false; setStatus(`Salvato: ${name}.json`); toast(`Progetto scaricato come “${name}.json”.`);};
  $('import-btn').onclick = () => $('project-input').click();
  $('project-input').onchange = async e => {const file = e.target.files[0]; if (!file) return; try {if (file.size > 250 * 1024 * 1024) throw new Error('Il progetto supera 250 MB.'); const data = JSON.parse(await file.text()); await applyProject(data, file.name); toast(`Progetto aperto: ${projectName}.`);} catch (error) {toast(error instanceof SyntaxError ? 'Il file non contiene un progetto valido.' : error.message);} finally {e.target.value = '';}};
  $('minimap-svg').addEventListener('click', e => {
    if (e.target.dataset.id) return; const svg = $('minimap-svg'); const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse());
    if (!canStand(q.x, q.y)) {toast('Qui c’è una parete o un ingombro. Scegli un punto libero.'); return;}
    const target = [q.x - Math.sin(yaw) * 3, DIM.eye + .14, q.y - Math.cos(yaw) * 3]; setMode('walk', {p: [q.x, DIM.eye, q.y], target}); $('scene').focus();
  });
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => {downPoint = {x: e.clientX, y: e.clientY}; $('scene').focus({preventScroll: true}); if (mode === 'walk') {walkPointer = {id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch}; canvas.setPointerCapture(e.pointerId);}});
  canvas.addEventListener('pointermove', e => {if (mode === 'walk' && walkPointer?.id === e.pointerId) {yaw = walkPointer.yaw - (e.clientX - walkPointer.x) * .004; pitch = THREE.MathUtils.clamp(walkPointer.pitch - (e.clientY - walkPointer.y) * .004, -1.15, 1.15); applyLook();}});
  canvas.addEventListener('pointerup', e => {if (downPoint && Math.hypot(e.clientX - downPoint.x, e.clientY - downPoint.y) < 5) pick(e); downPoint = null; walkPointer = null;}); canvas.addEventListener('pointercancel', () => {walkPointer = null; downPoint = null;});
  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  document.addEventListener('keydown', e => {if (mode !== 'walk' || $('help-dialog').open || e.target.matches('input,select,textarea,[contenteditable]')) return; if (movement.has(e.code)) {e.preventDefault(); keys.add(e.code);}}); document.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
  document.querySelectorAll('[data-move]').forEach(btn => {btn.addEventListener('pointerdown', e => {e.preventDefault(); btn.setPointerCapture(e.pointerId); keys.add(btn.dataset.move); btn.classList.add('is-down');}); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(type, () => {keys.delete(btn.dataset.move); btn.classList.remove('is-down');});});
  new ResizeObserver(resize).observe($('scene'));
}

async function loadInitialProject() {
  // Il progetto iniziale arriva da progetto-iniziale.js (script classico: funziona anche aprendo index.html dal disco).
  try {
    if (!window.PROGETTO_INIZIALE) throw new Error('assente');
    await applyProject(window.PROGETTO_INIZIALE, PROJECT_BASE);
  } catch {setStatus('Nessun progetto caricato · usa “Apri progetto”');}
}

async function init() {
  try {
    renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    $('scene').append(renderer.domElement); scene = new THREE.Scene(); scene.background = new THREE.Color('#eae9e3');
    camera = new THREE.PerspectiveCamera(43, 1, .05, 120); controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = .085; controls.minDistance = 1.2; controls.maxDistance = 50; controls.maxPolarAngle = Math.PI * .495; controls.screenSpacePanning = true; controls.addEventListener('change', () => needsRender = true);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9b7ae', 2.1)); const sun = new THREE.DirectionalLight('#ffffff', 1.2); sun.position.set(-2, 15, 16); sun.target.position.set(6.6, 0, 4.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 45}); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight('#ffffff', .45); fill.position.set(16, 9, -8); scene.add(fill);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), material('#eae9e3')); ground.rotation.x = -Math.PI / 2; ground.position.set(6.6, -.015, 4.4); ground.receiveShadow = true; scene.add(ground);
    buildModel(); buildMap(); wireUI(); resize(); setMode('walk'); selectFace('A2'); applyOptions(); updateCounts(); await loadInitialProject(); $('loading').hidden = true; requestAnimationFrame(tick);
    // Stato leggibile per le verifiche del modello, senza dati immagine.
    window.standApp = {getSummary: () => ({mode, selected, projectName, surfaces: CUSTOMIZABLE_SURFACES.length, images: CUSTOMIZABLE_SURFACES.filter(s => states[s.id].data).length, camera: camera.position.toArray(), calls: renderer.info.render.calls}), nextName, setView: (p, t, fov = 50) => setMode('orbit', {p, target: t, fov}), walk: (p, t) => setMode('walk', {p, target: t})};
  } catch (error) {console.error('Impossibile avviare lo showroom 3D:', error); $('loading').hidden = true; $('webgl-error').hidden = false;}
}
init();
