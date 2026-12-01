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
      ['att', '+ Attaquante'], ['def', '+ Défenseuse'], ['anim', '+ Animateur'], ['ballon', '+ Ballon'], ['plot', '+ Plot'], ['texte', '+ Texte'], null,
      ['passe', 'Flèche passe'], ['course', 'Flèche course'], ['ligne', 'Ligne'], ['zone', 'Zone + dimensions'], null,
    ];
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
        const inp = h('input', { class: 'input', value: o.label || '', placeholder: o.t === 'texte' ? 'Texte' : o.t === 'anim' ? 'Étiquette (ex. lance le jeu)' : 'Étiquette (ex. 10, 1re porteuse)' });
        inp.addEventListener('input', () => { o.label = inp.value; draw(); onChange(); });
        labelBox.append(h('span', { class: 'note' }, 'Texte de l\'élément choisi :'), inp);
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
        labelBox.append(h('span', { class: 'note' }, 'Ligne :'), choix, nom, styleBox);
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
        labelBox.append(h('span', { class: 'note' }, 'Flèche choisie : glisse-la pour la déplacer, tire une extrémité pour la modifier.'));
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
          if (d.k === 'ligne') { const l = { id: U.uid(), x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, nom: '', style: 'plein' }; arr('lignes').push(l); selRef = { k: 'l', o: l }; }
          else { const f = Object.assign({ id: U.uid() }, d); arr('fleches').push(f); selRef = { k: 'f', o: f }; }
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

  window.SchemaEditor = { editor, assurerIds, LIGNES };
})();
