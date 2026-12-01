// Palcos temáticos. Cada um tem fundo próprio (desenhado no canvas), cores de aliens e uma regra especial (mod).
// mod: xp = multiplicador de XP | en = velocidade dos aliens | hp = vida dos aliens | mag = ímã inicial | hpLv = vida máxima extra ao subir de nível
const H32 = (a, b, k = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
// percorre "células" visíveis de uma camada com parallax (par) e chama cb com posição na tela
function cells(o, par, size, cb) {
  const ox = o.cx * par, oy = o.cy * par;
  const x0 = Math.floor(-ox / size) - 1, x1 = Math.floor((o.W - ox) / size) + 1, y0 = Math.floor(-oy / size) - 1, y1 = Math.floor((o.H - oy) / size) + 1;
  for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++)
    cb(gx * size + ox + size * H32(gx, gy, 1), gy * size + oy + size * H32(gx, gy, 2), gx, gy);
}
// Cache de fundos estáticos: gradientes de tela cheia, luas, bolhas e brilhos são pintados uma vez (por tamanho/escala) e depois só copiados a cada quadro.
// Preencher um gradiente grande todo quadro é caro (principalmente sem aceleração por GPU); copiar um bitmap pronto é barato.
const BGC = new Map();
function bgCached(c, key, w, h, paint) {
  const tr = c.getTransform && c.getTransform(), k = Math.min(1.25, tr && tr.a ? tr.a : 1), id = key + '|' + k;
  let cv = BGC.get(id);
  if (!cv) {
    if (BGC.size > 60) BGC.clear();
    cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    const g = cv.getContext('2d'); g.scale(k, k); paint(g, k); BGC.set(id, cv);
  }
  return cv;
}
const radial = (c, o, x, y, r0, r1, stops) => c.drawImage(bgCached(c, `r|${o.W}|${o.H}|${x}|${y}|${r0}|${r1}|${stops.join()}`, o.W, o.H, g => {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, o.W, o.H); }), 0, 0, o.W, o.H);
const vlinear = (c, o, a, b) => c.drawImage(bgCached(c, `l|${o.W}|${o.H}|${a}|${b}`, o.W, o.H, g => {
  const gr = g.createLinearGradient(0, 0, 0, o.H); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, o.W, o.H); }), 0, 0, o.W, o.H);
const TAU2 = Math.PI * 2;
// limita um deslocamento de parallax (suave): o cenário se mexe um pouco mas nunca sai do lugar, por mais longe que o jogador ande
const mBnd = (v, m) => Math.tanh(v / m) * m;
// retângulo de cantos arredondados (usado nos quadrados suaves do Blink Gone)
const mRR = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

// ---------- ferramentas de desenho dos palcos ----------
const mWrap = (v, m) => ((v % m) + m) % m;
// n partículas que dão a volta na tela (quantidade fixa, independente da resolução). cb(x, y, i, h): h = número estável 0..1 de cada partícula
function mDrift(o, n, k, par, vx, vy, pad, cb) {
  const mw = o.W + pad * 2, mh = o.H + pad * 2;
  for (let i = 0; i < n; i++) {
    const h = H32(i, k, 11), sp = .6 + h * .8;
    cb(mWrap(H32(i, k, 12) * mw + o.cx * par + o.t * vx * sp, mw) - pad, mWrap(H32(i, k, 13) * mh + o.cy * par + o.t * vy * sp, mh) - pad, i, h);
  }
}
const mSprite = (c, key, s, paint) => bgCached(c, key, s, s, paint);          // sprite quadrado s×s, pintado em unidades lógicas
const mPut = (c, im, x, y, r) => c.drawImage(im, x - r, y - r, r * 2, r * 2);   // desenha o sprite centrado, com raio r
const mGlow = (c, col) => mSprite(c, 'gl|' + col, 64, g => {                    // bolinha de luz suave (col = #rrggbb)
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col + 'ff'); gr.addColorStop(.3, col + '99'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const mBokeh = (c, col) => mSprite(c, 'bk|' + col, 64, g => {                   // disco de luz desfocada com borda mais forte (bokeh)
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, col + '44'); gr.addColorStop(.78, col + '88'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, TAU2); g.fill();
  g.strokeStyle = col + 'bb'; g.lineWidth = 1.6; g.beginPath(); g.arc(32, 32, 26, 0, TAU2); g.stroke(); });
// vinheta escura nas bordas (cacheada)
const mVig = (c, o, rgb, a = .6, from = .42) => radial(c, o, o.W * .5, o.H * .5, Math.min(o.W, o.H) * from, Math.max(o.W, o.H) * .78, [[0, `rgba(${rgb},0)`], [1, `rgba(${rgb},${a})`]]);
const mBeam = (c, col, w, h) => bgCached(c, `bm|${col}|${w}|${h}`, w, h, g => {   // feixe de luz triangular (ponta em cima), cacheado
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col + 'cc'); gr.addColorStop(.55, col + '44'); gr.addColorStop(1, col + '00');
  g.fillStyle = gr; g.beginPath(); g.moveTo(w * .43, 0); g.lineTo(w * .57, 0); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill(); });
const mFog = (c, rgb, a) => bgCached(c, `fg|${rgb}|${a}`, 512, 128, g => {          // faixa de névoa achatada, cacheada
  g.translate(256, 64); g.scale(1, .25); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 256); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 256, 0, TAU2); g.fill(); });
// feixe vertical suave (barra de luz) usado em Clementis
const mStreak = (c, rgb) => bgCached(c, 'sk|' + rgb, 40, 512, g => {
  const hg = g.createLinearGradient(0, 0, 40, 0); hg.addColorStop(0, `rgba(${rgb},0)`); hg.addColorStop(.5, `rgba(${rgb},.95)`); hg.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = hg; g.fillRect(0, 0, 40, 512); g.globalCompositeOperation = 'destination-in';
  const vg = g.createLinearGradient(0, 0, 0, 512); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.35, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = vg; g.fillRect(0, 0, 40, 512); });

