/* Aiguillage : #/j/<lien perso> = joueuse, #/staff = staff, sinon page d'entrée de la maquette. */
(function () {
  const { h } = U;
  Store.load();
  const app = document.getElementById('app');

  function landing() {
    const j07 = Store.joueuses().find((j) => j.code === 'J07') || Store.joueuses()[0];
    const date = h('input', { type: 'date', class: 'input', value: Store.today() });
    date.addEventListener('change', () => { if (date.value) { Store.setToday(date.value); U.toast('Date simulée : ' + U.fmtLong(date.value)); } });
    U.clear(app).append(h('div', { class: 'landing' },
      h('header', { class: 'topbar' },
        h('img', { src: 'logo-srr.jpg', alt: '' }),
        h('div', {}, h('div', { class: 'ttl' }, 'APPLI F-18'), h('div', { class: 'sub' }, 'Maquette · Stade Rennais Rugby'))),
      h('main', { class: 'land-wrap' },
        h('h1', { class: 'h-page' }, 'Maquette de l\'appli'),
        h('p', { class: 'meta' }, 'Données fictives, gardées dans ce navigateur. Rien n\'est envoyé en ligne. Les joueuses sont des codes (J01 à J24), sans nom.'),
        h('div', { class: 'land-cards' },
          h('a', { class: 'land-card', href: `#/j/${j07.token}` },
            h('div', { class: 'kicker red' }, 'CÔTÉ JOUEUSE'),
            h('div', { class: 'big' }, 'Suivi d\'état de forme et RPE'),
            h('div', { class: 'meta' }, `Lien personnel de la joueuse ${j07.code} : il ouvre directement son suivi, sans code. Pensé pour le téléphone.`)),
          h('a', { class: 'land-card', href: '#/staff' },
            h('div', { class: 'kicker red' }, 'CÔTÉ STAFF'),
            h('div', { class: 'big' }, 'Calendrier, trames, fiches, suivi'),
            h('div', { class: 'meta' }, 'Code staff : 123456. Le builder est sur ordinateur, le téléphone lit et exporte.'))),
        h('div', { class: 'card' },
          h('div', { class: 'kicker' }, "DATE SIMULÉE (« AUJOURD'HUI » DANS LA MAQUETTE)"),
          h('div', { class: 'row gap' }, date),
          h('div', { class: 'note' }, 'Le 1er décembre est un jour de séance : la joueuse peut remplir son SEF, puis son RPE. Mets le 26 novembre pour voir la séance 22.')),
        h('button', { class: 'btn ghost', onclick: async () => { if (await U.confirmer('Remettre les données de démonstration à zéro ?')) { Store.reset(); landing(); U.toast('Données remises à zéro'); } } }, 'Remettre la démo à zéro'))));
  }

  /* Appli installée sur l'écran d'accueil : le manifeste n'a pas d'adresse de départ, elle s'ouvre donc
     sur l'adresse où elle a été ajoutée (le lien perso). Sur iPhone, l'appli installée ne partage pas la mémoire
     de Safari : si le lien manque, on le demande à la joueuse au lieu d'afficher l'écran staff. */
  const MON_LIEN = 'srr-f18-mon-lien';
  const installee = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

  function accueil(message) {
    const champ = h('input', { class: 'input', placeholder: 'Colle ici ton lien personnel', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const ouvrir = () => {
      const v = champ.value.trim(), m = v.match(/#\/j\/([a-z0-9]+)/) || v.match(/^([a-z0-9]{12,})$/);
      if (!m) { U.toast("Ce n'est pas un lien de l'appli F-18"); return; }
      location.hash = '#/j/' + m[1];
    };
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') ouvrir(); });
    const coller = navigator.clipboard && navigator.clipboard.readText
      ? h('button', { class: 'btn ghost', style: { marginTop: '0' }, onclick: async () => { try { champ.value = await navigator.clipboard.readText(); ouvrir(); } catch (e) { champ.focus(); } } }, 'Coller mon lien')
      : null;
    U.clear(app).append(h('div', { class: 'landing' },
      h('header', { class: 'topbar' },
        h('img', { src: 'logo-srr.jpg', alt: '' }),
        h('div', {}, h('div', { class: 'ttl' }, 'APPLI F-18'), h('div', { class: 'sub' }, 'Stade Rennais Rugby'))),
      h('main', { class: 'land-wrap' },
        h('div', { class: 'card' },
          h('div', { class: 'kicker red' }, 'JOUEUSE'),
          h('div', { class: 'big' }, 'Ouvre ton suivi'),
          message ? h('p', { class: 'meta' }, h('b', {}, message)) : null,
          h('p', { class: 'meta' }, "Copie le lien personnel que le staff t'a envoyé en message privé, puis colle-le ici. L'appli s'en souviendra."),
          h('div', { class: 'stack' }, champ, h('div', { class: 'row gap' }, h('button', { class: 'btn', onclick: ouvrir }, 'Ouvrir'), coller))),
        h('p', { class: 'meta', style: { marginTop: '20px' } }, h('a', { class: 'link', href: '#/staff' }, 'Accès staff')))));
  }
  window.F18Accueil = (message) => { localStorage.removeItem(MON_LIEN); accueil(message); };

  function route() {
    const hash = location.hash || '';
    const m = hash.match(/^#\/j\/([a-z0-9]+)/);
    // Sans adresse précise : un appareil du staff (session ouverte) va au staff, même si un lien de joueuse
    // y a été ouvert pour essayer ; le téléphone d'une joueuse rouvre son lien mémorisé.
    if (!hash && Store.enLigne() && Store.sessionStaff()) { location.hash = '#/staff'; return; }
    if (!hash && installee && localStorage.getItem(MON_LIEN)) { location.hash = '#/j/' + localStorage.getItem(MON_LIEN); return; }
    if (m) localStorage.setItem(MON_LIEN, m[1]);
    if (m) Joueuse.mount(app, m[1]);
    else if (hash.startsWith('#/staff')) Staff.mount(app);
    else if (Store.enLigne()) accueil();
    else landing();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', U.debounce(() => { if ((location.hash || '').startsWith('#/staff')) Staff.onResize(); }, 200));
  route();

  /* Fonctionne sans réseau : service worker (seulement en http ou https, pas en ouvrant le fichier) */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
