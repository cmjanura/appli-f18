/* Données de démonstration : staff, joueuses codées (aucun nom), séances, fiches, bibliothèque de situations,
   planification réelle (Excel du staff), SEF et RPE fictifs.
   La séance 22 (26/11/2026) et la fiche « Finir sens » reprennent les trames Canva du staff. */
(function () {
  function rng(seed) { // mulberry32 : aléatoire reproductible
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const STAFF = [
    { id: 'MT', nom: 'Matthieu', couleur: '#141414' },
    { id: 'AN', nom: 'AN', couleur: '#E21F26' },
    { id: 'BE', nom: 'BE', couleur: '#1F5FD1' },
    { id: 'MV', nom: 'MV', couleur: '#7B4FB8' },
    { id: 'JA', nom: 'JA', couleur: '#0F8A5F' },
    { id: 'CA', nom: 'CA', couleur: '#C2410C' },
    { id: 'AT', nom: 'AT', couleur: '#475569' },
    { id: 'VI', nom: 'VI', couleur: '#0E7490' },
  ];

  const st = (...pairs) => pairs.map(([id, role]) => ({ id, role }));
  const lane = (titre, course, combat, staff, ficheId) => ({ id: U.uid(), titre, course, combat, staff: staff || [], ficheId: ficheId || null });
  const bloc = (format, duree, eau, lanes) => ({ id: U.uid(), format, duree, eau, lanes });

  /* Bibliothèque : situations prêtes à poser dans une séance */
  const B = (nom, format, duree, lanes, source, ficheId) => ({ id: 'b-' + U.uid(), nom, format, duree, eau: 0, lanes, source, ficheId: ficheId || null });
  const L = (titre, course, combat) => ({ titre, course, combat });
  const FG = (nom, detail, duree, course, combat) => B(nom, 'fitness', duree, [L(`Fitness game : ${nom}\n${detail}`, course, combat)], 'Fitness games');
  const BIBLIO = [
    B('Échauffement ballon', 'skills', 15, [L('Échauffement ballon : passes en mouvement', 1, 1)], 'Base'),
    B('Skills passes cellule UNAN', 'skills', 10, [L("Skills passes cellule d'action UNAN → focus identification et +", 1, 1)], 'Staff'),
    B('Skills plaquage niveau 2', 'skills', 10, [L('Skills plaquage : blocage haut du corps, sous le ballon', 1, 2)], 'Base'),
    B('Touche à 5 + passes haute vitesse', 'separe', 15, [L('Avants : touche à 5 en opposition', 2, 2), L("3/4 : 2' passe à haute vitesse dans la course\n3' 4c2 petit périmètre\n10' 3c2 +1 (5' av, 5' ap)", 2, 2)], 'Staff'),
    B('Mêlée + lancements Vmax', 'separe', 15, [L('Avants : mêlée, triangle offensif et 8c8', 3, 4), L("3/4 : 10' lancements Vmax (2 à 3 par lancement)", 3, 3)], 'Staff'),
    B('Circulation depuis touche et mêlée', 'collectif', 20, [L("Améliorer la circulation offensive et l'identification depuis touche et mêlée (priorité « J'ai porteuse, j'ai -, j'ai + » avant les 3/4)", 2, 2)], 'Staff'),
    B('Jeu au contact : viser les poches', 'reduit', 10, [L('Jeu au contact : être capable de viser les poches', 3, 4)], 'Staff'),
    B('Zone de marque depuis lancement', 'collectif', 15, [L('Zone de marque depuis lancement → sortie de camp (règle) + sprint aux 40 m (chasse)', 3, 2)], 'Staff'),
    B('Finir sens', 'collectif', 15, [L('Finir sens : cellule DAO, impulser une dynamique', 3, 2)], 'Staff', 'f-finir-sens'),
    B('Jeu réduit 5c5', 'reduit', 10, [L('Jeu réduit 5c5 sur 22 m', 3, 2)], 'Base'),
    B('Défense en poursuite', 'reduit', 10, [L('Défense en poursuite à toucher, on l\'annonce', 3, 1)], 'Base'),
    B('Duel 1c1 plaquage', 'duel', 10, [L('Duel 1c1 : plaquage aux jambes dans un couloir de 5 m', 3, 3)], 'Base'),
    B('Rucks 2c1', 'duel', 10, [L('Rucks 2c1 : libération rapide', 2, 3)], 'Base'),
    B('Semi-collectif 8c8', 'semi', 15, [L('Semi-collectif 8c8 : lancement et 2 temps de jeu', 2, 2)], 'Base'),
    B('Opposition raisonnée 15c15', 'collectif', 20, [L('Opposition raisonnée 15c15', 2, 2)], 'Base'),
    B('Vidéo : retour sur le match', 'video', 15, [L('Vidéo : retour sur le match, 3 séquences clés', 1, 1)], 'Base'),
    FG('Ultimate', "3 à 4 × 3' à 4'30, récup 1' à 1'30", 15, 3, 1),
    FG('Jeu des portes', "3 à 4 × 3' à 4'30, toucher 2 mains", 15, 3, 1),
    FG('4c4 à 8c8 + 2 jokers', "3 × 1'30 à 3', récup 1', à plaquer", 10, 3, 3),
    FG('Australien classique', "8c8, 3 à 5 × 1'30 à 2'45, récup 1'15", 12, 3, 1),
    FG('Toucher à 4 mains', "6c6 + 2 jokers, 3 à 5 × 1'30 à 2'30", 12, 3, 1),
    FG('Japan touch', "8c8, défense en 2 groupes de 4", 12, 3, 1),
    FG('8 contre 5 vitesse', "3 à 5 × 1'30 à 2'30, récup 1'15", 12, 4, 1),
    FG('Toucher 0 / 50-22', "6c6 max, 3 à 5 × 1'30 à 2'30", 12, 3, 1),
    FG('7 contre 4 (baby-foot)', "4 × 1'30, récup 1'15", 10, 4, 1),
    FG('Australien aménagé', "8c8, 4 × 1'30, récup 1'15", 10, 4, 1),
    FG('Australien miniature', "5c5, 4 × 1'30, récup 1'15", 10, 4, 1),
  ];

  const SEANCE_22 = {
    titre: 'Améliorer la circulation offensive depuis touche et mêlée',
    motDuJour: 'Exigence',
    effectif: { sc: 2 },
    terrain: [
      { id: 'z1', bloc: 1, x: 0.06, y: 0.07, w: 0.88, h: 0.26 },
      { id: 'z2', bloc: 2, x: 0.06, y: 0.38, w: 0.42, h: 0.24 },
      { id: 'z3', bloc: 2, x: 0.52, y: 0.38, w: 0.42, h: 0.24 },
      { id: 'z4', bloc: 3, x: 0.06, y: 0.66, w: 0.88, h: 0.27 },
    ],
    blocs: [
      bloc('skills', 10, 1, [lane("Skills passes cellule d'action UNAN → focus identification et +", 1, 1, st(['AT', 'Anime'], ['MT', 'Feedback']))]),
      bloc('separe', 15, 0, [
        lane('Avants : touche à 5 en opposition', 2, 2, st(['AN', 'Anime'], ['BE', 'Feedback'])),
        lane("3/4 : 2' passe à haute vitesse dans la course\n3' 4c2 petit périmètre\n10' 3c2 +1 (5' av, 5' ap)", 2, 2, st(['MT', 'Anime'], ['VI', 'Chrono'])),
      ]),
      bloc('collectif', 20, 1, [lane("Améliorer la circulation offensive et l'identification depuis touche et mêlée (priorité « J'ai porteuse, j'ai -, j'ai + » avant les 3/4)", 2, 2, st(['VI', 'Anime'], ['AN', 'Arbitre'], ['BE', 'Feedback']))]),
      bloc('reduit', 10, 1, [lane('Jeu au contact : être capable de viser les poches', 3, 4, st(['MT', 'Anime'], ['BE', 'Arbitre']))]),
      bloc('separe', 15, 2, [
        lane('Avants : mêlée, triangle offensif et 8c8', 3, 4, st(['AN', 'Anime'], ['BE', 'Feedback'])),
        lane("3/4 : 10' lancements Vmax (2 à 3 par lancement)", 3, 3, st(['MT', 'Chrono'], ['VI', 'Anime'])),
      ]),
      bloc('collectif', 15, 0, [lane('Zone de marque depuis lancement → sortie de camp (règle) + sprint aux 40 m (chasse)', 3, 2, st(['AN', 'Anime'], ['BE', 'Arbitre']))]),
    ],
  };

  const FICHE_FINIR_SENS = {
    id: 'f-finir-sens',
    titre: 'Finir sens',
    lancement: 'DAO',
    consignes: "Partir d'une cellule DAO avec ruck au niveau du second poteau… impulser une dynamique en délestant Molène.",
    evolutions: "Alterner le gain de terrain (adapter s'il y a de l'avancée ou du recul).",
    comportements: "Attaque :\n1. Vite recharger et identifier les espaces et le rapport de force.\n2. Retrouver les principes de mardi.",
    rotation: "10 à 15'",
    roleStaff: 'Être précis dans les attendus.\nMoins guider.',
    schema: {
      items: [
        { t: 'att', x: 0.86, y: 0.24, label: '10' },
        { t: 'ballon', x: 0.86, y: 0.12 },
        { t: 'att', x: 0.47, y: 0.33 },
        { t: 'att', x: 0.53, y: 0.33, label: 'DAO' },
        { t: 'ballon', x: 0.49, y: 0.20 },
        { t: 'att', x: 0.26, y: 0.58, label: '1re porteuse' },
        { t: 'att', x: 0.04, y: 0.58 },
        { t: 'att', x: 0.11, y: 0.58 },
        { t: 'texte', x: 0.03, y: 0.82, label: 'Les 2 dernières vite s\'écarter' },
      ],
      fleches: [
        { k: 'passe', x1: 0.81, y1: 0.24, x2: 0.58, y2: 0.31 },
        { k: 'passe', x1: 0.44, y1: 0.38, x2: 0.29, y2: 0.52 },
      ],
    },
  };

  const TITRES = [
    'Défense : montée et connexion', 'Rucks : vitesse de libération', 'Conquête : touche et maul',
    'Contre-attaque sur jeu au pied', 'Jeu dans la ligne d\'avantage', 'Défense : remise en ligne',
    'Lancements de jeu en zone de marque', 'Mêlée et jeu groupé', 'Jeu au pied de pression',
  ];
  const PLUS = ['Bonne intensité sur le fitness game', 'Communication en défense', 'Respect des niveaux de combat', 'Transitions en trottinant respectées', 'Bonne identification des espaces'];
  const AXES = ['Plus de vitesse dans les rucks', 'Lecture du rapport de force', 'Rigueur sur les temps de récupération', 'Encore des « oui, mais »', 'Placement de la 2e ligne défensive'];
  const MOTS = ['Exigence', 'Connexion', 'Vitesse', 'Communication', 'Engagement', 'Lecture', 'Solidarité', 'Précision'];
  const DETAILS_ABS = { Blessure: 'Entorse à la cheville samedi, je vois le kiné mercredi.', Malade: 'Fièvre depuis hier soir.', 'Cours ou examen': 'Contrôle de maths en fin de journée.', 'Pôle ou section': 'Séance pôle décalée ce soir.', Transport: 'Pas de car ce soir.', Personnel: 'Rendez-vous médical prévu.', Autre: 'Raison familiale.' };

  function seed() {
    const R = rng(1826);
    const pick = (a) => a[Math.floor(R() * a.length)];
    const S = {
      v: 5,
      staffCode: '123456',
      demoDate: '2026-12-01',
      staff: STAFF,
      joueuses: [],
      seances: {},
      fiches: { [FICHE_FINIR_SENS.id]: FICHE_FINIR_SENS },
      bibliotheque: JSON.parse(JSON.stringify(BIBLIO)),
      planif: { entries: JSON.parse(JSON.stringify((window.PLANIF_2627 || {}).entries || [])), cibles: {}, prevues: {} },
      presences: [],
      sef: [],
      rpe: [],
    };

    // 24 joueuses codées J01 à J24 ; en démo, toutes ont le code 1234. Quelques-unes au Pôle Espoir, d'autres en section.
    const POLE = ['J03', 'J07', 'J11', 'J15', 'J18', 'J22'];
    const SECTION = ['J02', 'J05', 'J09', 'J13', 'J20'];
    const profils = [];
    for (let i = 1; i <= 24; i++) {
      const code = 'J' + String(i).padStart(2, '0');
      let token = '';
      for (let k = 0; k < 10; k++) token += 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(R() * 31)];
      S.joueuses.push({ code, token, pin: '1234', pole: POLE.includes(code) });
      profils.push({ code, base: 3.1 + R() * 1.1, assidue: 0.7 + R() * 0.28, dur: R() * 1.6 - 0.8, pole: POLE.includes(code), section: SECTION.includes(code) });
    }

    // Séances mardi et jeudi, du 15 septembre au 3 décembre 2026, construites depuis la bibliothèque
    const fromB = (b) => bloc(b.format, b.duree, 0, b.lanes.map((l) => lane(l.titre, l.course, l.combat,
      [[pick(STAFF).id, 'Anime'], [pick(STAFF).id, pick(['Feedback', 'Arbitre', 'Chrono'])]].filter((v, i, a) => a.findIndex((x) => x[0] === v[0]) === i).map(([id, role]) => ({ id, role })), b.ficheId)));
    let num = 0;
    for (let d = '2026-09-15'; d <= '2026-12-03'; d = U.addDays(d, 1)) {
      const wd = U.parse(d).getDay();
      if (wd !== 2 && wd !== 4) continue;
      num++;
      if (d === '2026-11-26') { S.seances[d] = Object.assign({ num }, JSON.parse(JSON.stringify(SEANCE_22))); continue; }
      const blocs = [fromB(BIBLIO[0])];
      const pool = BIBLIO.slice(1).filter((b) => b.nom !== 'Finir sens' && b.format !== 'video');
      const nb = 3 + Math.floor(R() * 3);
      for (let b = 0; b < nb; b++) blocs.push(fromB(pick(pool)));
      blocs.forEach((b, i) => { b.eau = i < blocs.length - 1 ? pick([0, 1, 1, 2]) : 0; });
      S.seances[d] = { num, titre: pick(TITRES), motDuJour: pick(MOTS), effectif: { sc: '' }, terrain: [], blocs };
    }
    const s24 = S.seances['2026-11-24'];
    s24.titre = 'Finir sens';
    s24.blocs[2] = fromB(BIBLIO.find((b) => b.nom === 'Finir sens'));
    s24.blocs[2].eau = 1;

    // sRPE cible et séances prévues par semaine, pour les joueuses du pôle
    cibles(S);

    // Comptes rendus de plusieurs coachs (sauf les deux dernières séances passées, pour l'essai)
    const passees = Object.keys(S.seances).sort().filter((d) => d < S.demoDate);
    passees.slice(0, -2).forEach((d) => {
      const crs = {};
      ['MT', 'AN', 'BE'].forEach((id) => { if (R() < 0.8) crs[id] = { objectif: R() < 0.72 ? 'oui' : 'non', plus: pick(PLUS) + '\n' + pick(PLUS), axes: pick(AXES) }; });
      S.seances[d].crs = crs;
    });

    // Présences aux séances F-18 passées et à celle du jour (réponses partielles)
    const presence = (code, date) => {
      const x = R();
      if (x < 0.08) { const motif = pick(Store.MOTIFS_ABS); return { code, date, statut: 'absent', motif, detail: DETAILS_ABS[motif] }; }
      if (x < 0.14) return { code, date, statut: 'retard', motif: pick(Store.MOTIFS_RET), detail: 'Je préviens le coach en arrivant.', minutes: pick([10, 20, 30]) };
      return { code, date, statut: 'present' };
    };
    passees.forEach((d) => profils.forEach((p) => S.presences.push(presence(p.code, d))));
    profils.forEach((p) => { if (R() < 0.6) S.presences.push(presence(p.code, S.demoDate)); });

    // SEF tous les jours ; RPE de toutes les séances (club, pôle, section, match)
    const ZONES = ['genou_g', 'cheville_pied_d', 'ischio_d', 'epaule_g', 'bas_dos', 'cuisse_d', 'mollet_g'];
    const matchs = S.planif.entries.filter((e) => e.type === 'match').map((e) => e.debut);
    for (let date = '2026-09-15'; date < S.demoDate; date = U.addDays(date, 1)) {
      const wd = U.parse(date).getDay();
      const s = S.seances[date];
      profils.forEach((p) => {
        if (R() < p.assidue - 0.08) {
          const v = () => Math.max(1, Math.min(5, Math.round(p.base + (R() - 0.5) * 1.8 - (wd === 0 || wd === 1 ? 0.3 : 0))));
          const e = { code: p.code, date, fatigue: v(), sommeil: v(), courbatures: v(), stress: v(), humeur: v(), douleur: null };
          if (R() < 0.06) e.douleur = { zones: [pick(ZONES)], intensite: 2 + Math.floor(R() * 5) };
          S.sef.push(e);
        }
        const pres = S.presences.find((x) => x.code === p.code && x.date === date);
        if (s && pres && pres.statut !== 'absent' && R() < p.assidue) {
          const lanes = s.blocs.flatMap((b) => b.lanes);
          const moyCourse = lanes.reduce((t, l) => t + l.course, 0) / lanes.length;
          const rpe = Math.max(1, Math.min(10, Math.round(1.6 * moyCourse + 1.5 + p.dur + (R() - 0.5) * 2.4)));
          S.rpe.push({ id: 'r' + U.uid(), code: p.code, date, contexte: 'club', rpe, duree: pres.statut === 'retard' ? Store.duree(s) - pres.minutes : Store.duree(s) });
        }
        if (p.pole && (wd === 1 || wd === 3 || wd === 5) && R() < 0.85) S.rpe.push({ id: 'r' + U.uid(), code: p.code, date, contexte: 'pole', rpe: 5 + Math.floor(R() * 3), duree: 90 });
        if (p.section && wd === 3 && R() < 0.8) S.rpe.push({ id: 'r' + U.uid(), code: p.code, date, contexte: 'section', rpe: 4 + Math.floor(R() * 3), duree: 60 });
        if (matchs.includes(date) && R() < 0.75) S.rpe.push({ id: 'r' + U.uid(), code: p.code, date, contexte: 'match', rpe: 7 + Math.floor(R() * 3), duree: 70 });
      });
    }
    codesStaff(S);
    return S;
  }

  /* Semaines de démo : sRPE cible du pôle et séances prévues (3 pôle + 2 club, + 1 les semaines de match) */
  function cibles(S) {
    const matchs = S.planif.entries.filter((e) => e.type === 'match').map((e) => U.weekStart(e.debut));
    let k = 0;
    for (let w = '2026-09-14'; w <= '2026-12-14'; w = U.addDays(w, 7), k++) {
      S.planif.cibles[w] = [2200, 2400, 2600, 2400, 2000][k % 5];
      S.planif.prevues[w] = matchs.includes(w) ? 6 : 5;
    }
  }
  function migrerV5(S) {
    S.planif.cibles = {}; S.planif.prevues = {};
    cibles(S);
    S.v = 5;
  }

  /* Démo : un code par coach (Matthieu administrateur) */
  const CODES = { MT: '123456', AN: '111111', BE: '222222', MV: '333333', JA: '444444', CA: '555555', AT: '666666', VI: '777777' };
  function codesStaff(S) { S.staff.forEach((p) => { if (!p.code) p.code = CODES[p.id] || '000000'; p.admin = p.id === 'MT'; }); }

  window.Demo = { seed, migrerV5, codesStaff, CODES, BIBLIO, FICHES: [FICHE_FINIR_SENS] };
})();
