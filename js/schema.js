/* Éditeur de schéma de situation : poser des attaquantes, défenseuses, ballons, plots, textes et flèches
   sur un terrain vert, les déplacer à la souris, les supprimer. Coordonnées gardées entre 0 et 1. */
(function () {
  const { h } = U;
  const VW = 760, VH = 410;

  function editor(schema, onChange) {
    schema.items = schema.items || [];
    schema.fleches = schema.fleches || [];
    let tool = 'move', sel = null, drag = null, draft = null;

    const host = h('div', { class: 'schema-host' });
    const TOOLS = [
      ['move', 'Déplacer'], ['att', '+ Attaquante'], ['def', '+ Défenseuse'], ['ballon', '+ Ballon'],
      ['plot', '+ Plot'], ['texte', '+ Texte'], ['passe', 'Flèche passe'], ['course', 'Flèche course'],
    ];
    const bar = h('div', { class: 'schema-tools' });
    const labelBox = h('div', { class: 'schema-label' });

    function drawBar() {
      U.clear(bar);
      TOOLS.forEach(([id, l]) => bar.append(h('button', { class: 'chip' + (tool === id ? ' on' : ''), onclick: () => { tool = id; drawBar(); } }, l)));
      bar.append(h('button', { class: 'chip danger', disabled: !sel, onclick: suppr }, 'Supprimer'));
      bar.append(h('button', { class: 'chip', onclick: async () => { if (await U.confirmer('Effacer tout le schéma ?')) { schema.items = []; schema.fleches = []; sel = null; changed(); } } }, 'Tout effacer'));
    }
    function drawLabel() {
      U.clear(labelBox);
      if (!sel || sel[0] !== 'i') return;
      const it = schema.items[+sel.slice(1)];
      const inp = h('input', { class: 'input', value: it.label || '', placeholder: it.t === 'texte' ? 'Texte' : 'Étiquette (ex. 10, 1re porteuse)' });
      inp.addEventListener('input', () => { it.label = inp.value; draw(); onChange(); });
      labelBox.append(h('span', { class: 'note' }, 'Texte de l\'élément sélectionné :'), inp);
    }
    function draw() {
      const tmp = draft ? { items: schema.items, fleches: schema.fleches.concat([draft]) } : schema;
      host.innerHTML = `<svg viewBox="0 0 ${VW} ${VH}" class="schema-svg">${Render.defs()}${Render.schemaInner(tmp, 0, 0, VW, VH, { edit: true, sel, r: 15, fs: 17 })}</svg>`;
    }
    function changed() { draw(); drawBar(); drawLabel(); onChange(); }
    function suppr() {
      if (!sel) return;
      if (sel[0] === 'i') schema.items.splice(+sel.slice(1), 1); else schema.fleches.splice(+sel.slice(1), 1);
      sel = null; changed();
    }
    const pos = (e) => {
      const r = host.querySelector('svg').getBoundingClientRect();
      return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
    };

    host.addEventListener('pointerdown', (e) => {
      const [x, y] = pos(e);
      const hit = e.target.getAttribute && e.target.getAttribute('data-hit');
      if (tool === 'move') {
        sel = hit || null;
        if (hit && hit[0] === 'i') { const it = schema.items[+hit.slice(1)]; drag = { it, dx: it.x - x, dy: it.y - y }; host.setPointerCapture(e.pointerId); }
        draw(); drawBar(); drawLabel();
        return;
      }
      if (tool === 'passe' || tool === 'course') {
        draft = { k: tool, x1: x, y1: y, x2: x, y2: y };
        host.setPointerCapture(e.pointerId);
        return;
      }
      const it = { t: tool, x, y };
      const poser = () => { schema.items.push(it); sel = 'i' + (schema.items.length - 1); tool = 'move'; changed(); };
      if (tool === 'texte') { U.ask('Texte à afficher', '').then((v) => { if (v) { it.label = v; poser(); } }); return; }
      poser();
    });
    host.addEventListener('pointermove', (e) => {
      if (drag) { const [x, y] = pos(e); drag.it.x = x + drag.dx; drag.it.y = y + drag.dy; draw(); }
      else if (draft) { const [x, y] = pos(e); draft.x2 = x; draft.y2 = y; draw(); }
    });
    host.addEventListener('pointerup', () => {
      if (drag) { drag = null; onChange(); }
      if (draft) {
        if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 0.02) { schema.fleches.push(draft); sel = 'f' + (schema.fleches.length - 1); }
        draft = null; changed();
      }
    });
    host.tabIndex = 0;
    host.addEventListener('keydown', (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); suppr(); } });

    drawBar(); draw();
    return h('div', { class: 'schema-ed' }, bar, host, labelBox);
  }

  window.SchemaEditor = { editor };
})();
