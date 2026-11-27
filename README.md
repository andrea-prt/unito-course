# SQL e IA · Pasticceria — deploy su Vercel

1. Carica questa cartella in un repository Git (o usa `vercel` da terminale).
2. Su Vercel: New Project → importa il repository → Framework Preset: **Other**.
3. Settings → Environment Variables: aggiungi `PRESENTATION_PASSWORD` con la password scelta
   (ambienti Production e Preview), poi fai un nuovo deploy.

- `public/index.html`  la presentazione
- `public/dispensa-sql-ia.pdf`  la dispensa per gli studenti (anche lei protetta da password)
- `middleware.js`      chiede la password prima di mostrare qualsiasi pagina
- `vercel.json`        header `X-Robots-Tag: noindex` su tutte le risposte
- Logout: visita `/__logout`. Cambiando la password, tutti devono rientrare.
