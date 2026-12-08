/* Côté staff : calendrier (Séance, Builder, Compte rendu), planification avec sRPE cible, suivi SEF / RPE, joueuses.
   Le builder s'ouvre depuis l'onglet « Builder » à côté de la date, sur n'importe quel écran (plus confortable sur ordinateur). */
(function () {
  const { h } = U;
  let root, unlocked = false, tab = 'auj', selIso = null, cursor = null, dayTab = null, filtre = 'toutes';
  let planMois = null, suiviIso = null;
  const AG_OFF = 'srr-f18-agendas-masques';
  const agOff = () => { try { return JSON.parse(localStorage.getItem(AG_OFF)) || []; } catch (e) { return []; } };
  const setAgOff = (l) => localStorage.setItem(AG_OFF, JSON.stringify(l));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const coq = () => h('img', { src: 'coq-pole.png', class: 'coq', alt: 'Pôle Espoir', title: 'Pôle Espoir' });
  const nomJ = (code, iso) => {
    const al = iso ? Store.alertes(code, iso) : [];
    return h('span', { class: 'nomj' }, Store.label(code), Store.isPole(code) ? coq() : null,
      al.length ? h('span', { class: 'al-dot', title: al.map((a) => a.texte).join('\n') }, '!') : null);
  };
  const lvTag = (n, k) => h('span', { class: 'lv-tag', style: { '--c': U.LV[n], '--t': U.lvInk(n) }, title: `${k} ${n}` }, n);

  /* ---------- Connexion : un code par coach, il identifie le coach ---------- */
  function chargement(t) { U.clear(root).append(h('div', { class: 'lock' }, h('img', { src: 'logo-srr.jpg', class: 'lock-logo', alt: '' }), h('div', { class: 'pin-msg' }, t || 'Chargement…'))); }
  function login(message) {
    let pin = '', occupe = false;
    const dots = h('div', { class: 'pin-dots six' }, [0, 1, 2, 3, 4, 5].map(() => h('span')));
    const msg = h('div', { class: 'pin-msg' }, message || 'Ton code coach');
    const refresh = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const echec = (t) => { dots.classList.add('shake'); msg.textContent = t; setTimeout(() => { dots.classList.remove('shake'); pin = ''; refresh(); occupe = false; }, 450); };
    const press = (k) => {
      if (occupe) return;
      if (k === 'del') { pin = pin.slice(0, -1); refresh(); return; }
      if (pin.length >= 6) return;
      pin += k; refresh();
      if (pin.length === 6) {
        occupe = true;
        setTimeout(async () => {
          try {
            const id = await Store.connexionStaff(pin);
            if (!id) { echec('Code incorrect'); return; }
            unlocked = true; document.removeEventListener('keydown', onKey);
            if (Store.enLigne()) { chargement(); await Store.chargerStaff(); }
            render(); demarrerSynchro();
          } catch (e) { echec(e.message); }
        }, 120);
      }
    };
    const onKey = (e) => {
      if (!(location.hash || '').startsWith('#/staff') || unlocked) { document.removeEventListener('keydown', onKey); return; }
      if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('del');
    };
    document.addEventListener('keydown', onKey);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    U.clear(root).append(h('div', { class: 'lock' },
      h('img', { src: 'logo-srr.jpg', class: 'lock-logo', alt: '' }),
      h('div', { class: 'lock-t' }, 'STAFF F-18 · STADE RENNAIS RUGBY'),
      msg, dots,
      h('div', { class: 'keypad' }, keys.map((k) => (k === '' ? h('span') : h('button', { class: 'key' + (k === 'del' ? ' del' : ''), onclick: () => press(k) }, k === 'del' ? 'Effacer' : k)))),
      Store.enLigne() ? null : h('div', { class: 'lock-hint' }, 'Maquette : Matthieu 123456 (administrateur), AN 111111, BE 222222…')));
  }
  function deconnecter() { Store.deconnexion(); unlocked = false; login(); }
  window.addEventListener('f18-auth', () => { if (unlocked) { Store.deconnexion(); unlocked = false; login('Session expirée : retape ton code'); } });

  /* ---------- Coque ---------- */
  function render() {
    if (!Store.moi() || !Store.staffById(Store.moi())) { deconnecter(); return; }
    if (!selIso) selIso = Store.precedente(Store.today()) || Store.today();
    if (!cursor) cursor = selIso.slice(0, 8) + '01';
    const t = (id, l) => h('button', { class: 'tab' + (tab === id ? ' on' : ''), onclick: () => { tab = id; render(); } }, l);
    const main = h('div', { class: 's-main' });
    U.clear(root).append(h('div', { class: 's-app' },
      h('header', { class: 'topbar' },
        h('img', { src: 'logo-srr.jpg', alt: '' }),
        h('div', { class: 'hide-sm' }, h('div', { class: 'ttl' }, 'STAFF F-18'), h('div', { class: 'sub' }, 'Stade Rennais Rugby')),
        h('nav', { class: 'tabs' }, t('auj', "Aujourd'hui"), t('cal', 'Séances'), t('planif', 'Ressources'), t('pres', 'Présences'), t('suivi', 'Suivi'), t('joueuses', 'Équipe')),
        h('span', { class: 'sync', id: 'sync' }),
        h('button', { class: 'btn small ghost-dark me', title: 'Se déconnecter', onclick: async () => { if (await U.confirmer('Se déconnecter ?', 'Se déconnecter')) deconnecter(); } }, Store.staffById(Store.moi()).nom)),
      main));
    if (tab === 'auj') aujourdhuiTab(main);
    else if (tab === 'cal') calendarTab(main);
    else if (tab === 'planif') saisonTab(main);
    else if (tab === 'pres') presTab(main);
    else if (tab === 'suivi') suiviTab(main);
    else joueusesTab(main);
  }

  /* ---------- Calendrier ---------- */
  function monthGrid(first, onPick) {
    const d0 = U.parse(first);
    const label = `${cap(U.MOIS[d0.getMonth()])} ${d0.getFullYear()}`;
    const days = [];
    for (let k = 0, s = U.weekStart(first); k < 42; k++) days.push(U.addDays(s, k));
    while (days.length > 35 && days[35].slice(5, 7) !== first.slice(5, 7)) days.splice(35);
    const today = Store.today();
    return h('div', { class: 'month' },
      h('div', { class: 'month-t' }, label),
      h('div', { class: 'month-grid' },
        ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => h('div', { class: 'dow' }, j)),
        days.map((iso) => {
          const match = Store.events(iso, iso).find((e) => e.type === 'match');
          return h('button', {
            class: 'day' + (iso.slice(5, 7) !== first.slice(5, 7) ? ' out' : '') + (iso === selIso ? ' sel' : '') + (iso === today ? ' today' : ''),
            title: match ? match.texte : null, onclick: () => onPick(iso),
          }, h('span', {}, U.parse(iso).getDate()),
          h('span', { class: 'marks' }, Store.seance(iso) ? h('i', { class: 'dot' + (Store.publiee(Store.seance(iso)) ? '' : ' draft'), title: Store.publiee(Store.seance(iso)) ? 'Séance publiée' : 'Séance en brouillon' }) : null, match ? h('i', { class: 'mt' }) : null));
        })));
  }
  const moisSuivant = (first, n) => { const d = U.parse(first); d.setMonth(d.getMonth() + n); return U.iso(d).slice(0, 8) + '01'; };

  function calendarTab(main) {
    const mobile = U.isMobile();
    const pick = (iso) => {
      selIso = iso; dayTab = null;
      if (iso.slice(0, 7) !== cursor.slice(0, 7) && iso.slice(0, 7) !== moisSuivant(cursor, 1).slice(0, 7)) cursor = iso.slice(0, 8) + '01';
      render();
    };
    const aside = h('aside', { class: 's-cal' },
      h('div', { class: 'cal-nav' },
        h('button', { class: 'icon-btn', onclick: () => { cursor = moisSuivant(cursor, -1); render(); } }, '‹'),
        h('button', { class: 'btn small ghost', onclick: () => pick(Store.today()) }, "Aujourd'hui"),
        h('button', { class: 'icon-btn', onclick: () => { cursor = moisSuivant(cursor, 1); render(); } }, '›')),
      monthGrid(cursor, pick),
      mobile ? null : monthGrid(moisSuivant(cursor, 1), pick),
      h('div', { class: 'cal-legend' }, h('span', {}, h('i', { class: 'dot' }), ' séance publiée'), h('span', {}, h('i', { class: 'dot draft' }), ' brouillon'), h('span', {}, h('i', { class: 'mt' }), ' match')));
    const day = h('section', { class: 's-day' });
    main.append(h('div', { class: 's-cal-layout' }, aside, day));
    dayView(day, selIso, mobile);
  }

  function nouvelleSeance() {
    return { num: Store.nextNum(), titre: '', motDuJour: '', blocs: [], groupes: [], groupeDe: {}, postes: {}, publiee: false };
  }
  /* Copie d'une séance vers une autre date : elle repart en brouillon.
     v0.11 : les groupes gardent leur intitulé et leur chasuble, mais pas les joueuses ni les postes (propres à la date) */
  const copieSeance = (src) => { const c = clone(src); c.num = Store.nextNum(); c.publiee = false; delete c.crs; delete c.terrain; c.groupeDe = {}; c.postes = {}; return c; };

  /* Publication (v0.8) : tant que la séance est en brouillon, les joueuses ne voient que sa date (pour la présence) */
  function pubBar(s, iso) {
    const pub = Store.publiee(s);
    return h('div', { class: 'pub-bar' + (pub ? ' on' : '') },
      h('span', { class: 'pub-tag' }, pub ? 'Publiée' : 'Brouillon'),
      h('span', { class: 'pub-t' }, pub
        ? 'Les joueuses voient la trame et les fiches dans leur appli. Tes modifications leur arrivent tout de suite.'
        : 'Les joueuses voient seulement la date, pour répondre à la présence. La trame et les fiches restent cachées.'),
      pub ? h('button', { class: 'btn small ghost', onclick: () => { Store.setPubliee(iso, false); U.toast("Séance retirée de l'appli joueuses"); render(); } }, "Retirer de l'appli joueuses")
        : h('button', { class: 'btn small red', onclick: () => publier(iso) }, 'Publier pour les joueuses'));
  }
  function publier(iso) {
    const s = Store.seance(iso);
    if (!s) return;
    if (!s.blocs.length) { U.toast("Ajoute d'abord au moins un bloc"); return; }
    Store.setPubliee(iso, true); U.toast('Séance publiée pour les joueuses'); render();
  }
  const pubMini = (s) => h('span', { class: 'pub-mini' + (Store.publiee(s) ? ' on' : '') }, Store.publiee(s) ? 'Publiée' : 'Brouillon');
  const blocFromBiblio = (b) => ({ id: U.uid(), format: b.format, duree: b.duree, eau: b.eau || 0,
    lanes: b.lanes.map((l) => ({ id: U.uid(), titre: l.titre, course: l.course, combat: l.combat, staff: [], ficheId: b.ficheId || null })) });

  /* Jour : en-tête avec la date et les onglets Séance / Builder / Compte rendu */
  function dayView(box, iso, mobile) {
    const s = Store.seance(iso);
    const passe = iso <= Store.today();
    if (!dayTab) dayTab = s ? 'seance' : 'builder';
    const evs = Store.events(U.weekStart(iso), U.addDays(U.weekStart(iso), 6));
    const nav = (n) => () => { selIso = U.addDays(iso, n); dayTab = null; render(); };
    const dt = (id, l, dis) => h('button', { class: 'dtab' + (dayTab === id ? ' on' : ''), disabled: dis, onclick: () => { dayTab = id; render(); } }, l);
    box.append(h('div', { class: 'day-head' },
      h('button', { class: 'icon-btn', onclick: nav(-1), 'aria-label': 'Jour précédent' }, '‹'),
      h('div', { class: 'day-id' },
        h('div', { class: 'kicker red' }, s ? `SÉANCE ${s.num}` : 'PAS DE SÉANCE', s ? pubMini(s) : null),
        h('div', { class: 'h-day' }, cap(U.fmtLong(iso)) + ' ' + iso.slice(0, 4)),
        s ? (() => { const slot = h('div', { class: 'ici-slot', 'data-cle': 'seance:' + iso }); remplirPresence(slot); return slot; })() : null),
      h('button', { class: 'icon-btn', onclick: nav(1), 'aria-label': 'Jour suivant' }, '›'),
      h('div', { class: 'dtabs' }, dt('seance', 'Séance', !s), dt('builder', 'Builder'), dt('cr', 'Compte rendu', !s || !passe))),
      evs.length ? h('div', { class: 'week-evs' }, evs.map((e) => h('span', { class: 'ev ' + e.type }, `${e.texte} · ${U.fmtDM(e.debut)}`))) : '');

    if (dayTab === 'seance' && s) seanceView(box, s, iso, mobile);
    else if (dayTab === 'cr' && s && passe) compteRendu(box, s, iso);
    else builder(box, iso, mobile);
  }

  /* Onglet Séance : lecture, exports et partage */
  function seanceView(box, s, iso, mobile) {
    const preview = h('div', { class: 'preview big', html: Render.inline(Render.trame(s, iso)) });
    box.append(pubBar(s, iso), h('div', { class: 'row gap' }, h('button', { class: 'btn', onclick: () => modeTerrain(iso) }, 'Mode terrain')), preview, exportsBox(s, iso, mobile), presencesPanel(iso, s));
  }

  /* Présences déclarées par les joueuses pour une séance F-18 */
  function presencesPanel(iso, s) {
    const e = Store.effectif(iso, s);
    const l = Store.presences(iso);
    const abs = l.filter((p) => p.statut === 'absent'), ret = l.filter((p) => p.statut === 'retard');
    const sans = Store.joueuses().filter((j) => !Store.presence(j.code, iso));
    const row = (p) => h('div', { class: 'pres-row' }, h('b', {}, nomJ(p.code)),
      h('span', { class: 'pres-tag ' + p.statut }, p.statut === 'absent' ? p.motif : `${p.motif}${p.minutes ? ` · ~${p.minutes} min` : ''}`),
      h('span', { class: 'muted' }, p.detail || ''));
    return h('div', { class: 'panel pres-panel' },
      h('div', { class: 'panel-t' }, 'PRÉSENCES'),
      h('div', { class: 'kpis' }, kpi('Présentes', e.ok), kpi('Dont en retard', e.ret), kpi('Blessées', e.bl, e.bl ? 'warn' : ''), kpi('Absentes', e.abs), kpi('Sans réponse', e.sansReponse)),
      abs.length ? [h('div', { class: 'lv-k' }, 'Absentes'), abs.map(row)] : null,
      ret.length ? [h('div', { class: 'lv-k' }, 'En retard'), ret.map(row)] : null,
      sans.length ? h('div', { class: 'note nomargin' }, 'Sans réponse : ', sans.map((j) => h('span', { class: 'nomj sr' }, Store.label(j.code), j.pole ? coq() : null))) : null);
  }
  function fichesDe(s) { return [...new Set(s.blocs.flatMap((b) => b.lanes.map((l) => l.ficheId)).filter(Boolean))].map(Store.fiche).filter(Boolean); }
  function exportsBox(s, iso, mobile) {
    return h('div', { class: 'export' },
      fichesDe(s).length ? h('button', { class: 'btn red', onclick: () => Render.exportTout([Render.trame(s, iso)].concat(fichesDe(s).map((f) => Render.fiche(f, s, iso))), `Seance-${s.num}-${iso}`) }, mobile ? 'Partager trame + fiches' : 'Trame + fiches (PDF)') : null,
      h('button', { class: 'btn ' + (fichesDe(s).length ? 'ghost' : 'red'), onclick: () => Render.exportPNG(Render.trame(s, iso), `Seance-${s.num}-${iso}.png`) }, mobile ? 'Partager la trame' : 'Exporter la trame en PNG'),
      fichesDe(s).map((f) => h('button', { class: 'btn ghost', onclick: () => Render.exportPNG(Render.fiche(f, s, iso), `Fiche-${(f.titre || 'situation').replace(/\W+/g, '-')}-${iso}.png`) }, `${mobile ? 'Partager' : 'Exporter'} la fiche « ${f.titre} »`)));
  }

  /* ---------- Builder ---------- */
  function builder(box, iso, mobile) {
    let s = Store.seance(iso);
    if (!s) {
      const dates = Store.dates().slice().reverse();
      const selCopy = h('select', { class: 'input' }, dates.map((d) => h('option', { value: d }, `Séance ${Store.seance(d).num} · ${U.fmtShort(d)} · ${Store.seance(d).titre}`)));
      box.append(h('div', { class: 'empty' },
        h('div', { class: 'big' }, 'Pas encore de séance ce jour-là.'),
        h('div', { class: 'empty-actions' },
          h('button', { class: 'btn red', onclick: () => { Store.saveSeance(iso, nouvelleSeance()); dayTab = 'builder'; render(); } }, '+ Créer une séance'),
          dates.length ? h('div', { class: 'copy-row' }, selCopy, h('button', { class: 'btn ghost', onclick: () => {
            Store.saveSeance(iso, copieSeance(Store.seance(selCopy.value))); dayTab = 'builder'; render();
          } }, 'Partir de cette séance')) : null)));
      return;
    }

    const preview = h('div', { class: 'preview' });
    const refresh = () => { preview.innerHTML = Render.inline(Render.trame(s, iso)); };
    const refreshSoon = U.debounce(refresh, 150);
    const save = () => { Store.saveSeance(iso, s); refreshSoon(); };
    const editor = h('div', { class: 'editor' });
    const exportSlot = h('div');
    const drawExports = () => U.clear(exportSlot).append(exportsBox(s, iso, mobile));
    const bibEl = biblioPanel((b) => {
      s.blocs.push(blocFromBiblio(b)); save(); drawEditor(); refresh(); drawExports(); U.toast(`« ${b.nom} » ajouté`);
    });
    const apresFiche = () => { drawEditor(); drawExports(); refresh(); bibEl.redraw(); };
    const side = h('div', { class: 'side' }, h('div', { class: 'side-in' },
      h('div', { class: 'row-between' }, h('div', { class: 'kicker' }, 'APERÇU'), h('button', { class: 'btn small ghost', onclick: reglesModal }, "Règles d'entraînement")),
      preview, exportSlot),
      h('div', { class: 'side-in' }, h('div', { class: 'kicker' }, 'BIBLIOTHÈQUE · CLIQUE POUR AJOUTER'), bibEl));
    if (mobile) box.append(h('div', { class: 'note warn' }, 'Le builder est plus confortable sur ordinateur.'));
    box.append(h('div', { class: 'builder' }, editor, side));

    function drawEditor() {
      // on garde la position de la page : reconstruire l'éditeur ne doit pas la faire remonter
      const y = window.scrollY, hgt = editor.offsetHeight;
      editor.style.minHeight = hgt + 'px';
      U.clear(editor);
      requestAnimationFrame(() => { editor.style.minHeight = ''; window.scrollTo(0, y); });
      const inp = (obj, key, o = {}) => {
        const el = h(o.tag || 'input', Object.assign({ class: 'input', value: obj[key] == null ? '' : obj[key] }, o.a || {}));
        el.addEventListener('input', () => { obj[key] = o.num ? (el.value === '' ? '' : +el.value) : el.value; save(); if (o.after) o.after(); });
        return el;
      };
      const infos = h('div', { class: 'meta' });
      const majInfos = () => { infos.textContent = `Durée totale : ${U.fmtDuree(Store.duree(s))} · Combat max : niveau ${Store.contactMax(s) || '-'}`; };
      majInfos();
      editor.append(pubBar(s, iso));
      editor.append(h('div', { class: 'panel' },
        h('div', { class: 'panel-t' }, 'SÉANCE'),
        h('div', { class: 'grid-obj' },
          h('label', { class: 'fld' }, 'N°', inp(s, 'num', { num: true, a: { type: 'number', min: 1 } })),
          h('label', { class: 'fld' }, 'Objectif du jour (titre)', inp(s, 'titre', { tag: 'textarea', a: { rows: 2 } })),
          h('label', { class: 'fld' }, 'Mot du jour', inp(s, 'motDuJour', { a: { placeholder: 'Ex. Exigence' } }))),
        infos,
        h('div', { class: 'row gap' },
          h('button', { class: 'btn small ghost', onclick: dupliquer }, 'Copier vers une autre date'),
          h('button', { class: 'btn small ghost danger', onclick: async () => {
            if (!(await U.confirmer('Supprimer cette séance ?', 'Supprimer'))) return;
            const copie = clone(s); Store.deleteSeance(iso); dayTab = null; render();
            U.undoToast('Séance supprimée', () => { Store.saveSeance(iso, copie); dayTab = 'builder'; render(); });
          } }, 'Supprimer la séance'))));

      const list = h('div', { class: 'blocs' });
      s.blocs.forEach((b, i) => list.append(blocCard(b, i, majInfos)));
      if (!s.blocs.length) list.append(h('div', { class: 'empty small' }, 'Glisse une situation de la bibliothèque ici, ou clique dessus.'));
      dnd(list);
      editor.append(h('div', { class: 'panel' },
        h('div', { class: 'panel-t' }, 'DÉROULÉ'),
        h('div', { class: 'note' }, 'Couleur du bloc = intensité course · poing = intensité combat. Les deux se règlent séparément. Tous les tenus au sternum maximum.'),
        list,
        h('button', { class: 'btn ghost full add', onclick: () => {
          s.blocs.push({ id: U.uid(), format: 'collectif', duree: 15, eau: 0, lanes: [{ id: U.uid(), titre: '', course: 2, combat: 1, staff: [], ficheId: null }] });
          save(); drawEditor(); refresh();
        } }, '+ Bloc vide')));
      editor.append(effectifPanel());
    }

    /* Glisser-déposer : une situation de la bibliothèque, ou un bloc par son numéro */
    function dnd(list) {
      const deposer = (data, pos) => {
        if (data.startsWith('bloc:')) {
          const from = +data.slice(5);
          if (from === pos || from + 1 === pos) return;
          const [x] = s.blocs.splice(from, 1);
          s.blocs.splice(from < pos ? pos - 1 : pos, 0, x);
        } else if (data.startsWith('biblio:')) {
          const bb = Store.biblio().find((x) => x.id === data.slice(7));
          if (!bb) return;
          s.blocs.splice(pos, 0, blocFromBiblio(bb));
          U.toast(`« ${bb.nom} » ajouté`);
        } else return;
        save(); drawEditor(); refresh(); drawExports();
      };
      const cards = [...list.querySelectorAll(':scope > .bloc')];
      cards.forEach((card, i) => {
        const poignee = card.querySelector('.bloc-n');
        poignee.draggable = true; poignee.title = 'Glisse pour déplacer le bloc';
        poignee.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'bloc:' + i); e.dataTransfer.effectAllowed = 'move'; card.classList.add('dragging'); });
        poignee.addEventListener('dragend', () => card.classList.remove('dragging'));
        const apres = (e) => { const r = card.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; };
        card.addEventListener('dragover', (e) => { e.preventDefault(); const a = apres(e); card.classList.toggle('drop-before', !a); card.classList.toggle('drop-after', a); });
        card.addEventListener('dragleave', () => card.classList.remove('drop-before', 'drop-after'));
        card.addEventListener('drop', (e) => { e.preventDefault(); card.classList.remove('drop-before', 'drop-after'); deposer(e.dataTransfer.getData('text/plain'), i + (apres(e) ? 1 : 0)); });
      });
      list.addEventListener('dragover', (e) => { e.preventDefault(); list.classList.add('drop-zone'); });
      list.addEventListener('dragleave', (e) => { if (e.target === list) list.classList.remove('drop-zone'); });
      list.addEventListener('drop', (e) => { list.classList.remove('drop-zone'); if (e.target === list || e.target.classList.contains('empty')) { e.preventDefault(); deposer(e.dataTransfer.getData('text/plain'), s.blocs.length); } });
    }

    function blocCard(b, i, majInfos) {
      const move = (d) => { const j = i + d; if (j < 0 || j >= s.blocs.length) return; [s.blocs[i], s.blocs[j]] = [s.blocs[j], s.blocs[i]]; save(); drawEditor(); refresh(); };
      const fmt = h('select', { class: 'input sm' }, U.FORMATS.map((t) => h('option', { value: t.id, selected: t.id === b.format }, t.sub ? `${t.label} (${t.sub})` : t.label)));
      fmt.addEventListener('change', () => {
        b.format = fmt.value;
        if (b.format === 'separe' && b.lanes.length === 1) {
          const l0 = b.lanes[0];
          l0.titre = l0.titre && !/^Avants/.test(l0.titre) ? 'Avants : ' + l0.titre : (l0.titre || 'Avants : ');
          b.lanes.push({ id: U.uid(), titre: '3/4 : ', course: l0.course, combat: l0.combat, staff: [], ficheId: null });
        }
        save(); drawEditor(); refresh();
      });
      const duree = h('input', { class: 'input sm num', type: 'number', min: 1, max: 120, value: b.duree });
      duree.addEventListener('input', () => { b.duree = +duree.value || 0; save(); majInfos(); });
      const dChips = h('span', { class: 'quick' }, [5, 10, 15, 20, 30].map((m) => h('button', { class: 'chip sm' + (+b.duree === m ? ' on' : ''), onclick: () => { b.duree = m; save(); drawEditor(); refresh(); } }, `${m}'`)));
      const eau = h('select', { class: 'input sm' }, [0, 1, 2, 3].map((n) => h('option', { value: n, selected: +b.eau === n }, n ? `Eau ${n}'` : "Pas d'eau")));
      eau.addEventListener('change', () => { b.eau = +eau.value; save(); majInfos(); });
      const versBiblio = async () => {
        const nom = await U.ask('Nom de la situation dans la bibliothèque', (b.lanes[0].titre || 'Situation').split('\n')[0].slice(0, 48));
        if (!nom) return;
        Store.saveBiblio({ id: 'b-' + U.uid(), nom, format: b.format, duree: b.duree, eau: 0, source: 'Staff', ficheId: b.lanes[0].ficheId || null,
          lanes: b.lanes.map((l) => ({ titre: l.titre, course: l.course, combat: l.combat })) });
        U.toast('Ajoutée à la bibliothèque');
      };
      return h('div', { class: 'bloc', style: { '--c': U.blocCouleur(b) } },
        h('div', { class: 'bloc-head' },
          h('span', { class: 'bloc-n' }, i + 1), fmt,
          h('label', { class: 'inline' }, duree, ' min'), dChips, eau,
          h('span', { class: 'grow' }),
          h('button', { class: 'icon-btn sm', title: 'Monter', onclick: () => move(-1) }, '↑'),
          h('button', { class: 'icon-btn sm', title: 'Descendre', onclick: () => move(1) }, '↓'),
          h('button', { class: 'icon-btn sm', title: 'Dupliquer', onclick: () => { const c = clone(b); c.id = U.uid(); c.lanes.forEach((l) => { l.id = U.uid(); }); s.blocs.splice(i + 1, 0, c); save(); drawEditor(); refresh(); } }, '⧉'),
          h('button', { class: 'icon-btn sm', title: 'Enregistrer dans la bibliothèque', onclick: versBiblio }, '★'),
          h('button', { class: 'icon-btn sm danger', title: 'Supprimer', onclick: () => {
            const avant = clone(s.blocs);
            s.blocs.splice(i, 1);
            save(); drawEditor(); refresh(); drawExports();
            U.undoToast(`Bloc ${i + 1} supprimé`, () => { s.blocs = avant; save(); drawEditor(); refresh(); drawExports(); });
          } }, '✕')),
        h('div', { class: 'lanes n' + b.lanes.length }, b.lanes.map((l, k) => laneCard(b, l, k))),
        b.lanes.length < 3 ? h('button', { class: 'link', onclick: () => { b.lanes.push({ id: U.uid(), titre: '', course: b.lanes[0].course, combat: b.lanes[0].combat, staff: [], ficheId: null }); save(); drawEditor(); refresh(); } }, '+ Atelier en parallèle') : null);
    }

    function laneCard(b, l, k) {
      l.staff = l.staff || [];
      const ta = h('textarea', { class: 'input', rows: 2, placeholder: 'Contenu de la situation', value: l.titre });
      ta.addEventListener('input', () => { l.titre = ta.value; save(); });
      const picker = (key, label, desc) => h('div', { class: 'lv-pick' },
        h('span', { class: 'lv-k' }, label),
        h('span', { class: 'lv-chips' }, [1, 2, 3, 4].map((n) => h('button', {
          class: 'lv' + (l[key] === n ? ' on' : ''), style: { '--c': U.LV[n], '--t': U.lvInk(n) }, title: desc(n),
          onclick: () => { l[key] = n; save(); drawEditor(); refresh(); },
        }, n))),
        h('span', { class: 'lv-desc' }, desc(l[key])));
      const staffBox = h('div', { class: 'staff-pick' }, Store.staff().map((p) => {
        const a = l.staff.find((x) => x.id === p.id);
        const sel = a ? h('select', { class: 'role' }, U.ROLES.map((r) => h('option', { value: r, selected: a.role === r }, r))) : null;
        if (sel) sel.addEventListener('change', () => { a.role = sel.value; save(); });
        return h('span', { class: 'sp' + (a ? ' on' : ''), style: { '--c': p.couleur } },
          h('button', { class: 'sp-n', onclick: () => {
            l.staff = a ? l.staff.filter((x) => x.id !== p.id) : l.staff.concat({ id: p.id, role: l.staff.length ? 'Feedback' : 'Anime' });
            save(); drawEditor(); refresh();
          } }, p.nom), sel);
      }));
      const f = l.ficheId ? Store.fiche(l.ficheId) : null;
      const autres = Object.values(Store.s.fiches).filter((x) => x.id !== l.ficheId);
      const choisir = h('select', { class: 'input sm' }, h('option', { value: '' }, 'Reprendre une fiche…'), autres.map((x) => h('option', { value: x.id }, x.titre)));
      choisir.addEventListener('change', () => { if (choisir.value) { l.ficheId = choisir.value; save(); drawEditor(); drawExports(); } });
      return h('div', { class: 'lane' },
        b.lanes.length > 1 ? h('div', { class: 'lane-t' }, `Atelier ${k + 1}`, h('button', { class: 'link danger', onclick: () => { const [x] = b.lanes.splice(k, 1); save(); drawEditor(); refresh(); U.undoToast('Atelier retiré', () => { b.lanes.splice(k, 0, x); save(); drawEditor(); refresh(); }); } }, 'retirer')) : null,
        ta,
        U.isVideo(b) ? h('div', { class: 'note nomargin' }, "Vidéo : pas d'intensité course ni combat. Le bloc compte dans la durée de la séance.")
          : [picker('course', 'Course', (n) => `${n} · ${U.COURSE[n] || ''}`),
            picker('combat', 'Combat', (n) => `${n} · ${(window.REGLES.combat[n] || {}).tenu || ''}`)],
        h('div', { class: 'lv-k' }, 'Staff et rôle'),
        staffBox,
        h('div', { class: 'fiche-row' },
          f ? [h('span', { class: 'chip on' }, `Fiche « ${f.titre} »`),
            h('button', { class: 'btn small', onclick: () => ficheEditor(f, s, iso, apresFiche) }, 'Ouvrir'),
            h('button', { class: 'link', onclick: () => { l.ficheId = null; save(); drawEditor(); drawExports(); } }, 'détacher')]
            : [h('button', { class: 'btn small ghost', onclick: () => {
              const t0 = (l.titre || 'Situation').split('\n')[0].replace(/^(Avants|3\/4) : /, '');
              const nf = { id: 'f-' + U.uid(), titre: t0.length <= 40 ? t0 : t0.slice(0, 41).replace(/\s+\S*$/, ''), but: '', lancement: '', consignesAtt: '', consignesDef: '', evolutions: '', comportements: '', rotation: b.duree ? `${b.duree}'` : '', roleStaff: '', schema: { items: [], fleches: [] } };
              Store.saveFiche(nf); l.ficheId = nf.id; save(); drawEditor(); drawExports();
              ficheEditor(nf, s, iso, apresFiche);
            } }, '+ Fiche situation'), autres.length ? choisir : null]),
        f ? biblioFicheBtn(f, b, l, () => { bibEl.redraw(); drawEditor(); }) : null);
    }

    /* Effectif et groupes (v0.11, à la place de l'orga terrain) : les joueuses présentes à la séance, leur poste
       du jour (saisi à la main), et jusqu'à 6 groupes, chacun avec sa chasuble (noir = sans chasuble).
       Un clic dans le tableau place la joueuse dans un groupe ; un second clic l'en retire. */
    function effectifPanel() {
      const panel = h('div', { class: 'panel eff-panel' });
      const chas = (id, w) => h('span', { class: 'chas', html: U.chasubleSvg(id, w) });
      const draw = () => {
        s.groupes = s.groupes || [];
        const de = s.groupeDe || {}, postes = s.postes || {};
        const ef = Store.effectif(iso, s);
        const ids = new Set(s.groupes.map((g) => g.id));
        const presentes = Store.presentes(iso);
        // une joueuse placée dans un groupe puis déclarée absente reste dans le tableau, pour l'en retirer
        const absentes = Store.joueuses().filter((j) => ids.has(de[j.code]) && !presentes.includes(j));
        const nb = (g) => presentes.filter((j) => de[j.code] === g.id).length;
        const heads = [];
        const placer = (code, gid) => {
          s.groupeDe = s.groupeDe || {};
          if (s.groupeDe[code] === gid) delete s.groupeDe[code]; else s.groupeDe[code] = gid;
          save(); draw();
        };
        const ajouter = () => {
          if (s.groupes.length >= U.GROUPES_MAX) return;
          const prises = s.groupes.map((g) => g.couleur);
          const c = (U.CHASUBLES.find((x) => !prises.includes(x.id)) || U.CHASUBLES[0]).id;
          s.groupes.push({ id: 'g' + U.uid(), nom: U.chasuble(c).nom, couleur: c });
          save(); draw();
        };
        const retirer = (g) => {
          const k = s.groupes.indexOf(g);
          const membres = Object.keys(s.groupeDe || {}).filter((c) => s.groupeDe[c] === g.id);
          const copie = clone(g);
          s.groupes.splice(k, 1);
          membres.forEach((c) => { delete s.groupeDe[c]; });
          save(); draw();
          U.undoToast(`Groupe « ${g.nom || k + 1} » retiré`, () => {
            s.groupes.splice(Math.min(k, s.groupes.length), 0, copie);
            s.groupeDe = s.groupeDe || {};
            membres.forEach((c) => { if (!s.groupeDe[c]) s.groupeDe[c] = copie.id; });
            save(); draw();
          });
        };
        const carte = (g, k) => {
          const nom = h('input', { class: 'input sm grp-nom', value: g.nom || '', placeholder: 'Intitulé, ex. Chasuble rouge', maxlength: 30, 'aria-label': `Intitulé du groupe ${k + 1}` });
          nom.addEventListener('input', () => { g.nom = nom.value; save(); if (heads[k]) heads[k].textContent = g.nom || `Groupe ${k + 1}`; });
          const couleurs = h('span', { class: 'chas-pick' }, U.CHASUBLES.map((c) => h('button', {
            class: 'chas-btn' + (g.couleur === c.id ? ' on' : ''), title: c.label, 'aria-label': c.label,
            onclick: () => {
              // l'intitulé suit la couleur tant qu'il n'a pas été changé à la main
              if (!g.nom || g.nom === U.chasuble(g.couleur).nom) g.nom = c.nom;
              g.couleur = c.id; save(); draw();
            },
          }, chas(c.id, 18))));
          const n = nb(g);
          return h('div', { class: 'grp', style: { '--c': U.chasuble(g.couleur).c } },
            chas(g.couleur, 26), nom, couleurs,
            h('span', { class: 'grp-nb' }, `${n} joueuse${n > 1 ? 's' : ''}`),
            h('button', { class: 'icon-btn sm danger', title: 'Retirer le groupe', onclick: () => retirer(g) }, '✕'));
        };
        const ligne = (j) => {
          const st = Store.statut(j.code, iso) || {};
          const abs = absentes.includes(j);
          // liste des postes au clic, et saisie libre pour un cas à part
          const poste = h('input', { class: 'input sm poste', value: postes[j.code] || '', placeholder: 'Choisir', maxlength: 14, list: 'postes-f18', 'aria-label': `Poste du jour de ${Store.nom(j.code)}` });
          poste.addEventListener('input', () => {
            s.postes = s.postes || {};
            if (poste.value.trim()) s.postes[j.code] = poste.value; else delete s.postes[j.code];
            save();
          });
          return h('tr', { class: abs ? 'abs' : '' },
            h('td', { class: 'b' }, h('span', { class: 'nomj' }, Store.nom(j.code), j.pole ? coq() : null),
              st.statut === 'retard' ? h('span', { class: 'pres-tag retard sm' }, 'retard') : null,
              abs ? h('span', { class: 'pres-tag absent sm' }, 'absente') : null),
            h('td', {}, poste),
            s.groupes.map((g) => {
              const on = de[j.code] === g.id;
              return h('td', { class: 'c' }, h('button', {
                class: 'grp-cell' + (on ? ' on' : ''), style: { '--c': U.chasuble(g.couleur).c },
                title: on ? `Retirer de « ${g.nom} »` : `Mettre dans « ${g.nom} »`, onclick: () => placer(j.code, g.id),
              }, on ? chas(g.couleur, 16) : null));
            }));
        };
        const lignes = presentes.concat(absentes);
        U.clear(panel).append(
          h('datalist', { id: 'postes-f18' }, U.POSTES.map((p) => h('option', { value: p }))),
          h('div', { class: 'panel-t' }, 'EFFECTIF'),
          h('div', { class: 'eff-auto' }, `OK ${ef.ok}${ef.ret ? ` (dont ${ef.ret} en retard)` : ''} · BL ${ef.bl} · ABS ${ef.abs} · ${ef.sansReponse} sans réponse`),
          h('div', { class: 'note nomargin' }, s.groupes.length
            ? 'Clique dans la colonne d\'un groupe pour y placer la joueuse, une seconde fois pour l\'en retirer.'
            : 'Le tableau liste les joueuses présentes (les autres arrivent dès qu\'elles répondent). Ajoute un groupe pour les répartir.'),
          s.groupes.length ? h('div', { class: 'grp-list' }, s.groupes.map(carte)) : null,
          h('button', { class: 'btn ghost full add', disabled: s.groupes.length >= U.GROUPES_MAX, onclick: ajouter },
            s.groupes.length >= U.GROUPES_MAX ? `${U.GROUPES_MAX} groupes au maximum` : '+ Groupe'),
          lignes.length ? h('div', { class: 'table-wrap grp-wrap' }, h('table', { class: 'tbl grp-tbl' },
            h('thead', {}, h('tr', {},
              h('th', {}, `Joueuse (${presentes.length})`),
              h('th', {}, 'Poste du jour'),
              s.groupes.map((g, k) => h('th', { class: 'c', title: g.nom || '' }, h('span', { class: 'grp-th' }, chas(g.couleur, 14), heads[k] = h('span', { class: 'grp-th-n' }, g.nom || `Groupe ${k + 1}`)))))),
            h('tbody', {}, lignes.map(ligne))))
            : h('div', { class: 'empty small' }, 'Aucune joueuse présente pour l\'instant.'));
      };
      draw();
      return panel;
    }

    function dupliquer() {
      const d = h('input', { type: 'date', class: 'input', value: U.addDays(iso, 7) });
      const close = U.modal('Copier la séance', h('div', { class: 'stack' },
        h('div', { class: 'meta' }, `Séance ${s.num} · ${s.titre}`),
        h('label', { class: 'fld' }, 'Vers la date', d),
        h('button', { class: 'btn red', onclick: async () => {
          if (!d.value) return;
          if (Store.seance(d.value) && !(await U.confirmer('Il y a déjà une séance ce jour-là. La remplacer ?', 'Remplacer'))) return;
          Store.saveSeance(d.value, copieSeance(s));
          close(); selIso = d.value; dayTab = 'builder'; cursor = d.value.slice(0, 8) + '01'; render(); U.toast('Séance copiée en brouillon');
        } }, 'Copier')));
    }

    refresh(); drawExports(); drawEditor();
  }

  /* Bibliothèque de situations : recherche, filtre par format, ajout d'un clic */
  function biblioPanel(onAdd) {
    let q = '', fmt = '';
    const list = h('div', { class: 'bib-list' });
    const search = h('input', { class: 'input', placeholder: 'Chercher : touche, australien, plaquage…' });
    search.addEventListener('input', () => { q = search.value.toLowerCase(); draw(); });
    const filters = h('div', { class: 'bib-filters' });
    function draw() {
      U.clear(filters).append(...[{ id: '', label: 'Tous' }].concat(U.FORMATS).map((f) => h('button', { class: 'chip sm' + (fmt === f.id ? ' on' : ''), onclick: () => { fmt = f.id; draw(); } }, f.label)));
      const items = Store.biblio().filter((b) => (!fmt || b.format === fmt) && (!q || (b.nom + ' ' + b.lanes.map((l) => l.titre).join(' ')).toLowerCase().includes(q)));
      U.clear(list).append(...(items.length ? items.map((b) => h('div', { class: 'bib-item', draggable: 'true', title: 'Clique pour ajouter, ou glisse dans le déroulé', ondragstart: (e) => { e.dataTransfer.setData('text/plain', 'biblio:' + b.id); e.dataTransfer.effectAllowed = 'copy'; }, onclick: () => onAdd(b) },
        h('span', { class: 'bib-f' }, U.formatLabel(b.format)),
        h('span', { class: 'bib-n' }, b.nom, b.ficheId ? h('span', { class: 'bib-fiche' }, 'fiche') : null),
        h('span', { class: 'bib-m' }, `${b.duree}'`, U.isVideo(b) ? null : [lvTag(Math.max(...b.lanes.map((l) => l.course || 1)), 'Course'), lvTag(Math.max(...b.lanes.map((l) => l.combat || 1)), 'Combat')]),
        h('button', { class: 'chip-x', title: 'Retirer de la bibliothèque', onclick: (e) => { e.stopPropagation(); Store.deleteBiblio(b.id); draw(); U.undoToast(`« ${b.nom} » retirée`, () => { Store.saveBiblio(b); draw(); }); } }, '✕')))
        : [h('div', { class: 'note' }, 'Aucune situation ne correspond.')]));
    }
    draw();
    const el = h('div', { class: 'bib' });
    el.redraw = draw; // une fiche ajoutée depuis le builder apparaît tout de suite
    const imp = Store.biblio().length ? null : h('button', { class: 'btn small red', onclick: () => {
      Demo.FICHES.forEach((f) => { if (!Store.fiche(f.id)) Store.saveFiche(JSON.parse(JSON.stringify(f))); });
      Demo.BIBLIO.forEach((b) => Store.saveBiblio(JSON.parse(JSON.stringify(b))));
      imp.remove(); draw(); U.toast(`${Demo.BIBLIO.length} situations importées`);
    } }, `Importer la bibliothèque de départ (${Demo.BIBLIO.length} situations)`);
    el.append(...[imp, search, filters, list].filter(Boolean));
    return el;
  }

  /* Fiche situation -> bibliothèque (v0.8) : bouton sous la fiche, la situation et sa fiche se posent ensuite d'un clic */
  const ficheEnBiblio = (f) => Store.biblio().find((x) => x.ficheId === f.id) || null;
  function ficheVersBiblio(f, b, l, apres) {
    if (ficheEnBiblio(f)) { U.toast('Cette fiche est déjà dans la bibliothèque'); return; }
    const item = {
      id: 'b-' + U.uid(), nom: String(f.titre || (l && l.titre) || 'Situation').split('\n')[0].slice(0, 48),
      format: b ? b.format : 'collectif', duree: b ? +b.duree || 15 : 15, eau: 0, source: 'Staff', ficheId: f.id,
      lanes: [{ titre: l ? l.titre : f.titre, course: l ? l.course : 2, combat: l ? l.combat : 1 }],
    };
    Store.saveBiblio(item);
    if (apres) apres();
    U.undoToast(`« ${item.nom} » ajoutée à la bibliothèque`, () => { Store.deleteBiblio(item.id); if (apres) apres(); });
  }
  function biblioFicheBtn(f, b, l, apres) {
    const dans = ficheEnBiblio(f);
    return h('div', { class: 'fiche-bib' }, dans
      ? h('span', { class: 'bib-ok' }, `★ Dans la bibliothèque : « ${dans.nom} »`)
      : h('button', { class: 'btn small ghost', onclick: () => ficheVersBiblio(f, b, l, apres) }, '★ Ajouter à la bibliothèque'));
  }

  /* Règles d'entraînement : l'affiche et les échelles */
  function reglesModal() {
    const R = window.REGLES;
    U.modal("Règles d'entraînement", h('div', { class: 'stack' },
      h('img', { src: 'regles-affiche.png', class: 'affiche', alt: "Affiche des règles d'entraînement" }),
      h('div', { class: 'note' }, R.sternum),
      h('table', { class: 'tbl rules' },
        h('thead', {}, h('tr', {}, ['Combat', 'Type de tenu', 'Porteuse', 'Défenseuse', 'Soutien défensif', 'Ruck'].map((t) => h('th', {}, t)))),
        h('tbody', {}, [1, 2, 3].map((n) => h('tr', {}, h('td', {}, lvTag(n, 'Combat')), ['tenu', 'porteuse', 'defenseuse', 'soutien', 'ruck'].map((k) => h('td', { class: 'wrap' }, R.combat[n][k])))),
          h('tr', {}, h('td', {}, lvTag(4, 'Combat')), h('td', { class: 'wrap', colspan: 5 }, 'Règles match'))))), { wide: true });
  }

  /* ---------- Fiche situation ---------- */
  function ficheEditor(f, s, iso, onDone) {
    const prev = h('div', { class: 'preview' });
    const refresh = U.debounce(() => { prev.innerHTML = Render.inline(Render.fiche(f, s, iso)); }, 120);
    const save = () => { Store.saveFiche(f); refresh(); };
    const champs = [];
    const fld = (key, label, rows) => {
      const el = h(rows ? 'textarea' : 'input', { class: 'input', rows: rows || null, value: f[key] || '' });
      el.addEventListener('input', () => { f[key] = el.value; save(); });
      champs.push([el, key]);
      return h('label', { class: 'fld' }, label, el);
    };
    f.schema = f.schema || { items: [], fleches: [] };
    const schemaEd = SchemaEditor.multi(f, save); // v0.12 : jusqu'à 4 pages
    const ici = h('div', { class: 'ici-slot', 'data-cle': 'fiche:' + f.id, 'data-quoi': 'fiche' });
    // la situation de la séance qui porte cette fiche (format, temps, intensités pour la bibliothèque)
    const ctx = (() => { for (const b of s.blocs) { const l = b.lanes.find((x) => x.ficheId === f.id); if (l) return { b, l }; } return {}; })();
    const bibSlot = h('div');
    const drawBib = () => U.clear(bibSlot).append(biblioFicheBtn(f, ctx.b, ctx.l, drawBib));
    drawBib();
    const body = h('div', { class: 'fiche-ed' },
      h('div', { class: 'fiche-form' },
        h('div', { class: 'note nomargin' }, 'Le format, le temps, les intensités et les rôles du staff viennent de la situation dans le builder.'),
        fld('titre', 'Titre de la situation'),
        fld('but', 'But de la situation', 2),
        h('div', { class: 'grid-2' }, fld('lancement', 'Lancement', 2), fld('rotation', 'Rotation / timing', 2)),
        // v0.12 : consignes séparées attaque / défense ; l'ancienne case « Consignes » ne reste que si elle est remplie
        String(f.consignes || '').trim() ? fld('consignes', 'Consignes communes (ancienne case)', 2) : null,
        h('div', { class: 'grid-2' }, fld('consignesAtt', 'Consignes attaque', 4), fld('consignesDef', 'Consignes défense', 4)),
        fld('comportements', 'Comportements attendus', 4),
        fld('evolutions', 'Évolutions', 3),
        fld('roleStaff', 'Rôle staff (en plus des rôles du builder)', 2)),
      h('div', { class: 'fiche-right' },
        ici,
        h('div', { class: 'panel-t' }, 'SCHÉMA'),
        schemaEd,
        h('div', { class: 'panel-t' }, 'APERÇU'),
        prev,
        h('button', { class: 'btn red', onclick: () => Render.exportPNG(Render.fiche(f, s, iso), `Fiche-${(f.titre || 'situation').replace(/\W+/g, '-')}-${iso}.png`) }, 'Exporter la fiche en PNG'),
        bibSlot));
    refresh();
    /* v0.10 : fenêtre ouverte, les modifications d'un autre coach sur cette fiche (ou sur sa séance) arrivent
       à la synchro suivante. Le champ où l'on écrit n'est pas touché ; il garde ce qu'on y tape. */
    const maj = () => {
      if (!Store.fiche(f.id)) { U.toast('Cette fiche a été supprimée par un autre coach'); fermer(); return; }
      champs.forEach(([el, key]) => { if (el !== document.activeElement && el.value !== (f[key] || '')) el.value = f[key] || ''; });
      schemaEd.majDistant();
      drawBib();
      refresh();
    };
    ficheOuverte = { id: f.id, maj };
    const fermer = U.modal(`Fiche situation · Séance ${s.num}`, body, { wide: true, onClose: () => { if (ficheOuverte && ficheOuverte.id === f.id) ficheOuverte = null; onDone(); } });
    remplirPresence(ici);
  }

  /* ---------- Compte rendu : chaque coach remplit le sien, on compare ---------- */
  function compteRendu(box, s, iso) {
    const moi = Store.moi();
    const mien = Store.cr(s, moi);
    const save = () => Store.saveCR(iso, s, mien);
    const sefs = Store.joueuses().map((j) => Store.sef(j.code, iso)).filter(Boolean);
    const rpes = Store.joueuses().map((j) => Store.rpeClub(j.code, iso)).filter(Boolean);
    const moy = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : null);
    const sefM = moy(sefs.map(Store.sefScore)), rpeM = moy(rpes.map((e) => e.rpe)), srpeM = Store.srpeReel(iso);
    const lundi = U.weekStart(iso), cible = Store.cible(lundi), sem = Store.srpeSemaine(lundi);
    const ef = Store.effectif(iso, s);
    const segs = h('div', { class: 'segs w-320' });
    const drawSegs = () => U.clear(segs).append(...[['oui', 'Oui'], ['non', 'Non']].map(([v, l]) => h('button', {
      class: 'seg' + (mien.objectif === v ? ' on ' + v : ''), onclick: () => { mien.objectif = v; save(); drawSegs(); drawAutres(); },
    }, l)));
    const ta = (key, ph) => { const el = h('textarea', { class: 'input', rows: 5, placeholder: ph, value: mien[key] || '' }); el.addEventListener('input', () => { mien[key] = el.value; save(); drawAutres(); }); return el; };
    const autres = h('div', { class: 'cr-autres' });
    function drawAutres() {
      const ids = Object.keys(s.crs || {}).filter((id) => { const c = s.crs[id]; return c.objectif || c.plus || c.axes; });
      const oui = ids.filter((id) => s.crs[id].objectif === 'oui').length, non = ids.filter((id) => s.crs[id].objectif === 'non').length;
      U.clear(autres).append(
        h('div', { class: 'row-between' }, h('div', { class: 'panel-t' }, 'LES COMPTES RENDUS DU STAFF'),
          h('div', { class: 'cr-bilan' }, ids.length ? `Objectif rempli : ${oui} oui · ${non} non` : 'Aucun compte rendu pour l\'instant')),
        h('div', { class: 'cr-grid' }, ids.map((id) => {
          const c = s.crs[id], p = Store.staffById(id) || { nom: id, couleur: '#6B6862' };
          return h('div', { class: 'cr-card' + (id === moi ? ' moi' : '') },
            h('div', { class: 'cr-who' }, h('span', { class: 'cr-av', style: { background: p.couleur } }, id), h('b', {}, p.nom + (id === moi ? ' (toi)' : '')),
              c.objectif ? h('span', { class: 'cr-obj ' + c.objectif }, c.objectif === 'oui' ? 'Objectif rempli' : 'Objectif non rempli') : null),
            h('div', { class: 'cr-k plus' }, 'Points +'), h('div', { class: 'cr-t' }, c.plus || '-'),
            h('div', { class: 'cr-k axes' }, "Axes d'amélioration"), h('div', { class: 'cr-t' }, c.axes || '-'));
        })));
    }
    drawSegs(); drawAutres();
    box.append(h('div', { class: 'cr' },
      h('div', { class: 'panel' },
        h('div', { class: 'row-between' }, h('div', { class: 'panel-t' }, 'MON COMPTE RENDU'), h('span', { class: 'note nomargin' }, `Signé ${Store.staffById(moi).nom}`)),
        h('div', { class: 'big' }, s.titre || 'Objectif non renseigné'),
        h('div', { class: 'q-t sm' }, 'Objectif rempli ?'), segs,
        h('div', { class: 'grid-2' },
          h('div', {}, h('div', { class: 'panel-t plus' }, 'POINTS +'), ta('plus', 'Ce qui a bien fonctionné')),
          h('div', {}, h('div', { class: 'panel-t axes' }, "AXES D'AMÉLIORATION"), ta('axes', "Ce qu'on doit corriger à la prochaine séance")))),
      h('div', { class: 'panel' }, autres),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-t' }, 'LES CHIFFRES DE LA SÉANCE'),
        h('div', { class: 'kpis six' },
          kpi('Présentes', `${ef.ok}/${Store.joueuses().length}`),
          kpi('SEF moyen', sefM ? sefM.toFixed(1) + '/25' : '-'),
          kpi('RPE moyen', rpeM ? rpeM.toFixed(1) : '-'),
          kpi('sRPE de la séance', srpeM ? Math.round(srpeM) + ' UA' : '-'),
          kpi('Pôle, semaine : cible', cible ? cible + ' UA' : '-'),
          kpi('Pôle, semaine : réel', sem.pole ? Math.round(sem.pole) + ' UA' : '-', cible && sem.pole && Math.abs(sem.pole - cible) / cible > 0.15 ? 'warn' : '')),
        h('div', { class: 'note' }, `${sefs.length} SEF et ${rpes.length} RPE F-18 remplis. La sRPE de la semaine concerne les joueuses du pôle et compte toutes leurs séances déclarées.`))));
  }

  /* ---------- Ressources (v0.13) : le plan de saison et le projet de jeu au même endroit (demande de Matthieu, 2026-12-08 ;
     onglet nommé « Ressources » à sa demande) */
  let saisonVue = 'plan';
  function saisonTab(main) {
    const s = (id, l) => h('button', { class: 'seg' + (saisonVue === id ? ' on' : ''), onclick: () => { saisonVue = id; render(); } }, l);
    main.append(h('div', { class: 'saison-barre' }, h('div', { class: 'segs' }, s('plan', 'Plan de saison'), s('projet', 'Projet de jeu'))));
    if (saisonVue === 'projet') ProjetJeu.vue(main, { staff: true, redessiner: render });
    else planifTab(main);
  }

  /* ---------- Plan de saison : une colonne par semaine (modèle « annual training plan ») ----------
     Lignes : temps forts, séances F-18, un contenu par ligne (comme les colonnes de l'Excel),
     puis le bloc Pôle Espoir : séances prévues, sRPE cible, sRPE réelle, graphique, RPE remplis. */
  const VUES = [
    { l: 'Tout', on: null },
    { l: 'Rugby', on: ['tf', 'seances', 'collectif', 'troisquarts', 'avants', 'septs', 'hors7'] },
    { l: 'Prépa physique', on: ['tf', 'seances', 'pp_salle', 'pp_terrain'] },
  ];
  const COLW = 112;
  function planifTab(main) {
    const off = agOff();
    const today = Store.today(), cur = U.weekStart(today);
    const ent = Store.s.planif.entries || [];
    const debut = U.weekStart([...ent.map((e) => e.debut), Store.dates()[0] || today].sort()[0]);
    const finData = [...ent.map((e) => e.fin), Store.dates().slice(-1)[0] || today, U.addDays(today, 70)].sort().pop();
    const weeks = [];
    for (let w = debut; w <= finData; w = U.addDays(w, 7)) weeks.push(w);
    const col = (w) => weeks.indexOf(w);
    const tpl = `190px repeat(${weeks.length}, ${COLW}px)`;
    const grid = (cls, nRows, label, sub) => {
      const g = h('div', { class: 'ps-row ' + (cls || ''), style: { gridTemplateColumns: tpl, gridTemplateRows: `repeat(${Math.max(1, nRows)}, minmax(${cls === 'contenu' ? 56 : 36}px, auto))` } });
      g.append(h('div', { class: 'ps-lab', style: { gridRow: `1 / span ${Math.max(1, nRows)}` } }, h('b', {}, label), sub ? h('span', {}, sub) : null));
      return g;
    };
    const fond = (g, nRows, onAdd) => weeks.forEach((w, i) => g.append(h('div', {
      class: 'ps-cell' + (w === cur ? ' cur' : ''), style: { gridColumn: `${i + 2}`, gridRow: `1 / span ${Math.max(1, nRows)}` },
      onclick: onAdd ? () => onAdd(w) : null,
    })));
    const lanesDe = (items) => {
      const lanes = [];
      items.forEach((it) => { let k = 0; while (lanes[k] && lanes[k].some((o) => !(it.b < o.a || it.a > o.b))) k++; (lanes[k] = lanes[k] || []).push(it); it.lane = k; });
      return Math.max(1, lanes.length);
    };
    const body = h('div', { class: 'ps-grid', style: { width: `${190 + weeks.length * COLW}px` } });

    // en-têtes : mois puis semaines
    const mois = h('div', { class: 'ps-row ps-head', style: { gridTemplateColumns: tpl } }, h('div', { class: 'ps-lab' }, h('b', {}, 'Saison 2026-2027')));
    let k0 = 0;
    weeks.forEach((w, i) => {
      const m = U.addDays(w, 3).slice(0, 7);
      if (i === weeks.length - 1 || U.addDays(weeks[i + 1], 3).slice(0, 7) !== m) {
        const d = U.parse(m + '-01');
        mois.append(h('div', { class: 'ps-mois', style: { gridColumn: `${k0 + 2} / ${i + 3}` } }, `${cap(U.MOIS[d.getMonth()])} ${d.getFullYear()}`));
        k0 = i + 1;
      }
    });
    const sems = h('div', { class: 'ps-row ps-head2', style: { gridTemplateColumns: tpl } }, h('div', { class: 'ps-lab' }, h('span', {}, 'Semaine')));
    weeks.forEach((w, i) => {
      const lab = (ent.find((e) => e.label && U.weekStart(e.debut) === w) || {}).label;
      sems.append(h('div', { class: 'ps-sem' + (w === cur ? ' cur' : ''), style: { gridColumn: `${i + 2}` } },
        h('b', {}, 'S' + isoWeek(w)), h('span', {}, `${U.fmtDM(w)}`)));
    });
    body.append(mois, sems);

    // temps forts
    if (!off.includes('tf')) {
      const items = Store.entries(weeks[0], U.addDays(weeks[weeks.length - 1], 6)).filter((e) => e.agenda === 'tf')
        .map((e) => ({ e, a: Math.max(0, col(U.weekStart(e.debut))), b: Math.max(0, col(U.weekStart(e.fin))) }));
      items.sort((x, y) => x.a - y.a);
      // un temps fort par case : on empile dans la semaine
      const parSem = {};
      items.forEach((it) => { it.lane = (parSem[it.a] = (parSem[it.a] || 0) + 1) - 1; it.b = it.a; });
      const n = Math.max(1, ...Object.values(parSem));
      const g = grid('tf', n, 'Temps forts', 'matchs, tests, repos');
      fond(g, n, (w) => entryModal({ agenda: 'tf', type: 'match', debut: U.addDays(w, 5), fin: U.addDays(w, 6), texte: '' }));
      items.forEach((it) => g.append(h('div', {
        class: 'ps-tf ' + (it.e.type || ''), style: { gridColumn: `${it.a + 2}`, gridRow: `${it.lane + 1}` }, title: `${it.e.texte} · ${U.fmtDM(it.e.debut)}`,
        onclick: (ev) => { ev.stopPropagation(); entryModal(it.e); },
      }, h('span', { class: 'ps-d' }, U.fmtDM(it.e.debut)), ' ', it.e.texte)));
      body.append(g);
    }
    // séances F-18
    if (!off.includes('seances')) {
      const g = grid('', 1, 'Séances F-18', 'clic pour ouvrir');
      fond(g, 1);
      weeks.forEach((w, i) => {
        const ds = Store.seancesSemaine(w);
        if (ds.length) g.append(h('div', { class: 'ps-seances', style: { gridColumn: `${i + 2}`, gridRow: '1' } },
          ds.map((d) => h('button', { class: 'ps-s', title: Store.seance(d).titre, onclick: () => { selIso = d; dayTab = null; cursor = d.slice(0, 8) + '01'; tab = 'cal'; render(); } },
            `${U.JOURS[U.parse(d).getDay()].slice(0, 3)}. ${Store.seance(d).num}`))));
      });
      body.append(g);
    }
    // contenus : une ligne par agenda, blocs étalés sur les semaines
    Store.AGENDAS.filter((a) => !['tf', 'seances'].includes(a.id) && !off.includes(a.id)).forEach((ag) => {
      // un bloc qui ne touche qu'un ou deux jours d'une semaine (ex. fin un lundi) ne déborde pas sur elle
      const semDebut = (e) => (U.diffDays(U.weekStart(e.debut), e.debut) >= 5 && U.diffDays(e.debut, e.fin) > 6 ? U.addDays(U.weekStart(e.debut), 7) : U.weekStart(e.debut));
      const semFin = (e) => (U.diffDays(U.weekStart(e.fin), e.fin) <= 1 && U.diffDays(e.debut, e.fin) > 6 ? U.addDays(U.weekStart(e.fin), -7) : U.weekStart(e.fin));
      const items = Store.entries(weeks[0], U.addDays(weeks[weeks.length - 1], 6)).filter((e) => e.agenda === ag.id)
        .map((e) => ({ e, a: Math.max(0, col(semDebut(e))), b: Math.max(0, col(semFin(e))) }));
      items.sort((x, y) => x.a - y.a);
      const n = lanesDe(items);
      const g = grid('contenu', n, ag.label);
      g.style.setProperty('--c', ag.couleur);
      fond(g, n, (w) => entryModal({ agenda: ag.id, debut: w, fin: U.addDays(w, 6), texte: '' }));
      items.forEach((it) => g.append(h('div', {
        class: 'ps-bloc', style: { gridColumn: `${it.a + 2} / ${it.b + 3}`, gridRow: `${it.lane + 1}`, '--c': ag.couleur },
        title: `${ag.label} · ${U.fmtDM(it.e.debut)} au ${U.fmtDM(it.e.fin)}\n${it.e.texte}`,
        onclick: (ev) => { ev.stopPropagation(); entryModal(it.e); },
      }, h('span', { class: 'ps-txt' }, it.e.texte))));
      body.append(g);
    });

    // bloc Pôle Espoir : charge
    const nbPole = Store.joueuses().filter((j) => j.pole).length;
    body.append(h('div', { class: 'ps-sep', style: { width: `${190 + weeks.length * COLW}px` } }, h('span', { class: 'ps-sep-in' }, h('img', { src: 'coq-pole.png', alt: '' }), 'PÔLE ESPOIR · CHARGE DE LA SEMAINE')));
    const champ = (getter, setter, w, ph) => {
      const inp = h('input', { class: 'ps-inp', type: 'number', min: 0, step: ph === 'UA' ? 50 : 1, placeholder: ph, value: getter(w) });
      inp.addEventListener('change', () => { setter(w, inp.value); render(); });
      inp.addEventListener('click', (e) => e.stopPropagation());
      return inp;
    };
    const gPrev = grid('pole', 1, 'Séances prévues', 'par joueuse du pôle'); fond(gPrev, 1);
    const gCible = grid('pole', 1, 'sRPE cible', 'UA par joueuse'); fond(gCible, 1);
    const gReel = grid('pole', 1, 'sRPE réelle', 'moyenne du pôle'); fond(gReel, 1);
    const gChart = grid('pole chart', 1, 'Cible et réel', ''); fond(gChart, 1);
    const gRpe = grid('pole', 1, 'RPE remplis', 'joueuses à jour'); fond(gRpe, 1);
    const vals = weeks.map((w) => ({ w, c: +Store.cible(w) || 0, r: Store.srpeSemaine(w).pole || 0 }));
    const max = Math.max(1, ...vals.map((v) => Math.max(v.c, v.r)));
    weeks.forEach((w, i) => {
      const at = (g, el) => g.append(h('div', { class: 'ps-val' + (w === cur ? ' cur' : ''), style: { gridColumn: `${i + 2}`, gridRow: '1' } }, el));
      at(gPrev, champ(Store.prevues, Store.setPrevues, w, 'nb'));
      at(gCible, champ(Store.cible, Store.setCible, w, 'UA'));
      const v = vals[i];
      const ec = v.c && v.r ? Math.round(((v.r - v.c) / v.c) * 100) : null;
      const enCours = w === cur;
      at(gReel, v.r ? h('span', { class: 'ps-reel' + (enCours ? '' : ec != null && Math.abs(ec) > 15 ? ' warn' : ec != null ? ' ok' : '') }, `${Math.round(v.r)}`,
        enCours ? h('small', { class: 'muted' }, ' en cours') : ec != null ? h('small', {}, ` ${ec > 0 ? '+' : ''}${ec} %`) : null) : h('span', { class: 'muted' }, '-'));
      const H = 54, bh = (x) => Math.round((x / max) * H);
      at(gChart, h('div', { html: `<svg viewBox="0 0 60 ${H + 2}" width="60" height="${H + 2}">`
        + (v.c ? `<rect x="10" y="${H - bh(v.c) + 1}" width="18" height="${bh(v.c)}" fill="none" stroke="#141414" stroke-width="1.5" stroke-dasharray="3 2"/>` : '')
        + (v.r ? `<rect x="32" y="${H - bh(v.r) + 1}" width="18" height="${bh(v.r)}" fill="${enCours ? '#9DD3EE' : ec != null && Math.abs(ec) > 15 ? '#E21F26' : '#0091D0'}"/>` : '')
        + '</svg>' }));
      const prev = +Store.prevues(w);
      if (prev && w <= cur) {
        const aJour = Store.joueuses().filter((j) => j.pole && Store.nbRpeSemaine(j.code, w) >= prev).length;
        at(gRpe, h('button', { class: 'ps-rpe' + (w === cur ? ' encours' : aJour < nbPole ? ' warn' : ' ok'), onclick: () => rpeModal(w, prev) }, `${aJour}/${nbPole}${w === cur ? ' en cours' : ''}`));
      } else at(gRpe, h('span', { class: 'muted' }, prev ? 'à venir' : '-'));
    });
    body.append(gPrev, gCible, gReel, gChart, gRpe);

    const scroller = h('div', { class: 'ps-scroll' }, body);
    main.append(h('div', { class: 'ps' },
      h('div', { class: 'ps-top' },
        h('div', {}, h('div', { class: 'h-day' }, 'Plan de saison'), h('div', { class: 'note nomargin' }, 'Une colonne par semaine. Clique une case vide pour ajouter un contenu, un bloc pour le modifier. Les cibles du pôle se saisissent en bas.')),
        h('div', { class: 'row gap tight' },
          VUES.map((v) => h('button', { class: 'chip sm' + (JSON.stringify(off) === JSON.stringify(v.on ? Store.AGENDAS.map((a) => a.id).filter((id) => !v.on.includes(id)) : []) ? ' on' : ''), onclick: () => {
            setAgOff(v.on ? Store.AGENDAS.map((a) => a.id).filter((id) => !v.on.includes(id)) : []); render();
          } }, v.l)),
          h('button', { class: 'btn small ghost', onclick: () => { const i = col(cur); scroller.scrollTo({ left: Math.max(0, (i - 2) * COLW), behavior: 'smooth' }); } }, 'Semaine en cours'),
          !(Store.s.planif.entries || []).length && window.PLANIF_2627 ? h('button', { class: 'btn small red', onclick: () => {
            window.PLANIF_2627.entries.forEach((e) => Store.saveEntry(JSON.parse(JSON.stringify(e))));
            render(); U.toast('Planification de l\'Excel importée');
          } }, "Importer la planification de l'Excel") : null,
          (Store.s.planif.entries || []).length && Store.estAdmin() && diffExcel().n ? h('button', { class: 'btn small ghost', onclick: majExcelModal }, "Mettre à jour depuis l'Excel") : null,
          h('button', { class: 'btn small red', onclick: () => entryModal({ agenda: 'collectif', debut: cur, fin: U.addDays(cur, 6), texte: '' }) }, '+ Ajouter'))),
      scroller));
    requestAnimationFrame(() => { scroller.scrollLeft = Math.max(0, (col(cur) - 2) * COLW); });
  }
  /* Mise à jour depuis l'Excel (v0.13) : l'Excel remplace les cases qui viennent de lui (identifiants p000, p001…, gardés
     d'une conversion à l'autre par « Mise en ligne/maj_planification.py ») ; les cases ajoutées dans l'appli ne bougent pas.
     Bouton visible de l'administrateur seulement, quand l'Excel publié diffère de ce qu'il y a dans l'appli. */
  const DEPUIS_EXCEL = /^p\d{3}$/;
  const CLES_ENTREE = ['agenda', 'debut', 'fin', 'texte', 'type'];
  const propreEntree = (e) => { const o = {}; ['id', ...CLES_ENTREE].forEach((k) => { if (e[k] != null) o[k] = e[k]; }); return o; };
  function diffExcel() {
    const xl = (window.PLANIF_2627 || {}).entries || [];
    const ent = Store.s.planif.entries || [];
    const parId = new Map(ent.map((e) => [e.id, e]));
    const ids = new Set(xl.map((e) => e.id));
    const ajouts = xl.filter((e) => !parId.has(e.id));
    const modifs = xl.filter((e) => parId.has(e.id) && CLES_ENTREE.some((k) => (e[k] || '') !== (parId.get(e.id)[k] || '')));
    const retraits = ent.filter((e) => DEPUIS_EXCEL.test(e.id) && !ids.has(e.id));
    return { ajouts, modifs, retraits, parId, n: ajouts.length + modifs.length + retraits.length };
  }
  function majExcelModal() {
    const d = diffExcel();
    const v = (window.PLANIF_2627 || {}).version;
    const pl = (n, quoi) => `${n} ${n > 1 ? `cases ${quoi}s` : `case ${quoi}`}`;
    const ligne = (e, quoi) => h('tr', {}, h('td', { class: 'b' }, quoi), h('td', {}, Store.agenda(e.agenda).label),
      h('td', {}, e.debut === e.fin ? U.fmtDM(e.debut) : `${U.fmtDM(e.debut)} au ${U.fmtDM(e.fin)}`),
      h('td', { class: 'wrap' }, (e.texte || '').split('\n').map((l) => l.trim()).filter(Boolean).join(' · ').replace(/: · /g, ': ')));
    const close = U.modal("Mettre à jour depuis l'Excel", h('div', { class: 'stack' },
      h('div', { class: 'note nomargin' }, `Excel « Planification PERF SRR »${v ? ` du ${U.fmtLong(v)}` : ''} : ${pl(d.modifs.length, 'modifiée')}, ${pl(d.ajouts.length, 'ajoutée')}, ${pl(d.retraits.length, 'retirée')}. `
        + "Les cases ajoutées directement dans l'appli ne bougent pas."),
      h('table', { class: 'tbl' }, h('tbody', {}, [...d.modifs.map((e) => ligne(e, 'Modifiée')), ...d.ajouts.map((e) => ligne(e, 'Ajoutée')),
        ...d.retraits.map((e) => ligne(e, 'Retirée'))])),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn red', onclick: () => {
          const anciens = d.modifs.map((e) => JSON.parse(JSON.stringify(d.parId.get(e.id))));
          const retires = d.retraits.map((e) => JSON.parse(JSON.stringify(e)));
          [...d.modifs, ...d.ajouts].forEach((e) => Store.saveEntry(propreEntree(JSON.parse(JSON.stringify(e)))));
          d.retraits.forEach((e) => Store.deleteEntry(e.id));
          close(); render();
          U.undoToast('Plan de saison mis à jour depuis l\'Excel', () => {
            [...anciens, ...retires].forEach((e) => Store.saveEntry(e));
            d.ajouts.forEach((e) => Store.deleteEntry(e.id));
            render();
          });
        } }, 'Mettre à jour'),
        h('button', { class: 'btn ghost', onclick: () => close() }, 'Annuler'))), { wide: true });
  }
  function isoWeek(iso) { // numéro de semaine ISO
    const d = U.parse(iso); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const w1 = new Date(d.getFullYear(), 0, 4);
    return 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
  }
  function rpeModal(w, prev) {
    const js = Store.joueuses().filter((j) => j.pole);
    U.modal(`RPE de la semaine du ${U.fmtDM(w)} · pôle`, h('div', { class: 'stack' },
      h('div', { class: 'note nomargin' }, `${prev} séances prévues par joueuse. En rouge, celles à qui il manque des RPE.`),
      h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Joueuse', 'RPE remplis', 'sRPE semaine'].map((t) => h('th', {}, t)))),
        h('tbody', {}, js.map((j) => {
          const n = Store.nbRpeSemaine(j.code, w);
          return h('tr', {}, h('td', { class: 'b' }, nomJ(j.code)), h('td', { class: n < prev ? 'warn' : '' }, `${n}/${prev}`), h('td', {}, Store.chargeSemaine(j.code, w) || '-'));
        })))));
  }

  function entryModal(e) {
    const neuf = !e.id;
    const v = Object.assign({ type: 'temps-fort' }, e);
    const ag = h('select', { class: 'input' }, Store.AGENDAS.filter((a) => a.id !== 'seances').map((a) => h('option', { value: a.id, selected: a.id === v.agenda }, a.label)));
    const typ = h('select', { class: 'input' }, [['match', 'Match'], ['temps-fort', 'Temps fort'], ['repos', 'Repos'], ['absence', 'Absence staff']].map(([k, l]) => h('option', { value: k, selected: v.type === k }, l)));
    const typBox = h('label', { class: 'fld' + (v.agenda === 'tf' ? '' : ' hide') }, 'Type', typ);
    ag.addEventListener('change', () => typBox.classList.toggle('hide', ag.value !== 'tf'));
    const t = h('textarea', { class: 'input', rows: 4, value: v.texte || '', placeholder: 'Ex. Redistribution défensive, touche à 6 et maul, SRR - LILLE…' });
    const d1 = h('input', { class: 'input', type: 'date', value: v.debut }), d2 = h('input', { class: 'input', type: 'date', value: v.fin });
    const close = U.modal(neuf ? 'Ajouter au planning' : 'Modifier', h('div', { class: 'stack' },
      h('label', { class: 'fld' }, 'Agenda', ag), typBox,
      h('label', { class: 'fld' }, 'Contenu', t),
      h('div', { class: 'grid-2' }, h('label', { class: 'fld' }, 'Du', d1), h('label', { class: 'fld' }, 'Au', d2)),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn red', onclick: () => {
          if (!t.value.trim() || !d1.value) return;
          const fin = d2.value && d2.value >= d1.value ? d2.value : d1.value;
          const out = { id: v.id || 'p' + U.uid(), agenda: ag.value, debut: d1.value, fin, texte: t.value.trim() };
          if (ag.value === 'tf') out.type = typ.value;
          Store.saveEntry(out); close(); render();
        } }, 'Enregistrer'),
        neuf ? null : h('button', { class: 'btn ghost danger', onclick: () => { const copie = Object.assign({}, e); Store.deleteEntry(v.id); close(); render(); U.undoToast('Entrée supprimée', () => { Store.saveEntry(copie); render(); }); } }, 'Supprimer'))));
  }

  /* ---------- Présences : tableau global, joueuses × séances F-18 ---------- */
  let presMois = 'saison';
  function presTab(main) {
    const today = Store.today();
    const toutes = Store.dates().filter((d) => d <= today);
    const moisL = [...new Set(toutes.map((d) => d.slice(0, 7)))];
    const dates = presMois === 'saison' ? toutes : toutes.filter((d) => d.slice(0, 7) === presMois);
    const js = Store.joueuses().filter((j) => filtre === 'toutes' || (filtre === 'pole' ? j.pole : !j.pole));
    const fb = (v, l) => h('button', { class: 'chip sm' + (filtre === v ? ' on' : ''), onclick: () => { filtre = v; render(); } }, l);
    const mb = (v, l) => h('button', { class: 'chip sm' + (presMois === v ? ' on' : ''), onclick: () => { presMois = v; render(); } }, l);
    const cell = (p) => {
      if (!p) return h('span', { class: 'pc nr', title: 'Sans réponse' }, '?');
      if (p.statut === 'present') return h('span', { class: 'pc p', title: 'Présente' }, 'P');
      if (p.statut === 'retard') return h('span', { class: 'pc r', title: `En retard${p.minutes ? ` (~${p.minutes} min)` : ''} · ${p.motif} · ${p.detail || ''}` }, 'R');
      return h('span', { class: 'pc a' + (p.motif === 'Blessure' ? ' bl' : ''), title: `Absente · ${p.motif} · ${p.detail || ''}` }, p.motif === 'Blessure' ? 'BL' : 'A');
    };
    const rows = js.map((j) => {
      const l = dates.map((d) => Store.statut(j.code, d));
      const n = (f) => l.filter(f).length;
      const pres = n((p) => p && p.statut !== 'absent');
      return { j, l, pres, ret: n((p) => p && p.statut === 'retard'), abs: n((p) => p && p.statut === 'absent'), nr: n((p) => !p), taux: dates.length ? Math.round((pres / dates.length) * 100) : 0 };
    });
    main.append(h('div', { class: 's-suivi wide' },
      h('div', { class: 'row-between' },
        h('div', {}, h('div', { class: 'h-day' }, 'Présences'), h('div', { class: 'note nomargin' }, `${dates.length} séances F-18 · réponses des joueuses (présente, en retard, absente avec motif).`)),
        h('div', { class: 'row gap tight' }, fb('toutes', 'Toutes'), fb('pole', 'Pôle Espoir'), fb('club', 'Club seulement'))),
      h('div', { class: 'row gap tight mt10' }, mb('saison', 'Toute la saison'), moisL.map((m) => mb(m, cap(U.MOIS[+m.slice(5, 7) - 1])))),
      h('div', { class: 'legend' },
        h('span', {}, h('span', { class: 'pc p' }, 'P'), ' présente'), h('span', {}, h('span', { class: 'pc r' }, 'R'), ' en retard'),
        h('span', {}, h('span', { class: 'pc a' }, 'A'), ' absente'), h('span', {}, h('span', { class: 'pc a bl' }, 'BL'), ' blessée'),
        h('span', {}, h('span', { class: 'pc nr' }, '?'), ' sans réponse'), h('span', { class: 'muted' }, 'Survole une case pour voir le motif.')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'tbl pres-tbl' },
        h('thead', {}, h('tr', {}, h('th', { class: 'stick' }, 'Joueuse'),
          dates.map((d) => h('th', { class: 'c' }, h('div', {}, U.fmtDM(d)), h('div', { class: 'muted' }, `S${Store.seance(d).num}`))),
          h('th', { class: 'c' }, 'Présence'), h('th', { class: 'c' }, 'Retards'), h('th', { class: 'c' }, 'Absences'), h('th', { class: 'c' }, 'Sans rép.'))),
        h('tbody', {}, rows.map((x) => h('tr', {},
          h('td', { class: 'b stick' }, nomJ(x.j.code, today)),
          x.l.map((p) => h('td', { class: 'c' }, cell(p))),
          h('td', { class: 'c' }, h('b', { class: x.taux < 75 ? 'down' : '' }, `${x.taux} %`)),
          h('td', { class: 'c' }, x.ret || ''), h('td', { class: 'c' }, x.abs || ''), h('td', { class: 'c' }, x.nr || '')))),
        h('tfoot', {}, h('tr', {}, h('td', { class: 'b stick' }, 'Présentes'),
          dates.map((d) => { const e = Store.effectif(d, Store.seance(d)); return h('td', { class: 'c b' }, `${e.ok}`); }),
          h('td', { colspan: 4 }, '')))))));
  }

  /* ---------- Suivi par jour : présence, SEF, toutes les séances déclarées ---------- */
  function suiviTab(main) {
    if (!suiviIso) suiviIso = Store.today();
    const iso = suiviIso, s = Store.seance(iso), lundi = U.weekStart(iso);
    const js = Store.joueuses().filter((j) => filtre === 'toutes' || (filtre === 'pole' ? j.pole : !j.pole));
    const rows = js.map((j) => {
      const e = Store.sef(j.code, iso), sc = Store.sefScore(e), moy = Store.sefMoyenne(j.code, iso);
      return { j, e, sc, delta: sc != null && moy != null ? sc - moy : null, p: s ? Store.statut(j.code, iso) : null,
        r: Store.rpesJour(j.code, iso), jour: Store.chargeJour(j.code, iso), sem: Store.chargeSemaine(j.code, lundi) };
    }).sort((a, b) => (a.sc == null) - (b.sc == null) || (a.sc || 0) - (b.sc || 0));
    const nSef = rows.filter((x) => x.e).length, withR = rows.filter((x) => x.r.length);
    const moySef = nSef ? rows.filter((x) => x.e).reduce((t, x) => t + x.sc, 0) / nSef : null;
    const moyJour = withR.length ? withR.reduce((t, x) => t + x.jour, 0) / withR.length : null;
    const nDoul = rows.filter((x) => x.e && x.e.douleur).length;
    const cible = Store.cible(lundi), reel = Store.srpeSemaine(lundi);
    const mini = (v) => h('span', { class: 'mini', style: { background: ['#E21F26', '#F7941D', '#FFD200', '#9BD38F', '#4DB848'][v - 1] } }, v);
    const fb = (v, l) => h('button', { class: 'chip sm' + (filtre === v ? ' on' : ''), onclick: () => { filtre = v; render(); } }, l);
    const date = h('input', { class: 'input', type: 'date', value: iso });
    date.addEventListener('change', () => { if (date.value) { suiviIso = date.value; render(); } });
    const nav = (n) => () => { suiviIso = U.addDays(iso, n); render(); };
    const presTd = (p) => (!s ? h('span', { class: 'muted' }, '') : !p ? h('span', { class: 'muted' }, '?')
      : h('span', { class: 'pres-tag ' + p.statut, title: p.detail || '' }, p.statut === 'present' ? 'Présente' : p.statut === 'absent' ? `Abs. · ${p.motif}` : `Retard · ${p.minutes || ''} min`));
    main.append(h('div', { class: 's-suivi' },
      h('div', { class: 'day-head' },
        h('button', { class: 'icon-btn', onclick: nav(-1) }, '‹'),
        h('div', { class: 'grow' }, h('div', { class: 'kicker red' }, s ? `SÉANCE F-18 ${s.num} CE JOUR` : 'PAS DE SÉANCE F-18 CE JOUR'), h('div', { class: 'row gap tight' }, h('div', { class: 'h-day' }, cap(U.fmtLong(iso))), date)),
        h('button', { class: 'icon-btn', onclick: nav(1) }, '›')),
      h('div', { class: 'kpis six' },
        kpi('SEF remplis', `${nSef}/${rows.length}`), kpi('SEF moyen', moySef ? moySef.toFixed(1) + '/25' : '-'),
        kpi('Séances déclarées', withR.reduce((t, x) => t + x.r.length, 0)), kpi('sRPE moyenne du jour', moyJour ? Math.round(moyJour) + ' UA' : '-'),
        kpi('Pôle, semaine : réel / cible', `${reel.pole ? Math.round(reel.pole) : '-'} / ${cible || '-'} UA`, cible && reel.pole && Math.abs(reel.pole - cible) / cible > 0.15 ? 'warn' : ''),
        kpi('Douleurs', nDoul, nDoul ? 'warn' : '')),
      h('div', { class: 'row-between' },
        h('div', { class: 'row gap tight' }, fb('toutes', 'Toutes'), fb('pole', 'Pôle Espoir'), fb('club', 'Club seulement'),
          h('span', { class: 'note nomargin' }, "Classées du SEF le plus bas au plus haut. L'écart compare à la moyenne de la joueuse.")),
        h('button', { class: 'btn small ghost', onclick: nomsModal }, 'Noms sur cet appareil')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, ['Joueuse', s ? 'Présence' : null, 'SEF', 'Écart', 'Fat.', 'Som.', 'Courb.', 'Stress', 'Hum.', 'Douleur', 'Séances du jour', 'sRPE jour', 'Semaine'].filter(Boolean).map((t) => h('th', {}, t)))),
        h('tbody', {}, rows.map((x) => h('tr', { class: 'click', onclick: () => joueuseModal(x.j.code) },
          h('td', { class: 'b' }, nomJ(x.j.code, iso)),
          s ? h('td', {}, presTd(x.p)) : null,
          h('td', {}, x.e ? h('span', { class: 'score sm', style: { background: U.sefColor(x.sc) } }, x.sc) : h('span', { class: 'muted' }, 'non rempli')),
          h('td', { class: x.delta != null && x.delta <= -3 ? 'down' : '' }, x.delta == null ? '' : (x.delta > 0 ? '+' : '') + x.delta.toFixed(1)),
          Store.SEF_ITEMS.map((k) => h('td', {}, x.e ? mini(x.e[k]) : '')),
          h('td', { class: x.e && x.e.douleur ? 'warn' : '' }, x.e && x.e.douleur ? `${x.e.douleur.zones.map(Joueuse.zoneLabel).join(', ')} · ${x.e.douleur.intensite}/10` : ''),
          h('td', { class: 'wrap-sm' }, x.r.map((e) => h('span', { class: 'ctx' }, `${Store.contexte(e.contexte)} ${e.rpe}×${e.duree}'`))),
          h('td', {}, x.jour || ''),
          h('td', {}, x.sem || ''))))))));
  }
  const kpi = (k, v, cls) => h('div', { class: 'kpi ' + (cls || '') }, h('div', { class: 'kpi-v' }, v), h('div', { class: 'kpi-k' }, k));

  function joueuseModal(code) {
    const sefs = Store.sefOf(code), rpes = Store.rpeOf(code);
    const pts = sefs.slice(-16).map((e) => ({ date: e.date, y: Store.sefScore(e) }));
    const avg = sefs.length ? sefs.reduce((t, e) => t + Store.sefScore(e), 0) / sefs.length : null;
    const today = Store.today();
    const weeks = []; for (let k = 7; k >= 0; k--) weeks.push(U.addDays(U.weekStart(today), -7 * k));
    const items = weeks.map((w) => ({ label: U.fmtDM(w), y: rpes.filter((e) => U.weekStart(e.date) === w).reduce((t, e) => t + Store.charge(e), 0) }));
    U.modal(h('span', { class: 'nomj' }, Store.label(code), Store.isPole(code) ? [coq(), h('span', { class: 'pole-t' }, 'Pôle Espoir')] : null), h('div', { class: 'grid-2' },
      h('div', {}, h('div', { class: 'kicker' }, 'SEF SUR 25'), h('div', { html: Charts.line({ points: pts, min: 5, max: 25, avg, ticks: [5, 10, 15, 20, 25], colorOf: U.sefColor, w: 420 }) })),
      h('div', {}, h('div', { class: 'kicker' }, 'sRPE PAR SEMAINE (UA)'), h('div', { html: Charts.bars({ items, w: 420 }) }))), { wide: true });
  }

  function nomsModal() {
    const noms = Store.noms();
    U.modal('Noms des joueuses sur cet appareil', h('div', { class: 'stack' },
      h('div', { class: 'note' }, "Ces noms restent sur cet ordinateur uniquement. Ils ne sont jamais envoyés en ligne : le Google Sheet ne contient que les codes."),
      h('div', { class: 'noms' }, Store.joueuses().map((j) => {
        const i = h('input', { class: 'input', value: noms[j.code] || '', placeholder: 'Prénom' });
        i.addEventListener('change', () => Store.setNom(j.code, i.value.trim()));
        return h('label', { class: 'nom-row' }, h('b', { class: 'nomj' }, j.code, j.pole ? coq() : null), i);
      }))), { onClose: render });
  }

  /* ---------- Joueuses : liens personnels, codes, Pôle Espoir ---------- */
  /* Photos des coachs : choisies parmi celles de la trame Canva, ou importées (recadrées en carré, 160 px) */
  async function photoCarree(file) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const side = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
    URL.revokeObjectURL(url);
    return c.toDataURL('image/jpeg', 0.85);
  }
  function staffPanel() {
    return h('div', { class: 'panel' },
      h('div', { class: 'panel-t' }, 'STAFF : PHOTOS SUR LA TRAME'),
      h('div', { class: 'note nomargin' }, "Clique une des photos trouvées dans ta trame Canva pour l'attribuer au bon coach, ou importe sa photo. Sans photo, la trame affiche les initiales."),
      h('div', { class: 'staff-grid' }, Store.staff().map((p) => {
        const file = h('input', { type: 'file', accept: 'image/*', class: 'hide' });
        file.addEventListener('change', async () => { if (!file.files[0]) return; Store.setPhoto(p.id, await photoCarree(file.files[0])); render(); });
        return h('div', { class: 'staff-card' },
          p.photo ? h('img', { src: p.photo, class: 'staff-ph', alt: p.nom }) : h('span', { class: 'staff-ph ini', style: { background: p.couleur } }, p.id),
          h('div', { class: 'b' }, p.nom),
          h('div', { class: 'staff-choix' }, (window.PHOTOS_TRAME || []).map((src, i) => h('button', {
            class: 'ph-pick' + (p.photo === src ? ' on' : ''), title: `Photo ${i + 1} de la trame`, onclick: () => { Store.setPhoto(p.id, src); render(); },
          }, h('img', { src, alt: `Photo ${i + 1}` })))),
          h('div', { class: 'row gap tight' }, h('button', { class: 'btn small ghost', onclick: () => file.click() }, 'Importer'),
            p.photo ? h('button', { class: 'link danger', onclick: () => { Store.setPhoto(p.id, null); render(); } }, 'retirer') : null, file),
          h('div', { class: 'row gap tight' },
            p.admin ? h('span', { class: 'chip sm on' }, 'Administrateur') : null,
            p.id === Store.moi() || Store.estAdmin() ? h('button', { class: 'link', onclick: () => changerCode(p) }, 'changer le code') : null,
            Store.estAdmin() && p.id !== Store.moi() ? h('button', { class: 'link danger', onclick: async () => { if (await U.confirmer(`Retirer ${p.nom} du staff ? Son code ne marchera plus.`, 'Retirer')) { Store.delStaff(p.id); render(); } } }, 'retirer du staff') : null));
      })),
      Store.estAdmin() ? h('button', { class: 'btn small ghost', onclick: ajouterCoach }, '+ Ajouter un coach') : null);
  }
  async function changerCode(p) {
    const c = await U.ask(`Nouveau code à 6 chiffres pour ${p.nom}`, '', 'tel');
    if (c == null) return;
    if (!/^\d{6}$/.test(c)) { U.toast('Le code fait 6 chiffres'); return; }
    if (!Store.enLigne() && Store.staff().some((x) => x.id !== p.id && x.code === c)) { U.toast('Ce code est déjà pris'); return; }
    Store.setStaffCode(p.id, c); U.toast(`Code de ${p.nom} changé`);
  }
  function ajouterCoach() {
    const nom = h('input', { class: 'input', placeholder: 'Prénom' }), ini = h('input', { class: 'input', placeholder: 'Initiales (2 lettres)', maxlength: 3 });
    const code = h('input', { class: 'input', placeholder: '6 chiffres', inputmode: 'numeric', maxlength: 6 });
    const couleurs = ['#141414', '#E21F26', '#1F5FD1', '#7B4FB8', '#0F8A5F', '#C2410C', '#475569', '#0E7490'];
    const close = U.modal('Ajouter un coach', h('div', { class: 'stack' },
      h('label', { class: 'fld' }, 'Prénom', nom), h('label', { class: 'fld' }, 'Initiales', ini), h('label', { class: 'fld' }, 'Son code (à lui transmettre)', code),
      h('button', { class: 'btn red', onclick: () => {
        const id = ini.value.trim().toUpperCase();
        if (!nom.value.trim() || !/^[A-Z]{2,3}$/.test(id) || !/^\d{6}$/.test(code.value)) { U.toast('Prénom, initiales (2 ou 3 lettres) et code à 6 chiffres'); return; }
        if (Store.staffById(id)) { U.toast('Ces initiales existent déjà'); return; }
        Store.addStaff({ id, nom: nom.value.trim(), couleur: couleurs[Store.staff().length % couleurs.length] }, code.value);
        close(); render(); U.toast(`${nom.value.trim()} ajouté`);
      } }, 'Ajouter')));
  }

  function joueusesTab(main) {
    const base = location.href.split('#')[0];
    main.append(h('div', { class: 's-suivi' },
      h('div', { class: 'h-day' }, 'Équipe'),
      staffPanel(),
      h('div', { class: 'row-between' }, h('div', { class: 'panel-t' }, 'JOUEUSES'),
        Store.estAdmin() ? h('div', { class: 'row gap tight' },
          h('button', { class: 'btn small ghost', onclick: async () => { const c = await U.ask('Code de la nouvelle joueuse (jamais son nom)', Store.prochainCode()); if (!c) return; if (!Store.addJoueuse(c.trim().toUpperCase())) { U.toast('Ce code existe déjà'); return; } render(); U.toast('Joueuse ajoutée : copie son lien'); } }, '+ Ajouter une joueuse'),
          h('button', { class: 'btn small ghost', onclick: async () => { const n = +(await U.ask('Combien de joueuses ajouter ?', '24', 'number')); if (!n || n < 1 || n > 60) return; for (let k = 0; k < n; k++) Store.addJoueuse(Store.prochainCode()); render(); U.toast(`${n} joueuses ajoutées`); } }, '+ Plusieurs')) : null),
      h('div', { class: 'note' }, "Chaque joueuse reçoit une fois son lien personnel, à ajouter à l'écran d'accueil de son téléphone : il ouvre directement son suivi, sans code. Si un lien est perdu ou transféré par erreur, « Nouveau lien » désactive l'ancien. Coche « Pôle Espoir » pour afficher le coq bleu et suivre sa sRPE."),
      h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, ['Code', 'Nom (cet appareil)', 'Pôle Espoir', 'Lien personnel', 'Dernier SEF', ''].map((t) => h('th', {}, t)))),
        h('tbody', {}, Store.joueuses().map((j) => {
          const lien = `${base}#/j/${j.token}`;
          const last = Store.sefOf(j.code).pop();
          const chk = h('input', { type: 'checkbox', checked: j.pole });
          chk.addEventListener('change', () => { Store.setPole(j.code, chk.checked); render(); });
          return h('tr', {},
            h('td', { class: 'b' }, h('span', { class: 'nomj' }, j.code, j.pole ? coq() : null)),
            h('td', {}, (() => {
              const i = h('input', { class: 'input', value: Store.noms()[j.code] || '', placeholder: 'Prénom', style: { minWidth: '130px' } });
              i.addEventListener('change', () => { Store.setNom(j.code, i.value.trim()); U.toast('Prénom gardé sur cet appareil'); });
              return i;
            })()),
            h('td', {}, h('label', { class: 'check-inline' }, chk, ' Pôle')),
            h('td', {}, h('a', { href: `#/j/${j.token}`, target: '_blank', class: 'mono' }, `…#/j/${j.token}`)),
            h('td', {}, last ? U.fmtShort(last.date) : '-'),
            h('td', {}, h('div', { class: 'row gap tight' },
              h('button', { class: 'btn small ghost', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(lien); U.toast('Lien copié'); } }, 'Copier le lien'),
              Store.estAdmin() ? h('button', { class: 'link danger', onclick: async () => { if (await U.confirmer(`Créer un nouveau lien pour ${j.code} ? L'ancien ne marchera plus.`, 'Nouveau lien')) { Store.nouveauLien(j.code); render(); U.toast('Nouveau lien créé'); } } }, 'Nouveau lien') : null,
              Store.estAdmin() ? h('button', { class: 'link danger', onclick: async () => { if (await U.confirmer(`Retirer ${j.code} ? Son lien ne marchera plus et toutes ses données (SEF, RPE, présences) seront effacées.`, 'Retirer')) { Store.delJoueuse(j.code); render(); } } }, 'Retirer') : null)));
        }))))));
  }

  /* ---------- Aujourd'hui : l'essentiel en un écran ---------- */
  function aujourdhuiTab(main) {
    const today = Store.today(), hier = U.addDays(today, -1);
    const s = Store.seance(today), next = Store.prochaine(today), dS = s ? today : next;
    const js = Store.joueuses();
    // alertes : SEF du jour (ou d'hier s'il manque), charge du pôle
    const alertes = js.map((j) => {
      const dRef = Store.sef(j.code, today) ? today : hier;
      const l = Store.alertes(j.code, dRef).filter((x) => x.type !== 'charge').concat(Store.alerteCharge(j.code, today) ? [Store.alerteCharge(j.code, today)] : []);
      return { j, l, dRef };
    }).filter((x) => x.l.length);
    const sansSef = js.filter((j) => !Store.sef(j.code, today));
    const sF18hier = Store.seance(hier);
    const sansRpe = sF18hier ? js.filter((j) => { const st = Store.statut(j.code, hier); return (!st || st.statut !== 'absent') && !Store.rpeClub(j.code, hier); }) : [];
    const sansPres = next ? js.filter((j) => !Store.presence(j.code, next)) : [];
    const ef = dS ? Store.effectif(dS, Store.seance(dS)) : null;
    const absentes = dS ? js.map((j) => Store.statut(j.code, dS)).filter((p) => p && p.statut !== 'present') : [];
    const seuil = h('select', { class: 'input sm' }, [1, 1.5, 2].map((z) => h('option', { value: z, selected: Store.reglages().seuilZ === z }, `${String(z).replace('.', ',')} écart-type`)));
    seuil.addEventListener('change', () => { Store.setSeuilZ(seuil.value); render(); });
    const typeLab = { douleur: 'Douleur', sef: 'Forme en baisse', charge: 'Charge pôle' };

    main.append(h('div', { class: 's-suivi wide auj' },
      h('div', { class: 'row-between' },
        h('div', {}, h('div', { class: 'kicker red' }, "AUJOURD'HUI"), h('div', { class: 'h-day' }, cap(U.fmtLong(today)))),
        h('div', { class: 'note nomargin' }, `Connecté : ${Store.staffById(Store.moi()).nom}`)),
      h('div', { class: 'auj-grid' },
        h('div', { class: 'auj-col' },
          dS ? h('div', { class: 'panel' },
            h('div', { class: 'row-between' }, h('div', { class: 'panel-t' }, dS === today ? 'SÉANCE DU JOUR' : `PROCHAINE SÉANCE · ${U.fmtLong(dS).toUpperCase()}`),
              !Store.seance(dS).blocs.length ? h('span', { class: 'chip sm' }, 'Trame à faire') : pubMini(Store.seance(dS))),
            h('div', { class: 'big' }, Store.seance(dS).titre || 'Objectif à écrire'),
            Store.seance(dS).blocs.length ? h('button', { class: 'trame-mini light', onclick: () => { selIso = dS; dayTab = 'seance'; tab = 'cal'; render(); }, html: Render.inline(Render.trame(Store.seance(dS), dS)) }) : null,
            h('div', { class: 'row gap' },
              Store.seance(dS).blocs.length && !Store.publiee(Store.seance(dS)) ? h('button', { class: 'btn red small', onclick: () => publier(dS) }, 'Publier pour les joueuses') : null,
              h('button', { class: 'btn small ' + (Store.publiee(Store.seance(dS)) ? 'red' : ''), onclick: () => modeTerrain(dS) }, 'Mode terrain'),
              h('button', { class: 'btn small ghost', onclick: () => { selIso = dS; dayTab = 'builder'; tab = 'cal'; cursor = dS.slice(0, 8) + '01'; render(); } }, 'Ouvrir le builder'),
              Store.seance(dS).blocs.length ? h('button', { class: 'btn small ghost', onclick: () => { const ss = Store.seance(dS); Render.exportTout([Render.trame(ss, dS)].concat(fichesDe(ss).map((f) => Render.fiche(f, ss, dS))), `Seance-${ss.num}-${dS}`); } }, 'Partager trame + fiches') : null)) : null,
          dS ? h('div', { class: 'panel' },
            h('div', { class: 'panel-t' }, `PRÉSENCES · ${U.fmtLong(dS).toUpperCase()}`),
            h('div', { class: 'kpis five' }, kpi('Présentes', ef.ok), kpi('En retard', ef.ret), kpi('Blessées', ef.bl, ef.bl ? 'warn' : ''), kpi('Absentes', ef.abs), kpi('Sans réponse', ef.sansReponse, ef.sansReponse ? 'warn' : '')),
            absentes.length ? absentes.map((p) => h('div', { class: 'pres-row' }, h('b', {}, nomJ(p.code)),
              h('span', { class: 'pres-tag ' + p.statut }, p.statut === 'absent' ? p.motif : `Retard${p.minutes ? ` · ~${p.minutes} min` : ''}`), h('span', { class: 'muted' }, p.detail || ''))) : null) : null),
        h('div', { class: 'auj-col' },
          h('div', { class: 'panel' + (alertes.length ? ' alert' : '') },
            h('div', { class: 'row-between' }, h('div', { class: 'panel-t' }, `ALERTES (${alertes.length})`), h('label', { class: 'eff-k row' }, 'Seuil SEF', seuil)),
            alertes.length ? alertes.map((x) => h('div', { class: 'al-row', onclick: () => joueuseModal(x.j.code) },
              h('b', {}, nomJ(x.j.code)),
              h('div', {}, x.l.map((a) => h('div', { class: 'al-l ' + a.type }, h('span', { class: 'al-k' }, typeLab[a.type]), ' ', a.texte)),
                x.dRef !== today ? h('div', { class: 'muted small' }, "d'après le SEF d'hier") : null)))
              : h('div', { class: 'note' }, 'Rien à signaler.'),
            h('div', { class: 'note' }, "Pas de seuil officiel pour ce questionnaire : chaque joueuse est comparée à sa moyenne des 4 dernières semaines (World Rugby recommande de la comparer à elle-même). Une alerte ouvre une discussion, elle ne change pas la charge toute seule.")),
          h('div', { class: 'panel' },
            h('div', { class: 'panel-t' }, 'À RELANCER'),
            h('div', { class: 'relance' },
              h('div', {}, h('b', {}, sansSef.length), ' sans état de forme aujourd\'hui'),
              sF18hier ? h('div', {}, h('b', {}, sansRpe.length), ` sans RPE de la séance d'hier`) : null,
              next ? h('div', {}, h('b', {}, sansPres.length), ` sans réponse de présence pour ${U.fmtLong(next)}`) : null),
            h('button', { class: 'btn red', disabled: !(sansSef.length || sansRpe.length || sansPres.length), onclick: () => relanceModal(sansSef, sansRpe, sansPres, next) }, 'Relancer sur WhatsApp'))))));
  }

  /* Relance : message prêt à coller dans le groupe WhatsApp (prénoms gardés sur cet appareil) */
  function relanceModal(sansSef, sansRpe, sansPres, next) {
    let avecNoms = true;
    const ta = h('textarea', { class: 'input', rows: 9 });
    const nom = (j) => Store.noms()[j.code] || j.code;
    const ecrire = () => {
      const l = (titre, js) => (js.length ? `\n• ${titre}${avecNoms ? ' : ' + js.map(nom).join(', ') : ` (${js.length})`}` : '');
      ta.value = `Rappel F-18 :${l("état de forme d'aujourd'hui", sansSef)}${l("RPE de la séance d'hier", sansRpe)}${next ? l(`présence pour ${U.fmtLong(next)}`, sansPres) : ''}\n\nC'est sur l'appli, 20 secondes. Merci !`;
    };
    const chk = h('input', { type: 'checkbox', checked: true });
    chk.addEventListener('change', () => { avecNoms = chk.checked; ecrire(); });
    ecrire();
    U.modal('Relancer sur WhatsApp', h('div', { class: 'stack' },
      h('label', { class: 'check-inline' }, chk, ' Citer les prénoms (ceux enregistrés sur cet appareil, sinon les codes)'),
      ta,
      h('div', { class: 'row gap' },
        h('button', { class: 'btn red', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(ta.value); U.toast('Message copié'); } }, 'Copier le message'),
        h('a', { class: 'btn ghost', href: 'https://wa.me/?text=' + encodeURIComponent(ta.value), target: '_blank', rel: 'noopener', onclick: (e) => { e.currentTarget.href = 'https://wa.me/?text=' + encodeURIComponent(ta.value); } }, 'Ouvrir WhatsApp')),
      h('div', { class: 'note nomargin' }, 'Le message part dans le groupe : tout le monde verra les prénoms. Décoche si tu préfères une relance sans nom.')));
  }

  /* ---------- Mode terrain : la séance en grand, bloc par bloc, chrono, pointage ---------- */
  function modeTerrain(iso) {
    const s = Store.seance(iso);
    if (!s || !s.blocs.length) { U.toast("La trame de cette séance n'est pas encore faite"); return; }
    let i = 0, eau = false, restant = s.blocs[0].duree * 60, run = false, vue = 'seance', tick = null, lock = null;
    const ov = h('div', { class: 'terrain' });
    const bip = () => { try { navigator.vibrate && navigator.vibrate([300, 100, 300]); const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.35); } catch (e) {} };
    const aller = (k, enEau) => { i = Math.max(0, Math.min(s.blocs.length - 1, k)); eau = !!enEau; restant = (eau ? +s.blocs[i].eau : +s.blocs[i].duree) * 60; draw(); };
    const fin = () => { bip(); if (!eau && +s.blocs[i].eau && i < s.blocs.length - 1) aller(i, true); else if (i < s.blocs.length - 1) aller(eau ? i + 1 : i + 1, false); else { run = false; draw(); } };
    const start = () => { run = !run; if (run && !tick) tick = setInterval(() => { if (!run) return; restant--; if (restant <= 0) fin(); else majChrono(); }, 1000); draw(); };
    const fermer = () => { clearInterval(tick); if (lock) lock.release().catch(() => {}); ov.remove(); terrainIso = null; terrainRedraw = null; render(); };
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    let chronoEl = null;
    const mmss = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.max(0, t) % 60).padStart(2, '0')}`;
    function majChrono() { if (chronoEl) chronoEl.textContent = mmss(restant); }
    function draw() {
      U.clear(ov);
      const b = s.blocs[i], suiv = s.blocs[i + 1];
      ov.append(h('div', { class: 't-top' },
        h('div', {}, h('div', { class: 'kicker red' }, `SÉANCE ${s.num}${s.motDuJour ? ' · MOT DU JOUR : ' + s.motDuJour.toUpperCase() : ''}`), h('div', { class: 't-titre' }, s.titre)),
        h('button', { class: 'icon-btn light', onclick: fermer }, '✕')),
        h('div', { class: 'segs dark' },
          h('button', { class: 'seg' + (vue === 'seance' ? ' on' : ''), onclick: () => { vue = 'seance'; draw(); } }, 'Séance'),
          h('button', { class: 'seg' + (vue === 'pointage' ? ' on' : ''), onclick: () => { vue = 'pointage'; draw(); } }, `Pointage (${Store.effectif(iso, s).ok})`)));
      if (vue === 'pointage') {
        ov.append(h('div', { class: 't-point' }, Store.joueuses().map((j) => {
          const st = Store.statut(j.code, iso), pt = Store.pointage(iso, j.code);
          const ici = st ? st.statut !== 'absent' : false;
          return h('div', { class: 't-p-row' },
            h('span', { class: 'b' }, Store.label(j.code), j.pole ? coq() : null),
            h('span', { class: 'muted' }, Store.presence(j.code, iso) ? `a dit : ${Store.presence(j.code, iso).statut === 'present' ? 'présente' : Store.presence(j.code, iso).statut === 'absent' ? 'absente' : 'en retard'}` : 'pas de réponse'),
            h('button', { class: 't-p-btn' + (ici ? ' on' : ''), onclick: () => { Store.setPointage(iso, j.code, true); draw(); } }, 'Là'),
            h('button', { class: 't-p-btn abs' + (st && st.statut === 'absent' ? ' on' : ''), onclick: () => { Store.setPointage(iso, j.code, false); draw(); } }, 'Pas là'),
            pt != null ? h('button', { class: 'link light', onclick: () => { Store.setPointage(iso, j.code, null); draw(); } }, 'annuler') : null);
        })));
        return;
      }
      ov.append(
        h('div', { class: 't-prog' }, s.blocs.map((x, k) => h('span', { class: k < i ? 'fait' : k === i ? 'cur' : '' }))),
        h('div', { class: 't-bloc', style: { '--c': eau ? '#1F5FD1' : U.blocCouleur(b) } },
          h('div', { class: 't-k' }, eau ? `PAUSE EAU · ENSUITE BLOC ${i + 2}` : `BLOC ${i + 1}/${s.blocs.length} · ${U.formatLabel(b.format).toUpperCase()}`),
          chronoEl = h('div', { class: 't-chrono' }, mmss(restant)),
          eau ? h('div', { class: 't-l' }, 'Les joueuses vont boire en trottinant.') : b.lanes.map((l) => h('div', { class: 't-lane' },
            h('div', { class: 't-l' }, l.titre),
            h('div', { class: 't-meta' }, U.isVideo(b) ? 'Vidéo' : `Course ${l.course} · Combat ${l.combat} : ${U.COMBAT[l.combat]}`,
              (l.staff || []).length ? ' · ' + l.staff.map((x) => `${(Store.staffById(x.id) || { nom: x.id }).nom} ${String(x.role || '').toLowerCase()}`).join(', ') : ''),
            l.ficheId && Store.fiche(l.ficheId) ? h('button', { class: 'btn small ghost-dark', onclick: () => U.modal(Store.fiche(l.ficheId).titre, h('div', { class: 'preview', html: Render.inline(Render.fiche(Store.fiche(l.ficheId), s, iso)) }), { wide: true }) }, 'Voir la fiche') : null))),
        h('div', { class: 't-ctrl' },
          h('button', { class: 'btn ghost-dark', onclick: () => aller(eau ? i : i - 1, false) }, '‹ Précédent'),
          h('button', { class: 'btn red big', onclick: start }, run ? 'Pause' : 'Démarrer'),
          h('button', { class: 'btn ghost-dark', onclick: () => (!eau && +b.eau && i < s.blocs.length - 1 ? aller(i, true) : aller(i + 1, false)) }, 'Suivant ›')),
        suiv && !eau ? h('div', { class: 't-next' }, `Ensuite : ${+b.eau ? `eau ${b.eau}', puis ` : ''}bloc ${i + 2} · ${U.formatLabel(suiv.format)} · ${suiv.duree}' · ${suiv.lanes.map((l) => l.titre.split('\n')[0]).join(' / ')}`) : '');
    }
    document.body.appendChild(ov);
    draw();
    terrainIso = iso; terrainRedraw = draw; // pointage d'un autre coach : visible tout de suite (v0.9)
  }

  /* ---------- Synchro entre coachs (v0.9) ----------
     Toutes les 10 secondes, toutes les 2 s quand un autre coach est sur la même séance (v0.10), et au retour sur l'appli,
     les modifications des autres coachs arrivent toutes seules.
     L'écran se redessine sans faire perdre ce qu'on fait : il attend la fin de la saisie, d'un glisser-déposer
     ou d'une fenêtre ouverte, et garde la position de défilement. */
  let aRafraichir = false, pointeurBas = false, terrainIso = null, terrainRedraw = null, minuteur = null, ficheOuverte = null;
  const vuToast = {};
  document.addEventListener('pointerdown', () => { pointeurBas = true; }, true);
  const relache = () => { pointeurBas = false; setTimeout(rafraichirSiPossible, 250); };
  document.addEventListener('pointerup', relache, true);
  document.addEventListener('pointercancel', relache, true);
  document.addEventListener('focusout', () => setTimeout(rafraichirSiPossible, 250));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  function docOuvert() {
    if (terrainIso) return 'seance:' + terrainIso;
    if (tab === 'cal' && selIso && Store.seance(selIso)) return 'seance:' + selIso;
    return null;
  }
  /* v0.10 : toutes les 2 s quand un autre coach est sur la même séance (travail à plusieurs), toutes les 10 s sinon.
     Rien ne part quand l'appli est en arrière-plan. */
  /* Où je suis, envoyé au serveur : la séance, et la fiche ouverte s'il y en a une (« seance:…|fiche:… ») */
  function ouJeSuis() {
    const d = docOuvert();
    return [d, ficheOuverte ? 'fiche:' + ficheOuverte.id : null].filter(Boolean).join('|');
  }
  function demarrerSynchro() {
    if (minuteur || !Store.synchroActive()) return;
    boucleSynchro();
  }
  async function boucleSynchro() {
    minuteur = true;
    try { await tick(); } catch (e) { /* on réessaiera au prochain tour */ }
    const aPlusieurs = ouJeSuis().split('|').some((cle) => cle && Store.presents(cle).length);
    minuteur = setTimeout(boucleSynchro, aPlusieurs ? 2000 : 10000);
  }
  async function tick() {
    if (!unlocked || document.hidden || !Store.synchroActive()) return;
    const r = await Store.synchro(ouJeSuis());
    if (!r) return;
    majPresence();
    if (ficheOuverte && r.changes.some((c) => c.cle === 'fiche:' + ficheOuverte.id || c.cle === docOuvert())) {
      const c = r.changes.find((x) => x.cle === 'fiche:' + ficheOuverte.id);
      ficheOuverte.maj();
      if (c && c.par && c.par !== Store.moi()) {
        const nom = (Store.staffById(c.par) || { nom: c.par }).nom;
        if (!vuToast['f' + nom] || Date.now() - vuToast['f' + nom] > 60000) { vuToast['f' + nom] = Date.now(); U.toast(`${nom} a modifié cette fiche`); }
      }
    }
    if (r.changes.length) {
      if (terrainRedraw && r.changes.some((c) => c.cle === 'pointage:' + terrainIso)) terrainRedraw();
      aRafraichir = true;
      // un changement qui modifie mon écran vient d'un autre coach ; « par » est le dernier à avoir écrit (parfois moi)
      const c = r.changes.find((x) => x.cle === docOuvert());
      if (c) {
        const autres = Store.presents(c.cle);
        const qui = c.par && c.par !== Store.moi() ? c.par : autres.length === 1 ? autres[0] : '';
        const nom = qui ? (Store.staffById(qui) || { nom: qui }).nom : 'Un autre coach';
        if (!vuToast[nom] || Date.now() - vuToast[nom] > 60000) { vuToast[nom] = Date.now(); U.toast(`${nom} a modifié cette séance`); }
      }
    }
    rafraichirSiPossible();
  }
  function peutRafraichir() {
    const a = document.activeElement;
    if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    return !(pointeurBas || document.querySelector('.modal-back, .terrain, .dragging'));
  }
  const DEFILE = ['.ps-scroll', '.bib-list', '.table-wrap', '.cr-grid'];
  function rafraichirSiPossible() {
    if (!aRafraichir || !unlocked || !(location.hash || '').startsWith('#/staff') || !peutRafraichir()) return;
    aRafraichir = false;
    const y = window.scrollY;
    const pos = DEFILE.flatMap((sel) => [...document.querySelectorAll(sel)].map((el, i) => ({ sel, i, t: el.scrollTop, l: el.scrollLeft })));
    render();
    const remettre = () => {
      window.scrollTo(0, y);
      pos.forEach((p) => { const el = document.querySelectorAll(p.sel)[p.i]; if (el) { el.scrollTop = p.t; el.scrollLeft = p.l; } });
    };
    remettre(); requestAnimationFrame(() => requestAnimationFrame(remettre));
  }
  /* « Anaïs est aussi sur cette séance » */
  function majPresence() { document.querySelectorAll('.ici-slot').forEach(remplirPresence); }
  function remplirPresence(el) {
    const ids = Store.presents(el.dataset.cle);
    U.clear(el);
    if (!ids.length) return;
    const noms = ids.map((id) => (Store.staffById(id) || { nom: id }).nom);
    const qui = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]} sont` : `${noms[0]} est`;
    el.append(h('span', { class: 'ici' },
      ids.map((id) => h('i', { class: 'ici-pt', style: { background: (Store.staffById(id) || {}).couleur || '#6B6862' } })),
      `${qui} aussi sur cette ${el.dataset.quoi || 'séance'}`));
  }

  /* Envois en attente (mode en ligne) : affichés dans la barre du haut */
  window.addEventListener('f18-file', (e) => {
    const el = document.getElementById('sync'); if (!el) return;
    el.textContent = e.detail ? `${e.detail} envoi${e.detail > 1 ? 's' : ''} en attente` : '';
    el.classList.toggle('on', !!e.detail);
  });

  let lastMobile = null;
  window.Staff = {
    async mount(el) {
      root = el;
      if (!unlocked && Store.enLigne() && Store.sessionStaff()) {
        chargement();
        try { await Store.chargerStaff(); unlocked = true; } catch (e) { Store.deconnexion(); login(e.message === 'Session expirée' ? 'Session expirée : retape ton code' : null); return; }
      }
      if (!unlocked) { login(); return; }
      render(); demarrerSynchro();
    },
    onResize() { const m = U.isMobile(); if (unlocked && lastMobile !== null && lastMobile !== m && tab !== 'cal') render(); lastMobile = m; },
  };
})();
