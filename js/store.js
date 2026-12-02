/* Couche de données.
   Mode démo (pas d'adresse serveur dans config.js) : données fictives gardées dans le navigateur.
   Mode en ligne : les données viennent du Google Sheet (Apps Script) ; chaque modification est faite tout de suite
   sur l'appareil, gardée en cache, puis envoyée au serveur par la file d'attente (api.js).
   Le lien des joueuses et le code des coachs sont vérifiés côté serveur.
   Les noms des joueuses ne quittent jamais l'appareil du staff (clé NOMS, à part). */
(function () {
  const KEY = 'srr-f18-maquette-v1';
  const NOMS = 'srr-f18-noms-appareil';
  const MOI = 'srr-f18-moi';
  const SESSION = 'srr-f18-session';
  const VIDE = () => ({ v: 5, staff: [], joueuses: [], seances: {}, fiches: {}, bibliotheque: [], planif: { entries: [], cibles: {}, prevues: {} }, presences: [], sef: [], rpe: [], pointages: {}, reglages: { seuilZ: 1.5 } });
  let S = null;
  let role = null, auth = null; // 'j' joueuse ou 's' staff, et son identifiant (lien ou session)
  const cache = (r) => { try { return JSON.parse(localStorage.getItem('srr-f18-cache-' + r)); } catch (e) { return null; } };
  const genToken = () => { let t = ''; const a = 'abcdefghjkmnpqrstuvwxyz23456789'; const r = new Uint32Array(20); window.crypto.getRandomValues(r); r.forEach((n) => { t += a[n % a.length]; }); return t; };
  const sansCrs = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.crs; return c; };

  /* ---- Synchro entre coachs (v0.9) ----
     Chaque contenu du staff est un « document » du Sheet : seance:<date>, fiche:<id>, biblio:<id>, entry:<id>,
     cible:<lundi>, prevues:<lundi>, pointage:<date>, reglages.
     - ombres : la dernière version locale envoyée ; une modification envoie « avant » et « après », le serveur
       n'applique que ce qui a changé, sur la version la plus récente (fusion.js) ;
     - toutes les 10 secondes (2 s quand un autre coach est sur la même séance), la version du serveur arrive : elle fait foi, sauf mes modifications encore dans la
       file d'attente, qui sont réappliquées par-dessus (comme le serveur le fera en les recevant). */
  let ombres = new Map(), syncRev = 0, presents = [], syncOff = false, enSync = false;
  const pourOp = (cle, v) => (v !== undefined && cle.startsWith('seance:') ? sansCrs(v) : Fusion.clone(v));
  function lireLocal(cle) {
    const i = cle.indexOf(':'), t = i < 0 ? cle : cle.slice(0, i), id = cle.slice(i + 1);
    if (t === 'seance') return S.seances[id];
    if (t === 'fiche') return S.fiches[id];
    if (t === 'biblio') return (S.bibliotheque || []).find((x) => x.id === id);
    if (t === 'entry') return (S.planif.entries || []).find((x) => x.id === id);
    if (t === 'cible') return (S.planif.cibles || {})[id];
    if (t === 'prevues') return (S.planif.prevues || {})[id];
    if (t === 'pointage') return (S.pointages || {})[id];
    if (t === 'reglages') return S.reglages;
    return undefined;
  }
  function ecrireLocal(cle, v) {
    const i = cle.indexOf(':'), t = i < 0 ? cle : cle.slice(0, i), id = cle.slice(i + 1);
    const dansObjet = (o) => { if (v === undefined) delete o[id]; else if (Fusion.estObjet(o[id]) && Fusion.estObjet(v)) Fusion.majEnPlace(o[id], v); else o[id] = Fusion.clone(v); };
    const dansListe = (l) => {
      const k = l.findIndex((x) => x.id === id);
      if (v === undefined) { if (k >= 0) l.splice(k, 1); } else if (k >= 0) Fusion.majEnPlace(l[k], v); else l.push(Fusion.clone(v));
    };
    if (t === 'seance') dansObjet(S.seances);
    else if (t === 'fiche') dansObjet(S.fiches);
    else if (t === 'biblio') dansListe(S.bibliotheque = S.bibliotheque || []);
    else if (t === 'entry') dansListe(S.planif.entries = S.planif.entries || []);
    else if (t === 'cible') dansObjet(S.planif.cibles = S.planif.cibles || {});
    else if (t === 'prevues') dansObjet(S.planif.prevues = S.planif.prevues || {});
    else if (t === 'pointage') dansObjet(S.pointages = S.pointages || {});
    else if (t === 'reglages' && v !== undefined) S.reglages = Fusion.estObjet(S.reglages) ? Fusion.majEnPlace(S.reglages, v) : Fusion.clone(v);
  }
  function tousLesDocs() {
    const l = [];
    Object.keys(S.seances).forEach((k) => l.push('seance:' + k));
    Object.keys(S.fiches).forEach((k) => l.push('fiche:' + k));
    (S.bibliotheque || []).forEach((x) => l.push('biblio:' + x.id));
    (S.planif.entries || []).forEach((x) => l.push('entry:' + x.id));
    Object.keys(S.planif.cibles || {}).forEach((k) => l.push('cible:' + k));
    Object.keys(S.planif.prevues || {}).forEach((k) => l.push('prevues:' + k));
    Object.keys(S.pointages || {}).forEach((k) => l.push('pointage:' + k));
    if (S.reglages) l.push('reglages');
    return l;
  }
  function initSynchro(rev) {
    ombres = new Map(); syncRev = +rev || 0; S.syncRev = syncRev;
    tousLesDocs().forEach((cle) => ombres.set(cle, pourOp(cle, lireLocal(cle))));
  }
  /* Une modification de document : on envoie l'avant (dernière version connue) et l'après */
  function envoyerDoc(cle, op, champ, val) {
    if (!(Api.actif() && role === 's')) { Store.op(Object.assign(op, { [champ]: val })); return; }
    const apres = pourOp(cle, val), avant = ombres.has(cle) ? ombres.get(cle) : null;
    if (avant !== null && Fusion.egal(avant, apres)) return; // rien n'a changé
    ombres.set(cle, apres);
    Store.op(Object.assign(op, { [champ]: apres, avant, cleDoc: cle }));
  }
  /* Modification reçue d'un autre coach (v = null : document supprimé). Renvoie vrai si l'affichage change. */
  function appliquerDistant(cle, v) {
    const loc = lireLocal(cle), t = v === null ? undefined : v;
    const file = Api.attente().filter((o) => o.cleDoc === cle);
    const dernier = file[file.length - 1];
    let res;
    if (!file.length) res = t; // rien en attente sur ce document : le serveur fait foi (il contient tout ce que j'ai envoyé)
    else if (/\.del$/.test(dernier.op)) res = undefined; // je viens de le supprimer
    else if (t === undefined || loc === undefined) res = loc; // supprimé ailleurs mais je le modifie : mon envoi le recrée
    else {
      // mes modifications pas encore envoyées, par-dessus la version du serveur (valeur simple : la mienne)
      const premier = file.find((o) => 'avant' in o);
      res = !premier ? loc : Fusion.fusion(premier.avant !== null ? premier.avant : undefined, pourOp(cle, loc), t);
      if (premier && cle.startsWith('seance:')) res.crs = t.crs || {};
    }
    // mon compte rendu pas encore envoyé reste affiché tel que je l'écris
    if (res && cle.startsWith('seance:') && loc && loc.crs && loc.crs[Store.moi()] && Api.attente().some((o) => o.op === 'cr.put' && 'seance:' + o.iso === cle)) {
      res.crs = Object.assign({}, res.crs, { [Store.moi()]: loc.crs[Store.moi()] });
    }
    const change = !Fusion.egal(loc, res);
    if (change) ecrireLocal(cle, res);
    if (res === undefined) ombres.delete(cle); else ombres.set(cle, pourOp(cle, lireLocal(cle)));
    return change;
  }

  const Store = {
    load() {
      if (Api.actif()) { S = VIDE(); return S; }
      try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
      // v4 -> v5 sans perdre les essais : séances prévues par semaine et sRPE cible du pôle
      if (S && S.v === 4) { Demo.migrerV5(S); Store.save(); }
      if (!S || S.v !== 5) { S = Demo.seed(); Store.save(); }
      // démo d'avant la v0.8 : les séances passées et du jour sont publiées, les suivantes restent en brouillon
      if (!S.pubV8) { Object.keys(S.seances).forEach((d) => { if (!('publiee' in S.seances[d])) S.seances[d].publiee = d <= (S.demoDate || U.iso(new Date())); }); S.pubV8 = 1; Store.save(); }
      if (!S.staff.some((p) => p.code)) { Demo.codesStaff(S); Store.save(); }
      return S;
    },
    save() {
      if (Api.actif()) { if (role) localStorage.setItem('srr-f18-cache-' + role, JSON.stringify(S)); return; }
      localStorage.setItem(KEY, JSON.stringify(S));
    },
    /* Envoi d'une modification au serveur (rien en mode démo) */
    op(o) { if (Api.actif() && role) Api.ajouter(role === 'j' ? 'joueuse.ecrire' : 'staff.ecrire', auth, o); },
    enLigne() { return Api.actif(); },

    /* Chargement en ligne : on vide d'abord la file d'attente ; sans réseau, on reprend le cache de l'appareil */
    async chargerJoueuse(token) {
      role = 'j'; auth = { token };
      await Api.vider();
      try {
        const d = await Api.appel('joueuse.charger', { token });
        const c = cache('j');
        S = Api.enAttente() && c && c.joueuses[0] && c.joueuses[0].token === token ? c : Object.assign(VIDE(), d);
        Store.save();
      } catch (e) {
        if (e.serveur) throw e;
        const c = cache('j');
        if (c && c.joueuses[0] && c.joueuses[0].token === token) S = c; else throw new Error('Pas de réseau');
      }
      return S.joueuses[0];
    },
    async connexionStaff(code) {
      if (!Api.actif()) { const p = S.staff.find((x) => x.code === code); if (p) Store.setMoi(p.id); return p ? p.id : null; }
      try {
        const r = await Api.appel('staff.connexion', { code });
        localStorage.setItem(SESSION, r.session); Store.setMoi(r.id); return r.id;
      } catch (e) { if (e.serveur) throw e; throw new Error('Pas de réseau'); }
    },
    sessionStaff() { return localStorage.getItem(SESSION); },
    deconnexion() { localStorage.removeItem(SESSION); localStorage.removeItem(MOI); },
    async chargerStaff() {
      role = 's'; auth = { session: localStorage.getItem(SESSION) };
      await Api.vider();
      try {
        const d = await Api.appel('staff.charger', auth);
        const c = cache('s');
        const garderCache = Api.enAttente() && c;
        S = garderCache ? c : Object.assign(VIDE(), d);
        S.admin = d.admin; Store.setMoi(d.moi);
        // synchro : à partir de la version chargée (ou de celle du cache, pour récupérer ce qui a changé depuis)
        initSynchro(garderCache ? c.syncRev : d.rev);
        syncOff = d.rev === undefined; // serveur d'avant la v0.9 : pas de synchro
        Store.save();
      } catch (e) {
        if (e.serveur) throw e;
        const c = cache('s'); if (c) { S = c; initSynchro(c.syncRev); } else throw new Error('Pas de réseau');
      }
    },
    /* Synchro entre coachs : envoie d'abord mes modifications, puis récupère celles des autres depuis la dernière fois.
       « ou » : le document ouvert par ce coach (pour afficher « Anaïs est aussi sur cette séance »). */
    async synchro(ou) {
      if (!Api.actif() || role !== 's' || syncOff || enSync) return null;
      enSync = true;
      try {
        await Api.vider();
        const r = await Api.appel('staff.sync', { session: auth.session, depuis: syncRev, ou: ou || '' });
        if (r.recharger) { location.reload(); return null; }
        const changes = [];
        (r.docs || []).forEach((d) => { if (appliquerDistant(d.cle, d.v)) changes.push(d); });
        syncRev = r.rev; S.syncRev = syncRev; presents = r.ici || [];
        Store.save();
        return { changes, ici: presents };
      } catch (e) {
        if (e.serveur && /Action inconnue/.test(e.message)) syncOff = true; // le serveur n'a pas encore la v0.9
        else if (e.serveur && /Session|Accès retiré/.test(e.message)) window.dispatchEvent(new CustomEvent('f18-auth', { detail: e.message }));
        return null;
      } finally { enSync = false; }
    },
    /* Les autres coachs ouverts sur ce document (identifiants) */
    presents(cle) { return presents.filter((p) => String(p.ou || '').split('|').includes(cle) && p.id !== Store.moi()).map((p) => p.id); }, // v0.10 : « seance:…|fiche:… »
    synchroActive() { return Api.actif() && role === 's' && !syncOff; },
    estAdmin() { return Api.actif() ? !!S.admin : !!(Store.staffById(Store.moi()) || {}).admin; },
    reset() { localStorage.removeItem(KEY); return Store.load(); },
    get s() { return S; },

    /* Date du jour (simulable en démo) */
    today() { return S.demoDate || U.iso(new Date()); },
    setToday(iso) { S.demoDate = iso; Store.save(); },

    /* Staff : le coach qui utilise cet appareil (en ligne, chaque coach aura son code) */
    staff() { return S.staff; },
    staffById(id) { return S.staff.find((p) => p.id === id); },
    /* Gestion du staff : photo (chacun), ajout, code, retrait (administrateur) */
    setPhoto(id, photo) { const p = Store.staffById(id); if (!p) return; p.photo = photo; Store.save(); Store.op({ op: 'staff.put', p: { id: p.id, nom: p.nom, couleur: p.couleur, photo: photo || '' } }); },
    updStaff(p) { Store.save(); Store.op({ op: 'staff.put', p: { id: p.id, nom: p.nom, couleur: p.couleur, photo: p.photo || '' } }); },
    addStaff(p, code) { S.staff.push(Object.assign({ photo: null, admin: false }, p, Api.actif() ? {} : { code })); Store.save(); Store.op({ op: 'staff.add', p: { id: p.id, nom: p.nom, couleur: p.couleur }, code }); },
    setStaffCode(id, code) { const p = Store.staffById(id); if (p && !Api.actif()) p.code = code; Store.save(); Store.op({ op: 'staff.code', id, code }); },
    delStaff(id) { S.staff = S.staff.filter((x) => x.id !== id); Store.save(); Store.op({ op: 'staff.del', id }); },
    moi() { return localStorage.getItem(MOI); },
    setMoi(id) { localStorage.setItem(MOI, id); },

    /* Séances F-18 */
    seance(iso) { return S.seances[iso] || null; },
    saveSeance(iso, s) { S.seances[iso] = s; Store.save(); envoyerDoc('seance:' + iso, { op: 'seance.put', iso }, 's', s); },
    deleteSeance(iso) { delete S.seances[iso]; ombres.delete('seance:' + iso); Store.save(); Store.op({ op: 'seance.del', iso, cleDoc: 'seance:' + iso }); },
    dates() { return Object.keys(S.seances).sort(); },
    nextNum() { return Math.max(0, ...Object.values(S.seances).map((s) => s.num || 0)) + 1; },
    duree(s) { return s ? s.blocs.reduce((t, b) => t + (+b.duree || 0) + (+b.eau || 0), 0) : 0; },
    contactMax(s) { return Math.max(0, ...s.blocs.filter((b) => !U.isVideo(b)).flatMap((b) => b.lanes.map((l) => +l.combat || 0))); },
    /* Publication (v0.8) : une séance n'apparaît côté joueuses qu'une fois publiée par le staff.
       Avant, elle reste un brouillon : les joueuses voient seulement la date (pour leur présence). */
    publiee(s) { return !!(s && s.publiee === true); },
    setPubliee(iso, v) { const s = S.seances[iso]; if (!s) return; s.publiee = !!v; Store.saveSeance(iso, s); },
    prochaine(iso) { return Store.dates().find((d) => d >= iso) || null; },
    precedente(iso) { return Store.dates().filter((d) => d <= iso).pop() || null; },
    seancesSemaine(lundi) { const fin = U.addDays(lundi, 6); return Store.dates().filter((d) => d >= lundi && d <= fin); },

    /* Comptes rendus : un par coach, pour comparer */
    cr(s, id) { s.crs = s.crs || {}; return s.crs[id] || (s.crs[id] = { objectif: null, plus: '', axes: '' }); },
    saveCR(iso, s, cr) { S.seances[iso] = s; Store.save(); Store.op({ op: 'cr.put', iso, cr }); },

    /* Fiches situation */
    fiche(id) { return S.fiches[id] || null; },
    saveFiche(f) { S.fiches[f.id] = f; Store.save(); envoyerDoc('fiche:' + f.id, { op: 'fiche.put' }, 'f', f); },
    deleteFiche(id) { delete S.fiches[id]; ombres.delete('fiche:' + id); Store.save(); Store.op({ op: 'fiche.del', id, cleDoc: 'fiche:' + id }); },

    /* Bibliothèque de situations prêtes à l'emploi */
    biblio() { return S.bibliotheque || (S.bibliotheque = []); },
    saveBiblio(b) { const l = Store.biblio(); const i = l.findIndex((x) => x.id === b.id); if (i >= 0) l[i] = b; else l.push(b); Store.save(); envoyerDoc('biblio:' + b.id, { op: 'biblio.put' }, 'b', b); },
    deleteBiblio(id) { S.bibliotheque = Store.biblio().filter((x) => x.id !== id); ombres.delete('biblio:' + id); Store.save(); Store.op({ op: 'biblio.del', id, cleDoc: 'biblio:' + id }); },

    /* Planification : entrées datées par agenda (temps forts, PP salle, PP terrain, collectif, 3/4, avants…)
       et sRPE cible par semaine (clé = lundi) */
    AGENDAS: [
      { id: 'tf', label: 'Temps forts', couleur: '#5E5B56' },
      { id: 'seances', label: 'Séances F-18', couleur: '#E21F26' },
      { id: 'collectif', label: 'Collectif', couleur: '#7B4FB8' },
      { id: 'troisquarts', label: '3/4', couleur: '#F7941D' },
      { id: 'avants', label: 'Avants', couleur: '#B45309' },
      { id: 'pp_salle', label: 'PP salle', couleur: '#1F5FD1' },
      { id: 'pp_terrain', label: 'PP terrain', couleur: '#0F8A5F' },
      { id: 'septs', label: 'Rugby à 7', couleur: '#0E7490' },
      { id: 'hors7', label: "Hors 7's", couleur: '#475569' },
    ],
    agenda(id) { return Store.AGENDAS.find((a) => a.id === id) || { id, label: id, couleur: '#6B6862' }; },
    entries(debut, fin) { return (S.planif.entries || []).filter((e) => e.fin >= debut && e.debut <= fin); },
    events(debut, fin) { return Store.entries(debut, fin).filter((e) => e.agenda === 'tf'); },
    saveEntry(e) { const l = S.planif.entries; const i = l.findIndex((x) => x.id === e.id); if (i >= 0) l[i] = e; else l.push(e); Store.save(); envoyerDoc('entry:' + e.id, { op: 'entry.put' }, 'e', e); },
    deleteEntry(id) { S.planif.entries = S.planif.entries.filter((x) => x.id !== id); ombres.delete('entry:' + id); Store.save(); Store.op({ op: 'entry.del', id, cleDoc: 'entry:' + id }); },
    /* sRPE cible et séances prévues : pour les joueuses du Pôle Espoir */
    cible(lundi) { return (S.planif.cibles || {})[lundi] || ''; },
    prevues(lundi) { return (S.planif.prevues || {})[lundi] || ''; },
    setPrevues(lundi, v) { S.planif.prevues = S.planif.prevues || {}; if (v === '' || v == null) delete S.planif.prevues[lundi]; else S.planif.prevues[lundi] = +v; Store.save(); Store.op({ op: 'prevues.put', lundi, v: v === '' || v == null ? '' : +v, cleDoc: 'prevues:' + lundi }); },
    setCible(lundi, v) { S.planif.cibles = S.planif.cibles || {}; if (v === '' || v == null) delete S.planif.cibles[lundi]; else S.planif.cibles[lundi] = +v; Store.save(); Store.op({ op: 'cible.put', lundi, v: v === '' || v == null ? '' : +v, cleDoc: 'cible:' + lundi }); },

    /* Joueuses (codes seulement) */
    joueuses() { return S.joueuses; },
    joueuseByToken(t) { return S.joueuses.find((j) => j.token === t) || null; },
    /* Nouveau lien personnel : l'ancien ne marche plus (lien perdu ou transféré par erreur) */
    nouveauLien(code) {
      const j = S.joueuses.find((x) => x.code === code); if (!j) return null;
      j.token = genToken(); Store.save(); Store.op({ op: 'joueuse.lien', code, token: j.token }); return j.token;
    },
    prochainCode() { const n = Math.max(0, ...S.joueuses.map((j) => +String(j.code).replace(/\D/g, '') || 0)) + 1; return 'J' + String(n).padStart(2, '0'); },
    addJoueuse(code, pole) {
      if (S.joueuses.find((x) => x.code === code)) return null;
      const j = { code, token: genToken(), pole: !!pole }; S.joueuses.push(j); Store.save();
      Store.op({ op: 'joueuse.add', code, token: j.token, pole: !!pole }); return j;
    },
    /* Retirer une joueuse efface aussi ses données (SEF, RPE, présences) */
    delJoueuse(code) {
      S.joueuses = S.joueuses.filter((x) => x.code !== code);
      S.sef = S.sef.filter((x) => x.code !== code); S.rpe = S.rpe.filter((x) => x.code !== code); S.presences = S.presences.filter((x) => x.code !== code);
      Store.save(); Store.op({ op: 'joueuse.del', code });
    },
    isPole(code) { const j = S.joueuses.find((x) => x.code === code); return !!(j && j.pole); },
    setPole(code, v) { const j = S.joueuses.find((x) => x.code === code); if (j) { j.pole = !!v; Store.save(); Store.op({ op: 'joueuse.put', code, pole: !!v }); } },

    /* Présence aux entraînements F-18 : présente, absente ou en retard, avec le motif */
    MOTIFS_ABS: ['Blessure', 'Malade', 'Cours ou examen', 'Pôle ou section', 'Transport', 'Personnel', 'Autre'],
    MOTIFS_RET: ['Cours', 'Transport', 'Pôle ou section', 'Personnel', 'Autre'],
    presence(code, iso) { return S.presences.find((p) => p.code === code && p.date === iso) || null; },
    presences(iso) { return S.presences.filter((p) => p.date === iso); },
    savePresence(p) { S.presences = S.presences.filter((x) => !(x.code === p.code && x.date === p.date)); S.presences.push(p); Store.save(); Store.op({ op: 'presence', e: p }); },
    /* Statut retenu : le pointage du staff sur le terrain l'emporte sur la réponse de la joueuse */
    statut(code, iso) {
      const pt = Store.pointage(iso, code), p = Store.presence(code, iso);
      if (pt === true) return p && p.statut === 'retard' ? p : { code, date: iso, statut: 'present', pointe: true };
      if (pt === false) return { code, date: iso, statut: 'absent', motif: p && p.statut === 'absent' ? p.motif : 'Non venue', detail: p ? p.detail : '', pointe: true };
      return p;
    },
    effectif(iso, s) {
      const l = S.joueuses.map((j) => Store.statut(j.code, iso)).filter(Boolean);
      const n = (f) => l.filter(f).length;
      return {
        ok: n((p) => p.statut !== 'absent'), ret: n((p) => p.statut === 'retard'),
        bl: n((p) => p.statut === 'absent' && p.motif === 'Blessure'), abs: n((p) => p.statut === 'absent' && p.motif !== 'Blessure'),
        sansReponse: S.joueuses.length - l.length,
      };
    },

    /* Suivi d'état de forme (un par jour) */
    SEF_ITEMS: ['fatigue', 'sommeil', 'courbatures', 'stress', 'humeur'],
    sefScore(e) { return e ? Store.SEF_ITEMS.reduce((t, k) => t + (+e[k] || 0), 0) : null; },
    sef(code, iso) { return S.sef.find((e) => e.code === code && e.date === iso) || null; },
    saveSEF(e) { S.sef = S.sef.filter((x) => !(x.code === e.code && x.date === e.date)); S.sef.push(e); Store.save(); Store.op({ op: 'sef', e }); },
    sefOf(code) { return S.sef.filter((e) => e.code === code).sort((a, b) => a.date.localeCompare(b.date)); },
    sefMoyenne(code, avant, n = 12) {
      const l = Store.sefOf(code).filter((e) => e.date < avant).slice(-n);
      return l.length ? l.reduce((t, e) => t + Store.sefScore(e), 0) / l.length : null;
    },

    /* RPE : une entrée par séance faite (club F-18, pôle, section, match…), plusieurs par jour possibles */
    CONTEXTES: [
      { id: 'club', label: 'F-18 club' }, { id: 'pole', label: 'Pôle' }, { id: 'section', label: 'Section' },
      { id: 'match', label: 'Match' }, { id: 'pp', label: 'Muscu / PP' }, { id: 'autre', label: 'Autre' },
    ],
    contexte(id) { return (Store.CONTEXTES.find((c) => c.id === id) || { label: id }).label; },
    rpesJour(code, iso) { return S.rpe.filter((e) => e.code === code && e.date === iso); },
    rpeClub(code, iso) { return S.rpe.find((e) => e.code === code && e.date === iso && e.contexte === 'club') || null; },
    saveRPE(e) { e.id = e.id || 'r' + genToken().slice(0, 12); S.rpe = S.rpe.filter((x) => x.id !== e.id); S.rpe.push(e); Store.save(); Store.op({ op: 'rpe', e }); return e; },
    deleteRPE(id) { S.rpe = S.rpe.filter((x) => x.id !== id); Store.save(); Store.op({ op: 'rpe.del', id }); },
    rpeOf(code) { return S.rpe.filter((e) => e.code === code).sort((a, b) => a.date.localeCompare(b.date)); },
    charge(e) { return e ? Math.round(e.rpe * e.duree) : 0; },
    chargeJour(code, iso) { return Store.rpesJour(code, iso).reduce((t, e) => t + Store.charge(e), 0); },
    nbRpeSemaine(code, lundi) { const fin = U.addDays(lundi, 6); return S.rpe.filter((e) => e.code === code && e.date >= lundi && e.date <= fin).length; },
    chargeSemaine(code, lundi) { const fin = U.addDays(lundi, 6); return S.rpe.filter((e) => e.code === code && e.date >= lundi && e.date <= fin).reduce((t, e) => t + Store.charge(e), 0); },
    /* sRPE moyenne d'une séance F-18 (entrées « club » du jour) */
    srpeReel(iso) { const l = S.rpe.filter((e) => e.date === iso && e.contexte === 'club'); return l.length ? l.reduce((t, e) => t + Store.charge(e), 0) / l.length : null; },
    /* sRPE moyenne de la semaine par joueuse (toutes séances), pour l'ensemble, le pôle et le club */
    srpeSemaine(lundi) {
      const par = (js) => { const v = js.map((j) => Store.chargeSemaine(j.code, lundi)).filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
      return { toutes: par(S.joueuses), pole: par(S.joueuses.filter((j) => j.pole)), club: par(S.joueuses.filter((j) => !j.pole)) };
    },

    /* Réglages (seuil d'alerte SEF en écarts-types sous la moyenne de la joueuse) */
    reglages() { S.reglages = S.reglages || { seuilZ: 1.5 }; return S.reglages; },
    setSeuilZ(z) { Store.reglages().seuilZ = +z; Store.save(); Store.op({ op: 'reglages.put', r: Store.reglages(), cleDoc: 'reglages' }); },

    /* Alertes : pas de seuil officiel pour ce questionnaire (World Rugby : comparer la joueuse à elle-même ;
       une alerte ouvre une discussion, elle ne change pas la charge toute seule).
       SEF : score du jour à plus de z écarts-types sous sa moyenne des 28 derniers jours (8 SEF minimum),
       sinon baisse de 3 points ou plus. Pôle : sRPE de la semaine déjà au-dessus de la cible avant la dernière séance prévue. */
    alerteSEF(code, iso) {
      const e = Store.sef(code, iso); if (!e) return null;
      const sc = Store.sefScore(e);
      const hist = Store.sefOf(code).filter((x) => x.date < iso && x.date >= U.addDays(iso, -28)).map(Store.sefScore);
      if (hist.length >= 8) {
        const m = hist.reduce((a, b) => a + b, 0) / hist.length;
        const sd = Math.sqrt(hist.reduce((a, b) => a + (b - m) * (b - m), 0) / (hist.length - 1)) || 1;
        const z = (sc - m) / sd;
        return z <= -Store.reglages().seuilZ ? { type: 'sef', sc, m, z, texte: `SEF ${sc}/25, nettement sous sa moyenne (${m.toFixed(1)})` } : null;
      }
      const m = Store.sefMoyenne(code, iso);
      return m != null && sc - m <= -3 ? { type: 'sef', sc, m, texte: `SEF ${sc}/25, ${(m - sc).toFixed(1)} points sous sa moyenne` } : null;
    },
    alerteCharge(code, iso) {
      const j = S.joueuses.find((x) => x.code === code); if (!j || !j.pole) return null;
      const lundi = U.weekStart(iso), cible = +Store.cible(lundi), prev = +Store.prevues(lundi);
      if (!cible || !prev) return null;
      const n = Store.nbRpeSemaine(code, lundi), ch = Store.chargeSemaine(code, lundi);
      return ch > cible && n < prev ? { type: 'charge', texte: `sRPE ${ch} UA, déjà au-dessus de la cible (${cible}) après ${n} séance${n > 1 ? 's' : ''} sur ${prev}` } : null;
    },
    alerteDouleur(code, iso) {
      const e = Store.sef(code, iso);
      return e && e.douleur ? { type: 'douleur', texte: `Douleur : ${e.douleur.zones.map((z) => (window.Joueuse ? Joueuse.zoneLabel(z) : z)).join(', ')} (${e.douleur.intensite}/10)` } : null;
    },
    alertes(code, iso) { return [Store.alerteDouleur(code, iso), Store.alerteSEF(code, iso), Store.alerteCharge(code, iso)].filter(Boolean); },

    /* Pointage sur le terrain (mode terrain) : corrige la présence déclarée */
    pointage(iso, code) { return ((S.pointages || {})[iso] || {})[code]; },
    setPointage(iso, code, v) { S.pointages = S.pointages || {}; S.pointages[iso] = S.pointages[iso] || {}; if (v == null) delete S.pointages[iso][code]; else S.pointages[iso][code] = v; Store.save(); envoyerDoc('pointage:' + iso, { op: 'pointage.put', iso }, 'data', S.pointages[iso]); },

    /* Noms des joueuses : uniquement sur cet appareil du staff */
    noms() { try { return JSON.parse(localStorage.getItem(NOMS)) || {}; } catch (e) { return {}; } },
    setNom(code, nom) { const n = Store.noms(); if (nom) n[code] = nom; else delete n[code]; localStorage.setItem(NOMS, JSON.stringify(n)); },
    label(code) { const n = Store.noms()[code]; return n ? `${n} (${code})` : code; },
    /* Nom tel qu'il est saisi dans l'appli (étiquettes de l'effectif et des groupes, v0.11), le code s'il n'y en a pas */
    nom(code) { return Store.noms()[code] || code; },
    /* Joueuses présentes à une séance (présentes ou en retard), triées par nom */
    presentes(iso) {
      return S.joueuses.filter((j) => { const p = Store.statut(j.code, iso); return p && p.statut !== 'absent'; })
        .sort((a, b) => Store.nom(a.code).localeCompare(Store.nom(b.code), 'fr'));
    },
  };

  window.Store = Store;
})();
