// Uso: npm run iniziale -- "Showroom Order System 02.json"
// Trasforma un JSON salvato dalla pagina nel progetto che si apre di default (progetto-iniziale.js).
import { readFileSync, writeFileSync } from 'node:fs';
const src = process.argv[2];
if (!src) { console.error('Indica il file JSON.'); process.exit(1); }
const data = JSON.parse(readFileSync(src, 'utf8'));
if (data.format !== 'order-system-showroom') { console.error('Formato non valido.'); process.exit(1); }
writeFileSync(new URL('../progetto-iniziale.js', import.meta.url), 'window.PROGETTO_INIZIALE=' + JSON.stringify(data) + ';\n');
console.log('progetto-iniziale.js aggiornato:', data.name);
