# TASKS: PawTrust

Audit del 2026-12-31 (design, percorsi utente, sicurezza, accessibilità, SEO), svolto su una copia locale con dati di prova.
Prova: **[V]** visto dal vivo, **[C]** letto nel codice.

## P0: blocchi al lancio
- [x] P0-01 [V] Da telefono non si può contattare il venditore: il modulo dell'annuncio è nascosto e il pulsante non porta a nulla
- [x] P0-02 [V] Nuovi venditori "verificati" all'istante, mentre il sito promette un controllo manuale in 24 ore
- [x] P0-03 [V] Recensioni senza acquisto, anche a sé stessi; la media non viene ricalcolata
- [x] P0-04 [V] Email e ID utente dei venditori esposti dalle API pubbliche
- [x] P0-05 [V] Allevatori, veterinari, rifugi e annunci inventati mostrati come reali
- [x] P0-06 [C] Segreto JWT di riserva scritto nel codice
- [x] P0-07 [C] Lo script di seed cancella il database senza protezioni e usa password pubbliche
- [x] P0-08 [C] Un annuncio attivo resta online senza revisione dopo una modifica; immagini e documenti non validati
- [x] P0-09 [V] I rifugi non possono pubblicare animali in adozione
- [x] P0-10 [C] Librerie vulnerabili (16 segnalazioni, 3 critiche)
- [x] P0-11 [C] Donazioni: "100%" promesso, 5% trattenuto; "grazie, pagamento sicuro" senza alcun pagamento

## P1: percorsi rotti
- [x] P1-01 [V] Barra in alto tagliata a 1440px: lingua e accesso fuori schermo
- [x] P1-02 [V] Ricerca: `(` dà errore 500, città e razza non trovate, `page_size` negativo accettato
- [x] P1-03 [C] Ricerca: filtri non salvati nell'indirizzo, risposte fuori ordine, errori mostrati come "nessun risultato", niente paginazione
- [x] P1-04 [C] Cuore dei preferiti sempre vuoto; qualunque errore dice "accedi"
- [x] P1-05 [V] Veterinario: il nome della clinica non viene salvato
- [x] P1-06 [C] Messaggi: bozza persa se l'invio fallisce, errori silenziosi, interlocutore senza nome
- [x] P1-07 [C] Dopo il login i venditori non arrivano alla dashboard e non si torna alla pagina di partenza
- [x] P1-08 [C] Un errore di rete disconnette l'utente
- [x] P1-09 [C] Dashboard: documenti non collegati all'annuncio, nessuna modifica annuncio, nessun "venduto", errori silenziosi
- [x] P1-10 [C] Richieste inviate senza conferma d'errore
- [x] P1-11 [C] L'admin non può approvare i rifugi; un rifiuto non avvisa l'utente
- [x] P1-12 [C] Avvisi ricerche salvate: euro confrontati con centesimi, filtri ignorati
- [x] P1-13 [C] Le modifiche al testo di un annuncio cancellano le altre lingue

## P2: design, accessibilità, SEO
- [x] P2-01 [V] Badge illeggibili sopra le foto
- [x] P2-02 [V] Galleria annuncio mezza vuota con una sola foto
- [x] P2-03 [C] Testi secondari con contrasto insufficiente; testi da 8-10px
- [x] P2-04 [C] 30 etichette di modulo non collegate ai campi
- [x] P2-05 [C] Finestre e menu senza Esc, ruolo o gestione del focus; pulsanti a icona senza nome
- [x] P2-06 [C] Pagina senza lingua dichiarata (`<html lang>`)
- [x] P2-07 [C] 21 pagine senza titolo proprio; manca robots.txt
- [x] P2-08 [C] 19 pagine senza traduzioni complete
- [x] P2-09 [C] Menu mobile senza cambio tema e notifiche
- [x] P2-10 [C] Testimonianze e profilo "Marc D." inventati in home
- [x] P2-11 [C] Colori scritti a mano: ora tutti nei token del CSS condiviso
- [x] P2-12 [C] Voto 0 mostrato come valutazione

## Trovati durante la verifica dal vivo
- [x] V-01 Gli stili globali annullavano le classi dei componenti in tutto il sito (pulsanti visibili dove non dovevano, icone scure su scuro)
- [x] V-02 Campo di ricerca schiacciato su mobile
- [x] V-03 Eliminare un annuncio faceva sparire le conversazioni al venditore
- [x] V-04 L'admin approvava annunci vedendo solo il titolo e non poteva aprire i documenti
- [x] V-05 L'admin poteva recensire senza acquisto
- [x] V-06 Numero di microchip visibile nelle API di preferiti e richieste
- [x] V-07 Logo del footer e badge "Verified" bianchi su sfondo chiaro

