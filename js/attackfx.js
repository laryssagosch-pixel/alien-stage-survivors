// Efeitos visuais dos ataques inimigos (v41).
// Cada TIPO de ataque tem forma, movimento e impacto próprios, e o estilo muda conforme o palco:
//   tiro comum, tiro rápido (lança), tiro pesado, anel de tiros, tiro teleguiado, zona de perigo, raio e onda de choque.
// Tudo mantém o contorno escuro e a luz pulsante de aviso para continuar legível em qualquer fundo.
const AttackFx = (() => {
  const D = '#05050f';
  // estilo de cada tipo de ataque, por palco
  const STY = {
    blacksorrow: { shot: 'shard', ring: 'star', hom: 'comet', zone: 'void', beam: 'spark' },
    ruler: { shot: 'blade', ring: 'diamond', hom: 'ribbon', zone: 'seal', beam: 'rays' },
    cure: { shot: 'needle', ring: 'drop', hom: 'spore', zone: 'bubbles', beam: 'wave' },
    blinkgone: { shot: 'glitch', ring: 'pixel', hom: 'glitch', zone: 'grid', beam: 'dash' },
    karma: { shot: 'flame', ring: 'ember', hom: 'flame', zone: 'fire', beam: 'flame' },
    unknown: { shot: 'gaze', ring: 'gaze', hom: 'wraith', zone: 'maw', beam: 'tendril', spear: 1 },      // spear: o tiro rápido (arpão) mantém a forma de lança
    clementis: { shot: 'bubble', ring: 'star', hom: 'comet', zone: 'bubbles', beam: 'wave' },
  };
  const DEF = { shot: 'orb', ring: 'orb', hom: 'orb', zone: 'plain', beam: '' };
  const TRAIL = new Set(['orb', 'shard', 'star', 'blade', 'diamond', 'needle', 'drop', 'ember', 'heavy']);

  const make = env => {
    const { ctx, TAU, S, theme, burst } = env, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
    const sty = () => STY[theme()] || DEF;
    const pt = (x, y, vx, vy, life, col, size, g) => S().pt.push({ x, y, vx, vy, life, max: life, col, size, g });
    const arc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), 0, TAU); };
    const poly = p => { ctx.beginPath(); for (let i = 0; i < p.length; i++) i ? ctx.lineTo(p[i][0], p[i][1]) : ctx.moveTo(p[i][0], p[i][1]); ctx.closePath(); };
    const fo = (fill, w = 5) => { ctx.lineJoin = 'round'; ctx.strokeStyle = D; ctx.lineWidth = w; ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); };   // contorno escuro por baixo + preenchimento
    const hs = (i, q = 0) => { const v = sin(i * 127.1 + q * 311.7) * 43758.5453; return v - Math.floor(v); };

    // escolhe o estilo de um tiro na hora em que ele nasce: rápido = lança, grande e lento = pesado, senão o do palco
    const pick = (kind, v, r) => { if (v >= 400) return 'lance'; if (r >= 10 && v < 220) return 'heavy'; return sty()[kind]; };

    // ---------------- tiros: desenhados no ponto do tiro, a = direção ----------------
    const SH = {
      orb(R, c) { ctx.fillStyle = D; arc(0, 0, R + 3); ctx.fill(); ctx.fillStyle = c; arc(0, 0, R); ctx.fill(); ctx.strokeStyle = '#ff2e5c'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = '#fff'; arc(0, 0, R * .48); ctx.fill(); },
      shard(R, c, t) { ctx.rotate(t * 5); poly([[R * 1.7, 0], [0, R * .8], [-R * 1.2, 0], [0, -R * .8]]); fo(c); ctx.fillStyle = 'rgba(255,255,255,.88)'; poly([[R * .9, 0], [0, R * .3], [-R * .5, 0], [0, -R * .3]]); ctx.fill(); },
      star(R, c, t) { ctx.rotate(t * 3); ctx.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? R * .45 : R * 1.65, an = j * PI / 4; j ? ctx.lineTo(cos(an) * r, sin(an) * r) : ctx.moveTo(r, 0); } ctx.closePath(); fo(c); ctx.fillStyle = '#fff'; arc(0, 0, R * .34); ctx.fill(); },
      comet(R, c, t, a) { ctx.rotate(a); ctx.globalAlpha = .6; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -R * .95); ctx.lineTo(-R * 4.8, 0); ctx.lineTo(0, R * .95); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = D; arc(0, 0, R + 3); ctx.fill(); ctx.fillStyle = c; arc(0, 0, R); ctx.fill(); ctx.fillStyle = '#fff'; arc(R * .1, 0, R * .5); ctx.fill();
        for (let j = 0; j < 3; j++) { ctx.globalAlpha = .85; arc(-R * (1.8 + j * 1.1), sin(t * 9 + j * 2) * R * .7, R * .2); ctx.fill(); } },
      blade(R, c, t, a) { ctx.rotate(a); poly([[R * 2.5, 0], [R * .2, R * .78], [-R * 1.3, 0], [R * .2, -R * .78]]); fo('#fff6d0'); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(R * 2.2, 0); ctx.lineTo(-R * 1.1, 0); ctx.stroke();
        ctx.fillStyle = c; ctx.fillRect(-R * 1.1, -R * 1.0, R * .45, R * 2); if (sin(t * 12) > 0) { ctx.fillStyle = '#fff'; poly([[R * 2.9, 0], [R * 2.5, R * .3], [R * 2.1, 0], [R * 2.5, -R * .3]]); ctx.fill(); } },
      diamond(R, c, t) { ctx.rotate(PI / 4 + sin(t * 3) * .3); ctx.beginPath(); ctx.rect(-R * 1.05, -R * 1.05, R * 2.1, R * 2.1); fo(c); ctx.fillStyle = '#fff7d6'; ctx.fillRect(-R * .5, -R * .5, R, R); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2; ctx.strokeRect(-R * 1.05, -R * 1.05, R * 2.1, R * 2.1); },
      ribbon(R, c, t, a) { ctx.rotate(a); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const ps of [[R * 1.3, D], [R * .75, c]]) { ctx.strokeStyle = ps[1]; ctx.lineWidth = ps[0]; ctx.beginPath(); for (let i = 0; i <= 9; i++) { const x = -i * R * .8, y = sin(t * 10 - i * .7) * R * .85 * (i / 9 + .2); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.fillStyle = D; arc(0, 0, R * .9 + 2); ctx.fill(); ctx.fillStyle = '#fff'; arc(0, 0, R * .65); ctx.fill(); },
      needle(R, c, t, a) { ctx.rotate(a); ctx.lineCap = 'round'; ctx.strokeStyle = D; ctx.lineWidth = R * .55 + 4; ctx.beginPath(); ctx.moveTo(R * 3, 0); ctx.lineTo(R * 1.4, 0); ctx.stroke(); ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = R * .3; ctx.stroke();
        ctx.beginPath(); ctx.rect(-R * 1.3, -R * .62, R * 2.8, R * 1.24); fo('#eef3f8'); ctx.fillStyle = c; ctx.fillRect(-R * .9, -R * .36, R * 1.9, R * .72); ctx.fillStyle = '#9aa7b4'; ctx.fillRect(-R * 1.9, -R * .2, R * .6, R * .4); ctx.fillRect(-R * 2, -R * .8, R * .22, R * 1.6); },
      drop(R, c, t, a) { ctx.rotate(a); const w = sin(t * 12) * R * .15; ctx.beginPath(); ctx.moveTo(-R * 2.7, w); ctx.quadraticCurveTo(-R * .6, -R * 1.05, R * .2, -R); ctx.arc(R * .2, 0, R, -PI / 2, PI / 2); ctx.quadraticCurveTo(-R * .6, R * 1.05, -R * 2.7, w); ctx.closePath(); fo(c);
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(R * .45, -R * .35, R * .3, R * .18, 0, 0, TAU); ctx.fill(); },
      spore(R, c, t) { const pu = 1 + sin(t * 10) * .15; ctx.lineCap = 'round'; ctx.strokeStyle = c; ctx.lineWidth = 2.2;
        for (let j = 0; j < 7; j++) { const an = j * TAU / 7 + t * 2; ctx.beginPath(); ctx.moveTo(cos(an) * R * .9, sin(an) * R * .9); ctx.quadraticCurveTo(cos(an + .55) * R * 1.7, sin(an + .55) * R * 1.7, cos(an + .2) * R * 2.2, sin(an + .2) * R * 2.2); ctx.stroke(); }
        arc(0, 0, R * pu); fo(c); ctx.fillStyle = 'rgba(255,255,255,.9)'; arc(0, 0, R * .45); ctx.fill(); ctx.fillStyle = D; arc(R * .55, -R * .3, R * .16); ctx.fill(); arc(-R * .5, R * .35, R * .13); ctx.fill(); },
      glitch(R, c, t, a) { const j = Math.floor(t * 18), o = ((j * 7) % 5 - 2) * R * .3;
        ctx.fillStyle = 'rgba(255,42,109,.85)'; ctx.fillRect(-R * 1.2 + o, -R * 1.2, R * 2.4, R * 2.4); ctx.fillStyle = 'rgba(24,224,255,.85)'; ctx.fillRect(-R * 1.2 - o, -R * 1.2 + o * .5, R * 2.4, R * 2.4);
        ctx.beginPath(); ctx.rect(-R * 1.15, -R * 1.15, R * 2.3, R * 2.3); fo(c); ctx.fillStyle = '#fff'; ctx.fillRect(-R * 1.15, ((t * 40) % 2.3 - 1.15) * R, R * 2.3, R * .3);
        ctx.fillStyle = c; for (let q = 0; q < 3; q++) { const d = R * (2.2 + q * 1.4); ctx.fillRect(-cos(a) * d - R * .3, -sin(a) * d - R * .3 + ((j + q) % 3 - 1) * R * .5, R * .6, R * .6); } },
      pixel(R, c, t, a) { const d = R * 2.1; ctx.beginPath(); ctx.rect(-R * .85, -R * .85, R * 1.7, R * 1.7); fo(c); ctx.fillStyle = '#fff'; ctx.fillRect(-R * .35, -R * .35, R * .7, R * .7);
        ctx.fillStyle = c; ctx.fillRect(-cos(a) * d - R * .25, -sin(a) * d - R * .25, R * .5, R * .5); if (Math.floor(t * 12) % 2) ctx.fillRect(-cos(a) * d * 1.7 - R * .2, -sin(a) * d * 1.7 - R * .2, R * .4, R * .4); },
      flame(R, c, t, a) { ctx.rotate(a); const fl = sin(t * 25) * R * .35, path = k => { ctx.beginPath(); ctx.moveTo(-R * 3 * k, fl * k); ctx.quadraticCurveTo(-R * 1.2 * k, -R * 1.1 * k, 0, -R * k); ctx.arc(0, 0, R * k, -PI / 2, PI / 2); ctx.quadraticCurveTo(-R * 1.2 * k, R * 1.1 * k, -R * 3 * k, fl * k); ctx.closePath(); };
        path(1); fo(c); ctx.fillStyle = '#ffd070'; path(.62); ctx.fill(); ctx.fillStyle = '#fff'; arc(R * .1, 0, R * .38); ctx.fill(); ctx.fillStyle = c; arc(-R * 3.4, sin(t * 30) * R * .6, R * .25); ctx.fill(); },
      ember(R, c, t) { ctx.rotate(t * 4); ctx.beginPath(); for (let j = 0; j < 12; j++) { const r = j % 2 ? R * .7 : R * (1.3 + .25 * sin(t * 15 + j)), an = j * PI / 6; j ? ctx.lineTo(cos(an) * r, sin(an) * r) : ctx.moveTo(r, 0); } ctx.closePath(); fo(c); ctx.fillStyle = '#ffe9a0'; arc(0, 0, R * .45); ctx.fill(); },
      gaze(R, c, t, a) { const bl = sin(t * 3.1) > .93 ? .25 : 1, w = R * 1.9, h = R * .95 * bl; ctx.rotate(a * .35);
        const eye = () => { ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(0, -h * 2, w, 0); ctx.quadraticCurveTo(0, h * 2, -w, 0); ctx.closePath(); };
        eye(); fo('#f4e9ee'); ctx.save(); eye(); ctx.clip(); ctx.fillStyle = c; arc(cos(a) * R * .3, sin(a) * R * .2, R * .66); ctx.fill(); ctx.fillStyle = D; ctx.beginPath(); ctx.ellipse(cos(a) * R * .3, sin(a) * R * .2, R * .14, R * .56, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(192,36,60,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * .4, -h * .3); ctx.moveTo(w, 0); ctx.lineTo(w * .45, h * .35); ctx.stroke(); ctx.restore(); },
      wraith(R, c, t, a) { ctx.rotate(a); ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) { for (const ps of [['rgba(30,10,50,.88)', R * (1.05 - .25 * abs(k))], [c, R * .28]]) { ctx.strokeStyle = ps[0]; ctx.lineWidth = ps[1]; ctx.globalAlpha = ps[0] === c ? .7 : 1; ctx.beginPath(); for (let i = 0; i <= 7; i++) { const x = -i * R * .7, y = sin(t * 8 + i * .8 + k * 2) * R * .5 * i / 7 + k * R * .35 * i / 4; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } }
        ctx.globalAlpha = 1; arc(0, 0, R * 1.1); fo('#1a0b2e'); ctx.strokeStyle = c; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = '#fff'; arc(R * .4, -R * .32, R * .2); ctx.fill(); arc(R * .4, R * .32, R * .2); ctx.fill(); },
      lance(R, c, t, a) { ctx.rotate(a); ctx.globalAlpha = .5; ctx.strokeStyle = c; ctx.lineWidth = R * 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 5.2, 0); ctx.stroke(); ctx.globalAlpha = 1;
        poly([[R * 2.3, 0], [0, R * .75], [-R * 3.6, R * .26], [-R * 3.6, -R * .26], [0, -R * .75]]); fo(c); ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .32; ctx.beginPath(); ctx.moveTo(R * 1.7, 0); ctx.lineTo(-R * 3, 0); ctx.stroke(); },
      heavy(R, c, t) { ctx.rotate(t * 2); const pu = 1 + sin(t * 8) * .1; ctx.globalAlpha = .45; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; arc(0, 0, R * 2.4 * pu); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.beginPath(); for (let j = 0; j < 16; j++) { const r = j % 2 ? R : R * 1.9, an = j * PI / 8; j ? ctx.lineTo(cos(an) * r, sin(an) * r) : ctx.moveTo(r, 0); } ctx.closePath(); fo(c); ctx.fillStyle = D; arc(0, 0, R * .9); ctx.fill(); ctx.fillStyle = c; arc(0, 0, R * .62); ctx.fill(); ctx.fillStyle = '#fff'; arc(0, 0, R * .3); ctx.fill(); },
      bubble(R, c, t) { const w = 1 + sin(t * 9) * .07; ctx.globalAlpha = .38; ctx.fillStyle = c; arc(0, 0, R * 1.25 * w); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = D; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * .8, PI * 1.05, PI * 1.55); ctx.stroke(); ctx.fillStyle = '#fff'; arc(R * .45, R * .4, R * .13); ctx.fill(); },
    };

    const drawShot = (b, pul, lod) => {
      const T0 = sty(), st = b.st || (b.f ? T0.hom : T0.shot), themed = (st === 'lance' || st === 'heavy') && T0.shot !== 'orb' && !(st === 'lance' && T0.spear), fn = SH[themed ? T0.shot : st] || SH.orb, R = b.r * 1.4 + 1.5, a = Math.atan2(b.vy, b.vx);
      if (b.ph === undefined) b.ph = Math.random() * 6.28; const t = S().t + b.ph;
      ctx.save(); ctx.translate(b.x, b.y);
      if (!lod) { ctx.globalAlpha = .14 + .14 * pul; ctx.fillStyle = '#ff1744'; arc(0, 0, R * 2.1); ctx.fill(); }          // halo vermelho: avisa que é hostil
      if (TRAIL.has(st)) { const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1; ctx.globalAlpha = .5; ctx.strokeStyle = b.col; ctx.lineWidth = R * 1.15; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-b.vx / sp * R * 3.4, -b.vy / sp * R * 3.4); ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (themed) {         // rápido e pesado herdam a forma do palco: o rápido ganha um rastro longo, o pesado cresce e ganha uma aura que pulsa
        if (st === 'lance') { ctx.save(); ctx.rotate(a); ctx.lineCap = 'round'; ctx.globalAlpha = .5; ctx.strokeStyle = b.col; ctx.lineWidth = R * 1.1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 6, 0); ctx.stroke(); ctx.globalAlpha = .85; ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 4, 0); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1; fn(R * .95, b.col, t, a); }
        else { const pu2 = 1 + sin(t * 8) * .1; ctx.globalAlpha = .5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; arc(0, 0, R * 2.3 * pu2); ctx.stroke(); ctx.strokeStyle = b.col; ctx.lineWidth = 3; arc(0, 0, R * 1.9); ctx.stroke(); ctx.globalAlpha = 1; fn(R * 1.05, b.col, t, a); }
      } else fn(R, b.col, t, a);
      ctx.restore();
    };

    // ---------------- impacto: cada tipo de tiro se desfaz de um jeito ----------------
    const glyphs = (b, g, n, cols, sp = 130, life = .5, size = 6) => { for (let i = 0; i < n; i++) { const q = Math.random() * TAU, v = sp * (.4 + Math.random() * .8); pt(b.x, b.y, cos(q) * v, sin(q) * v, life * (.6 + Math.random() * .6), cols[i % cols.length], size * (.7 + Math.random() * .6), g); } };
    const impact = b => {
      const st = b.st || sty().shot; burst(b.x, b.y, b.col, 4, 90, .3, 2);
      switch (st) {
        case 'shard': glyphs(b, '\u25C6', 5, ['#7fd6ff', '#fff'], 150); break;
        case 'star': case 'diamond': glyphs(b, '\u2726', 4, [b.col, '#fff'], 130); break;
        case 'blade': case 'ribbon': glyphs(b, '\u2727', 4, ['#ffe28a', '#fff'], 150); break;
        case 'needle': glyphs(b, '\u271A', 3, ['#fff', '#6fe0f0'], 90, .6); break;
        case 'drop': for (let i = 0; i < 5; i++) glyphs(b, '\u25CF', 1, [b.col], 70, .5, 5); break;
        case 'spore': for (let i = 0; i < 9; i++) { const q = i * TAU / 9; pt(b.x, b.y, cos(q) * 55, sin(q) * 55, .5, b.col, 3); } break;
        case 'glitch': case 'pixel': glyphs(b, '\u25A0', 5, ['#18ff7a', '#ff2a6d', '#18e0ff'], 170, .45, 6); break;
        case 'flame': case 'ember': for (let i = 0; i < 6; i++) pt(b.x + (Math.random() - .5) * 8, b.y, (Math.random() - .5) * 60, -70 - Math.random() * 110, .55, i % 2 ? '#ffb030' : b.col, 3 + Math.random() * 2); break;
        case 'gaze': case 'wraith': glyphs(b, '\u25C9', 2, ['#ff3b5c', '#fff'], 60, .5, 8); break;
        case 'lance': burst(b.x, b.y, '#fff', 10, 280, .22, 2); break;
        case 'heavy': burst(b.x, b.y, b.col, 14, 210, .5, 4); S().shake = Math.max(S().shake, .08); break;
        case 'bubble': glyphs(b, '\u25CB', 4, [b.col, '#fff'], 70, .6, 7); break;
      }
    };

    // ---------------- zonas de perigo ----------------
    const rim = (z, k, t, c1) => {
      ctx.globalAlpha = .85; ctx.strokeStyle = D; ctx.lineWidth = 7; arc(z.x, z.y, z.r); ctx.stroke(); ctx.strokeStyle = c1; ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 50; ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = .95; ctx.lineWidth = 3; arc(z.x, z.y, z.r * (1 - k)); ctx.stroke();                 // anel que fecha = contagem do aviso
    };
    const tint = (z, k, t, c) => { ctx.fillStyle = c; ctx.globalAlpha = (.12 + .28 * k) * (.8 + .2 * sin(t * 18)); arc(z.x, z.y, z.r); ctx.fill(); };
    const tongues = (z, n, hh, t, c, inw) => { const sg = inw ? -1 : 1; ctx.fillStyle = c; ctx.strokeStyle = D; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
      for (let j = 0; j < n; j++) { const an = j * TAU / n + (inw ? 0 : t * .6), w = TAU / n * .32, h = hh * (inw ? 1 : .7 + .3 * sin(t * 14 + j * 1.7)); ctx.beginPath(); ctx.moveTo(z.x + cos(an - w) * z.r, z.y + sin(an - w) * z.r); ctx.lineTo(z.x + cos(an) * (z.r + h * sg), z.y + sin(an) * (z.r + h * sg)); ctx.lineTo(z.x + cos(an + w) * z.r, z.y + sin(an + w) * z.r); ctx.closePath(); ctx.fill(); ctx.stroke(); } };
    const hexa = (x, y, R, rot) => { for (let q = 0; q < 2; q++) { ctx.beginPath(); for (let j = 0; j < 3; j++) { const an = rot + q * PI + j * TAU / 3 - PI / 2; j ? ctx.lineTo(x + cos(an) * R, y + sin(an) * R) : ctx.moveTo(x + cos(an) * R, y + sin(an) * R); } ctx.closePath(); ctx.stroke(); } };

    const ZN = {
      plain(z, k, dn, f, t) { if (dn) { ctx.fillStyle = z.col; ctx.globalAlpha = .62 * f; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); } else { tint(z, k, t, '#ff1f3d'); rim(z, k, t, '#ff2e4a'); } },
      void(z, k, dn, f, t) {
        if (!dn) { const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); g.addColorStop(0, 'rgba(0,0,8,.85)'); g.addColorStop(1, 'rgba(30,50,160,.25)'); ctx.globalAlpha = .45 + .4 * k; ctx.fillStyle = g; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = 1; rim(z, k, t, '#7fd6ff');
          ctx.fillStyle = '#fff'; for (let j = 0; j < 6; j++) { const an = t * 2 + j * TAU / 6, d = z.r * (.95 - .65 * k); arc(z.x + cos(an) * d, z.y + sin(an) * d, 2.6); ctx.fill(); } }
        else { ctx.globalAlpha = .55 * f; ctx.fillStyle = z.col; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = .85 * f; ctx.fillStyle = '#000'; arc(z.x, z.y, z.r * (.35 + .6 * f)); ctx.fill(); ctx.globalAlpha = f; ctx.strokeStyle = '#7fd6ff'; ctx.lineWidth = 5; arc(z.x, z.y, z.r); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; for (let j = 0; j < 10; j++) { const an = j * TAU / 10 + 1; ctx.beginPath(); ctx.moveTo(z.x + cos(an) * z.r * .3, z.y + sin(an) * z.r * .3); ctx.lineTo(z.x + cos(an) * z.r * 1.15, z.y + sin(an) * z.r * 1.15); ctx.stroke(); } }
      },
      seal(z, k, dn, f, t) {
        if (!dn) { tint(z, k, t, '#ffd86a'); rim(z, k, t, '#ffd24a'); ctx.globalAlpha = .95; ctx.strokeStyle = D; ctx.lineWidth = 5; hexa(z.x, z.y, z.r * .82, t * 1.2); ctx.strokeStyle = '#ffd86a'; ctx.lineWidth = 2.4; hexa(z.x, z.y, z.r * .82, t * 1.2); arc(z.x, z.y, z.r * .5); ctx.stroke(); }
        else { ctx.globalAlpha = .6 * f; ctx.fillStyle = z.col; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); hexa(z.x, z.y, z.r * (.82 + .3 * (1 - f)), t * 3); ctx.lineWidth = 2; for (let j = 0; j < 12; j++) { const an = j * TAU / 12; ctx.beginPath(); ctx.moveTo(z.x + cos(an) * z.r * .5, z.y + sin(an) * z.r * .5); ctx.lineTo(z.x + cos(an) * z.r * 1.2, z.y + sin(an) * z.r * 1.2); ctx.stroke(); } }
      },
      bubbles(z, k, dn, f, t) {
        if (!dn) { tint(z, k, t, z.col); rim(z, k, t, '#9ff5ff'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; for (let j = 0; j < 7; j++) { const an = j * 1.047 + z.x, d = z.r * (.15 + .55 * hs(j, z.y)), y = z.y + sin(an) * d - ((t * 30 + j * 20) % (z.r * .5)), r = z.r * .12 * (1 + .4 * sin(t * 5 + j)); ctx.globalAlpha = .85; arc(z.x + cos(an) * d, y, r); ctx.stroke(); ctx.globalAlpha = .25; ctx.fillStyle = z.col; ctx.fill(); } }
        else { ctx.globalAlpha = .5 * f; ctx.fillStyle = z.col; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; for (let q = 0; q < 3; q++) { arc(z.x, z.y, z.r * (.35 + .3 * q + .25 * (1 - f))); ctx.stroke(); } }
      },
      grid(z, k, dn, f, t) {
        if (!dn) { tint(z, k, t, '#18ff7a'); ctx.save(); arc(z.x, z.y, z.r); ctx.clip(); ctx.strokeStyle = '#18ff7a'; ctx.globalAlpha = .75; ctx.lineWidth = 1.5; const g = z.r / 3; for (let q = -3; q <= 3; q++) { ctx.beginPath(); ctx.moveTo(z.x + q * g, z.y - z.r); ctx.lineTo(z.x + q * g, z.y + z.r); ctx.moveTo(z.x - z.r, z.y + q * g); ctx.lineTo(z.x + z.r, z.y + q * g); ctx.stroke(); }
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; const y = z.y - z.r + ((t * 1.6) % 1) * z.r * 2; ctx.beginPath(); ctx.moveTo(z.x - z.r, y); ctx.lineTo(z.x + z.r, y); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1; rim(z, k, t, '#18ff7a'); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.strokeRect(z.x - z.r * .8, z.y - z.r * .8, z.r * 1.6, z.r * 1.6); ctx.setLineDash([]); }
        else { ctx.globalAlpha = .5 * f; ctx.fillStyle = z.col; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; for (let j = 0; j < 14; j++) { const an = hs(j, z.x) * TAU, d = z.r * hs(j, z.y) * .95, sz = z.r * (.08 + .1 * hs(j, 5)); ctx.fillStyle = j % 3 ? '#fff' : '#18ff7a'; ctx.fillRect(z.x + cos(an) * d - sz / 2, z.y + sin(an) * d - sz / 2, sz, sz); } ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; const q = z.r * (1 + .25 * (1 - f)); ctx.strokeRect(z.x - q, z.y - q, q * 2, q * 2); }
      },
      fire(z, k, dn, f, t) {
        if (!dn) { tint(z, k, t, '#ff6a00'); rim(z, k, t, '#ff8a2a'); ctx.globalAlpha = .85; tongues(z, 14, z.r * .42 * (.3 + .7 * k), t, '#ff8a2a', false); }
        else { const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); g.addColorStop(0, '#fff3b0'); g.addColorStop(.5, z.col); g.addColorStop(1, 'rgba(255,60,0,.4)'); ctx.globalAlpha = .75 * f; ctx.fillStyle = g; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; tongues(z, 16, z.r * .6, t, '#ffb030', false); ctx.fillStyle = '#fff'; ctx.globalAlpha = .9 * f; arc(z.x, z.y, z.r * .3); ctx.fill(); }
      },
      maw(z, k, dn, f, t) {
        if (!dn) { tint(z, k, t, '#6a0a1a'); rim(z, k, t, '#c0243c'); ctx.globalAlpha = .95; tongues(z, 16, z.r * (.2 + .28 * k), t, '#f4efe4', true); ctx.fillStyle = D; arc(z.x, z.y, z.r * .2 * (1 + .15 * sin(t * 10))); ctx.fill(); ctx.fillStyle = '#ff2e4a'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * .04, z.r * .14, 0, 0, TAU); ctx.fill(); }
        else { ctx.globalAlpha = .6 * f; ctx.fillStyle = z.col; arc(z.x, z.y, z.r); ctx.fill(); ctx.globalAlpha = f; tongues(z, 16, z.r * (.5 + .1 * f), t, '#f4efe4', true); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; arc(z.x, z.y, z.r); ctx.stroke(); }
      },
    };
    const drawZone = z => {
      const s = S(), t = s.t, k = Math.min(1, z.t / z.delay), dn = z.t >= z.delay, f = Math.max(0, dn ? 1 - (z.t - z.delay) / .35 : 1), st = z.st || sty().zone;
      ctx.save(); ctx.globalAlpha = f;
      if (z.pillar) { const pw2 = dn ? z.r * 1.6 * f : z.r * .35 * k, g = ctx.createLinearGradient(0, z.y - 900, 0, z.y); g.addColorStop(0, z.col + '00'); g.addColorStop(1, z.col + (dn ? 'ee' : '66')); ctx.fillStyle = g; ctx.fillRect(z.x - pw2 / 2, z.y - 900, pw2, 900); }
      (ZN[st] || ZN.plain)(z, k, dn, f, t); ctx.restore();
    };
    // a explosão da zona solta partículas do tema
    const zoneBoom = z => {
      const st = z.st || sty().zone, n = z.pillar ? 22 : 16; burst(z.x, z.y, z.col, n, 230, .6, 4);
      const gl = (g, m, cols, sp, life, size, up) => { for (let i = 0; i < m; i++) { const q = Math.random() * TAU, v = sp * (.4 + Math.random() * .8); pt(z.x + cos(q) * z.r * .5, z.y + sin(q) * z.r * .5, up ? (Math.random() - .5) * 60 : cos(q) * v, up ? -v : sin(q) * v, life * (.6 + Math.random() * .6), cols[i % cols.length], size, g); } };
      if (st === 'void') gl('\u2726', 8, ['#fff', '#7fd6ff'], 220, .7, 8);
      else if (st === 'seal') gl('\u2726', 7, ['#ffe28a', '#fff'], 160, .8, 9, true);
      else if (st === 'bubbles') gl('\u25CB', 9, [z.col, '#fff'], 120, .9, 9, true);
      else if (st === 'grid') gl('\u25A0', 12, ['#18ff7a', '#fff', '#ff2a6d'], 240, .55, 7);
      else if (st === 'fire') { for (let i = 0; i < 12; i++) pt(z.x + (Math.random() - .5) * z.r, z.y, (Math.random() - .5) * 80, -110 - Math.random() * 190, .7, i % 2 ? '#ffb030' : '#ff5a2a', 3 + Math.random() * 3); }
      else if (st === 'maw') gl('\u25C6', 6, ['#c0243c', '#f4efe4'], 190, .6, 8);
    };

    // ---------------- raio: desenho extra por cima do núcleo, no espaço do raio (x para frente) ----------------
    const beam = (ww, L, t, col) => {
      const p = sty().beam; if (!p) return; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (p === 'spark') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, 0); for (let x = 30, i = 0; x < L; x += 36, i++) ctx.lineTo(x, sin((i + Math.floor(t * 30)) * 12.9898) * ww * .38); ctx.stroke(); }
      else if (p === 'rays') { ctx.strokeStyle = col; ctx.lineWidth = 2.2; for (const o of [-.75, 0, .75]) { ctx.beginPath(); ctx.moveTo(0, o * ww); ctx.lineTo(L, o * ww); ctx.stroke(); } ctx.fillStyle = '#fff'; for (let j = 0; j < 5; j++) { const x = (t * 900 + j * 300) % L; arc(x, 0, ww * .2); ctx.fill(); } }
      else if (p === 'wave') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x < L; x += 18) { const y = sin(x * .03 - t * 30) * ww * .4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      else if (p === 'dash') { ctx.fillStyle = '#fff'; ctx.globalAlpha *= .55; for (let x = -((t * 500) % 90); x < L; x += 90) ctx.fillRect(Math.max(0, x), -ww * .9, 12, ww * 1.8); }
      else if (p === 'flame') { ctx.strokeStyle = col; ctx.lineWidth = 4; for (const sg of [-1, 1]) { ctx.beginPath(); for (let x = 0; x < L; x += 16) { const y = sg * ww * .9 + sin(x * .05 - t * 35 + sg) * ww * .25; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } }
      else if (p === 'tendril') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha *= .75; for (let q = 0; q < 3; q++) { ctx.beginPath(); for (let x = 0; x < L; x += 16) { const y = sin(x * .04 - t * 22 + q * 2.1) * ww * .5; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } }
    };

    // ---------------- onda de choque ----------------
    const shockRing = (x, y, R, a, col, t) => {
      const sg = sty().zone; ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round';
      const base = (w1, w2, c) => { ctx.strokeStyle = D; ctx.lineWidth = w1; arc(x, y, R); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w2; ctx.stroke(); };
      if (sg === 'void') { base(16, 7, col); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; arc(x, y, R - 9); ctx.stroke(); ctx.fillStyle = '#fff'; for (let j = 0; j < 14; j++) { const an = j * TAU / 14 + t * .8; arc(x + cos(an) * R, y + sin(an) * R, 3); ctx.fill(); } }
      else if (sg === 'seal') { base(20, 8, col); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3; arc(x, y, R - 16); ctx.stroke(); ctx.lineWidth = 2; for (let j = 0; j < 36; j++) { const an = j * TAU / 36; ctx.beginPath(); ctx.moveTo(x + cos(an) * (R - 7), y + sin(an) * (R - 7)); ctx.lineTo(x + cos(an) * (R + 7), y + sin(an) * (R + 7)); ctx.stroke(); } }
      else if (sg === 'bubbles') { base(18, 6, col); for (let j = 0; j < 22; j++) { const an = j * TAU / 22 + t, r = 5 + 3 * sin(t * 6 + j); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; arc(x + cos(an) * R, y + sin(an) * R, r); ctx.stroke(); ctx.globalAlpha = a * .35; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = a; } }
      else if (sg === 'grid') { ctx.strokeStyle = D; ctx.lineWidth = 20; arc(x, y, R); ctx.stroke(); ctx.lineCap = 'butt'; ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.setLineDash([20, 10]); ctx.lineDashOffset = -t * 90; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([8, 22]); ctx.stroke(); ctx.setLineDash([]); }
      else if (sg === 'fire') { base(18, 9, col); ctx.fillStyle = '#ffb030'; ctx.strokeStyle = D; ctx.lineWidth = 1.5; const n = Math.max(18, Math.floor(R / 6)); for (let j = 0; j < n; j++) { const an = j * TAU / n, w = TAU / n * .35, h = 12 + 8 * sin(t * 14 + j * 1.3); ctx.beginPath(); ctx.moveTo(x + cos(an - w) * (R + 5), y + sin(an - w) * (R + 5)); ctx.lineTo(x + cos(an) * (R + 5 + h), y + sin(an) * (R + 5 + h)); ctx.lineTo(x + cos(an + w) * (R + 5), y + sin(an + w) * (R + 5)); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      else if (sg === 'maw') { base(18, 8, col); ctx.fillStyle = '#f4efe4'; ctx.strokeStyle = D; ctx.lineWidth = 1.5; const n = Math.max(16, Math.floor(R / 7)); for (let j = 0; j < n; j++) { const an = j * TAU / n, w = TAU / n * .3; ctx.beginPath(); ctx.moveTo(x + cos(an - w) * (R - 4), y + sin(an - w) * (R - 4)); ctx.lineTo(x + cos(an) * (R - 20), y + sin(an) * (R - 20)); ctx.lineTo(x + cos(an + w) * (R - 4), y + sin(an + w) * (R - 4)); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      else { base(20, 12, col); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; arc(x, y, R); ctx.stroke(); }
      ctx.restore();
    };

    return { pick, drawShot, impact, drawZone, zoneBoom, beam, shockRing, shots: Object.keys(SH), zones: Object.keys(ZN) };
  };
  return { make };
})();
