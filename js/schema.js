/* Éditeur de schéma de situation : poser des attaquantes, défenseuses, animateurs, ballons, plots, textes, flèches,
   lignes nommées (lignes du terrain de rugby ou lignes libres) et zones de jeu avec leurs dimensions (cotes),
   les déplacer à la souris, les supprimer. Coordonnées gardées entre 0 et 1.
   v0.10 : lignes, zones avec cotes, animateur ; flèches et lignes déplaçables, extrémités et coins à tirer ;
   chaque élément a un identifiant, et le schéma ouvert se met à jour quand un autre coach le modifie. */
(function () {
  const { h } = U;
  const VW = 748, VH = 432; // mêmes proportions que le schéma de la fiche exportée
  const KIND = { i: 'items', f: 'fleches', l: 'lignes', z: 'zones' };
  const TRACE = ['passe', 'course', 'ligne', 'zone']; // outils qu'on trace en glissant
  const DERNIERE = {}; // v0.12 : dernière couleur choisie par type d'élément

  /* Lignes du terrain de rugby : nom affiché et trait, comme sur un vrai terrain */
  const LIGNES = [
    ['En-but', 'plein'], ['5 m', 'pointille'], ['22 m', 'plein'], ['10 m', 'pointille'], ['Ligne médiane', 'plein'],
    ['Touche', 'plein'], ['5 m de touche', 'pointille'], ['15 m de touche', 'pointille'], ['Ballon mort', 'plein'],
  ];

  const AIDE = {
    move: 'Clique un élément pour le choisir, glisse-le pour le déplacer. Touche Suppr pour l\'effacer.',
    texte: 'Clique où le texte doit commencer.',
    passe: 'Glisse du départ vers l\'arrivée de la passe.',
    course: 'Glisse du départ vers l\'arrivée de la course.',
    ligne: 'Glisse pour tracer la ligne. Près de l\'horizontale ou de la verticale, elle se met droite toute seule.',
    zone: 'Glisse d\'un coin à l\'autre de la zone, puis tape ses dimensions.',
  };

  /* Identifiants des éléments : la synchro met alors à jour chaque élément sur place, et deux coachs qui modifient
     deux éléments différents du même schéma ne s'écrasent plus. Un élément d'avant la v0.10 reçoit un identifiant
     tiré de sa place dans la liste : le même chez tous les coachs qui ouvrent la fiche. Renvoie vrai si un identifiant a été ajouté. */
  function assurerIds(schema) {
    let ajout = false;
    Object.entries(KIND).forEach(([k, cle]) => {
      const l = schema[cle];
      if (!Array.isArray(l)) return;
      const pris = new Set(l.map((x) => x && x.id).filter(Boolean));
      l.forEach((x, n) => {
        if (!x || x.id) return;
        let id = k + n;
        while (pris.has(id)) id += 'x';
        x.id = id; pris.add(id); ajout = true;
      });
    });
    return ajout;
  }

  function editor(schema, onChange) {
    // la synchro peut remplacer ou retirer une liste : on y accède toujours par ici
    const arr = (k) => (Array.isArray(schema[k]) ? schema[k] : (schema[k] = []));
    const elt = (id) => (id ? arr(KIND[id[0]])[+id.slice(1)] : null);
    arr('items'); arr('fleches');
    let tool = 'move', selRef = null, drag = null, draft = null, focusDim = false;
    // l'élément choisi est gardé par référence : la sélection le suit même si un autre coach ajoute ou retire des éléments
    const selId = () => {
      if (!selRef) return null;
      const n = arr(KIND[selRef.k]).indexOf(selRef.o);
      if (n < 0) { selRef = null; return null; }
      return selRef.k + n;
    };
    if (assurerIds(schema)) onChange();

    const host = h('div', { class: 'schema-host' });
    const TOOLS = [
      ['move', 'Déplacer'], null,
      ['att', '+ Attaquante'], ['def', '+ Défenseuse'], ['anim', '+ Animateur'], ['ballon', '+ Ballon'], ['texte', '+ Texte'], null,
      ['plot', '+ Plot'], ['piquet', '+ Piquet'], ['boudin', '+ Boudin'], ['bouclier', '+ Bouclier'], null,
      ['passe', 'Flèche passe'], ['course', 'Flèche course'], ['ligne', 'Ligne'], ['zone', 'Zone + dimensions'], null,
    ];
    /* v0.12 : couleur au choix. La dernière couleur choisie pour un type d'élément sert aux suivants du même type
       (sur toutes les pages, tant que l'appli reste ouverte : voir DERNIERE plus haut). */
    const derniere = DERNIERE;
    const COLORABLES = ['att', 'def', 'plot', 'piquet', 'boudin', 'bouclier'];
    const NOMS = { bleu: 'Bleu', rouge: 'Rouge', jaune: 'Jaune', orange: 'Orange', violet: 'Violet', blanc: 'Blanc', noir: 'Noir' };
    function couleurs(o, type) {
      const actuelle = o.c && Render.COULEURS[o.c] ? o.c : Render.DEFAUT[type];
      return h('span', { class: 'swatches' }, h('span', { class: 'note' }, 'Couleur :'), Object.entries(Render.COULEURS).map(([k, v]) => h('button', {
        class: 'sw' + (actuelle === k ? ' on' : ''), title: NOMS[k], 'aria-label': NOMS[k], style: { background: v },
        onclick: () => { o.c = k; derniere[type] = k; draw(); drawLabel(); onChange(); },
      })));
    }
    const bar = h('div', { class: 'schema-tools' });
    const labelBox = h('div', { class: 'schema-label' });

    function drawBar() {
      U.clear(bar);
      TOOLS.forEach((t) => {
        if (!t) { bar.append(h('span', { class: 'schema-sep' })); return; }
        const [id, l] = t;
        bar.append(h('button', { class: 'chip' + (tool === id ? ' on' : ''), onclick: () => { tool = id; if (id !== 'move') selRef = null; redraw(); } }, l));
      });
      bar.append(h('button', { class: 'chip danger', disabled: !selId(), onclick: suppr }, 'Supprimer'));
      bar.append(h('button', {
        class: 'chip', onclick: async () => {
          if (!(await U.confirmer('Effacer tout le schéma ?'))) return;
          Object.values(KIND).forEach((k) => { schema[k] = []; });
          selRef = null; changed();
        },
      }, 'Tout effacer'));
    }

    function drawLabel() {
      U.clear(labelBox);
      const sel = selId(), o = elt(sel);
      if (!o) { labelBox.append(h('span', { class: 'note' }, AIDE[tool] || 'Clique sur le terrain pour poser l\'élément.')); return; }
      const k = sel[0];
      if (k === 'i') {
        const inp = h('input', { class: 'input', value: o.label || '', placeholder: o.t === 'texte' ? 'Texte' : o.t === 'anim' ? 'Étiquette (ex. lance le jeu)' : COLORABLES.includes(o.t) && !['att', 'def'].includes(o.t) ? 'Étiquette (facultatif)' : 'Étiquette (ex. 10, 1re porteuse)' });
        inp.addEventListener('input', () => { o.label = inp.value; draw(); onChange(); });
        labelBox.append(h('span', { class: 'note' }, 'Texte de l\'élément choisi :'), inp);
        if (COLORABLES.includes(o.t)) labelBox.append(couleurs(o, o.t));
        if (o.t === 'boudin' || o.t === 'bouclier') {
          labelBox.append(h('button', { class: 'chip sm', title: 'Tourner d\'un huitième de tour', onclick: () => { o.rot = ((+o.rot || 0) + 45) % 360; draw(); onChange(); } }, '↻ Tourner'));
        }
        if (o.t === 'def') {
          // v0.12 : bouclier porté par la défenseuse ; le choix (et son orientation) sert aux défenseuses suivantes
          const cb = h('input', { type: 'checkbox', checked: !!o.bouclier });
          cb.addEventListener('change', () => {
            if (cb.checked) o.bouclier = true; else delete o.bouclier;
            derniere.defBouclier = !!o.bouclier;
            draw(); drawLabel(); onChange();
          });
          labelBox.append(h('label', { class: 'chk-bouclier' }, cb, 'Avec bouclier'));
          if (o.bouclier) {
            labelBox.append(h('button', { class: 'chip sm', title: 'Tourner le bouclier d\'un huitième de tour autour de la joueuse', onclick: () => {
              o.rot = ((+o.rot || 0) + 45) % 360; derniere.defRot = o.rot; draw(); onChange();
            } }, '↻ Tourner le bouclier'));
          }
        }
      } else if (k === 'l') {
        const choix = h('select', { class: 'input sel-ligne' },
          h('option', { value: '' }, 'Ligne du terrain…'),
          LIGNES.map(([n]) => h('option', { value: n, selected: o.nom === n }, n)));
        const nom = h('input', { class: 'input', value: o.nom || '', placeholder: 'Nom affiché (ex. ligne de départ)' });
        const styleBox = h('span', { class: 'schema-style' });
        const drawStyle = () => U.clear(styleBox).append(...[['plein', 'Trait plein'], ['pointille', 'Pointillé']].map(([v, t]) => h('button', {
          class: 'chip sm' + ((o.style || 'plein') === v ? ' on' : ''), onclick: () => { o.style = v; drawStyle(); draw(); onChange(); },
        }, t)));
        choix.addEventListener('change', () => {
          const l = LIGNES.find(([n]) => n === choix.value);
          if (!l) return;
          o.nom = l[0]; o.style = l[1]; nom.value = o.nom;
          drawStyle(); draw(); onChange();
        });
        nom.addEventListener('input', () => { o.nom = nom.value; choix.value = LIGNES.some(([n]) => n === o.nom) ? o.nom : ''; draw(); onChange(); });
        drawStyle();
        labelBox.append(h('span', { class: 'note' }, 'Ligne :'), choix, nom, styleBox, couleurs(o, 'ligne'));
      } else if (k === 'z') {
        const dim = (key, sym) => {
          const inp = h('input', { class: 'input dim', type: 'text', inputmode: 'decimal', value: +o[key] > 0 ? String(o[key]).replace('.', ',') : '', placeholder: '?' });
          inp.addEventListener('input', () => { const v = parseFloat(inp.value.replace(',', '.')); o[key] = v > 0 ? v : ''; draw(); onChange(); });
          inp.addEventListener('change', () => { if (proportions(o)) { draw(); onChange(); } });
          return h('label', { class: 'dim-l', title: sym === '↔' ? 'Côté horizontal' : 'Côté vertical' }, sym, inp, 'm');
        };
        const a = dim('dimH', '↔'), b = dim('dimV', '↕');
        labelBox.append(h('span', { class: 'note' }, 'Dimensions de la zone :'), a, h('span', { class: 'note' }, '×'), b,
          h('span', { class: 'note' }, 'La zone prend les proportions saisies. Tire un coin pour l\'ajuster.'));
        if (focusDim) { focusDim = false; setTimeout(() => a.querySelector('input').focus(), 30); }
      } else {
        labelBox.append(h('span', { class: 'note' }, 'Flèche choisie : glisse-la pour la déplacer, tire une extrémité pour la modifier.'), couleurs(o, 'fleche'));
      }
    }

    function draw() {
      const tmp = { items: arr('items'), fleches: arr('fleches').slice(), lignes: arr('lignes').slice(), zones: arr('zones').slice() };
      if (draft) {
        if (draft.k === 'ligne') tmp.lignes.push(draft);
        else if (draft.k === 'zone') tmp.zones.push(rect(draft));
        else tmp.fleches.push(draft);
      }
      host.innerHTML = `<svg viewBox="0 0 ${VW} ${VH}" class="schema-svg">${Render.defs()}${Render.schemaInner(tmp, 0, 0, VW, VH, { edit: true, sel: selId(), r: 15, fs: 17, cs: 16 })}</svg>`;
    }
    function redraw() { draw(); drawBar(); drawLabel(); }
    function changed() { redraw(); onChange(); }

    function suppr() {
      const sel = selId();
      if (!sel) return;
      const k = KIND[sel[0]], n = +sel.slice(1);
      const [o] = arr(k).splice(n, 1);
      selRef = null; changed();
      U.undoToast('Élément du schéma supprimé', () => { const l = arr(k); l.splice(Math.min(n, l.length), 0, o); changed(); });
    }

    const rect = (d) => ({ x: Math.min(d.x1, d.x2), y: Math.min(d.y1, d.y2), w: Math.abs(d.x2 - d.x1), h: Math.abs(d.y2 - d.y1), dimH: '', dimV: '' });

    /* Une ligne presque horizontale ou verticale se redresse (l'extrémité qu'on tire suit) */
    function droit(s, bout) {
      const a = Math.abs(Math.atan2((s.y2 - s.y1) * VH, (s.x2 - s.x1) * VW) * 180 / Math.PI);
      const hori = a < 7 || a > 173, vert = Math.abs(a - 90) < 7;
      if (bout === 'b') { if (hori) s.y2 = s.y1; else if (vert) s.x2 = s.x1; }
      else if (hori) s.y1 = s.y2; else if (vert) s.x1 = s.x2;
    }

    /* La zone prend les proportions de ses dimensions : même largeur et même centre, en restant dans le schéma */
    function proportions(z) {
      const H = +z.dimH, V = +z.dimV;
      if (!(H > 0 && V > 0)) return false;
      const r = H / V, cx = z.x + z.w / 2, cy = z.y + z.h / 2;
      let w = z.w * VW, hh = w / r;
      const maxW = VW * 0.9, maxH = VH * 0.86;
      if (hh > maxH) { hh = maxH; w = hh * r; }
      if (w > maxW) { w = maxW; hh = w / r; }
      z.w = w / VW; z.h = hh / VH;
      z.x = Math.max(0, Math.min(1 - z.w, cx - z.w / 2));
      z.y = Math.max(0, Math.min(1 - z.h, cy - z.h / 2));
      return true;
    }

    const pos = (e) => {
      const r = host.querySelector('svg').getBoundingClientRect();
      return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
    };

    host.addEventListener('pointerdown', (e) => {
      const [x, y] = pos(e);
      const hit = (e.target.getAttribute && e.target.getAttribute('data-hit')) || null;
      if (tool === 'move') {
        const [id, coin] = (hit || '').split(':');
        const o = elt(id);
        selRef = o ? { k: id[0], o } : null;
        if (o) {
          if (id[0] === 'i') drag = { mode: 'item', o, dx: o.x - x, dy: o.y - y };
          else if (id[0] === 'z') {
            drag = coin
              ? { mode: 'coin', o, fx: coin.includes('w') ? o.x + o.w : o.x, fy: coin.includes('n') ? o.y + o.h : o.y }
              : { mode: 'zone', o, dx: o.x - x, dy: o.y - y };
          } else drag = coin ? { mode: 'bout', o, b: coin, ligne: id[0] === 'l' } : { mode: 'trait', o, x0: x, y0: y, g: { ...o } };
          host.setPointerCapture(e.pointerId);
        }
        redraw();
        return;
      }
      if (TRACE.includes(tool)) {
        draft = { k: tool, x1: x, y1: y, x2: x, y2: y };
        host.setPointerCapture(e.pointerId);
        return;
      }
      const it = { id: U.uid(), t: tool, x, y };
      if (derniere[tool]) it.c = derniere[tool];
      if (tool === 'def' && derniere.defBouclier) { it.bouclier = true; if (derniere.defRot) it.rot = derniere.defRot; }
      const poser = () => { arr('items').push(it); selRef = { k: 'i', o: it }; tool = 'move'; changed(); };
      if (tool === 'texte') { U.ask('Texte à afficher', '').then((v) => { if (v) { it.label = v; poser(); } }); return; }
      poser();
    });

    host.addEventListener('pointermove', (e) => {
      if (!drag && !draft) return;
      const [x, y] = pos(e);
      if (draft) {
        draft.x2 = x; draft.y2 = y;
        if (draft.k === 'ligne') droit(draft, 'b');
        draw();
        return;
      }
      const o = drag.o;
      if (drag.mode === 'item') { o.x = x + drag.dx; o.y = y + drag.dy; }
      else if (drag.mode === 'zone') { o.x = Math.max(0, Math.min(1 - o.w, x + drag.dx)); o.y = Math.max(0, Math.min(1 - o.h, y + drag.dy)); }
      else if (drag.mode === 'coin') { o.x = Math.min(drag.fx, x); o.y = Math.min(drag.fy, y); o.w = Math.abs(x - drag.fx); o.h = Math.abs(y - drag.fy); }
      else if (drag.mode === 'bout') {
        if (drag.b === 'a') { o.x1 = x; o.y1 = y; } else { o.x2 = x; o.y2 = y; }
        if (drag.ligne) droit(o, drag.b);
      } else if (drag.mode === 'trait') {
        const g = drag.g;
        const dx = Math.max(-Math.min(g.x1, g.x2), Math.min(1 - Math.max(g.x1, g.x2), x - drag.x0));
        const dy = Math.max(-Math.min(g.y1, g.y2), Math.min(1 - Math.max(g.y1, g.y2), y - drag.y0));
        o.x1 = g.x1 + dx; o.x2 = g.x2 + dx; o.y1 = g.y1 + dy; o.y2 = g.y2 + dy;
      }
      drag.moved = true;
      draw();
    });

    function fin() {
      if (drag) { const bouge = drag.moved; drag = null; if (bouge) onChange(); }
      if (draft) {
        const d = draft;
        draft = null;
        if (d.k === 'zone') {
          const z = Object.assign({ id: U.uid() }, rect(d));
          if (z.w > 0.03 && z.h > 0.03) { arr('zones').push(z); selRef = { k: 'z', o: z }; tool = 'move'; focusDim = true; }
        } else if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.02) {
          if (d.k === 'ligne') { const l = { id: U.uid(), x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, nom: '', style: 'plein' }; if (derniere.ligne) l.c = derniere.ligne; arr('lignes').push(l); selRef = { k: 'l', o: l }; }
          else { const f = Object.assign({ id: U.uid() }, d); if (derniere.fleche) f.c = derniere.fleche; arr('fleches').push(f); selRef = { k: 'f', o: f }; }
        }
        changed();
      }
    }
    host.addEventListener('pointerup', fin);
    host.addEventListener('pointercancel', fin);
    host.tabIndex = 0;
    host.addEventListener('keydown', (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && selRef) { e.preventDefault(); suppr(); } });

    drawBar(); draw(); drawLabel();
    const el = h('div', { class: 'schema-ed' }, bar, host, labelBox);
    /* Modification reçue d'un autre coach : on redessine, sauf pendant un tracé ou un déplacement (il se redessine
       à chaque mouvement), et sans toucher au champ où l'on est en train d'écrire. */
    el.majDistant = () => {
      if (drag || draft) return;
      if (assurerIds(schema)) onChange(); // élément ajouté par un coach dont l'appli n'est pas encore à jour
      draw(); drawBar();
      if (!labelBox.contains(document.activeElement)) drawLabel();
    };
    return el;
  }

  /* ---------- Pages du schéma (v0.12) ----------
     Une situation en plusieurs temps : jusqu'à 4 pages. La page 1 reste f.schema (les applis d'avant la v0.12
     la lisent toujours), les pages 2 à 4 sont dans f.pages, chacune avec un identifiant : la synchro fusionne
     page par page, puis élément par élément. Une nouvelle page part d'une copie de la page affichée. */
  const contenu = (p) => {
    const c = JSON.parse(JSON.stringify({ items: p.items || [], fleches: p.fleches || [], lignes: p.lignes || [], zones: p.zones || [] }));
    Object.values(c).forEach((l) => l.forEach((x) => { if (x) x.id = U.uid(); })); // identifiants neufs, propres à la nouvelle page
    return c;
  };

  function multi(f, onChange) {
    f.schema = f.schema || { items: [], fleches: [] };
    const liste = () => Render.pagesSchema(f);
    let cur = 0, page = f.schema, ed = null;
    const tabs = h('div', { class: 'schema-pages' });
    const titreBox = h('div', { class: 'schema-page-titre' });
    const slot = h('div');

    function montrer(n) {
      const l = liste();
      cur = Math.max(0, Math.min(n, l.length - 1));
      page = l[cur];
      ed = editor(page, onChange);
      U.clear(slot).append(ed);
      drawTabs(); drawTitre();
    }
    function drawTabs() {
      const l = liste();
      U.clear(tabs);
      l.forEach((p, n) => tabs.append(h('button', {
        class: 'chip sm' + (n === cur ? ' on' : ''), title: p.titre || '', onclick: () => montrer(n),
      }, `Page ${n + 1}`, p.titre ? h('span', { class: 'pg-t' }, p.titre) : null)));
      if (l.length < Render.MAX_PAGES) tabs.append(h('button', { class: 'chip sm', title: 'La nouvelle page part d\'une copie de la page affichée', onclick: ajouter }, '+ Page (copie de celle-ci)'));
      if (l.length > 1) tabs.append(h('button', { class: 'chip sm danger', onclick: supprimer }, 'Supprimer cette page'));
    }
    function drawTitre() {
      U.clear(titreBox);
      if (liste().length < 2 && !page.titre) return; // une seule page : pas de titre à donner
      const inp = h('input', { class: 'input', value: page.titre || '', maxlength: 40, placeholder: 'Titre de la page, facultatif (ex. la défense recule)' });
      const p = page;
      inp.addEventListener('input', () => { p.titre = inp.value; onChange(); drawTabs(); });
      titreBox.append(h('span', { class: 'note' }, `Page ${cur + 1} :`), inp);
    }
    function ajouter() {
      const l = liste();
      if (l.length >= Render.MAX_PAGES) return;
      const p = Object.assign({ id: 'p-' + U.uid(), titre: '' }, contenu(l[cur]));
      if (!Array.isArray(f.pages)) f.pages = [];
      f.pages.splice(cur, 0, p); // juste après la page affichée
      onChange(); montrer(cur + 1);
    }
    function supprimer() {
      const l = liste();
      if (l.length < 2) return;
      const n = cur;
      let annuler;
      if (n === 0) {
        // la page 2 devient la page 1 : son contenu passe dans f.schema
        const s0 = f.schema;
        const avant = JSON.parse(JSON.stringify({ titre: s0.titre || '', items: s0.items || [], fleches: s0.fleches || [], lignes: s0.lignes || [], zones: s0.zones || [] }));
        const [p2] = f.pages.splice(0, 1);
        Object.assign(f.schema, { titre: p2.titre || '', items: p2.items || [], fleches: p2.fleches || [], lignes: p2.lignes || [], zones: p2.zones || [] });
        annuler = () => { f.pages = Array.isArray(f.pages) ? f.pages : []; f.pages.splice(0, 0, p2); Object.assign(f.schema, avant); onChange(); montrer(0); };
      } else {
        const [p] = f.pages.splice(n - 1, 1);
        annuler = () => { f.pages = Array.isArray(f.pages) ? f.pages : []; f.pages.splice(Math.min(n - 1, f.pages.length), 0, p); onChange(); montrer(n); };
      }
      onChange(); montrer(Math.max(0, n - 1));
      U.undoToast(`Page ${n + 1} du schéma supprimée`, annuler);
    }

    const el = h('div', { class: 'schema-multi' }, tabs, titreBox, slot);
    /* Modification reçue d'un autre coach : la page affichée reste la même (suivie par référence) ;
       si un autre coach l'a supprimée, on revient à la page la plus proche. */
    el.majDistant = () => {
      const l = liste(), n = l.indexOf(page);
      if (n < 0) { montrer(Math.min(cur, l.length - 1)); return; }
      cur = n;
      ed.majDistant(); drawTabs();
      if (!titreBox.contains(document.activeElement)) drawTitre();
    };
    montrer(0);
    return el;
  }

  window.SchemaEditor = { editor, multi, assurerIds, LIGNES };
})();
