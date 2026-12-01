// Membros alienígenas (v42): tentáculos, chifres e fitas afilados, com volume, brilho de luz, ventosas,
// pontos luminosos que correm pela pele e ponta que se enrola. Usado pelos inimigos (game.js) e pelos chefões (bossart.js).
const AlienLimbs = (() => {
  const hx = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)] : null; };
  const shade = (c, k) => { const v = hx(c); return v ? 'rgb(' + (v[0] * k | 0) + ',' + (v[1] * k | 0) + ',' + (v[2] * k | 0) + ')' : (c || '#10081c'); };     // escurece (k < 1)
  const tint = (c, k) => { const v = hx(c); return v ? 'rgb(' + (v[0] + (255 - v[0]) * k | 0) + ',' + (v[1] + (255 - v[1]) * k | 0) + ',' + (v[2] + (255 - v[2]) * k | 0) + ')' : (c || '#fff'); };   // clareia (rumo ao branco)

  const PX = new Float32Array(64), PY = new Float32Array(64), NN = new Float32Array(64), HH = new Float32Array(64);      // vetores reutilizados: nenhuma alocação por tentáculo
  const make = ({ ctx, TAU }) => {
    const sin = Math.sin, cos = Math.cos, pow = Math.pow, PI = Math.PI;
    // um tentáculo: raiz (x, y), direção a, comprimento len, largura da base w, tempo T, fase ph.
    // o: col (corpo) hi (ponta) edge (contorno) suck (ventosas) glow (luz que corre) tip ('orb' | 'bulb' | 'none')
    //    sw (balanço) curl (enrolar a ponta, + ou -) n (segmentos) taper (afilar) fl (flash branco) simple (sem degradê nem brilhos)
    const tentacle = (x, y, a, len, w, T, ph, o = {}) => {
      const n = Math.min(o.n || 14, 40), sg = len / n, sw = o.sw == null ? .6 : o.sw, curl = o.curl || 0, fl = o.fl, tp = o.taper || .8;
      let px = x, py = y, an = a;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        if (i) { an += sin(T * 2.2 + ph - i * .5) * sw * .3 + curl * u * u * .35; px += cos(an) * sg; py += sin(an) * sg; }
        PX[i] = px; PY[i] = py; NN[i] = an; HH[i] = w * .5 * pow(1 - u, tp) * (1 + (i < 3 ? .12 * (3 - i) : 0)) + .5;          // grossa na base, afila até a ponta
      }
      const path = (off, wf) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const nx = -sin(NN[i]), ny = cos(NN[i]), d = HH[i] * (off + wf); i ? ctx.lineTo(PX[i] + nx * d, PY[i] + ny * d) : ctx.moveTo(PX[i] + nx * d, PY[i] + ny * d); }
        for (let i = n; i >= 0; i--) { const nx = -sin(NN[i]), ny = cos(NN[i]), d = HH[i] * (off - wf); ctx.lineTo(PX[i] + nx * d, PY[i] + ny * d); } ctx.closePath(); };
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      path(0, 1); ctx.strokeStyle = o.edge || 'rgba(3,3,12,.92)'; ctx.lineWidth = o.ew || 3.4; ctx.stroke();
      if (fl) ctx.fillStyle = '#fff'; else if (o.simple || o.flat) ctx.fillStyle = o.col; else { const g = ctx.createLinearGradient(x, y, px, py); g.addColorStop(0, o.col); g.addColorStop(1, o.hi || o.col); ctx.fillStyle = g; }
      ctx.fill();
      if (!fl && !o.simple) {
        path(.42, .42); ctx.fillStyle = 'rgba(0,0,20,.2)'; ctx.fill();                       // barriga mais escura
        path(-.4, .18); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();                  // faixa de luz no dorso
        if (o.suck) for (let i = 2; i < n - 1; i += 2) { const nx = -sin(NN[i]), ny = cos(NN[i]), rr = HH[i] * .34; ctx.fillStyle = o.suck; ctx.beginPath(); ctx.arc(PX[i] + nx * HH[i] * .4, PY[i] + ny * HH[i] * .4, rr, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(PX[i] + nx * HH[i] * .4, PY[i] + ny * HH[i] * .4, rr * .45, 0, TAU); ctx.fill(); }
        if (o.glow) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = o.glow; for (let i = 1; i < n; i += 2) { const pu = Math.max(0, sin(T * 5 - i * .8)), rr = HH[i] * .4 * (1 + pu * .5); ctx.globalAlpha = .22 + .7 * pu; ctx.beginPath(); ctx.arc(PX[i], PY[i], rr, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        const tipc = o.glow || o.hi || '#fff';
        if (o.tip === 'orb') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.fillStyle = tipc; ctx.beginPath(); ctx.arc(px, py, w * .36 + 1.5, 0, TAU); ctx.fill(); ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(px, py, w * .19 + 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, w * .07 + .5, 0, TAU); ctx.fill(); }
        else if (o.tip === 'bulb') { ctx.fillStyle = D(o); ctx.beginPath(); ctx.arc(px, py, w * .36 + 2.4, 0, TAU); ctx.fill(); ctx.fillStyle = tipc; ctx.beginPath(); ctx.arc(px, py, w * .3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(px - w * .08, py - w * .1, w * .1, 0, TAU); ctx.fill(); }
      }
      ctx.restore(); return [px, py, NN[n]];
    };
    const D = o => o.edge || 'rgba(3,3,12,.92)';
    // leque de chifres curvos (crista de espinhos): centro a, abertura spread (rad), count chifres; saem para fora e se curvam
    const spines = (x, y, a, count, len, spread, T, o = {}) => {
      for (let k = 0; k < count; k++) { const u = count > 1 ? k / (count - 1) - .5 : 0, ang = a + u * spread, l = len * (1 - .35 * Math.abs(u) * 2 + .12 * sin(k * 2.1 + 1)), w = o.w || len * .22;
        tentacle(x, y, ang, l, w, T * .5, k * 1.3, { col: o.col, hi: o.hi, edge: o.edge, fl: o.fl, simple: o.simple, n: o.n || 9, flat: o.flat, sw: .12, curl: u * 2.4 + (u === 0 ? .4 : 0), taper: 1.1, tip: o.tip || 'none', glow: o.glow, ew: o.ew }); } };
    return { tentacle, spines };
  };
  return { make, shade, tint };
})();
