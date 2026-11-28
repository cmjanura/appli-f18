/* Petits graphiques en SVG, sans bibliothèque : courbe du SEF, barres de charge. */
(function () {
  const INK = '#141414', MUTE = '#8A867F', GRID = '#E7E4DE';

  /* Courbe : points = [{date, y}], bornes min/max, ligne de moyenne en pointillés */
  function line({ points, min, max, avg, w = 340, h = 190, ticks = [], color = INK, colorOf }) {
    const L = 30, R = 20, T = 24, B = 26;
    const iw = w - L - R, ih = h - T - B;
    if (!points.length) return `<svg viewBox="0 0 ${w} ${h}" class="chart"><text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="${MUTE}" font-size="13">Pas encore de données</text></svg>`;
    const X = (i) => L + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
    const Y = (v) => T + ih - ((v - min) / (max - min)) * ih;
    let s = `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">`;
    ticks.forEach((t) => {
      s += `<line x1="${L}" x2="${w - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="${GRID}" stroke-width="1"/>`;
      s += `<text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="10.5" fill="${MUTE}">${t}</text>`;
    });
    if (avg != null) {
      s += `<line x1="${L}" x2="${w - R}" y1="${Y(avg)}" y2="${Y(avg)}" stroke="${MUTE}" stroke-width="1.4" stroke-dasharray="4 4"/>`;
      s += `<line x1="${L}" x2="${L + 16}" y1="9" y2="9" stroke="${MUTE}" stroke-width="1.4" stroke-dasharray="4 4"/>`;
      s += `<text x="${L + 22}" y="13" font-size="10.5" fill="${MUTE}">moyenne : ${avg.toFixed(1)}</text>`;
    }
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
    s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>`;
    points.forEach((p, i) => {
      s += `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4.6" fill="${colorOf ? colorOf(p.y) : color}" stroke="#fff" stroke-width="1.6"/>`;
    });
    const step = Math.max(1, Math.ceil(points.length / 6));
    points.forEach((p, i) => {
      if (i % step && i !== points.length - 1) return;
      s += `<text x="${X(i).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="10.5" fill="${MUTE}">${U.fmtDM(p.date)}</text>`;
    });
    return s + '</svg>';
  }

  /* Barres : items = [{label, y, color}] */
  function bars({ items, w = 340, h = 190, max, unit = '' }) {
    const L = 8, R = 8, T = 18, B = 26;
    const iw = w - L - R, ih = h - T - B;
    if (!items.length) return `<svg viewBox="0 0 ${w} ${h}" class="chart"><text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="${MUTE}" font-size="13">Pas encore de données</text></svg>`;
    max = max || Math.max(...items.map((i) => i.y), 1);
    const bw = Math.min(34, (iw / items.length) * 0.66);
    let s = `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">`;
    s += `<line x1="${L}" x2="${w - R}" y1="${T + ih}" y2="${T + ih}" stroke="${GRID}"/>`;
    items.forEach((it, i) => {
      const cx = L + (iw / items.length) * (i + 0.5);
      const bh = (it.y / max) * ih;
      s += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(T + ih - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${it.color || INK}"/>`;
      if (it.y) s += `<text x="${cx.toFixed(1)}" y="${(T + ih - bh - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="${INK}" font-weight="600">${Math.round(it.y)}${unit}</text>`;
      s += `<text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="10.5" fill="${MUTE}">${it.label}</text>`;
    });
    return s + '</svg>';
  }

  window.Charts = { line, bars };
})();