## Servono decisioni o chiavi
- [ ] Pagamenti (Stripe), email (Resend)
- [x] Foto e documenti: salvati nel database Cloudflare, senza Cloudinary; i documenti restano privati finche' l'admin non li approva
- [ ] URGENTE: la chiave segreta di Cloudinary era in `scripts/cloudinary-test.mjs` ed e' nella cronologia pubblica di GitHub: rigenerarla dal pannello Cloudinary (il sito non la usa piu')
- [x] Recupero password e verifica email: pronti; per inviare davvero servono `RESEND_API_KEY` e `MAIL_FROM`
- [x] Limite di richieste condiviso tra server, nel database; aggiunto anche a messaggi, profili, preferiti e ricerche salvate
- [x] Protezioni del browser: Content-Security-Policy e Strict-Transport-Security
- [ ] Pagine legali solo in inglese: da tradurre e far controllare a un legale ("PawTrust BV", email privacy@pawtrust.eu)
- [x] Recensioni di privati, allevatori e rifugi: solo dopo un Safe Deal concluso con quel profilo
- [x] Recensioni dei veterinari: subito pubbliche se la clinica conferma la visita nella chat, altrimenti le approva l'admin e sono segnate "visita non confermata"
- [x] Recensioni reciproche: venditori, rifugi e veterinari valutano il cliente (testo visibile solo a lui, voto visibile a chi riceve una sua richiesta)
- [x] Invito automatico a entrambi, in app e via email, a fine Safe Deal, dopo un rimborso per un problema segnalato e dopo una visita confermata. Pagina `/reviews`
- [x] Eliminazione account ed esportazione dati (GDPR) dalla pagina account
- [ ] Area admin solo in inglese
- [ ] Controlli automatici su GitHub: file pronto, manca il permesso `workflow` per caricarlo
- [x] MongoDB tolto: dati nel database SQLite di Cloudflare (`src/lib/db`), specie e razze caricate all'avvio (`src/lib/catalogue.ts`)
- [ ] Admin: iscriversi sul sito online, poi `npm run admin -- email`

## Hosting: da Vercel a Cloudflare (deciso il 2026-12-31)
- [x] Codice adattato a Cloudflare Workers con vinext, sul ramo `feat/cloudflare`; provato nel motore Cloudflare in locale con tutti i percorsi
- [x] Pubblicato su https://animal.colvmn.eu il 2026-12-31 e verificato: pagine, iscrizione, accesso, foto, eliminazione account
- [ ] Solo dopo: unire a `main` ed eliminare il progetto Vercel e la cartella `.vercel`
- [x] Indirizzo provvisorio deciso: `animal.colvmn.eu` (`HOSTNAME` in `cloudflare.config.ts`)
- [ ] Dominio proprio: `pawtrust.eu` risultava libero il 2026-12-31. Finche' non e' nostro, le email privacy@ e dpo@pawtrust.eu nelle pagine legali non sono sotto il nostro controllo

## Modello di guadagno (deciso il 2026-12-31)
- [x] Privati e allevatori: pubblicano gratis; messa in evidenza in prova (9 euro per 7 giorni, 29 euro per 30: prezzi proposti, da confermare) e commissione del 6%
- [x] Safe Deal in prova (soldi finti): caparra 20%, visita, conferma o segnalazione, rimborso, decisione admin, recensioni solo dopo l'acquisto, 10 euro per adozione. Spento di default (`SAFE_DEAL_MODE=off`); la prova funziona solo sul PC (`APP_URL` locale)
- [x] Garanzia salute 30 giorni, in prova: la sceglie il venditore annuncio per annuncio (spenta di default, solo vendite). Badge, filtro di ricerca, caparra bloccata 30 giorni dopo la consegna, segnalazione con cure, rimborso o cambio a scelta del cliente, decisione admin. Con la garanzia la visita va fatta entro 45 giorni invece di 60
- [ ] Garanzia: far controllare il testo a un legale (si aggiunge ai diritti di legge) e chiarire il recesso di 14 giorni per gli acquisti online
- [ ] Garanzia e scadenze Safe Deal: ora si chiudono quando qualcuno apre i Safe Deal; con i soldi veri serve un controllo automatico giornaliero
- [ ] Safe Deal reale: Stripe Connect e webhook; mai fondi sul conto di PawTrust. Prima inviare `docs/stripe-richiesta-animali.md`
- [x] Commissione decisa: 6%. Stripe costa circa 1,5% + 0,25 euro per carta europea, piu' 2 euro al mese per venditore attivo e 0,25% + 0,10 euro per versamento
- [ ] Decidere le regole delle contestazioni e chi le gestisce; farle controllare a un legale con i termini d'uso
- [x] Veterinari: abbonamento in prova, 3 mesi gratis poi 29 euro ogni 30 giorni (prezzo proposto, da confermare)
- [x] Rifugi: gratis; 10 euro fissi a PawTrust da chi adotta (in prova)
- [x] Belgio: annunci di cani e gatti bloccati senza numero di riconoscimento (`BE_PRIVATE_DOG_CAT_ADS=allowed` toglie il blocco); non nasconde gli annunci gia' online
- [ ] BLOCCO LEGALE Belgio: chiedere il riconoscimento come media specializzato a Dierenwelzijn Vlaanderen; verificare Vallonia e Bruxelles
- [ ] Reg. UE 2026/1818, art. 21 (dal 2028): avviso sul possesso responsabile e codice di verifica negli annunci di cani e gatti

## Stato
- [x] Home a frase (direzione A), passaporto dell'animale negli annunci (direzione B), Safe Deal guidato con controlli e codice di consegna
- [ ] Foto originali per la home: quella del cane mostra un marchio

Tutto il lavoro va su `main` di GitHub. Il sito e' online su Cloudflare. Prossimo: account admin, commit e `main`, spegnere Vercel, poi chiavi Resend e Stripe.
