/* Échanges avec le serveur (Google Apps Script).
   Chaque modification est mise dans une file d'attente gardée sur l'appareil, puis envoyée :
   sans réseau (vestiaire, car), rien n'est perdu, l'envoi repart dès que ça capte.
   Envoi en text/plain : pas de requête préalable du navigateur, ce que Apps Script ne sait pas traiter. */
(function () {
  const C = window.F18_CONFIG || {};
  const FILE = 'srr-f18-file-attente';
  let file = [];
  try { file = JSON.parse(localStorage.getItem(FILE)) || []; } catch (e) { file = []; }
  const sauver = () => localStorage.setItem(FILE, JSON.stringify(file));
  let enCours = null;

  const Api = {
    actif: () => !!C.api,
    async appel(action, corps) {
      const r = await fetch(C.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action }, corps || {})) });
      const j = await r.json();
      if (!j.ok) { const e = new Error(j.erreur || 'Erreur du serveur'); e.serveur = true; throw e; }
      return j.data;
    },
    ajouter(action, auth, op) { file.push({ action, auth, op }); sauver(); signaler(); Api.vider(); },
    enAttente: () => file.length,
    vider() {
      if (enCours) return enCours;
      if (!file.length) return Promise.resolve();
      enCours = (async () => {
        await null; // laisse « enCours » s'enregistrer avant la fin : sinon il ne serait jamais remis à zéro
        try {
          while (file.length) {
            const t = file[0], cle = JSON.stringify(t.auth);
            const lot = [];
            for (const x of file) { if (x.action === t.action && JSON.stringify(x.auth) === cle && lot.length < 25) lot.push(x); else break; }
            try {
              await Api.appel(t.action, Object.assign({}, t.auth, { ops: lot.map((x) => x.op) }));
            } catch (e) {
              if (!e.serveur) throw e; // pas de réseau : on garde tout
              if (/Session|Accès retiré|Lien inconnu/.test(e.message)) { window.dispatchEvent(new CustomEvent('f18-auth', { detail: e.message })); throw e; }
              U.toast('Une modification a été refusée : ' + e.message);
            }
            file.splice(0, lot.length); sauver();
          }
        } catch (e) { /* on réessaiera */ } finally { enCours = null; signaler(); }
      })();
      return enCours;
    },
  };
  function signaler() { window.dispatchEvent(new CustomEvent('f18-file', { detail: file.length })); }
  window.addEventListener('online', () => Api.vider());
  setInterval(() => { if (file.length) Api.vider(); }, 30000);

  window.Api = Api;
})();
