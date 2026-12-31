# Spese di casa

Registra le spese di casa e personali, le divide tra le persone, tiene il conto dei debiti e risponde a domande come "quanto abbiamo speso di carburante quest'anno?".

- **Dove stanno i dati:** nel foglio Google di chi installa l'app, più una copia sui telefoni collegati. Chi scarica questo codice ottiene un'app vuota.
- **Due livelli:** chi è invitato vede tutto e aggiunge spese; solo l'amministratore, con la password, corregge, elimina, importa e gestisce persone e voci. I permessi sono controllati dal foglio, non solo dall'app.
- **Senza rete:** le spese restano in coda sul telefono e partono appena torna la connessione.

Per provarla senza installare nulla: apri l'app e scegli **Voglio solo provarla**.

## Installazione (una volta sola, circa 15 minuti, dal computer)

### 1. Pubblica la pagina
Nel repository su GitHub: **Settings → Pages → Branch: main, cartella / (root) → Save**. Dopo qualche minuto l'app risponde a `https://NOMEUTENTE.github.io/NOMEREPOSITORY/spese/`.

### 2. Prepara il foglio
1. Crea un foglio Google **nuovo** e **non condividerlo con nessuno**: chi può modificare il foglio può aggirare la password.
2. **Estensioni → Apps Script**. Cancella quello che c'è, incolla tutto il contenuto di [`Codice.gs`](Codice.gs) e salva.
3. Ricarica la pagina del foglio: dopo qualche secondo compare il menu **Spese di casa**.
4. Scegli **1. Imposta la password amministratore**. La prima volta Google chiede l'autorizzazione: se avvisa che l'app non è verificata, è normale perché lo script è tuo (**Avanzate → Apri il progetto**). Poi scegli di nuovo la stessa voce del menu e scrivi la password.
5. Scegli **2. Attiva il backup notturno**. Facoltativo: ogni notte aggiorna un solo file nella cartella *Backup Spese di casa* del tuo Drive. Si ripristina dall'app con **Altro → Ripristina da una copia di sicurezza**.

### 3. Attiva il collegamento
In Apps Script: **Esegui il deployment → Nuovo deployment → ingranaggio → App web**, con **Esegui come: Me** e **Chi ha accesso: Chiunque**. Copia l'indirizzo che finisce con `/exec`.

"Chiunque" significa che i telefoni possono contattare lo script. Senza una chiave personale o la password lo script non restituisce dati.

### 4. Primo accesso
Apri l'app, incolla l'indirizzo `/exec` in **Sono l'amministratore** e scrivi la password. Poi carica un file di dati iniziali, se ce l'hai, oppure scrivi i nomi delle persone.

### 5. Invita gli altri
**Altro → Persone → Invita** crea un link personale. Va mandato solo a quella persona: chi ha il link vede tutte le spese.

Su iPhone conviene prima aggiungere l'app alla schermata Home e poi incollare il link dentro l'app.

## Domande frequenti

**Ho sbagliato una spesa.** Appena registrata compare "Annulla" per 8 secondi. Dopo la corregge l'amministratore: tocca la spesa nell'elenco. Quelle eliminate restano nel cestino e ogni correzione è annotata nella scheda *Registro* del foglio.

**Un telefono è stato perso.** Altro → Persone → Modifica → *Scollega tutti i suoi dispositivi*.

**Ho dimenticato la password.** Reimpostala dal menu *Spese di casa* del foglio Google.

**Come porto qui le spese che ho già?** Altro → *Importa dal vecchio foglio*. Puoi ripetere l'importazione: le righe già presenti vengono saltate. Se però nel vecchio foglio correggi data, voce, persona o importo di una riga già importata, verrà vista come nuova.

**Aggiungo una terza persona: cambiano i vecchi conti?** No. Ogni spesa ricorda tra chi era stata divisa.

**Ho aggiornato `Codice.gs`.** In Apps Script: *Gestisci deployment → matita → Nuova versione*. L'indirizzo resta lo stesso.

**Come funziona il consumo dell'auto?** Nelle voci di tipo carburante si indicano l'auto (di chi è), il prezzo al litro e i km totali. In Analisi compare il consumo di ogni auto.

## File

| File | Contenuto |
|---|---|
| `index.html`, `app.js` | L'app |
| `Codice.gs` | La parte che gira nel foglio Google |
| `sw.js`, `manifest.webmanifest`, `icona-*.png` | Installazione sul telefono e apertura senza rete |

**Non caricare mai qui** copie di sicurezza, fogli o file con i tuoi dati.
