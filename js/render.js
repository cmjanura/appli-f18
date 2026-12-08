/* Rendu des trames de séance et des fiches situation en SVG 16:9 (1600 x 900),
   dans la direction artistique de l'affiche « Règles d'entraînement » (bandeau noir, filet rouge, titres condensés,
   couleurs des niveaux, bandeau des règles en pied), puis export en PNG (téléchargement ou partage WhatsApp). */
(function () {
  const W = 1600, H = 900;
  const RED = '#E21F26', INK = '#141414', MUTE = '#6B6862', PAPER = '#FBFAF7', LINE = '#D9D6D0', GREY = '#BDBAB4';
  const DIN = "'DIN Condensed','Barlow Condensed','Roboto Condensed','sans-serif-condensed','Arial Narrow',sans-serif";
  const BODY = "'Avenir Next','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const ATT = '#1F5FD1', DEF = '#E21F26', FIELD = '#2E9E4F';
  const X = (s) => U.esc(s);
  let IMGS = []; // images posées par-dessus le SVG (photos des coachs, poings) : affichage et export PNG

  /* Mesure et découpe du texte en lignes */
  const ctx = document.createElement('canvas').getContext('2d');
  function wrap(text, size, weight, family, maxW) {
    ctx.font = `${weight} ${size}px ${family}`;
    const out = [];
    String(text || '').split('\n').forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      let cur = '';
      words.forEach((w) => {
        const t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width <= maxW || !cur) cur = t;
        else { out.push(cur); cur = w; }
      });
      out.push(cur);
    });
    return out;
  }
  function fit(text, maxW, maxH, sizes, weight, family, lh = 1.22) {
    for (const size of sizes) {
      const lines = wrap(text, size, weight, family, maxW);
      if (lines.length * size * lh <= maxH) return { lines, size, lh: size * lh };
    }
    const size = sizes[sizes.length - 1];
    const max = Math.max(1, Math.floor(maxH / (size * lh)));
    const lines = wrap(text, size, weight, family, maxW);
    if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, '') + '…'; }
    return { lines, size, lh: size * lh };
  }
  function textLines(f, x, { cy, top, anchor = 'middle', fill = INK, weight = 700, family = BODY, ls = 0 }) {
    const total = f.lines.length * f.lh;
    const y0 = top != null ? top + f.size * 0.92 : cy - total / 2 + f.size * 0.82;
    let s = `<text x="${x}" font-family="${family}" font-size="${f.size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls ? ` letter-spacing="${ls}"` : ''}>`;
    f.lines.forEach((l, i) => { s += `<tspan x="${x}" y="${(y0 + i * f.lh).toFixed(1)}">${X(l)}</tspan>`; });
    return s + '</text>';
  }
  const T = (x, y, txt, o = {}) => `<text x="${x}" y="${y}" font-family="${o.f || BODY}" font-size="${o.s || 18}" font-weight="${o.w || 700}" fill="${o.c || INK}" text-anchor="${o.a || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${X(txt)}</text>`;
  const open = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>`;
  /* Couleurs au choix des éléments du schéma (v0.12) : joueuses, plots, piquets, boudins, boucliers, lignes, flèches.
     Sans couleur choisie, chaque élément garde sa couleur habituelle (DEFAUT). */
  const COULEURS = { bleu: '#1F5FD1', rouge: '#E21F26', jaune: '#FFD200', orange: '#F7941D', violet: '#8E44C9', blanc: '#FFFFFF', noir: '#141414' };
  const DEFAUT = { att: 'bleu', def: 'rouge', plot: 'orange', piquet: 'jaune', boudin: 'noir', bouclier: 'blanc', ligne: 'blanc', fleche: 'blanc' };
  const coul = (o, t) => COULEURS[o.c] || COULEURS[DEFAUT[t]];
  const bord = (hex) => (hex === '#FFFFFF' || hex === '#FFD200' ? INK : '#FFFFFF'); // contour lisible sur l'herbe
  const marqueurs = () => Object.entries(COULEURS).filter(([k]) => k !== 'blanc')
    .map(([k, v]) => `<marker id="ah-${k}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${v}"/></marker>`).join('');
  const defs = () => `<defs>
    <marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#FFFFFF"/></marker>${marqueurs()}
    <marker id="ahk" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker>
  </defs>`;

  /* Titre de partie : capitales espacées + filet gris, comme « LES ÉCHELLES D'INTENSITÉ » */
  function sectionTitle(x, y, w, txt) {
    ctx.font = `700 26px ${DIN}`;
    const tw = ctx.measureText(txt).width + txt.length * 3.4;
    return T(x, y, txt, { f: DIN, s: 26, ls: 3.4 }) + `<line x1="${x + tw + 14}" x2="${x + w}" y1="${y - 9}" y2="${y - 9}" stroke="${LINE}" stroke-width="2"/>`;
  }

  /* Bandeau noir du haut : logo, surtitre rouge, titre blanc, tuiles d'infos à droite */
  function header(kicker, titre, tiles) {
    let o = `<rect x="0" y="0" width="${W}" height="150" fill="${INK}"/><rect x="0" y="150" width="${W}" height="7" fill="${RED}"/>`;
    o += T(170, 52, kicker, { f: DIN, s: 24, c: RED, ls: 3.5 });
    // tuiles (largeur propre à chacune) ; le titre prend la place qu'elles laissent
    const gap = 10;
    let x = W - 36 - tiles.reduce((t, k) => t + (k.w || 132), 0) - (tiles.length - 1) * gap;
    const tw = Math.max(1000 - 170 - (tiles.length > 3 ? 40 : 0), x - 170 - 30);
    const f = fit(String(titre || '').toUpperCase(), tw, 84, [64, 56, 48, 42, 36], 700, DIN, 1.0);
    o += textLines(f, 170, { top: 66, anchor: 'start', fill: '#FFFFFF', family: DIN });
    tiles.forEach((t) => {
      const tW = t.w || 132;
      o += `<rect x="${x}" y="26" width="${tW}" height="98" rx="8" fill="#232221" stroke="#3A3836" stroke-width="2"/>`;
      o += T(x + 14, 52, t.k, { f: DIN, s: 17, c: GREY, ls: 2 });
      if (t.fist) {
        o += fist(x + 36, 89, 50, t.fist);
        if (t.sub) o += textLines(fit(t.sub, tW - 76, 50, [16, 14, 12], 700, BODY, 1.12), x + 66, { cy: 89, anchor: 'start', fill: '#FFFFFF' });
      } else if (t.lv) {
        o += `<rect x="${x + 14}" y="64" width="44" height="44" rx="6" fill="${U.LV[t.lv]}"/>`;
        o += T(x + 36, 98, t.lv, { f: DIN, s: 36, c: U.lvInk(t.lv), a: 'middle' });
        if (t.sub) o += textLines(fit(t.sub, tW - 76, 46, [16, 14, 12], 700, BODY, 1.12), x + 66, { cy: 86, anchor: 'start', fill: '#FFFFFF' });
      } else if (t.lines) {
        t.lines.forEach((l, i) => { o += T(x + 14, 80 + i * 24, l, { s: 18, c: '#FFFFFF' }); });
      } else {
        o += textLines(fit(String(t.v), tW - 26, 52, [40, 34, 28, 22, 18], 700, DIN, 1.0), x + 14, { cy: 92, anchor: 'start', fill: '#FFFFFF', family: DIN });
      }
      x += tW + gap;
    });
    return o;
  }

  /* Pastille « poing » de l'intensité combat : le dessin fourni par Matthieu, recoloré à la couleur du niveau,
     sur une pastille blanche (visible sur la couleur du bloc), numéro du niveau sur le poignet */
  function fist(cx, cy, h, lv) {
    const P = window.POINGS || {};
    const ih = h - 8, iw = ih * ((P.w || 116) / (P.h || 153));
    const x = cx - iw / 2, y = cy - ih / 2;
    let o = `<rect x="${(x - 5).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="${(iw + 10).toFixed(1)}" height="${(ih + 8).toFixed(1)}" rx="8" fill="#FFFFFF" stroke="${INK}" stroke-width="1.5"/>`;
    o += `<text x="${(x + iw * 0.535).toFixed(1)}" y="${(y + ih * 0.985).toFixed(1)}" text-anchor="middle" font-family="${DIN}" font-size="${(ih * 0.26).toFixed(1)}" font-weight="700" fill="${INK}">${lv || ''}</text>`;
    if (P[lv]) IMGS.push({ src: P[lv], x, y, w: iw, h: ih });
    return o;
  }

  /* Bandeau noir du bas : les règles et la sanction, comme l'affiche */
  function footer(mot) {
    const R = window.REGLES;
    let o = `<rect x="0" y="842" width="${W}" height="58" fill="${INK}"/>`;
    o += `<rect x="0" y="842" width="150" height="58" fill="${RED}"/>`;
    o += T(36, 882, 'RÈGLES', { f: DIN, s: 25, c: '#FFFFFF', ls: 3 });
    let x = 176;
    R.courtes.forEach((r, i) => {
      o += T(x, 881, String(i + 1), { f: DIN, s: 28, c: RED });
      ctx.font = `700 17px ${BODY}`;
      o += T(x + 22, 878, r, { s: 17, c: '#FFFFFF' });
      x += 22 + ctx.measureText(r).width + 34;
    });
    if (mot) {
      ctx.font = `700 26px ${DIN}`;
      const mw = ctx.measureText(String(mot).toUpperCase()).width + String(mot).length * 1.5;
      o += T(W - 36, 882, String(mot).toUpperCase(), { f: DIN, s: 26, c: '#FFFFFF', a: 'end', ls: 1.5 });
      o += T(W - 36 - mw - 12, 880, 'MOT DU JOUR :', { f: DIN, s: 19, c: '#FF7A7E', a: 'end', ls: 2 });
    }
    return o;
  }

  /* Pastille d'initiales d'un coach */
  function avatar(id, cx, cy, r = 16) {
    const p = Store.staffById(id) || { id, couleur: MUTE };
    if (p.photo) {
      IMGS.push({ src: p.photo, x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, round: true });
      return `<circle cx="${cx}" cy="${cy}" r="${r + 2.5}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.couleur}"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.couleur}" stroke="#fff" stroke-width="2.5"/>` +
      `<text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" font-family="${BODY}" font-size="${r * 0.9}" font-weight="700" fill="#fff">${X(p.id)}</text>`;
  }
  const rolesTxt = (staff) => (staff || []).map((x) => `${(Store.staffById(x.id) || { nom: x.id }).nom} : ${String(x.role || '').toLowerCase()}`).join(' · ');

  /* Étiquette de format (v0.11) : un mot court dans une pastille étroite, à gauche du déroulé */
  const TAG_W = 80;
  function formatTag(id, x, cy) {
    const t = U.formatCourt(id).toUpperCase();
    let o = `<rect x="${x}" y="${cy - 16}" width="${TAG_W}" height="32" rx="16" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`;
    o += textLines(fit(t, TAG_W - 18, 24, [20, 18, 16, 14], 700, DIN, 1.0), x + TAG_W / 2, { cy: cy + 1, family: DIN, ls: 0.5 });
    return o;
  }

  /* Coupe un texte trop long avec « … » */
  function clip(text, maxW, font) {
    ctx.font = font;
    let t = String(text || '');
    if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  }

  /* Chasuble d'un groupe, à la couleur choisie (noir = sans chasuble) */
  const chasuble = (id, x, y, w) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${(w / 100).toFixed(3)})"><path d="${U.CHASUBLE_D}" fill="${U.chasuble(id).c}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></g>`;

  /* Étiquettes des joueuses : le nom tel qu'il est saisi dans l'appli, le poste du jour aligné à droite */
  function rowsJ(list, x, y, w, cols, lh, fs) {
    let o = '';
    const per = Math.ceil(list.length / cols), cw = (w - (cols - 1) * 18) / cols, fsP = fs + 3;
    list.forEach((p, k) => {
      const c = Math.floor(k / per), r = k % per;
      const cx = x + c * (cw + 18), by = y + r * lh + lh / 2 + fs * 0.36;
      const poste = p.poste ? clip(p.poste.toUpperCase(), cw * 0.42, `700 ${fsP}px ${DIN}`) : '';
      ctx.font = `700 ${fsP}px ${DIN}`;
      const pw = poste ? ctx.measureText(poste).width + 10 : 0;
      const ret = p.retard ? 'retard' : '';
      ctx.font = `600 ${fs - 3}px ${BODY}`;
      const rw = ret ? ctx.measureText(ret).width + 6 : 0;
      const nom = clip(p.nom, cw - pw - rw, `700 ${fs}px ${BODY}`);
      o += T(cx, by, nom, { s: fs, c: p.moi ? RED : INK });
      if (ret) { ctx.font = `700 ${fs}px ${BODY}`; o += T(cx + ctx.measureText(nom).width + 6, by, ret, { s: fs - 3, c: MUTE, w: 600 }); }
      if (poste) o += T(cx + cw, by + 1, poste, { f: DIN, s: fsP, c: RED, a: 'end' });
      if (r < per - 1 && k < list.length - 1) o += `<line x1="${f1(cx)}" x2="${f1(cx + cw)}" y1="${f1(y + (r + 1) * lh)}" y2="${f1(y + (r + 1) * lh)}" stroke="${LINE}" stroke-width="1"/>`;
    });
    return o;
  }

  /* Carte d'un groupe (g) ou des joueuses sans groupe (g = null) */
  const HEAD_G = 42;
  function carteGroupe(g, list, x, y, w, hgt, lay) {
    const accent = g ? U.chasuble(g.couleur).c : GREY;
    let o = `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(hgt)}" rx="8" fill="#FFFFFF" stroke="${LINE}" stroke-width="2"/>`;
    o += `<rect x="${f1(x)}" y="${f1(y)}" width="6" height="${f1(hgt)}" rx="3" fill="${accent}"/>`;
    const tx = g ? x + 50 : x + 18;
    if (g) o += chasuble(g.couleur, x + 16, y + 8, 25);
    const titre = lay.titre || (g ? String(g.nom || U.chasuble(g.couleur).nom) : 'Sans groupe');
    // l'intitulé rétrécit un peu avant d'être coupé
    const tmax = x + w - tx - 40, T1 = titre.toUpperCase();
    const ts = [23, 21, 19, 17].find((z) => { ctx.font = `700 ${z}px ${DIN}`; return ctx.measureText(T1).width + T1.length <= tmax; }) || 17;
    o += T(tx, y + 31, clip(T1, tmax - T1.length, `700 ${ts}px ${DIN}`), { f: DIN, s: ts, ls: 1, c: g ? INK : MUTE });
    if (lay.compte !== false) o += T(x + w - 14, y + 31, String(list.length), { f: DIN, s: 23, c: MUTE, a: 'end' });
    if (list.length) o += rowsJ(list, x + 18, y + HEAD_G, w - 32, lay.cols, lay.lh, lay.fs);
    else if (lay.vide) o += T(x + 18, y + HEAD_G + lay.lh / 2 + 5, lay.vide, { s: 15, c: MUTE, w: 600 });
    return o;
  }

  /* Effectif et groupes, à droite de la trame (v0.11, à la place de l'orga terrain).
     Sans groupe : la liste des présentes. Avec groupes (6 au plus) : une carte par groupe, deux par ligne,
     puis les présentes sans groupe. Dans l'appli d'une joueuse (opts.joueuse), pas de noms : son groupe et son poste. */
  function effectifZone(s, iso, x, y0, w, bottom, opts) {
    let o = sectionTitle(x, y0, w, 'EFFECTIF');
    const groupes = (s.groupes || []).slice(0, U.GROUPES_MAX);
    const de = s.groupeDe || {}, postes = s.postes || {};
    const poste = (code) => String(postes[code] || '').trim();
    let top = y0 + 18;
    const GAP = 12;
    let J, lignes;
    if (opts.joueuse) {
      const moi = opts.joueuse, mien = groupes.find((g) => g.id === de[moi]);
      if (!groupes.length) {
        if (!poste(moi)) return o + T(x, top + 28, 'Pas de groupe pour cette séance.', { s: 16, c: MUTE, w: 600 });
        return o + carteGroupe(null, [{ nom: 'Toi', poste: poste(moi), moi: true }], x, top, w, HEAD_G + 46, { cols: 1, lh: 36, fs: 18, compte: false, titre: 'Ton poste du jour' });
      }
      lignes = [];
      for (let k = 0; k < groupes.length; k += 2) lignes.push(groupes.slice(k, k + 2).map((g) => ({ g, l: g === mien ? [{ nom: 'Toi', poste: poste(moi), moi: true }] : [], cols: 1 })));
      const lay = { lh: 34, fs: 18, compte: false };
      let y = top;
      lignes.forEach((L) => {
        const rows = Math.max(0, ...L.map((c) => c.l.length));
        const hgt = HEAD_G + (rows ? 8 + rows * lay.lh : 2);
        L.forEach((c, m) => { o += carteGroupe(c.g, c.l, x + m * ((w - GAP) / 2 + GAP), y, (w - GAP) / 2, hgt, Object.assign({ cols: 1 }, lay)); });
        y += hgt + GAP;
      });
      return o;
    }
    const e = Store.effectif(iso, s);
    const rep = Store.joueuses().length - e.sansReponse;
    o += T(x, top + 22, rep ? `OK ${e.ok}${e.ret ? ` (dont ${e.ret} en retard)` : ''} · BL ${e.bl} · ABS ${e.abs}` : 'Pas encore de réponse', { s: 18, c: rep ? INK : MUTE });
    top += 38;
    const avail = bottom - top;
    J = Store.presentes(iso).map((j) => ({ code: j.code, nom: Store.nom(j.code), poste: poste(j.code), retard: (Store.statut(j.code, iso) || {}).statut === 'retard' }));
    o += `<clipPath id="clip-eff"><rect x="${x - 2}" y="${top - 2}" width="${w + 4}" height="${avail + 4}"/></clipPath><g clip-path="url(#clip-eff)">`;
    if (!groupes.length) {
      // pas de groupe : l'effectif seul, sur une ou deux colonnes
      if (!J.length) return o + T(x, top + 26, rep ? 'Aucune joueuse présente.' : 'La liste arrive avec les réponses de présence.', { s: 16, c: MUTE, w: 600 }) + '</g>';
      const cols = J.length > 10 ? 2 : 1, per = Math.ceil(J.length / cols);
      const lh = Math.max(15, Math.min(34, (avail - 24) / per));
      const fs = Math.max(12, Math.min(19, Math.round(lh * 0.58)));
      const hgt = per * lh + 24;
      o += `<rect x="${x}" y="${top}" width="${w}" height="${f1(hgt)}" rx="8" fill="#FFFFFF" stroke="${LINE}" stroke-width="2"/><rect x="${x}" y="${top}" width="6" height="${f1(hgt)}" rx="3" fill="${RED}"/>`;
      return o + rowsJ(J, x + 18, top + 12, w - 32, cols, lh, fs) + '</g>';
    }
    // groupes : deux cartes par ligne (un seul groupe : toute la largeur), puis les présentes sans groupe
    const ids = new Set(groupes.map((g) => g.id));
    const sans = J.filter((p) => !ids.has(de[p.code]));
    lignes = [];
    if (groupes.length === 1) { const l = J.filter((p) => de[p.code] === groupes[0].id); lignes.push([{ g: groupes[0], l, cols: l.length > 8 ? 2 : 1 }]); }
    else for (let k = 0; k < groupes.length; k += 2) lignes.push(groupes.slice(k, k + 2).map((g) => ({ g, l: J.filter((p) => de[p.code] === g.id), cols: 1 })));
    if (sans.length) lignes.push([{ g: null, l: sans, cols: 2 }]);
    const rangs = (L) => Math.max(1, ...L.map((c) => Math.ceil(c.l.length / c.cols)));
    const hauteur = (lh) => lignes.reduce((t, L) => t + HEAD_G + 10 + rangs(L) * lh, 0) + GAP * (lignes.length - 1);
    let lh = 32;
    while (lh > 16 && hauteur(lh) > avail) lh--;
    const fs = Math.max(12, Math.min(18, Math.round(lh * 0.58)));
    let y = top;
    lignes.forEach((L) => {
      const hgt = HEAD_G + 10 + rangs(L) * lh;
      L.forEach((c, m) => {
        const cw = c.g && groupes.length > 1 ? (w - GAP) / 2 : w;
        o += carteGroupe(c.g, c.l, x + m * (cw + GAP), y, cw, hgt, { cols: c.cols, lh, fs, vide: 'À compléter' });
      });
      y += hgt + GAP;
    });
    return o + '</g>';
  }

  /* ---------- Trame de séance ----------
     v0.11 : la colonne des formats n'est plus qu'une étiquette courte ; à droite, l'effectif et les groupes
     de la séance (l'orga terrain est retirée). opts.joueuse = code de la joueuse quand la trame s'affiche dans son appli. */
  const D = { tag: 36, dur: 180, l0: 192, l1: 1062, ex: 1090, ew: 474 };
  function trame(s, iso, opts = {}) {
    IMGS = [];
    let o = open() + defs();
    const cmax = Store.contactMax(s);
    o += header(`SÉANCE ${s.num || ''} · ${U.fmtLong(iso).toUpperCase()}`, s.titre || 'Objectif de la séance', [
      { k: 'DURÉE', v: U.fmtDuree(Store.duree(s)) },
      cmax ? { k: 'COMBAT MAX', fist: cmax, sub: U.COMBAT[cmax], w: 178 } : { k: 'COMBAT MAX', v: '-' },
    ]);
    // titres de partie
    const legende = 'Couleur du bloc = course · poing = combat · tenus au sternum maximum';
    ctx.font = `600 15px ${BODY}`;
    o += sectionTitle(36, 204, D.l1 - 36 - ctx.measureText(legende).width - 22, 'DÉROULÉ');
    o += T(D.l1, 202, legende, { s: 15, c: MUTE, a: 'end', w: 600 });
    o += effectifZone(s, iso, D.ex, 204, D.ew, 822, opts);
    // déroulé
    const blocs = s.blocs, n = blocs.length;
    const top = 224, bottom = 822;
    const gaps = blocs.slice(0, -1).map((b) => (+b.eau ? 34 : 12));
    const sumG = gaps.reduce((a, b) => a + b, 0);
    const rh = n ? Math.max(54, Math.min(122, (bottom - top - sumG) / n)) : 0;
    let y = top;
    o += `<line x1="20" y1="${top}" x2="20" y2="${Math.min(bottom, top + n * rh + sumG) - 4}" stroke="${INK}" stroke-width="6" marker-end="url(#ahk)"/>`;
    blocs.forEach((b, i) => {
      const cy = y + rh / 2;
      o += formatTag(b.format, D.tag, cy);
      o += T(D.dur, cy + 14, `${+b.duree || 0}'`, { f: DIN, s: 40, a: 'end' });
      const lx0 = D.l0, lw0 = D.l1 - D.l0, gap = 14;
      const lw = (lw0 - gap * (b.lanes.length - 1)) / b.lanes.length;
      const video = U.isVideo(b);
      b.lanes.forEach((l, k) => {
        const lx = lx0 + k * (lw + gap);
        // bloc vidéo : couleur neutre, ni intensité course ni poing
        const c = +l.course || 1, cb = video ? 0 : +l.combat || 0;
        const ink = video ? INK : U.lvInk(c);
        o += `<rect x="${lx.toFixed(1)}" y="${y.toFixed(1)}" width="${lw.toFixed(1)}" height="${rh.toFixed(1)}" rx="10" fill="${video ? U.VIDEO_COL : U.LV[c]}" stroke="${INK}" stroke-width="2.5"/>`;
        const staff = (l.staff || []).slice(0, 3);
        staff.forEach((p, m) => { o += avatar(p.id, lx + 24 + m * 28, y + 22, 17); });
        if (cb) o += fist(lx + lw - 36, cy, Math.min(66, rh - 10), cb);
        const roles = rolesTxt(l.staff);
        const rolesH = roles && rh >= 72 ? 20 : 0;
        const padL = staff.length ? 24 + staff.length * 28 + 4 : 16;
        const tx0 = lx + padL, tx1 = lx + lw - (cb ? 72 : 14);
        const label = (k === 0 ? `${i + 1} - ` : '') + (l.titre || '');
        const f = fit(label, tx1 - tx0, rh - 12 - rolesH, [24, 22, 20, 18, 16, 15, 14, 13], 700, BODY, 1.18);
        o += textLines(f, (tx0 + tx1) / 2, { cy: cy - rolesH / 2, fill: ink });
        if (rolesH) o += textLines(fit(roles, lw - (cb ? 84 : 24), 18, [14, 13, 12, 11], 600, BODY, 1.1), lx + 12, { top: y + rh - 22, anchor: 'start', fill: ink, weight: 600 });
      });
      y += rh;
      if (i < n - 1) {
        const g = gaps[i];
        if (+b.eau) {
          o += `<line x1="${D.l0 + 10}" x2="${D.l1 - 10}" y1="${y + g / 2}" y2="${y + g / 2}" stroke="${INK}" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/>`;
          o += `<rect x="${D.tag}" y="${y + g / 2 - 14}" width="${TAG_W}" height="28" rx="14" fill="#DCEBFF" stroke="${ATT}" stroke-width="2"/>`;
          o += T(D.tag + TAG_W / 2, y + g / 2 + 7, `EAU ${+b.eau}'`, { f: DIN, s: 20, c: ATT, a: 'middle' });
        }
        y += g;
      }
    });
    if (!n) o += T((D.l0 + D.l1) / 2, 520, 'Ajoute un premier bloc depuis la bibliothèque.', { s: 24, c: MUTE, a: 'middle', w: 600 });
    o += footer(s.motDuJour);
    return { svg: o + '</svg>', w: W, h: H, images: [{ src: window.LOGO_SRR, x: 36, y: 22, w: 106, h: 106 }].concat(IMGS) };
  }

  /* ---------- Schéma de situation ----------
     Ordre de dessin : zones de jeu (avec leurs cotes), lignes nommées, flèches, puis joueuses et objets par-dessus. */
  const f1 = (n) => n.toFixed(1);
  const fmtM = (v) => `${String(v).replace('.', ',')} m`;

  /* Étiquette de cote : pastille noire, texte blanc, couchée le long d'un côté vertical */
  function pill(cx, cy, txt, fs, vertical, hit) {
    ctx.font = `700 ${fs}px ${DIN}`;
    const pw = ctx.measureText(txt).width + 14, ph = Math.round(fs + 6);
    const tr = vertical ? ` transform="rotate(-90 ${f1(cx)} ${f1(cy)})"` : '';
    return `<g${tr}><rect x="${f1(cx - pw / 2)}" y="${f1(cy - ph / 2)}" width="${f1(pw)}" height="${ph}" rx="${ph / 2}" fill="${INK}" stroke="#fff" stroke-width="1.5"${hit}/>` +
      `<text x="${f1(cx)}" y="${f1(cy + fs * 0.35)}" text-anchor="middle" font-family="${DIN}" font-size="${fs}" font-weight="700" fill="#fff" pointer-events="none">${X(txt)}</text></g>`;
  }

  /* Zone de jeu : rectangle blanc, et ses dimensions en cotes comme sur un plan (dessous et à gauche si la place le permet) */
  function zoneSvg(z, i, x, y, w, h, opts) {
    const zx = x + z.x * w, zy = y + z.y * h, zw = z.w * w, zh = z.h * h;
    const col = opts.sel === 'z' + i ? '#FFD200' : '#FFFFFF';
    const hit = opts.edit ? ` data-hit="z${i}"` : '';
    let s = `<rect x="${f1(zx)}" y="${f1(zy)}" width="${f1(zw)}" height="${f1(zh)}" fill="#FFFFFF" fill-opacity=".10" stroke="${col}" stroke-width="${3 * (opts.sw || 1)}" pointer-events="none"/>`;
    if (opts.edit) s += `<rect x="${f1(zx)}" y="${f1(zy)}" width="${f1(zw)}" height="${f1(zh)}" fill="none" stroke="transparent" stroke-width="16"${hit}/>`;
    const fs = opts.cs || 18, d = 18, t = 6, m = fs / 2 + 6;
    if (+z.dimH > 0) {
      let yc = zy + zh + d;
      if (yc + m > y + h) yc = zy - d - m >= y ? zy - d : zy + zh - d;
      s += `<path d="M${f1(zx)} ${f1(yc)}H${f1(zx + zw)}M${f1(zx)} ${f1(yc - t)}V${f1(yc + t)}M${f1(zx + zw)} ${f1(yc - t)}V${f1(yc + t)}" stroke="${col}" stroke-width="2" fill="none" pointer-events="none"/>`;
      s += pill(zx + zw / 2, yc, fmtM(z.dimH), fs, false, hit);
    }
    if (+z.dimV > 0) {
      let xc = zx - d;
      if (xc - m < x) xc = zx + zw + d + m <= x + w ? zx + zw + d : zx + d;
      s += `<path d="M${f1(xc)} ${f1(zy)}V${f1(zy + zh)}M${f1(xc - t)} ${f1(zy)}H${f1(xc + t)}M${f1(xc - t)} ${f1(zy + zh)}H${f1(xc + t)}" stroke="${col}" stroke-width="2" fill="none" pointer-events="none"/>`;
      s += pill(xc, zy + zh / 2, fmtM(z.dimV), fs, true, hit);
    }
    return s;
  }

  /* Ligne nommée (ligne du terrain de rugby ou ligne libre) : trait blanc plein ou pointillé, nom écrit le long du trait */
  function ligneSvg(l, i, x, y, w, h, opts) {
    let x1 = x + l.x1 * w, y1 = y + l.y1 * h, x2 = x + l.x2 * w, y2 = y + l.y2 * h;
    const col = opts.sel === 'l' + i ? '#FFD200' : coul(l, 'ligne');
    const dash = l.style === 'pointille' ? ' stroke-dasharray="12 9"' : '';
    let s = `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${col}" stroke-width="${3 * (opts.sw || 1)}"${dash} pointer-events="none"/>`;
    if (opts.edit) s += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="transparent" stroke-width="20" data-hit="l${i}"/>`;
    if (l.nom) {
      // le nom se lit de gauche à droite (ou de bas en haut), au départ du trait, au-dessus ; en dessous s'il sortirait du schéma
      if (x2 < x1 - 0.5 || (Math.abs(x2 - x1) <= 0.5 && y2 > y1)) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), sn = Math.sin(a);
      const fs = (opts.fs || 20) - 2;
      let px = x1 + 10 * c + 8 * sn, py = y1 + 10 * sn - 8 * c;
      if (px - fs < x || py - fs < y || px > x + w - 4 || py > y + h - 4) { px = x1 + 10 * c - (fs + 4) * sn; py = y1 + 10 * sn + (fs + 4) * c; }
      s += `<text x="${f1(px)}" y="${f1(py)}" transform="rotate(${f1(a * 180 / Math.PI)} ${f1(px)} ${f1(py)})" font-family="${DIN}" font-size="${fs}" font-weight="700" fill="${col}" letter-spacing="0.5" paint-order="stroke" stroke="${INK}" stroke-width="3"${opts.edit ? ` data-hit="l${i}"` : ''}>${X(l.nom)}</text>`;
    }
    return s;
  }

  /* Poignées de l'élément sélectionné (éditeur) : extrémités d'une flèche ou d'une ligne, coins d'une zone */
  function poignees(sc, x, y, w, h, sel) {
    if (!sel) return '';
    const k = sel[0], o = ({ f: sc.fleches, l: sc.lignes, z: sc.zones }[k] || [])[+sel.slice(1)];
    if (!o) return '';
    if (k === 'z') {
      const zx = x + o.x * w, zy = y + o.y * h, zw = o.w * w, zh = o.h * h;
      return [['nw', zx, zy], ['ne', zx + zw, zy], ['sw', zx, zy + zh], ['se', zx + zw, zy + zh]]
        .map(([id, px, py]) => `<rect x="${f1(px - 8)}" y="${f1(py - 8)}" width="16" height="16" rx="3" fill="#FFD200" stroke="${INK}" stroke-width="2" data-hit="${sel}:${id}"/>`).join('');
    }
    return [['a', o.x1, o.y1], ['b', o.x2, o.y2]]
      .map(([id, px, py]) => `<circle cx="${f1(x + px * w)}" cy="${f1(y + py * h)}" r="9" fill="#FFD200" stroke="${INK}" stroke-width="2" data-hit="${sel}:${id}"/>`).join('');
  }

  /* Bouclier vu du dessus (v0.12) : bande arrondie, bombée vers le haut. ys : haut des extrémités, L : demi-largeur,
     k : bombé, t : épaisseur. */
  const arcBouclier = (cx, ys, L, k, t) => `M${f1(cx - L)} ${f1(ys)}Q${f1(cx)} ${f1(ys - 2 * k)} ${f1(cx + L)} ${f1(ys)}L${f1(cx + L)} ${f1(ys + t)}Q${f1(cx)} ${f1(ys + t - 2 * k)} ${f1(cx - L)} ${f1(ys + t)}Z`;

  function schemaInner(sc, x, y, w, h, opts = {}) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${FIELD}"/>`;
    const P = (px, py) => [x + px * w, y + py * h];
    const sw = opts.sw || 1; // v0.12 : traits plus épais quand le schéma est réduit (plusieurs pages sur la fiche)
    (sc.zones || []).forEach((z, i) => { s += zoneSvg(z, i, x, y, w, h, opts); });
    (sc.lignes || []).forEach((l, i) => { s += ligneSvg(l, i, x, y, w, h, opts); });
    (sc.fleches || []).forEach((f, i) => {
      const [x1, y1] = P(f.x1, f.y1), [x2, y2] = P(f.x2, f.y2);
      const dash = f.k === 'course' ? ' stroke-dasharray="12 9"' : '';
      const sel = opts.sel === 'f' + i;
      const fc = COULEURS[f.c] && f.c !== 'blanc' ? f.c : null; // flèche de couleur (v0.12)
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${sel ? '#FFD200' : fc ? COULEURS[fc] : '#FFFFFF'}" stroke-width="${sel ? 6 : 4.5 * sw}"${dash} marker-end="url(#${fc ? 'ah-' + fc : 'ah'})" stroke-linecap="round"${opts.edit ? ` data-hit="f${i}"` : ''}/>`;
      if (opts.edit) s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="22" data-hit="f${i}"/>`;
    });
    (sc.items || []).forEach((it, i) => {
      const [cx, cy] = P(it.x, it.y);
      const hit = opts.edit ? ` data-hit="i${i}"` : '';
      const sel = opts.sel === 'i' + i;
      const ring = sel ? `<circle cx="${cx}" cy="${cy}" r="27" fill="none" stroke="#FFD200" stroke-width="4"/>` : '';
      const r = opts.r || 17;
      const col = coul(it, it.t), bd = bord(col);
      const rot = (x) => (+it.rot ? `<g transform="rotate(${+it.rot} ${f1(cx)} ${f1(cy)})">${x}</g>` : x);
      if (it.t === 'att' || it.t === 'def') {
        // v0.12 : défenseuse avec bouclier, posé devant elle (vers le haut, puis tourné avec « Tourner le bouclier »)
        if (it.t === 'def' && it.bouclier) {
          const L = r * 1.15, k = r * 0.5, t = r * 0.62, ys = cy - r - 3 - t + k;
          s += rot(`<path d="${arcBouclier(cx, ys, L, k, t)}" fill="#FFFFFF" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"${hit}/>`);
        }
        s += ring + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}" stroke="${bd}" stroke-width="3"${hit}/>`;
      } else if (it.t === 'piquet') {
        // piquet planté : tige de couleur sur un pied noir
        const ht = r * 1.25, pied = cy + ht * 0.75;
        s += ring + `<ellipse cx="${f1(cx)}" cy="${f1(pied)}" rx="${f1(r * 0.6)}" ry="${f1(r * 0.24)}" fill="${INK}"/>` +
          `<line x1="${f1(cx)}" y1="${f1(cy - ht)}" x2="${f1(cx)}" y2="${f1(pied)}" stroke="${INK}" stroke-width="${f1(r * 0.55)}" stroke-linecap="round"/>` +
          `<line x1="${f1(cx)}" y1="${f1(cy - ht)}" x2="${f1(cx)}" y2="${f1(pied)}" stroke="${col}" stroke-width="${f1(r * 0.3)}" stroke-linecap="round"/>` +
          `<rect x="${f1(cx - r * 0.6)}" y="${f1(cy - ht - 4)}" width="${f1(r * 1.2)}" height="${f1(ht * 1.75 + 8)}" fill="transparent"${hit}/>`;
      } else if (it.t === 'boudin') {
        // boudin de plaquage : cylindre debout, deux bandes
        const bw = r * 1.15, bh = r * 2.5;
        s += ring + rot(`<rect x="${f1(cx - bw / 2)}" y="${f1(cy - bh / 2)}" width="${f1(bw)}" height="${f1(bh)}" rx="${f1(bw / 2)}" fill="${col}" stroke="${bd}" stroke-width="2.5"${hit}/>` +
          [-0.2, 0.2].map((k) => `<line x1="${f1(cx - bw / 2 + 2)}" y1="${f1(cy + k * bh)}" x2="${f1(cx + bw / 2 - 2)}" y2="${f1(cy + k * bh)}" stroke="${bd}" stroke-width="2" opacity=".7" pointer-events="none"/>`).join(''));
      } else if (it.t === 'bouclier') {
        // bouclier de contact vu du dessus : bande arrondie, le bombé vers l'avant
        const L = r * 1.2, k = r * 0.55, t = r * 0.75;
        s += ring + rot(`<path d="${arcBouclier(cx, cy - t / 2 + k / 2, L, k, t)}" fill="${col}" stroke="${bd}" stroke-width="2.5" stroke-linejoin="round"${hit}/>`);
      } else if (it.t === 'anim') {
        // animateur : carré noir marqué « A », le même quel que soit le coach
        const a = r * 0.95;
        s += ring + `<rect x="${f1(cx - a)}" y="${f1(cy - a)}" width="${f1(2 * a)}" height="${f1(2 * a)}" rx="5" fill="${INK}" stroke="#fff" stroke-width="3"${hit}/>` +
          `<text x="${f1(cx)}" y="${f1(cy + r * 0.44)}" text-anchor="middle" font-family="${DIN}" font-size="${f1(r * 1.3)}" font-weight="700" fill="#fff" pointer-events="none">A</text>`;
      } else if (it.t === 'ballon') {
        s += ring + `<ellipse cx="${cx}" cy="${cy}" rx="${r * 0.85}" ry="${r * 0.55}" fill="#fff" stroke="${INK}" stroke-width="2.5" transform="rotate(-30 ${cx} ${cy})"${hit}/>`;
      } else if (it.t === 'plot') {
        s += ring + `<path d="M${cx - 12} ${cy + 10}L${cx} ${cy - 13}L${cx + 12} ${cy + 10}z" fill="${col}" stroke="${bd}" stroke-width="2"${hit}/>`;
      } else if (it.t === 'texte') {
        s += `<text x="${cx}" y="${cy}" font-family="${BODY}" font-size="${opts.fs || 20}" font-weight="700" fill="#fff" paint-order="stroke" stroke="${INK}" stroke-width="3"${hit}>${X(it.label || 'Texte')}</text>`;
        if (sel) s += `<circle cx="${cx - 8}" cy="${cy - 7}" r="5" fill="#FFD200"/>`;
      }
      if (it.label && it.t !== 'texte') {
        // sous le pied du piquet, le bas du boudin, ou le bouclier d'une défenseuse quand il est tourné vers le bas
        const bqBas = it.t === 'def' && it.bouclier && Math.cos((+it.rot || 0) * Math.PI / 180) < -0.3;
        const bas = it.t === 'boudin' || it.t === 'piquet' ? r * 1.4 : bqBas ? r * 2.5 : r;
        s += `<text x="${cx}" y="${cy + bas + 23}" text-anchor="middle" font-family="${BODY}" font-size="${opts.fs || 20}" font-weight="700" fill="#fff" paint-order="stroke" stroke="${INK}" stroke-width="3">${X(it.label)}</text>`;
      }
    });
    if (opts.edit) s += poignees(sc, x, y, w, h, opts.sel);
    return s;
  }

  /* Pages du schéma (v0.12) : la page 1 reste f.schema (lue telle quelle par les applis d'avant la v0.12),
     les pages 2 à 4 sont dans f.pages, chacune avec un identifiant et un titre court facultatif. */
  const MAX_PAGES = 4;
  function pagesSchema(f) {
    const l = [f.schema || {}];
    (Array.isArray(f.pages) ? f.pages : []).forEach((p) => { if (p) l.push(p); });
    return l.slice(0, MAX_PAGES);
  }

  /* Pastille d'une page : numéro sur carré rouge, puis titre en capitales sur fond noir */
  function pageTag(x, y, num, titre, maxW) {
    const t = String(titre || '').toUpperCase(), hh = 30, nw = num ? 30 : 0;
    let tw = 0, txt = t;
    if (t) {
      ctx.font = `700 19px ${DIN}`;
      const mes = (s) => ctx.measureText(s).width + s.length * 1.2;
      while (txt.length > 1 && mes(txt) + 20 + nw > maxW) txt = txt.slice(0, -1);
      if (txt !== t) txt = txt.replace(/\s+$/, '') + '…';
      tw = mes(txt) + 20;
    }
    let o = `<rect x="${f1(x)}" y="${y}" width="${f1(nw + tw)}" height="${hh}" rx="5" fill="${INK}" stroke="#fff" stroke-width="1.5"/>`;
    if (num) o += `<rect x="${f1(x)}" y="${y}" width="${nw}" height="${hh}" rx="5" fill="${RED}" stroke="#fff" stroke-width="1.5"/>` + T(f1(x + nw / 2), y + 24, num, { f: DIN, s: 24, c: '#FFFFFF', a: 'middle' });
    if (t) o += T(f1(x + nw + 10), y + 22, txt, { f: DIN, s: 19, c: '#FFFFFF', ls: 1.2 });
    return o;
  }

  /* Le cadre du schéma de la fiche : une page en grand ; 2 pages côte à côte ; 3 ou 4 pages en grille 2 × 2.
     Chaque page réduite garde les proportions du schéma (748 × 432), avec des joueuses et des traits un peu plus gros. */
  function schemaPages(l, x, y, w, h) {
    if (l.length <= 1) {
      const p = l[0] || {};
      let o = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${FIELD}" stroke="${INK}" stroke-width="3"/>`;
      o += schemaInner(p, x, y, w, h);
      if (p.titre) o += pageTag(x + 12, y + 12, null, p.titre, w - 24);
      return o;
    }
    const g = 12;
    let cw, ch, cells;
    if (l.length === 2) {
      cw = (w - g) / 2; ch = cw * h / w;
      const cy = y + (h - ch) / 2;
      cells = [[x, cy], [x + cw + g, cy]];
    } else {
      ch = (h - g) / 2; cw = ch * w / h;
      const x0 = x + (w - (2 * cw + g)) / 2;
      cells = [[x0, y], [x0 + cw + g, y], [x0, y + ch + g], [x0 + cw + g, y + ch + g]];
    }
    const k = cw / w;
    let o = '';
    l.forEach((p, n) => {
      const [cx, cy] = cells[n];
      o += `<clipPath id="pg${n}"><rect x="${f1(cx)}" y="${f1(cy)}" width="${f1(cw)}" height="${f1(ch)}" rx="6"/></clipPath>`;
      o += `<g clip-path="url(#pg${n})"><g transform="translate(${f1(cx)} ${f1(cy)}) scale(${k.toFixed(4)})">` +
        schemaInner(p, 0, 0, w, h, { r: 22, fs: 26, cs: 23, sw: 1.5 }) + '</g></g>';
      o += `<rect x="${f1(cx)}" y="${f1(cy)}" width="${f1(cw)}" height="${f1(ch)}" rx="6" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
      o += pageTag(cx + 7, cy + 7, n + 1, p.titre, cw - 14);
    });
    return o;
  }

  /* Carte de texte au style de l'affiche : titre condensé espacé, filet, texte.
     opts.dark (v0.12, le But) : bloc noir, titre rouge, texte blanc, comme les blocs noirs de l'affiche. */
  function card(x, y, w, h, title, text, opts = {}) {
    const dark = !!opts.dark;
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${dark ? INK : '#FFFFFF'}" stroke="${dark ? INK : LINE}" stroke-width="2"/>`;
    s += `<rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="${opts.accent || RED}"/>`;
    s += T(x + 22, y + 34, title.toUpperCase(), { f: DIN, s: 22, ls: 2.4, c: dark ? '#FF7A7E' : INK });
    const f = fit(text || '', w - 40, h - 58, [23, 21, 19, 17, 15], 600, BODY, 1.3);
    s += textLines(f, x + 22, { top: y + 48, anchor: 'start', weight: 600, fill: dark ? '#FFFFFF' : INK });
    return s;
  }

  /* Carte « Consignes » (v0.12) : consignes communes (ancienne case, si elle est remplie), puis attaque et défense,
     chacune sous un intertitre à la couleur de ses joueuses sur le schéma (bleu attaque, rouge défense).
     Une seule taille de texte pour toute la carte, la plus grande qui tient. */
  function cardConsignes(x, y, w, h, f) {
    const parts = [
      { lab: null, txt: f.consignes },
      { lab: 'ATTAQUE', col: ATT, txt: f.consignesAtt },
      { lab: 'DÉFENSE', col: DEF, txt: f.consignesDef },
    ].filter((p) => String(p.txt || '').trim());
    if (!parts.some((p) => p.lab)) return card(x, y, w, h, 'Consignes', f.consignes);
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#FFFFFF" stroke="${LINE}" stroke-width="2"/>`;
    s += `<rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="${RED}"/>`;
    s += T(x + 22, y + 34, 'CONSIGNES', { f: DIN, s: 22, ls: 2.4 });
    const LAB = 26, GAP = 12, maxW = w - 40, dispo = h - 48 - 14;
    const SIZES = [23, 21, 19, 17, 16, 15, 14, 13];
    let size = SIZES[SIZES.length - 1], wr = null;
    for (const sz of SIZES) {
      const l = parts.map((p) => wrap(p.txt, sz, 600, BODY, maxW));
      const tot = l.reduce((t, li, i) => t + (parts[i].lab ? LAB : 0) + li.length * sz * 1.3, 0) + GAP * (parts.length - 1);
      size = sz; wr = l;
      if (tot <= dispo) break;
    }
    let yy = y + 48;
    parts.forEach((p, i) => {
      if (p.lab) {
        s += `<circle cx="${x + 29}" cy="${yy + 12}" r="7" fill="${p.col}"/>`;
        s += T(x + 44, yy + 19, p.lab, { f: DIN, s: 20, c: p.col, ls: 2 });
        yy += LAB;
      }
      const reste = y + h - 10 - yy, max = Math.max(1, Math.floor(reste / (size * 1.3)));
      const lines = wr[i].slice(0, max);
      if (wr[i].length > max) lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, '') + '…';
      s += textLines({ lines, size, lh: size * 1.3 }, x + 22, { top: yy, anchor: 'start', weight: 600, fill: INK });
      yy += lines.length * size * 1.3 + GAP;
    });
    return s;
  }

  /* Pile de cartes dans une colonne de la fiche (v0.12). Chaque carte reçoit d'abord la hauteur qu'il faut à son texte
     (en taille 17), puis le reste de la colonne se partage selon les poids. Si tout ne tient pas, les hauteurs se
     réduisent en proportion et le texte passe en plus petit. */
  const LH17 = 17 * 1.3;
  const lignes17 = (txt, w) => (String(txt || '').trim() ? wrap(txt, 17, 600, BODY, w - 40).length : 1);
  function pile(x, w, cartes, top = 180, bas = 826, gap = 16) {
    cartes = cartes.filter(Boolean);
    const dispo = bas - top - gap * (cartes.length - 1);
    const besoin = cartes.map((c) => Math.max(c.min || 86, Math.ceil(58 + c.n(w) * LH17 + 6)));
    const somme = besoin.reduce((t, b) => t + b, 0), poids = cartes.reduce((t, c) => t + c.p, 0);
    const hs = somme <= dispo
      ? besoin.map((b, i) => b + (dispo - somme) * cartes[i].p / poids)
      : besoin.map((b) => dispo * b / somme);
    let yy = top, s = '';
    cartes.forEach((c, i) => {
      const hh = i === cartes.length - 1 ? bas - yy : Math.round(hs[i]);
      s += c.d(x, yy, w, hh);
      yy += hh + gap;
    });
    return s;
  }
  /* Une carte de texte simple pour la pile */
  const carte = (titre, txt, p, opts = {}) => ({ p, min: opts.min, n: (w) => lignes17(txt, w), d: (x, y, w, hh) => card(x, y, w, hh, titre, txt, opts) });
  /* La carte Consignes : lignes du texte, plus la place des intertitres Attaque et Défense */
  const lignesConsignes = (f, w) => {
    const parts = [f.consignes, f.consignesAtt, f.consignesDef].filter((t) => String(t || '').trim());
    const sep = String(f.consignesAtt || '').trim() || String(f.consignesDef || '').trim();
    return parts.reduce((t, x) => t + lignes17(x, w), 0) + (sep ? parts.length * 1.7 : 0);
  };

  /* Contexte d'une fiche dans une séance : bloc, atelier, numéro */
  function ficheCtx(f, s) {
    if (!s) return null;
    for (let i = 0; i < s.blocs.length; i++) {
      const b = s.blocs[i];
      const l = b.lanes.find((x) => x.ficheId === f.id);
      if (l) return { b, l, i };
    }
    return null;
  }

  /* ---------- Fiche situation ---------- */
  function fiche(f, s, iso) {
    IMGS = [];
    let o = open() + defs();
    const c = ficheCtx(f, s);
    const kicker = [s ? `SÉANCE ${s.num || ''}` : '', iso ? U.fmtShort(iso) : '', c ? `BLOC ${c.i + 1}` : ''].filter(Boolean).join(' · ');
    const video = c && U.isVideo(c.b);
    const tiles = c ? [
      { k: 'FORMAT', v: U.formatLabel(c.b.format) },
      { k: 'TEMPS', v: `${c.b.duree}'` },
    ].concat(video ? [] : [
      { k: 'COURSE', lv: c.l.course, sub: U.COURSE[c.l.course] },
      { k: 'COMBAT', fist: c.l.combat, sub: U.COMBAT[c.l.combat], w: 170 },
    ]) : [];
    o += header(kicker || 'FICHE SITUATION', f.titre || 'Situation', tiles);
    // colonne gauche (v0.12) : le but (bloc noir, s'il est rempli), le lancement, les consignes attaque et défense
    o += pile(36, 380, [
      String(f.but || '').trim() ? carte('But', f.but, 0.6, { dark: true }) : null,
      carte('Lancement', f.lancement, 0.6),
      { p: 3, min: 150, n: (w) => lignesConsignes(f, w), d: (x, y, w, hh) => cardConsignes(x, y, w, hh, f) },
    ]);
    // centre : schéma (jusqu'à 4 pages, v0.12) puis intensités
    o += schemaPages(pagesSchema(f), 436, 180, 748, 432);
    o += `<rect x="436" y="628" width="748" height="198" rx="8" fill="#FFFFFF" stroke="${LINE}" stroke-width="2"/>`;
    o += T(456, 662, 'INTENSITÉS', { f: DIN, s: 22, ls: 2.4 });
    o += T(1164, 660, window.REGLES.sternum, { s: 15, c: MUTE, a: 'end', w: 600 });
    if (video) {
      o += T(456, 720, "Situation vidéo : pas d'intensité course ni combat.", { s: 19, w: 600 });
    } else if (c) {
      const R = window.REGLES.combat[c.l.combat] || {};
      const lvBox = (y, n, lab) => `<rect x="456" y="${y}" width="40" height="40" rx="6" fill="${U.LV[n]}"/>` + T(476, y + 31, n, { f: DIN, s: 32, c: U.lvInk(n), a: 'middle' }) + T(508, y + 27, lab, { f: DIN, s: 20, c: MUTE, ls: 1.5 });
      o += lvBox(676, c.l.course, 'COURSE') + T(600, 703, U.COURSE[c.l.course], { s: 19 });
      o += fist(476, 750, 46, c.l.combat) + T(508, 755, 'COMBAT', { f: DIN, s: 20, c: MUTE, ls: 1.5 });
      const txt = c.l.combat === 4 ? 'Règles match.' : `${R.tenu} Porteuse : ${R.porteuse} Défenseuse : ${R.defenseuse}`;
      o += textLines(fit(txt, 560, 86, [16, 15, 14, 13, 12], 600, BODY, 1.25), 600, { top: 730, anchor: 'start', weight: 600 });
    } else {
      o += T(456, 720, 'Rattache la fiche à une situation de la séance pour afficher ses intensités.', { s: 17, c: MUTE, w: 600 });
    }
    // colonne droite
    const roles = c ? (c.l.staff || []).map((x) => `${(Store.staffById(x.id) || { nom: x.id }).nom} : ${String(x.role || '').toLowerCase()}`).join('\n') : '';
    // colonne droite (v0.12) : les comportements attendus y passent, pour laisser la gauche au but et aux consignes
    o += pile(1204, 360, [
      carte('Comportements attendus', f.comportements, 2.4, { accent: INK }),
      carte('Évolutions', f.evolutions, 2, { accent: INK }),
      carte('Rotation / timing', f.rotation, 0.5),
      carte('Rôle staff', [roles, f.roleStaff].filter(Boolean).join('\n'), 1.2),
    ]);
    o += footer(s && s.motDuJour);
    return { svg: o + '</svg>', w: W, h: H, images: [{ src: window.LOGO_SRR, x: 36, y: 22, w: 106, h: 106 }].concat(IMGS) };
  }

  /* Affichage à l'écran : on insère les images dans le SVG */
  function inline(r) {
    const imgs = r.images.map((im, k) => (im.round
      ? `<clipPath id="cp${k}"><circle cx="${im.x + im.w / 2}" cy="${im.y + im.h / 2}" r="${im.w / 2}"/></clipPath><image href="${im.src}" x="${im.x}" y="${im.y}" width="${im.w}" height="${im.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp${k})"/>`
      : `<image href="${im.src}" x="${im.x}" y="${im.y}" width="${im.w}" height="${im.h}"/>`)).join('');
    return r.svg.replace(/<\/svg>$/, imgs + '</svg>');
  }

  /* Export PNG : le SVG est dessiné sur un canevas, les images par-dessus (plus fiable sur iPhone) */
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function toPNG(r, scale = 2) {
    const img = await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg));
    const c = document.createElement('canvas');
    c.width = r.w * scale; c.height = r.h * scale;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    for (const im of r.images) {
      const li = await load(im.src);
      if (im.round) {
        g.save(); g.beginPath(); g.arc((im.x + im.w / 2) * scale, (im.y + im.h / 2) * scale, (im.w / 2) * scale, 0, Math.PI * 2); g.clip();
        const side = Math.min(li.width, li.height), sx = (li.width - side) / 2, sy = (li.height - side) / 2;
        g.drawImage(li, sx, sy, side, side, im.x * scale, im.y * scale, im.w * scale, im.h * scale);
        g.restore();
      } else g.drawImage(li, im.x * scale, im.y * scale, im.w * scale, im.h * scale);
    }
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }
  async function exportPNG(r, name) {
    const blob = await toPNG(r);
    const file = new File([blob], name, { type: 'image/png' });
    if (U.isMobile() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    U.toast('Image téléchargée : ' + name);
  }

  /* Trame + fiches en un envoi : sur téléphone, le partage avec toutes les images ; sur ordinateur, un PDF d'une page par image */
  async function toCanvas(r, scale) {
    const img = await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg));
    const c = document.createElement('canvas'); c.width = r.w * scale; c.height = r.h * scale;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    for (const im of r.images) {
      const li = await load(im.src);
      if (im.round) {
        g.save(); g.beginPath(); g.arc((im.x + im.w / 2) * scale, (im.y + im.h / 2) * scale, (im.w / 2) * scale, 0, Math.PI * 2); g.clip();
        const side = Math.min(li.width, li.height);
        g.drawImage(li, (li.width - side) / 2, (li.height - side) / 2, side, side, im.x * scale, im.y * scale, im.w * scale, im.h * scale);
        g.restore();
      } else g.drawImage(li, im.x * scale, im.y * scale, im.w * scale, im.h * scale);
    }
    return c;
  }
  function pdf(pages) { // pages : [{ bytes (JPEG), w, h }] -> PDF 1600 x 900 pt par page
    const enc = new TextEncoder(), parts = [], off = [];
    let len = 0;
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { off[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
    push('%PDF-1.4\n'); push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, k) => `${3 + 3 * k} 0 R`).join(' ')}] /Count ${pages.length} >>`);
    pages.forEach((pg, k) => {
      const P = 3 + 3 * k, C = 4 + 3 * k, I = 5 + 3 * k, cs = `q ${W} 0 0 ${H} 0 0 cm /Im${k} Do Q`;
      obj(P, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${k} ${I} 0 R >> >> /Contents ${C} 0 R >>`);
      obj(C, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      off[I] = len;
      push(`${I} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`);
      push(pg.bytes); push('\nendstream\nendobj\n');
    });
    const n = 2 + 3 * pages.length, xref = len;
    push(`xref\n0 ${n + 1}\n0000000000 65535 f \n` + Array.from({ length: n }, (_, k) => `${String(off[k + 1]).padStart(10, '0')} 00000 n \n`).join(''));
    push(`trailer\n<< /Size ${n + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function exportTout(renders, base) {
    if (U.isMobile() && navigator.canShare) {
      const files = [];
      for (let k = 0; k < renders.length; k++) {
        const c = await toCanvas(renders[k], 2);
        const b = await new Promise((res) => c.toBlob(res, 'image/png'));
        files.push(new File([b], `${base}-${k === 0 ? 'trame' : 'fiche-' + k}.png`, { type: 'image/png' }));
      }
      if (navigator.canShare({ files })) { try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    }
    const pages = [];
    for (const r of renders) {
      const c = await toCanvas(r, 2);
      const b = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
      pages.push({ bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height });
    }
    const blob = pdf(pages), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${base}.pdf`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    U.toast(`PDF téléchargé : ${base}.pdf (${pages.length} pages)`);
  }

  window.Render = { trame, fiche, schemaInner, pagesSchema, MAX_PAGES, COULEURS, DEFAUT, inline, exportPNG, exportTout, toPNG, toCanvas, pdf, defs, W, H };
})();
