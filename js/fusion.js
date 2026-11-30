/* Fusion des modifications de plusieurs coachs (v0.9).
   Une modification n'envoie plus « la séance entière » qui écraserait le travail des autres :
   on compare l'avant et l'après de MA modification, et on l'applique sur la version la plus récente.
   - ce que je n'ai pas touché garde la version des autres ;
   - les listes à identifiant (blocs, ateliers, zones, staff, entrées) se fusionnent élément par élément ;
   - si deux coachs changent la même case, la dernière modification gagne pour cette case.
   Le même code est recopié dans Code.gs (serveur) : les deux doivent rester identiques. */
(function () {
  const estObjet = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const avecIds = (l) => Array.isArray(l) && l.every((x) => estObjet(x) && x.id !== undefined && x.id !== null && x.id !== '');

  /* Égalité profonde, sans tenir compte de l'ordre des clés */
  function egal(a, b) {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => egal(x, b[i]));
    const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => egal(a[k], b[k]));
  }

  /* base : la version avant ma modification ; mien : après ma modification ; autre : la version la plus récente */
  function fusion(base, mien, autre) {
    if (egal(mien, base)) return clone(autre);
    if (egal(autre, base) || egal(mien, autre)) return clone(mien);
    if (estObjet(mien) && estObjet(autre)) {
      const b = estObjet(base) ? base : {};
      const out = {};
      const cles = Object.keys(autre).concat(Object.keys(mien).filter((k) => !(k in autre)));
      cles.forEach((k) => { const v = fusion(b[k], mien[k], autre[k]); if (v !== undefined) out[k] = v; });
      return out;
    }
    if (avecIds(mien) && avecIds(autre) && (base === undefined || base === null || avecIds(base))) return fusionListe(base || [], mien, autre);
    return clone(mien); // même case changée des deux côtés : la dernière modification gagne
  }

  function fusionListe(base, mien, autre) {
    const index = (l) => { const m = new Map(); l.forEach((x) => m.set(String(x.id), x)); return m; };
    const B = index(base), M = index(mien), A = index(autre);
    const res = new Map();
    new Set([...M.keys(), ...A.keys(), ...B.keys()]).forEach((id) => {
      const b = B.get(id), m = M.get(id), a = A.get(id);
      if (m && a) res.set(id, fusion(b, m, a));
      else if (m && !a) { if (!b || !egal(m, b)) res.set(id, clone(m)); } // ajouté chez moi, ou retiré ailleurs alors que je le modifiais
      else if (a && !m) { if (!b || !egal(a, b)) res.set(id, clone(a)); } // ajouté ailleurs, ou retiré chez moi alors qu'un autre le modifiait
    });
    // ordre : le mien si je l'ai changé, sinon celui des autres ; les éléments qui manquent se placent après leur voisin
    const ordre = (l) => l.map((x) => String(x.id)).filter((id) => B.has(id));
    const baseOrdre = (l) => base.map((x) => String(x.id)).filter((id) => l.some((y) => String(y.id) === id));
    const jaiBouge = ordre(mien).join('|') !== baseOrdre(mien).join('|');
    const [prem, sec] = jaiBouge ? [mien, autre] : [autre, mien];
    const out = prem.map((x) => String(x.id)).filter((id) => res.has(id));
    [sec, prem].forEach((src) => {
      const ids = src.map((x) => String(x.id));
      ids.forEach((id, k) => {
        if (!res.has(id) || out.includes(id)) return;
        let p = k - 1;
        while (p >= 0 && !out.includes(ids[p])) p--;
        out.splice(p >= 0 ? out.indexOf(ids[p]) + 1 : 0, 0, id);
      });
    });
    return out.map((id) => res.get(id));
  }

  /* Met « cible » à jour avec « src » sans remplacer les objets : un écran ouvert sur un bloc ou une fiche
     continue de modifier le bon objet (sinon ce qu'on tape partirait sur une ancienne copie). */
  function majEnPlace(cible, src) {
    Object.keys(cible).forEach((k) => { if (!(k in src)) delete cible[k]; });
    Object.keys(src).forEach((k) => {
      const a = cible[k], b = src[k];
      if (estObjet(a) && estObjet(b)) majEnPlace(a, b);
      else if (avecIds(a) && avecIds(b)) {
        const par = new Map(a.map((x) => [String(x.id), x]));
        const nouv = b.map((x) => { const o = par.get(String(x.id)); if (o) { majEnPlace(o, x); return o; } return clone(x); });
        a.length = 0; nouv.forEach((x) => a.push(x));
      } else if (!egal(a, b)) cible[k] = clone(b);
    });
    return cible;
  }

  window.Fusion = { egal, fusion, majEnPlace, clone, estObjet };
})();
