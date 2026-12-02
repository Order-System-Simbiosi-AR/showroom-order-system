# Showroom Order System · Render 3D

Pagina statica per mostrare al cliente il progetto grafico delle pareti dello showroom Order System (stand Tecno A, 13,16 × 8,87 m). Non è una pagina pubblica per i visitatori: serve a far vedere le versioni del progetto.

Interfaccia e logica derivano dal tool «Stand 3D» realizzato da Francesco Totaro per Gradus (stesso gruppo Tecno A). Il 3D usa three.js r180 (licenza MIT), incluso in `js/bundle.js`.

## Come si usa

1. L'agenzia apre la pagina, carica le grafiche sulle pareti (lista a sinistra, pannello a destra) e preme **Salva progetto**: scarica un JSON con tutte le immagini.
2. Il file si chiama `Showroom Order System NN.json`. Il numero parte da quello del JSON caricato e aumenta di uno (01 → 02 → 03…); senza numero si parte da 01.
3. Il cliente apre la pagina, preme **Apri progetto** e sceglie il JSON ricevuto: il render mostra la nuova versione.

Le immagini caricate restano nel browser di chi le carica: la pagina non le invia a nessun server e non le salva. Al ricaricamento si torna al progetto iniziale. Le grafiche di un progetto vivono solo nel JSON scaricato, non in questo repository.

Viste: Orbita, Pianta, Entra (altezza occhi 1,65 m, W A S D o frecce). L'icona fotocamera scarica la vista corrente.

## Superfici

| Codice | Misura (cm) | Posizione |
| --- | --- | --- |
| A1, A2, A3 | 370 / 498 / 378 × H 343 | parete lunga a nord, tre teli contigui (1246) |
| B | 654 × H 343 | lato sinistro |
| C | 819 × H 343 | lato destro |
| D | 543 × H 343 | lato sud, verso il muro (la pianta del 20.11 indica 530) |
| E | 509 × H 250 | parete bassa in basso a sinistra |

Fonti: per le misure delle grafiche fanno fede le note del 18.11 (lista teli e schema pareti); la pianta `SHOWROOM TECNO_A esecutivo agg_to 20_11.pdf` serve solo per la posizione nel 3D. Le posizioni sono ricostruite dalla pianta e il modello non sostituisce gli esecutivi di stampa. Le quote stanno in `src/model.js`.

## Formato del JSON

`format: "order-system-showroom"`, `version: 1`, `modelRevision`, `name`, `savedAt`, `options` e `surfaces` con una voce per codice (`data` = immagine in base64, `fit`, `zoom`, `offsetX`, `offsetY`, `rotation`, `flip`, `color`). I JSON del tool di Gradus non sono compatibili.

## Sviluppo

- Il codice sta in `src/` (`app.js`, `model.js`); `js/bundle.js` è il risultato della build, da rigenerare dopo ogni modifica: `npm install` una volta, poi `npm run build`.
- Il progetto che si apre di default è `progetto-iniziale.js`, tenuto leggero (immagini ridotte). Per sostituirlo: `npm run iniziale -- "Showroom Order System 02.json"`.
- Il sito funziona anche aprendo `index.html` dal disco. `npm run serve` avvia un server locale se serve.
- Pubblicazione: GitHub Pages dal ramo `main`, cartella radice.
