/* Côté joueuses (téléphone) : le lien personnel ouvre directement l'appli (pas de code, décidé le 2026-11-28) ; présence, suivi d'état de forme (SEF),
   RPE après la séance, et courbes personnelles. La joueuse n'est connue que par son code (J07…). */
(function () {
  const { h } = U;
  let root, token, code;

  const ITEMS = [
    { k: 'fatigue', q: 'Fatigue', l: ['Épuisée', 'Fatiguée', 'Normale', 'En forme', 'Très en forme'] },
    { k: 'sommeil', q: 'Sommeil', l: ['Très mauvais', 'Agité', 'Correct', 'Bon', 'Très reposant'] },
    { k: 'courbatures', q: 'Courbatures', l: ['Très douloureuses', 'Douloureuses', 'Normales', 'Légères', 'Aucune'] },
    { k: 'stress', q: 'Stress', l: ['Très stressée', 'Stressée', 'Normal', 'Détendue', 'Très détendue'] },
    { k: 'humeur', q: 'Humeur', l: ['Très contrariée', 'Irritable', 'Normale', 'Bonne', 'Excellente'] },
  ];
  const SCALE = ['#E21F26', '#F7941D', '#FFD200', '#9BD38F', '#4DB848'];
  const RPE = [
    [0, 'Repos'], [1, 'Très, très facile'], [2, 'Facile'], [3, 'Modéré'], [4, 'Un peu difficile'], [5, 'Difficile'],
    [6, ''], [7, 'Très difficile'], [8, ''], [9, ''], [10, 'Maximal'],
  ];
  const RPE_COL = ['#E9F6E6', '#CFEBC8', '#B5E0A9', '#FFF1A6', '#FFE066', '#FFC94D', '#F9A84B', '#F7941D', '#EE6A2C', '#E63E28', '#C8141A'];

  /* Carte du corps pour la douleur : mêmes formes de face et de dos */
  const SHAPES = [
    ['tete', 'c', 60, 20, 15], ['cou', 'r', 53, 35, 14, 10, 3],
    ['epaule', 'r', 24, 46, 22, 20, 9, 'R'], ['epaule', 'r', 74, 46, 22, 20, 9, 'L'],
    ['haut', 'r', 44, 46, 32, 40, 6], ['bas', 'r', 45, 86, 30, 32, 6],
    ['bras', 'r', 20, 68, 14, 40, 7, 'R'], ['bras', 'r', 86, 68, 14, 40, 7, 'L'],
    ['avant_bras', 'r', 14, 110, 13, 48, 6, 'R'], ['avant_bras', 'r', 93, 110, 13, 48, 6, 'L'],
    ['bassin', 'r', 43, 118, 17, 24, 5, 'R'], ['bassin', 'r', 60, 118, 17, 24, 5, 'L'],
    ['cuisse', 'r', 42, 144, 17, 54, 7, 'R'], ['cuisse', 'r', 61, 144, 17, 54, 7, 'L'],
    ['genou', 'r', 43, 200, 15, 16, 6, 'R'], ['genou', 'r', 62, 200, 15, 16, 6, 'L'],
    ['jambe', 'r', 43, 218, 14, 32, 6, 'R'], ['jambe', 'r', 63, 218, 14, 32, 6, 'L'],
    ['cheville_pied', 'r', 38, 252, 20, 11, 5, 'R'], ['cheville_pied', 'r', 62, 252, 20, 11, 5, 'L'],
  ];
  const FACE = { tete: 'tete', cou: 'cou', haut: 'thorax', bas: 'abdomen', bassin: 'hanche', cuisse: 'cuisse', jambe: 'tibia' };
  const DOS = { tete: 'tete', cou: 'nuque', haut: 'haut_dos', bas: 'bas_dos', bassin: 'fessier', cuisse: 'ischio', jambe: 'mollet' };
  const NOMS = {
    tete: 'Tête', cou: 'Cou', nuque: 'Nuque', epaule: 'Épaule', thorax: 'Thorax, côtes', abdomen: 'Abdominaux',
    haut_dos: 'Haut du dos', bas_dos: 'Bas du dos', bras: 'Bras', avant_bras: 'Avant-bras, main', hanche: 'Hanche, aine',
    fessier: 'Fessier', cuisse: 'Quadriceps', ischio: 'Ischios', genou: 'Genou', tibia: 'Tibia', mollet: 'Mollet', cheville_pied: 'Cheville, pied',
  };
  function zoneId(part, side, vue) {
    const base = (vue === 'face' ? FACE : DOS)[part] || part;
    if (!side) return base;
    // de face, la gauche de l'écran est la droite de la joueuse ; de dos, c'est sa gauche
    const s = vue === 'face' ? (side === 'R' ? 'd' : 'g') : (side === 'R' ? 'g' : 'd');
    return `${base}_${s}`;
  }
  function zoneLabel(id) {
    const m = id.match(/^(.*)_(d|g)$/);
    return m ? `${NOMS[m[1]] || m[1]} ${m[2] === 'd' ? 'droit(e)' : 'gauche'}` : NOMS[id] || id;
  }

  /* ---------- Coque de l'appli ---------- */
  function shell(tab, ...content) {
    const nav = (id, label, fn) => h('button', { class: 'nav-btn' + (tab === id ? ' on' : ''), onclick: fn }, label);
    U.clear(root).append(h('div', { class: 'j-app' },
      h('header', { class: 'topbar' },
        h('img', { src: 'logo-srr.jpg', alt: '' }),
        h('div', { class: 'grow' }, h('div', { class: 'ttl' }, 'MON SUIVI'), h('div', { class: 'sub' }, `Joueuse ${code}`))),
      h('main', { class: 'j-wrap' }, content),
      h('nav', { class: 'bottom-nav' }, nav('home', "Aujourd'hui", home), nav('cal', 'Calendrier', ouvrirCalendrier), nav('courbes', 'Mes courbes', courbes), nav('projet', 'Projet de jeu', projet))));
    window.scrollTo(0, 0);
  }
  /* Projet de jeu (v0.13) : les 3 PDF, qui s'ouvrent dans le lecteur du téléphone */
  function projet() {
    const zone = h('div');
    ProjetJeu.vue(zone, { staff: false, redessiner: projet });
    shell('projet', h('div', { class: 'date-line' }, 'Projet de jeu'),
      h('div', { class: 'meta' }, 'Les 3 documents du projet de jeu, en PDF. Touche un document pour l\'ouvrir.'), zone);
  }
  /* Les formulaires reviennent à l'écran d'où on les a ouverts (accueil ou calendrier) */
  const ongletDe = (back) => (back === calendrier ? 'cal' : 'home');
  const libRetour = (back) => (back === calendrier ? 'Retour au calendrier' : "Retour à l'accueil");

  /* ---------- Accueil ---------- */
  function home() {
    const today = Store.today();
    const s = Store.seance(today);
    const next = Store.prochaine(today);
    const sef = Store.sef(code, today);
    const d = U.fmtLong(today);
    const blocs = [h('div', { class: 'date-line' }, d.charAt(0).toUpperCase() + d.slice(1))];

    const ban = installBanner(); if (ban) blocs.push(ban);

    // La séance F-18 : celle du jour, sinon la prochaine, avec la trame et les fiches (plus besoin de WhatsApp)
    const dS = s ? today : next;
    if (dS) blocs.push(seanceCard(dS, Store.seance(dS), dS === today));

    // Présence au prochain entraînement F-18
    if (next) blocs.push(presenceCard(next, home));

    // État de forme du jour
    blocs.push(h('div', { class: 'card' },
      h('div', { class: 'row-between' },
        h('div', {}, h('div', { class: 'kicker' }, 'MON ÉTAT DE FORME DU JOUR'), h('div', { class: 'meta' }, 'Chaque jour, le matin de préférence')),
        sef ? h('div', { class: 'score', style: { background: U.sefColor(Store.sefScore(sef)) } }, `${Store.sefScore(sef)}/25`) : null),
      h('button', { class: 'btn full ' + (sef ? 'ghost' : 'red'), onclick: () => sefForm(today) }, sef ? 'Modifier' : 'Remplir mon état de forme')));

    // Séances du jour : club, pôle, section, match…
    const jour = Store.rpesJour(code, today);
    const hier = U.addDays(today, -1);
    blocs.push(h('div', { class: 'card' },
      h('div', { class: 'kicker' }, 'MES SÉANCES DU JOUR (RPE)'),
      h('div', { class: 'meta' }, 'Après chaque séance : F-18, pôle, section, match ou muscu.'),
      jour.length ? jour.map((e) => h('div', { class: 'list-row s4' },
        h('span', { class: 'b' }, Store.contexte(e.contexte)),
        h('span', { class: 'pill-rpe', style: { background: RPE_COL[e.rpe], color: e.rpe >= 8 ? '#fff' : '#141414' } }, `RPE ${e.rpe}`),
        h('span', { class: 'muted' }, `${e.duree} min · ${Store.charge(e)} UA`),
        h('button', { class: 'link', onclick: () => seanceForm(today, e) }, 'modifier'))) : null,
      h('button', { class: 'btn red full', onclick: () => seanceForm(today) }, '+ Ajouter une séance'),
      h('button', { class: 'link', onclick: () => seanceForm(hier) }, `Oubli d'hier ? Ajouter une séance du ${U.fmtLong(hier)}`)));

    blocs.push(semaineCard(today));
    shell('home', blocs);
  }

  /* Présence à une séance F-18 : présente, absente ou en retard (pas de nouvelle réponse pour une séance passée) */
  function presenceCard(iso, back) {
    const p = Store.presence(code, iso);
    const passe = iso < Store.today();
    const lib = p ? (p.statut === 'present' ? 'Présente' : p.statut === 'absent' ? `Absente · ${p.motif}` : `En retard · ${p.motif}${p.minutes ? `, ~${p.minutes} min` : ''}`) : null;
    return h('div', { class: 'card' },
      h('div', { class: 'row-between' },
        h('div', {}, h('div', { class: 'kicker' }, "PRÉSENCE À L'ENTRAÎNEMENT"), h('div', { class: 'meta' }, `Séance F-18 du ${U.fmtLong(iso)}`)),
        p ? h('div', { class: 'pres-tag ' + p.statut }, p.statut === 'present' ? 'Présente' : p.statut === 'absent' ? 'Absente' : 'En retard') : null),
      p ? h('div', {}, h('div', { class: 'note' }, lib), h('button', { class: 'btn ghost full', onclick: () => presenceForm(iso, p.statut, back) }, 'Modifier'))
        : passe ? h('div', { class: 'note' }, 'Pas de réponse pour cette séance.')
          : h('div', { class: 'pres-btns' },
            h('button', { class: 'btn pres present', onclick: () => { Store.savePresence({ code, date: iso, statut: 'present' }); U.toast('Merci, présence notée'); back(); } }, 'Présente'),
            h('button', { class: 'btn pres absent', onclick: () => presenceForm(iso, 'absent', back) }, 'Absente'),
            h('button', { class: 'btn pres retard', onclick: () => presenceForm(iso, 'retard', back) }, 'En retard')));
  }

  /* La séance F-18 : trame en image, fiches situation, mot du jour.
     Tant que le staff ne l'a pas publiée (v0.8), la joueuse ne voit que la date. */
  function seanceCard(iso, s, auj) {
    if (!Store.publiee(s)) {
      return h('div', { class: 'card dark' },
        h('div', { class: 'kicker red' }, `SÉANCE F-18${s.num ? ' ' + s.num : ''} · ${auj ? "AUJOURD'HUI" : U.fmtLong(iso).toUpperCase()}`),
        h('div', { class: 'big' }, 'Entraînement F-18'),
        h('div', { class: 'meta' }, 'Le staff prépare la séance : la trame arrive bientôt.'));
    }
    const fiches = [...new Set(s.blocs.flatMap((b) => b.lanes.map((l) => l.ficheId)).filter(Boolean))].map(Store.fiche).filter(Boolean);
    const voir = (r, titre) => U.modal(titre, h('div', { class: 'preview', html: Render.inline(r) }), { wide: true });
    return h('div', { class: 'card dark' },
      h('div', { class: 'kicker red' }, `SÉANCE F-18 ${s.num} · ${auj ? "AUJOURD'HUI" : U.fmtLong(iso).toUpperCase()}`),
      h('div', { class: 'big' }, s.titre || 'Séance'),
      h('div', { class: 'meta' }, `${U.fmtDuree(Store.duree(s))} · combat niveau ${Store.contactMax(s)} max${s.motDuJour ? ` · mot du jour : ${s.motDuJour}` : ''}`),
      s.blocs.length ? h('button', { class: 'trame-mini', onclick: () => voir(Render.trame(s, iso, { joueuse: code }), `Séance ${s.num}`), html: Render.inline(Render.trame(s, iso, { joueuse: code })) }) : null,
      s.blocs.length ? h('div', { class: 'chips-wrap' },
        h('button', { class: 'chip', onclick: () => voir(Render.trame(s, iso, { joueuse: code }), `Séance ${s.num}`) }, 'Voir la trame'),
        fiches.map((f) => h('button', { class: 'chip', onclick: () => voir(Render.fiche(f, s, iso), f.titre) }, `Fiche « ${f.titre} »`))) : h('div', { class: 'note' }, 'La trame arrive bientôt.'));
  }

  /* Ma semaine : présence aux séances F-18, SEF et RPE remplis, jour par jour */
  function semaineCard(today) {
    const lundi = U.weekStart(today);
    const jours = [0, 1, 2, 3, 4, 5, 6].map((k) => U.addDays(lundi, k));
    const pole = Store.isPole(code);
    const prev = pole ? +Store.prevues(lundi) : 0;
    const seancesF18 = jours.filter((d) => Store.seance(d));
    const nbRpe = Store.nbRpeSemaine(code, lundi);
    const attendu = pole && prev ? prev : seancesF18.filter((d) => d <= today).length;
    const nbSef = jours.filter((d) => d <= today && Store.sef(code, d)).length;
    const passes = jours.filter((d) => d <= today).length;
    const barre = (n, tot, lab) => h('div', { class: 'wk-bar' }, h('div', { class: 'wk-bar-t' }, h('span', {}, lab), h('b', {}, `${n}/${tot || '-'}`)),
      h('div', { class: 'ib-track' }, h('span', { class: 'ib-fill', style: { width: `${tot ? Math.min(100, (n / tot) * 100) : 0}%`, background: n >= tot ? '#4DB848' : '#F7941D' } })));
    return h('div', { class: 'card' },
      h('div', { class: 'kicker' }, `MA SEMAINE · DU ${U.fmtDM(lundi)} AU ${U.fmtDM(U.addDays(lundi, 6))}`),
      barre(nbSef, passes, 'États de forme remplis'),
      barre(nbRpe, attendu, pole && prev ? `RPE remplis (${prev} séances prévues)` : 'RPE des séances F-18'),
      h('div', { class: 'wk-days' }, jours.map((d) => {
        const sF = Store.seance(d), p = sF ? Store.presence(code, d) : null, futur = d > today;
        const lib = U.JOURS[U.parse(d).getDay()].slice(0, 3) + '. ' + U.parse(d).getDate();
        return h('div', { class: 'wk-day' + (d === today ? ' today' : '') },
          h('span', { class: 'wk-d' }, lib),
          h('span', { class: 'wk-s' }, sF ? `F-18 · S${sF.num}` : ''),
          h('span', { class: 'wk-p' }, !sF ? '' : p ? h('button', { class: 'pres-tag ' + p.statut, onclick: () => presenceForm(d, p.statut) }, p.statut === 'present' ? 'Présente' : p.statut === 'absent' ? 'Absente' : 'Retard')
            : d < today ? h('span', { class: 'muted' }, '-') : h('span', { class: 'wk-quick' },
              h('button', { class: 'mini-p present', title: 'Présente', onclick: () => { Store.savePresence({ code, date: d, statut: 'present' }); home(); } }, 'P'),
              h('button', { class: 'mini-p absent', title: 'Absente', onclick: () => presenceForm(d, 'absent') }, 'A'),
              h('button', { class: 'mini-p retard', title: 'En retard', onclick: () => presenceForm(d, 'retard') }, 'R'))),
          h('span', { class: 'wk-c' }, futur ? '' : Store.sef(code, d) ? h('span', { class: 'ok-dot', title: 'SEF rempli' }, 'SEF') : h('span', { class: 'ko-dot', title: 'SEF manquant' }, 'SEF')),
          h('span', { class: 'wk-c' }, futur ? '' : `${Store.rpesJour(code, d).length} RPE`));
      })),
      h('div', { class: 'note' }, 'Réponds à la présence de toute la semaine d\'un coup : P présente, A absente, R en retard.'),
      h('button', { class: 'link', onclick: ouvrirCalendrier }, 'Ouvrir mon calendrier'));
  }

  /* Ajouter l'appli à l'écran d'accueil : guide iPhone ou Android, une fois */
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
  function installBanner() {
    const installee = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (installee || localStorage.getItem('srr-f18-install-vu')) return null;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const fermer = () => { localStorage.setItem('srr-f18-install-vu', '1'); home(); };
    return h('div', { class: 'card install' },
      h('div', { class: 'kicker red' }, "AJOUTE L'APPLI À TON ÉCRAN D'ACCUEIL"),
      h('div', { class: 'meta' }, ios
        ? 'Dans Safari : touche le bouton Partager (carré avec une flèche), puis « Sur l\'écran d\'accueil ». Si le lien s\'est ouvert dans WhatsApp, ouvre-le d\'abord dans Safari.'
        : 'Dans Chrome : menu ⋮ puis « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».'),
      h('div', { class: 'row gap' },
        installPrompt ? h('button', { class: 'btn red small', onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; fermer(); } }, 'Installer') : null,
        h('button', { class: 'btn ghost small', onclick: fermer }, "C'est fait")));
  }

  /* ---------- Présence : présente, absente ou en retard, avec la raison ---------- */
  function presenceForm(iso, statutInit, back = home) {
    const old = Store.presence(code, iso);
    const v = old && old.statut === statutInit ? Object.assign({}, old) : { code, date: iso, statut: statutInit, motif: null, detail: '', minutes: null };
    const box = h('div');
    const send = h('button', { class: 'btn red full big-btn', onclick: valider }, 'Envoyer');
    const maj = () => { send.disabled = v.statut !== 'present' && !(v.motif && v.detail.trim().length >= 3 && (v.statut !== 'retard' || v.minutes)); };
    const chips = (list, key, cur) => h('div', { class: 'chips-wrap' }, list.map((m) => h('button', {
      class: 'chip' + (cur === m ? ' on' : ''), onclick: () => { v[key] = m; draw(); },
    }, key === 'minutes' ? `${m} min` : m)));
    function draw() {
      U.clear(box);
      segs.forEach((b) => b.classList.toggle('on', b.dataset.v === v.statut));
      if (v.statut === 'absent') {
        box.append(h('div', { class: 'q-t sm' }, 'Pourquoi es-tu absente ?'), chips(Store.MOTIFS_ABS, 'motif', v.motif));
      } else if (v.statut === 'retard') {
        box.append(h('div', { class: 'q-t sm' }, 'Pourquoi seras-tu en retard ?'), chips(Store.MOTIFS_RET, 'motif', v.motif),
          h('div', { class: 'q-t sm' }, 'Combien de retard ?'), chips([10, 20, 30, 45], 'minutes', v.minutes));
      }
      if (v.statut !== 'present') {
        const ta = h('textarea', { class: 'input', rows: 3, placeholder: 'Explique en quelques mots (obligatoire)', value: v.detail || '' });
        ta.addEventListener('input', () => { v.detail = ta.value; maj(); });
        box.append(h('div', { class: 'q-t sm' }, 'Explique'), ta);
      }
      maj();
    }
    const segs = [['present', 'Présente'], ['absent', 'Absente'], ['retard', 'En retard']].map(([k, l]) => {
      const b = h('button', { class: 'seg', onclick: () => { v.statut = k; v.motif = null; v.minutes = null; draw(); } }, l);
      b.dataset.v = k; return b;
    });
    function valider() {
      const e = { code, date: iso, statut: v.statut };
      if (v.statut !== 'present') Object.assign(e, { motif: v.motif, detail: v.detail.trim() });
      if (v.statut === 'retard') e.minutes = v.minutes;
      Store.savePresence(e);
      U.toast('Merci, le staff est prévenu');
      back();
    }
    shell(ongletDe(back),
      h('button', { class: 'back', onclick: back }, '← Retour'),
      h('h1', { class: 'h-page' }, 'Ma présence'),
      h('div', { class: 'meta' }, `Séance F-18 du ${U.fmtLong(iso)}`),
      h('div', { class: 'segs' }, segs), box, send);
    draw();
  }

  /* Carte du corps : zones touchées et intensité de la douleur */
  function bodyMap(douleur, onChange) {
    const box = h('div', { class: 'douleur-box' });
    const draw = () => {
      U.clear(box);
      const fig = (vue, ox) => SHAPES.map(([part, t, a, b, c, d, rx, side]) => {
        const id = zoneId(part, side, vue);
        const fill = douleur.zones.includes(id) ? '#E21F26' : '#D3CFC8';
        return t === 'c'
          ? `<circle cx="${ox + a}" cy="${b + 14}" r="${c}" fill="${fill}" data-z="${id}"/>`
          : `<rect x="${ox + a}" y="${b + 14}" width="${c}" height="${d}" rx="${rx}" fill="${fill}" data-z="${id}"/>`;
      }).join('');
      const wrapSvg = h('div', { html: `<svg viewBox="0 0 300 300" class="body-map">
        <text x="80" y="12" text-anchor="middle" font-size="12" font-weight="700" fill="#141414">DE FACE</text>
        <text x="220" y="12" text-anchor="middle" font-size="12" font-weight="700" fill="#141414">DE DOS</text>
        ${fig('face', 20)}${fig('dos', 160)}
        <text x="34" y="296" font-size="11" fill="#6B6862">droite</text><text x="126" y="296" text-anchor="end" font-size="11" fill="#6B6862">gauche</text>
        <text x="174" y="296" font-size="11" fill="#6B6862">gauche</text><text x="266" y="296" text-anchor="end" font-size="11" fill="#6B6862">droite</text>
      </svg>` });
      wrapSvg.addEventListener('click', (e) => {
        const z = e.target.getAttribute && e.target.getAttribute('data-z');
        if (!z) return;
        douleur.zones = douleur.zones.includes(z) ? douleur.zones.filter((x) => x !== z) : douleur.zones.concat(z);
        draw(); onChange();
      });
      box.append(wrapSvg,
        h('div', { class: 'zones' }, douleur.zones.length ? douleur.zones.map((z) => h('span', { class: 'chip on' }, zoneLabel(z))) : h('span', { class: 'note' }, 'Touche la zone sur la silhouette.')),
        h('div', { class: 'q-t sm' }, 'Intensité de la douleur'),
        h('div', { class: 'scale ten' }, Array.from({ length: 10 }, (_, k) => k + 1).map((n) => h('button', {
          class: 'sc-btn' + (douleur.intensite === n ? ' on dark' : ''), onclick: () => { douleur.intensite = n; draw(); onChange(); },
        }, n))),
        h('div', { class: 'scale-ends' }, h('span', {}, 'Légère'), h('span', {}, 'Insupportable')));
    };
    draw();
    return box;
  }

  /* ---------- État de forme, une question par écran : on touche, ça avance tout seul ---------- */
  function sefForm(iso) {
    const old = Store.sef(code, iso);
    const val = old ? JSON.parse(JSON.stringify(old)) : { code, date: iso, douleur: null };
    const douleur = val.douleur || { zones: [], intensite: null };
    let aDouleur = old ? !!old.douleur : null;
    let step = old ? ITEMS.length + 1 : 0, retourRecap = !!old;
    const N = ITEMS.length + 2, RECAP = ITEMS.length + 1;
    const box = h('div', { class: 'stepper' });
    const suivant = () => { step = retourRecap ? RECAP : step + 1; draw(); };

    function draw() {
      U.clear(box);
      window.scrollTo(0, 0);
      box.append(
        h('div', { class: 'step-head' },
          h('button', { class: 'back', onclick: () => {
            if (step === RECAP || (step === 0 && !retourRecap)) { home(); return; }
            step = retourRecap ? RECAP : step - 1; draw();
          } }, '← Retour'),
          h('span', { class: 'muted' }, `${Math.min(step + 1, N)} / ${N}`)),
        h('div', { class: 'step-prog' }, h('span', { style: { width: `${Math.round(((step + 1) / N) * 100)}%` } })));
      if (step < ITEMS.length) {
        const it = ITEMS[step];
        box.append(h('div', { class: 'kicker' }, `MON ÉTAT DE FORME · ${U.fmtLong(iso).toUpperCase()}`), h('h1', { class: 'h-page' }, it.q),
          h('div', { class: 'big-scale' }, [5, 4, 3, 2, 1].map((n) => h('button', {
            class: 'bs-row' + (val[it.k] === n ? ' on' : ''), style: { '--c': SCALE[n - 1] },
            onclick: (e) => { val[it.k] = n; e.currentTarget.classList.add('on'); setTimeout(suivant, 180); },
          }, h('span', { class: 'bs-n' }, n), h('span', { class: 'bs-l' }, it.l[n - 1])))));
      } else if (step === ITEMS.length) {
        const next = h('button', { class: 'btn red full big-btn', disabled: !(douleur.zones.length && douleur.intensite), onclick: () => { suivant(); } }, 'Suivant');
        box.append(h('div', { class: 'kicker' }, 'MON ÉTAT DE FORME'), h('h1', { class: 'h-page' }, 'As-tu une douleur ?'),
          h('div', { class: 'pres-btns two' },
            h('button', { class: 'btn pres present' + (aDouleur === false ? ' sel' : ''), onclick: () => { aDouleur = false; suivant(); } }, 'Non'),
            h('button', { class: 'btn pres absent' + (aDouleur ? ' sel' : ''), onclick: () => { aDouleur = true; draw(); } }, 'Oui')));
        if (aDouleur) box.append(bodyMap(douleur, () => { next.disabled = !(douleur.zones.length && douleur.intensite); }), next);
      } else {
        retourRecap = true;
        const sc = ITEMS.reduce((t, it) => t + (+val[it.k] || 0), 0);
        box.append(h('div', { class: 'kicker' }, 'MON ÉTAT DE FORME'), h('h1', { class: 'h-page' }, 'Récapitulatif'),
          h('div', { class: 'recap-score', style: { background: U.sefColor(sc) } }, `${sc}/25`),
          h('div', { class: 'card' }, ITEMS.map((it, k) => h('button', { class: 'recap-row', onclick: () => { step = k; draw(); } },
            h('span', { class: 'b' }, it.q), h('span', { class: 'recap-v', style: { background: SCALE[val[it.k] - 1] } }, `${val[it.k]} · ${it.l[val[it.k] - 1]}`), h('span', { class: 'muted' }, 'modifier'))),
          h('button', { class: 'recap-row', onclick: () => { step = ITEMS.length; draw(); } },
            h('span', { class: 'b' }, 'Douleur'), h('span', {}, aDouleur ? `${douleur.zones.map(zoneLabel).join(', ')} · ${douleur.intensite}/10` : 'Aucune'), h('span', { class: 'muted' }, 'modifier'))),
          h('button', { class: 'btn red full big-btn', onclick: valider }, 'Envoyer'));
      }
    }
    function valider() {
      val.douleur = aDouleur ? { zones: douleur.zones, intensite: douleur.intensite } : null;
      Store.saveSEF(val);
      const sc = Store.sefScore(val);
      shell('home', h('div', { class: 'done' },
        h('div', { class: 'done-score', style: { background: U.sefColor(sc) } }, `${sc}/25`),
        h('div', { class: 'big' }, 'Merci, c\'est envoyé.'),
        h('div', { class: 'meta' }, val.douleur ? 'Le staff verra ta douleur avant la séance.' : 'Bonne journée !'),
        h('button', { class: 'btn full', onclick: home }, "Retour à l'accueil")));
    }
    shell('home', box);
    draw();
  }

  /* ---------- Ajouter une séance (RPE) : club F-18, pôle, section, match, muscu ---------- */
  function seanceForm(iso, old, back = home) {
    const sF = Store.seance(iso);
    const v = old ? Object.assign({}, old) : { code, date: iso, contexte: sF && !Store.rpeClub(code, iso) ? 'club' : null, duree: null, rpe: null };
    // la durée prévue de la séance F-18 ne vient de la trame qu'une fois la séance publiée
    if (!old && v.contexte === 'club' && Store.publiee(sF)) v.duree = Store.duree(sF) || null;
    const box = h('div');
    const send = h('button', { class: 'btn red full big-btn', onclick: valider }, 'Envoyer');
    const maj = () => { send.disabled = !(v.contexte && v.duree && v.rpe != null); };
    function draw() {
      U.clear(box);
      const s = Store.publiee(sF) ? sF : null;
      box.append(h('div', { class: 'q-t' }, 'Quelle séance ?'),
        h('div', { class: 'chips-wrap' }, Store.CONTEXTES.map((c) => h('button', { class: 'chip big' + (v.contexte === c.id ? ' on' : ''), onclick: () => {
          v.contexte = c.id; if (c.id === 'club' && s && !v.duree) v.duree = Store.duree(s) || null; draw();
        } }, c.label))));
      if (v.contexte === 'club' && s) box.append(h('div', { class: 'note' }, `Séance ${s.num} · ${s.titre} · ${U.fmtDuree(Store.duree(s))} prévues`));
      const dur = h('input', { class: 'input num-big', type: 'number', inputmode: 'numeric', min: 5, max: 300, placeholder: 'min', value: v.duree || '' });
      dur.addEventListener('input', () => { v.duree = +dur.value || null; maj(); });
      box.append(h('div', { class: 'q-t' }, 'Combien de temps ?'),
        h('div', { class: 'chips-wrap' }, [30, 45, 60, 75, 90, 105, 120].map((m) => h('button', { class: 'chip' + (v.duree === m ? ' on' : ''), onclick: () => { v.duree = m; draw(); } }, `${m} min`)), dur));
      box.append(h('div', { class: 'q-t' }, 'Comment as-tu trouvé la séance ?'),
        h('div', { class: 'rpe-list' }, RPE.map(([n, l]) => h('button', {
          class: 'rpe-row' + (v.rpe === n ? ' on' : ''), style: { '--c': RPE_COL[n] }, onclick: () => { v.rpe = n; draw(); },
        }, h('span', { class: 'rpe-n' }, n), h('span', { class: 'rpe-l' }, l)))));
      maj();
    }
    function valider() {
      const e = Store.saveRPE({ id: v.id, code, date: iso, contexte: v.contexte, duree: v.duree, rpe: v.rpe });
      shell(ongletDe(back), h('div', { class: 'done' },
        h('div', { class: 'done-score', style: { background: RPE_COL[e.rpe], color: e.rpe >= 8 ? '#fff' : '#141414' } }, `${e.rpe}/10`),
        h('div', { class: 'big' }, 'Merci, c\'est envoyé.'),
        h('div', { class: 'meta' }, `${Store.contexte(e.contexte)} · charge : ${Store.charge(e)} UA (${e.rpe} × ${e.duree} min).`),
        h('button', { class: 'btn full', onclick: back }, libRetour(back))));
    }
    shell(ongletDe(back),
      h('button', { class: 'back', onclick: back }, '← Retour'),
      h('h1', { class: 'h-page' }, old ? 'Modifier la séance' : 'Ajouter une séance'),
      h('div', { class: 'meta' }, `Séance du ${U.fmtLong(iso)}`),
      box, send,
      old ? h('button', { class: 'btn ghost full', onclick: async () => { if (await U.confirmer('Supprimer cette séance ?')) { Store.deleteRPE(old.id); back(); } } }, 'Supprimer') : null);
    draw();
  }

  /* ---------- Calendrier (v0.8) : les séances F-18 avec la présence, et les séances que la joueuse ajoute
     elle-même (type, durée, RPE). Elle n'ajoute que des séances faites : le jour même ou avant. ---------- */
  let calMois = null, calJour = null;
  function ouvrirCalendrier() { calJour = Store.today(); calMois = null; calendrier(); }
  function calendrier() {
    const today = Store.today();
    if (!calJour) calJour = today;
    if (!calMois) calMois = calJour.slice(0, 8) + '01';
    const d0 = U.parse(calMois);
    const jours = [];
    for (let k = 0, s = U.weekStart(calMois); k < 42; k++) jours.push(U.addDays(s, k));
    while (jours.length > 35 && jours[35].slice(5, 7) !== calMois.slice(5, 7)) jours.splice(35);
    const changerMois = (n) => { const d = U.parse(calMois); d.setMonth(d.getMonth() + n); calMois = U.iso(d).slice(0, 8) + '01'; calendrier(); };
    const choisir = (d) => { calJour = d; if (d.slice(0, 7) !== calMois.slice(0, 7)) calMois = d.slice(0, 8) + '01'; calendrier(); };

    const grille = h('div', { class: 'jc-grid' },
      ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => h('div', { class: 'jc-dow' }, j)),
      jours.map((d) => {
        const sF = Store.seance(d), p = sF ? Store.presence(code, d) : null, n = Store.rpesJour(code, d).length;
        const etat = !sF ? '' : p ? p.statut : d < today ? 'nr' : 'todo';
        const titre = [sF ? `Séance F-18${p ? ' · ' + (p.statut === 'present' ? 'présente' : p.statut === 'absent' ? 'absente' : 'en retard') : ''}` : '', n ? `${n} séance${n > 1 ? 's' : ''} avec RPE` : ''].filter(Boolean).join(' · ');
        return h('button', {
          class: 'jc-day' + (d.slice(5, 7) !== calMois.slice(5, 7) ? ' out' : '') + (d === today ? ' today' : '') + (d === calJour ? ' sel' : ''),
          title: titre || null, onclick: () => choisir(d),
        }, h('span', { class: 'jc-n' }, U.parse(d).getDate()),
        h('span', { class: 'jc-marks' },
          sF ? h('span', { class: 'jc-f18 ' + etat }, 'F18') : null,
          Array.from({ length: Math.min(n, 3) }, () => h('i', { class: 'jc-dot' })),
          n > 3 ? h('span', { class: 'jc-plus' }, '+') : null));
      }));

    shell('cal',
      h('div', { class: 'jc-head' },
        h('button', { class: 'icon-btn', 'aria-label': 'Mois précédent', onclick: () => changerMois(-1) }, '‹'),
        h('div', { class: 'jc-mois' }, `${U.MOIS[d0.getMonth()].charAt(0).toUpperCase() + U.MOIS[d0.getMonth()].slice(1)} ${d0.getFullYear()}`),
        h('button', { class: 'icon-btn', 'aria-label': 'Mois suivant', onclick: () => changerMois(1) }, '›')),
      grille,
      h('div', { class: 'jc-leg' },
        h('span', {}, h('span', { class: 'jc-f18 todo' }, 'F18'), ' séance F-18 à répondre'),
        h('span', {}, h('span', { class: 'jc-f18 present' }, 'F18'), ' présente'),
        h('span', {}, h('span', { class: 'jc-f18 retard' }, 'F18'), ' en retard'),
        h('span', {}, h('span', { class: 'jc-f18 absent' }, 'F18'), ' absente'),
        h('span', {}, h('i', { class: 'jc-dot' }), ' une séance avec RPE')),
      calJour !== today ? h('button', { class: 'link', onclick: () => choisir(today) }, "Revenir à aujourd'hui") : null,
      jourDetail(calJour, today));
  }

  /* Détail du jour choisi : la séance F-18 (trame si publiée), la présence, puis les séances de la joueuse */
  function jourDetail(d, today) {
    const sF = Store.seance(d), lst = Store.rpesJour(code, d), futur = d > today;
    const p = sF ? Store.presence(code, d) : null;
    const libJour = U.fmtLong(d);
    const out = [h('div', { class: 'jc-day-t' }, libJour.charAt(0).toUpperCase() + libJour.slice(1) + (d === today ? " · aujourd'hui" : ''))];
    if (sF) out.push(seanceCard(d, sF, d === today), presenceCard(d, calendrier));
    // rappel seulement le lendemain et après : le jour même, la séance n'a peut-être pas encore eu lieu
    const manqueClub = sF && d < today && Store.publiee(sF) && (!p || p.statut !== 'absent') && !Store.rpeClub(code, d);
    out.push(h('div', { class: 'card' },
      h('div', { class: 'row-between' },
        h('div', { class: 'kicker' }, 'MES SÉANCES DU JOUR (RPE)'),
        lst.length ? h('span', { class: 'muted b' }, `${Store.chargeJour(code, d)} UA`) : null),
      lst.length ? lst.map((e) => h('div', { class: 'list-row s4' },
        h('span', { class: 'b' }, Store.contexte(e.contexte)),
        h('span', { class: 'pill-rpe', style: { background: RPE_COL[e.rpe], color: e.rpe >= 8 ? '#fff' : '#141414' } }, `RPE ${e.rpe}`),
        h('span', { class: 'muted' }, `${e.duree} min · ${Store.charge(e)} UA`),
        h('button', { class: 'link', onclick: () => seanceForm(d, e, calendrier) }, 'modifier')))
        : h('div', { class: 'meta' }, futur ? 'Rien pour l\'instant.' : 'Aucune séance notée ce jour-là.'),
      manqueClub ? h('div', { class: 'note warn' }, "Il manque ton RPE de la séance F-18.") : null,
      futur ? h('div', { class: 'note' }, 'Tu pourras ajouter ta séance le jour même ou après, avec son RPE.')
        : h('button', { class: 'btn red full', onclick: () => seanceForm(d, null, calendrier) }, '+ Ajouter une séance')));
    return out;
  }

  /* ---------- Courbes ---------- */
  function courbes(tabInit) {
    let tab = typeof tabInit === 'string' ? tabInit : 'forme';
    const sefs = Store.sefOf(code);
    const rpes = Store.rpeOf(code);
    const body = h('div');
    const segF = h('button', { class: 'seg', onclick: () => { tab = 'forme'; draw(); } }, 'Forme');
    const segC = h('button', { class: 'seg', onclick: () => { tab = 'charge'; draw(); } }, 'Charge');

    function draw() {
      segF.classList.toggle('on', tab === 'forme'); segC.classList.toggle('on', tab === 'charge');
      U.clear(body);
      if (tab === 'forme') {
        const pts = sefs.slice(-16).map((e) => ({ date: e.date, y: Store.sefScore(e) }));
        const avg = sefs.length ? sefs.reduce((t, e) => t + Store.sefScore(e), 0) / sefs.length : null;
        const last = sefs[sefs.length - 1];
        body.append(...[
          h('div', { class: 'card' }, h('div', { class: 'kicker' }, 'MON ÉTAT DE FORME SUR 25'),
            h('div', { html: Charts.line({ points: pts, min: 5, max: 25, avg, ticks: [5, 10, 15, 20, 25], colorOf: U.sefColor }) })),
          last ? h('div', { class: 'card' },
            h('div', { class: 'kicker' }, `DERNIER SEF · ${U.fmtLong(last.date).toUpperCase()}`),
            ITEMS.map((it) => h('div', { class: 'item-bar' },
              h('span', { class: 'ib-l' }, it.q),
              h('span', { class: 'ib-track' }, h('span', { class: 'ib-fill', style: { width: `${last[it.k] * 20}%`, background: SCALE[last[it.k] - 1] } })),
              h('span', { class: 'ib-v' }, it.l[last[it.k] - 1]))),
            last.douleur ? h('div', { class: 'note warn' }, `Douleur : ${last.douleur.zones.map(zoneLabel).join(', ')} (${last.douleur.intensite}/10)`) : null) : null].filter(Boolean));
      } else {
        const today = Store.today();
        const weeks = [];
        for (let k = 7; k >= 0; k--) weeks.push(U.addDays(U.weekStart(today), -7 * k));
        const items = weeks.map((w) => {
          const tot = rpes.filter((e) => U.weekStart(e.date) === w).reduce((t, e) => t + Store.charge(e), 0);
          return { label: U.fmtDM(w), y: tot, color: '#141414' };
        });
        body.append(
          h('div', { class: 'card' }, h('div', { class: 'kicker' }, 'MA CHARGE PAR SEMAINE (RPE × MINUTES)'),
            h('div', { html: Charts.bars({ items }) })),
          h('div', { class: 'card' }, h('div', { class: 'kicker' }, 'MES DERNIÈRES SÉANCES (TOUTES)'),
            rpes.slice(-8).reverse().map((e) => h('div', { class: 'list-row' },
              h('span', {}, `${U.fmtDay(e.date)} · ${Store.contexte(e.contexte)}`),
              h('span', { class: 'pill-rpe', style: { background: RPE_COL[e.rpe], color: e.rpe >= 8 ? '#fff' : '#141414' } }, `RPE ${e.rpe}`),
              h('span', { class: 'muted' }, `${e.duree} min`),
              h('b', {}, `${Store.charge(e)} UA`)))));
      }
    }
    shell('courbes', h('h1', { class: 'h-page' }, 'Mes courbes'), h('div', { class: 'segs' }, segF, segC), body);
    draw();
  }

  window.Joueuse = {
    zoneLabel,
    async mount(el, tok) {
      root = el; token = tok;
      const ecran = (t) => U.clear(root).append(h('div', { class: 'lock' }, h('img', { src: 'logo-srr.jpg', class: 'lock-logo', alt: '' }), h('div', { class: 'pin-msg' }, t)));
      if (Store.enLigne()) {
        ecran('Chargement…');
        try { code = (await Store.chargerJoueuse(tok)).code; } catch (e) {
          if (e.message === 'Lien inconnu' && window.F18Accueil) { window.F18Accueil("Ce lien ne marche plus : il a peut-être été remplacé. Colle le dernier lien que le staff t'a envoyé."); return; }
          ecran(e.message === 'Lien inconnu' ? "Ce lien n'est pas valide. Demande ton lien au staff." : 'Pas de réseau pour ce premier chargement. Réessaie quand ça capte.');
          return;
        }
        home();
        return;
      }
      if (!Store.joueuseByToken(tok)) { ecran("Ce lien n'est pas valide. Demande ton lien au staff."); return; }
      code = Store.joueuseByToken(tok).code;
      home();
    },
  };
})();
