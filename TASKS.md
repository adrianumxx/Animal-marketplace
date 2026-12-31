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
- [ ] P2-11 [C] Colori scritti a mano: tolti dal CSS condiviso, restano alcuni `rgba()` in 6 file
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
- [ ] Pagamenti (Stripe), email (Resend), foto (Cloudinary)
- [ ] Recupero password e verifica email: richiedono l'invio di email
- [ ] Limite di richieste condiviso tra server: ora è in memoria
- [ ] Pagine legali solo in inglese: da tradurre e far controllare a un legale ("PawTrust BV", email privacy@pawtrust.eu)
- [ ] Recensioni: restano chiuse finché non esiste un acquisto confermato
- [ ] Eliminazione account ed esportazione dati (GDPR): oggi solo su richiesta via email
- [ ] Area admin solo in inglese
- [ ] Nessun controllo automatico su GitHub (CI)

## Stato
Branch: `fix/full-audit`, niente commit. Prossimo: decidere commit, poi email (recupero password) e pagamenti.
