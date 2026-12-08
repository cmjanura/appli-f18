/* Projet de jeu (v0.13, demande de Matthieu du 2026-12-08) : les 3 PDF (OFF, DEF, CONQUÊTE) tels qu'ils sont,
   dans l'onglet « Ressources » du staff (avec le plan de saison) et dans « Projet de jeu » côté joueuses.
   Les fichiers et js/projet.js sont écrits par « Mise en ligne/maj_projet_de_jeu.py ». PDF publics, en clair (décision
   de Matthieu : pas de données personnelles dedans).
   Sur ordinateur, le PDF s'affiche dans la page ; sur téléphone, il s'ouvre dans le lecteur du téléphone (un PDF affiché
   dans l'appli installée ne défile pas sur Android et peut bloquer l'appli sur iPhone, faute de bouton retour). */
(function () {
  const { h } = U;
  let choisi = null;

  const docs = () => ((window.PROJET_JEU || {}).docs || []);
  const date = (iso) => { const d = U.parse(iso); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${U.MOIS[d.getMonth()]}`; };
  const mo = (x) => String(x).replace('.', ',') + ' Mo';

  function carte(d, opts) {
    const inline = opts.inline;
    const meta = `${d.pages} pages · version du ${date(d.version)} · ${mo(d.mo)}`;
    const corps = [
      h('div', { class: 'pj-couv' }, h('img', { src: d.couv, alt: '', loading: 'lazy' })),
      h('div', { class: 'pj-txt' }, h('div', { class: 'pj-titre' }, d.titre), h('div', { class: 'pj-sous' }, d.sous), h('div', { class: 'pj-meta' }, meta)),
    ];
    if (inline) {
      return h('button', { class: 'pj-carte' + (choisi === d.id ? ' on' : ''), onclick: () => { choisi = d.id; opts.redessiner(); } }, corps);
    }
    return h('a', { class: 'pj-carte', href: d.fichier, target: '_blank', rel: 'noopener' }, corps);
  }

  /* opts.staff : vue de l'onglet Ressources ; opts.redessiner : redessine l'écran (choix du PDF affiché) */
  function vue(parent, opts) {
    const liste = docs();
    const inline = !U.isMobile();
    if (inline && !liste.some((d) => d.id === choisi)) choisi = liste.length ? liste[0].id : null;
    const sel = liste.find((d) => d.id === choisi);
    const o = { inline, redessiner: opts.redessiner };
    parent.append(h('div', { class: 'pj' + (opts.staff ? ' staff' : '') },
      opts.staff ? h('div', { class: 'ps-top' }, h('div', {},
        h('div', { class: 'h-day' }, 'Projet de jeu'),
        h('div', { class: 'note nomargin' }, inline ? 'Les 3 projets de jeu en PDF, tels quels. Choisis un document pour l\'afficher ici.'
          : 'Les 3 projets de jeu en PDF, tels quels. Touche un document pour l\'ouvrir.'))) : null,
      liste.length ? h('div', { class: 'pj-grille' }, liste.map((d) => carte(d, o)))
        : h('div', { class: 'note' }, 'Aucun projet de jeu publié pour l\'instant.'),
      inline && sel ? h('div', { class: 'pj-lecteur' },
        h('div', { class: 'row-between pj-barre' },
          h('div', { class: 'b' }, `${sel.titre} · ${sel.sous}`),
          h('div', { class: 'row gap tight' },
            h('a', { class: 'btn small ghost', href: sel.fichier, target: '_blank', rel: 'noopener' }, 'Ouvrir dans un onglet'),
            h('a', { class: 'btn small ghost', href: sel.fichier, download: sel.nom }, 'Télécharger'))),
        h('iframe', { class: 'pj-pdf', src: sel.fichier + '#view=FitH', title: sel.nom })) : null));
  }

  window.ProjetJeu = { vue, docs };
})();
