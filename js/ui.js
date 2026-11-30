/* Outils communs : création d'éléments, dates en français, couleurs des niveaux, fenêtres. */
(function () {
  const U = {};

  U.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') {
          for (const [p, pv] of Object.entries(v)) {
            if (p.startsWith('--')) el.style.setProperty(p, pv); else el.style[p] = pv;
          }
        }
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'value') el.value = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };

  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  U.esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  U.uid = () => Math.random().toString(36).slice(2, 9);

  /* Dates (format ISO local AAAA-MM-JJ) */
  U.JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  U.MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  U.iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  U.parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  U.addDays = (iso, n) => { const d = U.parse(iso); d.setDate(d.getDate() + n); return U.iso(d); };
  U.diffDays = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000);
  U.weekStart = (iso) => { const d = U.parse(iso); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return U.iso(d); };
  U.fmtLong = (iso) => { const d = U.parse(iso); return `${U.JOURS[d.getDay()]} ${d.getDate() === 1 ? '1er' : d.getDate()} ${U.MOIS[d.getMonth()]}`; };
  U.MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  U.fmtDay = (iso) => { const d = U.parse(iso); return `${U.JOURS[d.getDay()].slice(0, 3)}. ${d.getDate()} ${U.MOIS_C[d.getMonth()]}`; };
  U.fmtShort = (iso) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y.slice(2)}`; };
  U.fmtDM = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
  U.fmtDuree = (min) => {
    min = Math.round(min || 0);
    if (min < 60) return `${min}'`;
    const h = Math.floor(min / 60), m = min % 60;
    return m ? `${h}H${String(m).padStart(2, '0')}` : `${h}H`;
  };

  /* Échelles d'intensité (mêmes couleurs que l'affiche « Règles d'entraînement ») */
  U.LV = { 1: '#4DB848', 2: '#FFD200', 3: '#F7941D', 4: '#E21F26' };
  U.lvInk = (n) => (n === 4 ? '#FFFFFF' : '#141414');
  U.COURSE = window.REGLES.course;
  U.COMBAT = { 1: 'Toucher 2 mains + épaule', 2: 'Blocage haut du corps', 3: 'Plaquage aux jambes', 4: 'Règles match' };

  /* Formats de situation (colonne de gauche de la trame) */
  U.FORMATS = [
    { id: 'skills', label: 'Skills', sub: 'technique' },
    { id: 'reduit', label: 'Réduit' },
    { id: 'fitness', label: 'Fitness game' },
    { id: 'semi', label: 'Semi-collectif' },
    { id: 'collectif', label: 'Collectif' },
    { id: 'separe', label: 'Séparé', sub: 'avants - 3/4' },
    { id: 'duel', label: 'Duel' },
    { id: 'video', label: 'Vidéo' },
  ];
  U.formatLabel = (id) => (U.FORMATS.find((t) => t.id === id) || { label: id || '' }).label;
  /* Bloc vidéo (v0.8) : pas d'intensité course ni combat, couleur neutre sur la trame et le terrain */
  U.isVideo = (b) => !!b && b.format === 'video';
  U.VIDEO_COL = '#DAD6CF';
  U.blocCouleur = (b) => (U.isVideo(b) ? U.VIDEO_COL : U.LV[Math.max(...b.lanes.map((l) => +l.course || 1))]);

  /* Rôles du staff sur une situation */
  U.ROLES = ['Anime', 'Arbitre', 'Feedback', 'Observe', 'Chrono', 'Vidéo', 'Soins'];

  /* Couleur d'un score SEF sur 25 */
  U.sefColor = (s) => (s >= 20 ? U.LV[1] : s >= 16 ? U.LV[2] : s >= 12 ? U.LV[3] : U.LV[4]);

  /* Fenêtre modale */
  U.modal = function (title, body, opts = {}) {
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); opts.onClose && opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const back = U.h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } },
      U.h('div', { class: 'modal' + (opts.wide ? ' wide' : '') },
        U.h('div', { class: 'modal-head' },
          U.h('div', { class: 'modal-title' }, title),
          U.h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: close }, '✕')),
        U.h('div', { class: 'modal-body' }, body)));
    document.body.appendChild(back);
    document.addEventListener('keydown', onKey);
    return close;
  };

  U.toast = function (msg) {
    const t = U.h('div', { class: 'toast' }, msg);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 2200);
  };

  /* Toast avec bouton « Annuler » : la suppression est faite tout de suite, l'annulation la défait */
  U.undoToast = function (msg, undo, ms = 6000) {
    document.querySelectorAll('.toast.undo').forEach((t) => t.remove());
    let fait = false;
    const t = U.h('div', { class: 'toast undo' }, U.h('span', {}, msg),
      U.h('button', { class: 'toast-btn', onclick: () => { if (fait) return; fait = true; undo(); t.remove(); } }, 'Annuler'));
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, ms);
  };

  /* Confirmation et saisie dans une fenêtre de l'appli (remplacent confirm() et prompt()) */
  U.confirmer = (texte, ok = 'Confirmer') => new Promise((res) => {
    let rep = false;
    const close = U.modal('Confirmer', U.h('div', { class: 'stack' }, U.h('div', {}, texte),
      U.h('div', { class: 'row gap' },
        U.h('button', { class: 'btn red', onclick: () => { rep = true; close(); } }, ok),
        U.h('button', { class: 'btn ghost', onclick: () => close() }, 'Annuler'))), { onClose: () => res(rep) });
  });
  U.ask = (label, defaut = '', type = 'text') => new Promise((res) => {
    let rep = null;
    const inp = U.h('input', { class: 'input', type, value: defaut });
    const valider = () => { rep = inp.value; close(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') valider(); });
    const close = U.modal(label, U.h('div', { class: 'stack' }, inp,
      U.h('div', { class: 'row gap' }, U.h('button', { class: 'btn red', onclick: valider }, 'Valider'), U.h('button', { class: 'btn ghost', onclick: () => close() }, 'Annuler'))), { onClose: () => res(rep) });
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  });

  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  U.isMobile = () => window.matchMedia('(max-width: 900px)').matches;

  window.U = U;
})();