const MAPS = [
  // ───────────── My Clementis: céu azul-petróleo que vira coral, bokeh de mil cores, feixes de luz e a esfera de traços ─────────────
  { id: 'clementis', name: 'My Clementis', img: 'assets/maps/clementis.webp?v=14', col: '#ff4fa8',
    desc: 'Cérebro de luz rosa flutuando no espaço.', rule: 'Ímã de Notas já começa no nível 1.',
    mod: { mag: 1 }, al: ['#ff5fb0', '#ffd1ec', '#c23aa5', '#ff2e88'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      vlinear(c, o, '#2a0f3a', '#8a2d6e');
      if (!o.game) radial(c, o, W * .5, H * 1.08, 0, H * 1.0, [[0, 'rgba(255,165,172,.85)'], [.4, 'rgba(236,96,140,.42)'], [1, 'rgba(236,96,140,0)']]);       // brilho rosa da base: só no menu
      radial(c, o, W * .28, H * .15, 0, M * .6, [[0, 'rgba(255,110,185,.34)'], [1, 'rgba(255,110,185,0)']]);
      radial(c, o, W * .78, H * .55, 0, M * .55, [[0, 'rgba(255,80,160,.22)'], [1, 'rgba(255,80,160,0)']]);
      c.globalCompositeOperation = 'lighter';
      const ray = bgCached(c, 'clm-ray', 220, 1000, g => {
        const hg = g.createLinearGradient(0, 0, 220, 0); hg.addColorStop(0, 'rgba(255,200,190,0)'); hg.addColorStop(.5, 'rgba(255,222,208,.85)'); hg.addColorStop(1, 'rgba(255,200,190,0)'); g.fillStyle = hg; g.fillRect(0, 0, 220, 1000);
        g.globalCompositeOperation = 'destination-in'; const vg = g.createLinearGradient(0, 0, 0, 1000); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = vg; g.fillRect(0, 0, 220, 1000); });
      c.save(); c.translate(W * .84 + Math.sin(t * .2) * 30 + o.cx * .05, -H * .05); c.rotate(.62); c.globalAlpha = .34; c.drawImage(ray, -110, 0, 220, M * 1.3); c.restore();
      const st = mStreak(c, '255,200,225'), st2 = mStreak(c, '255,235,235');
      for (let i = 0; i < 22; i++) {      // feixes verticais caindo
        const h = H32(i, 3, 1), L = 260 + h * 420, w = 10 + h * 26, x = mWrap(H32(i, 3, 2) * (W + 160) + o.cx * (.18 + h * .3), W + 160) - 80, y = mWrap(t * (50 + h * 110) + H32(i, 3, 4) * (H + L), H + L) - L;
        c.globalAlpha = .2 + .4 * H32(i, 3, 5); c.drawImage(i % 3 ? st : st2, x - w / 2, y, w, L);
      }
      // bokeh pequeno, médio e grande em várias cores
      const cols = ['#ffffff', '#ffc2e4', '#ffb3d9', '#ff8fc8', '#f2b8ff', '#ffc9d6'];
      [[46, 21, .1, 3, 7, .55], [34, 22, .24, 6, 14, .5], [16, 23, .45, 12, 26, .42], [7, 24, .8, 26, 44, .3]].forEach(([n, k, par, r0, rr, al]) =>
        mDrift(o, n, k, par, 4, -9, 60, (x, y, i, h) => { c.globalAlpha = al * (.5 + .5 * Math.sin(t * (.5 + h * 1.2) + h * 30)); mPut(c, mBokeh(c, cols[i % 6]), x, y, r0 + h * rr); }));
      // esfera de traços (a "esfera-cérebro" da cena do coro)
      const bx = W * .5 + o.cx * .04, by = H * .46 + o.cy * .04, R = Math.min(W, H) * .26;
      c.globalAlpha = .4; mPut(c, mGlow(c, '#ff9fc8'), bx, by, R * 1.5); c.lineWidth = 1; c.globalAlpha = .6;
      for (let i = 0; i < 14; i++) { const ph = t * .32 + i * Math.PI / 14; c.strokeStyle = i % 3 ? 'rgba(255,190,225,.3)' : 'rgba(255,245,250,.45)'; c.beginPath(); c.ellipse(bx, by, R * Math.abs(Math.cos(ph)) + .5, R, 0, 0, TAU2); c.stroke(); }
      for (let i = -2; i <= 2; i++) { const la = i * .5, rx = R * Math.cos(la); c.strokeStyle = 'rgba(255,200,230,.25)'; c.beginPath(); c.ellipse(bx, by + R * Math.sin(la), rx, rx * .22, 0, 0, TAU2); c.stroke(); }
      c.strokeStyle = 'rgba(255,230,245,.35)'; c.beginPath();
      for (let i = 0; i < 7; i++) { const a = t * (.5 + i * .13) + i * 1.7, ra = R * (.55 + .45 * H32(i, 9, 1)); c.moveTo(bx + Math.cos(a) * ra, by + Math.sin(a * 1.3) * ra * .9); c.bezierCurveTo(bx + Math.cos(a + 1) * ra * 1.2, by + Math.sin(a + 2) * ra, bx + Math.cos(a + 2.4) * ra, by + Math.sin(a + 1) * ra * 1.2, bx + Math.cos(a + 3) * ra * .8, by + Math.sin(a + 3) * ra); }
      c.stroke();
      c.globalAlpha = 1; cells(o, .7, 110, (x, y, gx, gy) => { if (H32(gx, gy, 6) < .4) return; const tw = .3 + .7 * Math.abs(Math.sin(t * 1.4 + gx * 3 + gy)); c.fillStyle = `rgba(255,240,245,${tw * .85})`; c.fillRect(x - 5, y, 11, 1); c.fillRect(x, y - 5, 1, 11); });
      c.globalCompositeOperation = 'source-over'; mVig(c, o, '48,8,40', .4, .5);
    } },

  // ───────────── Blink Gone: arena neon (azul, verde e roxo): túnel de retângulos, feixes radiais, globo de espelhos e bastões de luz ─────────────
  { id: 'blinkgone', name: 'Blink Gone', img: 'assets/maps/blinkgone.webp?v=14', col: '#2aa0ff',
    desc: 'Túnel neon de grades azuis e verdes.', rule: '+25% de XP, mas os aliens são 12% mais rápidos.',
    mod: { xp: 1.25, en: 1.12 }, al: ['#35a8ff', '#3dffb0', '#2a5cff', '#18e0ff'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      radial(c, o, W * .5, H * .5, 0, M * .78, [[0, '#0c3496'], [.32, '#0a1860'], [.7, '#050b2e'], [1, '#02030d']]);
      c.globalCompositeOperation = 'lighter';
      // feixes radiais de luz saindo do alto
      const bb = mBeam(c, '#4aa8ff', 64, 900), bp = mBeam(c, '#a05aff', 64, 900);
      for (let i = 0; i < 11; i++) { c.save(); c.translate(W * .5 + o.cx * .02, -30); c.rotate((i - 5) * .21 + Math.sin(t * .3 + i * 1.3) * .05); c.globalAlpha = .13 + .07 * Math.sin(t * .9 + i); const L = M * 1.2; c.drawImage(i % 2 ? bp : bb, -34, 0, 68, L); c.restore(); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // túnel de retângulos neon que vêm do fundo
      c.save(); c.translate(W * .5 + Math.sin(t * .27) * W * .012, H * .52); c.rotate(Math.sin(t * .2) * .08);
      const N = 15, sp = t * .42, f = Math.floor(sp), ph = sp - f, pal = ['rgba(70,150,255,', 'rgba(110,205,205,', 'rgba(90,200,255,', 'rgba(170,110,255,'];
      c.lineJoin = 'round';
      for (let k = N; k >= 0; k--) {
        // suave: linhas finas, translúcidas e de cantos redondos, com um halo largo e fraco; o centro (onde fica o jogador) some quase por completo
        const z = (k + ph) / N, sz = Math.pow(z, 2.2) * M * 1.55 + 6, id = ((k - f) % 4 + 4) % 4, fade = Math.min(1, Math.max(0, (z - .22) / .5)), a = Math.min(1, z * 2.2) * .3 * fade;
        if (a < .01) continue;
        const rw = sz, rh = sz * .84, rad = Math.max(3, sz * .07);
        c.lineWidth = 2 + z * 9; c.strokeStyle = pal[id] + a * .22 + ')'; mRR(c, -rw / 2, -sz * .42, rw, rh, rad); c.stroke();
        c.lineWidth = .7 + z * 1.8; c.strokeStyle = pal[id] + a + ')'; c.stroke();
      }
      c.restore();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = .22; mPut(c, mGlow(c, '#5fdcc8'), W * .5, H * .52, M * .17); c.globalAlpha = 1;
      // globo de espelhos
      const dr = Math.min(W, H) * .13, dx = W * .2 + mBnd(o.cx * .05, W * .08), dy = H * .2 + mBnd(o.cy * .05, H * .06);
      const ball = bgCached(c, 'bg-ball|' + (dr | 0), dr * 2 + 20, dr * 2 + 20, g => {
        g.translate(dr + 10, dr + 10); g.beginPath(); g.arc(0, 0, dr, 0, TAU2); g.clip(); const gr = g.createRadialGradient(-dr * .3, -dr * .3, dr * .1, 0, 0, dr); gr.addColorStop(0, '#6aa0ff'); gr.addColorStop(.6, '#1c2f9a'); gr.addColorStop(1, '#070b36'); g.fillStyle = gr; g.fillRect(-dr, -dr, dr * 2, dr * 2);
        g.strokeStyle = 'rgba(160,200,255,.55)'; g.lineWidth = 1; g.beginPath(); for (let i = -4; i <= 4; i++) { const yy = i * dr / 4.5; g.moveTo(-dr, yy); g.lineTo(dr, yy); const rx = dr * Math.sin(i * .3); g.moveTo(i * dr / 4.5, -dr); g.lineTo(i * dr / 4.5 * 1.1, dr); } g.stroke(); });
      c.globalAlpha = .85; c.drawImage(ball, dx - dr - 10, dy - dr - 10, dr * 2 + 20, dr * 2 + 20); c.globalAlpha = 1;
      for (let i = 0; i < 14; i++) { const a = H32(i, 5, 1) * TAU2, rr = dr * Math.sqrt(H32(i, 5, 2)) * .9, tw = Math.max(0, Math.sin(t * 3 + i * 5)); if (tw > .2) { c.fillStyle = `rgba(210,235,255,${tw * .9})`; c.fillRect(dx + Math.cos(a) * rr - 2, dy + Math.sin(a) * rr - 2, 5, 5); } }
      // ── v24: piso em perspectiva com grade neon correndo na direção da câmera ──
      { const vx = W * .5, vy = H * .5, ph2 = (t * .35) % 1; c.lineCap = 'butt';
        const fl = c.createLinearGradient(0, vy, 0, H); fl.addColorStop(0, 'rgba(20,70,200,0)'); fl.addColorStop(1, 'rgba(70,40,170,.22)'); c.fillStyle = fl; c.fillRect(0, vy, W, H - vy);
        c.lineWidth = 1.2; c.strokeStyle = 'rgba(90,200,255,1)';
        for (let i = -16; i <= 16; i++) { c.globalAlpha = .13 - Math.abs(i) * .003; c.beginPath(); c.moveTo(vx + i * W * .012, vy); c.lineTo(vx + i * W * .15, H * 1.04); c.stroke(); }
        c.strokeStyle = 'rgba(255,90,220,1)';
        for (let k = 0; k < 13; k++) { const z = (k + ph2) / 13, y = vy + Math.pow(z, 2.2) * (H - vy) * 1.05; c.globalAlpha = Math.min(.26, z * .4); c.lineWidth = .8 + z * 2; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        c.globalAlpha = 1; }
      // ── lasers varrendo de cima em ciano e magenta ──
      { c.lineCap = 'round'; const LC = ['120,235,255', '255,80,210', '130,255,190'];
        for (let i = 0; i < 6; i++) { const left = i % 2 === 0, ox = left ? W * .06 : W * .94, ang = (left ? 1 : -1) * (.5 + .55 * Math.sin(t * (.5 + i * .09) + i * 1.7)) + Math.PI / 2, L = M * 1.3, col = LC[i % 3];
          c.strokeStyle = `rgba(${col},.07)`; c.lineWidth = 9; c.beginPath(); c.moveTo(ox, -10); c.lineTo(ox + Math.cos(ang) * L, -10 + Math.sin(ang) * L); c.stroke();
          c.strokeStyle = `rgba(${col},.4)`; c.lineWidth = 1.6; c.stroke(); }
        c.lineCap = 'butt'; }
      // ── luzes do globo de espelhos: pontos coloridos girando pelo salão ──
      for (let i = 0; i < 26; i++) { const a = H32(i, 8, 1) * TAU2 + t * (.18 + H32(i, 8, 2) * .14) * (i % 2 ? 1 : -1), rr = M * (.16 + H32(i, 8, 3) * .6), px = dx + Math.cos(a) * rr, py = dy + Math.sin(a) * rr * .72;
        if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
        c.globalAlpha = .1 + .12 * Math.abs(Math.sin(t * 1.3 + i)); mPut(c, mGlow(c, i % 3 === 0 ? '#ff5adc' : i % 3 === 1 ? '#56e6ff' : '#9a7bff'), px, py, 9 + H32(i, 8, 4) * 14); }
      c.globalAlpha = 1;
      // ── bokeh neon subindo devagar ──
      mDrift(o, 20, 77, .3, 0, -26, 60, (x, y, i, h) => { c.globalAlpha = .1 + .12 * h; mPut(c, mGlow(c, i % 3 ? '#4aa8ff' : '#ff5adc'), x, y, 10 + h * 30); });
      c.globalAlpha = 1;
      // ── equalizador pulsando na base do palco ──
      { const nb = Math.ceil(W / 26); for (let i = 0; i < nb; i++) { const h = H * (.05 + .1 * (.5 + .5 * Math.sin(t * 3.1 + i * .7)) * (.55 + .45 * Math.sin(t * 1.7 + i * 1.9))); c.fillStyle = i % 2 ? 'rgba(80,190,255,.17)' : 'rgba(255,80,210,.15)'; c.fillRect(i * 26 + 3, H - h, 17, h); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(i * 26 + 3, H - h - 3, 17, 2); } }
      // pontinhos de painel de LED (meio-tom) por toda a tela
      const dots = bgCached(c, 'bg-dots|' + W + '|' + H, W, H, g => { g.fillStyle = 'rgba(110,170,255,.5)'; for (let y = 4; y < H; y += 10) for (let x = (y / 10 & 1) * 5 + 2; x < W; x += 10) g.fillRect(x, y, 1.6, 1.6); });
      c.globalAlpha = .09; c.drawImage(dots, 0, 0, W, H); c.globalAlpha = 1;
      // pacotes de dados, quadradinhos e falhas de sinal
      cells(o, .4, 150, (x, y, gx, gy) => { if (H32(gx, gy, 6) < .8) return; c.lineWidth = 1.2; c.strokeStyle = H32(gx, gy, 7) < .5 ? 'rgba(110,205,205,.14)' : 'rgba(170,110,255,.16)'; mRR(c, x, y, 10, 10, 3); c.stroke(); });
      mDrift(o, 36, 31, .45, 150, 0, 40, (x, y, i, h) => { c.fillStyle = i % 3 ? 'rgba(80,200,255,.26)' : i % 2 ? 'rgba(110,205,205,.26)' : 'rgba(180,120,255,.28)'; c.fillRect(x, y, 6 + h * 22, 2); });
      const gk = Math.floor(t * 5);
      if (H32(gk, 1, 2) > .72) for (let j = 0; j < 3; j++) { c.fillStyle = j % 2 ? 'rgba(110,205,205,.06)' : 'rgba(255,46,200,.06)'; c.fillRect(H32(gk, j, 5) * W * .5, H32(gk, j, 3) * H, W * .6, 4 + H32(gk, j, 4) * 22); }
      c.globalCompositeOperation = 'source-over';
      mVig(c, o, '1,2,10', .5);
    },
    after(c, o) { const k = o.t % 11; if (k < .14) { c.fillStyle = `rgba(150,200,255,${.3 * (1 - k / .14)})`; c.fillRect(0, 0, o.W, o.H); } } },

  // ───────────── Black Sorrow: céu azul-marinho, chuva de meteoros, feixes cruzados, anel no palco e esferas de prata ─────────────
  { id: 'blacksorrow', name: 'Black Sorrow', img: 'assets/maps/blacksorrow.webp?v=14', col: '#c9ced6',
    desc: 'Anel de prata e bolhas flutuando no vazio.', rule: 'Bolhas de prata surgem e dão um escudo contra 1 golpe.',
    mod: {}, al: ['#c9ced6', '#8c93a0', '#5d6370', '#ffffff'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      radial(c, o, W * .5, H * .6, 0, M * .8, [[0, '#14223a'], [.5, '#080e1c'], [1, '#02030a']]);
      cells(o, .2, 70, (x, y, gx, gy) => { c.fillStyle = `rgba(190,210,255,${.12 + .6 * H32(gx, gy, 3) * Math.abs(Math.sin(t * .7 + gx * 5 + gy))})`; c.fillRect(x, y, 2, 2); });
      c.globalCompositeOperation = 'lighter';
      // feixes cruzados em X subindo do palco, com névoa na base
      const bm = mBeam(c, '#9fc0ff', 120, 900);
      for (const s of [-1, 1]) { c.save(); c.translate(W * .5 + o.cx * .03, H * 1.02); c.rotate(Math.PI + s * (.55 + Math.sin(t * .2 + s) * .04)); c.globalAlpha = .17; c.drawImage(bm, -150, 0, 300, M * 1.15); c.restore(); }
      c.globalAlpha = 1; radial(c, o, W * .5, H * 1.05, 0, H * .75, [[0, 'rgba(160,195,255,.34)'], [.5, 'rgba(90,120,190,.12)'], [1, 'rgba(60,90,160,0)']]);
      // chuva de meteoros (diagonal para baixo e à esquerda)
      c.lineCap = 'round';
      for (const [n, k, par, sp, lw, al] of [[34, 41, .3, 230, 1, .5], [18, 42, .6, 380, 2, .7]]) {
        mDrift(o, n, k, par, -sp, sp * .8, 120, (x, y, i, h) => { const L = 50 + h * 120, ux = .78, uy = -.62, gr = c.createLinearGradient(x, y, x + ux * L, y + uy * L); gr.addColorStop(0, `rgba(235,245,255,${al})`); gr.addColorStop(1, 'rgba(120,160,255,0)'); c.strokeStyle = gr; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ux * L, y + uy * L); c.stroke(); });
      }
      c.lineCap = 'butt'; c.globalCompositeOperation = 'source-over';
      // anel do palco: disco escuro com aros de prata
      const rx = Math.min(W * .6, 760), ry = rx * .27, pad = 34, rcx = W * .5 + o.cx * .12, rcy = H * .72 + o.cy * .1;
      const ring = bgCached(c, 'bs-ring2|' + (rx | 0), (rx + pad) * 2, (ry + pad) * 2, (g, k) => {
        g.translate(rx + pad, ry + pad); g.fillStyle = 'rgba(2,3,8,.75)'; g.beginPath(); g.ellipse(0, 0, rx * .98, ry * .98, 0, 0, TAU2); g.fill();
        for (let i = 0; i < 12; i++) { const s = .45 + i * .045; g.strokeStyle = `rgba(190,205,230,${.05 + (i % 3 ? 0 : .08)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, rx * s, ry * s, 0, 0, TAU2); g.stroke(); }
        g.shadowColor = '#cfe0ff'; g.shadowBlur = 24 * k; [[1, 6, .75], [1.06, 1.5, .45], [.97, 1.5, .4]].forEach(([s, w, a]) => { g.strokeStyle = `rgba(226,236,255,${a})`; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, rx * s, ry * s, 0, 0, TAU2); g.stroke(); }); });
      c.drawImage(ring, rcx - rx - pad, rcy - ry - pad, (rx + pad) * 2, (ry + pad) * 2);
      // esferas de prata: pequenas de vidro ao fundo e grandes metálicas na frente
      const bub = mSprite(c, 'bs-bub2', 96, g => {
        const gr = g.createRadialGradient(36, 34, 4, 48, 48, 46); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(.25, 'rgba(190,210,235,.25)'); gr.addColorStop(.8, 'rgba(70,90,120,.2)'); gr.addColorStop(1, 'rgba(225,238,255,.6)');
        g.fillStyle = gr; g.beginPath(); g.arc(48, 48, 44, 0, TAU2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(48, 48, 43, 0, TAU2); g.stroke(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(34, 30, 10, 5, -.7, 0, TAU2); g.fill(); });
      const sph = mSprite(c, 'bs-sph', 128, g => {
        const gr = g.createRadialGradient(46, 42, 6, 64, 64, 62); gr.addColorStop(0, '#f4f8ff'); gr.addColorStop(.35, '#a9b5c8'); gr.addColorStop(.75, '#454f63'); gr.addColorStop(1, '#10151f');
        g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 60, 0, TAU2); g.fill(); g.fillStyle = 'rgba(8,12,22,.45)'; g.beginPath(); g.ellipse(76, 84, 34, 22, .5, 0, TAU2); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(42, 34, 18, 8, -.7, 0, TAU2); g.fill(); g.strokeStyle = 'rgba(220,235,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 59, 0, TAU2); g.stroke(); });
      mDrift(o, 12, 43, .22, 0, -12, 110, (x, y, i, h) => { c.globalAlpha = .5; mPut(c, bub, x + Math.sin(t * .6 + i * 2) * 14, y, 8 + h * 16); });
      mDrift(o, 5, 44, .55, 0, -18, 140, (x, y, i, h) => { c.globalAlpha = .9; mPut(c, sph, x + Math.sin(t * .5 + i * 2) * 10, y, 34 + h * 40); });
      mDrift(o, 3, 45, .95, 0, -26, 200, (x, y, i, h) => { c.globalAlpha = .9; mPut(c, sph, x + Math.sin(t * .4 + i) * 8, y, 90 + h * 60); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      mDrift(o, 40, 46, .5, 0, -8, 20, (x, y, i, h) => { c.fillStyle = `rgba(210,225,255,${.2 + .5 * Math.abs(Math.sin(t * 1.2 + i))})`; c.fillRect(x, y, 2, 2); });
      c.globalCompositeOperation = 'source-over'; mVig(c, o, '1,2,6', .6);
    } },

  // ───────────── Ruler of My Heart: lua enorme, arco de coluna vertebral e terraços de ossos empilhados ─────────────
  { id: 'ruler', name: 'Ruler of My Heart', img: 'assets/maps/ruler.webp?v=14', col: '#e8dcc0',
    desc: 'Uma lua gigante sobre fitas de osso e luz.', rule: 'Luar vigoroso: +12 de vida máxima a cada nível.',
    mod: { hpLv: 12 }, al: ['#e8dcc0', '#c7b693', '#8f7f66', '#fff2d1'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      vlinear(c, o, '#050507', '#100e0b');
      cells(o, .08, 80, (x, y, gx, gy) => { c.fillStyle = `rgba(255,248,230,${.12 + .6 * H32(gx, gy, 3) * Math.abs(Math.sin(t * .5 + gx * 4 + gy))})`; c.fillRect(x, y, 2, 2); });
      // lua enorme, com mares e crateras, e halo que pulsa em batida dupla
      const mr = Math.min(W, H) * .42, mx = W * .62 + mBnd(o.cx * .03, W * .06), my = H * .4 + mBnd(o.cy * .03, H * .05), beat = Math.max(0, Math.sin(t * 5.2)) * Math.max(0, Math.sin(t * .85 * Math.PI * 2 / 3.1));
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + .12 * Math.sin(t * 1.3); mPut(c, mGlow(c, '#fff6e0'), mx, my, mr * 1.7); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      const pad = 8, sz = 2 * (mr + pad), moon = bgCached(c, 'ruler-moon2|' + Math.round(mr), sz, sz, (g, k) => {
        g.translate(sz / 2, sz / 2); g.save(); g.beginPath(); g.arc(0, 0, mr, 0, TAU2); g.clip();
        const mg = g.createRadialGradient(-mr * .25, -mr * .25, mr * .1, 0, 0, mr); mg.addColorStop(0, '#f7f4ec'); mg.addColorStop(.7, '#d9d4c7'); mg.addColorStop(1, '#b4ad9c'); g.fillStyle = mg; g.fillRect(-mr, -mr, mr * 2, mr * 2);
        for (let i = 0; i < 22; i++) { const a = H32(i, 2, 1) * TAU2, d = Math.sqrt(H32(i, 2, 2)) * mr * .9, r = mr * (.08 + .2 * H32(i, 2, 3)); const bg = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r); bg.addColorStop(0, `rgba(105,100,90,${.14 + .14 * H32(i, 2, 4)})`); bg.addColorStop(1, 'rgba(105,100,90,0)'); g.fillStyle = bg; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU2); g.fill(); }
        for (let i = 0; i < 26; i++) { const a = H32(i, 3, 1) * TAU2, d = Math.sqrt(H32(i, 3, 2)) * mr * .92, r = mr * (.012 + .03 * H32(i, 3, 3)); g.fillStyle = 'rgba(120,115,104,.28)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU2); g.fill(); g.strokeStyle = 'rgba(255,255,248,.3)'; g.lineWidth = 1; g.beginPath(); g.arc(Math.cos(a) * d - .5, Math.sin(a) * d - .5, r, 3.5, 5.5); g.stroke(); }
        g.restore(); });
      c.drawImage(moon, mx - sz / 2, my - sz / 2, sz, sz);
      if (beat > .01) { c.strokeStyle = `rgba(255,246,224,${beat * .3})`; c.lineWidth = 4; c.beginPath(); c.arc(mx, my, mr * (1.02 + beat * .06), 0, TAU2); c.stroke(); }
      // arco de coluna vertebral cruzando o céu
      const ax = W * .45 + mBnd(o.cx * .07, W * .1), ay = H * 1.25 + mBnd(o.cy * .07, H * .08), arx = W * .72, ary = H * 1.1;
      c.lineCap = 'butt'; c.strokeStyle = 'rgba(58,54,46,.92)'; c.lineWidth = 26; c.setLineDash([20, 4]); c.beginPath(); c.ellipse(ax, ay, arx, ary, 0, Math.PI * 1.08, Math.PI * 1.9); c.stroke();
      c.strokeStyle = 'rgba(190,180,158,.55)'; c.lineWidth = 4; c.setLineDash([20, 24]); c.beginPath(); c.ellipse(ax, ay - 7, arx, ary, 0, Math.PI * 1.08, Math.PI * 1.9); c.stroke(); c.setLineDash([]);
      // terraços de osso (camadas onduladas) em parallax
      const bands = [[.1, .66, 34, '#403a2f', '#17140f'], [.2, .72, 30, '#6b6352', '#201c15'], [.34, .79, 28, '#9d927a', '#2c271e'], [.5, .87, 24, '#d8ccaa', '#3b3427'], [.7, .95, 18, '#f1e6c4', '#57503f']];
      bands.forEach(([par, yb, amp, top, bot], k) => {
        const ox = o.cx * par, oy = mBnd(o.cy * par * .4, H * .035) * (1 + par), base = H * yb + oy;   // deslocamento vertical limitado: o chão fica sempre embaixo, em qualquer posição do mapa c.beginPath(); c.moveTo(-20, H + 20);
        for (let x = -20; x <= W + 24; x += 20) { const u = x - ox; c.lineTo(x, base + Math.sin(u * .006 + k * 2) * amp + Math.sin(u * .017 + k) * amp * .35 + Math.sin(u * .0023 + k * 3) * amp * .8); }
        c.lineTo(W + 24, H + 20); c.closePath(); const gr = c.createLinearGradient(0, base - amp, 0, base + H * .12); gr.addColorStop(0, top); gr.addColorStop(1, bot); c.fillStyle = gr; c.fill();
        c.strokeStyle = 'rgba(255,246,220,.42)'; c.lineWidth = 2; c.beginPath();
        for (let x = -20; x <= W + 24; x += 20) { const u = x - ox, y = base + Math.sin(u * .006 + k * 2) * amp + Math.sin(u * .017 + k) * amp * .35 + Math.sin(u * .0023 + k * 3) * amp * .8; x < -19 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); });
      c.globalCompositeOperation = 'lighter';
      mDrift(o, 50, 51, .6, 5, -14, 20, (x, y, i, h) => { c.fillStyle = `rgba(255,${215 + h * 30 | 0},150,${.2 + .5 * Math.abs(Math.sin(t * 1.3 + i))})`; const s = 1.5 + h * 2.5; c.fillRect(x, y, s, s); });
      c.globalCompositeOperation = 'source-over'; mVig(c, o, '2,2,2', .55);
    } },

  // ───────────── Cure: breu esfumaçado, chuva fina, discos achatados de borda branca, pilares de luz ─────────────
  { id: 'cure', name: 'Cure', img: 'assets/maps/cure.webp?v=14', col: '#6fe0f0',
    desc: 'Plataformas de vidro flutuando numa névoa azulada, sob uma aurora.', rule: 'Pilares de luz caem sobre os aliens. Eles têm +15% de vida.',
    mod: { hp: 1.15 }, al: ['#6fe0f0', '#9ab3c2', '#4a6f86', '#d5f6ff'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      // céu azul-petróleo com aurora suave e uma lua distante
      vlinear(c, o, '#05202c', '#1a4150');
      radial(c, o, W * .5, -H * .08, 0, H * .95, [[0, 'rgba(120,255,235,.34)'], [.5, 'rgba(70,170,220,.13)'], [1, 'rgba(0,0,0,0)']]);
      radial(c, o, W * .88, H * .12, 0, H * .62, [[0, 'rgba(190,150,255,.2)'], [1, 'rgba(0,0,0,0)']]);
      c.globalCompositeOperation = 'lighter';
      { const mx = W * .74 + mBnd(o.cx, 60) * .12, my = H * .2 + mBnd(o.cy, 60) * .12;
        c.globalAlpha = .55 + .1 * Math.sin(t * .5); mPut(c, mGlow(c, '#aef4ff'), mx, my, M * .17); c.globalAlpha = .9; mPut(c, mGlow(c, '#ffffff'), mx, my, M * .05); }
      // estrelas distantes piscando
      c.globalAlpha = 1; mDrift(o, 46, 71, .02, 0, 0, 20, (x, y, i, h) => { if (y > H * .6) return; c.globalAlpha = .25 + .55 * Math.abs(Math.sin(t * (.5 + h * 1.3) + h * 30)); mPut(c, mGlow(c, '#dffcff'), x, y, 2 + h * 3.5); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      const fogA = mFog(c, '120,205,220', .3), fogB = mFog(c, '170,150,230', .2);
      mDrift(o, 7, 61, .12, 9, 0, 340, (x, y, i, h) => { const w = 700 + h * 600; c.globalAlpha = .7; c.drawImage(i % 3 === 2 ? fogB : fogA, x - w / 2, y - w * .13, w, w * .26); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      const bm = mBeam(c, '#bff6ff', 90, 900), bm2 = mBeam(c, '#e2d2ff', 90, 900);
      [[.12, .26, .24, 0], [.3, .32, .16, 1], [.62, -.22, .15, 0], [.86, -.3, .2, 1]].forEach(([p, rot, a, v], i) => { c.save(); c.translate(W * p + o.cx * .04, -40); c.rotate(rot + Math.sin(t * .3 + i) * .025); c.globalAlpha = a * (.8 + .2 * Math.sin(t * .6 + i)); c.drawImage(v ? bm2 : bm, -60, 0, 120, M * 1.2); c.restore(); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // discos finos flutuando, com borda da frente brilhante e luz azulada por baixo
      const disc = (x, y, rx, a, glint) => {
        const ry = rx * .1, th = rx * .05; c.globalAlpha = a;
        if (glint) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * .22; mPut(c, mGlow(c, '#6fe0f0'), x, y + ry * 2.2, rx * .95); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; }
        c.fillStyle = 'rgb(22,36,48)'; c.beginPath(); c.ellipse(x, y + th, rx, ry, 0, 0, Math.PI); c.lineTo(x - rx, y); c.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
        const gr = c.createLinearGradient(0, y - ry, 0, y + ry); gr.addColorStop(0, 'rgb(158,182,198)'); gr.addColorStop(1, 'rgb(54,74,90)'); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU2); c.fill();
        c.strokeStyle = 'rgba(225,252,255,.9)'; c.lineWidth = glint ? 2.2 : 1.2; c.beginPath(); c.ellipse(x, y + th * .4, rx, ry, 0, .15, Math.PI - .15); c.stroke();
        if (glint) { c.strokeStyle = 'rgba(111,224,240,.55)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, rx * .62, ry * .6, 0, 0, TAU2); c.stroke();
          c.globalCompositeOperation = 'lighter'; mPut(c, mGlow(c, '#ffffff'), x + rx * .3, y + ry * .9, 12 + 6 * Math.sin(t * 2 + x)); c.globalCompositeOperation = 'source-over'; } };
      cells(o, .3, 280, (x, y, gx, gy) => { if (H32(gx, gy, 5) < .4) return; disc(x, y + Math.sin(t * .5 + gx * 3) * 6, 44 + H32(gx, gy, 6) * 50, .55, false); });
      // pilares de luz (cilindros com halo ciano e anel de luz na base)
      cells(o, .5, 520, (x, y, gx, gy) => { if (H32(gx, gy, 8) < .66) return; const h = 130 + H32(gx, gy, 9) * 80, w = 30;
        const gr = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, 'rgba(80,120,140,.92)'); gr.addColorStop(.5, 'rgba(245,253,255,.98)'); gr.addColorStop(1, 'rgba(60,100,120,.92)'); c.fillStyle = gr; c.fillRect(x - w / 2, y - h, w, h);
        c.fillStyle = 'rgba(245,252,255,.96)'; c.beginPath(); c.ellipse(x, y - h, w / 2, 5, 0, 0, TAU2); c.fill();
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = .45; mPut(c, mGlow(c, '#aef4ff'), x, y - h * .5, 78); c.globalAlpha = .5 + .2 * Math.sin(t * 1.6 + gx); mPut(c, mGlow(c, '#6fe0f0'), x, y, 36);
        c.globalAlpha = .55; c.strokeStyle = '#bff6ff'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, w * .9, 6, 0, 0, TAU2); c.stroke();
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; });
      cells(o, .65, 330, (x, y, gx, gy) => { if (H32(gx, gy, 5) < .4) return; disc(x, y + Math.sin(t * .8 + gx * 3) * 8, 80 + H32(gx, gy, 6) * 70, .97, true); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      // vaga-lumes de luz subindo e chuva fina prateada
      mDrift(o, 34, 67, .18, 4, -16, 30, (x, y, i, h) => { c.globalAlpha = .3 + .5 * Math.abs(Math.sin(t * (.7 + h) + h * 40)); mPut(c, mGlow(c, i % 3 ? '#9ff6ff' : '#e8d8ff'), x + Math.sin(t * .6 + h * 20) * 12, y, 3 + h * 5); });
      c.globalAlpha = 1; c.strokeStyle = 'rgba(205,235,250,.2)'; c.lineWidth = 1; c.beginPath(); mDrift(o, 80, 63, .1, -30, 880, 30, (x, y, i, h) => { c.moveTo(x, y - 14 - h * 14); c.lineTo(x - 1.5, y); }); c.stroke();
      c.globalCompositeOperation = 'source-over';
      // névoa rasteira clara na frente e luz subindo do chão
      radial(c, o, W * .5, H * 1.1, 0, H * .85, [[0, 'rgba(110,210,225,.34)'], [1, 'rgba(0,0,0,0)']]);
      c.globalAlpha = .55; mDrift(o, 3, 77, .3, 14, 0, 360, (x, y, i, h) => { const w = 900 + h * 500; c.drawImage(fogA, x - w / 2, H * (.78 + h * .18) - w * .12, w, w * .24); }); c.globalAlpha = 1;
      mVig(c, o, '2,8,14', .55);
    } },

  // ───────────── Karma: palco em chamas — céu negro-avermelhado, treliças de metal, línguas de fogo, brasas e lava pingando ─────────────
  { id: 'karma', name: 'Karma', img: 'assets/maps/karma.webp?v=14', col: '#ff5a2a',
    desc: 'Um palco em chamas sob um céu negro-avermelhado.', rule: 'Retribuição: ao sofrer dano, uma onda de fogo devolve golpes aos aliens por perto. Aliens têm +10% de vida.',
    mod: { hp: 1.1 }, al: ['#ff5a2a', '#ffb347', '#a3182b', '#ffe3b0'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H), bx = mBnd(o.cx, W * .12), by = mBnd(o.cy, H * .08);
      // céu: do negro ao vinho, com o calor subindo do horizonte
      vlinear(c, o, '#06010a', '#2a0a10');
      radial(c, o, W * .5, H * 1.05, 0, H * 1.15, [[0, 'rgba(255,150,45,.78)'], [.28, 'rgba(235,70,24,.42)'], [.65, 'rgba(140,22,18,.16)'], [1, 'rgba(60,6,10,0)']]);
      // a Roda do Karma: mandala gigante e lenta no céu (cacheada, só é girada)
      const wr = Math.min(W, H) * .52, ws = Math.ceil(wr * 2 + 16);
      const wheel = bgCached(c, 'k-wheel|' + Math.round(wr), ws, ws, g => {
        g.translate(ws / 2, ws / 2); g.lineCap = 'round';
        const ring = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU2); g.stroke(); };
        ring(wr, 5, 'rgba(255,175,70,.85)'); ring(wr * .93, 1.5, 'rgba(255,110,50,.6)'); ring(wr * .66, 3, 'rgba(255,150,60,.65)'); ring(wr * .38, 2.4, 'rgba(255,110,50,.7)'); ring(wr * .12, 3, 'rgba(255,200,110,.9)');
        for (let i = 0; i < 12; i++) { const a = i * TAU2 / 12; g.strokeStyle = 'rgba(255,140,55,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * wr * .12, Math.sin(a) * wr * .12); g.lineTo(Math.cos(a) * wr * .93, Math.sin(a) * wr * .93); g.stroke();
          g.fillStyle = 'rgba(255,215,130,.95)'; g.beginPath(); g.arc(Math.cos(a) * wr, Math.sin(a) * wr, 7, 0, TAU2); g.fill(); }
        for (let i = 0; i < 72; i++) { const a = i * TAU2 / 72, r1 = wr * .93, r2 = wr * (i % 6 ? .96 : .99); g.strokeStyle = 'rgba(255,190,100,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke(); }
        for (let i = 0; i < 6; i++) { const a = i * TAU2 / 6 + .26; g.strokeStyle = 'rgba(255,120,55,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, wr * .52, a, a + .5); g.stroke(); g.beginPath(); g.arc(0, 0, wr * .78, a + .3, a + .9); g.stroke(); }
      });
      const wx = W * .5 + bx * .05, wy = H * .4 + by * .05;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + .1 * Math.sin(t * .8); mPut(c, mGlow(c, '#ff7a30'), wx, wy, wr * 1.25); c.globalAlpha = .55;
      c.save(); c.translate(wx, wy); c.rotate(t * .045); c.drawImage(wheel, -ws / 2, -ws / 2, ws, ws); c.restore();
      c.save(); c.translate(wx, wy); c.rotate(-t * .07); c.globalAlpha = .28; c.drawImage(wheel, -ws * .31, -ws * .31, ws * .62, ws * .62); c.restore();
      c.globalAlpha = 1;
      // feixes de luz quente
      const bm = mBeam(c, '#ff8a3a', 120, 900);
      [[.12, -.5, .1], [.5, .02, .08], [.88, .5, .1]].forEach(([p, rot, a], i) => { c.save(); c.translate(W * p + bx * .03, -30); c.rotate(rot + Math.sin(t * .3 + i * 2) * .04); c.globalAlpha = a * (.8 + .2 * Math.sin(t * .6 + i)); c.drawImage(bm, -90, 0, 180, M * 1.2); c.restore(); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // silhuetas do palco em ruínas: colunas e arcos com borda iluminada pelo fogo
      const col = (par, base, hMin, hVar, cw, k, fill) => {
        const sz = cw * 3.4, n = Math.ceil(W / sz) + 3, ox = bx * par;
        for (let i = -1; i < n; i++) {
          const x = mWrap(i * sz + ox, n * sz) - sz, hh = (hMin + hVar * H32(i, k, 1)) * H, y0 = base - hh, w = cw * (.8 + .5 * H32(i, k, 2));
          if (H32(i, k, 3) < .28) continue;
          c.fillStyle = fill; c.fillRect(x, y0, w, hh + 40);
          c.fillStyle = 'rgba(255,110,45,.5)'; c.fillRect(x, y0, 2.5, hh + 40);
          c.fillStyle = fill; c.fillRect(x - 6, y0 - 8, w + 12, 10);
          if (H32(i, k, 4) > .55) { c.strokeStyle = fill; c.lineWidth = 12; c.beginPath(); c.arc(x + w + sz * .5 - w * .5, y0 + 10, sz * .5, Math.PI, TAU2); c.stroke(); }
        }
      };
      col(.1, H * .88 + by * .02, .26, .16, 38, 21, 'rgba(18,4,8,.9)');
      col(.22, H * .95 + by * .04, .14, .12, 52, 22, 'rgba(8,1,4,.96)');
      // chão de lava: brilho do fundo e rachaduras que acompanham o mapa (dão noção de movimento)
      const lg = bgCached(c, 'k-lava|' + W + '|' + H, W, H * .4, g => { const gr = g.createLinearGradient(0, 0, 0, H * .4); gr.addColorStop(0, 'rgba(40,6,8,0)'); gr.addColorStop(.55, 'rgba(110,20,14,.42)'); gr.addColorStop(1, 'rgba(255,120,36,.52)'); g.fillStyle = gr; g.fillRect(0, 0, W, H * .4); });
      c.drawImage(lg, 0, H * .6, W, H * .4);
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      cells(o, 1, 190, (x, y, gx, gy) => {
        if (H32(gx, gy, 8) < .35) return; const a0 = H32(gx, gy, 9) * TAU2, fl = .5 + .5 * Math.sin(t * 1.3 + gx * 3 + gy * 2);
        c.strokeStyle = `rgba(255,${100 + 70 * fl | 0},40,${.1 + .12 * fl})`; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y);
        for (let k = 1; k <= 3; k++) c.lineTo(x + Math.cos(a0 + (H32(gx, gy, 10 + k) - .5) * 1.6) * 24 * k, y + Math.sin(a0 + (H32(gx, gy, 14 + k) - .5) * 1.6) * 24 * k); c.stroke();
      });
      // lava pingando do alto
      const drip = bgCached(c, 'k-drip2', 26, 300, g => { const gr = g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, 'rgba(255,90,20,0)'); gr.addColorStop(.7, 'rgba(255,120,30,.55)'); gr.addColorStop(1, 'rgba(255,230,150,.95)'); g.fillStyle = gr; g.beginPath(); g.moveTo(10, 0); g.lineTo(16, 0); g.lineTo(22, 280); g.quadraticCurveTo(13, 300, 4, 280); g.closePath(); g.fill(); });
      mDrift(o, 6, 81, .3, 0, 110, 300, (x, y, i, h) => { c.globalAlpha = .4 + .25 * h; c.drawImage(drip, x - 13, y - 300, 26 * (.7 + h * .6), 300 * (.6 + h * .5)); });
      // línguas de fogo (sprites com degradê vertical): três camadas em parallax
      const tongue = bgCached(c, 'k-tongue', 64, 192, g => { const gr = g.createLinearGradient(0, 192, 0, 0); gr.addColorStop(0, 'rgba(255,235,160,.95)'); gr.addColorStop(.35, 'rgba(255,140,40,.85)'); gr.addColorStop(.75, 'rgba(210,50,20,.5)'); gr.addColorStop(1, 'rgba(120,10,10,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(2, 192); g.bezierCurveTo(2, 120, 20, 90, 32, 0); g.bezierCurveTo(44, 90, 62, 120, 62, 192); g.closePath(); g.fill(); });
      for (const [sc, al, par, ph0, gap] of [[1.25, .38, .35, 0, 54], [.95, .46, .5, 1.7, 46], [.6, .5, .66, 3.1, 40]]) {
        const nf = Math.ceil(W / gap) + 3; c.globalAlpha = al;
        for (let i = -1; i < nf; i++) {
          const x0 = mWrap(i * gap + bx * par, nf * gap) - gap, f = Math.sin(t * 3 + i * 1.7 + ph0), hh = (110 + 120 * H32(i, 6, 1)) * sc * (.82 + .18 * f), w = 54 * sc * (.9 + .15 * Math.sin(t * 2 + i)), sway = Math.sin(t * 2.2 + i + ph0) * w * .3;
          c.save(); c.translate(x0 + sway, H + 4); c.transform(1, 0, sway / (hh + 1) * -.5, 1, 0, 0); c.drawImage(tongue, -w / 2, -hh, w, hh); c.restore();
        }
      }
      c.globalAlpha = 1;
      // brasas e faíscas brilhantes subindo
      const em = mGlow(c, '#ffa13a');
      mDrift(o, 46, 82, .6, 8, -70, 20, (x, y, i, h) => { const tw = .35 + .6 * Math.abs(Math.sin(t * 2.5 + i * 3)), r = 3 + h * 6; c.globalAlpha = tw; mPut(c, em, x + Math.sin(t * 1.4 + i) * 12, y, r); });
      mDrift(o, 26, 83, .9, 14, -120, 20, (x, y, i, h) => { c.fillStyle = `rgba(255,${190 + h * 55 | 0},110,${.5 + .4 * Math.abs(Math.sin(t * 3 + i))})`; const s2 = 1.2 + h * 1.8; c.fillRect(x + Math.sin(t * 1.8 + i * 2) * 14, y, s2, s2); });
      c.globalAlpha = 1;
      // ondas de calor: faixas claras e fracas subindo devagar
      for (let i = 0; i < 4; i++) { const y = mWrap(H * (.55 + i * .13) - t * 14 * (1 + i * .3), H * .5) + H * .5, a = .035 + .02 * Math.sin(t + i); c.fillStyle = `rgba(255,170,90,${a})`; c.fillRect(0, y, W, 3 + i); }
      c.globalCompositeOperation = 'source-over'; mVig(c, o, '5,0,0', .55);
    } },

  // ───────────── Unknown: arena preta com multidão de luzes, névoa e feixes verde-azulados, lasers vermelhos e glifos ─────────────
  { id: 'unknown', name: 'Unknown', img: 'assets/maps/unknown.webp?v=14', col: '#38e0d0',
    desc: 'Uma arena na escuridão, com milhares de luzes na plateia.', rule: 'Anomalia a cada 25s: chuva de notas, cura, aliens lentos… ou uma emboscada.',
    mod: {}, al: ['#38e0d0', '#e6fffb', '#1f8f9a', '#ff3b5c'],
    draw(c, o) {
      const W = o.W, H = o.H, t = o.t, M = Math.max(W, H);
      radial(c, o, W * .5, H * .6, 0, M * .75, [[0, '#041c1f'], [.45, '#020d10'], [1, '#010405']]);
      const fog = mFog(c, '40,190,180', .17); mDrift(o, 6, 91, .15, 8, 0, 360, (x, y, i, h) => { const w = 700 + h * 700; c.globalAlpha = .7; c.drawImage(fog, x - w / 2, y - w * .13, w, w * .26); }); c.globalAlpha = 1;
      c.globalCompositeOperation = 'lighter';
      // feixes teal vindo dos cantos
      const bm = mBeam(c, '#3ee8d6', 110, 900);
      [[.05, -.55, .16], [.95, .55, .16], [.3, -.18, .07], [.7, .18, .07]].forEach(([p, rot, a], i) => { c.save(); c.translate(W * p + o.cx * .03, -30); c.rotate(rot + Math.sin(t * .35 + i * 2) * .04); c.globalAlpha = a * (.8 + .2 * Math.sin(t * .7 + i)); c.drawImage(bm, -90, 0, 180, M * 1.25); c.restore(); });
      c.globalAlpha = 1;
      // a plateia: milhares de pontinhos de luz em perspectiva
      const hz = H * .58;
      for (let r = 0; r < 12; r++) {
        const z = (r + 1) / 12, y = hz + Math.pow(z, 1.9) * H * .5 + mBnd(o.cy * .04, H * .04) * z, gap = 9 + z * z * 34, sz = 1 + z * 2.6, ox = o.cx * (.06 + z * .2), n = Math.ceil(W / gap) + 2;
        for (let i = 0; i < n; i++) { const hsh = H32(i, r, 3), tw = .35 + .65 * Math.abs(Math.sin(t * (.8 + hsh * 2.2) + hsh * 40)); if (hsh < .12) continue;
          c.fillStyle = `rgba(235,255,252,${Math.min(1, tw * (.4 + z * .55))})`; c.fillRect(mWrap(i * gap + hsh * gap + ox, n * gap) - gap, y + (hsh - .5) * gap * .5, sz, sz); }
      }
      radial(c, o, W * .5, hz, 0, W * .5, [[0, 'rgba(120,255,240,.13)'], [1, 'rgba(120,255,240,0)']]);
      // lasers vermelhos
      for (const [yy, ph] of [[.4, 0], [.76, 2]]) { const y = H * yy + Math.sin(t * .3 + ph) * H * .03 + mBnd(o.cy * .05, H * .05);
        const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,40,70,0)'); gr.addColorStop(.5, 'rgba(255,70,95,.9)'); gr.addColorStop(1, 'rgba(255,40,70,0)'); c.fillStyle = gr; c.fillRect(0, y - 1, W, 2.5); c.globalAlpha = .45; c.fillRect(0, y - 4, W, 8); c.globalAlpha = 1;
        c.globalAlpha = .8; mPut(c, mGlow(c, '#ff3b5c'), W * (.5 + Math.sin(t * .4 + ph) * .1), y, 46); c.globalAlpha = 1; }
      c.fillStyle = 'rgba(235,255,252,.35)'; c.fillRect(W * .5 + o.cx * .02, 0, 1, H);
      // barras de neon verticais
      for (const [xp, hh, yp] of [[.04, 170, .3], [.07, 100, .6], [.1, 140, .16], [.9, 150, .24], [.93, 110, .56], [.96, 170, .12]]) { const x = W * xp + o.cx * .15, y = H * yp, a = .5 + .4 * Math.sin(t * 1.4 + xp * 30); c.fillStyle = `rgba(110,255,240,${a})`; c.fillRect(x, y, 3, hh); c.globalAlpha = a * .5; mPut(c, mGlow(c, '#38e0d0'), x + 1.5, y + hh / 2, 26); c.globalAlpha = 1; }
      // fileira de símbolos brancos no alto (olhos, anéis, cruzes, triângulos)
      c.strokeStyle = 'rgba(235,255,252,.7)'; c.fillStyle = 'rgba(235,255,252,.7)'; c.lineWidth = 1.5;
      for (let i = 0; i < 18; i++) { const x = mWrap(i * (W + 80) / 17 + o.cx * .12 + t * 6, W + 80) - 40, y = 36 + Math.sin(i * 1.7 + t * .4) * 12 + (i % 3) * 14, k = i % 5, s = 8 + (i % 4) * 2;
        c.beginPath(); if (k === 0) { c.ellipse(x, y, s * 1.4, s * .7, 0, 0, TAU2); c.stroke(); c.beginPath(); c.arc(x, y, s * .3, 0, TAU2); c.fill(); } else if (k === 1) { c.arc(x, y, s, 0, TAU2); c.stroke(); } else if (k === 2) { c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke(); } else if (k === 3) { c.moveTo(x, y - s); c.lineTo(x + s, y + s * .8); c.lineTo(x - s, y + s * .8); c.closePath(); c.stroke(); } else { c.arc(x, y, s * .45, 0, TAU2); c.fill(); } }
      c.globalCompositeOperation = 'source-over'; mVig(c, o, '0,2,3', .62);
    },
    after(c, o) { const k = o.t % 13; if (k < .09) { c.fillStyle = `rgba(215,255,250,${.2 * (1 - k / .09)})`; c.fillRect(0, 0, o.W, o.H); } } },
];

// Três chefes por palco, em rotação: o 1º aparece aos 75s, o 2º 100s depois, o 3º mais 100s depois, e então volta ao 1º (mais forte).
// Desenho e ataques ficam em game.js (BOSS e bossAI), indexados pelo id do chefe. spd/r são opcionais (multiplicador de velocidade / raio).
const BOSSES = {
  clementis: [
    { id: 'clementis', name: 'Soberana Sináptica', sub: 'O cérebro que nunca dorme', col: '#ff4fa8', hint: 'Anéis de pulso com brecha e neurônios-torreta que cercam você.' },
    { id: 'clementis_b', name: 'Clematis Eterna', sub: 'A flor que floresce no silêncio', col: '#ff8fd0', hint: 'Sementes que desabrocham em pétalas, raízes em anéis e trepadeira em espiral.' },
    { id: 'clementis_c', name: 'Axônio Desperto', sub: 'O pensamento que não se contém', col: '#c23aa5', hint: 'Raio sináptico com pulsos, dendritos que se ramificam e investida.' }
  ],
  blinkgone: [
    { id: 'bg_glitch', name: 'Glitch, o Erro Vivo', sub: 'Um bug que aprendeu a andar', col: '#18ff7a', hint: 'Tiros RGB, rasgos de tela, clone explosivo; na fase 2 divide-se em três versões coloridas.', r: 70 },
    { id: 'bg_sentinela', name: 'SENTINELA-09', sub: 'Ela vê antes de você existir', col: '#18ff7a', hint: 'Canhões alternados, lente que trava a mira (fica vermelha) e raios, chuva de dados e núcleo exposto.', r: 72, spd: .7 },
    { id: 'bg_diva', name: 'Diva do Esquecimento', sub: 'Todo show termina em silêncio', col: '#b04bff', hint: 'Fitas de energia giratórias, melodia em anéis, Blink Gone em fragmentos e muro com brecha.', r: 58, spd: 1.05 }
  ],
  blacksorrow: [
    { id: 'bs_nemesis', name: 'Nêmesis, o Coração do Vazio', sub: 'Um pedaço do universo que pulsa', col: '#4fb8ff', hint: 'Pulsos do núcleo, asas de estilhaços e poço de gravidade; na fase 2 o núcleo fica vermelho e o vazio se fecha sobre você.', r: 68, spd: .85 },
    { id: 'bs_astra', name: 'Astra, a Última Estrela', sub: 'A luz que ainda não se apagou', col: '#9fd0ff', hint: 'Chuva de estrelas, constelação que liga pontos em volta de você, satélites e supernova em raios.', r: 58 },
    { id: 'bs_espectro', name: 'O Último Espectro', sub: 'Sombra de uma sombra', col: '#9a8cff', hint: 'Mãos de sombra teleguiadas, cópias distorcidas que atiram e sumiço com reaparição perto de você.', r: 58, spd: 1.05 }
  ],
  ruler: [
    { id: 'ru_veyron', name: 'Imperador Veyron', sub: 'Quem usa a coroa não pede', col: '#ffd86a', hint: 'Golpes de espada em cone, investida real, muralha de decretos; na fase 2 a armadura racha e a energia roxa vaza.', r: 64 },
    { id: 'ru_madame', name: 'Madame Marionete', sub: 'Cada fio tem um dono', col: '#d83a4a', hint: 'Fios dourados ligados a você, marionetes que investem e valsa de tiros em espiral.', r: 58 },
    { id: 'ru_idolo', name: 'O Ídolo Perfeito', sub: 'O sorriso que nunca falha', col: '#fff3c4', hint: 'Holofotes, rostos holográficos que atiram, pose em onda dourada e clarão de palco.', r: 58, spd: .95 }
  ],
  cure: [
    { id: 'cu_malachi', name: 'Doutor Malachi', sub: 'A cirurgia nunca termina', col: '#7fd6ee', hint: 'Bisturis em leque, incisão em cruz, seringas teleguiadas e hélice de raios; na fase 2 a coluna se abre.', r: 68, spd: .8 },
    { id: 'cu_zero', name: 'Paciente Zero', sub: 'De onde tudo começou', col: '#6aa7ff', hint: 'Punho gigante que esmaga, tentáculos em corrente, esporos que voltam e infectados.', r: 72, spd: .9 },
    { id: 'cu_coracao', name: 'Coração Artificial', sub: 'Bate por quem não bate mais', col: '#ff4a5a', hint: 'Batimento duplo em onda, gotejamento, cabos em estrela e satélites; o vidro racha conforme perde vida.', r: 62, spd: .5 }
  ],
  karma: [
    { id: 'ka_inferno', name: 'Inferno, o Julgamento', sub: 'Cada chama é uma sentença', col: '#ff5a1f', hint: 'Meteoros de lava, pancada no chão, erupções e sopro em leque; na fase 2 o corpo fica incandescente.', r: 74, spd: .8 },
    { id: 'ka_abaddon', name: 'General Abaddon', sub: 'A ordem é queimar tudo', col: '#ff3b3b', hint: 'Rajadas de fuzil, golpe de espada de energia, mira travada, investida e soldados.', r: 64 },
    { id: 'ka_fenix', name: 'Fênix Carmesim', sub: 'Do fogo, sempre de volta', col: '#ff3b2a', hint: 'Chuva de penas, mergulho em chamas, muralha de fogo e Renascimento na fase final.', r: 66, spd: 1.1 }
  ],
  unknown: [
    { id: 'un_predador', name: 'O Predador Sem Nome', sub: 'Você só o vê quando já é tarde', col: '#ff3b5c', hint: 'Fica invisível (só as marcas vermelhas), reaparece e salta; garras, rugido e caça com mira.', r: 72, spd: 1.1 },
    { id: 'un_till', name: 'O Reflexo de Till', sub: 'Ele é o que você teme ser', col: '#e6e6f0', hint: 'Sombra que repete o seu caminho, cortes, reflexos que atiram e braços da sombra na fase 2.', r: 54, spd: .95 },
    { id: 'un_experimento', name: 'O Último Experimento', sub: 'Evoluir é a única regra', col: '#b8ff4a', hint: 'Pétalas de raios, tentáculos, esporos, mutantes e Evolução: cresce a cada fase.', r: 76, spd: .75 }
  ],
  unknown_old: [
    { id: 'unknown', name: 'Olho do Vazio', sub: 'Ele já sabia que você viria', col: '#38e0d0', hint: 'Olhar que persegue com feixe, vigias e zonas sob os pés.' },
    { id: 'unknown_b', name: 'Ceifador de Fendas', sub: 'Cada corte é uma porta', col: '#ff3b5c', hint: 'Cortes de fenda atravessando a tela, estacas das patas, portais gêmeos, salto atrás de você e jaula de vazio.', spd: 1.1 },
    { id: 'unknown_c', name: 'Estática', sub: 'Sinal sem origem', col: '#e6fffb', hint: 'Tiros-fantasma de pontos de ruído, grade instável e sumiço com teleportes.', spd: .9 }
  ]
};
// Espécies de cada palco: fam = família de silhuetas dos aliens comuns | n/d = espécie nativa (nome e ataque). O comportamento fica em game.js (nativeAI).
const NATIVES = {
  clementis: { fam: 'sinaptozoários (medusas com cérebro à mostra)', n: 'Medusa Sináptica', d: 'flutua e solta anéis de pulsos rosa.' },
  blinkgone: { fam: 'criaturas digitais e máquinas de vigilância', n: 'Pixel Corrompido', d: 'blocos que somem e reaparecem perto de você.', v: [['Pixel Corrompido', 'blocos que somem e reaparecem perto de você.'], ['Drone de Vigilância', 'trava a mira (lente vermelha) e dispara um raio.'], ['Dançarino Neon', 'arranca veloz e solta um Flash de luz.']] },
  blacksorrow: { fam: 'criaturas de vazio e cristais de estrela', n: 'Fragmento Estelar', d: 'atira estilhaços e racha em dois ao morrer.', v: [['Fragmento Estelar', 'atira estilhaços e racha em dois ao morrer.'], ['Observador do Vazio', 'vira partículas, reaparece e lança um olhar azul.'], ['Parasita Cósmico', 'solta esporos azuis que perseguem.']] },
  ruler: { fam: 'súditos de porcelana, armadura e máscaras', n: 'Marionete Real', d: 'fios dourados em linha até você.', v: [['Marionete Real', 'fios dourados em linha até você.'], ['Guarda Imperial', 'avisa e crava a lança numa investida.'], ['Ilusionista', 'deixa uma ilusão que explode e abre um leque de fitas.']] },
  cure: { fam: 'pacientes, máquinas e parasitas de hospital', n: 'Paciente Infectado', d: 'deixa poças tóxicas pelo caminho.', v: [['Paciente Infectado', 'deixa poças tóxicas pelo caminho.'], ['Enfermeiro Mecânico', 'investida rápida e três bisturis.'], ['Parasita Cirúrgico', 'salta em cima de você.']] },
  karma: { fam: 'cinzas, soldados e feras de lava', n: 'Cinzento', d: 'deixa marcas de cinzas queimando.', v: [['Cinzento', 'deixa marcas de cinzas queimando.'], ['Soldado da Opressão', 'tiros de energia e granada incendiária.'], ['Devorador de Chamas', 'investida que deixa fogo no chão.']] },
  unknown: { fam: 'horrores do palco gigante', n: 'Errante', d: 'no Frenesi corre muito mais rápido.', v: [['Errante', 'no Frenesi corre muito mais rápido.'], ['Eco Perdido', 'deixa uma cópia que explode e reaparece.'], ['Caçador de Humanos', 'mira e lança um arpão veloz.']] }
};
MAPS.forEach(m => { m.bosses = BOSSES[m.id]; m.boss = m.bosses[0]; });

// Sala de teste (Camarim › Personagens › Sala de Teste): palco vazio e quadriculado, só com um alvo de vida infinita
const TEST_MAP = { id: 'teste', name: 'Sala de Teste', col: '#7f9bff', img: '', mod: {}, desc: 'Palco vazio para testar o personagem.', rule: '',
  draw(c, o) {
    vlinear(c, o, '#0b0f26', '#161c3c');
    const S = 120, ox = ((o.cx % S) + S) % S, oy = ((o.cy % S) + S) % S;
    c.save(); c.lineWidth = 1; c.strokeStyle = 'rgba(130,160,255,.14)'; c.beginPath();
    for (let x = ox - S; x < o.W + S; x += S) { c.moveTo(x, 0); c.lineTo(x, o.H); }
    for (let y = oy - S; y < o.H + S; y += S) { c.moveTo(0, y); c.lineTo(o.W, y); }
    c.stroke(); c.strokeStyle = 'rgba(160,190,255,.32)'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.cx, 0); c.lineTo(o.cx, o.H); c.moveTo(0, o.cy); c.lineTo(o.W, o.cy); c.stroke(); c.restore();
    radial(c, o, o.W / 2, o.H / 2, o.H * .25, o.H * .95, [[0, 'rgba(0,0,14,0)'], [1, 'rgba(0,0,14,.6)']]);
  } };
