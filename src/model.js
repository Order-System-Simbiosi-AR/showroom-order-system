// Showroom Order System · TECNO_A
// Coordinate in metri. X da ovest (sinistra) a est (destra), Z da nord (alto della planimetria) a sud (basso).
// Fonte: "SHOWROOM TECNO_A esecutivo agg_to 20_11.pdf" (pianta 1316 × 887 cm) e schema pareti del 18.11.
// Le posizioni sono ricostruite dalla pianta: dove il PDF non è quotato sono nominali (approx:true).

export const FORMAT = 'order-system-showroom';
export const PROJECT_BASE = 'Showroom Order System';
export const REVISION = {id: 'esecutivo-2026-11-20', label: 'Esecutivo 20.11.2026', source: 'SHOWROOM TECNO_A esecutivo agg_to 20_11.pdf'};

// Americana: sezione 29 cm, campate nette da 400 cm, 3 × 2 campate. Altezza dei montanti e dei teli 343 cm.
export const DIM = {width: 13.16, depth: 8.87, height: 3.43, truss: 0.29, trussTop: 3.72, floor: 0, eye: 1.65};
export const GRID_X = [0, 4.29, 8.58, 12.87]; // inizio di ogni linea di americana (29 cm)
export const GRID_Z = [0, 4.29, 8.58];
export const HALL = {eastX: 13.26, southZ: 8.96, thickness: 0.16, height: 5};
export const UNPRINTED_COLOR = '#d6d4cd';

const H = DIM.height, y = H / 2, F = 0.004;      // F: la grafica sta appena davanti al pannello
const FACE = {top: DIM.truss, left: DIM.truss, right: 12.87, bottom: 8.58}; // filo interno dell'americana
const TOP = 'Parete lunga A: tre teli contigui, 1246 cm in totale (3 grafiche, 5 immagini).';

export const SURFACES = [
  {id: 'A1', name: 'Telo A1 · parete lunga', group: 'alta', w: 3.70, h: H, p: [0.35 + 1.85, y, FACE.top + F], ry: 0, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica A1 370 × 343', description: TOP + ' Telo di sinistra: descrizione su arancio + ORDER ALU TECH. Posizione orizzontale ricostruita dalla pianta (margine di circa 35 cm da ogni estremo).'},
  {id: 'A2', name: 'Telo A2 · parete lunga', group: 'alta', w: 4.98, h: H, p: [4.05 + 2.49, y, FACE.top + F], ry: 0, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica A2 498 × 343', description: TOP + ' Telo centrale: ORDER System con operaio e furgone.'},
  {id: 'A3', name: 'Telo A3 · parete lunga', group: 'alta', w: 3.78, h: H, p: [9.03 + 1.89, y, FACE.top + F], ry: 0, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica A3 378 × 343', description: TOP + ' Telo di destra: ALU TOP con immagine di cantiere.'},
  {id: 'B', name: 'Parete B · lato sinistro', group: 'alta', w: 6.54, h: H, p: [FACE.left + F, y, 0.35 + 3.27], ry: Math.PI / 2, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica B 654 × 343', description: 'Lato sinistro del perimetro, dall’angolo con la parete A fino alla parete bassa E. Logo in alto + furgone. Visto da dentro, il lato sinistro del telo è quello verso E.'},
  {id: 'C', name: 'Parete C · lato destro', group: 'alta', w: 8.19, h: H, p: [FACE.right - F, y, 0.35 + 4.095], ry: -Math.PI / 2, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica C 819 × 343', description: 'Lato destro, tutta la lunghezza: grafica ORDER. Nello schema 18.11 il telo è composto da moduli verticali da circa 100 cm. Dietro c’è il muro del padiglione.'},
  {id: 'D', name: 'Parete D · lato sud', group: 'alta', w: 5.43, h: H, p: [7.41 + 2.715, y, FACE.bottom - F], ry: Math.PI, color: UNPRINTED_COLOR,
    source: 'Lista grafiche 18.11 · grafica D 543 × 343', description: 'Lato sud verso il muro del padiglione, grafica furgone. Per le misure delle grafiche fanno fede le note del cliente (543 cm); la pianta del 20.11 indica 530 cm e serve solo per la posizione nel 3D. Il telo finisce contro il lato destro.'},
  {id: 'E', name: 'Parete bassa E', group: 'bassa', w: 5.09, h: 2.50, p: [0.33 + 2.545, 1.25, 6.98 - F], ry: Math.PI, color: UNPRINTED_COLOR,
    source: 'Pianta 20.11 · grafica E 509 × 250 · parete H 250', description: 'Parete bassa alta 250 cm, nell’angolo in basso a sinistra: professional grigio + ORDER System arancio. Il lato rivolto al sud non è graficato.'},
];

export const isCustomizable = surface => Boolean(surface) && surface.customizable !== false;
export const CUSTOMIZABLE_SURFACES = SURFACES.filter(isCustomizable);

// Pannelli e ingombri pieni (spessore 8 cm dietro la grafica). x,z = centro; w lungo X, d lungo Z.
const T = 0.08;
export const WALLS = [
  {x: 0.35 + 6.23, z: FACE.top - T / 2, w: 12.46, d: T, name: 'A'},
  {x: FACE.left - T / 2, z: 0.35 + 3.27, w: T, d: 6.54, name: 'B'},
  {x: FACE.right + T / 2, z: 0.35 + 4.095, w: T, d: 8.19, name: 'C'},
  {x: 7.41 + 2.715, z: FACE.bottom + T / 2, w: 5.43, d: T, name: 'D'},
  {x: 0.33 + 2.545, z: 6.98 + T / 2, w: 5.09, d: T, h: 2.5, name: 'E'},
];
// Colonna strutturale esistente 20 × 50 × H 250 accanto a E (pianta).
export const COLUMN = {x: 5.55, z: 6.72, w: 0.2, d: 0.5, h: 2.5};

export const PRESETS = {
  overview: {p: [15.5, 19, 14], target: [6.58, 1.4, 4.435], fov: 43},
  plan: {p: [6.58, 27, 4.436], target: [6.58, 0, 4.435], fov: 36},
  center: {p: [6.6, 1.65, 6.9], target: [6.6, 1.9, 0.3]},
  toC: {p: [8.4, 1.65, 4.4], target: [12.86, 1.9, 4.4]},
  toB: {p: [4.2, 1.65, 3.3], target: [0.3, 1.9, 3.3]},
  toD: {p: [10.2, 1.65, 5.4], target: [10.2, 1.9, 8.57]},
  toE: {p: [3.0, 1.65, 4.6], target: [3.0, 1.4, 6.98]},
};
export const blankState = s => ({data: null, fileName: '', fit: 'cover', zoom: 1, offsetX: 0, offsetY: 0, rotation: 0, flip: false, color: s.color});
