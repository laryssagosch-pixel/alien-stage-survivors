// Inimigos comuns do bestiário: 3 por palco (Black Sorrow, Ruler of My Heart, Cure, Blink Gone, Karma, Unknown).
// Aqui fica só o DESENHO. O comportamento está em game.js (docAI) e as estatísticas em VST (game.js).
// EnemyArt.make({ ctx, TAU, aGlow, time }) devolve { blacksorrow: [f0, f1, f2], ... }; cada função recebe (r, t, a, e, fl).
//   r = raio | a = ângulo até o jogador | e = inimigo | fl = true quando está piscando de dano (tudo branco)
const EnemyArt = (() => {
  function make(g) {
    const { ctx, TAU, aGlow, time } = g, PI = Math.PI;
    // v39: luz global em cima à esquerda (volume), contorno escuro grosso e luz de borda por dentro: o inimigo se destaca de qualquer fundo
    const VOL = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), q = g.createRadialGradient(22, 17, 0, 36, 36, 50); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(.4, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,30,.55)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return k; })();
    let R0 = 24;                                           // raio do inimigo atual (definido pelo envoltório no fim)
    const fin = (fl, c, rim, lw = 4) => {                  // preenche o caminho atual: cor + volume + luz de borda + contorno escuro
      ctx.fillStyle = fl ? '#fff' : c; ctx.fill(); ctx.lineJoin = 'round';
      if (!fl) { ctx.save(); ctx.clip(); ctx.drawImage(VOL, -R0 * 1.7, -R0 * 1.7, R0 * 3.4, R0 * 3.4); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .4; ctx.strokeStyle = rim; ctx.lineWidth = lw * 2.4; ctx.stroke(); ctx.restore(); }
      ctx.strokeStyle = 'rgba(4,4,14,.94)'; ctx.lineWidth = lw + 3; ctx.stroke();
      ctx.strokeStyle = fl ? '#fff' : rim; ctx.lineWidth = lw * .36; ctx.stroke();
    };
    const line = (fl, c, w, pts) => {                  // linha com pontos [x,y,...]
      ctx.strokeStyle = fl ? '#fff' : c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) i ? ctx.lineTo(pts[i], pts[i + 1]) : ctx.moveTo(pts[i], pts[i + 1]); ctx.stroke();
    };
    // v43: membro robusto (em vez de palito): contorno escuro, luz no dorso, articulações e mão/pé; arma comprida (2 pontos longos) fica só mais grossa
    const limb = (fl, c, w, pts) => {
      const n = pts.length / 2, dx = pts[pts.length - 2] - pts[0], dy = pts[pts.length - 1] - pts[1], weapon = n === 2 && Math.hypot(dx, dy) > R0 * 1.8, W = weapon ? w * 1.15 : Math.max(w * 1.45, R0 * .17);
      const path = () => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? ctx.lineTo(pts[i], pts[i + 1]) : ctx.moveTo(pts[i], pts[i + 1]); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      path(); ctx.strokeStyle = 'rgba(4,4,14,.94)'; ctx.lineWidth = W + 4; ctx.stroke(); path(); ctx.strokeStyle = fl ? '#fff' : c; ctx.lineWidth = W; ctx.stroke();
      if (!fl) { ctx.translate(-W * .16, -W * .2); path(); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = W * .38; ctx.stroke(); ctx.translate(W * .16, W * .2); }
      if (!weapon) for (let i = 1; i < n; i++) { const x = pts[i * 2], y = pts[i * 2 + 1], rr = W * (i === n - 1 ? .78 : .62); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fillStyle = fl ? '#fff' : c; ctx.fill(); ctx.strokeStyle = 'rgba(4,4,14,.9)'; ctx.lineWidth = 2.2; ctx.stroke(); }
      ctx.restore();
    };
    // v45: rosto de terror detalhado, desenhado uma vez (Faces.face) e colado por cima da cabeça de centro (x, y) e raio R
    const menace = (fl, x, y, R, o = {}) => { if (fl) return; const sp = Faces.face(R, o.eye || '#ff2a2a', o); ctx.drawImage(sp.cv, x - sp.ox, y - sp.oy, sp.w, sp.h); };
    const dot = (fl, c, x, y, q, glow) => { ctx.fillStyle = fl ? '#fff' : c; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); if (!fl && glow) aGlow(c, x, y, q * 3.2, glow); };
    const sq = (fl, c, x, y, w, h) => { ctx.fillStyle = fl ? '#fff' : c; ctx.fillRect(x, y, w, h); };
    const T0 = e => time() + e.ph;

    // ───────────── 1. BLACK SORROW ─────────────
    const bs0 = (r, t, a, e, fl) => {                  // Fragmento Estelar: cristais negros em órbita, núcleo azul-claro, rachaduras ao tomar dano
      const T = T0(e), low = e.hp < e.maxhp * .5, jit = low ? Math.sin(T * 31) * r * .07 : 0;
      for (let i = 0; i < 5; i++) { const q = T * (low ? 2.6 : 1.2) + i * TAU / 5, d = r * (1.3 + .18 * Math.sin(T * 3 + i)); ctx.save(); ctx.translate(Math.cos(q) * d + jit, Math.sin(q) * d); ctx.rotate(q * 2); ctx.beginPath(); ctx.moveTo(0, -r * .48); ctx.lineTo(r * .27, r * .3); ctx.lineTo(-r * .3, r * .2); ctx.closePath(); fin(fl, '#0b0a1c', i % 2 ? '#ff4fd8' : '#38e8ff', 3); ctx.restore(); }
      ctx.save(); ctx.translate(jit, 0); ctx.rotate(T * (low ? 1.4 : .35)); ctx.beginPath();
      for (let i = 0; i < 9; i++) { const q = i * TAU / 9, rr = r * (i % 2 ? .66 : 1.05); ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); fin(fl, '#0d0b22', '#38e8ff', 4);
      if (!fl) { const dm = 1 - e.hp / e.maxhp; ctx.strokeStyle = '#7ff3ff'; ctx.lineWidth = 1.4; ctx.globalAlpha = Math.min(1, .3 + dm); ctx.beginPath(); for (let i = 0; i < 4; i++) { const q = i * 1.7 + .4; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * r * .9, Math.sin(q) * r * .9); } ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.restore();
      if (!fl) aGlow('#38e8ff', 0, 0, r * 1.2, .5 + .25 * Math.sin(T * 5));
      dot(fl, '#c8ffff', 0, 0, r * .3, .6); dot(fl, '#ffffff', -r * .22, -r * .52, r * .09); dot(fl, '#ffffff', r * .22, -r * .52, r * .09);
    };
    const bs1 = (r, t, a, e, fl) => {                  // Observador do Vazio: alto e magro, corpo de fumaça, um olho azul, sem pés
      const T = T0(e), sw = Math.sin(T * 2) * r * .12;
      ctx.beginPath(); ctx.moveTo(0, -r * 2.1); ctx.bezierCurveTo(r * .85, -r * 1.6, r * .6, -r * .2, r * .5, r * .9);
      for (let i = 0; i < 3; i++) ctx.lineTo(r * (.3 - i * .3) + sw, r * (1.6 + (i % 2) * .5 + .1 * Math.sin(T * 4 + i)));
      ctx.lineTo(-r * .5, r * .9); ctx.bezierCurveTo(-r * .6, -r * .2, -r * .85, -r * 1.6, 0, -r * 2.1); ctx.closePath(); fin(fl, '#070914', '#3aa0ff', 3.5);
      for (const sg of [-1, 1]) { ctx.strokeStyle = fl ? '#fff' : '#05060f'; ctx.lineWidth = r * .22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sg * r * .5, -r * .9); ctx.quadraticCurveTo(sg * r * 1.5, -r * .1 + sw * 2, sg * r * 1.15, r * 1.05 + sw); ctx.stroke(); }
      if (!fl) { ctx.fillStyle = '#05060f'; ctx.beginPath(); ctx.ellipse(0, -r * 1.3, r * .46, r * .36, 0, 0, TAU); ctx.fill(); aGlow('#4fb8ff', 0, -r * 1.3, r * 1.1, .85); }
      ctx.fillStyle = fl ? '#fff' : '#d8f2ff'; ctx.beginPath(); ctx.ellipse(0, -r * 1.3, r * .3, r * .22, 0, 0, TAU); ctx.fill(); dot(fl, '#1a6cff', Math.cos(a) * r * .08, -r * 1.3 + Math.sin(a) * r * .05, r * .1);
    };
    const bs2 = (r, t, a, e, fl) => {                  // Parasita Cósmico: água-viva azulada com órgãos luminosos, tentáculos escuros e vários olhos
      const T = T0(e), pu = Math.sin(T * 2.4) * .08;
      for (let i = 0; i < 6; i++) { const ox = (i - 2.5) * r * .34, w = Math.sin(T * 2.2 + i * 1.4) * r * .5; line(fl, '#0a1020', Math.max(1.8, r * .1), [ox, r * .4, ox + w * .5, r * 1.2, ox + w, r * 1.8 + (i % 2) * r * .5]); }
      ctx.beginPath(); ctx.moveTo(-r * 1.15, r * .3); ctx.bezierCurveTo(-r * 1.2, -r * (1.6 + pu * 3), r * 1.2, -r * (1.6 + pu * 3), r * 1.15, r * .3);
      for (let j = 0; j < 5; j++) { const x1 = r * 1.15 - (j + 1) * r * .46; ctx.quadraticCurveTo(x1 + r * .23, r * (.7 + .12 * Math.sin(T * 3 + j)), x1, r * .3); } ctx.closePath(); fin(fl, '#2f5fb8', '#9fd8ff', 3.5);
      if (!fl) { aGlow('#6fd0ff', 0, -r * .5, r * 1.1, .35 + .15 * Math.sin(T * 3)); dot(false, '#aef0ff', -r * .35, -r * .45, r * .2, .6); dot(false, '#ff9be6', r * .3, -r * .15, r * .15, .5); dot(false, '#aef0ff', 0, -r * .95, r * .12, .4); }
      for (const [x, y] of [[-.7, -.9], [.7, -.9], [-.2, -1.15], [.35, -1.15], [0, -.2]]) dot(fl, '#fff', x * r, y * r, r * .07);
    };

    // ───────────── 2. RULER OF MY HEART ─────────────
    const ru0 = (r, t, a, e, fl) => {                  // Marionete Real: boneca de porcelana rachada, olhos vermelhos, fios dourados subindo
      const T = T0(e), sw = Math.sin(T * 5) * r * .14;
      for (const x of [-.55, -.1, .4, .75]) line(fl, 'rgba(255,215,110,.7)', 1.3, [x * r, -r * .6, x * r + sw * .3, -r * 3]);
      limb(fl, '#e6d2a0',Math.max(2, r * .16), [-r * .3, r * .5, -r * .5 + sw, r * 1.5]); limb(fl, '#e6d2a0',Math.max(2, r * .16), [r * .3, r * .5, r * .5 - sw, r * 1.5]);
      ctx.beginPath(); ctx.moveTo(-r * .35, -r * .2); ctx.lineTo(r * .35, -r * .2); ctx.lineTo(r * .8, r * .85); ctx.lineTo(-r * .8, r * .85); ctx.closePath(); fin(fl, '#b8905a', '#ffd86a', 3.5);
      line(fl, '#ffd86a', 2, [-r * .8, r * .7, r * .8, r * .7]);
      limb(fl, '#e6d2a0',Math.max(2, r * .15), [-r * .3, -r * .1, -r * 1, r * .5 + sw, -r * .75, r * .95]); limb(fl, '#e6d2a0',Math.max(2, r * .15), [r * .3, -r * .1, r * 1, r * .5 - sw, r * .75, r * .95]);
      ctx.beginPath(); ctx.arc(0, -r * .75, r * .58, 0, TAU); fin(fl, '#f6f0e4', '#ffd86a', 3.2);
      if (!fl) { line(false, '#d8a93a', 1.3, [-r * .1, -r * 1.3, r * .05, -r * 1.05, -r * .12, -r * .85]); line(false, '#d8a93a', 1.2, [r * .3, -r * .5, r * .2, -r * .35]); }
      menace(fl, 0, -r * .75, r * .58, { eye: '#ff2a3a' });
    };
    const ru1 = (r, t, a, e, fl) => {                  // Guarda Imperial: armadura branca e dourada, capacete fechado com fenda vermelha, lança
      const T = T0(e);
      ctx.beginPath(); ctx.moveTo(-r * .5, -r * .7); ctx.quadraticCurveTo(-r * 1.5, r * .3, -r * 1.2 + Math.sin(T * 3) * r * .15, r * 1.6); ctx.lineTo(r * 1.1, r * 1.5); ctx.quadraticCurveTo(r * 1.1, r * .2, r * .5, -r * .7); ctx.closePath(); fin(fl, '#ece6d6', '#ffd86a', 3);
      ctx.beginPath(); ctx.moveTo(-r * .8, -r * .35); ctx.lineTo(r * .8, -r * .35); ctx.lineTo(r * .65, r * .95); ctx.lineTo(-r * .65, r * .95); ctx.closePath(); fin(fl, '#f4efe2', '#ffcf5a', 3.5);
      line(fl, '#ffcf5a', 2, [0, -r * .3, 0, r * .9]); dot(fl, '#ffcf5a', -r * .85, -r * .35, r * .26); dot(fl, '#ffcf5a', r * .85, -r * .35, r * .26);
      ctx.beginPath(); ctx.arc(0, -r * .78, r * .46, PI, 0); ctx.lineTo(r * .46, -r * .45); ctx.lineTo(-r * .46, -r * .45); ctx.closePath(); fin(fl, '#f4efe2', '#ffcf5a', 3);
      sq(fl, '#ff2a2a', -r * .34, -r * .78, r * .68, r * .1); if (!fl) aGlow('#ff2a2a', 0, -r * .73, r * .7, .7);
      ctx.save(); ctx.rotate(a); limb(fl, '#c9c2b0',Math.max(2.5, r * .15), [-r * .3, 0, r * 2.2, 0]); ctx.beginPath(); ctx.moveTo(r * 2.0, -r * .22); ctx.lineTo(r * 2.75, 0); ctx.lineTo(r * 2.0, r * .22); ctx.closePath(); fin(fl, '#fff3c4', '#ffcf5a', 2); ctx.restore();
    };
    const ru2 = (r, t, a, e, fl) => {                  // Ilusionista: esguio, roupa cerimonial, máscara sorridente, cabelo branco e fitas
      const T = T0(e);
      for (let i = 0; i < 3; i++) { const q = T * 1.3 + i * TAU / 3; ctx.strokeStyle = fl ? '#fff' : 'rgba(255,230,150,.75)'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let k = 0; k < 14; k++) { const qq = q - k * .12, d = r * (1.5 + .2 * Math.sin(T * 2 + k * .4)); k ? ctx.lineTo(Math.cos(qq) * d, Math.sin(qq) * d * .8) : ctx.moveTo(Math.cos(qq) * d, Math.sin(qq) * d * .8); } ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-r * .4, -r * .3); ctx.lineTo(r * .4, -r * .3); ctx.lineTo(r * .95, r * 1.7); ctx.lineTo(-r * .95, r * 1.7); ctx.closePath(); fin(fl, '#f2ecdd', '#ffd86a', 3.3);
      line(fl, '#ffd86a', 2.2, [0, -r * .3, 0, r * 1.7]); line(fl, '#ffd86a', 2, [-r * .6, r * .4, r * .6, r * .4]);
      ctx.beginPath(); ctx.moveTo(-r * .45, -r * .85); ctx.quadraticCurveTo(-r * .85, r * .2, -r * .55, r * .9); ctx.lineTo(-r * .3, -r * .2); ctx.closePath(); fin(fl, '#ffffff', '#e6e0d0', 2.5);
      ctx.beginPath(); ctx.moveTo(r * .45, -r * .85); ctx.quadraticCurveTo(r * .85, r * .2, r * .55, r * .9); ctx.lineTo(r * .3, -r * .2); ctx.closePath(); fin(fl, '#ffffff', '#e6e0d0', 2.5);
      ctx.beginPath(); ctx.ellipse(0, -r * .75, r * .42, r * .52, 0, 0, TAU); fin(fl, '#faf6ec', '#ffd86a', 3);
      if (!fl) { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -r * .62, r * .22, .2, PI - .2); ctx.stroke(); line(false, '#3a2a1a', 1.6, [-r * .22, -r * .85, -r * .1, -r * .85]); line(false, '#3a2a1a', 1.6, [r * .1, -r * .85, r * .22, -r * .85]); }
    };

    // ───────────── 3. CURE ─────────────
    const cu0 = (r, t, a, e, fl) => {                  // Paciente Infectado: magro, pálido e acinzentado, camisola rasgada, veias azuis, sorriso involuntário
      const T = T0(e), sw = Math.sin(T * 4) * r * .1;
      limb(fl, '#8d96a0',Math.max(2, r * .16), [-r * .3, r * .6, -r * .45 + sw, r * 1.7]); limb(fl, '#8d96a0',Math.max(2, r * .16), [r * .3, r * .6, r * .45 - sw, r * 1.7]);
      ctx.beginPath(); ctx.moveTo(-r * .42, -r * .2); ctx.lineTo(r * .42, -r * .2); ctx.lineTo(r * .75, r * 1.05); for (let i = 0; i < 4; i++) ctx.lineTo(r * (.75 - i * .5), r * (1.05 + (i % 2) * .22)); ctx.lineTo(-r * .75, r * 1.05); ctx.closePath(); fin(fl, '#dfe4ea', '#9fb4c4', 3);
      limb(fl, '#8d96a0',Math.max(2, r * .14), [-r * .4, -r * .1, -r * 1, r * .5 + sw, -r * .8, r * 1.1]); limb(fl, '#8d96a0',Math.max(2, r * .14), [r * .4, -r * .1, r * 1, r * .5 - sw, r * .85, r * 1.15]);
      if (!fl) { line(false, '#3b6fb0', 1.3, [-r * .2, 0, -r * .1, r * .5, -r * .3, r * .9]); line(false, '#3b6fb0', 1.3, [r * .25, .1 * r, r * .1, r * .6]); dot(false, '#a8b0a0', r * .5, -r * .05, r * .13); }
      ctx.beginPath(); ctx.ellipse(0, -r * .72, r * .46, r * .54, 0, 0, TAU); fin(fl, '#a9b0b8', '#cfd8e0', 3);
      if (!fl) { dot(false, '#06080c', -r * .17, -r * .8, r * .1); dot(false, '#06080c', r * .17, -r * .8, r * .1); line(false, '#3b6fb0', 1.2, [-r * .35, -r * 1.1, -r * .1, -r * 1]); menace(false, 0, -r * .72, r * .54, { eye: '#9fe8ff' }); }
    };
    const cu1 = (r, t, a, e, fl) => {                  // Enfermeiro Mecânico: uniforme branco integrado à máquina, cabeça de máscara cirúrgica, olho vermelho, braços com instrumentos
      const T = T0(e), sw = Math.sin(T * 9) * r * .12;
      limb(fl, '#6a7480',Math.max(2, r * .12), [-r * .22, r * .8, -r * .4 + sw, r * 1.8]); limb(fl, '#6a7480',Math.max(2, r * .12), [r * .22, r * .8, r * .4 - sw, r * 1.8]);
      ctx.beginPath(); ctx.moveTo(-r * .5, -r * .15); ctx.lineTo(r * .5, -r * .15); ctx.lineTo(r * .6, r * 1); ctx.lineTo(-r * .6, r * 1); ctx.closePath(); fin(fl, '#f2f5f8', '#8fd0e8', 3.3);
      line(fl, '#8fd0e8', 2, [0, -r * .1, 0, r * .95]); sq(fl, '#ff3b4a', -r * .12, r * .35, r * .24, r * .12);
      for (const sg of [-1, 1]) { const ex = sg * r * 1.45, ey = r * .55 + sg * sw; limb(fl, '#9aa6b2',Math.max(2, r * .14), [sg * r * .5, r * .05, sg * r * 1.05, r * .1, ex, ey]);
        ctx.beginPath(); if (sg < 0) { ctx.moveTo(ex, ey - r * .25); ctx.lineTo(ex - r * .15, ey + r * .55); ctx.lineTo(ex + r * .12, ey - r * .1); } else { for (let i = -1; i <= 1; i++) { ctx.moveTo(ex + i * r * .13, ey); ctx.lineTo(ex + i * r * .2, ey + r * .6); } } if (sg < 0) { ctx.closePath(); fin(fl, '#dfe6ee', '#fff', 2); } else { ctx.strokeStyle = fl ? '#fff' : '#dfe6ee'; ctx.lineWidth = 2; ctx.stroke(); } }
      ctx.beginPath(); ctx.moveTo(-r * .5, -r * 1.05); ctx.quadraticCurveTo(0, -r * 1.5, r * .5, -r * 1.05); ctx.lineTo(r * .42, -r * .35); ctx.quadraticCurveTo(0, -r * .1, -r * .42, -r * .35); ctx.closePath(); fin(fl, '#e6f0f4', '#8fd0e8', 3);
      if (!fl) { line(false, 'rgba(120,150,170,.7)', 1.2, [-r * .4, -r * .6, r * .4, -r * .6]); line(false, 'rgba(120,150,170,.7)', 1.2, [-r * .4, -r * .9, r * .4, -r * .9]); }
      dot(fl, '#ff1f3a', Math.cos(a) * r * .06, -r * .75, r * .16, .9);
    };
    const cu2 = (r, t, a, e, fl) => {                  // Parasita Cirúrgico: massa orgânica com seis patas finas, boca circular com dentes, olho azul e peças de instrumentos
      const T = T0(e); ctx.save(); ctx.rotate(a);
      for (let i = 0; i < 6; i++) { const sg = i % 2 ? 1 : -1, bx = r * (.55 - (i >> 1) * .55), w = Math.sin(T * 10 + i * 1.3) * r * .3; line(fl, '#4a3a48', Math.max(1.6, r * .09), [bx, sg * r * .5, bx + r * .3 + w * .4, sg * r * 1.2, bx - r * .1 + w, sg * r * 1.9]); }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * .85, 0, 0, TAU); fin(fl, '#b88a9c', '#e8c0d0', 3.5);
      if (!fl) { ctx.fillStyle = 'rgba(80,40,60,.35)'; ctx.beginPath(); ctx.ellipse(-r * .3, r * .15, r * .5, r * .3, .4, 0, TAU); ctx.fill(); }
      sq(fl, '#c8d2dc', -r * .55, -r * .5, r * .5, r * .1); sq(fl, '#c8d2dc', -r * .2, r * .38, r * .08, r * .4);
      ctx.fillStyle = fl ? '#fff' : '#2a0a14'; ctx.beginPath(); ctx.arc(r * .75, 0, r * .36, 0, TAU); ctx.fill(); if (!fl) { ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const q = i * TAU / 8; ctx.beginPath(); ctx.moveTo(r * .75 + Math.cos(q - .13) * r * .36, Math.sin(q - .13) * r * .36); ctx.lineTo(r * .75 + Math.cos(q) * r * .2, Math.sin(q) * r * .2); ctx.lineTo(r * .75 + Math.cos(q + .13) * r * .36, Math.sin(q + .13) * r * .36); ctx.fill(); } }
      dot(fl, '#38d8ff', -r * .1, 0, r * .22, .9); dot(fl, '#05202a', -r * .1, 0, r * .09);
      ctx.restore();
    };

    // ───────────── 4. BLINK GONE ─────────────
    const bg0 = (r, t, a, e, fl) => {                  // Pixel Corrompido: blocos digitais pretos e verdes, olhos quadrados brancos, partes que somem
      const T = T0(e), u = r * .62, jx = Math.sin(T * 17) > .85 ? r * .25 : 0;
      for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) {
        const h = Math.sin(ix * 12.9 + iy * 78.2 + Math.floor(T * 5) * 3.7) * 43758.5, hh = h - Math.floor(h); if (hh < .18 && !(ix === 0 && iy === 0)) continue;
        sq(fl, hh > .55 ? '#18ff7a' : '#07110c', ix * u - u / 2 + (iy === 0 ? jx : 0), iy * u - u / 2, u * .92, u * .92);
        if (!fl) { ctx.strokeStyle = 'rgba(24,255,122,.7)'; ctx.lineWidth = 1; ctx.strokeRect(ix * u - u / 2 + (iy === 0 ? jx : 0), iy * u - u / 2, u * .92, u * .92); }
      }
      if (!fl) aGlow('#18ff7a', 0, 0, r * 1.6, .25); sq(fl, '#fff', -u * .62, -u * .5, u * .3, u * .3); sq(fl, '#fff', u * .32, -u * .5, u * .3, u * .3);
    };
    const bg1 = (r, t, a, e, fl) => {                  // Drone de Vigilância: disco preto com lente grande (verde; vermelha ao mirar), quatro propulsores e antenas
      const T = T0(e), lock = e.hold > 0 || e.nwu > 0, lc = lock ? '#ff2a3a' : '#18ff7a';
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = dx * r * 1.15, y = dy * r * .85; ctx.beginPath(); ctx.ellipse(x, y, r * .38, r * .2, 0, 0, TAU); fin(fl, '#171a22', '#3aa8ff', 2.5); if (!fl) aGlow('#3aa8ff', x, y + dy * r * .15, r * .45, .5 + .3 * Math.sin(T * 30 + dx)); }
      line(fl, '#2b3140', 1.8, [-r * .4, -r * .9, -r * .7 + Math.sin(T * 3) * r * .2, -r * 1.7]); line(fl, '#2b3140', 1.8, [r * .4, -r * .9, r * .7 - Math.sin(T * 3) * r * .2, -r * 1.7]);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, TAU); fin(fl, '#14171f', '#3aa8ff', 3.5);
      ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); fin(fl, '#05070b', '#2a3550', 2.5);
      if (!fl) aGlow(lc, 0, 0, r * 1.1, lock ? .9 : .6); dot(fl, lc, Math.cos(a) * r * .07, Math.sin(a) * r * .07, r * (lock ? .38 : .3)); dot(fl, '#fff', -r * .1, -r * .12, r * .08);
    };
    const bg2 = (r, t, a, e, fl) => {                  // Dançarino Neon: esguio, traje preto com linhas verdes e roxas, máscara sem expressão, brilho branco ao usar o Flash
      const T = T0(e), dz = Math.sin(T * 6) * r * .25, fls = e.nlun > 0 || e.flash > 0;
      for (const sg of [-1, 1]) { const w = Math.sin(T * 6 + sg) * r * .3; limb(fl, '#0a0a14',r * .2, [sg * r * .22, r * .6, sg * r * .55 + w, r * 1.2, sg * r * .35 - w, r * 1.9]); line(fl, sg < 0 ? '#18ff7a' : '#b04bff', 1.8, [sg * r * .22, r * .6, sg * r * .55 + w, r * 1.2, sg * r * .35 - w, r * 1.9]); }
      ctx.beginPath(); ctx.moveTo(-r * .38, -r * .3); ctx.lineTo(r * .38, -r * .3); ctx.lineTo(r * .26, r * .75); ctx.lineTo(-r * .26, r * .75); ctx.closePath(); fin(fl, '#0a0a14', '#b04bff', 3);
      line(fl, '#18ff7a', 1.8, [-r * .22, -r * .2, -r * .12, r * .7]); line(fl, '#b04bff', 1.8, [r * .22, -r * .2, r * .12, r * .7]);
      for (const sg of [-1, 1]) { const w = Math.sin(T * 6 + sg * 2) * r * .5; limb(fl, '#0a0a14',r * .17, [sg * r * .38, -r * .15, sg * r * 1.1, -r * .6 + w, sg * r * 1.55, -r * 1.1 - dz * sg]); line(fl, sg < 0 ? '#b04bff' : '#18ff7a', 1.7, [sg * r * .38, -r * .15, sg * r * 1.1, -r * .6 + w, sg * r * 1.55, -r * 1.1 - dz * sg]); }
      ctx.beginPath(); ctx.ellipse(0, -r * .65 + dz * .3, r * .36, r * .44, 0, 0, TAU); fin(fl, fls ? '#fff' : '#15151f', '#18ff7a', 2.8);
      if (!fl) { line(false, fls ? '#fff' : '#2a2a3a', 1.4, [-r * .2, -r * .65 + dz * .3, r * .2, -r * .65 + dz * .3]); if (fls) aGlow('#ffffff', 0, -r * .65, r * 2.4, .95); }
    };

    // ───────────── 5. KARMA ─────────────
    const ka0 = (r, t, a, e, fl) => {                  // Cinzento: corpo de cinzas rachado com linhas laranja, cabeça desfazendo, olhos vermelhos fundos
      const T = T0(e), sw = Math.sin(T * 5) * r * .12;
      limb(fl, '#1a1212',Math.max(2, r * .2), [-r * .3, r * .6, -r * .45 + sw, r * 1.7]); limb(fl, '#1a1212',Math.max(2, r * .2), [r * .3, r * .6, r * .45 - sw, r * 1.7]);
      ctx.beginPath(); ctx.moveTo(-r * .55, -r * .2); ctx.lineTo(r * .55, -r * .2); ctx.lineTo(r * .7, r * 1); ctx.lineTo(r * .2, r * 1.25); ctx.lineTo(-r * .3, r * .95); ctx.lineTo(-r * .7, r * 1.1); ctx.closePath(); fin(fl, '#1a1212', '#ff7a2a', 3.2);
      if (!fl) { line(false, '#ff8a2a', 1.6, [-r * .3, 0, -r * .1, r * .4, -r * .35, r * .8]); line(false, '#ff8a2a', 1.6, [r * .3, .1 * r, r * .2, r * .55, r * .4, r * .9]); aGlow('#ff6a1a', 0, r * .4, r * 1, .3); }
      for (const sg of [-1, 1]) limb(fl, '#1a1212',Math.max(2, r * .16), [sg * r * .5, -r * .1, sg * r * 1.05, r * .5 + sw * sg, sg * r * .85, r * 1.2]);
      ctx.beginPath(); ctx.moveTo(-r * .4, -r * .6); ctx.quadraticCurveTo(-r * .45, -r * 1.25, 0, -r * 1.2); ctx.lineTo(r * .15, -r * .95); ctx.lineTo(r * .42, -r * 1.05); ctx.lineTo(r * .4, -r * .55); ctx.closePath(); fin(fl, '#241818', '#ff7a2a', 3);
      if (!fl) { for (let i = 0; i < 3; i++) { const q = (T * .8 + i * .33) % 1; ctx.globalAlpha = 1 - q; dot(false, '#5a4a4a', r * (.35 + i * .1), -r * (1.1 + q * .9), r * .08); } ctx.globalAlpha = 1; }
      menace(fl, 0, -r * .88, r * .46, { eye: '#ff4a2a' });
    };
    const ka1 = (r, t, a, e, fl) => {                  // Soldado da Opressão: armadura preta e vermelha, viseira vermelha cobrindo o rosto, arma de energia
      const T = T0(e);
      limb(fl, '#15080c',Math.max(2.5, r * .22), [-r * .3, r * .7, -r * .4 + Math.sin(T * 5) * r * .1, r * 1.7]); limb(fl, '#15080c',Math.max(2.5, r * .22), [r * .3, r * .7, r * .4 - Math.sin(T * 5) * r * .1, r * 1.7]);
      ctx.beginPath(); ctx.moveTo(-r * .75, -r * .3); ctx.lineTo(r * .75, -r * .3); ctx.lineTo(r * .6, r * 1); ctx.lineTo(-r * .6, r * 1); ctx.closePath(); fin(fl, '#1b0b10', '#ff3b3b', 3.5);
      line(fl, '#ff3b3b', 2, [-r * .3, r * .1, r * .3, r * .1]); line(fl, '#ff3b3b', 1.6, [-r * .22, r * .45, r * .22, r * .45]);
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * r * .85, -r * .2, r * .42, r * .3, sg * .4, 0, TAU); fin(fl, '#26101a', '#ff3b3b', 3); }
      ctx.beginPath(); ctx.arc(0, -r * .72, r * .5, 0, TAU); fin(fl, '#1b0b10', '#ff3b3b', 3.2); sq(fl, '#ff1f1f', -r * .4, -r * .82, r * .8, r * .2); if (!fl) aGlow('#ff1f1f', 0, -r * .72, r * .8, .75);
      ctx.save(); ctx.rotate(a); sq(fl, '#2a1018', r * .1, -r * .12, r * 1.55, r * .24); sq(fl, '#ff8a3c', r * 1.45, -r * .2, r * .3, r * .4); if (!fl) aGlow('#ff6a2a', r * 1.8, 0, r * .5, .6); ctx.restore();
      dot(fl, '#ff8a3c', r * .95, r * .35, r * .15); dot(fl, '#ff8a3c', r * 1.2, r * .5, r * .15);
    };
    const ka2 = (r, t, a, e, fl) => {                  // Devorador de Chamas: quadrúpede de rocha negra com lava nas rachaduras, mandíbula enorme, olhos amarelos, cauda incandescente
      const T = T0(e); ctx.save(); ctx.rotate(a);
      for (let i = 0; i < 4; i++) { const x = -r * .8 + (i >> 1) * r * 1.5, sg = i % 2 ? 1 : -1, w = Math.sin(T * 9 + i * 1.6) * r * .3; limb(fl, '#150e0e',Math.max(3, r * .3), [x, sg * r * .6, x + w, sg * r * 1.35]); }
      for (let i = 0; i < 4; i++) { const q = -r * (1.2 + i * .55), y = Math.sin(T * 5 + i) * r * .3 * (i * .5 + .3); dot(fl, i % 2 ? '#ff7a1a' : '#2a1410', q, y, r * (.34 - i * .05), i % 2 ? .6 : 0); }
      ctx.beginPath(); ctx.ellipse(-r * .2, 0, r * 1.25, r * .8, 0, 0, TAU); fin(fl, '#1d1412', '#ff7a2a', 3.6);
      if (!fl) { line(false, '#ff8a2a', 2, [-r * .9, -r * .2, -r * .5, r * .1, -r * .6, r * .5]); line(false, '#ff8a2a', 2, [-r * .1, -r * .5, r * .2, -r * .1, r * .1, r * .4]); aGlow('#ff6a1a', -r * .3, 0, r * 1.4, .3); }
      ctx.beginPath(); ctx.moveTo(r * .7, -r * .55); ctx.lineTo(r * 1.9, -r * .35); ctx.lineTo(r * 1.9, r * .35); ctx.lineTo(r * .7, r * .55); ctx.closePath(); fin(fl, '#241816', '#ff7a2a', 3.2);
      if (!fl) { ctx.fillStyle = '#3a2418'; for (let i = 0; i < 4; i++) { const x = r * (1 + i * .22); ctx.beginPath(); ctx.moveTo(x, -r * .03); ctx.lineTo(x + r * .1, r * .26); ctx.lineTo(x + r * .2, -r * .03); ctx.fill(); } }
      dot(fl, '#ffe033', r * .95, -r * .3, r * .12, .8); dot(fl, '#ffe033', r * .95, r * .3, r * .12, .8); ctx.restore();
    };

    // ───────────── 6. UNKNOWN ─────────────
    const un0 = (r, t, a, e, fl) => {                  // Errante: magérrimo, braços e pernas compridos demais, curvado, pele pálida e olhos pretos; no Frenesi as articulações se alongam
      const T = T0(e), fr = e.fr ? 1.35 : 1, sw = Math.sin(T * (e.fr ? 12 : 5)) * r * .22;
      for (const sg of [-1, 1]) { limb(fl, '#8f8f98',Math.max(2.6, r * .19), [sg * r * .2, r * .5, sg * r * .45 + sw * sg, r * 1.3 * fr, sg * r * .3 - sw * sg, r * 2.1 * fr]); limb(fl, '#8f8f98',Math.max(2.4, r * .17), [sg * r * .3, -r * .15, sg * r * .95, r * .6 * fr + sw, sg * r * .8 + sw, r * 1.7 * fr]); }
      ctx.beginPath(); ctx.moveTo(-r * .45, -r * .3); ctx.quadraticCurveTo(r * .25, -r * .15, r * .5, r * .7); ctx.lineTo(-r * .4, r * .8); ctx.quadraticCurveTo(-r * .65, r * .2, -r * .45, -r * .3); ctx.closePath(); fin(fl, '#2a2a30', '#8f8f98', 3);
      if (!fl) { line(false, '#46464e', 1.4, [-r * .2, 0, -r * .35, r * .5]); line(false, '#46464e', 1.4, [r * .1, r * .1, r * .2, r * .65]); }
      ctx.beginPath(); ctx.ellipse(r * .12, -r * .62, r * .36, r * .44, .3, 0, TAU); fin(fl, '#b4b4bc', '#e0e0e8', 3);
      menace(fl, r * .12, -r * .6, r * .42, { eye: e.fr ? '#ff3b5c' : '#d8d8ff' }); if (e.fr && !fl) aGlow('#ff3b5c', r * .15, -r * .65, r * .9, .5);
    };
    const un1 = (r, t, a, e, fl) => {                  // Eco Perdido: sombra quase líquida com reflexos roxos e vermelhos, rosto que muda, superfície de espelho quebrado
      const T = T0(e), ph = Math.floor(T * 3);
      ctx.beginPath(); for (let i = 0; i < 14; i++) { const q = i * TAU / 14, rr = r * (1.05 + .22 * Math.sin(T * 3 + i * 1.9) + (i % 2 ? .1 : 0)); i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr * 1.15) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr * 1.15); } ctx.closePath(); fin(fl, '#0a0612', '#a56bff', 3.6);
      if (!fl) { const cs = ['rgba(165,107,255,.55)', 'rgba(255,59,92,.5)', 'rgba(230,220,255,.4)']; for (let i = 0; i < 5; i++) { const q = i * 1.3 + .5, d = r * .55; ctx.fillStyle = cs[i % 3]; ctx.beginPath(); ctx.moveTo(Math.cos(q) * d, Math.sin(q) * d); ctx.lineTo(Math.cos(q + .5) * d * 1.5, Math.sin(q + .5) * d * 1.3); ctx.lineTo(Math.cos(q + 1.1) * d * 1.1, Math.sin(q + 1.1) * d * 1.1); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r * .8, -r * .3); ctx.lineTo(-r * .1, r * .2); ctx.lineTo(r * .6, -r * .5); ctx.moveTo(-r * .1, r * .2); ctx.lineTo(r * .1, r * .9); ctx.stroke();
        const fx = ph % 3, c = ph % 2 ? '#ff3b5c' : '#e6dcff'; dot(false, c, -r * .3, -r * .15 + fx * r * .08, r * .1, .6); dot(false, c, r * .3, -r * .15 - fx * r * .05, r * .1, .6); }
      if (e.cs !== undefined && e.cs > 3.2 && !fl) { ctx.globalAlpha = .35; ctx.strokeStyle = '#a56bff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(r * .35, 0, r * 1.05, r * 1.2, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    };
    const un2 = (r, t, a, e, fl) => {                  // Caçador de Humanos: réptil cinza-esverdeado, armadura de placas, mandíbula longa, três olhos vermelhos, arpão
      const T = T0(e), ar = e.nwu > 0;
      ctx.save(); ctx.rotate(a); limb(fl, '#2a3028',Math.max(2.5, r * .15), [-r * .2, r * .45, r * 2.4, r * .45]); ctx.beginPath(); ctx.moveTo(r * 2.3, r * .2); ctx.lineTo(r * 3, r * .45); ctx.lineTo(r * 2.3, r * .7); ctx.closePath(); fin(fl, ar ? '#ff8a8a' : '#c8d0c0', '#ff3b3b', 2); ctx.restore();
      limb(fl, '#6e7a68',Math.max(2.5, r * .2), [-r * .3, r * .7, -r * .4 + Math.sin(T * 5) * r * .1, r * 1.7]); limb(fl, '#6e7a68',Math.max(2.5, r * .2), [r * .3, r * .7, r * .4 - Math.sin(T * 5) * r * .1, r * 1.7]);
      ctx.beginPath(); ctx.moveTo(-r * .8, -r * .3); ctx.lineTo(r * .8, -r * .3); ctx.lineTo(r * .6, r * 1); ctx.lineTo(-r * .6, r * 1); ctx.closePath(); fin(fl, '#2b2f2a', '#8fa088', 3.5);
      line(fl, '#8fa088', 2, [-r * .6, r * .25, r * .6, r * .25]); line(fl, '#8fa088', 2, [-r * .5, r * .6, r * .5, r * .6]); for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * r * .9, -r * .22, r * .36, r * .26, sg * .4, 0, TAU); fin(fl, '#363b34', '#8fa088', 2.8); }
      ctx.beginPath(); ctx.moveTo(-r * .45, -r * .6); ctx.lineTo(-r * .3, -r * 1.15); ctx.lineTo(r * .35, -r * 1.15); ctx.lineTo(r * .5, -r * .6); ctx.lineTo(r * .3, -r * .15); ctx.lineTo(-r * .3, -r * .15); ctx.closePath(); fin(fl, '#7c8a74', '#c0d0b8', 3);
      if (!fl) { ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const x = -r * .27 + i * r * .18; ctx.beginPath(); ctx.moveTo(x, -r * .17); ctx.lineTo(x + r * .05, -r * .02); ctx.lineTo(x + r * .1, -r * .17); ctx.fill(); } }
      dot(fl, '#ff2a2a', -r * .2, -r * .9, r * .07, .8); dot(fl, '#ff2a2a', r * .15, -r * .9, r * .07, .8); dot(fl, '#ff2a2a', 0, -r * 1.02, r * .06, .8);
    };

    const W = f => (r, t, a, e, fl) => { R0 = r; f(r, t, a, e, fl); };
    return { blacksorrow: [bs0, bs1, bs2].map(W), ruler: [ru0, ru1, ru2].map(W), cure: [cu0, cu1, cu2].map(W), blinkgone: [bg0, bg1, bg2].map(W), karma: [ka0, ka1, ka2].map(W), unknown: [un0, un1, un2].map(W) };
  }
  return { make };
})();
