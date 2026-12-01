// Chefões: visual próprio e kit de ataques único para cada um dos 21 (3 por palco).
// Carregado antes de game.js. game.js chama BossKit({...}) passando os recursos do motor e usa:
//   KIT.draw[id](r, T, col, e, p, flash)  → desenho do corpo (ctx já está no centro do chefe)
//   KIT.ai[id](e, dt)                      → ataques; devolve o multiplicador de movimento (1 = persegue, 0 = parado, <0 = recua)
const BossKit = G => {
  const { ctx, TAU, hyp, rnd, ang2, wrapA, S } = G;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max;
  const draw = {}, ai = {};

  // ================= ferramentas de desenho =================
  const circ = (x, y, rr) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); };
  const poly = (pts, close = true) => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); if (close) ctx.closePath(); };
  const ink = (w = 3, col = '#05050f') => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.stroke(); };
  const eye = (x, y, rr, iris, la, bl = 1, slit = true) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * bl, 0, 0, TAU); ctx.fill(); ink(max(1.5, rr * .14));
    if (bl > .4) { const px = x + cos(la) * rr * .26, py = y + sin(la) * rr * .26 * bl; ctx.fillStyle = iris; circ(px, py, rr * .6); ctx.fill();
      ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.ellipse(px, py, slit ? rr * .15 : rr * .32, rr * .48, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; circ(px - rr * .2, py - rr * .22, rr * .13); ctx.fill(); }
  };
  const blinkK = (T, ph = 0) => sin(T * .9 + ph) > .985 ? .12 : 1;
  const glow = (col, b) => { if (G.lowfx && G.lowfx()) return; ctx.shadowColor = col; ctx.shadowBlur = b; };       // shadowBlur é caro: pulado quando o quadro está pesado
  const noGlow = () => { ctx.shadowBlur = 0; };
  const lerpA = (c, a) => c + Math.round(a * 255).toString(16).padStart(2, '0');       // '#rrggbb' + alfa
  const grad = (x0, y0, r0, x1, y1, r1, stops) => { const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1); stops.forEach(q => g.addColorStop(q[0], q[1])); return g; };
  const lgrad = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(q => g.addColorStop(q[0], q[1])); return g; };
  const lookA = (e, p) => Math.atan2(p.y - e.y, p.x - e.x);
  const K = e => e.k || (e.k = { tm: {}, phz: 1 });          // estado próprio de cada chefe

  // ================= ferramentas de ataque =================
  const shotD = (x, y, a, v, dmg, col, r, life, f) => { const s = S(); if (s.eb.length >= 420) return null; const b = { x, y, vx: cos(a) * v, vy: sin(a) * v, a, sp: v, dmg, col, r, life, f, bt: 0 }; s.eb.push(b); return b; };
  const shot = (x, y, a, v, dmg, col, r = 7, life = 5, f) => shotD(x, y, a, v, dmg * (S().bm || 1), col, r, life, f);
  const setV = (b, a, v) => { b.a = a; b.sp = v; b.vx = cos(a) * v; b.vy = sin(a) * v; };
  const gapRing = (x, y, n, v, dmg, col, gapA, gapW, r = 7, life = 6, f) => { for (let i = 0; i < n; i++) { const a = i * TAU / n; if (Math.abs(wrapA(a - gapA)) > gapW) shot(x, y, a, v, dmg, col, r, life, f); } };
  const around = (p, d0, d1) => { const a = rnd(0, TAU), d = rnd(d0, d1); return [p.x + cos(a) * d, p.y + sin(a) * d]; };
  const shake = v => { const s = S(); s.shake = max(s.shake, v); };
  // zonas de dano em fila (relâmpago / fio): o atraso cresce ao longo do segmento
  const zline = (x0, y0, x1, y1, step, rad, d0, dd, dmg, col, pillar) => { const L = hyp(x1 - x0, y1 - y0), n = max(1, Math.floor(L / step)); for (let i = 0; i <= n; i++) { const t = i / n; G.tzone(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, d0 + dd * i, dmg, col, pillar); } };
  // faixa de aviso vermelha (retângulo) que some quando a investida/ataque começa
  const warnBox = (e, a, len, w, life) => G.S().eff.push({ t: 0, life, draw(q) { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a); ctx.globalAlpha = .2 + .3 * Math.abs(sin(q.t * 20)); ctx.fillStyle = '#ff1f3d'; ctx.fillRect(0, -w / 2, len, w); ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.strokeRect(0, -w / 2, len, w); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -q.t * 60; ctx.strokeRect(0, -w / 2, len, w); ctx.restore(); } });
  // marcador pequeno que pisca no chão (avisa um tiro ou efeito que vem)
  const ping = (x, y, life, col, rr = 12) => S().eff.push({ t: 0, life, draw(q) { ctx.save(); ctx.globalAlpha = .35 + .5 * Math.abs(sin(q.t * 26)); ctx.strokeStyle = '#05050f'; ctx.lineWidth = 5; ctx.strokeRect(x - rr, y - rr, rr * 2, rr * 2); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.strokeRect(x - rr, y - rr, rr * 2, rr * 2); ctx.restore(); } });
  // zona que fica ativa e machuca por um tempo (poça / vazio)
  const lingering = (x, y, rad, warn, dur, tick, dmg, col) => S().eff.push({ t: 0, life: warn + dur, ft: 0,
    upd(q, dt) { if (q.t < warn) return; q.ft -= dt; const p = S().p; if (q.ft <= 0 && G.vuln() && hyp(p.x - x, p.y - y) < rad + p.r * .4) { q.ft = tick; G.dmgPlayer(dmg); } },
    draw(q) { const w = q.t < warn, a = w ? .15 + .2 * (q.t / warn) : .45 * min(1, (q.life - q.t) / .5); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = w ? '#ff1f3d' : col; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = w ? '#ff2e4a' : col; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -q.t * 40; ctx.stroke(); ctx.restore(); } });
  const sector = (e, a, half, rad, warn, dmg, col) => S().eff.push({ t: 0, life: warn + .3, hit: 0,       // golpe em cone: aviso e depois dano para quem está dentro
    upd(q) { if (q.t >= warn && !q.hit) { q.hit = 1; const p = S().p, d = hyp(p.x - e.x, p.y - e.y); if (G.vuln() && d < rad + p.r * .5 && Math.abs(wrapA(Math.atan2(p.y - e.y, p.x - e.x) - a)) < half) G.dmgPlayer(dmg); shake(.3); G.burst(e.x + cos(a) * rad * .6, e.y + sin(a) * rad * .6, col, 20, 300, .5, 4); } },
    draw(q) { const on = q.t >= warn; ctx.save(); ctx.translate(e.x, e.y); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rad, a - half, a + half); ctx.closePath(); if (!on) { ctx.globalAlpha = .18 + .22 * (q.t / warn); ctx.fillStyle = '#ff1f3d'; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -q.t * 60; ctx.stroke(); }
      else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = max(0, 1 - (q.t - warn) / .3); ctx.fillStyle = col; ctx.fill(); ctx.fillStyle = '#fff'; ctx.globalAlpha *= .6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rad * .7, a - half * .8, a + half * .8); ctx.fill(); } ctx.restore(); } });
  // linha reta que varre a tela (aviso e depois avança)
  const sweepLine = (horiz, from, to, warn, speed, w, dmg, col) => { const s = S(), p0 = { x: s.p.x, y: s.p.y }, span = 1500;
    s.eff.push({ t: 0, life: warn + abs(to - from) / speed + .2, hit: 0,
      pos(q) { const k = q.t < warn ? 0 : min(1, (q.t - warn) * speed / abs(to - from)); return from + (to - from) * k; },
      upd(q) { if (q.t < warn) return; const p = S().p, v = this.pos(q), d = horiz ? p.y - v : p.x - v; if (G.vuln() && Math.abs(d) < w / 2 + p.r * .5) G.dmgPlayer(dmg); },
      draw(q) { const v = this.pos(q), on = q.t >= warn; ctx.save(); const x0 = horiz ? p0.x - span : v, y0 = horiz ? v : p0.y - span, wd = horiz ? span * 2 : w, ht = horiz ? w : span * 2;
        const bx = horiz ? x0 : v - w / 2, by = horiz ? v - w / 2 : y0;
        if (!on) { ctx.globalAlpha = .15 + .25 * (q.t / warn); ctx.fillStyle = '#ff1f3d'; ctx.fillRect(bx, by, wd, ht); ctx.globalAlpha = 1; ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2.5; ctx.setLineDash([16, 10]); ctx.strokeRect(bx, by, wd, ht); }
        else { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col; ctx.globalAlpha = .9; ctx.fillRect(bx, by, wd, ht); ctx.fillStyle = '#fff'; ctx.globalAlpha = .8; if (horiz) ctx.fillRect(bx, v - w * .15, wd, w * .3); else ctx.fillRect(v - w * .15, by, w * .3, ht); } ctx.restore(); } }); };
  const abs = Math.abs;

  // contexto de cada chamada de IA: vida, fase, cor e temporizadores já escalados pela velocidade do chefe
  function mk(e, dt) {
    const s = S(), f = e.hp / e.maxhp, phz = f < .33 ? 3 : f < .66 ? 2 : 1, k = K(e), rate = [1, 1.18, 1.45][phz - 1] * (f < .18 ? 1.2 : 1);
    return { s, p: s.p, f, phz, k, col: e.col, rate,
      tk(name, every, first) { let v = k.tm[name]; if (v === undefined) v = first === undefined ? every * .7 : first; v -= dt * rate; if (v <= 0) { k.tm[name] = every; return true; } k.tm[name] = v; return false; } };
  }
  // mudança de fase: aviso na tela, anel e reforços
  function phaseUp(e, c) {
    const k = c.k; if (c.phz <= k.phz) return; k.phz = c.phz; const s = c.s, col = e.col;
    s.ban = { txt: c.phz === 2 ? 'O CHEFE SE ENFURECE' : 'FÚRIA FINAL', t: 1.7, max: 1.7, col, sub: e.def.name.toUpperCase() + '  ·  FASE ' + c.phz };
    s.fl = { col, t: .4, max: .4 }; shake(.5); G.ering(e.x, e.y, c.phz === 2 ? 20 : 30, 190, 12, '#ffffff', Math.random()); s.fx.push({ x: e.x, y: e.y, r: 170, life: .5, col: '#fff' });
    const ks = k.minions || ['charger', 'exploder', 'weaver', 'splitter', 'sniper']; for (let i = 0; i < (c.phz === 2 ? 3 : 5); i++) G.minion(ks[(Math.random() * ks.length) | 0], e.x + rnd(-110, 110), e.y + rnd(-110, 110));
  }
  const wrapAI = (id, fn, minions) => { ai[id] = (e, dt) => { const c = mk(e, dt); if (minions && !c.k.minions) c.k.minions = minions; phaseUp(e, c); return fn(e, dt, c); }; };

  // ======================================================================
  //                          VISUAL DE CADA CHEFÃO
  // ======================================================================

  // ---------- MY CLEMENTIS ----------
  // Soberana Sináptica: água-viva com cúpula de cérebro, coroa de neurônios ligados por faíscas
  draw.clementis = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), F = fl ? '#fff' : col; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const ox = (i - 4) * r * .25, L = r * (1.9 + (i % 3) * .5), w = sin(T * 2 + i) * r * .35, ex = ox + sin(T * 2.4 + i) * r * .45;
      ctx.strokeStyle = '#ff9fd0'; ctx.globalAlpha = .8; ctx.lineWidth = r * .09; ctx.beginPath(); ctx.moveTo(ox, r * .35); ctx.bezierCurveTo(ox + w, r * .9, ox - w, r * 1.4, ex, L); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; glow('#ff4fa8', 10); circ(ex, L, r * .07); ctx.fill(); noGlow(); }
    // cúpula
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.3, r * 1.1, 0, PI, 0); const b = sin(T * 3) * 4;
    for (let i = 0; i < 6; i++) { const x1 = r * 1.3 - (i + 1) * r * 2.6 / 6, xm = x1 + r * .22; ctx.quadraticCurveTo(xm, r * .62 + b + (i % 2) * 8, x1, r * .1); } ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : grad(0, -r * .4, r * .1, 0, 0, r * 1.4, [[0, '#ffd0ea'], [.55, F], [1, '#8a1a6a']]); glow(col, 24); ctx.fill(); noGlow(); ink(3.5, '#4a0838');
    // dobras do cérebro
    ctx.strokeStyle = 'rgba(110,0,80,.65)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -r * 1.08); ctx.quadraticCurveTo(r * .12, -r * .6, 0, -r * .1);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -r * (.95 - i * .24); ctx.moveTo(sx * r * .1, y); ctx.bezierCurveTo(sx * r * .45, y - r * .14, sx * r * .55, y + r * .12, sx * r * (.85 - i * .08), y + r * .05); } ctx.stroke();
    // faíscas sinápticas
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const sd = Math.floor(T * 9);
    for (let j = 0; j < 3; j++) { let x = (((sd * 7 + j * 13) % 9) - 4.5) * r * .22, y = -r * .9; ctx.beginPath(); ctx.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (((sd * 3 + j * 5 + q * 11) % 7) - 3) * r * .05; y += r * .22; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    // olhos
    for (let i = -1; i <= 1; i++) eye(i * r * .42, r * .08 - Math.abs(i) * r * .06, r * .2, '#ff2a8a', la, blinkK(T, i));
    // coroa de neurônios
    const nd = []; for (let i = 0; i < 5; i++) { const a = T * .7 + i * TAU / 5; nd.push([cos(a) * r * 1.05, -r * 1.55 + sin(a) * r * .22]); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6; poly(nd); ctx.stroke(); ctx.fillStyle = '#fff'; glow('#ff4fa8', 12); nd.forEach(q => { circ(q[0], q[1], r * .075); ctx.fill(); }); noGlow();
  };
  // Clematis Eterna: flor de pétalas pontudas girando, olho no miolo e trepadeiras
  draw.clementis_b = (r, T, col, e, p, fl) => {
    const la = lookA(e, p); ctx.lineCap = 'round';
    for (const sx of [-1, 1]) { ctx.strokeStyle = '#5a1850'; ctx.lineWidth = r * .09; ctx.beginPath(); ctx.moveTo(sx * r * .2, r * .3); ctx.bezierCurveTo(sx * r * 1.4, r * .9 + sin(T) * 6, sx * r * .6, r * 1.8, sx * r * 1.7, r * 2.2 + sin(T * 1.3) * 8); ctx.stroke();
      for (let i = 0; i < 4; i++) { const t = (i + 1) / 5, x = sx * r * (.5 + 1.2 * t), y = r * (.7 + 1.5 * t); ctx.save(); ctx.translate(x, y); ctx.rotate(sx * (.8 + sin(T * 1.5 + i) * .2)); ctx.fillStyle = '#c23a8a'; ctx.beginPath(); ctx.ellipse(0, -r * .2, r * .11, r * .26, 0, 0, TAU); ctx.fill(); ink(1.8); ctx.restore(); } }
    for (let layer = 0; layer < 2; layer++) { const n = 8, rot = T * (layer ? -.12 : .15) + layer * PI / n, sc = layer ? .72 : 1;
      for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(rot + i * TAU / n); ctx.scale(sc, sc); ctx.beginPath(); ctx.moveTo(0, -r * .3); ctx.quadraticCurveTo(r * .62, -r * .95, 0, -r * 2.0); ctx.quadraticCurveTo(-r * .62, -r * .95, 0, -r * .3);
        ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .3, 0, -r * 2, [[0, layer ? '#ffd0ec' : '#c23a9a'], [1, layer ? '#fff0fa' : '#ff9fd8']]); ctx.fill(); ink(2.6, '#4a0838');
        ctx.strokeStyle = 'rgba(120,0,90,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -r * .5); ctx.lineTo(0, -r * 1.7); ctx.stroke(); ctx.restore(); } }
    ctx.fillStyle = grad(0, 0, 0, 0, 0, r * .62, [[0, '#fff3b0'], [.7, '#e8a23a'], [1, '#9a5a14']]); circ(0, 0, r * .6); ctx.fill(); ink(3);
    ctx.fillStyle = '#fff8c8'; glow('#ffe066', 8); for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + T * .4; circ(cos(a) * r * .5, sin(a) * r * .5, r * .045); ctx.fill(); } noGlow();
    eye(0, 0, r * .34, '#e0207a', la, blinkK(T, 2));
  };
  // Axônio Desperto: neurônio inteiro apontando para você — dendritos à frente, axônio mielinizado atrás com pulsos
  draw.clementis_c = (r, T, col, e, p, fl) => {
    const la = lookA(e, p); ctx.save(); ctx.rotate(la); ctx.lineCap = 'round';
    ctx.strokeStyle = '#7a1a78'; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.moveTo(-r * .6, 0); ctx.lineTo(-r * 3.4, 0); ctx.stroke();
    for (let i = 0; i < 6; i++) { const x = -r * (1.0 + i * .46); ctx.fillStyle = '#f2d0f0'; ctx.beginPath(); ctx.ellipse(x, 0, r * .22, r * (.2 - i * .012), 0, 0, TAU); ctx.fill(); ink(2.4, '#4a0838'); }
    for (let i = 0; i < 3; i++) { const u = (T * .9 + i / 3) % 1, x = -r * (.7 + u * 2.7); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#9ffcff'; glow('#18e0ff', 16); circ(x, 0, r * .1); ctx.fill(); noGlow(); ctx.globalCompositeOperation = 'source-over'; }
    for (let i = 0; i < 3; i++) { const a = PI + (i - 1) * .5 + sin(T * 3 + i) * .06; ctx.fillStyle = '#c23aa5'; circ(-r * 3.4 + cos(a) * r * .1, sin(a) * r * .3 * (i - 1) * 1.4, r * .13); ctx.fill(); ink(2); }
    ctx.strokeStyle = '#d048b8'; for (let i = 0; i < 7; i++) { const a = (i - 3) * .42 + sin(T * 2 + i) * .05, L = r * (1.5 + (i % 2) * .5), x1 = cos(a) * L, y1 = sin(a) * L; ctx.lineWidth = r * .09; ctx.beginPath(); ctx.moveTo(cos(a) * r * .5, sin(a) * r * .5); ctx.lineTo(x1, y1); ctx.stroke();
      for (const sg of [-1, 1]) { ctx.lineWidth = r * .05; ctx.beginPath(); ctx.moveTo(x1 * .7, y1 * .7); ctx.lineTo(x1 + cos(a + sg * .55) * r * .55, y1 + sin(a + sg * .55) * r * .55); ctx.stroke(); } }
    ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i * TAU / 28, R = r * (.82 + .09 * sin(a * 3 + T) + .05 * sin(a * 7 - T * 2)); i ? ctx.lineTo(cos(a) * R, sin(a) * R) : ctx.moveTo(cos(a) * R, sin(a) * R); } ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : grad(-r * .2, -r * .2, 0, 0, 0, r, [[0, '#ff9ad8'], [.6, col], [1, '#6a0e60']]); glow(col, 20); ctx.fill(); noGlow(); ink(3.5, '#3a0630');
    ctx.fillStyle = '#4a0838'; circ(r * .1, 0, r * .45); ctx.fill(); ctx.restore(); eye(cos(la) * r * .1, sin(la) * r * .1, r * .36, '#18e0ff', la, blinkK(T, 4));
  };

  // ---------- BLINK GONE ----------
  // Prisma Glitch: gema facetada que separa os canais RGB e tem um olho ciclope
  draw.blinkgone = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), g = Math.floor(T * 12) % 5 === 0 ? 1 : 0, J = (g ? 1 : .35) * r * .09;
    const hex = (k) => [[0, -r * 1.4 * k], [r * .98 * k, -r * .45 * k], [r * .98 * k, r * .55 * k], [0, r * 1.3 * k], [-r * .98 * k, r * .55 * k], [-r * .98 * k, -r * .45 * k]];
    ctx.globalCompositeOperation = 'lighter';
    [['#ff2a4a', -1], ['#2aff8a', 0], ['#2a8aff', 1]].forEach(([c, d], i) => { ctx.save(); ctx.translate(d * J * (1 + sin(T * 5 + i)), d * J * .3); poly(hex(1)); ctx.fillStyle = lerpA(c, .5); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); });
    ctx.globalCompositeOperation = 'source-over'; const h = hex(.96);
    poly(h); ctx.fillStyle = fl ? '#fff' : 'rgba(10,20,50,.78)'; ctx.fill(); ink(3, '#0a1a60');
    ctx.strokeStyle = 'rgba(160,230,255,.7)'; ctx.lineWidth = 1.8; ctx.beginPath(); h.forEach(q => { ctx.moveTo(0, 0); ctx.lineTo(q[0], q[1]); }); ctx.moveTo(h[0][0], h[0][1]); ctx.lineTo(h[2][0], h[2][1]); ctx.moveTo(h[0][0], h[0][1]); ctx.lineTo(h[4][0], h[4][1]); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const y = ((T * 50 + i * 47) % (r * 2.4)) - r * 1.2; ctx.fillStyle = 'rgba(80,255,200,.18)'; ctx.fillRect(-r * .95, y, r * 1.9, 5); }
    if (g) { ctx.fillStyle = 'rgba(255,60,140,.55)'; ctx.fillRect(-r * 1.2 + (Math.floor(T * 30) % 3) * 8, -r * .25, r * 2.4, r * .16); } ctx.globalCompositeOperation = 'source-over';
    eye(0, -r * .05, r * .42, '#18e0ff', la, blinkK(T, 1), true);
    for (let i = 0; i < 4; i++) { const a = T * 1.2 + i * TAU / 4, d = r * 1.55; ctx.save(); ctx.translate(cos(a) * d, sin(a) * d * .75); ctx.rotate(a * 2); poly([[0, -r * .14], [r * .1, r * .1], [-r * .1, r * .1]]); ctx.fillStyle = ['#ff2a4a', '#2aff8a', '#2a8aff', '#fff'][i]; ctx.fill(); ink(1.6); ctx.restore(); }
  };
  // Varredura Zero: monólito de dados com visor de varredura e colunas caindo
  draw.blinkgone_b = (r, T, col, e, p, fl) => {
    const w = r * .85, h = r * 1.55, la = lookA(e, p);
    ctx.fillStyle = 'rgba(2,10,24,.6)'; ctx.beginPath(); ctx.ellipse(0, h + r * .1, r * 1.4, r * .3, 0, 0, TAU); ctx.fill();
    poly([[-w * 1.25, h], [-w * .9, h - r * .35], [w * .9, h - r * .35], [w * 1.25, h]]); ctx.fillStyle = '#0c2a40'; ctx.fill(); ink(3, '#18e0ff');
    ctx.beginPath(); ctx.rect(-w, -h, w * 2, h * 2 - r * .35); ctx.fillStyle = fl ? '#fff' : lgrad(0, -h, 0, h, [[0, '#0c2238'], [1, '#04101c']]); glow('#18e0ff', 22); ctx.fill(); noGlow(); ink(3.5, '#18e0ff');
    ctx.save(); ctx.beginPath(); ctx.rect(-w + 4, -h + 4, w * 2 - 8, h * 2 - r * .35 - 8); ctx.clip();
    for (let c = 0; c < 5; c++) { const x = -w + (c + .5) * w * 2 / 5; for (let i = 0; i < 9; i++) { const y = -h + ((T * (40 + c * 14) + i * 34 + c * 21) % (h * 2)); ctx.fillStyle = (i + c) % 3 ? 'rgba(61,255,176,.75)' : 'rgba(24,224,255,.85)'; ctx.globalAlpha = 1 - (y + h) / (h * 2) * .8; ctx.fillRect(x - 5, y, 10, 14 - (i % 3) * 3); } }
    ctx.globalAlpha = 1; const sy = sin(T * 1.6) * h * .85; ctx.fillStyle = 'rgba(180,255,240,.55)'; ctx.fillRect(-w, sy - 3, w * 2, 6); ctx.restore();
    ctx.fillStyle = '#05050f'; ctx.fillRect(-w * .86, -h * .55, w * 1.72, r * .46); ctx.strokeStyle = '#18e0ff'; ctx.lineWidth = 2; ctx.strokeRect(-w * .86, -h * .55, w * 1.72, r * .46);
    ctx.fillStyle = '#ff2e88'; glow('#ff2e88', 14); const vx = sin(T * 1.8) * w * .65; ctx.fillRect(vx - 7, -h * .55 + 5, 14, r * .46 - 10); noGlow();
    ctx.fillStyle = '#fff'; circ(vx + cos(la) * 2, -h * .55 + r * .23, 3); ctx.fill();
    for (const [sx, sy2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.save(); ctx.translate(sx * (w + r * .28), sy2 * h * .8); ctx.rotate(T * 1.5 * sx); ctx.fillStyle = '#18e0ff'; ctx.fillRect(-7, -7, 14, 14); ink(2); ctx.restore(); }
  };
  // Sinal Fantasma: três triângulos RGB sobrepostos com rosto vazado e rastro de eco
  draw.blinkgone_c = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), tri = (k, rot) => { ctx.save(); ctx.rotate(rot); poly([[0, -r * 1.5 * k], [r * 1.3 * k, r * .95 * k], [-r * 1.3 * k, r * .95 * k]]); ctx.restore(); };
    for (let i = 2; i >= 1; i--) { ctx.globalAlpha = .12 / i; ctx.save(); ctx.translate(-cos(la) * r * .35 * i, -sin(la) * r * .35 * i); tri(1.05, 0); ctx.fillStyle = '#ff2e88'; ctx.fill(); ctx.restore(); } ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    [['#ff2a5a', 0], ['#2aff9a', TAU / 3], ['#2a8aff', 2 * TAU / 3]].forEach(([c, ph], i) => { const rot = sin(T * .8 + ph) * .35 + (i - 1) * .12; ctx.save(); ctx.translate(cos(T * 1.3 + ph) * r * .1, sin(T * 1.7 + ph) * r * .08); tri(1, rot); ctx.fillStyle = lerpA(c, .45); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3.5; glow(c, 12); ctx.stroke(); noGlow(); ctx.restore(); });
    ctx.globalCompositeOperation = 'source-over';
    if (fl) { tri(.9, 0); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.fillStyle = 'rgba(5,5,15,.5)'; for (let y = -r * 1.4; y < r * 1; y += 7) ctx.fillRect(-r * 1.3, y + (T * 12 % 7), r * 2.6, 2);
    for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * r * .38, r * .05); poly([[-r * .2, -r * .16], [r * .2, -r * .16], [0, r * .2]]); ctx.fillStyle = '#05050f'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = '#ff2e88'; circ(cos(la) * r * .05, sin(la) * r * .03 - r * .04, r * .05); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = '#05050f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * .25, r * .52); for (let i = 0; i < 6; i++) ctx.lineTo(-r * .25 + (i + 1) * r * .1, r * .52 + (i % 2 ? -1 : 1) * r * .07); ctx.stroke();
  };

  // ---------- BLACK SORROW ----------
  // Lágrima Eterna: gota gigante de prata líquida, olhos fechados e lágrimas que escorrem
  draw.blacksorrow = (r, T, col, e, p, fl) => {
    ctx.strokeStyle = 'rgba(210,225,255,.45)'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { const k = ((T * .6 + i / 3) % 1); ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(0, r * 1.3, r * (1 + k * 1.2), r * (.22 + k * .3), 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
    const sq = 1 + sin(T * 2.2) * .03; ctx.save(); ctx.scale(2 - sq, sq);
    ctx.beginPath(); ctx.moveTo(0, -r * 1.8); ctx.bezierCurveTo(r * .15, -r * 1.1, r * 1.15, -r * .55, r * 1.12, r * .35); ctx.bezierCurveTo(r * 1.08, r * 1.15, -r * 1.08, r * 1.15, -r * 1.12, r * .35); ctx.bezierCurveTo(-r * 1.15, -r * .55, -r * .15, -r * 1.1, 0, -r * 1.8);
    ctx.fillStyle = fl ? '#fff' : lgrad(-r, -r, r, r * 1.2, [[0, '#f4f7ff'], [.35, '#b4bfd6'], [.7, '#6a7596'], [1, '#2a3250']]); glow('#cfd8e8', 20); ctx.fill(); noGlow(); ink(3.5, '#141a30');
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = r * .07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * .62, -r * .05); ctx.bezierCurveTo(-r * .7, r * .3, -r * .55, r * .65, -r * .3, r * .82); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#141a30'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * r * .38, r * .12, r * .2, .15, PI - .15); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx * r * .6, -r * .12); ctx.lineTo(sx * r * .2, -r * .24); ctx.stroke();
      ctx.strokeStyle = 'rgba(160,190,255,.85)'; ctx.lineWidth = 3; const k = (T * .8 + (sx > 0 ? .5 : 0)) % 1; ctx.beginPath(); ctx.moveTo(sx * r * .38, r * .3); ctx.lineTo(sx * r * .38, r * (.3 + .6 * k)); ctx.stroke(); ctx.strokeStyle = '#141a30'; ctx.lineWidth = 4; }
    for (let i = 0; i < 3; i++) { const k = (T * .7 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#cfe0ff'; ctx.beginPath(); ctx.ellipse((i - 1) * r * .5, r * 1.15 + k * r * .9, r * .07, r * .11, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
  };
  // Anel do Lamento: coroa-anel de prata com espinhos e um olho no vazio do centro
  draw.blacksorrow_b = (r, T, col, e, p, fl) => {
    const la = lookA(e, p); ctx.save(); ctx.rotate(T * .25);
    for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate(i * TAU / 12); poly([[-r * .16, -r * 1.42], [0, -r * (1.95 + (i % 2) * .25)], [r * .16, -r * 1.42]]); ctx.fillStyle = i % 2 ? '#cfd8e8' : '#f4f7ff'; ctx.fill(); ink(2.6, '#141a30'); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.arc(0, 0, r * .85, 0, TAU, true); ctx.fillStyle = fl ? '#fff' : lgrad(-r, -r, r, r, [[0, '#fafcff'], [.5, '#aab6cf'], [1, '#4a5578']]); glow('#cfd8e8', 20); ctx.fill('evenodd'); noGlow(); ink(3.5, '#141a30');
    ctx.strokeStyle = 'rgba(20,26,48,.55)'; ctx.lineWidth = 2; for (let i = 0; i < 16; i++) { const a = i * TAU / 16; ctx.beginPath(); ctx.moveTo(cos(a) * r * .95, sin(a) * r * .95); ctx.lineTo(cos(a) * r * 1.4, sin(a) * r * 1.4); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = grad(0, 0, 0, 0, 0, r * .85, [[0, '#000'], [.7, '#070714'], [1, '#1a1f3a']]); circ(0, 0, r * .84); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#8fa6ff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.globalAlpha = .6 - i * .15; ctx.beginPath(); ctx.arc(0, 0, r * (.25 + ((T * .3 + i / 3) % 1) * .55), 0, TAU); ctx.stroke(); } ctx.restore();
    eye(0, 0, r * .36, '#8fa6ff', la, blinkK(T, 3), true);
    for (let i = 0; i < 6; i++) { const a = -T * .9 + i * TAU / 6, d = r * 2.35; ctx.fillStyle = '#fff'; glow('#8fa6ff', 12); circ(cos(a) * d, sin(a) * d * .9, r * .07); ctx.fill(); noGlow(); }
  };
  // Gota Primordial: mancha de tinta viva, com vários olhos de tamanhos diferentes
  draw.blacksorrow_c = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), sq = sin(T * 2.6) * .06; ctx.save(); ctx.scale(1 + sq, 1 - sq);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * r * .5, k = (T * .5 + i * .27) % 1; ctx.fillStyle = '#10163a'; ctx.beginPath(); ctx.moveTo(x - r * .1, r * .9); ctx.quadraticCurveTo(x, r * (1.3 + k * .6), x + r * .1, r * .9); ctx.fill(); ctx.globalAlpha = 1 - k; circ(x, r * (1.5 + k * 1.1), r * .08); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.beginPath(); for (let i = 0; i <= 44; i++) { const a = i * TAU / 44, R = r * (1.14 + .12 * sin(a * 3 + T * 2) + .08 * sin(a * 5 - T * 3.1) + .04 * sin(a * 9 + T * 4)); i ? ctx.lineTo(cos(a) * R, sin(a) * R) : ctx.moveTo(cos(a) * R, sin(a) * R); } ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : grad(-r * .3, -r * .35, r * .1, 0, 0, r * 1.2, [[0, '#2a3a7a'], [.6, '#0e1438'], [1, '#05071a']]); glow('#9fb4d6', 18); ctx.fill(); noGlow(); ink(3.5, '#9fb4d6');
    ctx.strokeStyle = 'rgba(220,235,255,.7)'; ctx.lineWidth = r * .06; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r * .86, PI * 1.05, PI * 1.45); ctx.stroke(); ctx.lineWidth = r * .03; ctx.beginPath(); ctx.arc(0, 0, r * .86, PI * 1.55, PI * 1.62); ctx.stroke();
    ctx.restore();
    [[-.45, -.2, .24], [.35, -.35, .17], [.05, .1, .3], [.55, .22, .14], [-.35, .5, .13], [.0, -.62, .11]].forEach(([x, y, rr], i) => eye(x * r, y * r + sin(T * 2 + i) * 2, rr * r, '#7fd0ff', la, blinkK(T, i * 1.7), i % 2 === 0));
  };

  // ---------- RULER OF MY HEART ----------
  const scythe = (s, col, fl) => { ctx.beginPath(); ctx.moveTo(-s * .1, s * .95); ctx.quadraticCurveTo(s * 1.35, s * .7, s * .95, -s * .8); ctx.quadraticCurveTo(s * .5, s * .15, -s * .1, s * .95); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : col; glow(col, 10); ctx.fill(); noGlow(); ink(2.4, '#3a2a14'); };
  // Imperatriz Lunar: rosto de lua serena com coroa de crescente, véus em camadas e fitas
  draw.ruler = (r, T, col, e, p, fl) => {
    const sw = sin(T * 1.5) * r * .1; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) { ctx.strokeStyle = sx > 0 ? '#ffd9a0' : '#c9b6ff'; ctx.lineWidth = r * .16; ctx.beginPath(); ctx.moveTo(sx * r * .6, r * .2); ctx.bezierCurveTo(sx * r * 2.2, -r * .2 + sw, sx * r * 1.6, r * 1.6, sx * r * 2.7, r * 1.9 - sw); ctx.stroke(); ctx.strokeStyle = '#fff8'; ctx.lineWidth = 2; ctx.stroke(); }
    [['#9a86d8', 2.2, 0], ['#d8cdf4', 1.8, 1], ['#f8f0dc', 1.35, 2]].forEach(([c, w, i]) => { const y = r * (1.9 - i * .2); ctx.beginPath(); ctx.moveTo(-r * .55, r * .3); ctx.lineTo(-r * w * .62 + sw * (i + 1) * .4, y); for (let k = 0; k < 6; k++) { const xa = -r * w * .62 + k * r * w * 1.24 / 6, xb = xa + r * w * 1.24 / 6; ctx.quadraticCurveTo((xa + xb) / 2 + sw * (i + 1) * .4, y + r * .24, xb + sw * (i + 1) * .4, y); } ctx.lineTo(r * .55, r * .3); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ink(2.4, '#3a2a5a'); });
    ctx.fillStyle = fl ? '#fff' : grad(-r * .3, -r * .3, r * .1, 0, 0, r * 1.05, [[0, '#fffbea'], [.7, '#efe2bf'], [1, '#c7b58a']]); glow('#fff2c8', 22); circ(0, -r * .1, r * .98); ctx.fill(); noGlow(); ink(3.5, '#4a3a1a');
    ctx.fillStyle = 'rgba(150,125,80,.4)'; [[-.5, -.55, .14], [.45, -.4, .1], [.55, .3, .13], [-.55, .35, .09], [.05, -.85, .08]].forEach(q => { circ(q[0] * r, q[1] * r - r * .1, q[2] * r); ctx.fill(); });
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3.5; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * r * .38, -r * .05, r * .18, PI * 1.1, PI * 1.9); ctx.stroke(); ctx.strokeStyle = '#e8b030'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx * r * .38, -r * .12, r * .24, PI * 1.15, PI * 1.85); ctx.stroke(); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3.5; }
    ctx.beginPath(); ctx.moveTo(-r * .13, r * .36); ctx.lineTo(r * .13, r * .36); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r * 1.35, r * .85, PI * 1.12, PI * 1.88, false); ctx.arc(0, -r * 1.12, r * .72, PI * 1.9, PI * 1.1, true); ctx.closePath(); ctx.fillStyle = '#ffd36a'; glow('#ffe08a', 14); ctx.fill(); noGlow(); ink(2.8, '#6a4a10');
    ctx.fillStyle = '#ff4a6a'; glow('#ff4a6a', 10); circ(0, -r * 1.5, r * .1); ctx.fill(); noGlow();
    for (let i = 0; i < 4; i++) { const a = T * .6 + i * TAU / 4, x = cos(a) * r * 1.75, y = sin(a) * r * .5 - r * .1; ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff2d1'; circ(0, 0, r * .17); ctx.fill(); ctx.fillStyle = 'rgba(40,30,70,.85)'; circ(r * .17 * (i - 1.5) * .6, 0, r * .17); ctx.fill(); ink(1.6); ctx.restore(); }
  };
  // Coração de Osso: coração dourado batendo, preso numa caixa torácica de ossos
  draw.ruler_b = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), ph = (T * 1.5) % 1, bt = max(0, sin(PI * min(1, ph / .13))) * .13 + max(0, sin(PI * min(1, max(0, ph - .22) / .13))) * .09; ctx.lineCap = 'round';
    ctx.strokeStyle = '#f1e6cc'; for (let i = 0; i < 5; i++) { ctx.fillStyle = '#f1e6cc'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * .13, -r * 1.6 + i * r * .45, r * .26, r * .34, 4) : ctx.rect(-r * .13, -r * 1.6 + i * r * .45, r * .26, r * .34); ctx.fill(); ink(2, '#6a5a3a'); }
    for (let i = 0; i < 5; i++) { const y = -r * 1.25 + i * r * .42, ex = r * (1.55 - Math.abs(i - 2) * .12 + bt * 1.2); for (const sx of [-1, 1]) { ctx.lineWidth = r * .15; ctx.strokeStyle = '#6a5a3a'; ctx.beginPath(); ctx.moveTo(sx * r * .15, y); ctx.bezierCurveTo(sx * r * 1.2, y - r * .35, sx * ex * 1.1, y + r * .2, sx * ex * .75, y + r * .75); ctx.stroke(); ctx.lineWidth = r * .1; ctx.strokeStyle = '#f6edd6'; ctx.stroke(); } }
    ctx.save(); ctx.scale(1 + bt, 1 + bt); ctx.beginPath(); ctx.moveTo(0, r * 1.05); ctx.bezierCurveTo(-r * 1.5, r * .15, -r * 1.15, -r * 1.0, 0, -r * .45); ctx.bezierCurveTo(r * 1.15, -r * 1.0, r * 1.5, r * .15, 0, r * 1.05); ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : grad(-r * .3, -r * .3, r * .1, 0, 0, r * 1.3, [[0, '#ffe6a0'], [.45, '#ffb04a'], [1, '#a8300e']]); glow(col, 20 + bt * 80); ctx.fill(); noGlow(); ink(3.5, '#4a1a08');
    ctx.strokeStyle = '#7a1a08'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-r * .55, -r * .5); ctx.bezierCurveTo(-r * .9, -r * .2, -r * .4, r * .1, -r * .6, r * .45); ctx.moveTo(r * .5, -r * .55); ctx.bezierCurveTo(r * .9, -r * .2, r * .45, r * .15, r * .65, r * .5); ctx.stroke();
    ctx.strokeStyle = '#fff8d8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * .2, -r * .25); ctx.lineTo(-r * .05, r * .08); ctx.lineTo(-r * .22, r * .22); ctx.lineTo(0, r * .6); ctx.stroke(); ctx.restore();
    eye(0, r * .1, r * .3, '#e8a000', la, blinkK(T, 5), false);
  };
  // Ceifadora Crescente: capa rasgada com capuz vazio, foice de lua e três foices menores em órbita
  draw.ruler_c = (r, T, col, e, p, fl) => {
    const k = K(e), ang = k.ang === undefined ? T * 1.8 : k.ang, sw = sin(T * 1.8) * r * .08;
    ctx.save(); ctx.rotate(-.5); ctx.strokeStyle = '#3a2a40'; ctx.lineWidth = r * .1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * .9, r * 1.6); ctx.lineTo(r * .5, -r * 1.2); ctx.stroke(); ctx.translate(r * .5, -r * 1.2); ctx.rotate(.1); scythe(r * 1.25, '#fff2d1', fl); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-r * .75, -r * .2); ctx.lineTo(-r * 1.5 + sw, r * 1.65); for (let i = 0; i < 7; i++) { const x = -r * 1.5 + sw + (i + 1) * r * 3 / 7; ctx.lineTo(x - r * .2, r * (1.45 + (i % 2) * .38)); ctx.lineTo(x, r * 1.7); } ctx.lineTo(r * .75, -r * .2); ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : lgrad(0, -r, 0, r * 1.7, [[0, '#2c2150'], [1, '#0e0a1e']]); ctx.fill(); ink(3.5, '#fff2d1');
    ctx.beginPath(); ctx.arc(0, -r * .35, r * .88, PI * 1.02, PI * 1.98); ctx.bezierCurveTo(r * .85, r * .4, -r * .85, r * .4, -r * .88, -r * .35); ctx.closePath(); ctx.fillStyle = '#1a1232'; ctx.fill(); ink(3.5, '#fff2d1');
    ctx.fillStyle = '#05030c'; ctx.beginPath(); ctx.ellipse(0, -r * .2, r * .56, r * .62, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff2d1'; glow('#ffe9a8', 16); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .12, -r * .2); ctx.quadraticCurveTo(sx * r * .3, -r * .38, sx * r * .42, -r * .18); ctx.quadraticCurveTo(sx * r * .3, -r * .22, sx * r * .12, -r * .2); ctx.fill(); } noGlow(); ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) { const a = ang + i * TAU / 3, d = r * 1.91; ctx.save(); ctx.translate(cos(a) * d, sin(a) * d); ctx.rotate(a + PI * .75); scythe(r * .32, '#fff2d1', fl); ctx.restore(); }
  };

  // ---------- CURE ----------
  // Nave-Mãe: disco voador com cúpula de vidro e um olho dentro, luzes correndo no aro e drones
  draw.cure = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), k = K(e), bm = k.beam || 0;
    ctx.fillStyle = lgrad(0, r * .4, 0, r * 2.6, [[0, 'rgba(160,255,255,.14)'], [1, 'rgba(160,255,255,0)']]); poly([[-r * .7, r * .4], [r * .7, r * .4], [r * 1.5, r * 2.6], [-r * 1.5, r * 2.6]]); ctx.fill();
    if (bm > 0) { const a = k.bd || 0, L = 700, hw = .38; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, 0, cos(a) * L, sin(a) * L); g.addColorStop(0, 'rgba(200,255,255,' + (.5 * bm) + ')'); g.addColorStop(1, 'rgba(120,230,255,0)'); ctx.fillStyle = g; poly([[0, 0], [cos(a - hw) * L, sin(a - hw) * L], [cos(a + hw) * L, sin(a + hw) * L]]); ctx.fill();
      if (bm < 1) { ctx.strokeStyle = 'rgba(255,70,70,.8)'; ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(cos(a - hw) * L, sin(a - hw) * L); ctx.lineTo(0, 0); ctx.lineTo(cos(a + hw) * L, sin(a + hw) * L); ctx.stroke(); } ctx.restore(); }
    ctx.fillStyle = 'rgba(2,10,20,.5)'; ctx.beginPath(); ctx.ellipse(0, r * .55, r * 2, r * .5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, r * .05, r * 2.05, r * .62, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .6, 0, r * .7, [[0, '#f0ffff'], [.5, '#8fd8e8'], [1, '#2a5a78']]); glow(col, 22); ctx.fill(); noGlow(); ink(3.5, '#0a2a40');
    ctx.beginPath(); ctx.ellipse(0, r * .2, r * 1.5, r * .3, 0, 0, TAU); ctx.fillStyle = '#17465e'; ctx.fill(); ink(2, '#0a2a40');
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14, on = ((T * 8 | 0) + i) % 14 < 3; ctx.fillStyle = on ? '#fff' : '#5ad8ff'; if (on) glow('#fff', 12); circ(cos(a) * r * 1.8, r * .05 + sin(a) * r * .5, r * .07); ctx.fill(); noGlow(); }
    ctx.beginPath(); ctx.ellipse(0, -r * .15, r * 1.0, r * 1.05, 0, PI, 0); ctx.closePath(); ctx.fillStyle = 'rgba(190,250,255,.38)'; ctx.fill(); ink(3, '#0a2a40'); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -r * .15, r * .84, PI * 1.12, PI * 1.38); ctx.stroke();
    eye(0, -r * .35, r * .46, '#2ad8ff', la, blinkK(T, 6), true);
    for (const sx of [-1, 1]) { ctx.strokeStyle = '#2a5a78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx * r * .5, -r * .95); ctx.lineTo(sx * r * .7, -r * 1.5); ctx.stroke(); ctx.fillStyle = '#fff'; glow('#5ad8ff', 10); circ(sx * r * .7, -r * 1.5, r * .07); ctx.fill(); noGlow(); }
    for (let i = 0; i < 2; i++) { const a = T * .9 + i * PI, x = cos(a) * r * 2.6, y = sin(a) * r * .8 - r * .3; ctx.beginPath(); ctx.ellipse(x, y, r * .34, r * .13, 0, 0, TAU); ctx.fillStyle = '#c8f4ff'; ctx.fill(); ink(2); ctx.fillStyle = '#5ad8ff'; circ(x, y - r * .02, r * .07); ctx.fill(); }
  };
  // Farol da Névoa: torre listrada com um olho no lampião; os feixes giram a partir dele
  draw.cure_b = (r, T, col, e, p, fl) => {
    const k = K(e), th = k.th === undefined ? T * .7 : k.th, nb = k.nb || 1, on = k.on === undefined ? 1 : k.on, la = lookA(e, p);
    ctx.save(); ctx.translate(0, -r * .1); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nb; i++) { const a = th + i * TAU / nb, L = 780; ctx.save(); ctx.rotate(a); const g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,255,230,' + (.7 * on) + ')'); g.addColorStop(1, 'rgba(160,240,255,0)'); ctx.fillStyle = g; poly([[0, -8], [L, -(10 + L * .038)], [L, 10 + L * .038], [0, 8]]); ctx.fill(); if (on < 1) { ctx.strokeStyle = 'rgba(255,80,80,.7)'; ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke(); ctx.setLineDash([]); } ctx.restore(); }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(2,10,20,.5)'; ctx.beginPath(); ctx.ellipse(0, r * 1.5, r * 1.3, r * .28, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 4; i++) { const y0 = r * (-.2 + i * .42), y1 = y0 + r * .42, w0 = r * (.62 + i * .1), w1 = r * (.62 + (i + 1) * .1); poly([[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]]); ctx.fillStyle = fl ? '#fff' : (i % 2 ? '#1a6a86' : '#f0fdff'); ctx.fill(); ink(2.6, '#0a2a40'); }
    ctx.fillStyle = '#0a2a40'; ctx.fillRect(-r * .95, -r * .3, r * 1.9, r * .1);
    ctx.beginPath(); ctx.moveTo(-r * .62, -r * .3); ctx.lineTo(-r * .55, -r * 1.05); ctx.lineTo(r * .55, -r * 1.05); ctx.lineTo(r * .62, -r * .3); ctx.closePath(); ctx.fillStyle = 'rgba(255,250,200,.85)'; glow('#fff6b0', 28); ctx.fill(); noGlow(); ink(3, '#0a2a40');
    eye(0, -r * .68, r * .3, '#ffd23f', la, blinkK(T, 8), true);
    poly([[-r * .78, -r * 1.05], [0, -r * 1.7], [r * .78, -r * 1.05]]); ctx.fillStyle = '#1a3a52'; ctx.fill(); ink(3, '#0a2a40'); ctx.fillStyle = '#fff'; glow('#fff', 10); circ(0, -r * 1.78, r * .07); ctx.fill(); noGlow();
    ctx.fillStyle = 'rgba(210,240,255,.22)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sin(T * .4 + i * 1.7) * r * 1.5, r * (.2 + i * .35), r * .8, r * .14, 0, 0, TAU); ctx.fill(); }
  };
  // Serafim Cinzento: seis asas de penas com olhos, corpo sem rosto e halo duplo
  draw.cure_c = (r, T, col, e, p, fl) => {
    const la = lookA(e, p), fl2 = sin(T * 1.6) * .1;
    const wing = (sx, a0, len, nf, eyeAt) => { for (let i = 0; i < nf; i++) { const a = a0 + (i - (nf - 1) / 2) * .2 + fl2 * (i - nf / 2) * .25, L = len * (1 - Math.abs(i - (nf - 1) / 2) * .07);
        ctx.save(); ctx.rotate(sx > 0 ? a : PI - a); ctx.beginPath(); ctx.moveTo(r * .3, 0); ctx.quadraticCurveTo(L * .55, -r * .27, L, 0); ctx.quadraticCurveTo(L * .55, r * .27, r * .3, 0); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : lgrad(0, 0, L, 0, [[0, '#7a93a4'], [1, '#eef8fb']]); ctx.fill(); ink(2.2, '#2a3a46'); ctx.strokeStyle = 'rgba(40,60,76,.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(r * .35, 0); ctx.lineTo(L * .9, 0); ctx.stroke();
        if (i === eyeAt) eye(L * .55, 0, r * .13, '#6fe0f0', 0, blinkK(T, i + sx), true); ctx.restore(); } };
    ctx.save(); ctx.translate(0, -r * .1);
    wing(-1, -1.05, r * 2.4, 5, 2); wing(1, -1.05, r * 2.4, 5, 2); wing(-1, -.15, r * 2.1, 5, 2); wing(1, -.15, r * 2.1, 5, 2); wing(-1, .75, r * 1.6, 4, 1); wing(1, .75, r * 1.6, 4, 1);
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-r * .3, -r * .55); ctx.quadraticCurveTo(-r * .9, r * .5, -r * .62, r * 1.5); ctx.lineTo(r * .62, r * 1.5); ctx.quadraticCurveTo(r * .9, r * .5, r * .3, -r * .55); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .5, 0, r * 1.5, [[0, '#e8f2f6'], [1, '#7a93a4']]); ctx.fill(); ink(3, '#2a3a46');
    ctx.beginPath(); ctx.ellipse(0, -r * .72, r * .4, r * .5, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : '#f2f8fa'; ctx.fill(); ink(3, '#2a3a46');
    ctx.fillStyle = 'rgba(30,44,56,.18)'; ctx.beginPath(); ctx.ellipse(0, -r * .62, r * .26, r * .08, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) eye(0, r * (.05 + i * .36), r * (.17 - i * .015), '#6fe0f0', la, blinkK(T, i * 2.1), true);
    ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 2; k++) { ctx.strokeStyle = k ? '#9fffe0' : '#fff'; ctx.lineWidth = 4 - k * 1.5; glow('#9fffe0', 16); ctx.beginPath(); ctx.ellipse(0, -r * (1.4 + k * .22), r * (.7 - k * .25), r * (.16 - k * .04), sin(T * 1.2 + k) * .08, 0, TAU); ctx.stroke(); } noGlow(); ctx.globalCompositeOperation = 'source-over';
  };

  // ---------- KARMA ----------
  // Roda do Retorno: roda do destino em chamas, com aro de espinhos e um olho no cubo
  draw.karma = (r, T, col, e, p, fl) => {
    const k = K(e), rot = k.rot === undefined ? T * .5 : k.rot, la = lookA(e, p);
    ctx.fillStyle = grad(0, 0, r * .8, 0, 0, r * 2.4, [[0, 'rgba(255,60,40,.35)'], [1, 'rgba(255,60,40,0)']]); circ(0, 0, r * 2.4); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const a = rot * .6 + i * TAU / 14, h = r * (.45 + .3 * sin(T * 6 + i * 2.1)); ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-r * .12, -r * 1.5); ctx.quadraticCurveTo(0, -r * 1.5 - h * 1.2, r * .12, -r * 1.5); ctx.fillStyle = i % 2 ? 'rgba(255,190,70,.75)' : 'rgba(255,70,50,.7)'; ctx.fill(); ctx.restore(); } ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.rotate(rot);
    for (let i = 0; i < 16; i++) { ctx.save(); ctx.rotate(i * TAU / 16); poly([[-r * .09, -r * 1.5], [0, -r * 1.78], [r * .09, -r * 1.5]]); ctx.fillStyle = '#ffcc55'; ctx.fill(); ink(2, '#3a0808'); ctx.restore(); }
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); poly([[-r * .09, -r * .4], [-r * .07, -r * 1.35], [r * .07, -r * 1.35], [r * .09, -r * .4]]); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .4, 0, -r * 1.35, [[0, '#ff7a3a'], [1, '#ffd070']]); ctx.fill(); ink(2.4, '#3a0808'); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, r * 1.52, 0, TAU); ctx.arc(0, 0, r * 1.26, 0, TAU, true); ctx.fillStyle = fl ? '#fff' : lgrad(-r, -r, r, r, [[0, '#ff5a4a'], [.5, '#a8101e'], [1, '#4a0610']]); glow('#ff2a3a', 20); ctx.fill('evenodd'); noGlow(); ink(3.5, '#2a0408');
    ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 1.39, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = fl ? '#fff' : grad(-r * .1, -r * .1, 0, 0, 0, r * .55, [[0, '#ffe9a0'], [1, '#c8481e']]); circ(0, 0, r * .52); ctx.fill(); ink(3.5, '#2a0408'); eye(0, 0, r * .36, '#ff2a3a', la, blinkK(T, 9), true);
  };
  // Tecelã de Fios: aranha-tecelã de oito pernas articuladas com agulhas, teia atrás e quatro olhos dourados
  draw.karma_b = (r, T, col, e, p, fl) => {
    const la = lookA(e, p); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,190,90,.35)'; ctx.lineWidth = 1.6; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cos(a) * r * 2.8, sin(a) * r * 2.8); ctx.stroke(); } for (let k = 1; k < 4; k++) { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = i * TAU / 12, R = r * k * .8 * (1 - (i % 2) * .08); i ? ctx.lineTo(cos(a) * R, sin(a) * R) : ctx.moveTo(cos(a) * R, sin(a) * R); } ctx.stroke(); }
    for (let i = 0; i < 8; i++) { const sx = i < 4 ? -1 : 1, j = i % 4, a = (-.9 + j * .55) , sw = sin(T * 2.2 + i) * .1;
      const hx = sx * r * .55, hy = r * (-.3 + j * .25), kx = hx + sx * r * (1.1 + (j === 1 || j === 2 ? .3 : 0)), ky = hy - r * (.75 - j * .1) + sw * r, tx = kx + sx * r * .5, ty = ky + r * (1.4 + j * .15) + sw * r;
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = r * .15; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : '#a8101e'; ctx.lineWidth = r * .09; ctx.stroke();
      const dx = tx - kx, dy = ty - ky, dl = Math.sqrt(dx * dx + dy * dy); ctx.fillStyle = '#ffcc55'; poly([[tx + dy / dl * r * .06, ty - dx / dl * r * .06], [tx - dy / dl * r * .06, ty + dx / dl * r * .06], [tx + dx / dl * r * .35, ty + dy / dl * r * .35]]); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, r * .55, r * .85, r * 1.05, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : grad(-r * .2, 0, 0, 0, r * .55, r * 1.1, [[0, '#d83a48'], [.6, '#8a0f1c'], [1, '#2a0408']]); glow(col, 16); ctx.fill(); noGlow(); ink(3.5, '#1a0206');
    ctx.fillStyle = '#ffcc55'; poly([[0, r * .1], [r * .22, r * .5], [0, r * .95], [-r * .22, r * .5]]); ctx.fill(); ink(1.8, '#3a0808'); ctx.strokeStyle = '#ffcc55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, r * 1.5); ctx.lineTo(0, r * (2.0 + sin(T * 2) * .1)); ctx.stroke(); ctx.fillStyle = '#fff'; poly([[-4, r * 2.0], [4, r * 2.0], [0, r * 2.4]]); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -r * .4, r * .55, r * .5, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : '#5a0a14'; ctx.fill(); ink(3, '#1a0206');
    eye(-r * .2, -r * .5, r * .14, '#ffcc55', la, blinkK(T, 1)); eye(r * .2, -r * .5, r * .14, '#ffcc55', la, blinkK(T, 1)); eye(-r * .36, -r * .28, r * .09, '#ffcc55', la); eye(r * .36, -r * .28, r * .09, '#ffcc55', la);
    ctx.fillStyle = '#ffe9b0'; for (const sx of [-1, 1]) poly([[sx * r * .1, -r * .12], [sx * r * .2, -r * .12], [sx * r * .12, r * .08]]), ctx.fill();
  };
  // Juiz Carmesim: toga carmim, máscara branca com marca vermelha, martelo e balança flutuando
  draw.karma_c = (r, T, col, e, p, fl) => {
    const k = K(e), sl = k.slam || 0, tilt = sin(T * 1.4) * .22;
    ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.translate(0, -r * .5); for (let i = 0; i < 14; i++) { ctx.save(); ctx.rotate(i * TAU / 14 + T * .15); poly([[-r * .07, -r * 1.15], [0, -r * 1.75], [r * .07, -r * 1.15]]); ctx.fillStyle = 'rgba(255,200,90,.45)'; ctx.fill(); ctx.restore(); } ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    poly([[-r * .62, -r * .35], [r * .62, -r * .35], [r * 1.45, r * 1.6], [-r * 1.45, r * 1.6]]); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .4, 0, r * 1.6, [[0, '#d01a30'], [1, '#4a0610']]); glow(col, 18); ctx.fill(); noGlow(); ink(3.5, '#1a0206');
    poly([[-r * .2, -r * .35], [r * .2, -r * .35], [r * .5, r * 1.6], [-r * .5, r * 1.6]]); ctx.fillStyle = '#12060a'; ctx.fill(); ctx.strokeStyle = '#ffcc55'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#ffcc55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * 1.45, r * 1.6); ctx.lineTo(r * 1.45, r * 1.6); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -r * .62, r * .5, r * .66, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : '#f6f0ea'; ctx.fill(); ink(3, '#1a0206');
    ctx.fillStyle = '#c8101e'; ctx.fillRect(-r * .05, -r * 1.25, r * .1, r * 1.1);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff2a3a'; glow('#ff2a3a', 12); for (const sx of [-1, 1]) { poly([[sx * r * .1, -r * .7], [sx * r * .38, -r * .62], [sx * r * .36, -r * .55], [sx * r * .1, -r * .6]]); ctx.fill(); } noGlow(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#1a0206'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-r * .16, -r * .28); ctx.lineTo(r * .16, -r * .28); ctx.stroke();
    ctx.save(); ctx.translate(r * 1.25, r * .5); ctx.rotate(-1.0 + sl * 1.6); ctx.strokeStyle = '#5a3a14'; ctx.lineWidth = r * .12; ctx.beginPath(); ctx.moveTo(0, r * .9); ctx.lineTo(0, -r * .9); ctx.stroke(); ctx.fillStyle = fl ? '#fff' : '#ffcc55'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * .38, -r * 1.25, r * .76, r * .5, 6) : ctx.rect(-r * .38, -r * 1.25, r * .76, r * .5); ctx.fill(); ink(3, '#3a2a08'); ctx.restore();
    ctx.save(); ctx.translate(-r * 1.55, -r * .9); ctx.rotate(tilt); ctx.strokeStyle = '#ffcc55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * .55, 0); ctx.lineTo(r * .55, 0); ctx.moveTo(0, 0); ctx.lineTo(0, r * .5); ctx.stroke();
    for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * r * .55, 0); ctx.rotate(-tilt); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * .2, r * .38); ctx.moveTo(0, 0); ctx.lineTo(r * .2, r * .38); ctx.stroke(); ctx.beginPath(); ctx.arc(0, r * .38, r * .2, 0, PI); ctx.fillStyle = '#ffcc55'; ctx.fill(); ink(2, '#3a2a08'); ctx.restore(); } ctx.restore();
  };

  // ---------- UNKNOWN ----------
  // Olho do Vazio: globo ocular gigante com veias, íris que brilha, pálpebras e tentáculos ópticos
  draw.unknown = (r, T, col, e, p, fl) => {
    const k = K(e), op = min(k.open === undefined ? 1 : k.open, blinkK(T, 3) > .5 ? 1 : .35), la = lookA(e, p), gz = k.gaze || 0;
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + sin(T * .6 + i) * .15, L = r * (1.9 + (i % 3) * .35); ctx.strokeStyle = '#2a1650'; ctx.lineWidth = r * .15; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cos(a) * r * .9, sin(a) * r * .9); ctx.quadraticCurveTo(cos(a + .5) * L * .7, sin(a + .5) * L * .7, cos(a + sin(T + i) * .3) * L, sin(a + sin(T + i) * .3) * L); ctx.stroke();
      ctx.fillStyle = '#38e0d0'; glow('#38e0d0', 8); circ(cos(a + sin(T + i) * .3) * L, sin(a + sin(T + i) * .3) * L, r * .06); ctx.fill(); noGlow(); }
    ctx.save(); circ(0, 0, r * 1.15); ctx.clip(); ctx.fillStyle = fl ? '#fff' : grad(-r * .3, -r * .3, r * .1, 0, 0, r * 1.2, [[0, '#f4f0ff'], [.8, '#cfc4ee'], [1, '#8a78c0']]); ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    ctx.strokeStyle = 'rgba(190,40,90,.6)'; ctx.lineWidth = 1.8; for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + .2; ctx.beginPath(); ctx.moveTo(cos(a) * r * 1.2, sin(a) * r * 1.2); ctx.quadraticCurveTo(cos(a + .3) * r * .95, sin(a + .3) * r * .95, cos(a + .1) * r * (.78 - (i % 3) * .06), sin(a + .1) * r * (.78 - (i % 3) * .06)); ctx.stroke(); }
    const ix = cos(la) * r * .24, iy = sin(la) * r * .24; ctx.fillStyle = grad(ix, iy, r * .05, ix, iy, r * .62, [[0, '#0a3a50'], [.5, '#38e0d0'], [1, '#0a2a46']]); glow('#38e0d0', 14 + gz * 30); circ(ix, iy, r * .62); ctx.fill(); noGlow(); ink(2.6, '#06182c');
    ctx.strokeStyle = 'rgba(180,255,250,.55)'; ctx.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + T * .2; ctx.beginPath(); ctx.moveTo(ix + cos(a) * r * .2, iy + sin(a) * r * .2); ctx.lineTo(ix + cos(a) * r * .58, iy + sin(a) * r * .58); ctx.stroke(); }
    ctx.fillStyle = '#02020a'; ctx.beginPath(); ctx.ellipse(ix, iy, r * (.13 - gz * .05), r * .42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; circ(ix - r * .17, iy - r * .22, r * .07); ctx.fill();
    ctx.fillStyle = '#2a1650'; const lid = (1 - op) * r * 1.15 + r * .15; ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, lid); ctx.fillRect(-r * 1.3, r * 1.3 - lid, r * 2.6, lid);
    ctx.restore(); circ(0, 0, r * 1.15); ink(4, '#2a1650');
  };
  // Ceifador de Fendas (substitui o Glifo Errante): aracnídeo de vidro negro com seis patas-lâmina, oito olhos escarlates,
  // cauda-ferrão e uma fenda em espiral atrás do corpo. A frente aponta sempre para você; as mandíbulas se abrem quando ele ataca.
  draw.unknown_b = (r, T, col, e, p, fl) => {
    const k = K(e), la = lookA(e, p), al = 1 - .8 * (k.cloak || 0), op = min(1, k.open || 0), F = (c0) => fl ? '#fff' : c0;
    ctx.save(); ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // fenda: brilho + espiral vermelha girando atrás de tudo
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * (.3 + .1 * sin(T * 2)); ctx.drawImage(G.GS('#ff3b5c'), -r * 2.8, -r * 2.8, r * 5.6, r * 5.6); ctx.globalAlpha = al * .5; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2; ctx.rotate(T * .25);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let j = 0; j <= 36; j++) { const q = j / 36, a = q * 5 + i * TAU / 3, d = r * (.6 + q * 1.9); j ? ctx.lineTo(cos(a) * d, sin(a) * d) : ctx.moveTo(cos(a) * d, sin(a) * d); } ctx.stroke(); } ctx.restore();
    ctx.rotate(la);
    // patas: 3 pares, dois segmentos, ponta em lâmina que brilha
    const legs = [];
    for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, row = i >> 1, walk = sin(T * 3.2 + i * 1.3) * .2, bx = r * (.55 - row * .5), by = sd * r * .42,
        t1 = sd * (PI / 2 - .55 + row * .55) + walk * sd, L1 = r * 1.1, jx = bx + cos(t1) * L1, jy = by + sin(t1) * L1, t2 = t1 + sd * (.95 + walk * .6), L2 = r * 1.4, tx = jx + cos(t2) * L2, ty = jy + sin(t2) * L2;
      legs.push([bx, by, jx, jy, tx, ty, t2]); }
    for (const [pass, w, c0] of [[0, r * .24, '#05050f'], [1, r * .15, F('#34185e')], [2, r * .05, F('#ff3b5c')]]) { ctx.strokeStyle = c0; ctx.lineWidth = w; ctx.beginPath(); for (const L of legs) { ctx.moveTo(L[0], L[1]); ctx.lineTo(L[2], L[3]); ctx.lineTo(L[4], L[5]); } ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; for (const L of legs) { ctx.fillStyle = '#ff3b5c'; ctx.drawImage(G.GS('#ff3b5c'), L[4] - r * .3, L[5] - r * .3, r * .6, r * .6); ctx.save(); ctx.translate(L[4], L[5]); ctx.rotate(L[6]); ctx.beginPath(); ctx.moveTo(r * .55, 0); ctx.lineTo(-r * .05, -r * .13); ctx.lineTo(-r * .05, r * .13); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = '#fff'; circ(L[2], L[3], r * .06); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    // abdômen e ferrão
    ctx.beginPath(); ctx.ellipse(-r * 1.05, 0, r * .95, r * .62, 0, 0, TAU); ctx.fillStyle = F(lgrad(0, -r * .6, 0, r * .6, [[0, '#3a1a6a'], [1, '#0a0418']])); ctx.fill(); ink(3.4);
    ctx.strokeStyle = F('#ff3b5c'); ctx.lineWidth = 1.8; ctx.globalAlpha = al * (.5 + .4 * sin(T * 3)); ctx.beginPath(); for (let i = 0; i < 4; i++) { const x = -r * (.5 + i * .35); ctx.moveTo(x, -r * .5 * (1 - i * .12)); ctx.quadraticCurveTo(x - r * .12, 0, x, r * .5 * (1 - i * .12)); } ctx.stroke(); ctx.globalAlpha = al;
    ctx.beginPath(); ctx.moveTo(-r * 1.85, -r * .22); ctx.lineTo(-r * 2.9 - sin(T * 4) * r * .08, 0); ctx.lineTo(-r * 1.85, r * .22); ctx.closePath(); ctx.fillStyle = F('#c9c2e8'); ctx.fill(); ink(3);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff3b5c'; ctx.drawImage(G.GS('#ff3b5c'), -r * 3.05, -r * .25, r * .5, r * .5); circ(-r * 2.8, 0, r * .07); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    // carapaça / cabeça
    poly([[r * 1.05, 0], [r * .62, -r * .62], [-r * .15, -r * .72], [-r * .55, -r * .32], [-r * .55, r * .32], [-r * .15, r * .72], [r * .62, r * .62]]); ctx.fillStyle = F(lgrad(0, -r * .7, 0, r * .7, [[0, '#4a2486'], [.55, '#1c0c38'], [1, '#0a0418']])); ctx.fill(); ink(4);
    ctx.strokeStyle = F('rgba(255,59,92,.7)'); ctx.lineWidth = 1.6; poly([[r * .98, 0], [r * .58, -r * .56], [-r * .12, -r * .65], [-r * .48, -r * .28], [-r * .48, r * .28], [-r * .12, r * .65], [r * .58, r * .56]]); ctx.stroke();
    // rachaduras que pulsam
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff6a84'; ctx.lineWidth = 2; ctx.globalAlpha = al * (.55 + .4 * sin(T * 4)); ctx.beginPath(); ctx.moveTo(-r * .45, -r * .1); ctx.lineTo(-r * .2, -r * .22); ctx.lineTo(0, -r * .05); ctx.lineTo(r * .2, -r * .18); ctx.moveTo(-r * .4, r * .15); ctx.lineTo(-r * .15, r * .3); ctx.lineTo(r * .05, r * .12); ctx.stroke(); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'source-over';
    // mandíbulas: abrem quando ele ataca
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .95, sd * r * .2); ctx.quadraticCurveTo(r * 1.7, sd * (r * .5 + op * r * .5), r * (1.95 + op * .2), sd * (r * .12 + op * r * .55)); ctx.quadraticCurveTo(r * 1.4, sd * (r * .3 + op * r * .2), r * 1.0, sd * r * .02); ctx.closePath(); ctx.fillStyle = F('#e8e0ff'); ctx.fill(); ink(2.6); ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(r * (1.95 + op * .2), sd * (r * .12 + op * r * .55), r * .05, 0, TAU); ctx.fill(); }
    // oito olhos escarlates
    const eyes = [[.62, -.2, .13], [.62, .2, .13], [.42, -.38, .09], [.42, .38, .09], [.2, -.2, .075], [.2, .2, .075], [.05, -.36, .06], [.05, .36, .06]];
    for (const [x, y, q] of eyes) { const bl = blinkK(T, x * 9 + y * 5); ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.ellipse(r * x, r * y, r * q * 1.3, r * q * 1.3 * bl, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff3b5c'; ctx.drawImage(G.GS('#ff3b5c'), r * x - r * q * 2.4, r * y - r * q * 2.4, r * q * 4.8, r * q * 4.8); ctx.beginPath(); ctx.ellipse(r * x, r * y, r * q, r * q * bl, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.ellipse(r * x + r * q * .2, r * y, r * q * .22, r * q * .85 * bl, 0, 0, TAU); ctx.fill(); }
    // estilhaços de vidro orbitando
    ctx.rotate(-la); for (let i = 0; i < 5; i++) { const a = T * .7 + i * TAU / 5, d = r * (2.35 + .2 * sin(T * 2 + i)); ctx.save(); ctx.translate(cos(a) * d, sin(a) * d); ctx.rotate(a * 2 + T); poly([[r * .2, 0], [-r * .08, -r * .1], [-r * .12, r * .1]]); ctx.fillStyle = i % 2 ? '#ff3b5c' : '#a8fff2'; ctx.fill(); ctx.restore(); }
    ctx.restore();
  };

  // Estática: nuvem de ruído de TV com barras de cor, falhas horizontais e rosto de pixels
  const hash = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
  draw.unknown_c = (r, T, col, e, p, fl) => {
    const k = K(e), al = 1 - .86 * (k.cloak || 0), fr = Math.floor(T * 14), N = 7, cs = r * .17; ctx.save(); ctx.globalAlpha = al;
    ctx.fillStyle = grad(0, 0, r * .3, 0, 0, r * 2.2, [[0, 'rgba(230,255,251,.22)'], [1, 'rgba(230,255,251,0)']]); circ(0, 0, r * 2.2); ctx.fill();
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const d = Math.sqrt(i * i + j * j) + (hash(i, j, 3) - .5) * 2.4 + Math.sin(T * 1.7 + i * .7) * .4; if (d > N - .4) continue; const h = hash(i, j, fr), v = h < .12 ? 0 : h < .3 ? 70 : h < .7 ? 150 + h * 80 : 245;
      ctx.fillStyle = fl ? '#fff' : (h > .93 ? '#38e0d0' : h > .88 ? '#ff3b5c' : `rgb(${v | 0},${(v * 1.02) | 0},${(v * 1.02) | 0})`); ctx.fillRect(i * cs - cs / 2, j * cs - cs / 2, cs + .6, cs + .6); }
    const bars = ['#fff', '#ffee33', '#18e0ff', '#3dff8a', '#ff3bd0', '#ff3b3b', '#3b5bff']; bars.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-r * .98 + i * r * 1.96 / 7, -r * 1.12, r * 1.96 / 7 + .5, r * .26); });
    for (let i = 0; i < 3; i++) { const y = -r + hash(fr, i, 9) * r * 2, w = r * (.8 + hash(fr, i, 4) * 1.2), x = (hash(fr, i, 5) - .5) * r * 1.2; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x - w / 2, y, w, 3 + hash(fr, i, 8) * 5); }
    ctx.fillStyle = '#05050f'; for (const sx of [-1, 1]) ctx.fillRect(sx * r * .38 - r * .17, -r * .18, r * .34, r * .3); ctx.fillStyle = '#e6fffb'; for (const sx of [-1, 1]) { const px = sx * r * .38 + cos(lookA(e, p)) * r * .06; ctx.fillRect(px - r * .05, -r * .1, r * .1, r * .14); }
    ctx.strokeStyle = '#05050f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-r * .3, r * .42); for (let i = 1; i <= 6; i++) ctx.lineTo(-r * .3 + i * r * .1, r * .42 + (i % 2 ? 1 : -1) * r * .06); ctx.stroke();
    ctx.fillStyle = 'rgba(5,5,15,.22)'; for (let y = -r * 1.2; y < r * 1.2; y += 6) ctx.fillRect(-r * 1.3, y, r * 2.6, 2);
    ctx.restore();
  };

  // ======================================================================
  //                       ATAQUES DE CADA CHEFÃO
  //   Cada um tem um conjunto próprio; a fase 2 (< 66% de vida) e a fase 3 (< 33%) acrescentam ou intensificam.
  // ======================================================================
  const alive = e => !e.dead && S().bossE === e;
  // investida em linha reta: aviso de 0,75s, corrida de 0,5s deixando rastro, e repete n vezes
  function startDash(e, c, n, len = 420) { const a = ang2(e, c.p); c.k.ch = { t: 0, a, z: 0, n }; warnBox(e, a, len, e.r * 1.4, .75); }
  function runDash(e, c, dt, sp, trailCol, trailDmg = 12) {
    const d = c.k.ch; if (!d) return false; d.t += dt;
    if (d.t < .75) return true;
    if (d.t < 1.25) { e.x += cos(d.a) * sp * dt; e.y += sin(d.a) * sp * dt; d.z -= dt; if (d.z <= 0) { d.z = .1; G.tzone(e.x, e.y, 34, .5, trailDmg, trailCol); } return true; }
    if (d.n > 1) { startDash(e, c, d.n - 1); return true; } c.k.ch = null; return false;
  }
  const bmNow = () => S().bm || 1;
  const ghostAt = (x, y, life, col, rr) => S().eff.push({ t: 0, life, draw(q) { ctx.save(); ctx.globalAlpha = .55 * (1 - q.t / life) * (.6 + .4 * abs(sin(q.t * 18))); ctx.strokeStyle = col; ctx.lineWidth = 3; glow(col, 12); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke(); poly([[x, y - rr * .7], [x + rr * .6, y + rr * .5], [x - rr * .6, y + rr * .5]]); ctx.stroke(); ctx.restore(); } });

  // ---------- MY CLEMENTIS ----------
  // Soberana Sináptica: pulsos em anel com brecha + neurônios-torreta que cercam você
  wrapAI('clementis', (e, dt, c) => {
    const { p, phz, col } = c;
    if (c.tk('pulse', 3.4)) { const n = [20, 22, 26][phz - 1], ga = ang2(e, p) + rnd(-.9, .9); gapRing(e.x, e.y, n, 160, 10, col, ga, .34, 7, 7);
      if (phz >= 2) G.later(.45, () => { if (alive(e)) gapRing(e.x, e.y, n, 205, 10, '#ffd1ec', ga + rnd(-.7, .7), .34, 7, 7); }); }
    if (c.tk('neurons', 9.5, 3)) { const n = [4, 5, 6][phz - 1], bm = bmNow(), a0 = rnd(0, TAU);
      for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n, x = p.x + cos(a) * 250, y = p.y + sin(a) * 250;
        S().eff.push({ t: 0, life: 5.4, nt: .5, upd(q, d) { if (!alive(e)) { q.t = 99; return; } if (q.t < 1) return; q.nt -= d; if (q.nt <= 0) { q.nt = .95; const pp = S().p; shotD(x, y, Math.atan2(pp.y - y, pp.x - x), 210, 9 * bm, '#ff9bd0', 7, 4); } },
          draw(q) { const on = q.t >= 1; ctx.save(); ctx.globalAlpha = on ? .8 : .4 + .4 * abs(sin(q.t * 14)); ctx.strokeStyle = '#ff9bd0'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -q.t * 30; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
            ctx.fillStyle = on ? grad(x, y, 2, x, y, 16, [[0, '#fff'], [1, '#ff4fa8']]) : 'rgba(255,79,168,.4)'; glow('#ff4fa8', on ? 14 : 0); circ(x, y, on ? 14 : 10); ctx.fill(); noGlow(); ink(2.5); ctx.restore(); } }); } }
    if (phz >= 3 && c.tk('storm', 7.5)) for (let i = 0; i < 3; i++) G.eshotH(e.x, e.y, ang2(e, p) + (i - 1) * .7, 110, 12, '#ff9bd0', 10, 5.5, 1.3);
    return .55;
  });
  // Clematis Eterna: sementes que desabrocham em pétalas, raízes em anéis concêntricos e trepadeira em espiral
  wrapAI('clementis_b', (e, dt, c) => {
    const { p, phz, k, col } = c;
    const seed = (b, d) => { b.bt += d; if (b.bt >= .9 && !b.done) { b.done = 1; b.life = 0; G.burst(b.x, b.y, '#ff8fd0', 10, 150, .4, 3); for (let j = 0; j < 5; j++) shotD(b.x, b.y, b.a + (j - 2) * .42, 175, b.dmg, '#ff8fd0', 6, 4.5); } };
    if (c.tk('bloom', 5.4)) { const n = [6, 8, 10][phz - 1], a0 = rnd(0, TAU); for (let i = 0; i < n; i++) shot(e.x, e.y, a0 + i * TAU / n, 120, 8, '#ffd1ec', 9, 3, seed); }
    if (c.tk('roots', 8.6, 4)) { [[330, 8, 50], [210, 8, 52], [60, 8, 56]].forEach(([R, n, zr], ri) => { const off = rnd(0, TAU); for (let i = 0; i < n; i++) G.tzone(p.x + cos(off + i * TAU / n) * R, p.y + sin(off + i * TAU / n) * R, zr, 1 + ri * .5, 22, col); }); }
    if (phz >= 2) {
      if (k.vn > 0) { k.vn -= dt; k.vt -= dt; if (k.vt <= 0) { k.vt = .09; k.va += .21 * (k.rev && k.vn < 1.2 ? -1 : 1); const arms = phz >= 3 ? 3 : 2; for (let i = 0; i < arms; i++) shot(e.x, e.y, k.va + i * TAU / arms, 145, 8, col, 6, 6); } }
      else if (c.tk('vine', 10)) { k.vn = 2.6; k.vt = 0; k.va = rnd(0, TAU); k.rev = phz >= 3; }
    }
    return .8;
  });
  // Axônio Desperto: raio sináptico com pulsos ao longo da linha, dendritos que se ramificam e investida
  wrapAI('clementis_c', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (runDash(e, c, dt, 640, '#ff2e88')) return 0;
    if (k.hold > 0) { k.hold -= dt; return .1; }
    if (c.tk('axon', 4.4)) { const a = ang2(e, p), ox = e.x, oy = e.y; G.beamAttack(ox, oy, a, .85, col, 40, 22); k.hold = .85;
      for (let i = 0; i < 5; i++) G.later(.85 + .11 * i, () => { if (alive(e)) shot(ox, oy, a, 400, 11, '#9ffcff', 7, 3); }); }
    if (c.tk('dend', 7)) { const a0 = ang2(e, p), split = (b, d) => { b.bt += d; if (b.bt >= .7 && !b.done) { b.done = 1; b.life = 0; for (const sg of [-1, 1]) shotD(b.x, b.y, b.a + sg * .55, 205, b.dmg, '#ffd1ec', 6, 3); } };
      for (let i = 0; i < 5; i++) shot(e.x, e.y, a0 + (i - 2) * .3, 190, 10, '#d048b8', 7, 3, split); }
    if (phz >= 2 && c.tk('dash', 9.5, 5) && hyp(e.x - p.x, e.y - p.y) > 140) { startDash(e, c, phz >= 3 ? 2 : 1); return 0; }
    return 1;
  });

  // ---------- BLINK GONE ----------
  // Prisma Glitch: tiros-prisma que se partem em RGB, teleporte deixando um clone que explode e chuva de estilhaços
  wrapAI('blinkgone', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.tp) { k.tp.t -= dt; if (k.tp.t > 0) return 0;
      const ox = e.x, oy = e.y; ghostAt(ox, oy, 1.6, '#ff2e88', e.r); G.later(1.6, () => { G.ering(ox, oy, 14, 190, 11, '#ff2e88', rnd(0, 6)); G.tzone(ox, oy, 90, .01, 22, '#ff2e88'); G.burst(ox, oy, '#ff2e88', 24, 260, .5, 4); });
      e.x = k.tp.x; e.y = k.tp.y; k.tp = null; G.burst(e.x, e.y, col, 30, 280, .6, 4); shake(.2); const a0 = ang2(e, p); for (let i = -2; i <= 2; i++) shot(e.x, e.y, a0 + i * .2, 250, 11, '#fff', 7); return 0; }
    const prism = (b, d) => { b.bt += d; if (b.bt >= .7 && !b.done) { b.done = 1; b.life = 0; ['#ff2a4a', '#2aff8a', '#2a8aff'].forEach((cl, j) => shotD(b.x, b.y, b.a + (j - 1) * .4, 260, b.dmg, cl, 6, 3)); } };
    if (c.tk('prism', 2.8)) { const a = ang2(e, p), n = phz; for (let i = 0; i < n; i++) shot(e.x, e.y, a + (i - (n - 1) / 2) * .28, 230, 10, '#ffffff', 9, 3.5, prism); }
    if (c.tk('tele', 8, 5)) { const [x, y] = around(p, 140, 200); G.tzone(x, y, 90, .9, 26, col); k.tp = { x, y, t: .9 }; return 0; }
    if (phz >= 3 && c.tk('shards', 6)) for (let i = 0; i < 12; i++) shot(e.x, e.y, rnd(0, TAU), rnd(140, 220), 8, '#18e0ff', 5, 4, (b, d) => { b.bt += d; if (!b.z && b.bt > .45) { b.z = 1; setV(b, b.a + (Math.random() < .5 ? -1 : 1) * .9, b.sp); } });
    return .9;
  });
  // Varredura Zero: linha de varredura que cruza a tela, mira em cruz e parede de dados com brecha
  wrapAI('blinkgone_b', (e, dt, c) => {
    const { p, phz, col } = c, Wd = G.W(), Hd = G.H();
    if (c.tk('scan', 9)) { const horiz = Math.random() < .5, dir = Math.random() < .5 ? 1 : -1, ctr = horiz ? p.y : p.x, half = (horiz ? Hd : Wd) * .62; sweepLine(horiz, ctr - dir * half, ctr + dir * half, .95, 230, 30, 26, col);
      if (phz >= 3) G.later(1.4, () => { if (alive(e)) sweepLine(!horiz, (horiz ? S().p.x : S().p.y) - half * dir, (horiz ? S().p.x : S().p.y) + half * dir, .95, 230, 30, 26, '#3dffb0'); }); }
    if (c.tk('grid', 7.5, 4)) { const n = phz >= 2 ? 2 : 1; for (let i = 0; i < n; i++) { const [bx, by] = i ? around(p, 160, 240) : [p.x, p.y], d = 1.1 + i * .4; G.beamAttack(bx - 750, by, 0, d, '#3dffb0', 34, 22); G.beamAttack(bx, by - 750, PI / 2, d, '#3dffb0', 34, 22); } }
    if (phz >= 2 && c.tk('data', 8.5)) { const dir = (phz >= 3 && Math.random() < .5) ? 0 : PI / 2, px = -sin(dir), py = cos(dir), gap = Math.floor(rnd(-4, 5)), x0 = p.x - cos(dir) * 540, y0 = p.y - sin(dir) * 540;
      for (let i = -8; i <= 8; i++) if (abs(i - gap) > 1) shot(x0 + px * i * 56, y0 + py * i * 56, dir, 210, 10, '#3dffb0', 7, 6); }
    return .8;
  });
  // Sinal Fantasma: ecos (o mesmo ataque repete do lugar onde ele estava), investida RGB e estática de fase
  wrapAI('blinkgone_c', (e, dt, c) => {
    const { p, phz, col } = c;
    if (runDash(e, c, dt, 640, '#ff2e88')) return 0;
    if (c.tk('echo', 5)) { const ox = e.x, oy = e.y, cl = ['#ff2e88', '#3dffb0', '#18e0ff'], fan = (x, y, tgt) => { const a = Math.atan2(tgt.y - y, tgt.x - x); for (let i = -2; i <= 2; i++) shot(x, y, a + i * .22, 225, 10, cl[(i + 2) % 3], 7, 4); };
      fan(ox, oy, p); const times = phz >= 3 ? [1.1, 2.2] : [1.1]; times.forEach(t => { ghostAt(ox, oy, t, '#ff2e88', e.r); G.later(t, () => { if (alive(e)) fan(ox, oy, S().p); }); }); }
    if (c.tk('dash', 8, 5) && hyp(e.x - p.x, e.y - p.y) > 140) { startDash(e, c, 1); return 0; }
    if (phz >= 2 && c.tk('static', 6.5)) for (let i = 0; i < 6; i++) { const [x, y] = around(p, 40, 230); G.tzone(x, y, 48, .7 + i * .12, 20, '#ff2e88'); }
    return 1;
  });

  // ---------- BLACK SORROW ----------
  // Lágrima Eterna: maré que puxa você, choro (gotas sobre você) e bolha de mercúrio que racha em gotículas
  wrapAI('blacksorrow', (e, dt, c) => {
    const { p, phz, k } = c;
    if (k.pull > 0) { k.pull -= dt; k.pt -= dt; const d = hyp(e.x - p.x, e.y - p.y) || 1; if (d > 90) { p.x += (e.x - p.x) / d * 170 * dt; p.y += (e.y - p.y) / d * 170 * dt; }
      if (k.pt <= 0) { k.pt = .35; for (let i = 0; i < 3; i++) shot(e.x, e.y, rnd(0, TAU), 120, 9, '#ffffff', 8, 5); }
      if (k.pull <= 0) { G.ering(e.x, e.y, phz >= 2 ? 26 : 22, 185, 12, '#ffffff', rnd(0, 6)); shake(.25); } return .3; }
    if (c.tk('tide', 7.5, 4)) { k.pull = 1.6; k.pt = 0; }
    if (c.tk('cry', 3.2)) { const n = [3, 5, 7][phz - 1]; for (let i = 0; i < n; i++) { const [x, y] = i ? around(p, 20, 240) : [p.x, p.y]; G.tzone(x, y, 38, .85 + i * .1, 20, '#c9d8f0'); } }
    if (phz >= 2 && c.tk('merc', 6.5)) { const merc = (b, d) => { if (b.life <= d && !b.done) { b.done = 1; G.burst(b.x, b.y, '#cfe0ff', 14, 200, .4, 3); for (let i = 0; i < 8; i++) shotD(b.x, b.y, b.a + i * TAU / 8, 150, b.dmg * .6, '#cfe0ff', 6, 3.5); } }; shot(e.x, e.y, ang2(e, p), 95, 16, '#dfe6f2', 17, 3.4, merc); }
    return .75;
  });
  // Anel do Lamento: escudo de anéis que orbita e é arremessado, círculo que se fecha ao seu redor e vazio persistente
  wrapAI('blacksorrow_b', (e, dt, c) => {
    const { p, phz } = c;
    if (c.tk('crown', 8, 3)) { const rings = phz >= 2 ? 2 : 1, aim = phz >= 3;
      for (let rg = 0; rg < rings; rg++) { const n = [16, 20, 24][phz - 1], R = e.r * (2.05 + rg * .5), w = (rg ? -1 : 1) * 1.6, a0 = rnd(0, TAU), hold = 2.0 + rg * .3;
        for (let i = 0; i < n; i++) shot(e.x, e.y, 0, 0, 10, '#ffffff', 8, hold + 4.5, (b, d) => { b.bt += d; if (b.bt < hold) { const a = a0 + i * TAU / n + w * b.bt; b.x = e.x + cos(a) * R; b.y = e.y + sin(a) * R; b.vx = b.vy = 0; } else if (!b.fl) { b.fl = 1; const P = S().p; setV(b, aim ? Math.atan2(P.y - b.y, P.x - b.x) : Math.atan2(b.y - e.y, b.x - e.x), 235); } }); } }
    if (c.tk('sentence', 8.8, 5)) { const ring = (R) => { const ga = rnd(0, TAU), px = p.x, py = p.y; for (let i = 0; i < 20; i++) { const a = i * TAU / 20; if (abs(wrapA(a - ga)) > .2) shot(px + cos(a) * R, py + sin(a) * R, a + PI, 125, 10, '#e9edf5', 8, 5); } }; ring(380); if (phz >= 3) G.later(.9, () => { if (alive(e)) ring(470); }); }
    if (c.tk('void', 7)) { lingering(p.x, p.y, 130, 1.3, 3.2, .55, 9, '#6a7cc0'); if (phz >= 2) { const [x, y] = around(p, 150, 260); lingering(x, y, 110, 1.7, 3, .55, 9, '#6a7cc0'); } }
    return .7;
  });
  // Gota Primordial: salta sobre você e espalha poças, chuva de gotas e gotas que retomam a mira
  wrapAI('blacksorrow_c', (e, dt, c) => {
    const { p, phz, k } = c;
    if (k.leap) { k.leap.t -= dt; if (k.leap.t > 0) return 0; const L = k.leap; e.x = L.x; e.y = L.y; G.ering(e.x, e.y, 18, 190, 12, '#9fb4d6', rnd(0, 6)); G.burst(e.x, e.y, '#9fb4d6', 30, 280, .6, 4); shake(.3);
      for (let i = 0; i < 6; i++) G.tzone(e.x + cos(i * TAU / 6) * 150, e.y + sin(i * TAU / 6) * 150, 40, .5 + i * .06, 16, '#9fb4d6');
      k.leap = null; if (L.n > 1) { G.tzone(p.x, p.y, 100, .75, 30, '#9fb4d6'); k.leap = { x: p.x, y: p.y, t: .75, n: L.n - 1 }; } return 0; }
    if (c.tk('leap', 5.5, 3)) { G.tzone(p.x, p.y, 110, 1, 30, '#9fb4d6'); k.leap = { x: p.x, y: p.y, t: 1, n: phz >= 3 ? 2 : 1 }; return 0; }
    if (c.tk('rain', 4)) for (let i = 0; i < 7; i++) { const [x, y] = around(p, 30, 280); G.tzone(x, y, 34, .8 + i * .1, 16, '#c9d8f0'); }
    if (phz >= 2 && c.tk('twin', 5.5)) { const a = ang2(e, p); for (let i = -1; i <= 1; i++) shot(e.x, e.y, a + i * .4, 110, 11, '#7fd0ff', 8, 4, (b, d) => { b.bt += d; if (!b.z && b.bt >= .8) { b.z = 1; const P = S().p; setV(b, Math.atan2(P.y - b.y, P.x - b.x), 310); } }); }
    return .7;
  });

  // ---------- RULER OF MY HEART ----------
  // Imperatriz Lunar: ondas em forma de crescente, eclipse sobre você e fitas de luz que ondulam
  wrapAI('ruler', (e, dt, c) => {
    const { p, phz, k, col } = c;
    const crescent = (a, n = 9) => { const px = -sin(a), py = cos(a), h = (n - 1) / 2; for (let i = -h; i <= h; i++) { const lat = i * 28, fw = -(i * i) * 3.6; shot(e.x + cos(a) * (e.r + fw) + px * lat, e.y + sin(a) * (e.r + fw) + py * lat, a, 190, 10, '#fff2d1', 7, 6); } };
    if (c.tk('moon', 3.6)) { const a = ang2(e, p); if (phz >= 3) { crescent(a - .35); crescent(a); crescent(a + .35); } else { crescent(a); if (phz >= 2) G.later(.55, () => { if (alive(e)) crescent(ang2(e, S().p)); }); } }
    if (c.tk('eclipse', 8, 4)) { G.tzone(p.x, p.y, 115, 1.5, 28, '#e8dcc0'); for (let i = 0; i < 3; i++) { const [x, y] = around(p, 140, 230); G.tzone(x, y, 60, 1.2 + i * .1, 22, '#ffe9a8', true); } }
    if (phz >= 2) {
      if (k.rb > 0) { k.rb -= dt; k.rt -= dt; if (k.rt <= 0) { k.rt = .08; k.ra += .24; const arms = phz >= 3 ? 3 : 2; for (let i = 0; i < arms; i++) { const a0 = k.ra + i * TAU / arms, ph = i * 1.7; shot(e.x, e.y, a0, 160, 9, '#e8dcc0', 6, 5, (b, d) => { b.bt += d; setV(b, a0 + sin(b.bt * 5 + ph) * .45, 160); }); } } }
      else if (c.tk('ribbon', 9.5)) { k.rb = 2.4; k.rt = 0; k.ra = rnd(0, TAU); }
    }
    return .8;
  });
  // Coração de Osso: batimentos em onda de choque, costelas que se fecham e coágulos teleguiados; na fase final, infarto
  wrapAI('ruler_b', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.inf > 0) { k.inf -= dt; if (k.inf <= 0) { for (let i = 0; i < 3; i++) G.later(i * .35, () => { if (alive(e)) G.shockRing(e.x, e.y, i % 2 ? '#ffffff' : col, e.r * .8); }); shake(.35); } return 0; }
    if (c.tk('beat', 3.6)) { G.shockRing(e.x, e.y, col, e.r * .8); G.later(.3, () => { if (alive(e)) G.shockRing(e.x, e.y, '#ffffff', e.r * .8); }); }
    if (c.tk('ribs', 7.5, 4)) { const g = Math.floor(rnd(-3, 3.99)), vert = phz >= 3, px0 = p.x, py0 = p.y;
      for (let i = -4; i <= 4; i++) { if (i === g || i === g + 1) continue; shot(px0 - 440, py0 + i * 46, 0, 175, 10, '#f1e6cc', 9, 6); shot(px0 + 440, py0 + i * 46, PI, 175, 10, '#f1e6cc', 9, 6); }
      if (vert) G.later(.8, () => { if (!alive(e)) return; for (let i = -4; i <= 4; i++) { if (i === -g || i === -g + 1) continue; shot(px0 + i * 46, py0 - 440, PI / 2, 175, 10, '#f1e6cc', 9, 6); shot(px0 + i * 46, py0 + 440, -PI / 2, 175, 10, '#f1e6cc', 9, 6); } }); }
    if (phz >= 2 && c.tk('clots', 8)) { const n = phz >= 3 ? 3 : 2, a = ang2(e, p); for (let i = 0; i < n; i++) G.eshotH(e.x, e.y, a + (i - (n - 1) / 2) * .9, 95, 14, '#ff4a2a', 14, 6.5, 1.3); }
    if (phz >= 3 && c.tk('infarct', 12, 8)) k.inf = 1.2;
    return .8;
  });
  // Ceifadora Crescente: foices em órbita, ceifada em cone, eclipse e corte dimensional
  wrapAI('ruler_c', (e, dt, c) => {
    const { p, phz, k, col } = c;
    k.ang = (k.ang || 0) + dt * (phz >= 3 ? 2.6 : 1.9);
    for (let i = 0; i < 3; i++) { const a = k.ang + i * TAU / 3, bx = e.x + cos(a) * e.r * 2.1, by = e.y + sin(a) * e.r * 2.1; if (G.vuln() && hyp(bx - p.x, by - p.y) < 26 + p.r) G.dmgPlayer(13 * bmNow()); }
    if (k.tp) { k.tp.t -= dt; if (k.tp.t > 0) return 0; e.x = k.tp.x; e.y = k.tp.y; k.tp = null; G.burst(e.x, e.y, col, 30, 280, .6, 4); shake(.25); const a = ang2(e, p); G.beamAttack(e.x, e.y, a + .5, .8, col, 34, 22); G.beamAttack(e.x, e.y, a - .5, .8, col, 34, 22); k.hold = .8; }
    if (k.hold > 0) { k.hold -= dt; return 0; }
    if (c.tk('reap', 4.6)) { const a = ang2(e, p), ox = e.x, oy = e.y; sector(e, a, .85, 235, .9, 26, '#fff2d1'); k.hold = 1.0;
      G.later(.9, () => { if (alive(e)) for (let i = -3; i <= 3; i++) shot(ox, oy, a + i * .2, 270, 10, '#fff2d1', 7, 3.5); }); }
    if (c.tk('eclipse', 9, 5)) for (let i = 0; i < 3; i++) { const [x, y] = i ? around(p, 120, 200) : [p.x, p.y]; G.tzone(x, y, 100, 1.4, 26, '#fff2d1'); }
    if (phz >= 2 && c.tk('cut', 9.5, 6)) { const a = rnd(0, TAU), x = p.x + cos(a) * 130, y = p.y + sin(a) * 130; G.tzone(x, y, 80, .9, 22, col); k.tp = { x, y, t: .9 }; return 0; }
    return 1;
  });

  // ---------- CURE ----------
  // Nave-Mãe: pilares de luz, raio trator que puxa e queima, drones e (fase final) esquadrão em V
  wrapAI('cure', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.tr) { const T = k.tr; T.t += dt; k.beam = min(1, T.t / .6); if (T.t > .6) { const da = wrapA(ang2(e, p) - T.a); T.a += max(-.8 * dt, min(.8 * dt, da)); } k.bd = T.a;
      if (T.t > .6) { const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1, off = abs(wrapA(Math.atan2(dy, dx) - T.a)); if (off < .38 && d < 700) { if (d > 100) { p.x -= dx / d * 120 * dt; p.y -= dy / d * 120 * dt; } T.dt -= dt; if (T.dt <= 0 && G.vuln()) { T.dt = .55; G.dmgPlayer(11 * bmNow()); } } }
      if (T.t > 3.2) { k.tr = null; k.beam = 0; } return 0; }
    if (c.tk('pillars', 3.6)) { const n = [4, 5, 6][phz - 1]; for (let i = 0; i < n; i++) { const [x, y] = i ? around(p, 40, 230) : [p.x, p.y]; G.tzone(x, y, 60, 1, 24, col, true); } }
    if (c.tk('tractor', 9, 5)) { k.tr = { t: 0, a: ang2(e, p), dt: .2 }; return 0; }
    if (c.tk('drones', 13, 6)) for (let i = 0; i < (phz >= 2 ? 3 : 2); i++) G.minion('shooter', e.x + rnd(-100, 100), e.y + rnd(-100, 100));
    if (phz >= 3 && c.tk('squad', 7)) { const a = rnd(0, TAU), dx = cos(a), dy = sin(a), lx = p.x - dx * 620, ly = p.y - dy * 620; for (let i = -3; i <= 3; i++) shot(lx - dx * abs(i) * 40 - dy * i * 40, ly - dy * abs(i) * 40 + dx * i * 40, a, 285, 11, '#c8f4ff', 8, 5); }
    return .6;
  });
  // Farol da Névoa: feixes giratórios (1, 2 e 3 conforme a fase), anel de pilares com brecha e clarão
  wrapAI('cure_b', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.lp !== phz) { k.lp = phz; k.on = 0; if (k.dir === undefined) k.dir = 1; k.th = k.th === undefined ? rnd(0, TAU) : k.th; }
    k.nb = phz; k.on = min(1, k.on + dt / .9); if (phz >= 3) { k.fl = (k.fl || 0) + dt; if (k.fl > 5) { k.fl = 0; k.dir = -k.dir; } }
    k.th += dt * [.62, .8, .95][phz - 1] * k.dir;
    if (k.on >= 1) for (let i = 0; i < phz; i++) { const th = k.th + i * TAU / phz, dx = p.x - e.x, dy = p.y - e.y, along = dx * cos(th) + dy * sin(th), perp = abs(-dx * sin(th) + dy * cos(th)); if (G.vuln() && along > 0 && along < 780 && perp < 10 + along * .038 + p.r * .5) G.dmgPlayer(14 * bmNow()); }
    if (c.tk('fog', 6)) { const gap = Math.floor(rnd(0, 6)), off = rnd(0, TAU); for (let i = 0; i < 6; i++) if (i !== gap) G.tzone(p.x + cos(off + i * PI / 3) * 170, p.y + sin(off + i * PI / 3) * 170, 56, 1.2, 22, col, true); }
    if (phz >= 2 && c.tk('flash', 10, 6)) { const s = c.s; s.fl = { col: '#ffffff', t: .35, max: .35 }; for (let i = 0; i < 5; i++) { const [x, y] = around(p, 30, 250); G.tzone(x, y, 58, .9 + i * .05, 22, '#ffffff', true); } }
    return .6;
  });
  // Serafim Cinzento: penas que caem balançando, anel de pilares em sequência, juízo (3 feixes) e asas (leque de feixes)
  wrapAI('cure_c', (e, dt, c) => {
    const { p, phz, col } = c, Hd = G.H();
    if (c.tk('feathers', .42)) for (let i = 0; i < 2; i++) { const ph = rnd(0, 6); shot(p.x + rnd(-400, 400), p.y - Hd * .6 - rnd(0, 100), PI / 2, 220, 9, '#d5f6ff', 6, 4.6, (b, d) => { b.bt += d; setV(b, PI / 2 + sin(b.bt * 4 + ph) * .5, 220); }); }
    if (c.tk('halo', 7, 3)) { const n = phz >= 3 ? 8 : 6, off = rnd(0, TAU), dir = Math.random() < .5 ? 1 : -1; for (let i = 0; i < n; i++) G.tzone(p.x + cos(off + dir * i * TAU / n) * 150, p.y + sin(off + dir * i * TAU / n) * 150, 52, 1 + i * .2, 22, col, true); }
    if (phz >= 2 && c.tk('judge', 9.5, 5)) { const a = ang2(e, p); for (let i = -1; i <= 1; i++) G.beamAttack(e.x, e.y, a + i * .5, 1, '#d5f6ff', 34, 22); }
    if (phz >= 3 && c.tk('wings', 11, 7)) { const a = ang2(e, p); for (let i = -2; i <= 2; i++) G.beamAttack(e.x, e.y, a + i * .45, 1.25, '#ffffff', 30, 22); }
    return .9;
  });

  // ---------- KARMA ----------
  // Roda do Retorno: anéis-bumerangue que voltam, zonas de retribuição que devolvem golpes e rolagem de ida e volta
  wrapAI('karma', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.roll) { const R = k.roll; R.t += dt; k.rot = (k.rot || 0) + dt * 9;
      if (R.t < .85) return 0;
      if (R.t < 1.75) { e.x += cos(R.a) * 520 * dt; e.y += sin(R.a) * 520 * dt; R.z -= dt; if (R.z <= 0) { R.z = .1; G.tzone(e.x, e.y, 32, .5, 12, '#ff8a3c'); } return 0; }
      if (R.t < 2.45) { const u = (R.t - 1.75) / .7, ex = R.ex === undefined ? (R.ex = e.x) : R.ex, ey = R.ey === undefined ? (R.ey = e.y) : R.ey; e.x = ex + (R.fx - ex) * u; e.y = ey + (R.fy - ey) * u; return 0; }
      k.roll = null; }
    k.rot = (k.rot || 0) + dt * .9;
    if (c.tk('boom', 4)) { const rings = phz >= 3 ? 2 : 1;
      for (let rg = 0; rg < rings; rg++) G.later(rg * .5, () => { if (!alive(e)) return; const n = [12, 14, 16][phz - 1], a0 = rnd(0, TAU); for (let i = 0; i < n; i++) shot(e.x, e.y, a0 + i * TAU / n, 220, 11, '#ffd27a', 8, 6, (b, d) => { b.bt += d; if (b.bt >= .95) { if (!b.rt) { b.rt = 1; b.col = '#ff4757'; } setV(b, Math.atan2(e.y - b.y, e.x - b.x), 250); if (hyp(e.x - b.x, e.y - b.y) < 30) b.life = 0; } }); }); }
    if (c.tk('retri', 7, 4)) { for (let i = 0; i < 4; i++) { const [x, y] = i ? around(p, 60, 190) : [p.x, p.y]; G.tzone(x, y, 60, 1.1, 22, col); G.later(1.1, () => G.ering(x, y, 8, 170, 10, '#ffd27a', rnd(0, 6))); } }
    if (phz >= 2 && c.tk('roll', 10, 6) && hyp(e.x - p.x, e.y - p.y) > 160) { const a = ang2(e, p); k.roll = { t: 0, a, z: 0, fx: e.x, fy: e.y }; warnBox(e, a, 470, e.r * 1.4, .85); return 0; }
    return 1;
  });
  // Tecelã de Fios: agulhas em leque, teia de fios que acendem em estrela e nós que explodem
  wrapAI('karma_b', (e, dt, c) => {
    const { p, phz, col } = c;
    if (c.tk('needles', 3)) { const n = [7, 9, 11][phz - 1], a0 = ang2(e, p); for (let i = 0; i < n; i++) shot(e.x, e.y, a0 + (i - (n - 1) / 2) * .15, 235, 9, '#ff8a9a', 5, 4); }
    if (c.tk('web', 8.6, 4)) { const n = phz >= 3 ? 6 : 5, off = rnd(0, TAU), A = []; for (let i = 0; i < n; i++) A.push([p.x + cos(off + i * TAU / n) * 320, p.y + sin(off + i * TAU / n) * 320]);
      for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 2) % n]; if (n === 6 && i >= 3) continue; webLine(a[0], a[1], b[0], b[1], 1.3, .5, 22); } }
    if (phz >= 2 && c.tk('knots', 8)) { const a = ang2(e, p), d = hyp(p.x - e.x, p.y - e.y); [.3, .6, .9].forEach((u, i) => { const x = e.x + cos(a) * d * u, y = e.y + sin(a) * d * u; G.tzone(x, y, 56, .9 + i * .25, 22, col); G.later(.9 + i * .25, () => G.ering(x, y, 6, 175, 10, '#ffcc55', rnd(0, 6))); }); }
    return 1;
  });
  function webLine(x0, y0, x1, y1, warn, dur, dmg) { const bm = bmNow();
    S().eff.push({ t: 0, life: warn + dur,
      upd(q) { if (q.t < warn) return; const p = S().p, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy, u = max(0, min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / L2)), d = hyp(p.x - (x0 + dx * u), p.y - (y0 + dy * u)); if (G.vuln() && d < 20 + p.r * .4) G.dmgPlayer(dmg * bm); },
      draw(q) { const on = q.t >= warn; ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        if (!on) { ctx.globalAlpha = .4 + .4 * abs(sin(q.t * 12)); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2.4; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -q.t * 50; ctx.stroke(); }
        else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = max(0, 1 - (q.t - warn) / dur * .6); ctx.strokeStyle = '#ffcc55'; ctx.lineWidth = 16; glow('#ff8a3c', 18); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); }
        ctx.restore(); } }); }
  // Juiz Carmesim: sentenças com mira que trava, martelada em área, acusações rápidas e veredito em fileira
  wrapAI('karma_c', (e, dt, c) => {
    const { p, phz, k, col } = c, bm = bmNow();
    if (k.gv > 0) { k.gv -= dt; k.slam = min(1, 1 - k.gv / 1.0 + .0); if (k.gv <= 0) k.slam = 0; return 0; }
    if (c.tk('sentence', 6.2, 3)) { const n = phz; for (let i = 0; i < n; i++) { const dur = 1.3 + i * .55;
      S().eff.push({ t: 0, life: dur + .6, x: p.x, y: p.y, l: 0,
        upd(q) { if (!alive(e)) { q.t = 99; return; } if (q.t < dur) { q.x = S().p.x; q.y = S().p.y; } else if (!q.l) { q.l = 1; G.tzone(q.x, q.y, 70, .5, 34 * bm, col, true); } },
        draw(q) { const lock = q.t >= dur, a = lock ? 1 : .7; ctx.save(); ctx.translate(q.x, q.y); ctx.globalAlpha = a; ctx.rotate(lock ? 0 : q.t * 2.5); ctx.strokeStyle = '#05050f'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, lock ? 70 : 58 + 10 * sin(q.t * 8), 0, TAU); ctx.stroke(); ctx.strokeStyle = lock ? '#ff2a3a' : '#ffcc55'; ctx.lineWidth = 3; ctx.stroke();
          for (let j = 0; j < 4; j++) { ctx.rotate(PI / 2); ctx.beginPath(); ctx.moveTo(0, -82); ctx.lineTo(0, -44); ctx.stroke(); } ctx.restore(); } }); } }
    if (c.tk('gavel', 9, 5)) { k.gv = 1.0; G.tzone(e.x, e.y, 225, .95, 28, col); G.later(.95, () => { if (alive(e)) G.shockRing(e.x, e.y, col, e.r * .8); }); return 0; }
    if (c.tk('accuse', 2.3)) shot(e.x, e.y, ang2(e, p), 330, 12, '#ffe3b0', 9, 3.5);
    if (phz >= 3 && c.tk('verdict', 9, 6)) { const a = ang2(e, p), dx = -sin(a), dy = cos(a), gap = Math.floor(rnd(-2, 3)); for (let i = -4; i <= 4; i++) { if (abs(i - gap) <= 0) continue; G.tzone(p.x + dx * i * 90, p.y + dy * i * 90, 56, .9 + (i + 4) * .12, 24, col, true); } }
    return .85;
  });

  // ---------- UNKNOWN ----------
  // Olho do Vazio: olhar que persegue (feixe que gira atrás de você), vigias e zonas sob os pés
  wrapAI('unknown', (e, dt, c) => {
    const { p, phz, k, col } = c;
    if (k.gz) { const g = k.gz; g.t += dt; k.gaze = g.t > .8 ? 1 : g.t / .8; k.open = 1; const n = phz >= 3 ? 2 : 1;
      if (g.t > .8 && g.t < 3.1) { const da = wrapA(ang2(e, p) - g.a); g.a += max(-.85 * dt, min(.85 * dt, da)); g.dt -= dt;
        for (let i = 0; i < n; i++) { const th = g.a + i * PI, dx = p.x - e.x, dy = p.y - e.y, along = dx * cos(th) + dy * sin(th), perp = abs(-dx * sin(th) + dy * cos(th)); if (along > 0 && perp < 26 + p.r * .4 && g.dt <= 0 && G.vuln()) { G.dmgPlayer(13 * bmNow()); g.dt = .35; } } }
      if (g.t > 3.4) { k.gz = null; k.gaze = 0; } return 0; }
    if (c.tk('gaze', 10, 5)) { const a = ang2(e, p), n = phz >= 3 ? 2 : 1, g = k.gz = { t: 0, a, dt: 0 };
      S().eff.push({ t: 0, life: 3.4, draw(q) { if (k.gz !== g) { q.t = 99; return; } ctx.save(); ctx.translate(e.x, e.y); for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(g.a + i * PI); if (q.t < .8) { ctx.globalAlpha = .3 + .5 * (q.t / .8); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1100, 0); ctx.stroke(); }
          else if (q.t < 3.1) { ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createLinearGradient(0, 0, 1100, 0); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(56,224,208,.1)'); ctx.fillStyle = gr; ctx.fillRect(0, -22, 1100, 44); ctx.fillStyle = 'rgba(56,224,208,.4)'; ctx.fillRect(0, -34, 1100, 68); }
          ctx.restore(); } ctx.restore(); } });
      return 0; }
    if (c.tk('watchers', 12, 7)) for (let i = 0; i < (phz >= 2 ? 3 : 2); i++) G.minion('sniper', e.x + rnd(-100, 100), e.y + rnd(-100, 100));
    if (c.tk('feet', 5)) { const n = [3, 4, 5][phz - 1]; for (let i = 0; i < n; i++) { const [x, y] = i ? around(p, 50, 190) : [p.x, p.y]; G.tzone(x, y, 62, 1, 22, col); } }
    return .5;
  });
  // Estática: tiros-fantasma que surgem de pontos de ruído, grade instável, sumiço com teleportes e tela azul
  wrapAI('unknown_c', (e, dt, c) => {
    const { p, phz, k, col } = c;
    k.cloak = max(0, (k.cloak || 0) - dt * 2);
    if (k.vn) { const v = k.vn; v.t -= dt; k.cloak = 1; if (v.t <= 0) { v.n--; const [x, y] = around(p, 250, 330); e.x = x; e.y = y; G.ering(e.x, e.y, 8, 170, 9, col, rnd(0, 6)); G.burst(e.x, e.y, col, 20, 220, .4, 3); v.t = .6; if (v.n <= 0) k.vn = null; } return 0; }
    if (c.tk('noise', 4)) { const n = [10, 14, 18][phz - 1]; for (let i = 0; i < n; i++) { const [x, y] = around(p, 80, 330), d = .6 + rnd(0, .5); ping(x, y, d, '#e6fffb', 8); G.later(d, () => { if (alive(e)) { const P = S().p; shot(x, y, Math.atan2(P.y - y, P.x - x), 250, 9, '#e6fffb', 6, 3.5); } }); } }
    if (c.tk('grid', 6, 3)) { const cells = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.push([i, j]); for (let i = cells.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; } cells.slice(0, phz >= 3 ? 6 : 5).forEach(([i, j]) => G.tzone(p.x + i * 105, p.y + j * 105, 50, .7 + rnd(0, .8), 22, '#38e0d0')); }
    if (phz >= 2 && c.tk('vanish', 8, 5)) { k.vn = { t: .3, n: 3 }; return 0; }
    if (phz >= 3 && c.tk('bsod', 7, 6)) for (let i = 0; i < 8; i++) { const [x, y] = around(p, 20, 380); G.tzone(x, y, 56, .8 + rnd(0, .8), 22, '#3b5bff'); }
    return .9;
  });


  // ======================================================================
  //   ATAQUES EXTRAS (v31): cada chefão ganhou mais 2 ataques só dele; o nome aparece sob a barra de vida.
  //   Ferramentas novas: linha de fenda, anel que se fecha, chuva do alto, raios em estrela, relé/jaula,
  //   muro com brecha, hélice de raios, portais, satélites, poço de gravidade, bumerangue e mira travada.
  // ======================================================================
  const WW = () => G.W(), HH = () => G.H();
  const callout = (txt, col) => S().ov.push({ t: 0, life: 1.3, draw(q) {
    const a = min(1, q.t / .15, (q.life - q.t) / .35); ctx.save(); ctx.globalAlpha = a; ctx.font = '800 15px sans-serif'; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#05050f'; ctx.fillStyle = col; const y = 168 - 8 * (1 - a); ctx.strokeText(txt, WW() / 2, y); ctx.fillText(txt, WW() / 2, y); ctx.restore(); } });
  // corte reto que atravessa a tela: aviso tracejado e depois um clarão
  const riftLine = (x, y, a, w, warn, dmg, col) => { const bm = bmNow(), L = 1400, ca = cos(a), sa = sin(a);
    S().eff.push({ t: 0, life: warn + .45, hit: 0,
      upd(q) { if (q.t < warn) return; if (!q.fx) { q.fx = 1; shake(.22); G.burst(x, y, col, 10, 200, .4, 3); } if (q.hit) return; const p = S().p, dx = p.x - x, dy = p.y - y;
        if (G.vuln() && abs(-dx * sa + dy * ca) < w * .5 + p.r * .5) { q.hit = 1; G.dmgPlayer(dmg * bm); } },
      draw(q) { ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        if (q.t < warn) { const k = q.t / warn; ctx.globalAlpha = .3 + .5 * k; ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2 + 2 * k; ctx.setLineDash([18, 10]); ctx.lineDashOffset = -q.t * 90; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = .14 * k; ctx.fillStyle = '#ff1f3d'; ctx.fillRect(-L, -w / 2 * k, L * 2, w * k); }
        else { const k = (q.t - warn) / .45, ww = w * (1 - k * .8); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.fillStyle = col; ctx.fillRect(-L, -ww, L * 2, ww * 2); ctx.fillStyle = '#fff'; ctx.fillRect(-L, -ww * .3, L * 2, ww * .6); }
        ctx.restore(); } }); };
  // anel de tiros que se fecha sobre um ponto (com brecha para passar)
  const converge = (cx, cy, R, n, v, dmg, col, gapA, gapW, r = 7) => { for (let i = 0; i < n; i++) { const a = i * TAU / n; if (abs(wrapA(a - gapA)) > gapW) shot(cx + cos(a) * R, cy + sin(a) * R, a + PI, v, dmg, col, r, R / v + .5); } };
  // tiros que caem do alto da tela (com balanço lateral opcional e, se quiser, teleguiados de leve)
  const rainDown = (p, n, v, dmg, col, r, sway, hm) => { for (let i = 0; i < n; i++) { const x = p.x + rnd(-WW() / 2, WW() / 2), y = p.y - HH() / 2 - 40 - rnd(0, 260), ph = rnd(0, 6), life = (HH() + 420) / v + .5;
    if (hm) { const b = G.eshotH(x, y, PI / 2, v, dmg, col, r, life, hm); continue; }
    shot(x, y, PI / 2, v, dmg, col, r, life, sway ? (b, d) => { b.bt += d; b.vx = sin(b.bt * 3 + ph) * sway; } : undefined); } };
  // raios de aviso saindo em estrela de um ponto
  const spokes = (x, y, n, a0, len, step, rad, d0, dd, dmg, col) => { for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n; zline(x, y, x + cos(a) * len, y + sin(a) * len, step, rad, d0, dd, dmg, col); } };
  const chainBolt = (e, a, len, col, dmg = 16) => zline(e.x, e.y, e.x + cos(a) * len, e.y + sin(a) * len, 70, 34, .8, .09, dmg, col);
  // relé: n marcadores em volta de você ligados por fios de dano (um lado fica aberto)
  const relay = (p, n, R, col, d0) => { const pts = [], a0 = rnd(0, TAU); for (let i = 0; i < n; i++) pts.push([p.x + cos(a0 + i * TAU / n) * R, p.y + sin(a0 + i * TAU / n) * R]);
    pts.forEach(([x, y]) => { ping(x, y, d0, col, 16); G.tzone(x, y, 42, d0, 20, col); });
    for (let i = 0; i < n - 1; i++) { const A = pts[i], B = pts[i + 1]; zline(A[0], A[1], B[0], B[1], 58, 26, d0, .03, 15, col); } };
  // satélites em órbita do chefe que depois disparam teleguiados contra você
  const sats = (e, n, R, dur, col, dmg) => { const a0 = rnd(0, TAU), fired = [], ang = (t, i) => a0 + t * (1.2 + t * .5) + i * TAU / n;
    S().eff.push({ t: 0, life: dur + n * .08 + .2,
      upd(q) { if (!alive(e)) { q.t = 99; return; } for (let i = 0; i < n; i++) if (q.t >= dur + i * .08 && !fired[i]) { fired[i] = 1; const a = ang(q.t, i), x = e.x + cos(a) * R, y = e.y + sin(a) * R, P = S().p; G.eshotH(x, y, Math.atan2(P.y - y, P.x - x), 230, dmg, col, 8, 4, .8); G.burst(x, y, col, 6, 120, .3, 3); } },
      draw(q) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { if (fired[i]) continue; const k = min(1, q.t / .5), a = ang(q.t, i), x = e.x + cos(a) * R * k, y = e.y + sin(a) * R * k;
        ctx.globalAlpha = .5; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1; ctx.drawImage(G.GS(col), x - 18, y - 18, 36, 36); ctx.fillStyle = '#fff'; circ(x, y, 4); ctx.fill(); } ctx.restore(); } }); };
  // poço de gravidade: puxa você devagar (o dash escapa) e explode no centro
  const well = (x, y, R, dur, pow, col, dmg = 24) => { G.tzone(x, y, 52, dur, dmg, col);
    S().eff.push({ t: 0, life: dur + .3,
      upd(q, dt) { if (q.t > dur) return; const p = S().p, d = hyp(x - p.x, y - p.y); if (d < R && d > 8) { const f = pow * (1 - d / R * .5) * dt; p.x += (x - p.x) / d * f; p.y += (y - p.y) / d * f; } },
      draw(q) { const k = min(1, q.t / dur); ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) { const ph = (q.t * .9 + i / 4) % 1; ctx.globalAlpha = (1 - ph) * .75; ctx.beginPath(); ctx.arc(0, 0, R * (1 - ph) + 20, ph * 5, ph * 5 + 4.2); ctx.stroke(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .55 + .3 * k; ctx.fillStyle = '#05050f'; circ(0, 0, 16 + 14 * k); ctx.fill(); ctx.restore(); } }); };
  // portais que se abrem em volta de você e cospem leques de tiros
  const portals = (p, n, R, fan, spread, v, dmg, col, d0) => { const a0 = rnd(0, TAU);
    for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n, x = p.x + cos(a) * R, y = p.y + sin(a) * R; ping(x, y, d0, col, 20);
      S().eff.push({ t: 0, life: d0 + .5, draw(q) { const k = min(1, q.t / d0); ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = .85 * (q.t > d0 ? 1 - (q.t - d0) / .5 : 1); for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(0, 0, (18 + j * 7) * k, (30 + j * 9) * k, a + q.t * (2 + j), 0, TAU); ctx.stroke(); } ctx.restore(); } });
      G.later(d0, () => { const P = S().p, b0 = Math.atan2(P.y - y, P.x - x); for (let j = 0; j < fan; j++) shot(x, y, b0 + (j - (fan - 1) / 2) * spread, v, dmg, col, 7, 4); G.burst(x, y, col, 12, 200, .4, 3); }); } };
  // muro de tiros com uma brecha, vindo de longe na direção a
  const wall = (p, a, n, gapC, gapW, sp, v, dmg, col, r = 7) => { const ox = p.x - cos(a) * 470, oy = p.y - sin(a) * 470, px = -sin(a), py = cos(a); for (let i = -n; i <= n; i++) { if (abs(i - gapC) <= gapW) continue; shot(ox + px * i * sp, oy + py * i * sp, a, v, dmg, col, r, 940 / v + 1.5); } };
  // hélice: n raios girando em volta do chefe (aviso e depois dano contínuo)
  const spinBeams = (e, n, w, warn, dur, spd, dmg, col) => { const bm = bmNow(), a0 = rnd(0, TAU);
    S().eff.push({ t: 0, life: warn + dur, hc: 0,
      upd(q, dt) { if (!alive(e)) { q.t = 99; return; } if (q.t < warn) return; q.hc -= dt; if (q.hc > 0 || !G.vuln()) return; const p = S().p, ang = a0 + (q.t - warn) * spd, dx = p.x - e.x, dy = p.y - e.y;
        for (let i = 0; i < n; i++) { const a = ang + i * TAU / n, ca = cos(a), sa = sin(a); if (dx * ca + dy * sa > 0 && abs(-dx * sa + dy * ca) < w * .5 + p.r * .5) { q.hc = .45; G.dmgPlayer(dmg * bm); break; } } },
      draw(q) { ctx.save(); ctx.translate(e.x, e.y); const on = q.t >= warn, ang = a0 + (on ? (q.t - warn) * spd : 0), fade = on ? min(1, (q.life - q.t) / .3) : 1;
        for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(ang + i * TAU / n);
          if (!on) { ctx.globalAlpha = .3 + .4 * (q.t / warn); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2.5; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1000, 0); ctx.stroke(); ctx.setLineDash([]); }
          else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade; ctx.fillStyle = col; ctx.fillRect(0, -w * .6, 1000, w * 1.2); ctx.fillStyle = '#fff'; ctx.fillRect(0, -w * .18, 1000, w * .36); }
          ctx.restore(); } ctx.restore(); } }); };
  // anéis que vão e voltam como bumerangue
  const boom = (x, y, n, v, dmg, col, r, t1, t2) => { for (let i = 0; i < n; i++) shot(x, y, i * TAU / n, v, dmg, col, r, t1 + t2 + 1, (b, d) => { b.bt += d; if (!b.tr && b.bt > t1) { b.tr = 1; setV(b, b.a + PI, v * 1.15); } }); };
  // linha de colunas de luz sobre você
  const pillarRows = (p, n, col, d0) => { const a = rnd(0, PI); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 88; G.tzone(p.x + cos(a) * o + rnd(-12, 12), p.y + sin(a) * o + rnd(-12, 12), 44, d0 + i * .11, 20, col, true); } };
  // mira travada: marcadores em volta, depois cada um atira onde você estava
  const lockOn = (p, n, col) => { for (let i = 0; i < n; i++) { const [x, y] = around(p, 200, 320); ping(x, y, .9, col, 14); const tx = p.x + rnd(-30, 30), ty = p.y + rnd(-30, 30); G.later(.9 + i * .1, () => { shot(x, y, Math.atan2(ty - y, tx - x), 330, 12, col, 8, 3); G.burst(x, y, col, 8, 160, .3, 3); }); } };
  const P3 = (phz, a, b, c) => [a, b, c][phz - 1];
  // liga os extras ao ataque existente do chefe (os dois rodam juntos)
  const ex = (id, fn) => { const prev = ai[id]; ai[id] = (e, dt) => { const r = prev(e, dt); if (alive(e)) fn(e, dt, mk(e, dt)); return r; }; };

  ex('clementis', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_chain', 8.5, 4)) { callout('CADEIA SINÁPTICA', '#ff9bd0'); const a = ang2(e, p); chainBolt(e, a, 580, '#ff9bd0'); if (phz >= 2) { chainBolt(e, a + .42, 520, '#ff9bd0'); chainBolt(e, a - .42, 520, '#ff9bd0'); } }
    if (c.tk('x_ring', 11, 8)) { callout('ANEL SINÁPTICO', '#ffd1ec'); const ga = rnd(0, TAU); converge(p.x, p.y, 340, 24, 150, 9, '#ffd1ec', ga, .38); if (phz >= 3) G.later(.8, () => alive(e) && converge(S().p.x, S().p.y, 360, 24, 140, 9, '#ff9bd0', ga + PI, .38)); } });
  ex('clementis_b', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_petals', 8, 5)) { callout('CHUVA DE PÉTALAS', '#ff8fd0'); rainDown(p, P3(phz, 14, 18, 24), 200, 8, '#ff8fd0', 8, 70); }
    if (c.tk('x_thorns', 10, 9)) { callout('ESPINHOS DE VIDEIRA', '#c23a8a'); spokes(e.x, e.y, P3(phz, 6, 8, 10), rnd(0, TAU), 540, 66, 30, .6, .07, 16, '#c23a8a'); } });
  ex('clementis_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_relay', 9.5, 6)) { callout('RELÉ NEURAL', '#ff4fa8'); relay(p, phz >= 2 ? 4 : 3, 250, '#ff4fa8', 1); }
    if (c.tk('x_sparks', 11, 9)) { callout('TEMPESTADE DE FAÍSCAS', '#9ffcff'); sats(e, P3(phz, 5, 7, 9), 150, 1.6, '#9ffcff', 10); } });
  ex('blinkgone', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_rgb', 9, 5)) { callout('ESPECTRO RGB', '#ffffff'); ['#ff2a4a', '#2aff8a', '#2a8aff'].forEach((cl, i) => G.later(i * .28, () => { if (alive(e)) G.ering(e.x, e.y, P3(phz, 12, 14, 16), 170 + i * 35, 9, cl, i * .22, 7); })); }
    if (c.tk('x_prism', 12, 9)) { callout('PRISMA DE LUZ', '#18e0ff'); const a = ang2(e, p) + rnd(-.3, .3), n = P3(phz, 3, 4, 5); for (let j = 0; j < n; j++) riftLine(p.x, p.y, a + j * PI / n, 36, 1.15, 20, ['#ff2a4a', '#2aff8a', '#2a8aff', '#ffee33', '#ff3bd0'][j]); } });
  ex('blinkgone_b', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_datawall', 8.5, 5)) { callout('GRADE DE DADOS', '#18e0ff'); const a = rnd(0, TAU); wall(p, a, 8, rnd(-3, 3), 1, 46, 210, 9, '#18e0ff'); if (phz >= 2) G.later(1, () => alive(e) && wall(S().p, a + PI / 2, 8, rnd(-3, 3), 1, 46, 210, 9, '#a8fff2')); }
    if (c.tk('x_bytes', 9.5, 8)) { callout('BYTES EM CHUVA', '#a8fff2'); rainDown(p, P3(phz, 18, 24, 30), 270, 7, '#a8fff2', 6, 0); } });
  ex('blinkgone_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_helix', 12, 7)) { callout('HÉLICE FANTASMA', '#ff2e88'); spinBeams(e, P3(phz, 2, 2, 3), 30, .9, 2.6, 1.1, 14, '#ff2e88'); }
    if (c.tk('x_twins', 10, 5)) { callout('PORTAIS GÊMEOS', '#18e0ff'); portals(p, P3(phz, 2, 3, 4), 300, 5, .26, 230, 9, '#18e0ff', .9); } });
  ex('blacksorrow', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_tears', 9, 6)) { callout('LÁGRIMA CADENTE', '#9fb4d6'); pillarRows(p, P3(phz, 7, 9, 11), '#9fb4d6', 1); }
    if (c.tk('x_sob', 11, 9)) { callout('SOLUÇO', '#bcd0ff'); boom(e.x, e.y, P3(phz, 12, 16, 20), 130, 9, '#bcd0ff', 8, .9, 1.4); } });
  ex('blacksorrow_b', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_echoes', 10, 6)) { callout('LÂMINAS DE ECO', '#cfd8ff'); const a = rnd(0, PI), n = phz >= 3 ? 4 : 2; for (let j = 0; j < n; j++) riftLine(p.x, p.y, a + j * PI / n, 34, 1.1, 20, '#cfd8ff'); }
    if (c.tk('x_funeral', 12, 10)) { callout('ÓRBITA FÚNEBRE', '#9fb4d6'); sats(e, P3(phz, 6, 8, 10), 170, 1.8, '#9fb4d6', 10); } });
  ex('blacksorrow_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_primal', 8, 5)) { callout('ONDA PRIMORDIAL', '#7f9ad0'); wall(p, ang2(e, p), 8, rnd(-3, 3), 1, 46, 200, 10, '#7f9ad0', 9); }
    if (c.tk('x_blacktide', 12, 8)) { callout('MARÉ NEGRA', '#5a6a9a'); const [x, y] = around(p, 0, 140); well(x, y, 260, 2.2, 150, '#5a6a9a'); } });
  ex('ruler', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_waltz', 9, 5)) { callout('VALSA LUNAR', '#ffe9a8'); const a0 = ang2(e, p), n = phz >= 2 ? 4 : 3; for (let i = 0; i < n; i++) sector(e, a0 + i * TAU / n, .5, 240, .8 + i * .42, 18, '#ffe9a8'); }
    if (c.tk('x_crown', 13, 10)) { callout('COROA DE LUZ', '#ffd27a'); spinBeams(e, P3(phz, 3, 4, 5), 26, .9, 2.4, .9, 12, '#ffd27a'); } });
  ex('ruler_b', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_bones', 9.5, 6)) { callout('ESPINHAS DE OSSO', '#f4eee0'); spokes(e.x, e.y, P3(phz, 8, 10, 12), rnd(0, TAU), 500, 62, 30, .55, .07, 15, '#f4eee0'); }
    if (c.tk('x_pulseback', 10, 9)) { callout('PULSO DE RETORNO', '#ff7a95'); boom(e.x, e.y, P3(phz, 12, 16, 20), 160, 9, '#ff7a95', 8, .8, 1.2); } });
  ex('ruler_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_crescentrift', 9, 6)) { callout('FENDA CRESCENTE', '#e0a0ff'); const a = ang2(e, p) + PI / 2; riftLine(p.x, p.y, a, 40, 1.1, 20, '#e0a0ff'); if (phz >= 2) riftLine(p.x, p.y, a + .55, 36, 1.3, 18, '#e0a0ff'); if (phz >= 3) riftLine(p.x, p.y, a - .55, 36, 1.5, 18, '#e0a0ff'); }
    if (c.tk('x_blackmoon', 12, 10)) { callout('LUA NEGRA', '#c9a0ff'); const [x, y] = around(p, 0, 120); well(x, y, 280, 2.4, 160, '#c9a0ff'); } });
  ex('cure', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_stars', 8.5, 5)) { callout('CHUVA DE ESTRELAS', '#fff3b0'); rainDown(p, P3(phz, 18, 24, 30), 330, 8, '#fff3b0', 7, 0); }
    if (c.tk('x_satellites', 12, 9)) { callout('SATÉLITES', '#a6f6ff'); sats(e, P3(phz, 5, 7, 9), 160, 1.6, '#a6f6ff', 10); } });
  ex('cure_b', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_fogwall', 9, 5)) { callout('MURO DE BRUMA', '#cfeefc'); wall(p, rnd(0, TAU), 9, rnd(-3, 3), 1, 46, 170, 9, '#cfeefc', 9); }
    if (c.tk('x_flare', 11, 9)) { callout('CLARÃO RADIAL', '#ffffff'); spokes(e.x, e.y, P3(phz, 8, 10, 12), rnd(0, TAU), 520, 70, 28, .5, .06, 16, '#ffffff'); } });
  ex('cure_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_trumpets', 10, 5)) { callout('TROMBETAS', '#fff3b0'); portals(p, P3(phz, 2, 3, 4), 320, 7, .22, 240, 9, '#fff3b0', 1); }
    if (c.tk('x_fall', 9, 8)) { callout('QUEDA DO ANJO', '#e6e6f0'); rainDown(p, P3(phz, 10, 14, 18), 230, 11, '#e6e6f0', 11, 90); } });
  ex('karma', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_ash', 8, 5)) { callout('CINZAS', '#ff8a3c'); rainDown(p, P3(phz, 16, 22, 28), 160, 7, '#ff8a3c', 6, 90); }
    if (c.tk('x_firering', 11, 9)) { callout('CÍRCULO DE FOGO', '#ff5a2a'); converge(p.x, p.y, 330, 26, 140, 10, '#ff5a2a', rnd(0, TAU), .36); } });
  ex('karma_b', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('x_web', 10, 6)) { callout('TEIA ESTILHAÇADA', '#ffb74d'); relay(p, 4, 260, '#ffb74d', 1); }
    if (c.tk('x_stitch', 11, 9)) { callout('COSTURA', col); const a = rnd(0, TAU); for (let j = -1; j <= 1; j++) riftLine(p.x + cos(a + PI / 2) * j * 130, p.y + sin(a + PI / 2) * j * 130, a, 30, 1.2, 18, '#ffb74d'); } });
  ex('karma_c', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('x_verdict', 10, 6)) { callout('SENTENÇA FINAL', '#ff3b4a'); const a = rnd(0, PI); riftLine(p.x, p.y, a, 34, 1, 20, '#ff3b4a'); riftLine(p.x, p.y, a + PI / 2, 34, 1.15, 20, '#ff3b4a'); if (phz >= 3) { riftLine(p.x, p.y, a + PI / 4, 34, 1.3, 18, '#ff3b4a'); riftLine(p.x, p.y, a - PI / 4, 34, 1.45, 18, '#ff3b4a'); } }
    if (c.tk('x_punish', 11, 9)) { callout('PUNIÇÃO', col); lockOn(p, P3(phz, 4, 6, 8), '#ff3b4a'); } });
  ex('unknown', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_pupil', 12, 6)) { callout('PUPILA NEGRA', '#7a3bff'); const [x, y] = around(p, 0, 120); well(x, y, 300, 2.6, 170, '#7a3bff', 26); }
    if (c.tk('x_eyerain', 9.5, 9)) { callout('CHUVA DE OLHOS', '#ff3b5c'); rainDown(p, P3(phz, 8, 11, 14), 150, 9, '#ff3b5c', 9, 0, .6); } });
  ex('unknown_c', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('x_lostsignal', 9, 5)) { callout('SINAL PERDIDO', '#e6fffb'); wall(p, rnd(0, TAU), 10, rnd(-3, 3), 1, 40, 230, 8, '#e6fffb', 6); }
    if (c.tk('x_interference', 12, 9)) { callout('INTERFERÊNCIA', '#ff3b5c'); spinBeams(e, P3(phz, 2, 3, 4), 28, .9, 2.4, -1.3, 13, '#ff3b5c'); } });

  // Ceifador de Fendas: cortes de fenda atravessando a tela, estacas das patas, portais gêmeos, lâminas que aceleram,
  // salto que o faz reaparecer atrás de você (fase 2) e jaula de vazio (fase 3)
  wrapAI('unknown_b', (e, dt, c) => {
    const { p, phz, k, col } = c;
    k.open = max(0, (k.open || 0) - dt * 1.6); k.cloak = max(0, (k.cloak || 0) - dt * 3);
    if (k.jump) { const J = k.jump; J.t -= dt; k.cloak = 1; if (J.t > 0) return 0;
      k.jump = null; e.x = J.x; e.y = J.y; k.open = 1; shake(.25); const a = ang2(e, p); sector(e, a, .75, 240, .5, 22, col); G.ering(e.x, e.y, 10, 180, 10, '#a8fff2', a); return 0; }
    if (c.tk('rift', 6.5, 3)) { callout('CORTE DE FENDA', col); const n = P3(phz, 2, 3, 4), a = ang2(e, p) + rnd(-.4, .4); for (let j = 0; j < n; j++) riftLine(p.x, p.y, a + j * PI / n, 34, 1.05 + j * .08, 20, col); k.open = 1; }
    if (c.tk('legs', 8.5, 6)) { callout('ESTACAS', '#a8fff2'); const a0 = rnd(0, TAU); for (let i = 0; i < 6; i++) { const a = a0 + i * TAU / 6; G.tzone(e.x + cos(a) * 190, e.y + sin(a) * 190, 46, .9 + i * .1, 22, col, true); } if (phz >= 2) G.later(1.1, () => alive(e) && G.shockRing(e.x, e.y, col, 60, 16)); k.open = 1; }
    if (c.tk('twins', 11, 8)) { callout('PORTAIS GÊMEOS', '#a8fff2'); portals(p, 2, 300, 5, .3, 230, 9, '#a8fff2', .9); }
    if (c.tk('blades', 3.4, 1.5)) { const n = P3(phz, 5, 7, 9), a = ang2(e, p); for (let i = 0; i < n; i++) shot(e.x, e.y, a + (i - (n - 1) / 2) * .22, 120, 10, '#ff3b5c', 8, 5, (b, d) => { b.bt += d; if (!b.acc && b.bt > .5) { b.acc = 1; setV(b, b.a, 310); } }); k.open = .7; }
    if (phz >= 2 && c.tk('jump', 9, 7)) { callout('SALTO DA FENDA', '#ff3b5c'); const [x, y] = around(p, 170, 230); ping(x, y, .7, col, 22); k.jump = { x, y, t: .7 }; return 0; }
    if (phz >= 3 && c.tk('cage', 12, 10)) { callout('JAULA DO VAZIO', '#ff3b5c'); relay(p, 4, 230, '#ff3b5c', 1.1); }
    return .75;
  }, ['weaver', 'sniper', 'charger']);

  // ======================================================================
  //   INIMIGOS COMUNS: cada tipo tem anatomia própria por cima do corpo da espécie do palco
  //   (a espécie dá a "pele" do mapa; o tipo dá o formato: aletas, armadura, canhão, chifres, rachaduras...)
  // ======================================================================
  const KSCALE = { fast: [.82, 1.16], tank: [1.2, .96], exploder: [1.1, 1.1], splitter: [1.12, .92], weaver: [.86, 1.12], sniper: [.8, 1.2], shooter: [.96, 1.04] };
  const kBack = {
    fast(r, t, a, e, th, fl) {        // rastro de velocidade atrás
      ctx.rotate(a + PI); for (let i = -1; i <= 1; i++) { const L = r * (1.9 + (i & 1) * .5) + sin(t * 2 + i) * 3, y = i * r * .42, g = ctx.createLinearGradient(r * .6, 0, L + r * .6, 0); g.addColorStop(0, 'rgba(255,225,77,.85)'); g.addColorStop(1, 'rgba(255,225,77,0)'); ctx.strokeStyle = g; ctx.lineWidth = r * .16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * .6, y); ctx.lineTo(L + r * .6, y); ctx.stroke(); }
    },
    charger(r, t, a, e, th, fl) {      // fogo/poeira da corrida
      ctx.rotate(a + PI); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const o = (i - 1) * r * .5, L = r * (1.2 + .5 * abs(sin(t * 5 + i * 2))); ctx.fillStyle = i === 1 ? 'rgba(255,120,60,.8)' : 'rgba(255,60,80,.6)'; ctx.beginPath(); ctx.moveTo(r * .7, o - r * .22); ctx.quadraticCurveTo(r * .7 + L, o, r * .7, o + r * .22); ctx.closePath(); ctx.fill(); }
    },
    weaver(r, t, a, e, th, fl) {       // cauda ondulante de eco
      ctx.rotate(a + PI); ctx.globalAlpha = .55; for (let k = 0; k < 2; k++) { ctx.strokeStyle = k ? th.c[2] : '#7df9ff'; ctx.lineWidth = r * (.3 - k * .12); ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 10; i++) { const x = r * .5 + i * r * .22, y = sin(t * 5 - i * .8 + k) * r * (.1 + i * .045); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    },
    sniper(r, t, a, e, th, fl) {       // tripé
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = r * .2; ctx.lineCap = 'round'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .25, r * .7); ctx.lineTo(sx * r * .85, r * 1.7); ctx.stroke(); } ctx.strokeStyle = fl ? '#fff' : th.c[1]; ctx.lineWidth = r * .1; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .25, r * .7); ctx.lineTo(sx * r * .85, r * 1.7); ctx.stroke(); }
    }
  };
  const kFront = {
    fast(r, t, a, e, th, fl) {         // aletas de lâmina nas laterais, apontando para onde corre
      ctx.rotate(a); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .5, sx * r * .55); ctx.lineTo(-r * .8, sx * r * 1.15); ctx.lineTo(-r * .15, sx * r * .45); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : th.c[2]; ctx.fill(); ink(2.4); ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(r * .35, sx * r * .55); ctx.lineTo(-r * .55, sx * r * 1.02); ctx.stroke(); }
    },
    tank(r, t, a, e, th, fl) {         // elmo/carapaça de placas rebitadas + espinhos
      for (let i = 0; i < 5; i++) { const an = -PI * .5 + (i - 2) * .55; ctx.save(); ctx.rotate(an); ctx.beginPath(); ctx.moveTo(-r * .16, -r * 1.0); ctx.lineTo(0, -r * 1.5); ctx.lineTo(r * .16, -r * 1.0); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#8a8f9c'; ctx.fill(); ink(2.2); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, -r * .05, r * 1.02, PI * 1.08, PI * 1.92); ctx.lineTo(r * .8, -r * .3); ctx.quadraticCurveTo(0, -r * .5, -r * .8, -r * .3); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * 1.1, 0, -r * .2, [[0, '#c9ced8'], [1, '#5a5f6e']]); ctx.fill(); ink(3);
      ctx.fillStyle = '#e8eaf0'; for (let i = 0; i < 4; i++) { circ((i - 1.5) * r * .42, -r * (.62 + (i === 0 || i === 3 ? .05 : -.02)), r * .07); ctx.fill(); }
      ctx.fillStyle = '#ff8a3d'; glow('#ff8a3d', 8); ctx.fillRect(-r * .5, -r * .4, r, r * .08); noGlow();
    },
    shooter(r, t, a, e, th, fl) {      // canhão que aponta para você e acende ao carregar
      const ch = e.shoot > 0 && e.shoot < .6 ? 1 - e.shoot / .6 : 0; ctx.rotate(a);
      ctx.beginPath(); ctx.rect(r * .35, -r * .26, r * 1.15, r * .52); ctx.fillStyle = fl ? '#fff' : '#4a4f60'; ctx.fill(); ink(2.6); ctx.fillStyle = fl ? '#fff' : '#7a8096'; ctx.fillRect(r * .5, -r * .18, r * .8, r * .1);
      ctx.beginPath(); ctx.arc(r * 1.55, 0, r * .3, 0, TAU); ctx.fillStyle = ch > 0 ? '#fff' : '#1a0008'; ctx.fill(); ink(2.4, '#ff4d6d'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,60,90,' + (.35 + .65 * ch) + ')'; glow('#ff2e5c', 10 + ch * 14); circ(r * 1.55, 0, r * (.14 + .16 * ch)); ctx.fill(); noGlow();
    },
    charger(r, t, a, e, th, fl) {      // chifres de aríete e sobrancelha furiosa
      ctx.rotate(a); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .35, sx * r * .55); ctx.quadraticCurveTo(r * 1.5, sx * r * 1.1, r * 1.85, sx * r * .12); ctx.quadraticCurveTo(r * 1.25, sx * r * .55, r * .75, sx * r * .25); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#f4eee0'; ctx.fill(); ink(2.8); ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(r * .6, sx * r * .5); ctx.quadraticCurveTo(r * 1.4, sx * r * .85, r * 1.7, sx * r * .16); ctx.stroke(); }
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = r * .16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * .15, -r * .55); ctx.lineTo(r * .55, -r * .1); ctx.moveTo(r * .15, r * .55); ctx.lineTo(r * .55, r * .1); ctx.stroke();
    },
    exploder(r, t, a, e, th, fl) {     // barriga rachada brilhando, faíscas e pavio
      const f = e.fuse > 0, pu = .5 + .5 * sin(t * (f ? 14 : 4)); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = f ? '#fff' : '#ffb030'; ctx.lineWidth = r * (.1 + pu * .06); glow('#ff7a1a', 10 + pu * 10); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-r * .6, -r * .5); ctx.lineTo(-r * .2, -r * .15); ctx.lineTo(-r * .5, r * .2); ctx.lineTo(-r * .1, r * .55); ctx.moveTo(r * .55, -r * .35); ctx.lineTo(r * .15, -r * .05); ctx.lineTo(r * .45, r * .3); ctx.lineTo(r * .1, r * .6); ctx.stroke(); noGlow();
      ctx.fillStyle = 'rgba(255,160,50,' + (.15 + .25 * pu) + ')'; circ(0, r * .05, r * .8); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.moveTo(0, -r * 1.0); ctx.quadraticCurveTo(r * .35, -r * 1.35, r * .1, -r * 1.7); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = f ? '#fff' : '#ffcf40'; glow('#ff7a1a', 12); const fk = 1 + .35 * sin(t * 22); ctx.beginPath(); ctx.moveTo(r * .1, -r * 1.7); ctx.quadraticCurveTo(r * .35, -r * 1.85, r * .1, -r * (2.05 * fk)); ctx.quadraticCurveTo(-r * .15, -r * 1.85, r * .1, -r * 1.7); ctx.fill(); noGlow(); ctx.globalCompositeOperation = 'source-over';
    },
    splitter(r, t, a, e, th, fl) {     // fenda luminosa no meio e dois núcleos
      const sw = sin(t * 3) * r * .04; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#b9ff6a'; ctx.lineWidth = r * .12; glow('#b9ff6a', 12); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(sw, -r * 1.2); ctx.lineTo(-r * .1 - sw, -r * .5); ctx.lineTo(r * .1 + sw, 0); ctx.lineTo(-r * .1 - sw, r * .5); ctx.lineTo(sw, r * 1.2); ctx.stroke(); noGlow();
      for (const sx of [-1, 1]) { ctx.fillStyle = 'rgba(185,255,106,.85)'; circ(sx * r * .5 + sx * sw * 3, r * .15, r * .2); ctx.fill(); } ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = 2.6; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * r * .55, r * .15, r * .24, 0, TAU); ctx.stroke(); }
    },
    weaver(r, t, a, e, th, fl) {       // glifo em espiral flutuando e anel de órbita
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 2; ctx.globalAlpha = .85; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const an = i * .5 + t * 3, R = i * r * .028; i ? ctx.lineTo(cos(an) * R, -r * .05 + sin(an) * R) : ctx.moveTo(cos(an) * R, -r * .05 + sin(an) * R); } ctx.stroke();
      ctx.globalAlpha = .6; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.3, r * .4, t * 1.2, 0, TAU); ctx.stroke(); const an = t * 3.6; ctx.fillStyle = '#fff'; circ(cos(an) * r * 1.3 * cos(t * 1.2) - sin(an) * r * .4 * sin(t * 1.2), cos(an) * r * 1.3 * sin(t * 1.2) + sin(an) * r * .4 * cos(t * 1.2), r * .1); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    },
    sniper(r, t, a, e, th, fl) {       // luneta longa, antena piscando e laser de mira
      ctx.save(); ctx.rotate(a); ctx.fillStyle = fl ? '#fff' : '#2a2f3e'; ctx.beginPath(); ctx.rect(r * .4, -r * .12, r * 2.1, r * .24); ctx.fill(); ink(2.4); ctx.beginPath(); ctx.rect(r * .9, -r * .26, r * .5, r * .18); ctx.fillStyle = '#4a4f60'; ctx.fill(); ink(2); ctx.beginPath(); ctx.arc(r * 2.55, 0, r * .24, 0, TAU); ctx.fillStyle = '#05050f'; ctx.fill(); ink(2.4, '#ff2e5c'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,50,90,.8)'; circ(r * 2.55, 0, r * .1); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#05050f'; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.moveTo(0, -r * 1.2); ctx.lineTo(0, -r * 1.9); ctx.stroke(); ctx.fillStyle = (t * 3 | 0) % 2 ? '#ff2e5c' : '#5a0a1a'; circ(0, -r * 1.95, r * .12); ctx.fill();
    }
  };
  // enxame: inseto pequeno e simples (asas batendo), sem o corpo da espécie
  const bug = (r, t, a, e, th, fl) => {
    const fw = sin(t * 38) * .5; ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (const sx of [-1, 1]) { ctx.save(); ctx.rotate(sx * (.9 + fw)); ctx.beginPath(); ctx.ellipse(0, -r * .1, r * .55, r * .95, 0, 0, TAU); ctx.fill(); ink(1.6, th.c[0]); ctx.restore(); }
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.0, r * .62, 0, 0, TAU); ctx.fillStyle = fl ? '#fff' : lgrad(0, -r * .6, 0, r * .6, [[0, th.c[2]], [1, th.c[1]]]); ctx.fill(); ink(2.4);
    ctx.strokeStyle = th.c[0]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-r * .2, -r * .55); ctx.lineTo(-r * .2, r * .55); ctx.moveTo(-r * .55, -r * .45); ctx.lineTo(-r * .55, r * .45); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; for (const sx of [-1, 1]) { circ(r * .62, sx * r * .22, r * .17); ctx.fill(); } ctx.strokeStyle = '#05050f'; ctx.lineWidth = 1.6; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .85, sx * r * .15); ctx.lineTo(r * 1.35, sx * r * .45); ctx.stroke(); }
  };
  const kindArt = { scale: KSCALE, back: (k, r, t, a, e, th, fl) => { const f = kBack[k]; if (f) { ctx.save(); f(r, t, a, e, th, fl); ctx.restore(); } },
    front: (k, r, t, a, e, th, fl) => { const f = kFront[k]; if (f) { ctx.save(); f(r, t, a, e, th, fl); ctx.restore(); } },
    bug: (r, t, a, e, th, fl) => { ctx.save(); bug(r, t, a, e, th, fl); ctx.restore(); } };

  // ferramentas expostas para js/bosses2.js (chefões do bestiário)
  const T = { G, shot, shotD, setV, around, shake, zline, warnBox, ping, sector, sweepLine, riftLine, converge, rainDown, spokes, chainBolt, relay, sats, well, portals, wall, spinBeams, boom, pillarRows, lockOn, callout, circ, poly, ink, eye, glow, noGlow, grad, lgrad, lookA, K, wrapAI, alive, abs, lerpA };
  return { draw, ai, kindArt, T };
};
