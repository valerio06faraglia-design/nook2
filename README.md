# Nook — web app

Nook ti aiuta a trovare, vicino a te, librerie, biblioteche, aule studio, parchi e caffè dove leggere, studiare e concentrarti. Puoi anche salvare i tuoi **Secret Nook**, gli angoli nascosti che conosci solo tu.

Funziona nel browser, su telefono e computer, e si può aggiungere alla schermata Home come un'app (PWA).

## Come è fatta

- **Vite + React + TypeScript**: il sito viene compilato in file statici nella cartella `dist`.
- **Luoghi reali** da OpenStreetMap (Overpass API) e **ricerca di città/indirizzi** con Nominatim: gratuiti, senza chiavi.
- **Mappa** con Leaflet e le mappe di OpenStreetMap: gratuita, senza chiavi.
- **GPS** con la funzione di geolocalizzazione del browser (serve HTTPS: Netlify lo fornisce).
- **Dati personali** (preferiti, voti, profilo, Secret Nook con foto) salvati **solo nel browser** del dispositivo (localStorage e IndexedDB). Si possono spostare su un altro dispositivo con *Profilo → Impostazioni → Gestione dei dati → Esporta / Importa*.

Non servono variabili d'ambiente né chiavi API.

## Pubblicazione su Netlify

Il file `netlify.toml` contiene già tutto:

| Impostazione | Valore |
|---|---|
| Build command | `npm run build` |
| Publish directory | `dist` |
| Versione di Node | 22 |

Ogni modifica caricata su GitHub viene pubblicata automaticamente da Netlify.

## Comandi (solo per chi sviluppa)

```bash
npm install      # scarica le dipendenze
npm run dev      # avvia il sito in locale su http://localhost:5173
npm run build    # controlla i tipi e crea la cartella dist
```

## Cartelle

```
src/
  lib/        funzioni di base: distanze, orari, archivio locale, foto
  data/       sorgenti dei dati: OpenStreetMap, ricerca città, Secret Nook
  state/      stato dell'app (posizione, preferiti, profilo) e navigazione
  components/ elementi grafici riutilizzabili (schede, mappa, pulsanti)
  screens/    le pagine: Esplora, Mappa, Secret Nook, Preferiti, Profilo, Impostazioni
public/       icone, manifest dell'app e service worker
```

## Limiti attuali

- I Secret Nook e i preferiti restano sul dispositivo: non c'è un database condiviso, quindi gli altri utenti non vedono i tuoi Secret Nook e non c'è un account. Per aggiungerli basterà creare un'altra versione di `src/data/secretRepo.ts` collegata a un database online.
- OpenStreetMap non fornisce valutazioni, recensioni né foto dei luoghi: Nook non le mostra e non le inventa.
- Niente notifiche.

Dati dei luoghi © OpenStreetMap contributors (ODbL).
