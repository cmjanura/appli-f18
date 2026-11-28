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

  /* Appli installée sur l'écran d'accueil : elle s'ouvre sur « ./ », on rouvre le lien personnel mémorisé */
  const MON_LIEN = 'srr-f18-mon-lien';
  const installee = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

  function route() {
    const hash = location.hash || '';
    const m = hash.match(/^#\/j\/([a-z0-9]+)/);
    if (!hash && installee && localStorage.getItem(MON_LIEN)) { location.hash = '#/j/' + localStorage.getItem(MON_LIEN); return; }
    if (m) localStorage.setItem(MON_LIEN, m[1]);
    if (m) Joueuse.mount(app, m[1]);
    else if (Store.enLigne() && !hash.startsWith('#/staff')) { location.hash = '#/staff'; return; }
    else if (hash.startsWith('#/staff')) Staff.mount(app);
    else landing();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', U.debounce(() => { if ((location.hash || '').startsWith('#/staff')) Staff.onResize(); }, 200));
  route();

  /* Fonctionne sans réseau : service worker (seulement en http ou https, pas en ouvrant le fichier) */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
