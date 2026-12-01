// Motor do jogo (estilo Vampire Survivors) — tema Alien Stage
const Game = (() => {
  // alpha:false = canvas opaco (o fundo do palco cobre tudo), o navegador compõe mais rápido.
  const cv = document.getElementById('game'), ctx = cv.getContext('2d', { alpha: false }), TAU = 6.283;
  let W, H;
  const hyp = (a, b) => Math.sqrt(a * a + b * b);
  // Qualidade adaptativa: RS = escala de resolução do canvas (1 = cheia). Cai sozinha se o FPS ficar baixo e volta quando sobra folga.
  // QK/SK = fator do brilho (shadowBlur): QK pela qualidade, SK é o valor efetivo no frame (zerado depois de N inimigos com brilho).
  const RSMAX = Math.min(2, Math.max(1, window.devicePixelRatio || 1));      // telas de alta densidade renderizam em resolução maior (imagem bem mais nítida)
  let RS = RSMAX, QK = 1, SK = 1, ema = 16.7, ctl = 0, calm = 0, showFps = false, fpsN = 0, fpsT = 0, fpsV = 0;
  { const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur');
    if (d && d.set) Object.defineProperty(ctx, 'shadowBlur', { get() { return d.get.call(ctx); }, set(v) { d.set.call(ctx, v * SK); }, configurable: true }); }
  const resize = () => { W = innerWidth; H = innerHeight; cv.width = Math.round(W * RS); cv.height = Math.round(H * RS); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  const applyQ = () => { QK = RS >= .95 ? 1 : RS >= .8 ? .5 : 0; SK = QK; resize(); };
  function adapt(ms) {
    if (ms > 500) return;                                  // aba em segundo plano: ignora
    if (ms > 120) ms = 120;                                // quadro muito lento conta como 120ms (antes era ignorado e a resolução nunca baixava)
    ema += (ms - ema) * .06; ctl += ms; fpsN++; fpsT += ms;
    if (fpsT >= 500) { fpsV = Math.round(fpsN * 1000 / fpsT); fpsN = 0; fpsT = 0; }
    if (ctl < 1500) return; ctl = 0;
    if (ema > 26 && RS > .55) { RS = Math.max(.55, +(RS - (ema > 40 ? .25 : .15)).toFixed(2)); calm = 0; applyQ(); }                       // abaixo de ~38 fps: baixa a resolução
    else if (ema < 17.5 && RS < RSMAX) { if (++calm >= 3) { RS = Math.min(RSMAX, +(RS + .1).toFixed(2)); calm = 0; applyQ(); } } // folga por ~4,5s: sobe de novo
    else calm = 0;
  }
  addEventListener('resize', resize); resize();

  const keys = {};
  const clearInput = () => { for (const k in keys) keys[k] = false; touch = null; };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys[k] = true; if (e.key === 'F3') { e.preventDefault(); showFps = !showFps; } if (s && !s.over && !s.halt && !e.repeat) { if (Settings.is('ult', k)) { e.preventDefault(); useUlt(); } else if (Settings.is('sp', k)) { e.preventDefault(); useSpecial(); } else if (Settings.is('dash', k)) { e.preventDefault(); useDash(); } } else if (k === ' ') e.preventDefault(); });
  addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
  let touch = null;
  addEventListener('blur', () => clearInput());
  // Mira: o personagem atira para onde está o cursor do mouse. Em telas de toque continua mirando no inimigo mais próximo.
  const aim = { x: 0, y: 0, on: false }, AP = { x: 0, y: 0 };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { aim.x = e.clientX; aim.y = e.clientY; aim.on = true; } else aim.on = false; }, { passive: true });
  cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touch = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });   // arrastar para andar só no toque (o mouse é a mira)
  cv.addEventListener('pointermove', e => { if (touch) { touch.dx = e.clientX - touch.x; touch.dy = e.clientY - touch.y; } });
  addEventListener('pointerup', () => touch = null);

  const MAXLV = 6;
  const ARENA = 2700, GAP = 170;   // o palco vai de -ARENA a +ARENA (a borda desenhada); ninguém pisa além de ARENA-GAP, então a borda fica afastada
  const MAXEN = 67;              // limite de inimigos vivos ao mesmo tempo
  const clampXY = (o, m = 0) => { const a = ARENA - GAP - m; if (o.x > a) o.x = a; else if (o.x < -a) o.x = -a; if (o.y > a) o.y = a; else if (o.y < -a) o.y = -a; };
  let s, raf, last, cb, ch, img, face, pix, map, cuts, tarotImg, frames, rawFrames;

  // Reaproveita os arrays de entidades/efeitos para evitar alocações por frame.
  // A ordem dos itens restantes é preservada.
  const compact = (list, keep) => {
    let write = 0;
    for (let read = 0; read < list.length; read++) {
      const item = list[read];
      if (keep(item)) list[write++] = item;
    }
    list.length = write;
    return list;
  };

  // sprite em pixel art: ampliado 4× sem suavizar e depois reduzido com filtro de qualidade = contorno firme, sem serrilhado nem tremida
  const CRISP = new WeakMap();
  function crispSprite(im) {
    if (!im || !im.width) return im; let c = CRISP.get(im); if (c) return c;
    c = document.createElement('canvas'); c.width = im.width * 4; c.height = im.height * 4; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, c.width, c.height); CRISP.set(im, c); return c;
  }
  function start(o) {
    ch = o.ch; rawFrames = o.frames && o.frames.length ? o.frames : [o.img]; frames = rawFrames.map(crispSprite); img = frames[0]; face = o.face && o.face.naturalWidth ? o.face : null; pix = o.img; cb = o; map = o.map; const up = o.up;
    const hp = Math.round((100 + up.hp * 20) * ch.hp);
    s = {
      sk: { cd: ch.sk.cd * .3, max: ch.sk.cd }, sp: { cd: ch.sp.cd * .35, max: ch.sp.cd }, eff: [], ov: [], gh: [], ink: [], hearts: [], swq: [], flw: [], bub: [], b: {}, tr: { tier: 0, cd2: 0, cd3: 0, lp: 0 },
      shield: 0, adr: 0, kc: 0, face: { x: 1, y: 0 }, xpm: map.mod.xp || 1, enm: map.mod.en || 1, hpm: map.mod.hp || 1,
      imm: 0, pacify: 0, freeze: 0, ls: 0, lsT: 0, rdm: 0, cs: 0, csT: 0, stk: 0, zone: null, leap: 1, dist: 0, lowT: 0, gemN: 0, shw: 0, gc: 0, lastStand: 0, sacEnd: 0, rg: null, absorb: null, inkT: 0,
      up: up, pa: {}, t: 0, kills: 0, halt: false, lvl: false, over: false, dying: 0, spawn: 0, bossAt: 75, eb: [], tz: [], cp: [], cut: null, nb: 0, bonus: 0, cmb: null, cmbUse: {}, bk: [], warn: 0, bossE: null, hurtT: 0, orb: 0, waveT: 0, shake: 0, mv: false, lean: 0,
      p: { x: 0, y: 0, r: 14, hp, max: hp, spd: 170 * (1 + .05 * up.spd) * ch.spd, inv: 0, lv: 1, xp: 0, next: 5, mag: map.mod.mag || 0 },
      dmg: (1 + .1 * up.dmg) * ch.dm, w: { mic: 1, wave: 0, orbit: 0 }, cd: 0, orbs: [],
      en: [], shots: [], gems: [], fx: [], pt: [], dn: [], rf: [], rfT: 3, dsh: { cd: 0, t: 0, dx: 1, dy: 0 }
    };
    s.test = !!o.test; s.inf = !!o.inf; s.winT = 0;
    if (s.test) {      // sala de teste: palco vazio, um único alvo com vida infinita, sem flores, sem chefe, recargas rápidas
      s.spawn = Infinity; s.bossAt = Infinity; s.rfT = Infinity; s.sk.cd = 0; s.sp.cd = 0;
      s.en.push({ x: 0, y: -260, home: { x: 0, y: -260 }, kind: 'grunt', r: 30, hp: 1e12, maxhp: 1e12, spd: 0, dmg: 0, xp: 0, col: map.col, hitCd: 0, flash: 0, ph: 0, sl: 0, slf: .3, stun: 0, frz: 0, conf: 0, chm: 0, psn: 0, brn: 0, inf: true });
    } else for (let i = 0; i < 6; i++) spawnFlower(true);          // várias flores de cura já no início
    ema = 16.7; ctl = -3000; calm = 0;          // 3s de aquecimento: a transição de tela e o carregamento não contam para a qualidade adaptativa
    cuts = o.cut || {}; tarotImg = o.tarotImg || {}; if (!cb.tarot) cb.tarot = {}; if (TAROT[ch.id] && !cb.tarot[ch.id]) cb.tarot[ch.id] = { p: 0, u: 0, t: 0 };      
    s.xpm *= 1 + .05 * (up.xp || 0); s.xpb = s.xpm;      // upgrade de treino "Ouvido Absoluto" (+5% de XP por nível)
    clearInput(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  const stop = () => { cancelAnimationFrame(raf); s = null; clearInput(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); };
  const pause = () => { if (s && !s.over && !s.dying) s.halt = true; };
  const resume = () => { if (s) { s.halt = false; last = performance.now(); } };

  // v34: rede de segurança. Um erro isolado (efeito, ataque de chefe, desenho) não pode mais interromper o laço e congelar a partida.
  let errRun = 0;
  const fail = er => { window.__ge = (window.__ge || 0) + 1; if (window.__ge <= 5) console.error('[jogo] erro isolado:', er); };
  function recover() {       // erro repetido: descarta o que pode estar quebrado (efeitos, tiros, zonas, avisos) e segue o jogo
    s.eff = []; s.ov = []; s.eb = []; s.tz = []; if (s.bossE) s.bossE.aiBad = (s.bossE.aiBad || 0) + 1;
    try { cv.width = cv.width; ctx.setTransform(RS, 0, 0, RS, 0, 0); } catch (e) {}
  }
  function loop(now) {
    if (!s) return;
    const raw = now - last, dt = Math.max(0, Math.min(.05, raw / 1000)); last = now; adapt(raw);
    let bad = false;
    if (!s.halt && !s.lvl && !s.over) { try { update(dt); } catch (er) { bad = true; fail(er); } }
    try { draw(); } catch (er) { bad = true; fail(er); try { ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } catch (e) {} }
    if (bad) { if (++errRun >= 3) { recover(); errRun = 0; } } else errRun = 0;
    if (showFps) { ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.font = '700 12px monospace'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(W - 150, H - 24, 142, 18); ctx.fillStyle = fpsV >= 50 ? '#7dffb0' : fpsV >= 35 ? '#ffe066' : '#ff6a86'; ctx.fillText(`${fpsV} FPS · render ${Math.round(RS * 100)}%`, W - 12, H - 11); }
    if (s && !s.over) raf = requestAnimationFrame(loop);
  }

  // Busca o alvo sem criar um objeto intermediário para cada inimigo.
  // Inimigos já derrotados são ignorados para evitar tiros mirando em cadáveres.
  const near = (x, y, list) => {
    let best = null, bestD = Infinity;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  };

  // Embaralhamento uniforme, sem o custo e o comportamento indefinido de sort aleatório.
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const burst = (x, y, col, n, sp = 130, life = .5, size = 3) => {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random());
      const st = n >= 6 && i % 4 === 0; s.pt.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (.5 + Math.random() * .5), max: life, col, size: st ? size * 1.7 : size, g: st ? '*' : undefined }); }
  };

  // ================= v10: kits dos personagens (arma + especial + ultimate), sinergias e tarô =================
  const D = () => s.dmg * (s.b.hr > 0 ? 2 : 1) * (s.b.sac > 0 ? 3 : 1) * (1 + .04 * (s.stk || 0));   // multiplicador de dano geral
  const X_ = id => (s.pa && s.pa[id]) || 0;
  // dano das armas básicas: Salto de Fé (Till) + upgrades exclusivos (Mira Firme, Cristal Afiado, Adrenalina)
  const Dw = () => D() * (s.leap || 1) * (1 + .10 * X_('hy_aim') + .12 * X_('lu_edge')) * (X_('ti_rage') && s.p.hp < s.p.max * .5 ? 1 + .12 * X_('ti_rage') : 1);
  // modificadores dos tiros da arma básica (só valem dentro de fire(), nunca nos tiros de ultimate/especial)
  const exMods = () => ({ pierce: X_('hy_pierce'), xm: Math.ceil(X_('hy_burst') / 2) + X_('mi_fan') + Math.ceil(X_('lu_vib') / 2), bnc: X_('su_bounce'), slow: .6 * X_('su_frost'),
    size: 1 + .14 * X_('mi_big') + .12 * X_('ti_heavy'), life: (1 + .1 * X_('mi_big')) * (1 + .14 * X_('lu_string')), spd: 1 + .1 * X_('lu_string'), kb: 22 * X_('ti_heavy'),
    melee: 1 + .1 * X_('iv_reach'), swing: .18 * X_('iv_double') });                                                              // armas básicas (Salto de Fé do Till)
  const PCOL = id => CHARS.find(c => c.id === id).col, PACC = id => CHARS.find(c => c.id === id).acc, PNAME = id => CHARS.find(c => c.id === id).name;
  const ang2 = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const onScr = (e, m = 0) => Math.abs(e.x - s.p.x) < W / 2 + m + (e.r || 0) && Math.abs(e.y - s.p.y) < H / 2 + m + (e.r || 0);
  const each = (fn, test) => { for (const e of s.en) if (!e.dead && (!test || test(e))) fn(e); };
  const tier = id => (ch.id === id && s.tr ? s.tr.tier : 0);
  const lowHp = () => 1 - s.p.hp / s.p.max;
  const ivanLow = () => tier('ivan') >= 1 ? lowHp() : 0;
  const vuln = () => s.p.inv <= 0 && s.dsh.t <= 0;        // pode levar dano? (o dash dá imunidade só enquanto dura)
  const U = k => (s.up && s.up[k]) || 0;                 // nível de cada melhoria do treino
  const critC = () => .05 + .02 * U('crit') + .05 * (s.pa.crit || 0) + (s.b.rage > 0 ? .35 : 0) + ivanLow() * .4 + ((s.leap || 1) > 1.5 ? .5 : 0);
  const critM = () => 2 + (s.b.rage > 0 ? 1 : 0);
  const atkSpd = () => (1 + .04 * U('atk')) * (1 + .1 * (s.pa.atk || 0)) * (s.b.rage > 0 ? 1.8 : 1) * (s.b.hy > 0 ? 1.5 : 1) * (s.b.cl > 0 ? 4 : 1) * (s.b.lk > 0 ? 1.3 : 1) * (1 + ivanLow() * .8);
  const spdMul = () => (s.b.hy > 0 ? 1.5 : 1) * (s.b.fz > 0 ? 1.5 : 1) * (s.b.lk > 0 ? 1.9 : 1) * (1 + .02 * (s.cs || 0));
  const drMul = () => Math.min(.75, .025 * U('arm') + .04 * (s.pa.arm || 0) + .03 * X_('ti_skin') + .03 * (s.cs || 0) + .012 * (s.stk || 0) + (s.b.vv > 0 ? .8 : 0));

  // ---------- status dos inimigos ----------
  const slowE = (e, t, f = .3) => { e.sl = Math.max(e.sl || 0, t); e.slf = f; };
  const stunE = (e, t) => { e.stun = Math.max(e.stun || 0, e.boss ? t * .4 : t); };
  const freezeE = (e, t) => { e.frz = Math.max(e.frz || 0, e.boss ? t * .5 : t); };
  const knock = (e, a, d) => { if (e.boss) d *= .2; e.kx = (e.kx || 0) + Math.cos(a) * d * 4; e.ky = (e.ky || 0) + Math.sin(a) * d * 4; };
  const poisonE = (e, dps, t = 4) => { e.psn = Math.max(e.psn || 0, t); e.psd = Math.max(e.psd || 0, dps); };
  const burnE = (e, dps, t = 3) => { e.brn = Math.max(e.brn || 0, t); e.brd = Math.max(e.brd || 0, dps); };
  const pickOther = e => { let best = null, bd = Infinity; for (let i = 0; i < 14 && s.en.length > 1; i++) { const o = s.en[(Math.random() * s.en.length) | 0]; if (o === e || o.dead) continue; const d = d2(e, o); if (d < bd) { bd = d; best = o; } } return best; };

  // ---------- dano: crítico e armadura ----------
  const evt = (type, d) => { if (s && s.test) return; if (cb && cb.onEvt) cb.onEvt(type, Object.assign({ map: map.id, ch: ch.id }, d)); };   // avisa a interface (missões)
  // número de dano que sobe e some (golpes rápidos no mesmo alvo se somam). Os inimigos só mostram a barra de vida, nunca o número da vida.
  let critNow = false;
  function dnum(e, v, col) {
    if (!(v >= .5) || v >= 1e6 || !s.dn) return;
    e.dna = (e.dna || 0) + v;
    if ((e.dnT || 0) > s.t && e.hp > 0) return;
    if (!onScr(e, 40) || s.dn.length > 46) { e.dna = 0; return; }
    s.dn.push({ x: e.x + rnd(-e.r * .5, e.r * .5), y: e.y - e.r * 1.25, v: Math.round(e.dna), t: 0, crit: critNow, col: critNow ? '#fff27a' : '#ffffff', tint: col || '#ff2e88', vx: rnd(-16, 16) });
    e.dna = 0; e.dnT = s.t + .14;
  }
  function drawNums() {
    if (!s.dn.length) return;
    ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'source-over';
    for (const q of s.dn) {
      const k = q.t / .9, a = k < .12 ? k / .12 : Math.max(0, 1 - (k - .5) / .5), pop = k < .2 ? 1 + .55 * (1 - k / .2) : 1;
      const sz = Math.round(((q.crit ? 23 : 15) + Math.min(10, Math.sqrt(q.v) * .45)) * pop);
      const tx = String(q.v) + (q.crit ? '!' : '');
      ctx.globalAlpha = Math.max(0, a); ctx.font = `800 ${sz}px ${FONT}`;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,4,22,.92)'; ctx.strokeText(tx, q.x, q.y);
      ctx.lineWidth = 2; ctx.strokeStyle = q.tint; ctx.globalAlpha = Math.max(0, a) * .8; ctx.strokeText(tx, q.x, q.y);
      ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = q.col; ctx.fillText(tx, q.x, q.y);
    }
    ctx.restore();
  }
  function hit(e, dmg, col, o = {}) {
    let m = o.mult || 1, c = false;
    if (o.crit !== false && Math.random() < critC()) { m *= critM(); c = true; }
    const arm = o.ign || s.b.lk > 0 ? 0 : (e.arm || 0);
    critNow = c; hurt(e, dmg * m * (1 - arm), c ? '#fff27a' : col, o.src); critNow = false;
    if (c) s.pt.push({ x: e.x, y: e.y - e.r, vx: 0, vy: -50, life: .5, max: .5, col: '#fff27a', size: 9, g: '✦' });
  }
  function hurt(e, dmg, col, src) {
    if (e.dead) return;
    const real = e.inf ? Math.min(dmg, 1e4) : Math.min(dmg, Math.max(0, e.hp));
    e.hp -= dmg; if (e.inf) e.hp = e.maxhp; e.flash = .08; burst(e.x, e.y, col || '#fff', 4, 90, .3, 2);
    if (e.kind === 'native' && map.id === 'blinkgone' && !e.nv) for (let i = 0; i < 3; i++) { const q = Math.random() * TAU, v = 60 + Math.random() * 90; s.pt.push({ x: e.x, y: e.y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: .55, max: .55, col: '#18ff7a', size: 5 + Math.random() * 3, g: '\u25A0' }); }      // Pixel Corrompido: solta quadrados verdes ao ser atingido
    dnum(e, real, col);
    if (src === 'conf') e.cfk = 1;
    if (s.ls > 0 && real > 0) s.p.hp = Math.min(s.p.max, s.p.hp + real * s.ls);
    if (s.pa.vamp && real > 0 && !s.test) s.p.hp = Math.min(s.p.max, s.p.hp + Math.min(real, 400) * .008 * s.pa.vamp);      // Voz Vampírica
    if (e.hp <= 0) onKill(e);
  }
  // XP é uma nota musical: quanto mais difícil o inimigo, maior e mais brilhante a nota (e mais XP ela dá)
  const gemTier = v => v < 2 ? 0 : v < 5 ? 1 : v < 12 ? 2 : 3;
  function dropGem(x, y, v, boss) {
    if (!(v > 0)) return;
    if (s.pa.luck && Math.random() < .07 * s.pa.luck) v *= 2;      // Sorte de Estrela
    const g = { x, y, v, boss: !!boss }; clampXY(g, 10);
    if (s.gems.length > 300 && !boss) { s.gems[(Math.random() * s.gems.length) | 0].v += v; return; }      // muitas notas no chão: junta nas existentes
    s.gems.push(g);
  }
  const NOTEC = [];
  const noteSprite = t => NOTEC[t] || (NOTEC[t] = (() => {
    const sz = [46, 56, 70, 92][t], col = ['#ffd23f', '#46e6ff', '#ff5fd0', '#ffffff'][t], dbl = t >= 2, c = document.createElement('canvas'); c.width = c.height = sz;
    const g = c.getContext('2d'), h = sz / 2, gr = g.createRadialGradient(h, h, 2, h, h, h);
    gr.addColorStop(0, col + 'cc'); gr.addColorStop(.4, col + '55'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
    g.save(); g.translate(h, h + 2); g.scale(sz / 52, sz / 52); g.lineJoin = g.lineCap = 'round';
    const head = (x, y) => { g.beginPath(); g.ellipse(x, y, 7, 5.2, -.4, 0, TAU); };
    const draw = () => {
      if (dbl) { head(-9, 10); g.fill(); head(7, 6); g.fill(); g.beginPath(); g.moveTo(-3.2, 8); g.lineTo(-3.2, -13); g.lineTo(12.8, -17); g.lineTo(12.8, 4); g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(-3.2, -13); g.lineTo(12.8, -17); g.lineWidth = 6; g.stroke(); }
      else { head(-4, 11); g.fill(); g.beginPath(); g.moveTo(2.4, 9); g.lineTo(2.4, -14); g.quadraticCurveTo(4, -6, 12, -3); g.lineWidth = 3.2; g.stroke(); }
    };
    g.fillStyle = '#1a0c30'; g.strokeStyle = '#1a0c30'; g.lineWidth = 4; g.save(); g.scale(1.12, 1.12); g.translate(-1, -1); draw(); g.restore();   // contorno escuro (lê em qualquer fundo)
    g.shadowColor = col; g.shadowBlur = 10; g.fillStyle = col; g.strokeStyle = col; draw(); g.shadowBlur = 0;
    g.globalAlpha = .75; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(dbl ? -10.5 : -5.5, dbl ? 8.6 : 9.6, 2.4, 1.4, -.4, 0, TAU); g.fill();       // brilho no corpo da nota
    g.restore(); return c;
  })());
  function onKill(e) {
    e.dead = true; s.kills++; evt('kill'); if (X_('iv_thirst') && s.p.hp < s.p.max) s.p.hp = Math.min(s.p.max, s.p.hp + s.p.max * .005 * X_('iv_thirst')); dropGem(e.x, e.y, e.xp); burst(e.x, e.y, e.col, e.boss ? 40 : 12, 160, .6, 3); if (!e.boss) deathFx(e);
    if (ch.id === 'hyuna' && s.tr && s.tr.tier >= 1) { s.cs = Math.min(10, (s.cs || 0) + 1); s.csT = 4; }
    if ((e.el || e.boss) && ch.id === 'hyuna') prog('hyuna', 1);
    if (e.cfk && ch.id === 'luka') prog('luka', 1);
    if (e.boss || (e.el && Math.random() < .4)) s.hearts.push({ x: e.x, y: e.y, life: 16 });
    if (s.zone && hyp(e.x - s.zone.x, e.y - s.zone.y) < s.zone.R) { s.stk = Math.min(25, (s.stk || 0) + 1); s.p.hp = Math.min(s.p.max, s.p.hp + 1.5); s.pt.push({ x: s.p.x, y: s.p.y - 30, vx: 0, vy: -40, life: .6, max: .6, col: '#ff6a5c', size: 9, g: '+' }); }
    if (s.b.cl > 0 && s.swq.length < 60) s.swq.push({ x: e.x, y: e.y });
    if (s.rdm > 0) s.p.hp = Math.min(s.p.max, s.p.hp + 2.5);
    if (e.chmOn) e.chmOn = 0;
    if (e.kind === 'splitter') for (let i = 0; i < 3; i++) minion('swarm', e.x + rnd(-26, 26), e.y + rnd(-26, 26));
    if (e.kind === 'native' && map.id === 'blacksorrow' && !e.nv && !e.sm) for (let i = 0; i < 2; i++) if (s.en.length < MAXEN) { const c = addEnemy(typeOf('native', kScale()), e.x + rnd(-22, 22), e.y + rnd(-22, 22)); c.nv = 0; c.sm = 1; c.r = Math.max(8, e.r * .7); c.hp = c.maxhp = e.maxhp * .4; c.spd = e.spd * 1.15; c.xp = 1; }      // Fragmento Estelar: racha em dois menores
    if (e.boss) bossDown(e);
  }

  // ---------- dano no jogador ----------
  function dmgPlayer(dmg) {
    const p = s.p, hy = tier('hyuna');
    if (s.dsh.t > 0) return;                       // dash: imune só enquanto ele está em uso
    if (s.shield > 0) { s.shield = 0; p.inv = 1; burst(p.x, p.y, '#fff', 16, 200, .5, 3); s.fx.push({ x: p.x, y: p.y, r: 50, life: .3, col: '#ffffff' }); return; }
    if (s.imm > 0) return;
    if (s.absorb && s.absorb.t > 0) { s.absorb.amt += dmg; s.absorb.flash = .25; burst(p.x, p.y, PACC('hyuna'), 6, 160, .4, 3); return; }
    const sua = tier('sua') >= 1 ? .12 : 0;
    if (Math.random() < sua) { p.inv = .6; burst(p.x, p.y, PCOL('sua'), 10, 100, .5, 2); s.fx.push({ x: p.x, y: p.y, r: 32, life: .25, col: PCOL('sua') }); return; }
    let d = dmg * (s.b.rage > 0 ? 1.4 : 1) * (1 - drMul());
    if (hy >= 3 && p.hp - d <= p.max * .01 && s.t >= (s.lastStand || 0)) {      // O Sacrifício da Líder
      p.hp = Math.max(1, p.max * .01); s.lastStand = s.t + 90; s.imm = 4; s.b.sac = 4; s.sacEnd = 1; p.inv = 0;
      s.ban = { txt: 'O SACRIFÍCIO DA LÍDER', t: 1.6, max: 1.6, col: PACC('hyuna'), sub: 'CARTA · A FORÇA' }; s.fl = { col: PACC('hyuna'), t: .5, max: .5 }; s.shake = .6; return;
    }
    p.hp -= d; p.inv = .6; s.shake = .2; burst(p.x, p.y, '#ff2e88', 8, 140, .4, 3); s.hurtT = .35; s.cs = 0; s.csT = 0;
    if (s.pa.thorn) {      // Espinhos de Palco: quem te machuca leva dano de volta
      const R = 95 + 10 * s.pa.thorn; s.fx.push({ x: p.x, y: p.y, r: R, life: .35, col: '#ff7ab8' }); burst(p.x, p.y, '#ff9ad0', 10, 220, .45, 3);
      for (const e of s.en) if (!e.dead && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (R + e.r) ** 2) hurt(e, (14 + 10 * s.pa.thorn) * D(), '#ff7ab8');
    }
    if (map.id === 'karma') karmaWave(d);
  }
  function hitPlayer(e) { dmgPlayer(e.dmg); }

  // ---------- armas básicas ----------
  const shoot = (a, o, extra) => { if (s.shots.length > 170) return; const X = s.xo, sp = o.sp * (X ? X.spd : 1), p = s.p;
    s.shots.push({ x: o.x ?? p.x, y: o.y ?? p.y, a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sp, life: (o.life ?? 1) * (1 + .12 * (s.pa.rng || 0)) * (X ? X.life : 1), d: o.d, pierce: (o.pierce ?? 0) + (X ? X.pierce : 0), hit: new Set(), rot: Math.random() * 6,
    sh: o.sh, c: o.c, r: (o.r ?? 7) * (X ? X.size : 1), kb: X && X.kb ? (o.kb || 0) + X.kb : o.kb, slow: X && X.slow ? Math.max(o.slow || 0, X.slow) : o.slow, psn: o.psn, bnc: X && X.bnc && o.bnc != null ? o.bnc + X.bnc : o.bnc, grow: o.grow, mult: 1, exp: o.exp, hm: o.hm, ign: o.ign, ink: o.ink, chm: o.chm });
    if (X && X.xm > 0 && !extra) for (let k = 1; k <= X.xm; k++) shoot(a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .14, o, 1);      // projéteis extras (Rajada, Leque, Vibrato)
  };
  const muzzle = (a, col) => burst(s.p.x + Math.cos(a) * 18, s.p.y + Math.sin(a) * 18, col, 5, 150, .22, 3);
  const slash = (x, y, R, d, col, o = {}) => s.eff.push({ t: -(o.delay || 0), life: .32, x, y, R, col, ccw: o.ccw, done: 0, follow: o.follow !== false,
    upd(e) { if (e.follow) { e.x = s.p.x; e.y = s.p.y; } if (!e.done && e.t >= .05) { e.done = 1; each(q => { hit(q, d, col, { ign: o.ign }); if (o.kb) knock(q, Math.atan2(q.y - e.y, q.x - e.x), o.kb); if (o.psn) poisonE(q, o.psn); }, q => hyp(q.x - e.x, q.y - e.y) < R + q.r); } },
    draw(e) { const k = Math.min(1, e.t / .26), f = 1 - e.t / .32, a0 = (o.ccw ? -1 : 1) * (-1.2 + k * 7.4);
      ctx.save(); ctx.translate(e.x, e.y); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const [w, c, al] of [[30, col, .3], [14, col, .75], [4, '#ffffff', 1]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = al * Math.min(1, f * 1.6); ctx.beginPath(); ctx.arc(0, 0, e.R, a0 - 3.2 * (o.ccw ? -1 : 1), a0, o.ccw); ctx.stroke(); }
      ctx.restore(); } });
  const WEAPONS = {
    // Hyuna: tiros rápidos e diretos
    pistol: { cd: lv => Math.max(.13, .3 - .028 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .07 + rnd(-.03, .03), { sp: 780, life: .7, d: (9 + 3.2 * lv) * Dw(), sh: 'bullet', c: PACC('hyuna') }); muzzle(a0, PACC('hyuna')); } },
    // Sua: pétalas que ricocheteiam
    petal: { cd: lv => Math.max(.32, .7 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 2);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .22, { sp: 400, life: 1.5, d: (11 + 3.5 * lv) * Dw(), bnc: 2 + Math.floor(lv / 2), sh: 'petal', c: i % 2 ? PACC('sua') : PCOL('sua') }); muzzle(a0, PCOL('sua')); } },
    // Ivan: golpes circulares de curto alcance (+ adaga em níveis altos)
    blade: { cd: lv => Math.max(.42, .85 - .06 * lv), fire(t, lv, en) { const p = s.p, X = s.xo || {}, R = (80 + 6 * lv) * (X.melee || 1), n = en || t;
      if (hyp(n.x - p.x, n.y - p.y) > R + 70) return false;     // o golpe circular dispara com inimigo por perto; a adaga vai para o cursor
      slash(p.x, p.y, R, (18 + 5 * lv) * Dw(), PCOL('ivan'), { kb: 30 });
      if (X.swing && Math.random() < X.swing) slash(p.x, p.y, R * 1.08, (14 + 4 * lv) * Dw(), PACC('ivan'), { ccw: 1, delay: .22, kb: 20 });      // Golpe Duplo
      if (lv >= 3) slash(p.x, p.y, R * 1.2, (12 + 3 * lv) * Dw(), PACC('ivan'), { ccw: 1, delay: .16 });
      if (lv >= 2) shoot(ang2(p, t), { sp: 700, life: .55, d: (10 + 3 * lv) * Dw(), pierce: 1, sh: 'dagger', c: '#e8ecff' }); } },
    // Luka: ondas agudas que perfuram em linha reta
    violin: { cd: lv => Math.max(.4, .9 - .07 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .34, { sp: 540, life: .95, d: (12 + 4 * lv) * Dw(), pierce: 99, r: 16, sh: 'wave', c: PCOL('luka') }); muzzle(a0, PCOL('luka')); } },
    // Till: acordes pesados e caóticos que empurram
    chord: { cd: lv => Math.max(.46, .82 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .3 + rnd(-.22, .22), { sp: 310, life: .85, d: (15 + 4.5 * lv) * Dw(), pierce: 99, r: 24, kb: 70, sh: 'chord', c: PCOL('till') }); muzzle(a0, PCOL('till')); s.shake = Math.max(s.shake, .05); } },
    // Mizi: leque de luzes coloridas (fogos de artifício)
    stars: { cd: lv => Math.max(.4, .75 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 3 + Math.min(6, lv), pal = ['#ff5fb0', '#6ec8ff', '#ffd23f', '#7dffb0', '#c07bff'];
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .17, { sp: 390, life: rnd(.6, .85), d: (6.5 + 2.4 * lv) * Dw(), sh: 'spark', c: pal[i % 5], exp: 1 }); muzzle(a0, '#ff5fb0'); } },

    // ---- armas combinadas (sinergias) ----
    hyuna_luka: { cd: lv => Math.max(.14, .32 - .028 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .08, { sp: 700, life: .8, d: (11 + 3.6 * lv) * Dw(), pierce: 3, slow: 1.2, sh: 'note', c: '#a98bff' }); muzzle(a0, '#a98bff'); } },
    mizi_sua: { free: 1, cd: lv => Math.max(1, 1.7 - .08 * lv), fire(t, lv) { const p = s.p, pal = ['#ff5fb0', '#9fe3ff', '#c9b8ff', '#6ec8ff'];
      s.fx.push({ x: p.x, y: p.y, r: 150, life: .35, col: '#c9b8ff', follow: 1 });
      each(q => { hit(q, (9 + 3 * lv) * Dw(), '#c9b8ff'); poisonE(q, 7 * D()); }, q => hyp(q.x - p.x, q.y - p.y) < 150 + q.r);
      const off = rnd(0, 1); for (let i = 0; i < 8; i++) shoot(off + i * TAU / 8, { sp: 330, life: .8, d: (10 + 3 * lv) * Dw(), pierce: 1, psn: 7 * D(), sh: 'petal', c: pal[i % 4] }); } },
    till_ivan: { cd: lv => Math.max(.46, .82 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .3 + rnd(-.2, .2), { sp: 310, life: .9, d: (15 + 4.5 * lv) * Dw(), pierce: 99, r: 24, kb: 40, sh: 'chord', c: '#ff2e3a', ink: 1 });
      slash(p.x, p.y, 70 + 4 * lv, (14 + 4 * lv) * Dw(), PCOL('ivan'), { kb: 20 }); s.ink.push({ x: p.x, y: p.y, r: 54, life: 4, col: '#c4121e', slow: 1, dps: 14 * D() }); muzzle(a0, '#ff2e3a'); } },
    hyuna_mizi: { cd: lv => Math.max(.42, .8 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), pal = ['#ff5fb0', '#6ec8ff', '#ffd23f'];
      for (let i = -2; i <= 2; i++) { if (i % 2) shoot(a0 + i * .16, { sp: 560, life: .8, d: (8 + 2.8 * lv) * Dw(), pierce: 1, sh: 'spark', c: pal[(i + 3) % 3] }); else shoot(a0 + i * .16, { sp: 780, life: .7, d: (9 + 3.2 * lv) * Dw(), sh: 'bullet', c: PACC('hyuna') }); }
      s.gc = (s.gc || 0) + 1; if (s.gc % 3 === 0) grenade(p.x, p.y, t.x + rnd(-40, 40), t.y + rnd(-40, 40)); muzzle(a0, PACC('hyuna')); } },
    till_luka: { cd: lv => Math.max(.4, .78 - .05 * lv), fire(t, lv) { const p = s.p, a0 = ang2(p, t), n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * .3 + rnd(-.15, .15), { sp: 430, life: 1.6, d: (10 + 3.2 * lv) * Dw(), bnc: 4 + Math.floor(lv / 2), grow: 1.25, sh: i % 2 ? 'chord' : 'note', r: i % 2 ? 14 : 8, c: i % 2 ? PCOL('till') : PCOL('luka') }); muzzle(a0, PCOL('luka')); } }
  };
  function fire() {
    const w = WEAPONS[s.cmb ? s.cmb.id : ch.wid], lv = s.w.mic, p = s.p, en = near(p.x, p.y, s.en);
    if (!en && !w.free) return;
    let t = en;
    if (aim.on) { AP.x = p.x + (aim.x - W / 2); AP.y = p.y + (aim.y - H / 2); if (Math.abs(AP.x - p.x) + Math.abs(AP.y - p.y) < 2) AP.x += 2; t = AP; }   // ponto do mundo sob o cursor (a câmera é centrada no jogador)
    s.xo = exMods(); let r; try { r = w.fire(t || p, lv, en); } finally { s.xo = null; }
    if (r === false) { s.cd = .06; return; }
    s.cd = w.cd(lv) * ch.cdm / atkSpd();
  }

  const endData = win => ({ t: Math.floor(s.t), kills: s.kills, lv: s.p.lv, shards: Math.floor((Math.floor(s.kills / 4 + s.t / 8) + s.bonus) * (1 + .05 * U('lot'))), bonus: s.bonus, bosses: s.nb, cuse: s.cmbUse, win: !!win, inf: !!s.inf });
  function update(dt) {
    const p = s.p;
    if (s.dying > 0) { s.dying -= dt; stepFx(dt); if (s.dying <= 0) { s.over = true; cb.onEnd(endData(false)); } return; }
    if (s.winT > 0) {       // vitória: 3 chefões derrotados (só no modo normal). Todos ficam parados e o jogador imune enquanto a tela comemora.
      s.winT -= dt; s.imm = 5; s.freeze = Math.max(s.freeze, 1);
      if (s.winT <= 0) { s.over = true; cb.onEnd(endData(true)); return; }
    }
    s.t += dt;
    for (const k in s.b) if (s.b[k] > 0) s.b[k] -= dt;
    s.sk.cd = Math.max(0, s.sk.cd - dt); s.sp.cd = Math.max(0, s.sp.cd - dt);
    s.imm = Math.max(0, s.imm - dt); s.pacify = Math.max(0, s.pacify - dt); s.freeze = Math.max(0, s.freeze - dt); s.ls = s.lsT > 0 ? s.ls : 0; s.lsT = Math.max(0, s.lsT - dt); s.rdm = Math.max(0, s.rdm - dt);
    if (s.absorb && s.absorb.t > 0) { s.absorb.t -= dt; s.absorb.flash = Math.max(0, (s.absorb.flash || 0) - dt); if (s.absorb.t <= 0) absorbEnd(); }
    if (s.csT > 0) { s.csT -= dt; if (s.csT <= 0) s.cs = 0; }
    if (s.rg && s.rg.t > 0) { s.rg.t -= dt; p.hp = Math.min(p.max, p.hp + s.rg.hps * dt); }
    if (s.sacEnd && s.b.sac <= 0) { s.sacEnd = 0; sacrificeEnd(); }
    s.shw = 0;
    if (s.pa.shd) { s.shdT = (s.shdT ?? 18) - dt; if (s.shdT <= 0) { s.shdT = Math.max(10, 32 - 4 * s.pa.shd); if (!(s.shield > 0)) { s.shield = 1; s.fx.push({ x: p.x, y: p.y, r: 60, life: .4, col: '#bfe9ff', follow: 1 }); burst(p.x, p.y, '#dff4ff', 14, 160, .5, 3); } } }      // Ovação
    if ((U('reg') || s.pa.reg) && p.hp < p.max) p.hp = Math.min(p.max, p.hp + (.35 * U('reg') + .6 * (s.pa.reg || 0)) * dt);          // Fôlego de Palco (treino)
    let dx = (Settings.down('right', keys) ? 1 : 0) - (Settings.down('left', keys) ? 1 : 0);
    let dy = (Settings.down('down', keys) ? 1 : 0) - (Settings.down('up', keys) ? 1 : 0);
    if (touch) { const m = hyp(touch.dx, touch.dy); if (m > 8) { dx = touch.dx / m; dy = touch.dy / m; } }
    const m = hyp(dx, dy); s.mv = m > 0;
    if (m && s.dsh.t <= 0) { const sp = p.spd * spdMul() * dt; p.x += dx / m * sp; p.y += dy / m * sp; s.face = { x: dx / m, y: dy / m }; s.dist += sp; if (ch.id === 'till' && s.dist > 1000) { prog('till', Math.floor(s.dist / 1000)); s.dist %= 1000; } }
    clampXY(p, p.r + 4);
    const ds = s.dsh; ds.cd = Math.max(0, ds.cd - dt);       // dash (Shift): desliza ~135px e fica invulnerável por um instante
    if (ds.t > 0) { const st = Math.min(ds.t, dt); ds.t -= dt; p.x += ds.dx * 800 * st; p.y += ds.dy * 800 * st; s.gh.push({ x: p.x, y: p.y, life: .3, max: .3, lean: s.lean, col: ch.col }); }
    clampXY(p, p.r + 4);
    s.lean += ((dx / (m || 1)) * .18 - s.lean) * Math.min(1, dt * 10);
    p.inv -= dt; s.shake = Math.max(0, s.shake - dt);
    if (p.hp / p.max < (ch.id === 'ivan' ? .2 : .25)) { s.lowT += dt; if (s.lowT >= 10) { s.lowT -= 10; if (ch.id === 'sua' || ch.id === 'ivan') prog(ch.id, 1); } }

    const fz = s.freeze > 0;
    s.spawn -= dt;
    if (!fz && s.spawn <= 0) {
      if (s.bossE) { spawnEnemy(true); s.spawn = 2.6; }            // durante o chefe: poucos inimigos, mas fortes
      else { const n = Math.min(5, 1 + Math.floor(s.t / 40)); for (let i = 0; i < n; i++) spawnEnemy(); s.spawn = Math.max(.15, .65 - s.t / 400); }
    }
    if (!fz && s.t > s.bossAt && !s.bossE) spawnBoss();
    s.warn = Math.max(0, s.warn - dt); s.hurtT = Math.max(0, s.hurtT - dt);
    { const tg = s.bossE && !s.bossE.dead && s.dying <= 0 ? 1 : 0, cur = s.atm || 0; s.atm = cur + Math.max(-dt * .6, Math.min(dt * .6, tg - cur)); }       // atmosfera do chefe: entra e sai em ~1,7s

    s.cd -= dt; if (s.cd <= 0 && s.en.length) fire();
    for (const b of s.shots) {
      if (b.hm) { const t = near(b.x, b.y, s.en); if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x); let d = want - b.a; d = Math.atan2(Math.sin(d), Math.cos(d)); b.a += d * Math.min(1, dt * b.hm); b.vx = Math.cos(b.a) * b.sp; b.vy = Math.sin(b.a) * b.sp; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.rot += dt * 10;
      if (b.ink) { b.inkT = (b.inkT || 0) - dt; if (b.inkT <= 0 && s.ink.length < 140) { b.inkT = .07; s.ink.push({ x: b.x, y: b.y, r: 26, life: 4.2, col: '#c4121e', slow: 1, dps: 12 * D() }); } }
      trail(b);
      for (const e of s.en) if (!e.dead && !b.hit.has(e) && (e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + b.r) ** 2) {
        b.hit.add(e); hit(e, b.d, b.c || ch.col, { mult: b.mult, ign: b.ign });
        if (b.kb) knock(e, b.a, b.kb); if (b.slow) slowE(e, b.slow, .4); if (b.psn) poisonE(e, b.psn);
        if (b.grow) b.mult = Math.min(3.5, b.mult * b.grow);
        if (tier('luka') >= 1 && !e.boss && !e.dead && Math.random() < .08) charm(e);
        if (b.bnc > 0) { const t = nearNot(b.x, b.y, b.hit, 320); b.bnc--; if (X_('su_bloom') && s.p.hp < s.p.max) s.p.hp = Math.min(s.p.max, s.p.hp + s.p.max * .0012 * X_('su_bloom')); if (t) { b.a = Math.atan2(t.y - b.y, t.x - b.x); b.vx = Math.cos(b.a) * b.sp; b.vy = Math.sin(b.a) * b.sp; b.life = Math.max(b.life, .45); } else b.life = 0; break; }
        if (b.pierce-- <= 0) { b.life = 0; break; }
      }
      if (b.life <= 0 && b.exp) { burst(b.x, b.y, b.c, 8, 130, .35, 3); each(q => hurt(q, b.d * .5, b.c), q => (q.x - b.x) ** 2 + (q.y - b.y) ** 2 < (46 + q.r) ** 2); }
    }
    compact(s.shots, b => b.life > 0);

    if (s.w.wave) {
      s.waveT -= dt; const R = (50 + 15 * s.w.wave) * (1 + .1 * (s.pa.area || 0));
      if (s.waveT <= 0) { s.waveT = .5; s.fx.push({ x: p.x, y: p.y, r: R, life: .3, col: ch.col, follow: 1 });
        for (const e of s.en) if (hyp(e.x - p.x, e.y - p.y) < R + e.r) hurt(e, (6 + 3 * s.w.wave) * D(), ch.col); }
    }
    s.orb += dt * 2.6; s.orbs = [];
    for (let i = 0; i < s.w.orbit; i++) {
      const a = s.orb + i * TAU / s.w.orbit, o = { x: p.x + Math.cos(a) * 85 * (1 + .1 * (s.pa.area || 0)), y: p.y + Math.sin(a) * 85 * (1 + .1 * (s.pa.area || 0)), a }; s.orbs.push(o);
      for (const e of s.en) if (e.hitCd <= 0 && hyp(e.x - o.x, e.y - o.y) < e.r + 10) { hurt(e, (10 + 3 * s.w.orbit) * D(), '#ffd23f'); e.hitCd = .5; }
    }
    s.flw = [];
    if (s.cmb && s.cmb.id === 'mizi_sua') {      // Flores de Anêmona: pétalas girando o tempo todo, cortando e envenenando
      const n = 3 + Math.min(5, Math.floor(s.w.mic / 2));
      for (let i = 0; i < n; i++) { const a = s.orb * .85 + i * TAU / n, r = 92 + 12 * Math.sin(s.t * 3 + i), o = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, a }; s.flw.push(o);
        for (const e of s.en) if (!e.dead && e.hitCd <= 0 && hyp(e.x - o.x, e.y - o.y) < e.r + 16) { hit(e, (10 + 3 * s.w.mic) * Dw(), '#c9b8ff'); poisonE(e, 7 * D()); e.hitCd = .4; } }
    }

    // ---- inimigos (status, confusão, charme, ataques)
    for (const e of s.en) {
      if (e.dead) continue;
      e.hitCd -= dt; e.flash -= dt; e.sl -= dt; e.stun -= dt; e.frz -= dt; e.conf -= dt; e.chm -= dt; e.psn -= dt; e.brn -= dt;
      if (e.psn > 0 || e.brn > 0) { e.dt = (e.dt || 0) - dt; if (e.dt <= 0) { e.dt = .5; if (e.psn > 0) hurt(e, e.psd * .5, '#7dff9a'); if (e.brn > 0 && !e.dead) hurt(e, e.brd * .5, '#ff8a3c'); if (e.dead) continue; } }
      if (e.kx || e.ky) { e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.pow(.02, dt); e.kx *= f; e.ky *= f; if (Math.abs(e.kx) + Math.abs(e.ky) < 8) e.kx = e.ky = 0; }
      if (e.chmOn && e.chm <= 0) { e.chmOn = 0; burst(e.x, e.y, '#b57bff', 18, 200, .5, 4); s.fx.push({ x: e.x, y: e.y, r: 90, life: .3, col: '#b57bff' }); each(q => { if (q !== e) hurt(q, 60 * D(), '#b57bff', 'chm'); }, q => hyp(q.x - e.x, q.y - e.y) < 90 + q.r); hurt(e, 1e9, '#b57bff'); continue; }
      if (fz || e.frz > 0 || e.stun > 0) continue;
      const fight = e.conf > 0 || e.chm > 0;
      let tx = p.x, ty = p.y;
      if (fight) { e.tgT = (e.tgT || 0) - dt; if (e.tgT <= 0 || !e.tg || e.tg.dead) { e.tgT = .45; e.tg = pickOther(e); } if (e.tg) { tx = e.tg.x; ty = e.tg.y; } }
      const a = Math.atan2(ty - e.y, tx - e.x), sl = e.sl > 0 ? (e.slf || .3) : 1; let mvm = 1; const px0 = e.x, py0 = e.y;
      if (e.boss) { if (s.pacify <= 0) mvm = bossAI(e, dt); }
      else if (e.nk && !fight) { if (s.pacify <= 0) mvm = behave(e, dt, a, sl); }
      else if (e.shoot !== undefined && !fight) { const d = hyp(p.x - e.x, p.y - e.y); e.shoot = Math.max(0, e.shoot - dt); if (s.pacify <= 0 && e.shoot <= 0 && d < 560) { e.shoot = 2.4 + Math.random(); eshot(e.x, e.y, a, 200, e.dmg, e.col, 6, 4); } mvm = d < 230 ? -.5 : d < 330 ? 0 : 1; }
      e.x += Math.cos(a) * e.spd * sl * mvm * dt; e.y += Math.sin(a) * e.spd * sl * mvm * dt;
      if (e.tfx !== s.t && (e.boss || e.nk) && hyp(e.x - px0, e.y - py0) > 90) { e.tfx = s.t; teleFx(px0, py0, e.x, e.y, e.boss ? e.col : (TELC[map.id] || e.col), e.r, !!e.boss); }       // salto repentino = teleporte: ganha efeito
      if (fight) { if (e.tg && !e.tg.dead && d2(e, e.tg) < (e.r + e.tg.r) ** 2) { e.ct = (e.ct || 0) - dt; if (e.ct <= 0) { e.ct = .35; hurt(e.tg, (e.chm > 0 ? 22 : 14) * D(), e.chm > 0 ? '#b57bff' : '#ff9be8', 'conf'); } } }
      else if (s.pacify <= 0 && vuln() && hyp(e.x - p.x, e.y - p.y) < e.r + p.r) hitPlayer(e);
      if (tier('sua') >= 1 && !e.boss && hyp(e.x - p.x, e.y - p.y) < 58 + e.r) slowE(e, .5, .5);         // Véu de Segredos
    }
    for (const e of s.en) if (e.inf) { const k = Math.min(1, dt * 2.2); e.x += (e.home.x - e.x) * k; e.y += (e.home.y - e.y) * k; }     // o alvo do teste volta sozinho para o lugar
    for (const e of s.en) clampXY(e, e.r);
    compact(s.en, e => !e.dead && (e.boss || e.inf || hyp(e.x - p.x, e.y - p.y) < 2500));
    if (!fz) {
      for (const b of s.eb) { if (b.f) b.f(b, dt); if (b.hm) { let da = wrapA(Math.atan2(p.y - b.y, p.x - b.x) - b.a); b.a += Math.max(-b.hm * dt, Math.min(b.hm * dt, da)); b.vx = Math.cos(b.a) * b.sp; b.vy = Math.sin(b.a) * b.sp; } b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (b.life > 0 && vuln() && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.r + p.r) ** 2) { b.life = 0; AFX.impact(b); dmgPlayer(b.dmg); } }
      for (const z of s.tz) { z.t += dt; if (!z.done && z.t >= z.delay) { z.done = 1; if (vuln() && hyp(z.x - p.x, z.y - p.y) < z.r + p.r * .5) dmgPlayer(z.dmg); AFX.zoneBoom(z); s.shake = Math.max(s.shake, .12); } }
    }
    compact(s.eb, b => b.life > 0 && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 1600 * 1600);
    compact(s.tz, z => z.t < z.delay + .35);
    // poças (tinta, fogo): desaceleram e queimam
    s.inkT -= dt; const tk = s.inkT <= 0; if (tk) s.inkT = .25;
    for (const q of s.ink) { q.life -= dt; if (tk) for (const e of s.en) if (!e.dead && (e.x - q.x) ** 2 + (e.y - q.y) ** 2 < (q.r + e.r) ** 2) { if (q.slow) slowE(e, .4, .35); if (q.dps) hurt(e, q.dps * .25, q.col); } }
    compact(s.ink, q => q.life > 0);
    // ondas de choque enfileiradas (Clímax da 7ª Rodada)
    for (let i = 0; i < 8 && s.swq.length; i++) { const q = s.swq.shift(); s.fx.push({ x: q.x, y: q.y, r: 110, life: .25, col: PCOL('luka') }); burst(q.x, q.y, PACC('luka'), 6, 200, .3, 3); each(e => hurt(e, 26 * D(), PCOL('luka')), e => (e.x - q.x) ** 2 + (e.y - q.y) ** 2 < (110 + e.r) ** 2); }
    stepFx(dt);
    for (const e of s.eff) { e.t += dt; if (e.t >= 0 && e.upd) { try { e.upd(e, dt); } catch (er) { fail(er); e.t = 1e9; } } } compact(s.eff, e => e.t < e.life);
    for (const e of s.ov) e.t += dt; compact(s.ov, e => e.t < e.life);
    mapTick(dt); tarotTick(dt);
    for (const h of s.hearts) { h.life -= dt; if (hyp(h.x - p.x, h.y - p.y) < p.r + 16) { h.got = 1; p.hp = Math.min(p.max, p.hp + p.max * .12); burst(h.x, h.y, '#ffd6ec', 12, 150, .5, 3); if (ch.id === 'sua') prog('sua', 1); } }
    compact(s.hearts, h => !h.got && h.life > 0);
    flowersTick(dt);

    if (s.test) { p.hp = Math.min(p.max, p.hp + p.max * .2 * dt); s.sk.cd = Math.max(0, s.sk.cd - dt * 2); s.sp.cd = Math.max(0, s.sp.cd - dt * 2); }      // teste: vida volta sozinha e as recargas são 3× mais rápidas
    clampXY(p, p.r + 4);
    const mr = s.b.hr > 0 ? 700 : (70 + p.mag * 60) * (1 + .12 * U('mag'));
    for (const g of s.gems) {
      const d = hyp(p.x - g.x, p.y - g.y) || 1;
      if (d < mr || g.boss) { const v = g.boss ? 560 : 320; g.x += (p.x - g.x) / d * v * dt; g.y += (p.y - g.y) / d * v * dt; }
      if (g.v >= 5 && s.pt.length < 240 && Math.random() < dt * 2.2 && onScr(g, 30)) s.pt.push({ x: g.x + rnd(-10, 10), y: g.y + rnd(-12, 4), vx: 0, vy: -26, life: .7, max: .7, col: g.v >= 12 ? '#ffffff' : '#ffb3ec', size: 5, g: '*' });
      if (d < p.r + 10) { g.got = true; p.xp += g.v * s.xpm; s.gemN++; if (ch.id === 'mizi') prog('mizi', 1); if (g.v >= 5 && s.pt.length < 250) s.pt.push({ x: p.x, y: p.y - 34, vx: 0, vy: -42, life: .8, max: .8, col: '#ffe27a', size: 9, g: '♪ +' + Math.round(g.v * s.xpm) }); }
    }
    compact(s.gems, g => !g.got);
    if (p.xp >= p.next) { p.xp -= p.next; p.lv++; p.next = Math.floor(p.next * 1.45 + 3); levelUp(); burst(p.x, p.y, '#ffd23f', 24, 220, .7, 3); }

    if (p.hp <= 0 && !s.test) { s.dying = 1.4; deathFx(); s.shake = .5; }
  }
  const nearNot = (x, y, set, R) => { let best = null, bd = R * R; for (const e of s.en) { if (e.dead || set.has(e)) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } } return best; };
  const charm = e => { if (e.chmOn) return; e.chm = 4; e.chmOn = 1; e.tg = null; burst(e.x, e.y, '#b57bff', 10, 120, .4, 3); };

  // ---------- habilidades ativas (uma por personagem) ----------
  const glow = (col, b = 18) => { ctx.shadowColor = col; ctx.shadowBlur = b; };
  const ez = x => 1 - Math.pow(1 - x, 3);
  function star4(x, y, r, rot = 0) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .2 : r, a = rot + i * Math.PI / 4; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
  const ring = (x, y, r, col, w, a) => { if (a <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.strokeStyle = col; ctx.lineWidth = Math.max(.5, w); ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; };
  const spark = (x, y, col, n, sp, life, size) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); s.pt.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (.6 + Math.random() * .4), max: life, col, size, g: '*' }); } };
  const jit = (i, sd) => Math.sin(i * 12.9898 + sd * 78.233) * 43758.5453 % 1;
  // ---------- utilidades visuais e de área ----------
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const nearLine = (e, cx, cy, th, w) => Math.abs((e.x - cx) * Math.sin(th) - (e.y - cy) * Math.cos(th)) < w / 2 + e.r;
  function beamFx(cx, cy, th, w, col, life, o = {}) {      // feixe infinito (usado em cruzes)
    s.eff.push({ t: 0, life, x: cx, y: cy, draw(e) { const k = e.t / life, g = k < .15 ? k / .15 : 1 - (k - .15) / .85, ww = w * (k < .12 ? ez(k / .12) : 1) * (1 - Math.max(0, k - .6) * 1.2);
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(th); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, g) * .45; ctx.fillStyle = col; ctx.fillRect(-3200, -ww * .85, 6400, ww * 1.7);
      ctx.globalAlpha = Math.max(0, g) * .9; ctx.fillStyle = o.core || '#fff'; ctx.fillRect(-3200, -ww * .22, 6400, ww * .44); ctx.restore(); } });
  }
  function crossFx(cx, cy, diag, w, col, life, core) { const a = diag ? Math.PI / 4 : 0; beamFx(cx, cy, a, w, col, life, { core }); beamFx(cx, cy, a + Math.PI / 2, w, col, life, { core }); spark(cx, cy, col, 30, 380, .8, 5); s.shake = Math.max(s.shake, .5); }
  // golpe em cruz: comuns morrem; elites menores morrem; elites tanque e chefes sofrem uma fração da vida
  function crossHit(cx, cy, diag, w, boss) {
    const a = diag ? Math.PI / 4 : 0;
    each(e => { if (e.boss) hurt(e, e.maxhp * boss, '#fff'); else if (e.el && e.kind === 'tank') hurt(e, e.maxhp * .7, '#fff'); else hurt(e, 1e9, '#fff'); }, e => nearLine(e, cx, cy, a, w) || nearLine(e, cx, cy, a + Math.PI / 2, w));
  }
  const timeStopOv = life => s.ov.push({ t: 0, life, draw(e) { const k = e.t / life, a = Math.min(1, e.t / .25, (life - e.t) / .4);
    ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = .88 * a; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .28 * a; ctx.fillStyle = '#1a0008'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(255,40,70,0)'); g.addColorStop(1, 'rgba(255,40,70,.55)'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a * .5; ctx.strokeStyle = '#ff7a8c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) * .22, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) { const an = i * TAU / 12; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(an) * Math.min(W, H) * .2, H / 2 + Math.sin(an) * Math.min(W, H) * .2); ctx.lineTo(W / 2 + Math.cos(an) * Math.min(W, H) * .23, H / 2 + Math.sin(an) * Math.min(W, H) * .23); ctx.stroke(); }
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W / 2, H / 2); ctx.lineTo(W / 2 + Math.cos(-1.57 + k * TAU * 3) * Math.min(W, H) * .18, H / 2 + Math.sin(-1.57 + k * TAU * 3) * Math.min(W, H) * .18); ctx.stroke(); ctx.restore(); } });

  // ---------- granada de fumaça e fomento (Hyuna) ----------
  function grenade(x0, y0, tx, ty) {
    const T = .55, acc = PACC('hyuna');
    s.eff.push({ t: 0, life: T, upd(e) { if (e.t >= T - .03 && !e.done) { e.done = 1; smokeBurst(tx, ty); } },
      draw(e) { const k = e.t / T, gx = x0 + (tx - x0) * k, gy = y0 + (ty - y0) * k; ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(gx, gy + 6, 8, 3, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(gx, gy - Math.sin(k * Math.PI) * 70); ctx.rotate(e.t * 14); ctx.fillStyle = '#58627a'; ctx.fillRect(-5, -8, 10, 16); ctx.fillStyle = acc; ctx.fillRect(-5, -3, 10, 4); ctx.restore(); } });
  }
  function smokeBurst(x, y) {
    const R = 125, acc = PACC('hyuna'), col = PCOL('hyuna');
    spark(x, y, acc, 16, 260, .6, 4); s.shake = Math.max(s.shake, .12);
    each(e => { stunE(e, 2.2); hurt(e, 14 * D(), acc); }, e => hyp(e.x - x, e.y - y) < R + e.r);
    s.eff.push({ t: 0, life: 5, x, y, puffs: Array.from({ length: 16 }, () => ({ a: rnd(0, TAU), r: rnd(.15, .95), s: rnd(.6, 1.2), p: rnd(0, 6) })),
      upd(e, dt) { const q = s.p; if (hyp(q.x - x, q.y - y) < R) { q.hp = Math.min(q.max, q.hp + q.max * .04 * dt); if (Math.random() < dt * 8) s.pt.push({ x: q.x + rnd(-14, 14), y: q.y + rnd(-10, 22), vx: 0, vy: -44, life: .6, max: .6, col: '#7dffb0', size: 9, g: '+' }); }
        each(o => slowE(o, .3, .6), o => hyp(o.x - x, o.y - y) < R + o.r); },
      draw(e) { const f = Math.min(1, e.t / .3) * Math.min(1, (5 - e.t) / 1); ctx.save();
        for (const q of e.puffs) { const rr = R * (.28 + .14 * Math.sin(e.t * 1.4 + q.p)) * q.s * Math.min(1, .4 + e.t), px = x + Math.cos(q.a + e.t * .25) * R * q.r * .75, py = y + Math.sin(q.a + e.t * .25) * R * q.r * .6; const g = ctx.createRadialGradient(px, py, 2, px, py, rr); g.addColorStop(0, 'rgba(170,185,215,.55)'); g.addColorStop(1, 'rgba(120,140,185,0)'); ctx.globalAlpha = f; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f * (.5 + .3 * Math.sin(e.t * 9)); const fg = ctx.createRadialGradient(x, y, 2, x, y, 34); fg.addColorStop(0, '#fff3b0'); fg.addColorStop(.4, acc); fg.addColorStop(1, 'rgba(255,160,40,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill();
        ctx.globalAlpha = f * .7; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -e.t * 20; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.restore(); } });
  }
  function absorbEnd() {
    const p = s.p, amt = s.absorb.amt, col = PCOL('hyuna'), acc = PACC('hyuna'); s.absorb = null;
    s.shake = .9; s.fl = { col: acc, t: .6, max: .6 }; s.eb = []; s.tz = [];
    each(e => { if (e.boss || e.el) hurt(e, 350 + amt * 2.5, acc); else hurt(e, 1e9, col); }, e => onScr(e, 80));
    s.b.hy = 8; for (let i = 0; i < 4; i++) s.fx.push({ x: p.x, y: p.y, r: 120 + i * 150, life: .45 + i * .2, col: i % 2 ? acc : col }); burst(p.x, p.y, acc, 50, 520, .9, 5);
    s.ban = { txt: 'ONDA DE CHOQUE', t: 1.2, max: 1.2, col: acc, sub: 'VELOCIDADE E ATAQUE AUMENTADOS' };
    s.eff.push({ t: 0, life: .7, x: p.x, y: p.y, draw(e) { const k = e.t / .7, R = ez(k) * hyp(W, H) * .6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ring(e.x, e.y, R, acc, 26 * (1 - k), 1 - k); ring(e.x, e.y, R * .85, col, 14 * (1 - k), (1 - k) * .8); ctx.restore(); } });
  }
  function sacrificeEnd() {       // fim de O Sacrifício da Líder: limpa a tela
    const p = s.p, acc = PACC('hyuna'); s.shake = .8; s.fl = { col: acc, t: .5, max: .5 }; s.eb = [];
    each(e => { if (e.boss || e.el) hurt(e, 300, acc); else hurt(e, 1e9, acc); }, e => onScr(e, 60)); for (let i = 0; i < 3; i++) s.fx.push({ x: p.x, y: p.y, r: 140 + i * 160, life: .5 + i * .2, col: acc });
  }

  // ================= ESPECIAIS (tecla E / Q) =================
  const SPECIAL = {
    // Hyuna — Liderança Protetora: granadas de fumaça e fomento que atordoam e regeneram
    hyuna(p) { const ts = s.en.filter(e => !e.dead).sort((a, b) => d2(a, p) - d2(b, p)).slice(0, 3);
      for (let i = 0; i < 3; i++) { const t = ts[i], a = rnd(0, TAU), tx = t ? t.x : p.x + Math.cos(a) * 150, ty = t ? t.y : p.y + Math.sin(a) * 150; later(i * .13, () => grenade(s.p.x, s.p.y, tx, ty)); } },
    // Sua — Vingança Evasiva: barreira de vidro que repele e congela
    sua(p) { const col = PCOL('sua'), R = 98, life = 5.4;
      s.eff.push({ t: 0, life, upd(e) { const q = s.p;
          each(o => { if ((o.gc || 0) <= s.t) { o.gc = s.t + .9; freezeE(o, 1.4); hurt(o, 9 * D(), col); knock(o, Math.atan2(o.y - q.y, o.x - q.x), 60); burst(o.x, o.y, '#fff', 8, 170, .4, 3); } }, o => hyp(o.x - q.x, o.y - q.y) < R + o.r);
          for (const b of s.eb) if (hyp(b.x - q.x, b.y - q.y) < R + 6) { b.life = 0; burst(b.x, b.y, '#fff', 5, 120, .3, 2); } },
        draw(e) { const q = s.p, f = Math.min(1, e.t / .3, (life - e.t) / .6); ctx.save(); ctx.translate(q.x, q.y - 4); ctx.globalAlpha = f;
          const mg = ctx.createRadialGradient(0, 0, R * .6, 0, 0, R * 1.15); mg.addColorStop(0, 'rgba(200,235,255,0)'); mg.addColorStop(1, 'rgba(200,235,255,.35)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, R * 1.15, 0, TAU); ctx.fill();
          for (let i = 0; i < 8; i++) { const a = e.t * .9 + i * TAU / 8; ctx.save(); ctx.rotate(a); ctx.translate(R, 0);
            const gg = ctx.createLinearGradient(-8, -34, 14, 34); gg.addColorStop(0, 'rgba(255,255,255,.75)'); gg.addColorStop(.5, 'rgba(160,220,255,.28)'); gg.addColorStop(1, 'rgba(200,190,255,.5)');
            ctx.fillStyle = gg; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -34); ctx.lineTo(10, -22); ctx.lineTo(8, 30); ctx.lineTo(-6, 36); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-2, -26); ctx.lineTo(4, 14); ctx.moveTo(2, -10); ctx.lineTo(-6, 20); ctx.stroke(); ctx.restore(); }
          ctx.globalCompositeOperation = 'lighter'; ring(0, 0, R, '#e6f6ff', 3, .8 * f); ring(0, 0, R + 10, col, 6, .3 * f); ctx.restore(); } }); },
    // Ivan — Sorriso Fatalista: escudo invulnerável que explode em espinhos vermelhos
    ivan(p) { const col = PCOL('ivan'), acc = PACC('ivan'); s.imm = Math.max(s.imm, 3);
      s.eff.push({ t: 0, life: 3.6, boom: 0,
        upd(e) { if (!e.boom && e.t >= 3) { e.boom = 1; const q = s.p; s.shake = .55; s.fl = { col, t: .35, max: .35 }; each(o => { hit(o, (70 + 10 * s.w.mic) * D(), col, { crit: false }); knock(o, Math.atan2(o.y - q.y, o.x - q.x), 70); }, o => hyp(o.x - q.x, o.y - q.y) < 215 + o.r); burst(q.x, q.y, col, 40, 340, .8, 4); for (const b of s.eb) if (hyp(b.x - q.x, b.y - q.y) < 260) b.life = 0; } },
        draw(e) { const q = s.p; ctx.save(); ctx.translate(q.x, q.y - 4);
          if (e.t < 3) { const pul = 1 + .05 * Math.sin(e.t * 12), R = 62 * pul, g = ctx.createRadialGradient(0, 0, 8, 0, 0, R); g.addColorStop(0, 'rgba(255,40,80,.05)'); g.addColorStop(1, 'rgba(255,40,80,.5)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
            ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ring(0, 0, R + 6, acc, 2, .6);
            ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(0, -4, R * .55, .25, Math.PI - .25); ctx.stroke();     // o sorriso
            ctx.fillStyle = '#fff'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * R * .3, R * .22); ctx.lineTo(sx * R * .3 + 4, R * .22 + 9); ctx.lineTo(sx * R * .3 - 4, R * .22 + 2); ctx.fill(); }
            ctx.strokeStyle = acc; ctx.lineWidth = 1.5; const r3 = e.t / 3; ctx.beginPath(); ctx.arc(0, 0, R + 16, -1.57, -1.57 + TAU * (1 - r3)); ctx.stroke(); }
          else { const k = (e.t - 3) / .6, L = 215 * ez(Math.min(1, k * 3)), a = Math.max(0, 1 - k); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
            for (let i = 0; i < 22; i++) { const an = i * TAU / 22 + .1, ln = L * (i % 2 ? .75 : 1); ctx.save(); ctx.rotate(an); ctx.fillStyle = i % 3 ? col : acc; ctx.beginPath(); ctx.moveTo(24, -9); ctx.lineTo(ln, 0); ctx.lineTo(24, 9); ctx.closePath(); ctx.fill(); ctx.restore(); }
            ring(0, 0, L, '#fff', 5, a); }
          ctx.restore(); } }); },
    // Luka — Manipulação Psicológica: alucinações fazem os monstros brigarem entre si
    luka(p) { const col = PCOL('luka'), acc = PACC('luka');
      each(e => { e.conf = e.boss ? 1.4 : 4.5; e.tg = null; }, e => hyp(e.x - p.x, e.y - p.y) < 460 + e.r);
      s.fl = { col, t: .4, max: .4 };
      s.eff.push({ t: 0, life: .9, draw(e) { const q = s.p, k = e.t / .9; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ring(q.x, q.y, ez(k) * 470, col, 8 * (1 - k), 1 - k); ring(q.x, q.y, ez(k) * 400, acc, 3, (1 - k) * .8);
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = (1 - k) * .8; ctx.beginPath(); for (let i = 0; i < 120; i++) { const a = i * .22 + k * 8, r = ez(k) * 470 * (i / 120); ctx.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); } ctx.stroke(); ctx.restore(); } }); },
    // Till — Fúria Indisciplinada: adrenalina e tinta; ataca e critica muito mais, mas defende menos
    till(p) { s.b.rage = 6; const col = PCOL('till'); s.fl = { col, t: .35, max: .35 }; s.shake = .4;
      each(e => knock(e, Math.atan2(e.y - p.y, e.x - p.x), 45), e => hyp(e.x - p.x, e.y - p.y) < 160 + e.r);
      s.eff.push({ t: 0, life: 6, upd(e, dt) { const q = s.p; if (Math.random() < dt * 40) s.pt.push({ x: q.x + rnd(-16, 16), y: q.y + rnd(-6, 26), vx: rnd(-50, 50), vy: rnd(-140, -50), life: .6, max: .6, col: Math.random() < .5 ? '#ff2a2a' : '#1a0000', size: rnd(4, 9) }); },
        draw(e) { const q = s.p, f = Math.min(1, e.t / .2, (6 - e.t) / .5); ctx.save(); ctx.translate(q.x, q.y + 6); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f * .8;
          for (let i = 0; i < 12; i++) { const a = i * TAU / 12, fl = 26 + 14 * Math.sin(e.t * 14 + i * 2.1); ctx.fillStyle = i % 2 ? '#ff3030' : '#ff8a4c'; ctx.save(); ctx.rotate(a - 1.57 + Math.sin(e.t * 9 + i) * .15); ctx.translate(0, -34); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -fl, 6, 0); ctx.fill(); ctx.restore(); }
          ring(0, -12, 46, '#ff4d4d', 3, f * .6); ctx.restore(); } }); },
    // Mizi — Lágrimas de Esperança: chuva celestial que desacelera tudo e cura
    mizi(p) { const col = PCOL('mizi'), acc = PACC('mizi'), life = 4.4;
      s.eff.push({ t: 0, life, upd(e, dt) { each(o => slowE(o, .3, .15), o => onScr(o, 200)); const q = s.p; q.hp = Math.min(q.max, q.hp + q.max * .12 / life * dt); } });
      const seed = Array.from({ length: 80 }, () => ({ x: Math.random(), sp: rnd(.35, .8), o: Math.random(), k: (Math.random() * 3) | 0, s: rnd(.6, 1.4) }));
      s.ov.push({ t: 0, life, draw(e) { const f = Math.min(1, e.t / .5, (life - e.t) / .7); ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(110,200,255,.28)'); g.addColorStop(1, 'rgba(255,95,176,.16)'); ctx.globalAlpha = f; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
        for (const d of seed) { const y = ((e.t * d.sp + d.o) % 1.15) * (H + 80) - 40, x = d.x * W + Math.sin(e.t * 1.5 + d.o * 9) * 14; ctx.globalAlpha = f * .9;
          if (d.k === 0) { ctx.fillStyle = acc; ctx.beginPath(); ctx.moveTo(x, y - 12 * d.s); ctx.quadraticCurveTo(x + 6 * d.s, y + 2, x, y + 7 * d.s); ctx.quadraticCurveTo(x - 6 * d.s, y + 2, x, y - 12 * d.s); ctx.fill(); }
          else if (d.k === 1) { ctx.fillStyle = col; ctx.save(); ctx.translate(x, y); ctx.rotate(e.t * 2 + d.o * 6); ctx.beginPath(); ctx.ellipse(0, 0, 9 * d.s, 4 * d.s, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          else { ctx.fillStyle = '#fff6c8'; star4(x, y, 7 * d.s, e.t * 3 + d.o); ctx.fill(); } }
        ctx.restore(); } }); }
  };

  // ================= ULTIMATES (tecla ESPAÇO / R) =================
  const ULT = {
    // Hyuna — Sacrifício Final: absorve dano e depois detona uma onda de choque
    hyuna(p) { s.absorb = { t: 4, amt: 0, flash: 0 }; const col = PCOL('hyuna'), acc = PACC('hyuna');
      s.eff.push({ t: 0, life: 4.2, draw(e) { if (!s.absorb) return; const q = s.p, R = 70 + 5 * Math.sin(e.t * 10), cr = Math.min(16, s.absorb.amt / 20), fl = s.absorb.flash > 0; ctx.save(); ctx.translate(q.x, q.y - 4);
          const g = ctx.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, fl ? 'rgba(255,255,255,.6)' : 'rgba(77,134,255,.1)'); g.addColorStop(1, fl ? 'rgba(255,240,150,.8)' : 'rgba(77,134,255,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
          ctx.strokeStyle = fl ? '#fff' : acc; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + e.t * .5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a + 1.05) * R, Math.sin(a + 1.05) * R); ctx.stroke(); }
          ctx.strokeStyle = acc; ctx.lineWidth = 2.5; for (let i = 0; i < cr; i++) { const a = jit(i, 3) * TAU, r0 = R * .2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); for (let k = 1; k <= 4; k++) ctx.lineTo(Math.cos(a + jit(i + k, 5) * .5) * (r0 + (R - r0) * k / 4), Math.sin(a + jit(i + k, 5) * .5) * (r0 + (R - r0) * k / 4)); ctx.stroke(); }
          ctx.fillStyle = acc; ctx.globalAlpha = .8; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ABSORVENDO ' + Math.round(s.absorb.amt), 0, -R - 10); ctx.restore(); } }); },
    // Sua — Canto Compartilhado: ilusão de palco; ninguém ataca e todos sofrem angústia; Sua se cura
    sua(p) { s.pacify = 6; s.eb = []; s.tz = []; s.ls = .45; s.lsT = 6; const col = PCOL('sua'), acc = PACC('sua');
      s.eff.push({ t: 0, life: 6.2, tk: 0,
        upd(e, dt) { e.tk -= dt; if (e.tk <= 0) { e.tk = .5; each(o => { hurt(o, (22 + 2 * s.w.mic) * D() * (o.boss ? .45 : 1), '#d9c8ff'); if (Math.random() < .5) s.pt.push({ x: o.x, y: o.y - o.r, vx: rnd(-12, 12), vy: 30, life: .7, max: .7, col: '#cfe6ff', size: 6 }); }, o => onScr(o, 40)); } },
        draw(e) { const q = s.p, f = Math.min(1, e.t / .5, (6.2 - e.t) / .6); ctx.save(); ctx.globalAlpha = f * .55; const cg = ctx.createLinearGradient(0, q.y - 900, 0, q.y + 30); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(235,245,255,.9)'); ctx.fillStyle = cg;
          ctx.beginPath(); ctx.moveTo(q.x - 40, q.y - 900); ctx.lineTo(q.x + 40, q.y - 900); ctx.lineTo(q.x + 250, q.y + 20); ctx.lineTo(q.x - 250, q.y + 20); ctx.fill();
          ctx.globalAlpha = f; const fg = ctx.createRadialGradient(q.x, q.y + 24, 20, q.x, q.y + 24, 270); fg.addColorStop(0, 'rgba(255,255,255,.55)'); fg.addColorStop(1, 'rgba(180,200,255,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(q.x, q.y + 24, 270, 90, 0, 0, TAU); ctx.fill();
          for (let i = 0; i < 18; i++) { const a = e.t * .4 + i * TAU / 18, rr = 120 + 90 * ((i * 37) % 10) / 10, px = q.x + Math.cos(a) * rr, py = q.y + 24 + Math.sin(a) * rr * .33 - ((e.t * 20 + i * 11) % 60); ctx.fillStyle = i % 2 ? '#fff' : acc; ctx.save(); ctx.translate(px, py); ctx.rotate(e.t + i); ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          ctx.restore(); } });
      s.ov.push({ t: 0, life: 6.2, draw(e) { const f = Math.min(1, e.t / .6, (6.2 - e.t) / .6); ctx.save(); ctx.globalAlpha = f * .5; ctx.fillStyle = '#0a0a22'; ctx.fillRect(0, 0, W, H);
        for (const sx of [0, 1]) { const cw = Math.min(160, W * .14); ctx.globalAlpha = f * .85; const cg = ctx.createLinearGradient(sx ? W - cw : 0, 0, sx ? W : cw, 0); cg.addColorStop(sx ? 1 : 0, '#5a1a4a'); cg.addColorStop(sx ? 0 : 1, 'rgba(90,26,74,0)'); ctx.fillStyle = cg; ctx.fillRect(sx ? W - cw : 0, 0, cw, H);
          ctx.strokeStyle = 'rgba(255,170,220,.25)'; ctx.lineWidth = 2; for (let i = 1; i < 6; i++) { const x = sx ? W - cw * i / 6 : cw * i / 6; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (sx ? -8 : 8), H); ctx.stroke(); } }
        ctx.restore(); } }); },
    // Ivan — O Beijo da Despedida: sacrifica metade da vida; tempo congelado; cruz de tela inteira
    ivan(p) { p.hp = Math.max(1, p.hp * .5); prog('ivan', 1); s.freeze = 4; s.eb = []; const col = PCOL('ivan'), cx = p.x, cy = p.y; timeStopOv(4);
      s.ban = { txt: 'O BEIJO DA DESPEDIDA', t: 1.6, max: 1.6, col, sub: 'O TEMPO PAROU' };
      s.eff.push({ t: 0, life: 4, a: 0, b: 0, upd(e) { if (!e.a && e.t >= .8) { e.a = 1; crossFx(cx, cy, 0, 90, col, .9); crossHit(cx, cy, 0, 90, .18); } if (!e.b && e.t >= 3.5) { e.b = 1; crossFx(cx, cy, 1, 110, col, .9); crossHit(cx, cy, 1, 110, .22); } }, draw() {} }); },
    // Luka — Síndrome de Luka: coração acelerado, velocidade extrema e projéteis roxos teleguiados
    luka(p) { s.b.lk = 8; const col = PCOL('luka'), acc = PACC('luka');
      s.eff.push({ t: 0, life: 8, tk: 0, gt: 0, upd(e, dt) { e.tk -= dt; if (e.tk <= 0) { e.tk = .11; for (let i = 0; i < 3; i++) shoot(rnd(0, TAU), { sp: 430, life: 2.2, d: 15 * D(), hm: 7, r: 9, sh: 'orb', c: '#a56bff', ign: 1 }); }
          e.gt -= dt; if (e.gt <= 0) { e.gt = .05; s.gh.push({ x: s.p.x, y: s.p.y, life: .35, max: .35, lean: s.lean }); } }, draw() {} });
      const bps = 2.8;
      s.ov.push({ t: 0, life: 8, draw(e) { const f = Math.min(1, e.t / .4, (8 - e.t) / .6), ph = (e.t * bps) % 1, beat = Math.exp(-ph * 9) + .55 * Math.exp(-Math.abs(ph - .22) * 14); ctx.save();
        const g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(181,123,255,0)'); g.addColorStop(1, 'rgba(255,40,120,.9)'); ctx.globalAlpha = f * (.18 + .4 * beat); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = f; ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 8; const x0 = W - 320, y0 = 84; ctx.beginPath();
        for (let i = 0; i <= 120; i++) { const u = (e.t * bps - i / 120 * 1.4), pp = ((u % 1) + 1) % 1, yy = Math.exp(-pp * 30) * -28 + (Math.abs(pp - .2) < .035 ? 12 : 0) * (pp > .2 ? -1 : 1); ctx.lineTo(x0 + i * 2, y0 + yy); } ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff'; ctx.font = '800 12px ' + FONT; ctx.textAlign = 'left'; ctx.fillText('♥ ' + Math.round(150 + 40 * beat) + ' BPM', x0, y0 + 26); ctx.restore(); } }); },
    // Till — Transfusão Caótica: zona de fogo e tinta que consome inimigos e fortalece Till
    till(p) { s.stk = 0; const col = PCOL('till');
      s.eff.push({ t: 0, life: 8.4, R: 200, tk: 0, x: p.x, y: p.y, blobs: Array.from({ length: 16 }, () => ({ a: rnd(0, TAU), r: rnd(.3, 1), s: rnd(10, 34) })),
        upd(e, dt) { e.x = s.p.x; e.y = s.p.y; s.zone = e; if (e.t >= 8) { s.zone = null; s.stk = 0; return; } e.tk -= dt;
          if (e.tk <= 0) { e.tk = .25; each(o => { hurt(o, (34 + 3 * s.w.mic) * D() * (o.boss ? .35 : 1), '#ff4d4d'); burnE(o, 18 * D(), 1); }, o => hyp(o.x - e.x, o.y - e.y) < e.R + o.r); }
          if (Math.random() < dt * 30) { const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * e.R; s.pt.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, vx: 0, vy: rnd(-110, -50), life: .7, max: .7, col: Math.random() < .5 ? '#ff4d1c' : '#ffb347', size: rnd(4, 8) }); } },
        draw(e) { const f = Math.min(1, e.t / .4, (8.4 - e.t) / .5); ctx.save(); ctx.translate(e.x, e.y + 18); ctx.scale(1, .55); ctx.globalAlpha = f;
          const g = ctx.createRadialGradient(0, 0, 20, 0, 0, e.R); g.addColorStop(0, 'rgba(140,10,20,.85)'); g.addColorStop(.7, 'rgba(120,8,18,.6)'); g.addColorStop(1, 'rgba(120,8,18,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, e.R, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(30,0,4,.8)'; for (const b of e.blobs) { ctx.beginPath(); ctx.ellipse(Math.cos(b.a) * e.R * b.r * .85, Math.sin(b.a) * e.R * b.r * .85, b.s, b.s * .7, b.a, 0, TAU); ctx.fill(); }
          ctx.globalCompositeOperation = 'lighter'; ring(0, 0, e.R, '#ff5a3c', 4, .8 * f); ring(0, 0, e.R * .98 + Math.sin(e.t * 5) * 4, '#ffb347', 2, .5 * f); ctx.restore();
          if ((s.stk || 0) > 0) { ctx.save(); ctx.fillStyle = '#ff6a5c'; ctx.font = '800 13px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('TRANSFUSÃO ×' + s.stk, e.x, e.y - 74); ctx.restore(); } } }); },
    // Mizi — A Ira da Bruxa: carrega e varre a tela com um feixe de luz e chamas
    mizi(p) { const col = PCOL('mizi'), acc = PACC('mizi'), CH = 1.1, SW = 2.4, a0 = rnd(0, TAU); s.fl = { col, t: .4, max: .4 };
      s.eff.push({ t: 0, life: CH + SW + .5, a0, th: a0,
        upd(e, dt) { const q = s.p; if (e.t < CH) { if (Math.random() < dt * 60) { const a = rnd(0, TAU), r = rnd(80, 150); s.pt.push({ x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, life: .4, max: .4, col: Math.random() < .5 ? col : '#ffb347', size: 5, g: '*' }); } return; }
          if (e.t > CH + SW) return; e.th = a0 + (e.t - CH) / SW * TAU; s.shake = Math.max(s.shake, .08);
          each(o => { const da = Math.abs(wrapA(Math.atan2(o.y - q.y, o.x - q.x) - e.th)), dist = hyp(o.x - q.x, o.y - q.y); if (da < 1.57 && dist * Math.sin(da) < 48 + o.r && dist < 1000 && (o.bh || 0) <= s.t) { o.bh = s.t + .7; hurt(o, o.boss ? Math.max(520, o.maxhp * .07) : 420 * D(), acc); burnE(o, 26 * D(), 2); } }); },
        draw(e) { const q = s.p, k = e.t; ctx.save(); ctx.translate(q.x, q.y - 6);
          if (k < CH) { const f = k / CH; ctx.globalCompositeOperation = 'lighter'; ring(0, 0, 120 * (1 - f) + 30, col, 4, f); ring(0, 0, 70 * (1 - f) + 20, acc, 2, f);
            for (let i = 0; i < 8; i++) { const a = e.t * 3 + i * TAU / 8; ctx.fillStyle = i % 2 ? col : acc; ctx.save(); ctx.translate(Math.cos(a) * 62, Math.sin(a) * 62); ctx.rotate(a); star4(0, 0, 8, 0); ctx.fill(); ctx.restore(); } }
          else if (k < CH + SW + .3) { const f = Math.min(1, (k - CH) / .15, (CH + SW + .3 - k) / .3); ctx.globalCompositeOperation = 'lighter';
            for (let j = 9; j >= 0; j--) { const th = e.th - j * .06 * (1 + j * .15); ctx.save(); ctx.rotate(th); ctx.globalAlpha = f * (1 - j / 10) * (j ? .35 : 1); const L = 1000, w = 92 * (1 - j * .05);
              const g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, '#fff'); g.addColorStop(.12, col); g.addColorStop(1, 'rgba(255,95,176,0)'); ctx.fillStyle = g; ctx.fillRect(0, -w / 2, L, w);
              if (!j) { ctx.fillStyle = '#fff'; ctx.fillRect(0, -w * .16, L * .8, w * .32); ctx.fillStyle = '#ffb347'; for (let i = 0; i < 18; i++) { const x = (i * 55 + k * 400) % L, y = Math.sin(i * 3 + k * 20) * w * .5; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.quadraticCurveTo(x + 8, y - 4, x + 20, y + 3); ctx.quadraticCurveTo(x + 6, y + 12, x, y + 14); ctx.fill(); } }
              ctx.restore(); } }
          ctx.restore(); } }); }
  };

  // ================= ULTIMATES COMBINADAS (sinergias) =================
  const ULTC = {
    // Hyuna & Luka — Vontade de Viver: escudo maciço e onda roxa que drena a vida dos inimigos
    hyuna_luka(p) { s.b.vv = 7; s.ls = .4; s.lsT = 7; const pur = '#a56bff', blue = PCOL('hyuna'), acc = PACC('hyuna');
      s.eff.push({ t: 0, life: 7.4, tk: 0, upd(e, dt) { e.tk -= dt; if (e.tk <= 0) { e.tk = .35; each(o => hurt(o, 24 * D() * (o.boss ? .5 : 1), pur), o => hyp(o.x - s.p.x, o.y - s.p.y) < 285 + o.r); } },
        draw(e) { const q = s.p, f = Math.min(1, e.t / .4, (7.4 - e.t) / .5); ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 4; i++) { const k = (e.t * .9 + i / 4) % 1; ring(q.x, q.y, 285 * k, pur, 10 * (1 - k) + 2, (1 - k) * .85 * f); }
          ctx.fillStyle = '#e4d8ff'; ctx.font = '700 22px sans-serif'; ctx.textAlign = 'center'; for (let i = 0; i < 6; i++) { const a = e.t * 1.2 + i * TAU / 6, r = 285 * (((e.t * .9 + i / 6) % 1)); ctx.globalAlpha = f * .8 * (1 - r / 285); ctx.fillText('♪', q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); }
          ctx.globalAlpha = f; const R = 66 + 4 * Math.sin(e.t * 8), g = ctx.createRadialGradient(q.x, q.y - 4, 10, q.x, q.y - 4, R); g.addColorStop(0, 'rgba(77,134,255,.05)'); g.addColorStop(1, 'rgba(120,150,255,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y - 4, R, 0, TAU); ctx.fill(); ring(q.x, q.y - 4, R, acc, 3, f); ring(q.x, q.y - 4, R + 8, pur, 3, f * .7); ctx.restore(); } }); },
    // Mizi & Sua — My Clematis: palco em chamas, anêmonas e feixe em cruz que congela e elimina
    mizi_sua(p) { const cx = p.x, cy = p.y, col = PCOL('mizi'), sky = PACC('mizi'), pa = PCOL('sua'); s.fl = { col: '#ffffff', t: .5, max: .5 };
      const fl = Array.from({ length: 80 }, () => ({ x: cx + rnd(-W * .6, W * .6), y: cy + rnd(-H * .6, H * .6), s: rnd(.7, 1.5), ph: rnd(0, .9), c: [col, sky, '#ffffff', pa][(Math.random() * 4) | 0] }));
      s.ov.push({ t: 0, life: 4.6, draw(e) { const f = Math.min(1, e.t / .5, (4.6 - e.t) / .8); ctx.save(); const g = ctx.createRadialGradient(W / 2, H / 2, H * .2, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(1, 'rgba(255,60,20,.75)'); ctx.globalAlpha = f; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const x = (i + .5) / 26 * W, h = 60 + 50 * Math.abs(Math.sin(e.t * 5 + i * 1.7)) + 30 * Math.sin(e.t * 9 + i); ctx.globalAlpha = f * .7; ctx.fillStyle = i % 2 ? '#ff7a2a' : '#ffb347'; ctx.beginPath(); ctx.moveTo(x - 20, H); ctx.quadraticCurveTo(x - 4, H - h, x + (i % 3) * 6 - 6, H - h * 1.25); ctx.quadraticCurveTo(x + 14, H - h * .5, x + 20, H); ctx.fill(); } ctx.restore(); } });
      s.eff.push({ t: 0, life: 4.6, a: 0, b: 0,
        upd(e) { if (!e.a && e.t >= .35) { e.a = 1; each(o => freezeE(o, 3), o => onScr(o, 60)); }
          if (!e.b && e.t >= 1) { e.b = 1; crossFx(cx, cy, 0, 150, '#ffd0ec', 1.2, '#ffffff'); s.fl = { col: '#ffffff', t: .5, max: .5 };
            each(o => { if (o.boss) hurt(o, o.maxhp * .28, '#fff'); else if (o.el) hurt(o, 600, '#fff'); else hurt(o, 1e9, '#fff'); }, o => onScr(o, 60)); } },
        draw(e) { const f = Math.min(1, (4.6 - e.t) / .8); ctx.save(); for (const q of fl) { const k = Math.max(0, Math.min(1, (e.t - q.ph) / .5)); if (k <= 0) continue; ctx.globalAlpha = f * k; ctx.save(); ctx.translate(q.x, q.y); const sc = q.s * (.3 + .7 * ez(k)) * (1 + .06 * Math.sin(e.t * 4 + q.ph * 9));
            ctx.fillStyle = q.c; ctx.strokeStyle = 'rgba(80,20,60,.5)'; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i * TAU / 6 + q.ph); ctx.beginPath(); ctx.ellipse(0, -11 * sc, 5 * sc, 11 * sc, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
            ctx.fillStyle = '#2a0a30'; ctx.beginPath(); ctx.arc(0, 0, 3.4 * sc, 0, TAU); ctx.fill(); ctx.restore(); } ctx.restore(); } }); },
    // Till & Ivan — O Beijo Final: Ivan surge, o tempo congela e uma cruz carmesim oblitera tudo
    till_ivan(p) { p.hp = Math.max(1, p.hp * .7); prog('ivan', 1); s.freeze = 3; s.eb = []; const cx = p.x, cy = p.y, col = '#ff1f3a'; timeStopOv(3);
      s.eff.push({ t: 0, life: 3, a: 0, b: 0, upd(e) { if (!e.a && e.t >= .6) { e.a = 1; crossFx(cx, cy, 0, 120, col, 1.1, '#fff'); }
          if (!e.b && e.t >= 2.5) { e.b = 1; crossFx(cx, cy, 1, 150, col, 1, '#fff'); s.fl = { col, t: .6, max: .6 }; s.shake = .9; each(o => { if (o.boss) hurt(o, o.maxhp * .35, '#fff'); else hurt(o, 1e9, '#fff'); }, o => onScr(o, 80)); burst(cx, cy, col, 60, 600, 1, 5); } }, draw() {} }); },
    // Hyuna & Mizi — Fuga de Emergência: hovercraft atropela e empurra as hordas para as bordas
    hyuna_mizi(p) { let fx = s.face.x, fy = s.face.y; const m = hyp(fx, fy) || 1; fx /= m; fy /= m; const ang = Math.atan2(fy, fx), x0 = p.x - fx * 1100, y0 = p.y - fy * 1100, SP = 1500, blue = PCOL('hyuna'), acc = PACC('hyuna'), pk = PCOL('mizi'); s.b.fz = 6; s.fl = { col: acc, t: .4, max: .4 };
      s.eff.push({ t: 0, life: 1.6, lx: 0, upd(e) { const d = SP * e.t, cx = x0 + fx * d, cy = y0 + fy * d; e.cx = cx; e.cy = cy; e.d = d; s.shake = Math.max(s.shake, .15);
          each(o => { const rx = o.x - cx, ry = o.y - cy, al = rx * fx + ry * fy, pe = -rx * fy + ry * fx; if (!o.fg && Math.abs(al) < 100 + o.r && Math.abs(pe) < 90 + o.r) { o.fg = 1; hurt(o, 130 * D(), acc); knock(o, ang + (pe >= 0 ? 1.571 : -1.571) + rnd(-.25, .25), o.boss ? 300 : 340); } });
          if (d - e.lx > 55 && s.ink.length < 170) { e.lx = d; s.ink.push({ x: cx, y: cy, r: 40, life: 4.5, col: '#ff7a2a', fire: 1, dps: 26 * D() }); } if (e.t > 1.5) each(o => { o.fg = 0; }); },
        draw(e) { const cx = e.cx ?? x0, cy = e.cy ?? y0; ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(-6, 14, 82, 22, 0, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; const fg = ctx.createLinearGradient(-190, 0, -60, 0); fg.addColorStop(0, 'rgba(255,120,30,0)'); fg.addColorStop(1, 'rgba(255,190,80,.9)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-60, -22); ctx.lineTo(-190, 0); ctx.lineTo(-60, 22); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#26345c'; ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-62, -28); ctx.lineTo(48, -22); ctx.quadraticCurveTo(86, -4, 86, 4); ctx.quadraticCurveTo(70, 26, 40, 28); ctx.lineTo(-62, 28); ctx.quadraticCurveTo(-76, 0, -62, -28); ctx.fill(); ctx.stroke();
          ctx.fillStyle = blue; ctx.fillRect(-50, -6, 100, 10); ctx.fillStyle = pk; ctx.fillRect(-50, 4, 100, 3); ctx.fillStyle = 'rgba(180,230,255,.85)'; ctx.beginPath(); ctx.ellipse(18, -10, 26, 12, 0, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; const hl = ctx.createLinearGradient(86, 0, 330, 0); hl.addColorStop(0, 'rgba(255,255,220,.55)'); hl.addColorStop(1, 'rgba(255,255,220,0)'); ctx.fillStyle = hl; ctx.beginPath(); ctx.moveTo(84, -4); ctx.lineTo(330, -52); ctx.lineTo(330, 52); ctx.lineTo(84, 8); ctx.fill(); ctx.restore(); } }); },
    // Till & Luka — Clímax da 7ª Rodada: holofotes, contagem regressiva, frenesi total
    till_luka(p) { s.b.cl = 7; const tc = PCOL('till'), lc = PCOL('luka'), gold = PACC('luka'); s.fl = { col: gold, t: .5, max: .5 };
      s.ov.push({ t: 0, life: 7, draw(e) { const f = Math.min(1, e.t / .5, (7 - e.t) / .6); ctx.save(); ctx.globalAlpha = f * .4; ctx.fillStyle = '#07041a'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) { const bx = W * (.15 + i * .23) + Math.sin(e.t * 1.4 + i * 1.7) * W * .12, g = ctx.createLinearGradient(bx, 0, bx + Math.sin(e.t + i) * 120, H); g.addColorStop(0, (i % 2 ? tc : lc) + 'cc'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = f * .28; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 20, 0); ctx.lineTo(bx + 20, 0); ctx.lineTo(bx + Math.sin(e.t + i) * 120 + 140, H); ctx.lineTo(bx + Math.sin(e.t + i) * 120 - 140, H); ctx.fill(); }
        const n = Math.max(1, 7 - Math.floor(e.t)), fr = e.t % 1; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = f * (1 - fr) * .8; ctx.fillStyle = '#fff'; ctx.shadowColor = gold; ctx.shadowBlur = 30; ctx.font = `800 ${Math.round(Math.min(W, H) * (.34 + fr * .1))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), W / 2, H * .46);
        ctx.shadowBlur = 0; ctx.globalAlpha = f * .9; ctx.font = `700 ${Math.round(Math.min(W, H) * .035)}px ${FONT}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '8px'; ctx.fillStyle = gold; ctx.fillText('7ª RODADA', W / 2, H * .72); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore(); } }); }
  };

  // ================= usar especial / ultimate =================
  function useSpecial() {
    if (!s || s.halt || s.lvl || s.over || s.dying > 0 || s.sp.cd > 0) return;
    SPECIAL[ch.id](s.p); s.sp.max = ch.sp.cd * (1 - .04 * U('cd')) * Math.pow(.92, s.pa.cdr || 0); s.sp.cd = s.sp.max; evt('special');
    s.ban = { txt: ch.sp.n.toUpperCase(), t: .9, max: .9, col: ch.col, sub: 'HABILIDADE ESPECIAL' };
    if (!s.fl || s.fl.t <= 0) s.fl = { col: ch.col, t: .25, max: .25 };
  }
  function useUlt() {
    if (!s || s.halt || s.lvl || s.over || s.dying > 0 || s.sk.cd > 0) return;
    const c = s.cmb;
    if (c) { ULTC[c.id](s.p); s.sk.max = c.u.cd * (1 - .04 * U('cd')) * Math.pow(.92, s.pa.cdr || 0); s.cmbUse[c.id] = (s.cmbUse[c.id] || 0) + 1; const pt = comboPartner(c, ch.id);
      s.ban = { txt: c.u.n.toUpperCase(), t: 1.6, max: 1.6, col: PCOL(pt), sub: 'SINERGIA  ·  ' + ch.name.toUpperCase() + ' + ' + PNAME(pt).toUpperCase() }; cutIn(pt, 'SINERGIA', '', false); }
    else { ULT[ch.id](s.p); s.sk.max = ch.sk.cd * (1 - .04 * U('cd')) * Math.pow(.92, s.pa.cdr || 0); s.ban = { txt: ch.sk.n.toUpperCase(), t: 1.4, max: 1.4, col: ch.col, sub: 'ULTIMATE' }; }
    s.sk.cd = s.sk.max; if (!s.fl || s.fl.t <= 0) s.fl = { col: ch.col, t: .4, max: .4 };
  }

  // ================= sinergias =================
  function setCombo(c) {
    const first = !(cb.found && cb.found[c.id]);
    s.cmb = c; s.sk.cd = Math.min(s.sk.cd, 2);
    if (first && cb.onFound) cb.onFound(c.id);
    cutIn(comboPartner(c, ch.id), first ? 'NOVA SINERGIA DESCOBERTA' : 'SINERGIA', c.name.toUpperCase(), true);
  }
  function comboOffer() {
    if (s.p.lv < 3 || Math.random() > (s.cmb ? .14 : .32)) return null;
    const list = comboFor(ch.id).filter(c => !(s.cmb && s.cmb.id === c.id)); if (!list.length) return null;
    const w = list.map(c => RARITY[c.rar].w * (cb.found && cb.found[c.id] ? 1 : 1.7));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < list.length - 1 && (r -= w[i]) > 0) i++;
    return list[i];
  }

  // ================= tarô =================
  function prog(id, n) {      // progresso de desbloqueio da carta (só conta jogando com o dono da carta)
    if (ch.id !== id || !cb.tarot || s.test) return;
    const T = TAROT[id], rec = cb.tarot[id] || (cb.tarot[id] = { p: 0, u: 0, t: 0 }); if (rec.u) return;
    rec.p = Math.min(T.goal, rec.p + n);
    if (rec.p >= T.goal) { rec.u = 1; s.ban = { txt: 'CARTA DESBLOQUEADA', t: 2.4, max: 2.4, col: ch.col, sub: T.n.toUpperCase() }; s.fl = { col: ch.col, t: .5, max: .5 }; if (cb.onTarot) cb.onTarot(id, 'unlock'); }
  }
  function cardOffer() {
    const T = TAROT[ch.id], rec = cb.tarot && cb.tarot[ch.id]; if (!T || !rec || !rec.u) return null;
    const cur = s.tr.tier; if (cur >= 3) return null; const nx = T.t[cur]; if (s.p.lv < nx.lv) return null;
    return { cid: ch.id, tier: cur + 1, name: T.n, ...nx };
  }
  function pickCard(c) {
    s.tr.tier = c.tier; s.tr.cd2 = 3; s.tr.cd3 = 8; s.tr.lp = 0; const rec = cb.tarot[ch.id]; if (c.tier > (rec.t || 0)) { rec.t = c.tier; if (cb.onTarot) cb.onTarot(ch.id, 'tier'); }
    s.ban = { txt: c.n.toUpperCase(), t: 1.8, max: 1.8, col: ch.col, sub: 'CARTA · ' + c.name.toUpperCase() + ' · NÍVEL ' + c.tier }; s.fl = { col: ch.col, t: .4, max: .4 };
    if (ch.id === 'mizi' && c.tier === 1) s.p.mag += 1;
  }
  const ready3 = () => s.en.length > 0;
  const T2 = {       // habilidades ativas (nível 2): disparam sozinhas em ciclos
    hyuna: { cd: 14, go() { const p = s.p, acc = PACC('hyuna'); s.fx.push({ x: p.x, y: p.y, r: 240, life: .5, col: acc, follow: 1 }); each(e => knock(e, Math.atan2(e.y - p.y, e.x - p.x), 150), e => hyp(e.x - p.x, e.y - p.y) < 250 + e.r); s.rg = { t: 3, hps: p.max * .05 }; burst(p.x, p.y, acc, 30, 340, .7, 4); s.shake = .3;
      s.eff.push({ t: 0, life: .6, draw(e) { const q = s.p, k = e.t / .6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ring(q.x, q.y, ez(k) * 250, '#ff8a3c', 14 * (1 - k), 1 - k); ring(q.x, q.y, ez(k) * 210, acc, 6, (1 - k) * .8); ctx.restore(); } }); return 1; } },
    sua: { cd: 16, go() { const col = PCOL('sua'); s.eff.push({ t: 0, life: 6,
      upd() { const q = s.p; for (let i = 0; i < 6; i++) { const a = s.t * 1.8 + i * TAU / 6, px = q.x + Math.cos(a) * 74, py = q.y + Math.sin(a) * 74; each(o => { if ((o.pg || 0) <= s.t) { o.pg = s.t + .4; hurt(o, 16 * D(), '#fff'); } }, o => hyp(o.x - px, o.y - py) < 22 + o.r); for (const b of s.eb) if (hyp(b.x - px, b.y - py) < 26) b.life = 0; } },
      draw(e) { const q = s.p, f = Math.min(1, e.t / .3, (6 - e.t) / .5); ctx.save(); ctx.globalAlpha = f; for (let i = 0; i < 6; i++) { const a = s.t * 1.8 + i * TAU / 6; ctx.save(); ctx.translate(q.x + Math.cos(a) * 74, q.y + Math.sin(a) * 74); ctx.rotate(a); for (let k = 0; k < 6; k++) { ctx.rotate(TAU / 6); ctx.fillStyle = k % 2 ? '#ffffff' : col; ctx.beginPath(); ctx.ellipse(0, -9, 4.5, 10, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#6a4aa8'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill(); ctx.restore(); } ctx.restore(); } }); return 1; } },
    ivan: { cd: 15, go() { const p = s.p; if (p.hp < p.max * .25) return 0; p.hp = Math.max(1, p.hp - p.max * .06); prog('ivan', 1); const cx = p.x, cy = p.y, col = PCOL('ivan');
      crossFx(cx, cy, 0, 56, col, 1.2); each(e => hit(e, 70 * D(), col, { crit: false }), e => (Math.abs(e.x - cx) < 300 && Math.abs(e.y - cy) < 34 + e.r) || (Math.abs(e.y - cy) < 300 && Math.abs(e.x - cx) < 34 + e.r));
      for (let i = -7; i <= 7; i++) { if (!i) continue; s.ink.push({ x: cx + i * 40, y: cy, r: 34, life: 4, col: '#ff3b5c', fire: 1, dps: 24 * D() }); s.ink.push({ x: cx, y: cy + i * 40, r: 34, life: 4, col: '#ff3b5c', fire: 1, dps: 24 * D() }); } return 1; } },
    luka: { cd: 16, go() { s.b.hr = 4; const p = s.p, col = PCOL('luka'); s.fl = { col, t: .3, max: .3 }; s.eff.push({ t: 0, life: .6, draw(e) { const q = s.p, k = e.t / .6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ring(q.x, q.y, ez(k) * 200, col, 8 * (1 - k), 1 - k); ring(q.x, q.y, ez(k) * 130, '#ffe066', 4, 1 - k); ctx.restore(); } }); return 1; } },
    till: { cd: 9, go() { const p = s.p; for (let i = 0; i < 10; i++) later(i * .12, () => { const a = rnd(0, TAU), r = rnd(60, 320), x = s.p.x + Math.cos(a) * r, y = s.p.y + Math.sin(a) * r; burst(x, y, '#ff2a2a', 22, 260, .6, 5); s.pt.push({ x, y, vx: 0, vy: -50, life: .8, max: .8, col: '#ffffff', size: 12, g: '♪' });
        s.fx.push({ x, y, r: 72, life: .3, col: '#ff3030' }); each(e => hurt(e, 42 * D(), '#ff3030'), e => (e.x - x) ** 2 + (e.y - y) ** 2 < (72 + e.r) ** 2); s.ink.push({ x, y, r: 40, life: 3.5, col: '#c4121e', slow: 1, dps: 12 * D() }); }); return 1; } },
    mizi: { cd: 11, go() { const p = s.p, pal = ['#ff5fb0', '#6ec8ff', '#ffd23f', '#7dffb0', '#c07bff']; let best = null, bn = -1; for (let i = 0; i < 24; i++) { const o = s.en[(Math.random() * s.en.length) | 0]; if (!o || o.dead) continue; let n = 0; for (const q of s.en) if (!q.dead && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 < 130 * 130) n++; if (n > bn) { bn = n; best = o; } }
      const cx = best ? best.x : p.x + rnd(-150, 150), cy = best ? best.y : p.y + rnd(-150, 150);
      for (let i = 0; i < 9; i++) later(i * .09, () => { const x = cx + rnd(-110, 110), y = cy + rnd(-110, 110), col = pal[i % 5];
        s.eff.push({ t: 0, life: .55, boom: 0, upd(e) { if (!e.boom && e.t >= .25) { e.boom = 1; burst(x, y, col, 14, 240, .5, 4); s.fx.push({ x, y, r: 66, life: .3, col }); each(o => { hurt(o, 48 * D(), col); slowE(o, 1.5, .3); }, o => (o.x - x) ** 2 + (o.y - y) ** 2 < (66 + o.r) ** 2); } },
          draw(e) { const w = e.t < .25 ? 4 + e.t * 50 : 20 * (1 - (e.t - .25) / .3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.t < .25 ? .6 : Math.max(0, 1 - (e.t - .25) / .3); const g = ctx.createLinearGradient(0, y - 800, 0, y); g.addColorStop(0, col + '00'); g.addColorStop(1, '#ffffff'); ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - 800, w, 800); ctx.fillStyle = col; star4(x, y, 14, e.t * 4); ctx.fill(); ctx.restore(); } }); }); return 1; } }
  };
  const T3 = {       // evoluções finais (nível 3)
    sua: { cd: 42, go() { const p = s.p; if (!s.tr.wait) s.tr.wait = s.t + 15; if (p.hp > p.max * .4 && s.t < s.tr.wait) return 0; s.tr.wait = 0; const col = PCOL('sua'), a0 = near(p.x, p.y, s.en) ? ang2(p, near(p.x, p.y, s.en)) : 0;
      each(e => { if (!e.el && !e.boss) stunE(e, 2); }); p.hp = Math.min(p.max, p.hp + p.max * .3); s.fl = { col: '#ffffff', t: .5, max: .5 };
      for (let i = 0; i < 11; i++) shoot(a0 + (i - 5) * .16, { sp: 540, life: 1, d: 32 * D(), pierce: 6, sh: 'petal', c: i % 2 ? PACC('sua') : col });
      for (let i = 0; i < 3; i++) s.fx.push({ x: p.x, y: p.y, r: 80 + i * 110, life: .4 + i * .15, col: '#ffffff' }); return 1; } },
    ivan: { cd: 28, go() { const p = s.p; if (p.hp < p.max * .35) return 0; p.hp = Math.max(p.max * .15, p.hp - p.max * .2); prog('ivan', 1); const cx = p.x, cy = p.y, col = PCOL('ivan'); s.rdm = 2.5;
      each(e => { if (e.boss) freezeE(e, 3); }); crossFx(cx, cy, 0, 100, col, 1); later(.4, () => crossFx(cx, cy, 1, 110, col, 1)); later(.15, () => crossHit(cx, cy, 0, 100, .12)); later(.5, () => crossHit(cx, cy, 1, 110, .12)); return 1; } },
    luka: { cd: 22, go() { const col = PCOL('luka'); s.fl = { col, t: .4, max: .4 };
      s.eff.push({ t: 0, life: 6, tk: 0, upd(e, dt) { e.tk -= dt; if (e.tk <= 0) { e.tk = .8; const q = s.p; for (let c = 0; c < 3; c++) { const a = e.t * 1.3 + c * TAU / 3, cx = q.x + Math.cos(a) * 105, cy = q.y + Math.sin(a) * 105; for (let i = 0; i < 8; i++) shoot(i * TAU / 8 + e.t, { x: cx, y: cy, sp: 400, life: 1.1, d: 14 * D(), pierce: 2, sh: 'note', c: '#a56bff', ign: 1 }); } } },
        draw(e) { const q = s.p, f = Math.min(1, e.t / .3, (6 - e.t) / .5), pw = img.width / img.height * 64; ctx.save(); ctx.globalAlpha = f * .6; ctx.shadowColor = '#a56bff'; ctx.shadowBlur = 16; for (let c = 0; c < 3; c++) { const a = e.t * 1.3 + c * TAU / 3, cx = q.x + Math.cos(a) * 105, cy = q.y + Math.sin(a) * 105; ctx.drawImage(img, cx - pw / 2, cy + 30 - 64, pw, 64); } ctx.restore(); } }); return 1; } },
    till: { cd: 30, go() { const col = PCOL('till'); s.ban = { txt: 'A MORDAÇA SE QUEBRA', t: 1.5, max: 1.5, col, sub: 'CARTA · O LOUCO' }; s.fl = { col, t: .5, max: .5 }; s.shake = .6;
      s.eff.push({ t: 0, life: 6, tk: 0, upd(e, dt) { e.tk -= dt; if (e.tk <= 0) { e.tk = .25; const q = s.p; s.fx.push({ x: q.x, y: q.y, r: 330, life: .4, col: '#ff4d4d', follow: 1 }); each(o => { hurt(o, 24 * D(), '#ff4d4d'); knock(o, Math.atan2(o.y - q.y, o.x - q.x), 80); burnE(o, 20 * D(), 3); }, o => hyp(o.x - q.x, o.y - q.y) < 330 + o.r); } },
        draw(e) { const q = s.p, f = Math.min(1, (6 - e.t) / .5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const k = (e.t * 2 + i / 3) % 1; ring(q.x, q.y, 330 * k, i % 2 ? '#ffffff' : '#ff3030', 10 * (1 - k) + 2, (1 - k) * .8 * f); } ctx.restore(); } }); return 1; } },
    mizi: { cd: 32, go() { const p = s.p, col = PCOL('mizi'), sky = PACC('mizi'); s.eb = []; s.tz = []; s.imm = Math.max(s.imm, 3); s.fl = { col: '#ffffff', t: .6, max: .6 }; s.shake = .7;
      each(e => { hit(e, 90 * D(), '#fff', { crit: false }); knock(e, Math.atan2(e.y - p.y, e.x - p.x), 100); }, e => hyp(e.x - p.x, e.y - p.y) < 330 + e.r);
      s.eff.push({ t: 0, life: .9, draw(e) { const q = s.p, k = e.t / .9, R = ez(k) * 340; ctx.save(); ctx.translate(q.x, q.y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? R * .28 : R, a = -1.57 + i * TAU / 10; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.stroke(); ring(0, 0, R * .5, sky, 4, 1 - k); ctx.restore(); } });
      s.ban = { txt: 'ABENÇOADA PELO PALCO', t: 1.6, max: 1.6, col, sub: 'IMUNE POR 3s' }; return 1; } }
  };
  function tarotTick(dt) {
    const tr = s.tr; if (!tr || !tr.tier) return; const id = ch.id;
    if (id === 'till') { tr.lp -= dt; if (tr.lp <= 0) { tr.lp = 20; s.leap = [.5, .75, 1, 1.25, 2.4][(Math.random() * 5) | 0]; s.pt.push({ x: s.p.x, y: s.p.y - 36, vx: 0, vy: -40, life: 1.2, max: 1.2, col: s.leap > 1.5 ? '#ffe066' : s.leap < 1 ? '#8aa' : '#fff', size: 11, g: 'SALTO ×' + s.leap }); } }
    tr.cd2 -= dt; tr.cd3 -= dt;
    if (tr.tier >= 2 && tr.cd2 <= 0) { if (!s.en.length && id !== 'luka') tr.cd2 = 1.5; else tr.cd2 = T2[id].go() ? T2[id].cd : 2; }
    if (tr.tier >= 3 && tr.cd3 <= 0 && T3[id]) { if (!s.en.length) tr.cd3 = 1.5; else tr.cd3 = T3[id].go() ? T3[id].cd : 3; }
  }

  const PAS = {
    dmg() { s.dmg *= 1.12; }, atk() {}, crit() {}, arm() {}, reg() {}, dshc() {}, cdr() {},
    xpg() { s.xpm *= 1.12; }, vamp() {}, thorn() {}, area() {}, luck() {}, rng() {}, shd() {},
    
    ti_skin() { s.p.max += 25; s.p.hp += 25; }, mi_step() { s.p.spd *= 1.1; },
    heal() { const p = s.p; p.hp = Math.min(p.max, p.hp + p.max * .4); burst(p.x, p.y, '#ff4d6d', 18, 180, .6, 3); s.pt.push({ x: p.x, y: p.y - 34, vx: 0, vy: -45, life: .9, max: .9, col: '#ff6b81', size: 10, g: '+40%' }); }
  };
  for (const k in CHAR_UPS) for (const e of CHAR_UPS[k].ex) if (!PAS[e.id]) PAS[e.id] = () => {};      // os demais exclusivos só somam nível (efeito lido em exMods)
  function levelUp() {
    s.lvl = true;
    const OPTS = [
      { id: 'mic', name: s.cmb ? s.cmb.w.n : ch.weapon, desc: 'Mais projéteis, dano e cadência' },
      { id: 'wave', name: 'Onda de Voz', desc: 'Aura que fere quem chega perto' },
      { id: 'orbit', name: 'Holofotes Orbitais', desc: 'Luzes giram ao seu redor' },
      { id: 'spd', name: 'Pés Leves', desc: '+12% de velocidade' },
      { id: 'hp', name: 'Fôlego', desc: '+25 de vida máxima' },
      { id: 'mag', name: 'Ímã de Notas', desc: 'Atrai notas de longe' },
      // melhorias novas (cada uma sobe até o nível 5)
      { id: 'dmg', name: 'Voz Potente', desc: '+12% de dano em tudo', pa: 1 },
      { id: 'atk', name: 'Ritmo Acelerado', desc: '+10% de velocidade de ataque', pa: 1 },
      { id: 'crit', name: 'Olhar de Estrela', desc: '+5% de chance de crítico', pa: 1 },
      { id: 'arm', name: 'Colete de Palco', desc: '−4% de dano recebido', pa: 1 },
      { id: 'reg', name: 'Fôlego de Camarim', desc: 'Regenera +0,6 de vida por segundo', pa: 1 },
      { id: 'xpg', name: 'Afinação Perfeita', desc: '+12% de XP em todas as notas', pa: 1 },
      { id: 'dshc', name: 'Passo de Dança', desc: 'O dash recarrega 15% mais rápido', pa: 1 },
      { id: 'cdr', name: 'Bis!', desc: '−8% de recarga do especial e da ultimate', pa: 1 },
      { id: 'vamp', name: 'Voz Vampírica', desc: 'Recupera vida ao causar dano (+0,8% por nível)', pa: 1 },
      { id: 'thorn', name: 'Espinhos de Palco', desc: 'Quem te machuca leva uma onda de dano de volta', pa: 1 },
      { id: 'area', name: 'Eco Ampliado', desc: '+10% de alcance da Onda de Voz e dos Holofotes', pa: 1 },
      { id: 'luck', name: 'Sorte de Estrela', desc: '+7% de chance de uma nota valer o dobro', pa: 1 },
      { id: 'rng', name: 'Alcance de Palco', desc: '+12% de alcance dos tiros', pa: 1 },
      { id: 'shd', name: 'Ovação', desc: 'Ganha um escudo de 1 golpe de tempos em tempos', pa: 1 },
      { id: 'heal', name: 'Flor de Cura', desc: 'Recupera 40% da vida agora', heal: 1 }
    ];
    const UPS = CHAR_UPS[ch.id]; if (UPS) UPS.ex.forEach(e => OPTS.push({ ...e, pa: 1, ex: 1 }));       // upgrades exclusivos do personagem
    const lvOf = o => o.pa ? (s.pa[o.id] || 0) : s.w[o.id];
    // só 3 opções por nível, sorteadas entre TODAS as disponíveis (melhorias, carta de tarô e sinergia, que têm um pouco mais de chance)
    const pool = OPTS.filter(o => o.pa ? (s.pa[o.id] || 0) < 5 : !(s.w[o.id] >= MAXLV)).map(o => ({ o: { ...o, lv: o.heal ? undefined : lvOf(o) }, w: (o.heal ? (s.p.hp < s.p.max * .7 ? 1.3 : .5) : 1) * (o.ex ? 2.4 : UPS && UPS.w[o.id] !== undefined ? UPS.w[o.id] : 1) })).filter(q => q.w > 0);   // o estilo do personagem muda o que aparece (Ivan nunca vê alcance de tiro)
    const cmo = comboOffer(), card = cardOffer();
    if (card && Math.random() < .8) pool.push({ o: { id: 'card:' + card.tier, name: card.n, desc: card.d, card }, w: 2 });
    if (cmo) pool.push({ o: { id: 'combo:' + cmo.id, name: cmo.name, desc: cmo.w.n + ' + ' + cmo.u.n, combo: cmo, partner: comboPartner(cmo, ch.id), seen: !cmo.hid || !!(cb.found && cb.found[cmo.id]), replace: !!s.cmb }, w: 2.4 });
    const list = [];
    while (list.length < 3 && pool.length) {
      let r = Math.random() * pool.reduce((a, q) => a + q.w, 0), i = 0; while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
      list.push(pool[i].o); pool.splice(i, 1);
    }
    cb.onLevel(list, id => {
      const p = s.p;
      s.fx.push({ x: p.x, y: p.y, r: 70, life: .45, col: ch.col, follow: 1 }, { x: p.x, y: p.y, r: 130, life: .7, col: '#ffd23f', follow: 1 }); burst(p.x, p.y, '#ffe27a', 26, 260, .8, 3); burst(p.x, p.y, ch.col, 18, 180, .7, 3);
      if (id.startsWith('combo:')) setCombo(COMBOS[id.slice(6)]);
      else if (id.startsWith('card:')) pickCard(list.find(o => o.id === id).card);
      else if (PAS[id]) { PAS[id](); if (id !== 'heal') s.pa[id] = (s.pa[id] || 0) + 1; }
      else if (id in s.w) s.w[id]++;
      else if (id === 'spd') p.spd *= 1.12;
      else if (id === 'hp') { p.max += 25; p.hp += 25; }
      else if (id === 'mag') p.mag++;
      if (map.mod.hpLv) p.max += map.mod.hpLv;      // subir de nível não cura: só aumenta a vida máxima (a vida atual não muda)
      s.lvl = false; last = performance.now();
    });
  }

  // ================= v14: dash, flor de cura, inimigos novos e ataques extras dos chefes =================
  // ---------- flor vermelha brilhante: recupera 50 de vida ----------
  let FLW = null;
  const flowerSprite = () => {
    if (FLW) return FLW;
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    const gl = g.createRadialGradient(48, 48, 4, 48, 48, 46); gl.addColorStop(0, 'rgba(255,60,90,.65)'); gl.addColorStop(.5, 'rgba(255,30,70,.22)'); gl.addColorStop(1, 'rgba(255,30,70,0)');
    g.fillStyle = gl; g.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 6; i++) { g.save(); g.translate(48, 48); g.rotate(i * TAU / 6); const pg = g.createLinearGradient(0, 0, 0, -26); pg.addColorStop(0, '#b0001f'); pg.addColorStop(.6, '#ff2a4d'); pg.addColorStop(1, '#ff8da0');
      g.fillStyle = pg; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, -13, 8.5, 14, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    for (let i = 0; i < 6; i++) { g.save(); g.translate(48, 48); g.rotate(i * TAU / 6 + TAU / 12); g.fillStyle = '#ff5a76'; g.beginPath(); g.ellipse(0, -8, 5.5, 9, 0, 0, TAU); g.fill(); g.restore(); }
    const cg = g.createRadialGradient(48, 48, 1, 48, 48, 8); cg.addColorStop(0, '#fff7c2'); cg.addColorStop(1, '#ffb800'); g.fillStyle = cg; g.beginPath(); g.arc(48, 48, 7, 0, TAU); g.fill();
    return (FLW = c);
  };
  let FBEAM = null, FHALO = null;
  const flowerFx = () => FBEAM ? [FBEAM, FHALO] : (() => {
    FBEAM = document.createElement('canvas'); FBEAM.width = 28; FBEAM.height = 200; let g = FBEAM.getContext('2d'); const bg = g.createLinearGradient(0, 200, 0, 0);
    bg.addColorStop(0, 'rgba(255,70,110,.8)'); bg.addColorStop(.6, 'rgba(255,70,110,.25)'); bg.addColorStop(1, 'rgba(255,70,110,0)'); g.fillStyle = bg; g.fillRect(6, 0, 16, 200);
    const hl = g.createLinearGradient(0, 0, 28, 0); hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(.5, 'rgba(255,255,255,.55)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.globalCompositeOperation = 'destination-in'; g.fillRect(0, 0, 28, 200);
    FHALO = document.createElement('canvas'); FHALO.width = FHALO.height = 220; g = FHALO.getContext('2d'); const gr = g.createRadialGradient(110, 110, 8, 110, 110, 108);
    gr.addColorStop(0, 'rgba(255,100,130,.9)'); gr.addColorStop(.4, 'rgba(255,40,90,.4)'); gr.addColorStop(1, 'rgba(255,40,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 220, 220);
    return [FBEAM, FHALO];
  })();
  function drawFlower(f) {       // flor de cura bem visível: halo pulsante, coluna de luz e anel (sem texto em cima)
    const [beam, halo] = flowerFx(), p = s.p, bob = Math.sin(s.t * 3 + f.ph) * 3, pu = .5 + .5 * Math.sin(s.t * 4.5 + f.ph), need = p.hp < p.max;
    if (f.life < 6 && Math.floor(s.t * 8) % 2) return;
    ctx.save(); ctx.translate(f.x, f.y + bob);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .5 + .35 * pu; const hs = 150 + 45 * pu; ctx.drawImage(halo, -hs / 2, -hs / 2, hs, hs);
    ctx.globalAlpha = (need ? .95 : .55) * (.7 + .3 * pu); ctx.drawImage(beam, -14, -190, 28, 200);
    ctx.globalAlpha = .55; ctx.strokeStyle = '#ff9db0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 30 + pu * 12, 0, TAU); ctx.stroke();
    if (SK) { ctx.globalAlpha = .8; ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const a = s.t * 1.6 + i * TAU / 4 + f.ph; star4(Math.cos(a) * 38, Math.sin(a) * 38 * .8 - 4, 5 + pu * 2, a); ctx.fill(); } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const sc = 1.5 + .1 * Math.sin(s.t * 4 + f.ph); ctx.scale(sc, sc); ctx.drawImage(flowerSprite(), -48, -48);
    ctx.restore();
  }
  function spawnFlower(near) {
    const p = s.p, a = Math.random() * TAU, d = near ? rnd(180, 520) : rnd(300, 1000), f = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, ph: Math.random() * 6, life: 100 };
    clampXY(f, 40); s.rf.push(f);
  }
  function flowersTick(dt) {
    const p = s.p;
    s.rfT -= dt; if (s.rfT <= 0) { s.rfT = rnd(4.5, 7.5); if (s.rf.length < 12) spawnFlower(false); }
    for (const f of s.rf) {
      f.life -= dt;
      if (s.pt.length < 260 && Math.random() < dt * 2.5 && onScr(f, 40)) s.pt.push({ x: f.x + rnd(-14, 14), y: f.y + rnd(-16, 6), vx: 0, vy: -20, life: .8, max: .8, col: '#ff5d73', size: 5, g: '*' });
      if (p.hp < p.max && (f.x - p.x) ** 2 + (f.y - p.y) ** 2 < (p.r + 30) ** 2) {      // só some quando você realmente precisa de vida
        f.got = 1; p.hp = Math.min(p.max, p.hp + 50); burst(f.x, f.y, '#ff4d6d', 16, 170, .55, 3); s.fx.push({ x: f.x, y: f.y, r: 40, life: .3, col: '#ff4d6d' });
        s.pt.push({ x: p.x, y: p.y - 34, vx: 0, vy: -45, life: .9, max: .9, col: '#ff6b81', size: 10, g: '+50' });
      }
    }
    compact(s.rf, f => !f.got && f.life > 0 && (f.x - p.x) ** 2 + (f.y - p.y) ** 2 < 2600 * 2600);
  }
  function drawBossHint() {       // seta na borda da tela apontando o chefe quando ele está fora de vista
    const p = s.p, e = s.bossE; if (!e || e.dead || s.dying > 0) return;
    const dx = e.x - p.x, dy = e.y - p.y, mr = e.r + 20;
    if (Math.abs(dx) < W / 2 + mr && Math.abs(dy) < H / 2 + mr) return;
    const a = Math.atan2(dy, dx), mx = 62, my = Math.sin(a) < 0 ? 160 : 135, k = Math.min((W / 2 - mx) / (Math.abs(Math.cos(a)) || 1e-6), (H / 2 - my) / (Math.abs(Math.sin(a)) || 1e-6));       // margens maiores em cima e embaixo: longe da barra do chefe e dos botões
    const col = e.col || '#ff3b5c', pul = .5 + .5 * Math.sin(s.t * 6), px = W / 2 + Math.cos(a) * k, py = H / 2 + Math.sin(a) * k;
    ctx.save(); ctx.translate(px, py);
    ctx.globalAlpha = .55 + .35 * pul; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 25 + pul * 6, 0, TAU); ctx.stroke();       // halo pulsante
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(10,6,22,.82)'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '900 17px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('☠', 0, 1);       // caveira do chefe
    ctx.rotate(a); ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(46 + pul * 4, 0); ctx.lineTo(28, -13); ctx.lineTo(28, 13); ctx.closePath(); ctx.fill(); ctx.stroke();       // ponta da seta
    ctx.restore();
    const dist = Math.round(hyp(dx, dy) / 10);       // distância em "metros"
    ctx.save(); ctx.font = '800 12px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5;
    ctx.fillText(dist + ' m', px - Math.cos(a) * 40, py - Math.sin(a) * 40 + (Math.sin(a) > 0 ? -2 : 14)); ctx.restore();
  }
  function drawFlowerHint() {       // seta na borda da tela apontando a flor mais próxima quando a vida está baixa
    const p = s.p; if (p.hp / p.max > .9 || !s.rf.length || s.dying > 0) return;
    let best = null, bd = Infinity; for (const f of s.rf) { const d = (f.x - p.x) ** 2 + (f.y - p.y) ** 2; if (d < bd) { bd = d; best = f; } }
    const dx = best.x - p.x, dy = best.y - p.y; if (Math.abs(dx) < W / 2 - 30 && Math.abs(dy) < H / 2 - 30) return;
    const a = Math.atan2(dy, dx), m = 46, k = Math.min((W / 2 - m) / (Math.abs(Math.cos(a)) || 1e-6), (H / 2 - m) / (Math.abs(Math.sin(a)) || 1e-6));
    ctx.save(); ctx.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); ctx.rotate(a); ctx.globalAlpha = .75 + .25 * Math.sin(s.t * 7); ctx.fillStyle = '#ff3b5c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.shadowColor = '#ff3b5c'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-11, -14); ctx.lineTo(-4, 0); ctx.lineTo(-11, 14); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // ---------- dash (Shift) ----------
  function useDash() {
    if (!s || s.over || s.halt || s.lvl || s.dying > 0) return;
    const d = s.dsh, p = s.p; if (d.cd > 0 || d.t > 0) return;
    let dx = (Settings.down('right', keys) ? 1 : 0) - (Settings.down('left', keys) ? 1 : 0), dy = (Settings.down('down', keys) ? 1 : 0) - (Settings.down('up', keys) ? 1 : 0);
    if (touch) { const m0 = hyp(touch.dx, touch.dy); if (m0 > 8) { dx = touch.dx / m0; dy = touch.dy / m0; } }
    let m = hyp(dx, dy); if (!m) { dx = s.face.x; dy = s.face.y; m = hyp(dx, dy) || 1; }      // parado: dash para onde está olhando
    d.dx = dx / m; d.dy = dy / m; d.t = .17; d.cd = 1.5 * (1 - .05 * U('dsh')) * Math.pow(.85, s.pa.dshc || 0); evt('dash'); burst(p.x, p.y, ch.col, 14, 220, .35, 3); s.fx.push({ x: p.x, y: p.y, r: 34, life: .22, col: ch.col });
  }

  // ---------- inimigos novos (valem para todos os palcos; cada palco favorece alguns) ----------
  // espécies nativas: r = raio | hp (base) | spd | dmg | xp
  const NAT = {
    clementis: { r: 14, hp: 34, spd: 46, dmg: 9, xp: 3 },     // Medusa: flutua e solta anéis de pulsos
    blinkgone: { r: 12, hp: 24, spd: 70, dmg: 11, xp: 3 },    // Glitch: some e reaparece perto de você
    blacksorrow: { r: 13, hp: 30, spd: 52, dmg: 10, xp: 3 },  // Lágrima: faz cair gotas sobre você
    ruler: { r: 13, hp: 26, spd: 78, dmg: 9, xp: 3 },         // Mariposa-lua: voa em volta e atira
    cure: { r: 15, hp: 36, spd: 46, dmg: 10, xp: 3 },         // Disco: paira longe e chama pilares de luz
    karma: { r: 12, hp: 24, spd: 92, dmg: 10, xp: 3 },        // Brasa: cometa que deixa fogo no chão
    unknown: { r: 13, hp: 30, spd: 42, dmg: 12, xp: 3 }      // Vigia: mantém distância e dispara um raio
  };
  const KFX = { charger: '#ff4d6d', exploder: '#ff9d2e', splitter: '#b9ff6a', weaver: '#7df9ff', swarm: '#ffd23f', sniper: '#ff2e5c' };
  const KT = { weaver: 25, swarm: 30, charger: 35, exploder: 50, splitter: 60, sniper: 75 };      // segundos em que cada um passa a aparecer
  const MW = { clementis: { weaver: 2.2, splitter: 1.6 }, blinkgone: { charger: 2.2, swarm: 2 }, blacksorrow: { sniper: 2.2, exploder: 1.5 }, ruler: { splitter: 2, charger: 1.4 },
    cure: { exploder: 2.2, weaver: 1.5 }, karma: { exploder: 1.8, charger: 1.8, swarm: 1.2 }, unknown: { sniper: 1.4, weaver: 2.2, swarm: 1.8 } };
  function pickKind() {
    const t = s.t, w = MW[map.id] || {}, D = !!DOCM[map.id], L = [['grunt', D ? Math.max(5, 12 - t / 15) : Math.max(18, 44 - t / 6)]];
    if (t > 20) L.push(['fast', D ? 3 : 12]); if (t > 45) L.push(['tank', D ? 2 : 8]); if (t > 60) L.push(['shooter', D ? 2 : 8]);
    for (const k in KT) if (t > KT[k]) L.push([k, 6 * (w[k] || .7) * (D ? .4 : 1)]);
    if (t > (D ? 2 : 12)) L.push(['native', D ? 60 : 15]);       // a espécie nativa do palco (nos 6 palcos do bestiário ela é a maioria)
    let sum = 0; for (const q of L) sum += q[1];
    let r = Math.random() * sum; for (const q of L) { r -= q[1]; if (r <= 0) return q[0]; }
    return 'grunt';
  }
  function explode(e) {
    const p = s.p, R = 82; burst(e.x, e.y, '#ff9d2e', 24, 260, .55, 4); s.fx.push({ x: e.x, y: e.y, r: R, life: .3, col: '#ff9d2e' }); s.shake = Math.max(s.shake, .15);
    if (vuln() && hyp(p.x - e.x, p.y - e.y) < R + p.r * .5) dmgPlayer(24 + Math.min(14, s.t / 22));
    hurt(e, 1e9, '#ff9d2e');
  }
  // espécie nativa de cada palco: 3 variantes (e.nv 0, 1, 2), cada uma com uma habilidade própria do palco; devolve o multiplicador de movimento (como behave)
  function nativeAI(e, dt, a, sl, d) { try { return nativeAI0(e, dt, a, sl, d); } catch (er) { fail(er); e.cs = 3; return 1; } }
  function nativeAI0(e, dt, a, sl, d) {
    const p = s.p, id = map.id, nv = e.nv || 0, col = TELC[id] || e.col; e.cs = (e.cs === undefined ? rnd(1, 3) : e.cs) - dt;
    const room = s.tz.length < 56;
    if (id === 'clementis') {
      if (nv === 0) {                           // Medusa: anel de 8 pulsos rosa
        if (e.cs <= 0 && d < 520) { e.cs = rnd(3.6, 4.8); ering(e.x, e.y, 8, 120, e.dmg, '#ff9bd6', Math.random(), 6); burst(e.x, e.y, '#ff9bd6', 8, 120, .3, 3); }
        return d < 200 ? 0 : 1;
      }
      if (nv === 1) {                           // Sinapse: descarga em linha de zonas de choque até você
        if (e.cs <= 0 && d < 520 && d > 90 && room) { e.cs = rnd(4.2, 5.4); for (let i = 0; i < 5; i++) tzone(e.x + Math.cos(a) * (60 + i * 66), e.y + Math.sin(a) * (60 + i * 66), 30, .8 + i * .1, e.dmg * 1.4, '#ff9bd6'); burst(e.x, e.y, '#ff9bd6', 10, 160, .3, 3); }
        return d < 240 ? 0 : 1;
      }
      if (e.cs <= 0 && d < 560) { e.cs = rnd(4.4, 5.6); eshotH(e.x, e.y, a, 95, e.dmg, '#ffd1ec', 8, 5.5, 1.1); burst(e.x, e.y, '#ffd1ec', 6, 100, .3, 3); }      // Fascinação: orbe lento que persegue
      return d < 260 ? -.4 : d < 380 ? 0 : 1;
    }
    if (DOCM[id]) return docAI(e, dt, a, sl, d, p, id, nv, col, room);      // os 6 palcos do bestiário: veja docAI
    return 1;
  }
  // ---------- bestiário: inimigos comuns de 6 palcos (3 por palco, escolhidos por e.nv) ----------
  const DOCM = { blacksorrow: 1, ruler: 1, cure: 1, blinkgone: 1, karma: 1, unknown: 1 };
  // multiplicadores por variante (tamanho, vida, velocidade): ordem igual à do bestiário
  const VST = {
    blacksorrow: [{ r: .9, hp: .8, spd: 1.2 }, { r: 1, hp: 1.1, spd: 1 }, { r: 1.1, hp: 1.3, spd: .8 }],
    ruler: [{ r: 1, hp: .9, spd: .9 }, { r: 1.2, hp: 2, spd: .7 }, { r: 1, hp: .9, spd: 1 }],
    cure: [{ r: 1, hp: 1.2, spd: 1.1 }, { r: 1, hp: 1, spd: 1.5 }, { r: .75, hp: .7, spd: 1.6 }],
    blinkgone: [{ r: .85, hp: .7, spd: 1 }, { r: 1.1, hp: 1, spd: .8 }, { r: 1, hp: .9, spd: 1.4 }],
    karma: [{ r: 1, hp: 1, spd: .9 }, { r: 1.1, hp: 1.3, spd: .8 }, { r: 1.3, hp: 1.6, spd: 1.1 }],
    unknown: [{ r: 1, hp: 1, spd: 1.1 }, { r: 1, hp: 1.1, spd: 1 }, { r: 1.2, hp: 1.5, spd: .9 }]
  };
  function nextNv() {       // sacola embaralhada: as 3 variantes do palco nascem alternadas, sem repetir a mesma várias vezes seguidas
    if (!s.nvb || !s.nvb.length) { s.nvb = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [s.nvb[i], s.nvb[j]] = [s.nvb[j], s.nvb[i]]; } }
    return s.nvb.pop();
  }
  function docAI(e, dt, a, sl, d, p, id, nv, col, room) {
    // investida em linha reta com aviso (nwu = aviso, nlun = correndo); devolve true enquanto está ocupado
    const rush = (v, trail, after) => {
      if (e.nlun > 0) { e.nlun -= dt; const m = v * sl * dt; e.x += Math.cos(e.la) * m; e.y += Math.sin(e.la) * m; if (trail) trail(); if (Math.random() < dt * 40) s.pt.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .35, max: .35, col, size: 4, g: '*' }); if (e.nlun <= 0 && after) after(); return true; }
      if (e.nwu > 0) { e.nwu -= dt; if (e.nwu > .2) e.la = a; if (e.nwu <= 0) e.nlun = e.rd; return true; }
      return false;
    };
    const start = (warn, dur, cd) => { e.nwu = warn; e.rd = dur; e.la = a; e.cs = cd; };
    // sumiço: tpOut esconde; tpStep devolve 1 (escondido), 2 (acabou de reaparecer a "dist" de você) ou 0
    const tpOut = (wait, cd) => { e.tp = wait; e.cs = cd; teleOut(e.x, e.y, col, e.r, false); };
    const tpStep = dist => {
      if (!(e.tp > 0)) return 0; e.tp -= dt; if (e.tp > 0) return 1;
      const q = Math.random() * TAU, ox = e.x, oy = e.y; e.x = p.x + Math.cos(q) * dist; e.y = p.y + Math.sin(q) * dist; e.tfx = s.t; teleIn(e.x, e.y, col, e.r, false, ox, oy); return 2;
    };
    const trail = (gap, r, dmg, c) => { e.tr = (e.tr || 0) - dt; if (e.tr <= 0 && s.tz.length < 60) { e.tr = gap; tzone(e.x, e.y, r, .3, dmg, c); } };
    const aim = () => Math.atan2(s.p.y - e.y, s.p.x - e.x);
    let t;
    if (id === 'blacksorrow') {
      if (nv === 0) {                             // Fragmento Estelar: tremida, atira estilhaços; abaixo de 50% de vida fica mais rápido; ao morrer racha em dois menores
        if (e.cs <= 0 && d < 520) { e.cs = rnd(3, 4.2); const n = e.sm ? 2 : 3; for (let i = 0; i < n; i++) eshot(e.x, e.y, a + (i - (n - 1) / 2) * .35, 200, e.dmg, i % 2 ? '#ff4fd8' : '#38e8ff', 5, 3.5); }
        e.x += Math.sin(s.t * 23 + e.ph) * 40 * sl * dt; e.y += Math.cos(s.t * 19 + e.ph) * 40 * sl * dt;
        return e.hp < e.maxhp * .5 ? 1.5 : 1;
      }
      if (nv === 1) {                             // Observador do Vazio: desfaz-se em partículas, reaparece e lança um olhar azul
        if ((t = tpStep(190))) { if (t === 2) { eshot(e.x, e.y, aim(), 270, e.dmg * 1.2, '#7fd6ff', 8, 3.5); burst(e.x, e.y, '#7fd6ff', 8, 120, .3, 3); return 1; } return 0; }
        if (e.cs <= 0 && d > 210 && d < 620) tpOut(.45, rnd(4, 5.5));
        return 1;
      }
      if (e.cs <= 0 && d < 540) { e.cs = rnd(4, 5.2); for (let i = -1; i <= 1; i += 2) eshotH(e.x, e.y, a + i * .5, 85, e.dmg, '#7fd6ff', 7, 5.5, 1.1); burst(e.x, e.y, '#7fd6ff', 6, 90, .3, 3); }      // Parasita Cósmico: esporos azuis que perseguem
      return d < 210 ? 0 : 1;
    }
    if (id === 'ruler') {
      if (nv === 0) {                             // Marionete Real: fios dourados em linha até você; anda aos trancos
        if (e.cs <= 0 && d < 520 && d > 90 && room) { e.cs = rnd(4.2, 5.4); for (let i = 0; i < 4; i++) tzone(e.x + Math.cos(a) * (70 + i * 70), e.y + Math.sin(a) * (70 + i * 70), 26, .7 + i * .12, e.dmg * 1.3, '#ffd86a'); }
        return Math.sin(s.t * 7 + e.ph) > 0 ? 1.7 : .2;
      }
      if (nv === 1) {                             // Guarda Imperial: avisa e crava a lança numa investida curta
        if (rush(520)) return 0;
        if (e.cs <= 0 && d < 320 && d > 90) start(.55, .3, rnd(3.6, 4.8));
        return 1;
      }
      if ((t = tpStep(200))) { if (t === 2) { for (let j = 0; j < 5; j++) eshot(e.x, e.y, aim() + (j - 2) * .2, 190, e.dmg, '#fff3c4', 6, 4); return 1; } return 0; }      // Ilusionista: deixa uma ilusão que explode, reaparece e abre um leque de fitas
      if (e.cs <= 0 && d > 150 && d < 560) { if (room) tzone(e.x, e.y, 60, .9, e.dmg * 1.8, '#ffe9a8'); tpOut(.35, rnd(5, 6.5)); }
      return d < 240 ? -.4 : 1;
    }
    if (id === 'cure') {
      if (nv === 0) { trail(.8, 28, e.dmg * .8, '#6fb3d9'); return 1; }       // Paciente Infectado: deixa poças tóxicas por onde passa
      if (nv === 1) {                             // Enfermeiro Mecânico: investida rápida e, ao parar, três bisturis
        if (rush(620, 0, () => { for (let j = 0; j < 3; j++) eshot(e.x, e.y, aim() + (j - 1) * .25, 330, e.dmg, '#dfe6ee', 5, 2.5); })) return 0;
        if (e.cs <= 0 && d < 360 && d > 90) start(.4, .22, rnd(3, 4));
        return 1;
      }
      if (rush(520)) return 0;                    // Parasita Cirúrgico: salta em cima de você
      if (e.cs <= 0 && d < 300 && d > 70) start(.35, .2, rnd(2.2, 3.2));
      return 1;
    }
    if (id === 'blinkgone') {
      if (nv === 0) {                             // Pixel Corrompido: some e reaparece perto, movimentos bruscos
        if ((t = tpStep(130))) { if (t === 2) { burst(e.x, e.y, '#18ff7a', 8, 110, .3, 3); return 1; } return 0; }
        if (e.cs <= 0 && d > 160 && d < 600) tpOut(.35, rnd(2.8, 4));
        return Math.sin(s.t * 9 + e.ph) > .2 ? 1.3 : .3;
      }
      if (nv === 1) {                             // Drone de Vigilância: mantém distância, trava a mira (lente vermelha) e dispara o raio
        if (e.hold > 0) { e.hold -= dt; return 0; }
        if (e.cs <= 0 && d < 600 && d > 140) { e.cs = rnd(4.5, 6); e.hold = 1.1; beamAttack(e.x, e.y, a, 1, '#ff3b5c', 24, e.dmg * 1.2); }
        return d < 300 ? -.5 : d < 420 ? 0 : 1;
      }
      if (rush(640, 0, () => { if (!e.dd) { e.dd = 1; start(.18, .2, 0); burst(e.x, e.y, '#c06bff', 8, 140, .3, 3); } else { e.dd = 0; e.cs = rnd(3, 4); ering(e.x, e.y, 8, 170, e.dmg, '#ffffff', Math.random(), 5); burst(e.x, e.y, '#ffffff', 12, 200, .35, 4); } })) return 0;      // Dançarino Neon: duas arrancadas rápidas e precisas e o Flash ao parar
      if (e.cs <= 0 && d < 420 && d > 100) start(.35, .25, rnd(3, 4));
      return 1;
    }
    if (id === 'karma') {
      if (nv === 0) { trail(.5, 22, e.dmg * .6, '#8a5a3a'); return 1; }      // Cinzento: marcas de cinzas no chão
      if (nv === 1) {                             // Soldado da Opressão: dois tiros de energia e uma granada incendiária
        if (e.cs <= 0 && d < 560) {
          e.cs = rnd(4, 5); for (let j = 0; j < 2; j++) later(j * .18, () => { if (!e.dead) eshot(e.x, e.y, aim(), 260, e.dmg, '#ff3b3b', 6, 3.5); });
          if (room && Math.random() < .6) tzone(p.x + rnd(-20, 20), p.y + rnd(-20, 20), 52, 1.1, e.dmg * 1.6, '#ff6a2a');
        }
        return d < 240 ? -.4 : d < 360 ? 0 : 1;
      }
      if (rush(470, () => trail(.1, 22, e.dmg * .7, '#ff6a2a'))) return 0;      // Devorador de Chamas: investida deixando fogo no caminho
      if (e.cs <= 0 && d < 420 && d > 110) start(.5, .4, rnd(3.6, 4.8));
      return 1;
    }
    // unknown
    if (nv === 0) {                               // Errante: no Frenesi (abaixo de 50% de vida) as articulações se alongam e ele corre
      if (!e.fr && e.hp < e.maxhp * .5) { e.fr = 1; burst(e.x, e.y, '#ff3b5c', 14, 200, .4, 4); ering(e.x, e.y, 6, 120, e.dmg, '#c04a5a', Math.random(), 6); }
      return e.fr ? 2 : 1;
    }
    if (nv === 1) {                               // Eco Perdido: copia o movimento: deixa uma cópia que explode e reaparece com um anel de tiros
      if ((t = tpStep(180))) { if (t === 2) { ering(e.x, e.y, 5, 150, e.dmg, '#a56bff', Math.random(), 6); return 1; } return 0; }
      if (e.cs <= 0 && d > 150 && d < 560) { if (room) tzone(e.x, e.y, 66, .9, e.dmg * 1.8, '#a56bff'); tpOut(.35, rnd(5, 6.5)); }
      return 1;
    }
    if (e.nwu > 0) { e.nwu -= dt; if (e.nwu > .15) e.la = a; if (e.nwu <= 0) { eshot(e.x, e.y, e.la, 540, e.dmg * 1.3, '#ff3b3b', 8, 2.2); burst(e.x, e.y, '#ff3b3b', 8, 160, .3, 3); if (room) for (let i = 0; i < 3; i++) { const q = i * TAU / 3 + Math.random(); tzone(p.x + Math.cos(q) * 70, p.y + Math.sin(q) * 70, 32, .95, e.dmg * .9, '#9fbf8a'); } } return 0; }      // Caçador de Humanos: mira, lança o arpão rápido e solta dispositivos de captura em volta de você
    if (e.cs <= 0 && d < 560 && d > 150) { e.nwu = .8; e.la = a; e.cs = rnd(4, 5.5); return 0; }
    return d < 260 ? -.5 : d < 380 ? 0 : 1;
  }
  // devolve o multiplicador de movimento (0 = parado, negativo = recua)
  function behave(e, dt, a, sl) {
    const p = s.p, d = hyp(p.x - e.x, p.y - e.y);
    switch (e.kind) {
      case 'charger':        // investida: para, avisa com uma faixa vermelha e dispara em linha reta
        if (e.lun > 0) { e.lun -= dt; const v = 430 * sl * dt; e.x += Math.cos(e.la) * v; e.y += Math.sin(e.la) * v; return 0; }
        if (e.wu > 0) { e.wu -= dt; if (e.wu <= 0) e.lun = .5; return 0; }
        e.cs = (e.cs === undefined ? rnd(1.2, 3) : e.cs) - dt;
        if (e.cs <= 0 && d < 480 && d > 90) { e.wu = .65; e.la = a; e.cs = rnd(3.2, 4.6); return 0; }
        return 1;
      case 'exploder':       // kamikaze: ao chegar perto acende o pavio e explode em área
        if (e.fuse > 0) { e.fuse -= dt; if (e.fuse <= 0) explode(e); return 0; }
        if (d < 54) e.fuse = .6;
        return 1;
      case 'weaver': { const w = Math.sin(s.t * 4.2 + e.ph) * 95 * sl; e.x += -Math.sin(a) * w * dt; e.y += Math.cos(a) * w * dt; return 1; }   // zigue-zague
      case 'native': return nativeAI(e, dt, a, sl, d);
      case 'sniper':         // mantém distância, mira com um laser e dispara um tiro rápido
        if (e.aim > 0) { e.aim -= dt; if (e.aim > .3) e.la = a; if (e.aim <= 0) { eshot(e.x, e.y, e.la, 560, e.dmg, '#ff2e5c', 6, 3); burst(e.x, e.y, '#ff2e5c', 8, 160, .3, 3); } return 0; }
        e.cs = (e.cs === undefined ? rnd(1, 2.5) : e.cs) - dt;
        if (e.cs <= 0 && d < 640 && d > 160) { e.aim = .95; e.la = a; e.cs = rnd(3.4, 4.8); return 0; }
        return d < 300 ? -.8 : d < 440 ? 0 : 1;
    }
    return 1;
  }
  function kindFx(e, r, ang) {       // avisos dos ataques dos tipos especiais (o corpo é desenhado em drawEnemy)
    const k = e.kind, t = s.t, p = s.p;
    ctx.save(); ctx.lineCap = 'round';
    if (k === 'charger') {
      if (e.wu > 0) {        // faixa de aviso da investida: vermelha, piscando, com borda tracejada e setas
        const L = 340, hw = r * .95; ctx.save(); ctx.rotate(e.la);
        ctx.globalAlpha = .2 + .3 * Math.abs(Math.sin(t * 20)); ctx.fillStyle = '#ff1f3d'; ctx.fillRect(0, -hw, L, hw * 2);
        ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.strokeRect(0, -hw, L, hw * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 60; ctx.strokeRect(0, -hw, L, hw * 2); ctx.setLineDash([]);
        ctx.fillStyle = '#fff'; ctx.globalAlpha = .85; for (let i = 0; i < 4; i++) { const x = 50 + i * 75 + (t * 140) % 75; if (x > L - 12) continue; ctx.beginPath(); ctx.moveTo(x, -hw * .5); ctx.lineTo(x + 16, 0); ctx.lineTo(x, hw * .5); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      } else if (e.lun > 0) { ctx.globalAlpha = .7; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { const o = (i - 1) * 8, d1 = r * (1.4 + i * .4), d2 = d1 + 26; ctx.beginPath(); ctx.moveTo(-Math.cos(e.la) * d1 - Math.sin(e.la) * o, -Math.sin(e.la) * d1 + Math.cos(e.la) * o); ctx.lineTo(-Math.cos(e.la) * d2 - Math.sin(e.la) * o, -Math.sin(e.la) * d2 + Math.cos(e.la) * o); ctx.stroke(); } }
    } else if (k === 'exploder') {
      if (e.fuse > 0) {      // pavio aceso: área da explosão em vermelho piscando
        const bl = Math.floor(t * 16) % 2; ctx.globalAlpha = bl ? .34 : .2; ctx.fillStyle = '#ff2a1a'; ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.stroke(); ctx.strokeStyle = bl ? '#fff' : '#ff9d2e'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        const k2 = 1 - Math.max(0, e.fuse) / .6; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 82 * (1 - k2), 0, TAU); ctx.stroke();
      } else if (hyp(p.x - e.x, p.y - e.y) < 190) { ctx.globalAlpha = .4; ctx.strokeStyle = '#ff9d2e'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    } else if (k === 'weaver') {
      ctx.fillStyle = '#7df9ff'; for (let i = 1; i <= 3; i++) { const w = Math.sin(t * 4.2 + e.ph - i * .5); ctx.globalAlpha = .34 / i; ctx.beginPath(); ctx.arc(-Math.cos(ang) * r * 1.2 * i - Math.sin(ang) * w * r * .8, -Math.sin(ang) * r * 1.2 * i + Math.cos(ang) * w * r * .8, r * (1 - i * .16), 0, TAU); ctx.fill(); }
    } else if (k === 'native') {
      if (e.nwu > 0) { const L = 300, hw = r * .9; ctx.save(); ctx.rotate(e.la); ctx.globalAlpha = .2 + .3 * Math.abs(Math.sin(t * 20)); ctx.fillStyle = '#ff1f3d'; ctx.fillRect(0, -hw, L, hw * 2); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.strokeRect(0, -hw, L, hw * 2); ctx.setLineDash([]); ctx.restore(); }
      else if (e.tp > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { ctx.globalAlpha = .6; ctx.fillStyle = i % 2 ? '#fff' : (TELC[map.id] || '#18e0ff'); ctx.fillRect(-r * 1.3 + Math.sin(t * 60 + i * 3) * r * .6, -r * 1.2 + i * r * .5, r * 2.6, r * .22); } ctx.restore(); ctx.globalAlpha = .5 + .5 * Math.sin(t * 40); ctx.strokeStyle = '#18e0ff'; ctx.lineWidth = 3; ctx.strokeRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8); }          // Glitch: prestes a sumir
      else if (e.hold > 0) { ctx.globalAlpha = .85; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * (1.6 + .3 * Math.sin(t * 14)), 0, TAU); ctx.stroke(); }   // Vigia: carregando o raio
    } else if (k === 'sniper') {
      if (e.aim > 0) {       // laser de mira: fino no começo, grosso e branco quando vai disparar; mira também aparece em você
        const k2 = 1 - e.aim / .95, w = 2 + 5 * k2, L = 760, cx = Math.cos(e.la) * L, cy = Math.sin(e.la) * L;
        ctx.globalAlpha = .35 + .4 * k2; ctx.strokeStyle = '#05050f'; ctx.lineWidth = w + 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.globalAlpha = .55 + .45 * k2; ctx.strokeStyle = k2 > .7 ? '#fff' : '#ff2e5c'; ctx.lineWidth = w; ctx.shadowColor = '#ff2e5c'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cx, cy); ctx.stroke(); ctx.shadowBlur = 0;
        const px = p.x - e.x, py = p.y - e.y, rr = 26 - 10 * k2; ctx.globalAlpha = .9; ctx.strokeStyle = '#ff2e5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.moveTo(px - rr - 8, py); ctx.lineTo(px - rr + 6, py); ctx.moveTo(px + rr - 6, py); ctx.lineTo(px + rr + 8, py); ctx.moveTo(px, py - rr - 8); ctx.lineTo(px, py - rr + 6); ctx.moveTo(px, py + rr - 6); ctx.lineTo(px, py + rr + 8); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- chefes: ataques extras (somam-se aos ataques próprios de cada chefe) ----------
  function eshotH(x, y, a, v, dmg, col, r, life, hm) { if (s.eb.length < 420) s.eb.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, sp: v, hm, dmg: dmg * (s.bm || 1), col, r, life, st: AFX.pick('hom', v, r) }); }
  const BXT = { clementis: ['homing', 'siege'], clementis_b: ['cross', 'summon'], clementis_c: ['charge', 'rain'], blinkgone: ['rain', 'homing'], blinkgone_b: ['siege', 'charge'], blinkgone_c: ['cross', 'siege'],
    blacksorrow: ['cross', 'homing'], blacksorrow_b: ['summon', 'rain'], blacksorrow_c: ['homing', 'charge'], ruler: ['siege', 'rain'], ruler_b: ['charge', 'homing'], ruler_c: ['cross', 'summon'],
    cure: ['charge', 'siege'], cure_b: ['homing', 'rain'], cure_c: ['summon', 'cross'], karma: ['rain', 'charge'], karma_b: ['homing', 'cross'], karma_c: ['siege', 'summon'],
    unknown: ['cross', 'charge'], unknown_b: ['siege', 'homing'], unknown_c: ['rain', 'summon'] };
  // kit de chefões (js/bosses.js): visual e ataques próprios de cada um dos 21; criado na primeira vez que um chefe aparece
  let KIT = null;
  const LMB = AlienLimbs.make({ ctx, TAU });      // v42: tentáculos, chifres e fitas orgânicos
  const AFX = AttackFx.make({ ctx, TAU, S: () => s, theme: () => (typeof map !== 'undefined' && map ? map.id : ''), burst });      // v41: visual próprio para cada tipo de ataque inimigo
  const kit = () => KIT || (KIT = BossArt(BossKit2(BossKit({ ctx, TAU, hyp, rnd, ang2, wrapA, S: () => s, W: () => W, H: () => H, burst, ering, tzone, eshotH, minion, later, beamAttack, shockRing, dmgPlayer, vuln, GS: c => GS(c), lowfx: () => ema > 24 }))));
  function bossAI(e, dt) {
    s.bm = (1.18 + s.nb * .14 + Math.min(.35, s.t / 900)) * .82;       // −18% no dano dos ataques dos chefes
    const fn = kit().ai[e.bid]; let r = 1; try { r = fn ? fn(e, dt) : bossAI0(e, dt); } catch (er) { fail(er); r = 1; } s.bm = 1; return r;
  }
  function bossAI0(e, dt) {
    const p = s.p, B = e.b, f = e.hp / e.maxhp, col = e.col, X = B.x || (B.x = { cross: 5, homing: 4, siege: 6, summon: 9, charge: 8, rain: 6, nova: 7, cr: 0, crt: 0, ca: Math.random() * 6, ch: null });
    const rate = (f < .3 ? 1.9 : f < .6 ? 1.5 : f < .85 ? 1.15 : 1.05) * (f < .2 ? 1.25 : 1), dm = 1;
    const xt = (k, every) => { X[k] -= dt * rate; if (X[k] <= 0) { X[k] = every; return true; } return false; };
    const phz = f < .33 ? 3 : f < .66 ? 2 : 1;
    if (phz > (B.phz || 1)) {       // mudança de fase: o chefe se enfurece, solta um anel e chama reforços
      B.phz = phz; s.ban = { txt: phz === 2 ? 'O CHEFE SE ENFURECE' : 'FÚRIA FINAL', t: 1.7, max: 1.7, col, sub: e.def.name.toUpperCase() + '  ·  FASE ' + phz };
      s.fl = { col, t: .4, max: .4 }; s.shake = Math.max(s.shake, .5); ering(e.x, e.y, phz === 2 ? 20 : 30, 190, 12, '#ffffff', Math.random()); s.fx.push({ x: e.x, y: e.y, r: 170, life: .5, col: '#fff' });
      const ks = ['charger', 'exploder', 'weaver', 'splitter', 'sniper']; for (let i = 0; i < (phz === 2 ? 3 : 5); i++) minion(ks[(Math.random() * ks.length) | 0], e.x + rnd(-110, 110), e.y + rnd(-110, 110));
    }
    // investida: o chefe para, mostra a faixa de aviso e dispara em linha reta deixando fogo no chão
    if (X.ch) {
      const c = X.ch; c.t += dt;
      if (c.t < .85) return 0;
      if (c.t < 1.35) { e.x += Math.cos(c.a) * 620 * dt; e.y += Math.sin(c.a) * 620 * dt; c.z -= dt; if (c.z <= 0) { c.z = .1; tzone(e.x, e.y, 34, .5, 12 * dm, col); } return 0; }
      X.ch = null;
    }
    const base = bossBase(e, dt); if (base === 0) return 0;
    const list = BXT[e.bid] || ['cross', 'homing'], on = k => list.includes(k) || (k === 'rain' && f < .3);
    const act = k => on(k) && (k === list[0] || f < .8 || k === 'rain');       // o 2º ataque extra entra quando o chefe cai abaixo de 80% da vida
    if (act('cross')) {       // cata-vento: quatro braços de tiros girando
      if (X.cr > 0) { X.cr -= dt; X.crt -= dt; if (X.crt <= 0) { X.crt = .1; X.ca += .3; for (let i = 0; i < 4; i++) eshot(e.x, e.y, X.ca + i * TAU / 4, 175, 9 * dm, col, 6); } }
      else if (xt('cross', 8)) { X.cr = f < .5 ? 2.2 : 1.6; X.crt = 0; }
    }
    if (act('homing') && xt('homing', 6.5)) { const n = 2 + (f < .5 ? 1 : 0) + (s.nb >= 2 ? 1 : 0), a0 = ang2(e, p); for (let i = 0; i < n; i++) eshotH(e.x, e.y, a0 + (i - (n - 1) / 2) * .55, 140, 12 * dm, '#ff9bd0', 9, 5.5, 1.6); }
    if (act('siege') && xt('siege', 8.5)) {       // cerco: zona sob você + anel de zonas com uma única brecha
      const gap = Math.floor(Math.random() * 6), a0 = Math.random() * TAU; tzone(p.x, p.y, 70, 1.25, 22 * dm, col);
      for (let i = 0; i < 6; i++) if (i !== gap) tzone(p.x + Math.cos(a0 + i * TAU / 6) * 150, p.y + Math.sin(a0 + i * TAU / 6) * 150, 58, 1.25, 22 * dm, col);
    }
    if (act('summon') && xt('summon', 11) && s.en.length < 230) {       // invoca inimigos novos
      const ks = ['charger', 'exploder', 'weaver', 'splitter'], n = f < .5 ? 3 : 2;
      for (let i = 0; i < n; i++) minion(ks[(Math.random() * ks.length) | 0], e.x + rnd(-90, 90), e.y + rnd(-90, 90));
      burst(e.x, e.y, col, 22, 240, .6, 4);
    }
    if (act('charge') && xt('charge', 9.5) && hyp(e.x - p.x, e.y - p.y) > 140) {
      const c = X.ch = { t: 0, a: ang2(e, p), z: 0 };
      s.eff.push({ t: 0, life: .85, draw(q) { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(c.a); ctx.globalAlpha = .2 + .3 * Math.abs(Math.sin(q.t * 20)); ctx.fillStyle = '#ff1f3d'; ctx.fillRect(0, -e.r * .8, 420, e.r * 1.6); ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.strokeRect(0, -e.r * .8, 420, e.r * 1.6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -q.t * 60; ctx.strokeRect(0, -e.r * .8, 420, e.r * 1.6); ctx.restore(); } });
      return 0;
    }
    if (act('rain') && xt('rain', 8)) {       // muralha de tiros vinda de um dos lados, com uma brecha
      const dir = ang2(e, p) + (Math.random() < .5 ? 1 : -1) * Math.PI / 2, gap = Math.floor(Math.random() * 11) - 5, px = -Math.sin(dir), py = Math.cos(dir), cx0 = p.x - Math.cos(dir) * 520, cy0 = p.y - Math.sin(dir) * 520;
      for (let i = -7; i <= 7; i++) if (Math.abs(i - gap) > 1) eshot(cx0 + px * i * 54, cy0 + py * i * 54, dir, 200, 10 * dm, col, 7, 5.5);
    }
    if (f < .5 && xt('nova', 8)) {       // nova final: dois anéis seguidos
      ering(e.x, e.y, 22, 170, 10 * dm, '#ffffff', Math.random()); s.shake = Math.max(s.shake, .2);
      later(.35, () => { if (s.bossE === e) ering(e.x, e.y, 22, 215, 10 * dm, col, Math.random()); });
    }
    // ---------- v15: ataques novos, liberados conforme a vida cai (cada chefe tem dois diferentes) ----------
    const Y = B.y || (B.y = { laser: 6, meteor: 5, orbit: 8, wave: 7, mines: 9, spiral: 6, pincer: 8, blink: 8, sp: 0, spt: 0, sa: Math.random() * 6, orb: null, tp: null });
    const yt = (k, every) => { Y[k] -= dt * rate; if (Y[k] <= 0) { Y[k] = every; return true; } return false; };
    const A2 = BX2[e.bid] || [], act2 = k => (A2[0] === k && f < .72) || (A2[1] === k && f < .42);
    if (act2('laser') && yt('laser', 8.5)) { const n = f < .42 ? 3 : 2, a0 = ang2(e, p); for (let i = 0; i < n; i++) beamAttack(e.x, e.y, a0 + (i - (n - 1) / 2) * .6, 1.05, col); }
    if (act2('meteor') && yt('meteor', 8)) { const n = f < .42 ? 10 : 7; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = i ? rnd(40, 280) : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 52, .7 + i * .15, 22, col, true); } }
    if (act2('orbit')) {
      if (Y.orb) { const o = Y.orb; o.t += dt; const n = o.n, Rr = e.r * 2.3;
        for (let i = 0; i < n; i++) { const a = o.a + o.t * 3.2 + i * TAU / n, ox = e.x + Math.cos(a) * Rr, oy = e.y + Math.sin(a) * Rr; if (o.t < 2.1 && vuln() && hyp(ox - p.x, oy - p.y) < 14 + p.r) dmgPlayer(14 * (s.bm || 1)); }
        if (o.t >= 2.1) { for (let i = 0; i < n; i++) { const a = o.a + o.t * 3.2 + i * TAU / n, ox = e.x + Math.cos(a) * Rr, oy = e.y + Math.sin(a) * Rr; eshotH(ox, oy, Math.atan2(p.y - oy, p.x - ox), 250, 13, '#ffffff', 10, 4.5, f < .42 ? 1.1 : .6); } s.shake = Math.max(s.shake, .2); Y.orb = null; }
      } else if (yt('orbit', 11)) { Y.orb = { t: 0, n: f < .42 ? 8 : 6, a: Math.random() * TAU }; s.eff.push({ t: 0, life: 2.1, draw() { const o = Y.orb; if (!o) return; for (let i = 0; i < o.n; i++) { const a = o.a + o.t * 3.2 + i * TAU / o.n, ox = e.x + Math.cos(a) * e.r * 2.3, oy = e.y + Math.sin(a) * e.r * 2.3; ctx.save(); ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.arc(ox, oy, 17, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ox, oy, 13, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff2e5c'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ox, oy, 6, 0, TAU); ctx.fill(); ctx.restore(); } } }); }
    }
    if (act2('wave') && yt('wave', 9)) { shockRing(e.x, e.y, col, e.r * .8); if (f < .42) later(.75, () => shockRing(e.x, e.y, '#ffffff', e.r * .8)); }
    if (act2('mines') && yt('mines', 10.5)) { const n = f < .42 ? 11 : 8; for (let i = 0; i < n; i++) { const a = i * TAU / n + rnd(-.25, .25), d = rnd(110, 330); tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 44, 1.8 + (i % 3) * .16, 26, '#ffcc33'); } }
    if (act2('spiral')) { if (Y.sp > 0) { Y.sp -= dt; Y.spt -= dt; if (Y.spt <= 0) { Y.spt = .075; Y.sa += .22; const arms = f < .42 ? 4 : 2; for (let i = 0; i < arms; i++) eshot(e.x, e.y, Y.sa + i * TAU / arms, 165, 9, col, 6); } } else if (yt('spiral', 10)) { Y.sp = 2.6; Y.spt = 0; } }
    if (act2('pincer') && yt('pincer', 9.5)) {       // duas muralhas de tiros vindo de lados opostos; a brecha das duas fica na mesma faixa
      const dir = ang2(e, p) + Math.PI / 2, gap = Math.floor(Math.random() * 7) - 3;
      for (const d of [dir, dir + Math.PI]) { const px = -Math.sin(d), py = Math.cos(d), cx0 = p.x - Math.cos(d) * 540, cy0 = p.y - Math.sin(d) * 540; for (let i = -7; i <= 7; i++) if (Math.abs(i - gap) > 1) eshot(cx0 + px * i * 54, cy0 + py * i * 54, d, 205, 10, col, 7, 6); }
    }
    if (act2('blink')) {
      if (Y.tp) { Y.tp.t -= dt; if (Y.tp.t <= 0) { e.x = Y.tp.x; e.y = Y.tp.y; ering(e.x, e.y, 18, 195, 11, col, Math.random()); const a0 = ang2(e, p); for (let i = -2; i <= 2; i++) eshot(e.x, e.y, a0 + i * .2, 250, 11, '#ffffff', 7); burst(e.x, e.y, col, 30, 280, .6, 4); s.shake = Math.max(s.shake, .25); Y.tp = null; } else return 0; }
      else if (yt('blink', 10)) { const a = Math.random() * TAU, tx = p.x + Math.cos(a) * 200, ty = p.y + Math.sin(a) * 200; tzone(tx, ty, 92, .9, 24, col); Y.tp = { x: tx, y: ty, t: .9 }; }
    }
    return base;
  }
  // quais ataques novos cada chefe ganha: o 1º abaixo de 72% da vida, o 2º abaixo de 42%
  const BX2 = { clementis: ['meteor', 'wave'], clementis_b: ['spiral', 'mines'], clementis_c: ['laser', 'orbit'], blinkgone: ['blink', 'laser'], blinkgone_b: ['pincer', 'wave'], blinkgone_c: ['spiral', 'blink'],
    blacksorrow: ['orbit', 'meteor'], blacksorrow_b: ['wave', 'pincer'], blacksorrow_c: ['mines', 'laser'], ruler: ['meteor', 'spiral'], ruler_b: ['wave', 'mines'], ruler_c: ['laser', 'pincer'],
    cure: ['orbit', 'mines'], cure_b: ['meteor', 'pincer'], cure_c: ['spiral', 'wave'], karma: ['laser', 'mines'], karma_b: ['orbit', 'pincer'], karma_c: ['wave', 'blink'],
    unknown: ['spiral', 'orbit'], unknown_b: ['laser', 'meteor'], unknown_c: ['pincer', 'blink'] };
  // feixe de luz: aviso vermelho (1s) e depois um raio que machuca quem estiver na linha
  function beamAttack(ox, oy, a, delay, col, w = 46, dmg = 24) {
    const bm = s.bm || 1, L = 1500, ca = Math.cos(a), sa = Math.sin(a);
    s.eff.push({ t: 0, life: delay + .5,
      upd(q) { if (q.t < delay) return; const p = s.p, dx = p.x - ox, dy = p.y - oy;
        if (!q.on) { q.on = 1; s.shake = Math.max(s.shake, .22); burst(ox + ca * 70, oy + sa * 70, col, 14, 280, .4, 3); }
        if (vuln() && dx * ca + dy * sa > 0 && Math.abs(-dx * sa + dy * ca) < w / 2 + p.r * .5) dmgPlayer(dmg * bm); },
      draw(q) { ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
        if (q.t < delay) { const k = q.t / delay; ctx.globalAlpha = .16 + .24 * k; ctx.fillStyle = '#ff1f3d'; ctx.fillRect(0, -w / 2, L, w);
          ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.strokeRect(0, -w / 2, L, w); ctx.strokeStyle = k > .7 && Math.floor(q.t * 24) % 2 ? '#fff' : '#ff2e4a'; ctx.lineWidth = 2.5; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -q.t * 80; ctx.strokeRect(0, -w / 2, L, w); ctx.setLineDash([]); }
        else { const k = (q.t - delay) / .5, ww = w * (1 - k * .55); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.fillStyle = col; ctx.fillRect(0, -ww * .9, L, ww * 1.8); ctx.fillStyle = '#fff'; ctx.fillRect(0, -ww * .38, L, ww * .76); AFX.beam(ww, L, q.t, col); }
        ctx.restore(); } });
  }
  // onda de choque: anel que se expande; só machuca na faixa do anel (o dash atravessa sem dano)
  function shockRing(x, y, col, r0, dmg = 20) {
    const bm = s.bm || 1;
    s.eff.push({ t: 0, life: 2.7, hit: 0,
      upd(q) { const R = r0 + q.t * 215, p = s.p; if (!q.hit && vuln() && Math.abs(hyp(p.x - x, p.y - y) - R) < 13 + p.r * .5) { q.hit = 1; dmgPlayer(dmg * bm); } },
      draw(q) { const R = r0 + q.t * 215, a = Math.min(1, (q.life - q.t) / .6); AFX.shockRing(x, y, R, a, col, q.t); } });
  }

  // ================= v5: inimigos mais fortes, chefes, sinergias, aparição de personagem e HUD =================
  const later = (delay, fn) => { if (delay <= 0) fn(); else { const bm = s.bm || 1; s.eff.push({ t: -delay, life: .02, upd(e) { if (!e.d) { e.d = 1; const o = s.bm; s.bm = bm; fn(); s.bm = o; } }, draw() {} }); } };

  // ---------- inimigos ----------
  const kScale = () => 1 + s.t / 60 + (s.t / 260) ** 2;
  const typeOf = (kind, k) => ({
    grunt: { kind, r: 13, hp: 22 * k, spd: 60, dmg: 10, col: map.al[0], xp: 1 },
    fast: { kind, r: 10, hp: 12 * k, spd: 118, dmg: 8, col: map.al[1], xp: 2 },
    tank: { kind, r: 22, hp: 85 * k, spd: 42, dmg: 18, col: map.al[2], xp: 9, arm: .3 },
    shooter: { kind, r: 12, hp: 20 * k, spd: 52, dmg: 9, col: map.al[3], xp: 3, shoot: 2 + Math.random() },
    // v14: tipos novos (nk = comportamento próprio em behave(); skin = forma base usada pelo desenho de cada palco)
    charger: { kind, nk: 1, skin: 'tank', r: 15, hp: 34 * k, spd: 68, dmg: 15, col: map.al[2], xp: 6, arm: .1 },
    exploder: { kind, nk: 1, skin: 'grunt', r: 12, hp: 16 * k, spd: 96, dmg: 3, col: map.al[3], xp: 3 },
    splitter: { kind, nk: 1, skin: 'tank', r: 18, hp: 60 * k, spd: 54, dmg: 12, col: map.al[1], xp: 8 },
    weaver: { kind, nk: 1, skin: 'fast', r: 11, hp: 15 * k, spd: 100, dmg: 8, col: map.al[0], xp: 3 },
    swarm: { kind, nk: 1, skin: 'fast', r: 8, hp: 7 * k, spd: 108, dmg: 5, col: map.al[1], xp: 1 },
    sniper: { kind, nk: 1, skin: 'shooter', r: 12, hp: 26 * k, spd: 40, dmg: 17, col: map.al[3], xp: 6 },
    // espécie nativa: cada palco tem a sua, com corpo e ataque próprios (veja NAT e nativeAI)
    native: (n => { const nv = nextNv(), v = (VST[map.id] || [])[nv] || { r: 1, hp: 1, spd: 1 }; return { kind, nk: 1, skin: 'grunt', r: n.r * v.r * (DOCM[map.id] ? 1.3 : 1), hp: n.hp * k * v.hp, spd: n.spd * v.spd, dmg: n.dmg, col: map.al[0], xp: Math.round(n.xp * 2.2), nv }; })(NAT[map.id] || NAT.unknown)
  })[kind];
  function addEnemy(type, x, y) {
    type.spd *= s.enm; type.hp *= s.hpm; type.xp = Math.max(1, Math.round(type.xp * (1 + s.t / 240)));      // quanto mais tempo, mais forte e mais XP
    x = Math.max(-ARENA + GAP + 24, Math.min(ARENA - GAP - 24, x)); y = Math.max(-ARENA + GAP + 24, Math.min(ARENA - GAP - 24, y));
    const e = { x, y, ...type, maxhp: type.hp, hitCd: 0, flash: 0, ph: Math.random() * 6, sl: 0, slf: .3, stun: 0, frz: 0, conf: 0, chm: 0, psn: 0, brn: 0 }; s.en.push(e); return e;
  }
  const STRONG = ['tank', 'charger', 'splitter', 'sniper', 'native', 'tank'];      // inimigos fortes: os únicos que surgem junto do chefe
  // Ponto SEMPRE fora da tela: fica num retângulo logo além da borda visível (a câmera é centrada no jogador) e dentro da arena.
  // Antes era um círculo ao redor do jogador; perto da borda da arena o ponto saía do palco e era empurrado de volta para dentro, aparecendo na tela.
  function offscreenPos(extra = 90) {
    const p = s.p, hx = W / 2 + extra, hy = H / 2 + extra, lim = ARENA - GAP - 40, per = 4 * (hx + hy);
    for (let i = 0; i < 24; i++) {
      let u = Math.random() * per, x, y;
      if (u < 2 * hx) { x = -hx + u; y = -hy; } else if ((u -= 2 * hx) < 2 * hy) { x = hx; y = -hy + u; } else if ((u -= 2 * hy) < 2 * hx) { x = hx - u; y = hy; } else { u -= 2 * hx; x = -hx; y = hy - u; }
      x += p.x; y += p.y; if (Math.abs(x) < lim && Math.abs(y) < lim) return { x, y };
    }
    // nenhum ponto válido (arena menor que a tela): usa o lado mais distante do jogador
    const o = { x: p.x + (p.x > 0 ? -hx : hx), y: p.y }; clampXY(o, 40); return o;
  }
  const spawnPos = () => offscreenPos(90);
  function spawnEnemy(strong) {
    if (s.en.length >= (s.bossE ? 24 : MAXEN)) return;
    const t = s.t, kind = strong ? STRONG[(Math.random() * STRONG.length) | 0] : pickKind(), { x, y } = spawnPos();
    if (kind === 'swarm') { const n = Math.min(5 + Math.min(5, Math.floor(t / 60)), MAXEN - s.en.length); for (let i = 0; i < n; i++) addEnemy(typeOf('swarm', kScale()), x + rnd(-45, 45), y + rnd(-45, 45)); return; }      // enxame: vários pequenos juntos
    let ty = typeOf(kind, kScale());
    if (strong ? Math.random() < .35 : (t > 100 && Math.random() < Math.min(.12, (t - 100) / 1500))) ty = { ...ty, el: 1, arm: (ty.arm || 0) + .2, r: ty.r * 1.3, hp: ty.hp * 2.6, dmg: ty.dmg * 1.3, xp: ty.xp * 4 + 8 };
    addEnemy(ty, x, y);
  }
  const minion = (kind, x, y) => { if (s.en.length < (s.bossE ? 30 : MAXEN)) addEnemy(typeOf(kind, kScale()), x, y); };

  // ---------- projéteis e zonas de perigo dos inimigos ----------
  function eshot(x, y, a, v, dmg, col, r = 7, life = 5, kind = 'shot') { if (s.eb.length < 420) s.eb.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: dmg * (s.bm || 1), col, r, life, st: AFX.pick(kind, v, r) }); }
  function ering(x, y, n, v, dmg, col, off = 0, r = 7) { for (let i = 0; i < n; i++) eshot(x, y, off + i * TAU / n, v, dmg, col, r, 5, 'ring'); }
  const tzone = (x, y, r, delay, dmg, col, pillar) => s.tz.push({ x, y, r, t: 0, delay, dmg: dmg * (s.bm || 1), col, pillar, done: 0 });

  // ---------- chefes (um por palco) ----------
  function spawnBoss() {
    const B = map.bosses[s.nb % map.bosses.length], p = s.p, hp = (1900 + s.t * 13) * (1 + s.nb * .45) * s.hpm;
    const bp = offscreenPos((B.r || 58) + 80);
    const e = { x: bp.x, y: bp.y, kind: 'boss', boss: true, bid: B.id, def: B, r: B.r || 58, hp, maxhp: hp, spd: 50 * s.enm * (B.spd || 1), dmg: 28, col: B.col, xp: 0, hitCd: 0, flash: 0, ph: 0, arm: .3, sl: 0, slf: .3, stun: 0, frz: 0, conf: 0, chm: 0, psn: 0, brn: 0,
      b: { t: 0, a: Math.random() * 6, c1: 2.2, c2: 5, c3: 7, c4: 1, c5: 3, sp: 0, cyc: 0, pull: 0, tp: null, dash: null, sum: 0, beat: 0, ba: Math.random() * 6, zap: null, sq: null } };
    s.en.push(e); s.bossE = e; s.bossAt = Infinity; s.warn = 2.6; s.shake = .6; s.fl = { col: B.col, t: .7, max: .7 };
    s.ban = { txt: B.name.toUpperCase(), t: 2.4, max: 2.4, col: B.col, sub: 'CHEFE DO PALCO  ·  ' + B.sub.toUpperCase() };
  }
  function bossDown(e) {
    const p = s.p; s.bossE = null; s.nb++; s.eb = []; s.tz = []; s.bonus += 25 + s.nb * 10; s.bk.push(map.id); s.bossAt = s.t + 100;
    p.hp = Math.min(p.max, p.hp + p.max * .3);
    s.ban = null;
    const bigXp = Math.ceil(p.next * 4 / (s.xpm || 1)), nN = 14;       // chuva de notas gigantes: dá uns 2-3 níveis de uma vez e voa até você
    for (let i = 0; i < nN; i++) dropGem(e.x + (Math.random() - .5) * 160, e.y + (Math.random() - .5) * 160, Math.max(12, Math.ceil(bigXp / nN)), true);
    s.shake = .8; s.fl = { col: '#ffffff', t: .5, max: .5 };
    s.ban = { txt: 'CHEFE DERROTADO', t: 2.4, max: 2.4, col: e.def.col, sub: e.def.name.toUpperCase() };
    for (let i = 0; i < 4; i++) s.fx.push({ x: e.x, y: e.y, r: 80 + i * 90, life: .5 + i * .25, col: i % 2 ? '#fff' : e.col });
    if (cb.onBoss) cb.onBoss(map.id);
    evt('boss', { idx: map.bosses.indexOf(e.def) });
    if (!s.inf && !s.test && s.nb >= 3) {       // os 3 chefões do palco caíram: a partida termina em vitória
      s.winT = 3.6; s.bonus += 100; s.spawn = Infinity; s.bossAt = Infinity; s.rfT = Infinity; s.gems = []; s.freeze = 4; s.shake = 1;
      s.ban = { txt: 'VITÓRIA', t: 3.4, max: 3.4, col: '#ffd23f', sub: 'OS 3 CHEFÕES DE ' + map.name.toUpperCase() + ' CAÍRAM' };
      for (let i = 0; i < 6; i++) s.fx.push({ x: s.p.x, y: s.p.y, r: 100 + i * 120, life: .8 + i * .3, col: i % 2 ? '#ffd23f' : '#fff' });
    }
  }
  // devolve o multiplicador de movimento (0 = parado); cada palco tem o seu chefe com ataques próprios
  function bossBase(e, dt) {
    const p = s.p, B = e.b, f = e.hp / e.maxhp, rate = f < .3 ? 1.9 : f < .6 ? 1.5 : f < .85 ? 1.15 : 1.05, col = e.col;
    const tick = (k, every) => { B[k] -= dt * rate; if (B[k] <= 0) { B[k] = every; return true; } return false; };
    B.t += dt;
    switch (e.bid) {
      case 'clementis':
        if (tick('c1', 3.2)) { B.a += .35; ering(e.x, e.y, f < .6 ? 18 : 14, 170, 11, col, B.a); }
        if (tick('c2', 7)) { const n = f < .6 ? 4 : 3; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = i ? 60 + Math.random() * 120 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 72, 1.1, 24, col); } }
        if (f < .5 && !B.sum) { B.sum = 1; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; minion('fast', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90); } burst(e.x, e.y, col, 30, 260, .7, 4); }
        break;
      case 'blinkgone':
        if (tick('c1', 1.8)) { const a = ang2(e, p), n = f < .6 ? 5 : 3; for (let i = 0; i < n; i++) eshot(e.x, e.y, a + (i - (n - 1) / 2) * .28, 235, 11, col, 7); }
        if (!B.tp && tick('c2', 5)) { const a = Math.random() * TAU, tx = p.x + Math.cos(a) * 150, ty = p.y + Math.sin(a) * 150; tzone(tx, ty, 95, .9, 26, col); B.tp = { x: tx, y: ty, t: .9 }; }
        if (B.tp) { B.tp.t -= dt; if (B.tp.t <= 0) { e.x = B.tp.x; e.y = B.tp.y; ering(e.x, e.y, 16, 200, 11, col, Math.random()); burst(e.x, e.y, col, 30, 280, .6, 4); s.shake = Math.max(s.shake, .2); B.tp = null; } return 0; }
        break;
      case 'blacksorrow': {
        if (tick('c1', 3)) eshot(e.x, e.y, ang2(e, p), 150, 14, '#ffffff', 12, 6);
        if (B.pull <= 0 && tick('c2', 6.5)) B.pull = 1.5;
        if (B.pull > 0) { B.pull -= dt; const d = hyp(e.x - p.x, e.y - p.y) || 1; if (d > 90) { p.x += (e.x - p.x) / d * 150 * dt; p.y += (e.y - p.y) / d * 150 * dt; } if (B.pull <= 0) { ering(e.x, e.y, f < .6 ? 26 : 20, 190, 12, '#ffffff', Math.random()); s.shake = Math.max(s.shake, .25); } return .35; }
        for (let i = 0; i < 4; i++) { const a = s.t * 1.1 + i * TAU / 4, bx = e.x + Math.cos(a) * e.r * 1.95, by = e.y + Math.sin(a) * e.r * 1.95; if (vuln() && hyp(bx - p.x, by - p.y) < 20 + p.r) dmgPlayer(12); }
        break; }
      case 'ruler':
        if (B.dash) { const d = B.dash; d.t += dt; if (d.t < .8) { d.a = ang2(e, p); return 0; } if (d.t < 1.3) { e.x += Math.cos(d.a) * 560 * dt; e.y += Math.sin(d.a) * 560 * dt; return 0; } B.dash = null; }
        B.cyc += dt; if (B.cyc % 5.4 < 3) { B.sp -= dt * rate; if (B.sp <= 0) { B.sp = .15; B.a += .42; eshot(e.x, e.y, B.a, 175, 10, col, 6); if (f < .6) eshot(e.x, e.y, B.a + Math.PI, 175, 10, col, 6); } }
        if (tick('c2', 9)) B.dash = { t: 0, a: ang2(e, p) };
        break;
      case 'cure':
        if (tick('c1', 1.3)) eshot(e.x, e.y, ang2(e, p), 260, 10, col, 7);
        if (tick('c2', 3.6)) { const n = f < .6 ? 5 : 4; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = i ? 70 + Math.random() * 190 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 62, 1, 24, col, true); } }
        if (tick('c3', 9)) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.random(); minion('fast', e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80); }
        break;

      // ---------- chefes extras ----------
      case 'clementis_b':        // Clematis Eterna: espiral de pétalas, leque e raízes
        if (tick('c1', .24)) { B.a += .5; const n = f < .6 ? 3 : 2; for (let i = 0; i < n; i++) eshot(e.x, e.y, B.a + i * TAU / n, 150, 9, col, 6); }
        if (tick('c2', 6)) { const a0 = ang2(e, p); for (let i = -3; i <= 3; i++) eshot(e.x, e.y, a0 + i * .22, 210, 11, '#ffd1ec', 7); }
        if (tick('c3', 8.5)) for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, d = i ? 80 + Math.random() * 160 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 58, 1.2, 22, col); }
        break;
      case 'clementis_c':        // Axônio Desperto: raio sináptico em linha, anéis e lacaios
        if (B.zap) { B.zap.t -= dt; if (B.zap.t <= 0) B.zap = null; }
        if (tick('c1', 4.4)) { const a = ang2(e, p), L = Math.min(940, hyp(p.x - e.x, p.y - e.y) + 300); for (let d = 90; d < L; d += 85) tzone(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 44, 1 + d / 1800, 20, col); B.zap = { a, t: 1.2 }; }
        if (tick('c2', 3.2)) ering(e.x, e.y, 8, 190, 10, '#ffd1ec', B.a += .4);
        if (f < .5 && tick('c3', 9)) for (let i = 0; i < 3; i++) minion('fast', e.x + rnd(-80, 80), e.y + rnd(-80, 80));
        break;
      case 'blinkgone_b':        // Varredura Zero: parede de dados com brecha e grade que fecha
        if (tick('c1', 3.6)) { const a = ang2(e, p), px = -Math.sin(a), py = Math.cos(a), gap = Math.floor(Math.random() * 9) - 4; for (let i = -6; i <= 6; i++) if (Math.abs(i - gap) > 1) eshot(e.x + px * i * 46, e.y + py * i * 46, a, 190, 11, col, 7); }
        if (tick('c2', 7)) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) tzone(p.x + i * 105, p.y + j * 105, 52, 1.1, 22, '#3dffb0');
        if (f < .5 && tick('c3', 5)) ering(e.x, e.y, 12, 200, 10, '#3dffb0', Math.random());
        break;
      case 'blinkgone_c':        // Sinal Fantasma: tiros RGB, investida deixando rastro e ecos
        if (B.dash) { const d = B.dash; d.t += dt; if (d.t < .6) { d.a = ang2(e, p); return 0; }
          if (d.t < 1.05) { e.x += Math.cos(d.a) * 640 * dt; e.y += Math.sin(d.a) * 640 * dt; B.c5 -= dt; if (B.c5 <= 0) { B.c5 = .08; tzone(e.x, e.y, 36, .45, 14, '#ff2e88'); } return 0; }
          B.dash = null; B.c5 = 3; }
        if (tick('c1', 2.4)) { const a = ang2(e, p), cl = ['#ff2e88', '#3dffb0', '#18e0ff']; for (let i = -1; i <= 1; i++) eshot(e.x, e.y, a + i * .3, 225, 10, cl[i + 1], 7); }
        if (tick('c2', 8)) B.dash = { t: 0, a: ang2(e, p) };
        if (f < .6 && tick('c3', 10)) for (let i = 0; i < 2; i++) minion('fast', e.x + rnd(-70, 70), e.y + rnd(-70, 70));
        break;
      case 'blacksorrow_b':      // Anel do Lamento: anéis de prata com uma brecha e bolhas que estouram
        if (tick('c1', 2.6)) { B.a = ang2(e, p) + rnd(-.8, .8); for (let i = 0; i < 28; i++) { const a = i * TAU / 28; if (Math.abs(wrapA(a - B.a)) > .4) eshot(e.x, e.y, a, 150, 11, '#ffffff', 8, 7); } }
        if (tick('c2', 7)) { const a0 = ang2(e, p); for (let i = -1; i <= 1; i++) { const a = a0 + i * .5, bx = e.x + Math.cos(a) * 153, by = e.y + Math.sin(a) * 153; eshot(e.x, e.y, a, 90, 12, '#dfe6f2', 16, 1.7); later(1.7, () => { if (s.bossE === e) ering(bx, by, 10, 165, 10, '#ffffff', Math.random()); }); } }
        if (f < .5 && tick('c3', 8)) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = 60 + Math.random() * 150; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 54, 1.1, 22, '#c9ced6'); }
        break;
      case 'blacksorrow_c':      // Gota Primordial: salta sobre você, chove gotas e solta ondas
        if (B.sq) { B.sq.t -= dt; if (B.sq.t <= 0) { e.x = B.sq.x; e.y = B.sq.y; ering(e.x, e.y, 16, 190, 12, '#9fb4d6', Math.random()); burst(e.x, e.y, '#9fb4d6', 30, 280, .6, 4); s.shake = Math.max(s.shake, .3); B.sq = null; } return 0; }
        if (tick('c2', 5.5)) { tzone(p.x, p.y, 112, 1, 30, '#9fb4d6'); B.sq = { x: p.x, y: p.y, t: 1 }; return 0; }
        if (tick('c1', 4.5)) for (let i = 0; i < (f < .6 ? 8 : 6); i++) { const a = Math.random() * TAU, d = 40 + Math.random() * 260; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 36, .8 + i * .12, 16, '#c9d8f0'); }
        if (tick('c3', 3)) eshot(e.x, e.y, ang2(e, p), 170, 12, '#9fb4d6', 11, 5);
        break;
      case 'ruler_b':            // Coração de Osso: batimento duplo e fitas giratórias
        B.beat = Math.max(0, B.beat - dt);
        if (tick('c1', 2.8)) { B.beat = .3; ering(e.x, e.y, 16, 170, 11, col, Math.random()); later(.28, () => { if (s.bossE === e) { B.beat = .3; ering(e.x, e.y, 16, 215, 11, '#fff2d1', Math.random()); } }); }
        if (B.sp <= 0 && tick('c2', 6.5)) B.sp = 2.6;
        if (B.sp > 0) { B.sp -= dt; B.a += dt * 2.2; if (tick('c4', .12)) for (let k = 0; k < 3; k++) eshot(e.x, e.y, B.a + k * TAU / 3, 160, 10, '#e8dcc0', 6); }
        if (f < .5 && tick('c3', 8)) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = 40 + Math.random() * 150; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 50, 1.1, 22, '#ffd9a0'); }
        break;
      case 'ruler_c':            // Ceifadora Crescente: foices orbitando, arcos de luz e eclipses
        B.a += dt * (f < .5 ? 2.6 : 1.8);
        for (let i = 0; i < 3; i++) { const a = B.a + i * TAU / 3, bx = e.x + Math.cos(a) * e.r * 2.1, by = e.y + Math.sin(a) * e.r * 2.1; if (vuln() && hyp(bx - p.x, by - p.y) < 26 + p.r) dmgPlayer(13); }
        if (tick('c1', 3)) { const a0 = ang2(e, p); for (let i = -5; i <= 5; i++) eshot(e.x, e.y, a0 + i * .15, 240 - Math.abs(i) * 14, 10, '#fff2d1', 7); }
        if (tick('c2', 8)) for (let i = -1; i <= 1; i++) { const a = Math.random() * TAU; tzone(p.x + (i ? Math.cos(a) * 140 : 0), p.y + (i ? Math.sin(a) * 140 : 0), 100, 1.4, 26, '#fff2d1'); }
        break;
      case 'cure_b': {           // Farol da Névoa: feixe giratório visível, pilares de luz e anéis
        B.ba += dt * (f < .5 ? 1 : .72);
        for (let k = 0; k < (f < .5 ? 2 : 1); k++) { const th = B.ba + k * Math.PI, dx = p.x - e.x, dy = p.y - e.y, along = dx * Math.cos(th) + dy * Math.sin(th), perp = Math.abs(-dx * Math.sin(th) + dy * Math.cos(th)); if (vuln() && along > 0 && along < 780 && perp < 10 + along * .038 + p.r * .5) dmgPlayer(14); }
        if (tick('c1', 4)) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = i ? 60 + Math.random() * 200 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 58, 1, 24, col, true); }
        if (tick('c2', 6)) ering(e.x, e.y, 10, 175, 10, col, B.ba);
        break; }
      case 'cure_c':             // Serafim Cinzento: chuva de penas, halo que se fecha e leque
        if (tick('c1', .45)) for (let k = 0; k < 2; k++) eshot(p.x + rnd(-380, 380), p.y - H * .6, Math.PI / 2 + rnd(-.08, .08), 250, 9, '#d5f6ff', 6, 4.5);
        if (tick('c2', 7)) { const a0 = Math.random() * TAU; for (let i = 0; i < 7; i++) { const a = a0 + i * TAU / 7; tzone(p.x + Math.cos(a) * 150, p.y + Math.sin(a) * 150, 52, 1.2, 22, col, true); } }
        if (tick('c3', 5)) { const a0 = ang2(e, p); for (let i = -2; i <= 2; i++) eshot(e.x, e.y, a0 + i * .2, 230, 10, '#ffffff', 7); }
        break;

      // ---------- chefes do Karma ----------
      case 'karma':              // Roda do Retorno: anéis que vão e voltam, zonas de retribuição
        if (tick('c1', 3.4)) { B.a += .4; ering(e.x, e.y, f < .6 ? 18 : 14, 150, 11, col, B.a); B.q = 1.1; }
        if (B.q > 0) { B.q -= dt; if (B.q <= 0) ering(e.x, e.y, f < .6 ? 18 : 14, 210, 11, '#ffd27a', B.a + Math.PI / 14); }
        if (tick('c2', 6)) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = i ? 60 + Math.random() * 150 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 66, 1.1, 24, col); }
        if (f < .5 && !B.sum) { B.sum = 1; for (let i = 0; i < 4; i++) { const a = i * TAU / 4; minion('fast', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90); } burst(e.x, e.y, col, 28, 250, .7, 4); }
        break;
      case 'karma_b': {          // Tecelã de Fios: leque de agulhas, fio de fogo em linha e nós explosivos
        if (tick('c1', 2.4)) { const a0 = ang2(e, p), n = f < .6 ? 9 : 7; for (let i = 0; i < n; i++) eshot(e.x, e.y, a0 + (i - (n - 1) / 2) * .16, 215, 10, col, 6); }
        if (tick('c2', 6)) { const a = ang2(e, p), L = Math.min(900, hyp(p.x - e.x, p.y - e.y) + 260); for (let d = 80; d < L; d += 80) tzone(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 40, .9 + d / 1900, 20, '#ffc15a'); }
        if (tick('c3', 8)) { ering(e.x, e.y, 10, 170, 10, '#ffc15a', Math.random() * TAU); for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, d = 70 + Math.random() * 170; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 54, 1.2, 22, col); } }
        break; }
      case 'karma_c':            // Juiz Carmesim: pilares de sentença, tiros certeiros e onda de veredito
        if (tick('c1', 4)) { tzone(p.x, p.y, 70, 1.1, 26, col, true); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + Math.random(), d = 120 + Math.random() * 60; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 56, 1.3, 22, col, true); } }
        if (tick('c2', 2.6)) { const a0 = ang2(e, p); for (let i = -1; i <= 1; i++) eshot(e.x, e.y, a0 + i * .12, 270, 12, '#ffe3b0', 7); }
        if (tick('c3', 8.5)) { ering(e.x, e.y, f < .6 ? 26 : 20, 190, 12, col, Math.random()); s.shake = Math.max(s.shake, .25); }
        break;

      // ---------- chefes do Unknown ----------
      case 'unknown':            // Olho do Vazio: leque de olhares, zonas sob seus pés e vigias
        if (tick('c1', 2.2)) { const a0 = ang2(e, p), n = f < .6 ? 5 : 3; for (let i = 0; i < n; i++) eshot(e.x, e.y, a0 + (i - (n - 1) / 2) * .26, 230, 11, col, 7); }
        if (tick('c2', 5.5)) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = i ? 60 + Math.random() * 160 : 0; tzone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 64, 1, 24, col); }
        if (f < .5 && !B.sum) { B.sum = 1; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; minion('shooter', e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100); } burst(e.x, e.y, col, 30, 260, .7, 4); }
        break;
      case 'unknown_b':          // Glifo Errante: espiral de fragmentos, leque e interrogações vivas
        if (tick('c1', .3)) { B.a += .6; eshot(e.x, e.y, B.a, 150, 9, col, 6); if (f < .6) eshot(e.x, e.y, B.a + Math.PI, 150, 9, '#a8fff2', 6); }
        if (tick('c2', 5.2)) { const a0 = ang2(e, p); for (let i = -2; i <= 2; i++) eshot(e.x, e.y, a0 + i * .2, 235, 11, '#a8fff2', 7); }
        if (tick('c3', 8)) for (let i = 0; i < 3; i++) minion('fast', e.x + rnd(-90, 90), e.y + rnd(-90, 90));
        break;
      case 'unknown_c':          // Estática: explosão de ruído, grade instável e anéis
        if (tick('c1', 3.6)) for (let i = 0; i < 14; i++) eshot(e.x, e.y, Math.random() * TAU, rnd(120, 250), 9, i % 2 ? col : '#ff3b5c', 6);
        if (tick('c2', 6.5)) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) tzone(p.x + i * 100, p.y + j * 100, 50, 1.1, 22, '#38e0d0');
        if (tick('c3', 7.5)) ering(e.x, e.y, 12, 190, 10, col, Math.random());
        break;
    }
    return 1;
  }

  // ---------- o parceiro aparece por um instante na tela ----------
  const silC = {};
  const sil = (id, im) => silC[id] || (silC[id] = (() => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c; })());
  const cutGeo = c => { const im = cuts[c.id], hh = Math.min(H * .72, 600), ww = im.width / im.height * hh; return { im, hh, ww, cx: W / 2 + c.side * W * .27, by: H * .95 }; };
  function cutIn(id, label, sub, big) {
    if (!cuts || !cuts[id] || !cuts[id].width) return;
    s.cut = { id, t: 0, max: big ? 2.9 : 1.9, side: s.face.x > 0 ? -1 : 1, label, sub, big, col: PCOL(id), dis: 0 };
    const g = cutGeo(s.cut); for (let i = 0; i < 22; i++) s.cp.push({ x: g.cx + (Math.random() - .5) * g.ww, y: g.by - Math.random() * g.hh, vx: (Math.random() - .5) * 160, vy: -30 - Math.random() * 120, life: .8, max: .8, col: s.cut.col, size: 5 + Math.random() * 8 });
  }
  const tintC = {};
  const tintSil = (id, im, col) => tintC[id] || (tintC[id] = (() => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; })());
  // Linha do tempo: 0–12% surge (flash branco) · até 34% pulsa · depois dissolve devagar enquanto o brilho cresce (bloom) e sobe
  function drawCut() {
    const c = s.cut; if (!c) return; const g = cutGeo(c); if (!g.im.width) return;
    const k = c.t / c.max, FI = .12, HOLD = .4, u = k < HOLD ? 0 : Math.min(1, (k - HOLD) / (1 - HOLD)), ue = ez(u), inn = ez(Math.min(1, k / FI));
    const a = Math.max(0, inn * (1 - Math.pow(ue, 1.15))), pulse = .5 + .5 * Math.sin(c.t * 7);
    const bloom = .55 + .3 * pulse + 1.7 * Math.sin(Math.min(1, u * 1.25) * Math.PI);            // brilho: cresce na dissolução
    const flash = Math.max(0, 1 - k / .16) * .7, lum = Math.sin(Math.min(1, u * 1.25) * Math.PI) * .42 * (1 - ue * .4);
    const ox = c.side * (1 - inn) * 60, drift = -ue * 36, sc = 1 + ue * .06 + (1 - inn) * .05, cx = g.cx + ox, cy = g.by - g.hh / 2 + drift;
    ctx.save(); ctx.imageSmoothingEnabled = true;
    // halo de luz atrás do personagem
    ctx.globalCompositeOperation = 'lighter'; const hr = g.hh * .78, gr = ctx.createRadialGradient(cx, cy, hr * .05, cx, cy, hr);
    gr.addColorStop(0, c.col); gr.addColorStop(.45, c.col + '55'); gr.addColorStop(1, c.col + '00'); ctx.fillStyle = gr; ctx.globalAlpha = Math.min(1, (a * .55 + lum * .5) * (.7 + .3 * pulse)); ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.fill();
    // feixes de luz verticais
    for (let i = -2; i <= 2; i++) { const bx = cx + i * g.ww * .22 + Math.sin(c.t * 2 + i) * 6, bw = 14 + (i & 1) * 8, lg = ctx.createLinearGradient(0, g.by, 0, g.by - g.hh * 1.15); lg.addColorStop(0, c.col + '66'); lg.addColorStop(1, c.col + '00'); ctx.fillStyle = lg; ctx.globalAlpha = (a * .35 + lum * .3); ctx.fillRect(bx - bw / 2, g.by - g.hh * 1.15, bw, g.hh * 1.15); }
    ctx.globalCompositeOperation = 'source-over';
    // personagem com brilho colorido
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.globalAlpha = a * .96; ctx.shadowColor = c.col; ctx.shadowBlur = 20 + 38 * bloom; ctx.drawImage(g.im, -g.ww / 2, -g.hh / 2, g.ww, g.hh); ctx.shadowBlur = 0;
    // camada luminosa aditiva (cor do parceiro) + núcleo branco: o corpo "vira luz" ao sumir
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a * (.12 + .18 * pulse) + lum * .55); ctx.shadowColor = c.col; ctx.shadowBlur = 26 + 40 * bloom; ctx.drawImage(tintSil(c.id, g.im, c.col), -g.ww / 2, -g.hh / 2, g.ww, g.hh); ctx.shadowBlur = 0;
    ctx.globalAlpha = Math.min(1, flash + lum * .35); ctx.drawImage(sil(c.id, g.im), -g.ww / 2, -g.hh / 2, g.ww, g.hh);
    ctx.restore(); ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true;
    // textos no lado de dentro, somem junto
    const ta = Math.min(1, a * 1.5); if (ta > 0) {
      const tx = c.side < 0 ? g.cx + g.ww / 2 + 16 : g.cx - g.ww / 2 - 16, al = c.side < 0 ? 'left' : 'right', ty = g.by - g.hh * .5 + g.hh * .1 + drift * .4, fs = Math.min(1, W / 900);
      ctx.globalAlpha = ta; if ('letterSpacing' in ctx) ctx.letterSpacing = '4px'; ctx.textAlign = al; ctx.shadowColor = c.col; ctx.shadowBlur = 12 + 16 * bloom;
      ctx.font = `800 ${Math.round(58 * fs)}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(PNAME(c.id).toUpperCase(), tx, ty); ctx.shadowBlur = 0;
      ctx.font = `700 ${Math.round(14 * fs + 2)}px ${FONT}`; ctx.fillStyle = c.col; ctx.fillText('✦ ' + c.label, tx, ty - Math.round(58 * fs) + 4);
      if (c.sub) { ctx.font = `700 ${Math.round(20 * fs + 2)}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(c.sub, tx, ty + Math.round(26 * fs + 6)); }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    ctx.restore();
  }


  // ---------- aura temática dos chefes (combina com a estética do palco; só gradientes/traços, sem shadowBlur) ----------
  const AURA = { clementis: ['#ff4fa8', '#ffd0a0'], blinkgone: ['#2aa0ff', '#3dffb0'], blacksorrow: ['#cfd8e8', '#7f8fb5'], ruler: ['#ffe9a8', '#b9a6ff'], cure: ['#9fffe0', '#ffffff'], karma: ['#ff2a3a', '#ffcc55'], unknown: ['#a56bff', '#ff7ad9'] };
  function bossAura(e, r, T, front) {
    const id = map.id, A = AURA[id] || [e.col, '#fff'], a1 = A[0], a2 = A[1];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (!front) {
      const rg = ctx.createRadialGradient(0, 0, r * .4, 0, 0, r * 2.6); rg.addColorStop(0, a1 + '40'); rg.addColorStop(.5, a1 + '18'); rg.addColorStop(1, a1 + '00'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, TAU); ctx.fill();
      if (id === 'clementis') { for (let i = 0; i < 9; i++) { const a = T * .35 + i * TAU / 9, d = r * (1.55 + .22 * Math.sin(T * 1.3 + i * 2)); ctx.fillStyle = (i & 1 ? a2 : a1) + '55'; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * .8, r * (.08 + .05 * (i % 3)), 0, TAU); ctx.fill(); } }
      else if (id === 'blinkgone') { ctx.lineWidth = 2; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(T * (k ? -.5 : .4)); ctx.strokeStyle = (k ? a2 : a1) + '88'; const q = r * (1.5 + k * .35); ctx.strokeRect(-q, -q, q * 2, q * 2); ctx.restore(); } ctx.fillStyle = a1 + '22'; for (let i = -3; i <= 3; i++) ctx.fillRect(-r * 2, i * r * .5 + ((T * 40) % (r * .5)), r * 4, 2); }
      else if (id === 'blacksorrow') { ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.setLineDash([r * .5, r * .3]); ctx.lineDashOffset = T * 30 * (k ? -1 : 1); ctx.strokeStyle = (k === 1 ? a2 : a1) + '77'; ctx.beginPath(); ctx.arc(0, 0, r * (1.35 + k * .3), 0, TAU); ctx.stroke(); } ctx.setLineDash([]); }
      else if (id === 'ruler') { ctx.lineWidth = r * .1; ctx.strokeStyle = a1 + '55'; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, T * .3 + .6, T * .3 + 3.4); ctx.stroke(); ctx.strokeStyle = a2 + '44'; ctx.beginPath(); ctx.arc(0, 0, r * 1.95, T * .3 + 3.8, T * .3 + 5.9); ctx.stroke(); for (let i = 0; i < 6; i++) { const a = -T * .5 + i * TAU / 6; ctx.fillStyle = '#fff8'; ctx.fillRect(Math.cos(a) * r * 1.5 - 2, Math.sin(a) * r * 1.5 - 2, 4, 4); } }
      else if (id === 'cure') { for (let i = -3; i <= 3; i++) { const x = i * r * .5 + Math.sin(T * .8 + i) * r * .08, lg = ctx.createLinearGradient(0, -r * 2.6, 0, r * 1.2); lg.addColorStop(0, a1 + '00'); lg.addColorStop(.6, a1 + '30'); lg.addColorStop(1, a1 + '00'); ctx.fillStyle = lg; ctx.fillRect(x - r * .09, -r * 2.6, r * .18, r * 3.8); } }
      else if (id === 'karma') { ctx.save(); ctx.rotate(T * .25); ctx.lineWidth = 2; ctx.strokeStyle = a2 + '77'; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, TAU); ctx.stroke(); ctx.strokeStyle = a1 + '66'; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); ctx.lineTo(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7); ctx.stroke(); } ctx.restore(); }
      else if (id === 'unknown') { const P = []; for (let i = 0; i < 7; i++) { const a = T * .2 + i * TAU / 7 + i, d = r * (1.5 + .3 * Math.sin(i * 1.7 + T * .5)); P.push([Math.cos(a) * d, Math.sin(a) * d]); } ctx.lineWidth = 1.5; ctx.strokeStyle = a1 + '66'; ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.fillStyle = a2 + 'cc'; for (const q of P) { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, TAU); ctx.fill(); } }
    } else {    // brilho de borda por cima do corpo (pulsa; mais forte com pouca vida)
      const pu = .5 + .5 * Math.sin(T * 3), fury = e.maxhp ? 1 - Math.max(0, e.hp / e.maxhp) : 0;
      ctx.lineWidth = 3; ctx.strokeStyle = a1 + (fury > .5 ? 'aa' : '55'); ctx.globalAlpha = .5 + .35 * pu; ctx.beginPath(); ctx.arc(0, 0, r * 1.08, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }


  // ---------- chefe "da mesma espécie" do palco: espinhos, pintas bioluminescentes e ninhada de mini-inimigos do mapa ----------
  function bossAlien(e, r, T, p, front) {
    const th = TH[map.id], sp = SPC[map.id]; if (!th) return; const C = th.c || [e.col, e.col, '#fff'], c0 = C[0] || e.col, c1 = C[1] || e.col, c2 = C[2] || '#fff';
    ctx.save();
    if (!front) {
      // contorno escuro grosso: destaca o chefe contra qualquer fundo
      ctx.fillStyle = '#05050f'; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      bossRobe(r, T, map.id);
      // ninhada: mini-inimigos da própria espécie do mapa orbitando o chefe
      if (sp) { const ang = Math.atan2(p.y - e.y, p.x - e.x); for (let i = 0; i < 5; i++) { const a = T * .45 + i * TAU / 5, d = r * (1.95 + .12 * Math.sin(T * 1.4 + i)), fk = { ph: i * 1.7, hp: 1, maxhp: 1, x: 0, y: 0, col: c0, flash: 0, b: {}, kind: 'grunt', r: r * .25 };
        ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d * .85); ctx.globalAlpha = .92; try { sp(r * .25, T * 6 + i, ang, fk, 'grunt', th, false); } catch (_) { } ctx.restore(); } }
    } else {
      // pintas bioluminescentes e anel de núcleo sobre o corpo
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) { const a = i * 2.399 + T * .2, d = r * (.3 + (i % 3) * .24), pu = .5 + .5 * Math.sin(T * 3 + i * 1.9); ctx.fillStyle = (i & 1 ? c2 : c0); ctx.globalAlpha = .35 + .5 * pu; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * .9, r * (.03 + .025 * pu), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .6; ctx.lineWidth = 2.5; ctx.strokeStyle = c2; ctx.beginPath(); ctx.arc(0, 0, r * 1.16, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; bossFace(e, r, T, p, map.id);
    }
    ctx.restore();
  }


  // ---------- referências do anime: manto com capuz, vestido em camadas, ornamentos dourados, olhos redondos, viseira, olho em haste ----------
  const ROBE = { clementis: ['#d9628f', '#ff9ac0', '#d0102f', 1], blinkgone: ['#2a1f6b', '#5b3bd6', '#18e0ff', 0], blacksorrow: ['#2b3246', '#8d97b5', '#c8283c', 0], ruler: ['#f1ecf5', '#b9a6ff', '#ff4a6a', 1], cure: ['#e8fff6', '#9fffe0', '#5be0ff', 0], karma: ['#8a0f1c', '#ff2a3a', '#ffcc55', 1], unknown: ['#2a1650', '#a56bff', '#ff7ad9', 0] };
  function bossRobe(r, T, id) {
    const R = ROBE[id]; if (!R) return; const sw = Math.sin(T * 1.6) * r * .07, W = r * 3.8, y = r * 2.3; ctx.lineJoin = 'round'; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 2.5;
    const panel = (hw, bw, col, o) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-hw, -r * .1); ctx.lineTo(-bw + o, y); for (let i = 0; i < 6; i++) { const xa = -bw + o + i * (bw * 2 / 6), xb = xa + bw * 2 / 6; ctx.quadraticCurveTo((xa + xb) / 2, y + r * .22, xb, y); } ctx.lineTo(hw, -r * .1); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    panel(r * .85, r * 1.9, R[1], sw); panel(r * .7, r * 1.2, R[0], -sw * .6);
    ctx.fillStyle = R[2]; ctx.beginPath(); ctx.moveTo(-r * .13, r * .3); ctx.lineTo(r * .13, r * .3); ctx.lineTo(-sw * .6 + r * .05, y); ctx.lineTo(-sw * .6 - r * .05, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = R[0]; ctx.beginPath(); ctx.moveTo(-r * 1.25, r * .55); ctx.bezierCurveTo(-r * 1.4, -r * 2, r * 1.4, -r * 2, r * 1.25, r * .55); ctx.closePath(); ctx.fill(); ctx.stroke();   // capuz
    if (R[3]) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const ox = sx * r * (1.02 + i * .14), oy = r * (.25 + i * .5); ctx.fillStyle = '#ffd36a'; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(ox, oy, r * .08, r * .15, sx * .25, 0, TAU); ctx.fill(); ctx.stroke(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,220,120,.25)'; ctx.beginPath(); ctx.arc(ox, oy, r * (.2 + .04 * Math.sin(T * 3 + i)), 0, TAU); ctx.fill(); ctx.restore(); }   // ornamentos dourados
  }
  function bossFace(e, r, T, p, id) {
    const R = ROBE[id]; if (!R) return; const a = Math.atan2(p.y - e.y, p.x - e.x), px = Math.cos(a) * r * .05, py = Math.sin(a) * r * .05, bl = Math.sin(T * .9 + e.ph) > .985 ? .15 : 1;
    const eye = (x, y, rr, iris) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * bl, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#05050f'; ctx.lineWidth = 2; ctx.stroke(); if (bl > .5) { ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(x + px, y + py, rr * .5, 0, TAU); ctx.fill(); ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.ellipse(x + px, y + py, rr * .14, rr * .38, 0, 0, TAU); ctx.fill(); } };
    ctx.save(); ctx.lineJoin = 'round';
    if (id === 'blacksorrow') { ctx.fillStyle = '#0b0b14'; ctx.strokeStyle = '#8d97b5'; ctx.lineWidth = 2; ctx.fillRect(-r * .5, -r * 1.85, r, r * .75); ctx.strokeRect(-r * .5, -r * 1.85, r, r * .75); ctx.beginPath(); ctx.ellipse(0, -r * 1.1, r * .95, r * .16, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = R[2]; ctx.fillRect(-r * .5, -r * 1.3, r, r * .13); eye(-r * .32, -r * .2, r * .27, '#9bb4ff'); eye(r * .32, -r * .2, r * .27, '#9bb4ff'); }
    else if (id === 'blinkgone') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = R[2] + 'cc'; ctx.fillRect(-r * .6, -r * .38, r * 1.2, r * .2); ctx.fillStyle = '#fff'; ctx.fillRect(-r * .6 + ((T * r * 1.5) % (r * 1.1)), -r * .38, r * .1, r * .2); for (const sx of [-1, 1]) { ctx.fillStyle = R[2]; ctx.beginPath(); ctx.arc(sx * r * .2, r * .02, r * .06, 0, TAU); ctx.fill(); } }
    else if (id === 'cure') { const sx = Math.sin(T * 1.2) * r * .25, ey = -r * 2.4; ctx.strokeStyle = R[1]; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -r * 1.1); ctx.quadraticCurveTo(sx * 1.5, -r * 1.8, sx, ey); ctx.stroke(); eye(sx, ey, r * .24, R[2]); }
    else if (id === 'unknown') { for (let i = 0; i < 6; i++) { const t2 = T * .25 + i * TAU / 6, d = r * (2.2 + .15 * Math.sin(T + i)), x = Math.cos(t2) * d, y = Math.sin(t2) * d * .8; eye(x - r * .09, y, r * .07, R[1]); eye(x + r * .09, y, r * .07, R[1]); } }
    else { // clementis / ruler / karma: boca em fenda vertical e marcas azuis (manto do anime)
      ctx.fillStyle = '#1a0008'; ctx.fillRect(-r * .1, r * .08, r * .2, r * .4); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-r * .1, r * (.08 + i * .08)); ctx.lineTo(r * .1, r * (.08 + i * .08)); ctx.stroke(); }
      ctx.strokeStyle = '#3a6bff'; ctx.lineWidth = 3; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * r * .55, -r * .2, r * .22, sx > 0 ? -1.2 : Math.PI - .4, sx > 0 ? .4 : Math.PI + 1.2); ctx.stroke(); } }
    ctx.restore();
  }

  // ---------- desenho dos chefes ----------
  const BOSS = {
    // Soberana Sináptica: cérebro-água-viva gigante com coroa de sinapses
    clementis(r, T, col, e, p, fl) {
      const rg = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 3); rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * 3, 0, TAU); ctx.fill();
      ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.globalAlpha = .85;
      for (let i = 0; i < 10; i++) { const ox = (i - 4.5) * r * .22, L = r * (2.2 + (i % 3) * .5), w1 = Math.sin(T * 2 + i) * r * .5, ex = ox + Math.sin(T * 2.6 + i) * r * .6; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.moveTo(ox, r * .4); ctx.bezierCurveTo(ox + w1, r * 1.1, ox - w1, r * 1.7, ex, L); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, L, r * .07, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.fillStyle = fl ? '#fff' : col;
      ctx.beginPath(); ctx.ellipse(0, -r * .05, r * 1.2, r * 1.05, 0, Math.PI, 0); ctx.quadraticCurveTo(r * .6, r * .75 + Math.sin(T * 4) * 4, 0, r * .55); ctx.quadraticCurveTo(-r * .6, r * .75 + Math.sin(T * 4) * 4, -r * 1.2, -r * .05); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(100,0,80,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r * 1.1); ctx.quadraticCurveTo(r * .15, -r * .6, 0, -r * .1);
      for (const sx of [-1, 1]) { ctx.moveTo(sx * r * .2, -r * .9); ctx.quadraticCurveTo(sx * r * .7, -r, sx * r * .95, -r * .45); ctx.moveTo(sx * r * .25, -r * .45); ctx.quadraticCurveTo(sx * r * .6, -r * .65, sx * r * .85, -r * .15); ctx.moveTo(sx * r * .15, -r * .2); ctx.quadraticCurveTo(sx * r * .5, -r * .3, sx * r * .7, 0); } ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.globalAlpha = .55; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, -r * .1, r * (1.5 + i * .25), r * (.5 + i * .12), T * (.5 + i * .2) * (i % 2 ? -1 : 1), 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
      eyes(3, r * 1.1, e, p, r * .1, .2);
    },
    // Prisma Glitch: cristal de polígonos que pisca, divide canais de cor e teletransporta
    blinkgone(r, T, col, e, p, fl) {
      const B = e.b, rot = T * .6; ctx.globalAlpha = B.tp ? (Math.sin(T * 40) > 0 ? .3 : .8) : 1;
      if (Math.sin(T * 7) > .9) for (const [c, dx] of [['#ff2e88', -6], ['#3dffb0', 6]]) { ctx.save(); ctx.translate(dx, 0); ctx.strokeStyle = c; ctx.lineWidth = 2; poly(8, r * 1.15, rot); ctx.stroke(); ctx.restore(); }
      ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = fl ? '#fff' : '#031225'; poly(8, r * 1.15, rot); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#3dffb0'; poly(6, r * .8, -rot * 1.6); ctx.stroke(); ctx.strokeStyle = '#18e0ff'; poly(3, r * .5, rot * 2.4); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.strokeStyle = col; for (let i = 0; i < 8; i += 2) { const a = rot + i * TAU / 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); ctx.lineTo(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const a = T * 1.2 + i * TAU / 6; ctx.fillStyle = i % 2 ? '#3dffb0' : col; ctx.save(); ctx.translate(Math.cos(a) * r * 1.55, Math.sin(a) * r * 1.55); ctx.rotate(a); ctx.fillRect(-6, -6, 12, 12); ctx.restore(); }
      const ang = Math.atan2(p.y - e.y, p.x - e.x); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, r * .42, r * .16, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(Math.cos(ang) * r * .16, Math.sin(ang) * r * .05, r * .09, r * .12, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(80,220,255,.12)'; for (let i = -4; i < 5; i++) ctx.fillRect(-r * 1.2, i * r * .26 + (T * 30 % (r * .26)), r * 2.4, 3);
      ctx.globalAlpha = 1;
    },
    // Lágrima Eterna: esfera de prata chorando, com bolhas orbitando e uma maré que puxa
    blacksorrow(r, T, col, e, p, fl) {
      const B = e.b;
      if (B.pull > 0) for (let i = 0; i < 4; i++) { const k = (T * 1.6 + i / 4) % 1; ring(0, 0, r * 4 * (1 - k) + r, '#ffffff', 3, k * .7); }
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(r * .14, r * .14, r * 1.1, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r * 1.1); g.addColorStop(0, fl ? '#fff' : '#f2f4f8'); g.addColorStop(.45, fl ? '#fff' : col); g.addColorStop(1, '#1d2028');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-r * .45, -r * .55, r * .3, r * .16, -.6, 0, TAU); ctx.fill();
      const ty = r * 1.1 + 6 + Math.sin(T * 2) * 4; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, r * 1.05); ctx.quadraticCurveTo(r * .5, ty + r * .3, 0, ty + r * .85); ctx.quadraticCurveTo(-r * .5, ty + r * .3, 0, r * 1.05); ctx.fill();
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      for (const sx of [-1, 1]) { const ex = sx * r * .38; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, 0, r * .2, r * .26, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#10121a'; ctx.beginPath(); ctx.arc(ex + Math.cos(ang) * r * .07, Math.sin(ang) * r * .08 + r * .04, r * .11, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1d2028'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ex + sx * r * .26, -r * .18); ctx.lineTo(ex - sx * r * .26, -r * .4); ctx.stroke();
        ctx.fillStyle = 'rgba(170,210,255,.8)'; ctx.beginPath(); ctx.ellipse(ex, r * .38 + (T * 40 % (r * .5)), r * .035, r * .07, 0, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 4; i++) { const a = T * 1.1 + i * TAU / 4, bx = Math.cos(a) * r * 1.95, by = Math.sin(a) * r * 1.95, gr = ctx.createRadialGradient(bx - 7, by - 7, 2, bx, by, 22); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(150,160,185,.35)'); ctx.fillStyle = gr; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, 20, 0, TAU); ctx.fill(); ctx.stroke(); }
    },
    // Imperatriz Lunar: mariposa com corpo de lua, asas de fita e investida
    ruler(r, T, col, e, p, fl) {
      const B = e.b, w = Math.sin(T * 3) * .3;
      if (B.dash) { ctx.save(); ctx.rotate(B.dash.a); ctx.strokeStyle = `rgba(255,230,160,${.35 + .3 * Math.sin(T * 30)})`; ctx.lineWidth = 6; ctx.setLineDash([16, 10]); ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.restore(); }
      ctx.shadowColor = '#fff2d1'; ctx.shadowBlur = 26;
      for (const sx of [-1, 1]) for (const [k, sc] of [[0, 1], [1, .62]]) {
        ctx.fillStyle = fl ? '#fff' : (k ? 'rgba(232,220,192,.55)' : 'rgba(255,245,220,.42)');
        ctx.beginPath(); ctx.moveTo(sx * r * .4, -r * .2 + k * r * .5); ctx.quadraticCurveTo(sx * r * 2.6 * sc, -r * (1.9 + w) * sc + k * r * .8, sx * r * 2.5 * sc, r * (.3 - w * .5) + k * r * 1.1); ctx.quadraticCurveTo(sx * r * 1.4, r * .6 + k * r, sx * r * .4, r * .3 + k * r * .3); ctx.fill(); ctx.strokeStyle = 'rgba(70,50,20,.75)'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,214,120,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx * r * .5, 0); ctx.quadraticCurveTo(sx * r * 1.6 * sc, -r * (.9 + w) * sc, sx * r * 2.2 * sc, -r * .1 + k * r * .8); ctx.stroke(); }
      ctx.shadowBlur = 0; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(232,220,192,.5)'; ctx.lineWidth = r * .22; ctx.beginPath(); ctx.moveTo(0, r * .8); ctx.bezierCurveTo(Math.sin(T * 2) * r, r * 1.4, -Math.sin(T * 2) * r, r * 2, Math.sin(T * 2.4) * r * .6, r * 2.6); ctx.stroke();
      const g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, fl ? '#fff' : '#d4c7ad'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7a6a48'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(120,105,80,.2)'; ctx.beginPath(); ctx.arc(r * .3, r * .2, r * .22, 0, TAU); ctx.arc(-r * .35, -r * .1, r * .14, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,230,160,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -r * 1.3, r * .6, r * .17, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#e8dcc0'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .2, -r * .85); ctx.quadraticCurveTo(sx * r * .5, -r * 1.5, sx * r * (.9 + w * .3), -r * 1.8); ctx.stroke(); }
      eyes(2, r * .95, e, p, -r * .05, .2);
    },
    // Nave-Mãe: disco voador gigante com cúpula, luzes e feixe trator
    cure(r, T, col, e, p, fl) {
      ctx.translate(0, Math.sin(T * 2) * 4);
      ctx.fillStyle = 'rgba(160,235,255,.16)'; ctx.beginPath(); ctx.moveTo(-r * .9, r * .5); ctx.lineTo(r * .9, r * .5); ctx.lineTo(r * 2, r * 3); ctx.lineTo(-r * 2, r * 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, r * 3.1, r * 1.8, r * .35, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = fl ? '#fff' : '#2c3a48'; ctx.beginPath(); ctx.ellipse(0, r * .3, r * 2, r * .65, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = fl ? '#fff' : '#1a2430'; ctx.beginPath(); ctx.ellipse(0, r * .55, r * 1.3, r * .3, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = col; ctx.globalAlpha = .5; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 1.05, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#d5f6ff'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = T * 1.4 + i * TAU / 9; ctx.fillStyle = Math.sin(a * 2) > 0 ? '#fff' : col; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.75, r * .3 + Math.sin(a) * r * .4, 3.4, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = col; ctx.lineWidth = 3; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .5, -r * .9); ctx.lineTo(sx * r * .75, -r * 1.55); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * r * .75, -r * 1.55, 4, 0, TAU); ctx.fill(); }
      eyes(3, r * 1.3, e, p, -r * .2, .17);
    },
    // ---- chefes extras ----
    // Clematis Eterna: flor de clematis gigante, pétalas em duas camadas
    clementis_b(r, T, col, e, p, fl) {
      const rg = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 2.8); rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * 2.8, 0, TAU); ctx.fill();
      const open = .92 + .08 * Math.sin(T * 2);
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 6; i++) {
        const a = T * (layer ? -.35 : .35) + i * TAU / 6 + layer * TAU / 12, L = r * (layer ? 1.7 : 2.3) * open;
        ctx.save(); ctx.rotate(a); ctx.fillStyle = fl ? '#fff' : (layer ? '#ffd1ec' : col); ctx.globalAlpha = layer ? .92 : .78;
        ctx.beginPath(); ctx.moveTo(r * .3, 0); ctx.quadraticCurveTo(L * .55, -r * .62, L, 0); ctx.quadraticCurveTo(L * .55, r * .62, r * .3, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(120,10,90,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r * .4, 0); ctx.lineTo(L * .9, 0); ctx.stroke(); ctx.restore(); }
      ctx.globalAlpha = 1; ctx.fillStyle = fl ? '#fff' : '#3a0f45'; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffd1ec'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffe3f4'; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + T; ctx.beginPath(); ctx.arc(Math.cos(a) * r * .4, Math.sin(a) * r * .4, 3.2, 0, TAU); ctx.fill(); }
      eyes(2, r * .8, e, p, 0, .2);
    },
    // Axônio Desperto: neurônio gigante com dendritos e olho único
    clementis_c(r, T, col, e, p, fl) {
      ctx.lineCap = 'round';
      if (e.b.zap) { ctx.save(); ctx.rotate(e.b.zap.a); ctx.strokeStyle = `rgba(255,209,236,${.3 + .3 * Math.sin(T * 40)})`; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.restore(); }
      ctx.strokeStyle = col;
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + T * .25, L = r * (1.9 + .5 * Math.sin(T * 1.5 + i * 2)), mx = Math.cos(a + .4) * L * .55, my = Math.sin(a + .4) * L * .55, ex = Math.cos(a) * L, ey = Math.sin(a) * L;
        ctx.globalAlpha = .85; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .5, Math.sin(a) * r * .5); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
        ctx.lineWidth = r * .05; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a - 1) * r * .5, my + Math.sin(a - 1) * r * .5); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = Math.sin(T * 6 + i) > .6 ? '#fff' : '#ffd1ec'; ctx.beginPath(); ctx.arc(ex, ey, r * .1, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.shadowColor = col; ctx.shadowBlur = 20;
      const g = ctx.createRadialGradient(-r * .25, -r * .25, r * .1, 0, 0, r * .9); g.addColorStop(0, fl ? '#fff' : '#ffd1ec'); g.addColorStop(1, fl ? '#fff' : col); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .85, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(0, 0, r * .42, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      const ang = Math.atan2(p.y - e.y, p.x - e.x); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * .22, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a0f45'; ctx.beginPath(); ctx.arc(Math.cos(ang) * r * .08, Math.sin(ang) * r * .08, r * .11, 0, TAU); ctx.fill();
    },
    // Varredura Zero: monólito de quadrados concêntricos com linha de varredura
    blinkgone_b(r, T, col, e, p, fl) {
      ctx.shadowColor = col; ctx.shadowBlur = 22;
      for (let k = 0; k < 4; k++) { const q = r * (2.2 - k * .5); ctx.save(); ctx.rotate(k % 2 ? T * .5 : -T * .35); ctx.strokeStyle = k % 2 ? '#3dffb0' : col; ctx.lineWidth = 3.5 - k * .5; ctx.strokeRect(-q / 2, -q / 2, q, q); ctx.restore(); }
      ctx.shadowBlur = 0; ctx.fillStyle = fl ? '#fff' : '#031225'; ctx.fillRect(-r * .7, -r * .7, r * 1.4, r * 1.4); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(-r * .7, -r * .7, r * 1.4, r * 1.4);
      ctx.save(); ctx.beginPath(); ctx.rect(-r * .7, -r * .7, r * 1.4, r * 1.4); ctx.clip(); ctx.fillStyle = 'rgba(80,220,255,.28)'; ctx.fillRect(-r * .7, ((T * 1.1) % 1) * r * 1.4 - r * .7, r * 1.4, 10); ctx.fillStyle = 'rgba(61,255,176,.16)'; for (let i = -3; i < 4; i++) ctx.fillRect(-r * .7, i * r * .2, r * 1.4, 2); ctx.restore();
      const ang = Math.atan2(p.y - e.y, p.x - e.x); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, r * .45, r * .18, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(Math.cos(ang) * r * .16, Math.sin(ang) * r * .06, r * .1, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) { const a = T * 1.3 + i * TAU / 4; ctx.fillStyle = i % 2 ? '#3dffb0' : col; ctx.fillRect(Math.cos(a) * r * 1.7 - 5, Math.sin(a) * r * 1.7 - 5, 10, 10); }
    },
    // Sinal Fantasma: três triângulos RGB que se separam
    blinkgone_c(r, T, col, e, p, fl) {
      const B = e.b, dash = B.dash && B.dash.t > .6;
      if (B.dash && B.dash.t <= .6) { ctx.save(); ctx.rotate(B.dash.a); ctx.strokeStyle = `rgba(255,46,136,${.35 + .3 * Math.sin(T * 30)})`; ctx.lineWidth = 6; ctx.setLineDash([16, 10]); ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.restore(); }
      ctx.globalCompositeOperation = 'lighter';
      ['#ff2e88', '#3dffb0', '#18e0ff'].forEach((c, i) => { const o = Math.sin(T * 3 + i * 2.1) * r * .18 + (dash ? Math.sin(T * 50 + i) * 8 : 0); ctx.save(); ctx.translate(Math.cos(i * 2.1 + T) * o, Math.sin(i * 2.1 + T) * o); ctx.fillStyle = c; ctx.globalAlpha = fl ? 1 : .42; poly(3, r * 1.25, -Math.PI / 2 + T * .4 * (i - 1)); ctx.fill(); ctx.strokeStyle = c; ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore(); });
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const ang = Math.atan2(p.y - e.y, p.x - e.x); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, r * .32, r * .2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#031225'; ctx.beginPath(); ctx.arc(Math.cos(ang) * r * .1, Math.sin(ang) * r * .07, r * .11, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let i = -3; i < 4; i++) ctx.fillRect(-r * 1.2, i * r * .3 + (T * 40 % (r * .3)), r * 2.4, 2);
    },
    // Anel do Lamento: anéis de prata concêntricos em volta de um orbe escuro
    blacksorrow_b(r, T, col, e, p, fl) {
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.scale(1, .42 + .08 * i); ctx.rotate(T * (.4 + i * .15) * (i % 2 ? -1 : 1)); ctx.strokeStyle = i ? 'rgba(220,225,235,.55)' : '#ffffff'; ctx.lineWidth = r * (.2 - i * .05); if (!i) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 16; } ctx.beginPath(); ctx.arc(0, 0, r * (1.6 + i * .4), 0, TAU); ctx.stroke(); ctx.restore(); }
      ctx.shadowBlur = 0; const g = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r); g.addColorStop(0, fl ? '#fff' : '#9aa1ad'); g.addColorStop(.6, fl ? '#fff' : '#2b2e35'); g.addColorStop(1, '#050506');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.stroke();
      eyes(2, r * .95, e, p, -r * .05, .2); ctx.fillStyle = 'rgba(170,210,255,.8)'; ctx.beginPath(); ctx.ellipse(-r * .3, r * .3 + (T * 40 % (r * .5)), r * .035, r * .07, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 5; i++) { const a = T * .9 + i * TAU / 5, bx = Math.cos(a) * r * 1.9, by = Math.sin(a) * r * 1.9 * .55; ctx.fillStyle = 'rgba(235,240,250,.7)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, 9, 0, TAU); ctx.fill(); ctx.stroke(); }
    },
    // Gota Primordial: lágrima gigante de prata que salta
    blacksorrow_c(r, T, col, e, p, fl) {
      if (e.b.sq) ctx.globalAlpha = Math.sin(T * 40) > 0 ? .25 : .6;
      const k = 1 + Math.sin(T * 3) * .04; ctx.scale(1 / k, k);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, r * 1.5, r * 1.1, r * .22, 0, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(-r * .4, -r * .2, r * .1, 0, 0, r * 1.5); g.addColorStop(0, fl ? '#fff' : '#f2f4f8'); g.addColorStop(.5, fl ? '#fff' : col); g.addColorStop(1, '#1d2028');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -r * 1.7); ctx.bezierCurveTo(r * .35, -r, r * 1.15, -r * .2, r * 1.1, r * .4); ctx.bezierCurveTo(r * 1.05, r * 1.1, r * .5, r * 1.4, 0, r * 1.4); ctx.bezierCurveTo(-r * .5, r * 1.4, -r * 1.05, r * 1.1, -r * 1.1, r * .4); ctx.bezierCurveTo(-r * 1.15, -r * .2, -r * .35, -r, 0, -r * 1.7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-r * .5, -r * .1, r * .16, r * .42, .3, 0, TAU); ctx.fill();
      eyes(2, r * .9, e, p, r * .3, .22);
      for (let i = 0; i < 3; i++) { const a = T * 1.4 + i * TAU / 3; ctx.fillStyle = 'rgba(200,215,240,.8)'; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.2, 6, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    },
    // Coração de Osso: coração pálido que pulsa, cercado de fitas
    ruler_b(r, T, col, e, p, fl) {
      const B = e.b, sc = 1 + (B.beat || 0) * 1.1 + Math.sin(T * 5) * .03; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const a = (B.a || 0) * .5 + i * TAU / 6; ctx.strokeStyle = 'rgba(255,245,220,.45)'; ctx.lineWidth = r * .13; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.quadraticCurveTo(Math.cos(a + .7) * r * 1.9, Math.sin(a + .7) * r * 1.9, Math.cos(a + 1.5) * r * 2.4, Math.sin(a + 1.5) * r * 2.4); ctx.stroke(); }
      ctx.save(); ctx.scale(sc, sc); ctx.shadowColor = '#fff2d1'; ctx.shadowBlur = 24;
      const g = ctx.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r * 1.3); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, fl ? '#fff' : '#d4c7ad');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, r * .95); ctx.bezierCurveTo(-r * 1.8, -r * .1, -r * 1, -r * 1.4, 0, -r * .55); ctx.bezierCurveTo(r * 1, -r * 1.4, r * 1.8, -r * .1, 0, r * .95); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#7a6a48'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(122,106,72,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -r * .55); ctx.lineTo(r * .1, -r * .15); ctx.lineTo(-r * .12, r * .15); ctx.lineTo(r * .05, r * .6); ctx.stroke(); ctx.restore();
      eyes(2, r * .9, e, p, -r * .05, .17);
    },
    // Ceifadora Crescente: lua em crescente voltada para você, com foices em órbita
    ruler_c(r, T, col, e, p, fl) {
      const B = e.b, ang = Math.atan2(p.y - e.y, p.x - e.x);
      ctx.shadowColor = '#fff2d1'; ctx.shadowBlur = 20;
      for (let i = 0; i < 3; i++) { const a = B.a + i * TAU / 3; ctx.save(); ctx.translate(Math.cos(a) * r * 2.1, Math.sin(a) * r * 2.1); ctx.rotate(a + Math.PI / 2 + T * 6); ctx.fillStyle = '#fff2d1'; crescent(r * .55); ctx.fill(); ctx.restore(); }
      ctx.save(); ctx.rotate(ang + Math.PI); const g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r * 1.5); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, fl ? '#fff' : '#d4c7ad');
      ctx.fillStyle = g; crescent(r * 1.45); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#7a6a48'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(Math.cos(ang) * r * .35, Math.sin(ang) * r * .35, r * .3, 0, TAU); ctx.fill(); ctx.fillStyle = '#2a2014'; ctx.beginPath(); ctx.arc(Math.cos(ang) * r * .5, Math.sin(ang) * r * .5, r * .15, 0, TAU); ctx.fill();
    },
    // Farol da Névoa: torre cinzenta com um olho-lanterna que varre o palco
    cure_b(r, T, col, e, p, fl) {
      const B = e.b, two = e.hp / e.maxhp < .5;
      for (let k = 0; k < (two ? 2 : 1); k++) { ctx.save(); ctx.rotate(B.ba + k * Math.PI); const g = ctx.createLinearGradient(0, 0, 780, 0); g.addColorStop(0, 'rgba(213,246,255,.6)'); g.addColorStop(1, 'rgba(213,246,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(780, -39.6); ctx.lineTo(780, 39.6); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = fl ? '#fff' : '#3b4650'; ctx.beginPath(); ctx.moveTo(-r * .55, r * 1.6); ctx.lineTo(-r * .38, 0); ctx.lineTo(r * .38, 0); ctx.lineTo(r * .55, r * 1.6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = 'rgba(213,246,255,.22)'; for (let i = 0; i < 3; i++) ctx.fillRect(-r * .5 + i * r * .06, r * (.3 + i * .45), r * (1 - i * .12), r * .16);
      ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.fillStyle = fl ? '#fff' : '#1a2430'; ctx.beginPath(); ctx.arc(0, 0, r * .75, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#d5f6ff'; ctx.beginPath(); ctx.arc(0, 0, r * .48, 0, TAU); ctx.fill(); ctx.fillStyle = '#10222c'; ctx.beginPath(); ctx.arc(Math.cos(B.ba) * r * .2, Math.sin(B.ba) * r * .2, r * .22, 0, TAU); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .5, -r * .5); ctx.lineTo(sx * r * .7, -r * 1.1); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * r * .7, -r * 1.1, 4, 0, TAU); ctx.fill(); }
    },
    // Serafim Cinzento: anjo de pedra com seis asas de penas e um halo
    cure_c(r, T, col, e, p, fl) {
      ctx.translate(0, Math.sin(T * 2) * 5);
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { ctx.save(); ctx.scale(sx, 1); ctx.rotate(-.55 + k * .3 + Math.sin(T * 2 + k) * .05); ctx.fillStyle = fl ? '#fff' : (k % 2 ? 'rgba(213,246,255,.6)' : 'rgba(154,179,194,.8)'); ctx.beginPath(); ctx.ellipse(r * 1.55, 0, r * 1.25, r * .2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(40,60,75,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      const g = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r); g.addColorStop(0, fl ? '#fff' : '#cfd6dc'); g.addColorStop(1, fl ? '#fff' : '#3b4650'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
      ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.strokeStyle = '#d5f6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -r * 1.4, r * .75, r * .2, 0, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0;
      eyes(3, r * 1.15, e, p, -r * .05, .15);
    },
    // Roda do Retorno: roda de espinhos girando, hexágono dourado e núcleo carmesim com um olho
    karma(r, T, col, e, p, fl) {
      const rg = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 2.6); rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, TAU); ctx.fill();
      ctx.save(); ctx.rotate(T * .5); ctx.fillStyle = fl ? '#fff' : '#3a0710'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24, rr = i % 2 ? r * 1.15 : r * 1.55; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.rotate(-T * .8); ctx.strokeStyle = '#ffc15a'; ctx.lineWidth = 2.5; poly(6, r * .95, 0); ctx.stroke(); ctx.restore();
      ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.fillStyle = fl ? '#fff' : col; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      eyes(1, r * 1.6, e, p, 0, .17);
    },
    // Tecelã de Fios: orbe com oito braços de fio terminando em nós dourados
    karma_b(r, T, col, e, p, fl) {
      ctx.lineCap = 'round'; ctx.strokeStyle = col;
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + Math.sin(T * 1.2 + i) * .12, L = r * (1.9 + .25 * Math.sin(T * 2 + i)), ca = Math.cos(a), sa = Math.sin(a);
        ctx.globalAlpha = .85; ctx.lineWidth = r * .09; ctx.beginPath(); ctx.moveTo(ca * r * .6, sa * r * .6); ctx.quadraticCurveTo(Math.cos(a + .5) * r * 1.2, Math.sin(a + .5) * r * 1.2, ca * L, sa * L); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = '#ffc15a'; ctx.beginPath(); ctx.arc(ca * L, sa * L, r * .09, 0, TAU); ctx.fill(); }
      ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.fillStyle = fl ? '#fff' : '#3a0710'; ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,193,90,.7)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 0, r * .8, r * (.25 + i * .22), T * .6 + i * 1.05, 0, TAU); ctx.stroke(); }
      ctx.lineCap = 'butt'; eyes(2, r * 1.1, e, p, -r * .05, .13);
    },
    // Juiz Carmesim: balança de ouro sob um halo, corpo em manto e um olho só
    karma_c(r, T, col, e, p, fl) {
      ctx.translate(0, Math.sin(T * 1.6) * 4);
      ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -r * 1.35, r * .7, r * .18, 0, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.save(); ctx.rotate(Math.sin(T * 1.1) * .22); ctx.strokeStyle = '#ffc15a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-r * 1.7, 0); ctx.lineTo(r * 1.7, 0); ctx.stroke();
      for (const sx of [-1, 1]) { const px = sx * r * 1.7; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px - r * .45, r * .9); ctx.moveTo(px, 0); ctx.lineTo(px + r * .45, r * .9); ctx.stroke();
        ctx.fillStyle = fl ? '#fff' : '#ffc15a'; ctx.beginPath(); ctx.ellipse(px, r * .9, r * .5, r * .13, 0, 0, Math.PI); ctx.fill(); }
      ctx.restore();
      const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, fl ? '#fff' : '#7a1626'); g.addColorStop(1, fl ? '#fff' : '#2a050c'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * .85, r); ctx.lineTo(-r * .85, r); ctx.closePath(); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
      eyes(1, r * 1.4, e, p, -r * .1, .2);
    },
    // Olho do Vazio: olho gigante em amêndoa; a íris gira e a pupila em fenda segue você
    unknown(r, T, col, e, p, fl) {
      const rg = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 2.8); rg.addColorStop(0, col + '66'); rg.addColorStop(1, col + '00'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * 2.8, 0, TAU); ctx.fill();
      const ang = Math.atan2(p.y - e.y, p.x - e.x), open = .75 + .2 * Math.sin(T * 1.3), almond = () => { ctx.beginPath(); ctx.moveTo(-r * 1.5, 0); ctx.quadraticCurveTo(0, -r * 1.3 * open, r * 1.5, 0); ctx.quadraticCurveTo(0, r * 1.3 * open, -r * 1.5, 0); };
      ctx.shadowColor = col; ctx.shadowBlur = 24; almond(); ctx.fillStyle = fl ? '#fff' : '#e6fffb'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.save(); almond(); ctx.clip(); const ix = Math.cos(ang) * r * .35, iy = Math.sin(ang) * r * .22;
      ctx.fillStyle = fl ? '#fff' : col; ctx.beginPath(); ctx.arc(ix, iy, r * .72, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2; ctx.setLineDash([5, 9]); ctx.save(); ctx.translate(ix, iy); ctx.rotate(T * .8); ctx.beginPath(); ctx.arc(0, 0, r * .56, 0, TAU); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
      ctx.fillStyle = '#021214'; ctx.beginPath(); ctx.ellipse(ix, iy, r * .12, r * .6, 0, 0, TAU); ctx.fill(); ctx.restore();
    },
    // Glifo Errante: um ponto de interrogação vivo cercado de orbes
    unknown_b(r, T, col, e, p, fl) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${r * 3.1}px ${FONT}`;
      ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = fl ? '#fff' : col; ctx.fillText('?', 0, -r * .1); ctx.shadowBlur = 0; ctx.strokeStyle = '#a8fff2'; ctx.lineWidth = 2; ctx.strokeText('?', 0, -r * .1);
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
      for (let i = 0; i < 6; i++) { const a = T * 1.4 + i * TAU / 6; ctx.fillStyle = i % 2 ? '#a8fff2' : '#ff3b5c'; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, 6, 0, TAU); ctx.fill(); }
    },
    // Estática: quadrados girando com canais de cor separados e ruído dentro do núcleo
    unknown_c(r, T, col, e, p, fl) {
      for (const [c2, dx] of [['#ff2e88', -5], ['#ff3b5c', 5]]) { ctx.save(); ctx.translate(dx, 0); ctx.globalAlpha = .55; ctx.strokeStyle = c2; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) { const q = r * (1.2 - i * .22); ctx.save(); ctx.rotate(T * (.5 + i * .3) * (i % 2 ? -1 : 1) + i); ctx.strokeRect(-q, -q, q * 2, q * 2); ctx.restore(); } ctx.restore(); }
      ctx.globalAlpha = 1; ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.fillStyle = fl ? '#fff' : '#04181c'; ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); ctx.shadowBlur = 0;
      for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * .85, z = 3 + Math.random() * 7; ctx.fillStyle = Math.random() < .5 ? 'rgba(200,255,248,.8)' : 'rgba(255,255,255,.55)'; ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, z, z * .5); }
      eyes(2, r * 1.1, e, p, -r * .05, .13);
    }
  };

  // ---------- HUD temático (painéis chanfrados, neon ciano/rosa, estrelas) ----------
  const FONT = '"Bahnschrift","Segoe UI",system-ui,sans-serif';
  const chamf = (x, y, w, h, c) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.closePath(); };
  const panel = (x, y, w, h, c, col, a = .82) => { chamf(x, y, w, h, c); const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, `rgba(24,26,80,${a})`); g.addColorStop(1, `rgba(8,10,30,${a})`); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); };
  const gbar = (x, y, w, h, c, k, c1, c2) => {
    chamf(x, y, w, h, c); ctx.fillStyle = 'rgba(2,3,14,.88)'; ctx.fill();
    if (k > 0) { ctx.save(); chamf(x, y, w, h, c); ctx.clip(); const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(x, y, w * Math.min(1, k), h); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w * Math.min(1, k), h * .38); ctx.restore(); }
    chamf(x, y, w, h, c); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  };
  const FITC = new Map();
  const txt = (t, x, y, size, col, al = 'left', wgt = 700, ls = 0, mw = 0) => {
    if ('letterSpacing' in ctx) ctx.letterSpacing = ls + 'px'; ctx.font = `${wgt} ${size}px ${FONT}`;
    if (mw) { const k = t + '|' + size + '|' + wgt + '|' + ls + '|' + mw, f = FITC.get(k);
      if (f) { size = f; ctx.font = `${wgt} ${size}px ${FONT}`; }
      else { while (size > 7 && ctx.measureText(t).width > mw) { size -= .5; ctx.font = `${wgt} ${size}px ${FONT}`; } if (FITC.size > 400) FITC.clear(); FITC.set(k, size); } }   // encolhe o texto para caber (resultado guardado)
    ctx.textAlign = al; ctx.fillStyle = col; ctx.fillText(t, x, y); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  };
  const dia = (x, y, r) => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); };
  const mmss = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  function drawHUD() {
    const p = s.p, col = ch.col, u = Math.max(.8, Math.min(1.15, Math.min(W, H * 1.7) / 1100)), w = W / u, h = H / u, pul = .5 + .5 * Math.sin(s.t * 6);
    // bordas avisam: pouca vida (vermelho) ou chefe chegando
    const lowHp = p.hp / p.max < .3, flash = Math.max(s.hurtT || 0, 0);
    if (lowHp || s.warn > 0 || flash > 0) { const c2 = s.warn > 0 ? (s.bossE ? s.bossE.col : map.boss.col) : '#ff1f4b', a = (s.warn > 0 ? .35 : lowHp ? .18 + .14 * pul : 0) + flash * .5, g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, c2 + '00'); g.addColorStop(1, c2 + 'cc'); ctx.globalAlpha = Math.min(.9, a * (s.warn > 0 ? .5 + .5 * pul : 1)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    ctx.save(); ctx.scale(u, u); ctx.imageSmoothingEnabled = false;

    // --- barra de experiência no topo, em segmentos
    const xk = Math.min(1, p.xp / p.next);
    ctx.fillStyle = 'rgba(2,3,14,.85)'; ctx.fillRect(0, 0, w, 9);
    let g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, col); g.addColorStop(1, '#ffffff'); ctx.fillStyle = g; ctx.fillRect(0, 0, w * xk, 8);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, 0, w * xk, 3);
    ctx.fillStyle = 'rgba(2,3,14,.9)'; for (let i = 1; i < 10; i++) ctx.fillRect(w * i / 10 - 1, 0, 2, 9);
    ctx.fillStyle = col; ctx.globalAlpha = .7; ctx.fillRect(0, 9, w, 1); ctx.globalAlpha = 1;
    if (xk > .01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.fillStyle = '#fff'; star4(w * xk, 4.5, 9, s.t * 2); ctx.fill(); ctx.restore(); }

    // --- retrato + vida
    const px = 14, py = 22; ctx.save(); ctx.beginPath(); ctx.arc(px + 30, py + 30, 29, 0, TAU); ctx.fillStyle = 'rgba(8,10,34,.92)'; ctx.fill(); ctx.clip();
    if (pix && pix.width) { ctx.imageSmoothingEnabled = false; const sh = Math.min(pix.height, pix.width * .98); ctx.drawImage(pix, 0, 0, pix.width, sh, px + 1, py + 2, 58, 58 * sh / pix.width); ctx.imageSmoothingEnabled = true; }   // retrato = sprite pixel do personagem
    else { const sh = Math.min(img.height, img.width * 1.15); ctx.drawImage(img, 0, 0, img.width, sh, px + 3, py + 4, 54, 54 * sh / img.width); }
    ctx.restore();
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px + 30, py + 30, 29, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; dia(px + 52, py + 54, 13); ctx.fill(); ctx.stroke(); txt(String(p.lv), px + 52, py + 59, 13, '#07081a', 'center', 800);
    txt(ch.name.toUpperCase(), px + 72, py + 11, 12, col, 'left', 800, 3);
    const hk = Math.max(0, p.hp) / p.max, hx = px + 72, hy = py + 17, hw = 214, hcol = hk < .3 ? ['#ff1f4b', '#ff6a86'] : ['#ff2e88', '#ff8a5c'];
    gbar(hx, hy, hw, 20, 8, hk, hcol[0], hcol[1]); txt(`${Math.ceil(Math.max(0, p.hp))} / ${p.max}`, hx + hw / 2, hy + 15, 12, '#fff', 'center', 700, 1);
    if (p.inv > 0 && p.inv < 1.2 && Math.floor(s.t * 20) % 2 === 0) { chamf(hx, hy, hw, 20, 8); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = '#ffd23f'; ctx.save(); ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 8; star4(hx + 8, py + 50, 7, s.t); ctx.fill(); ctx.restore();
    txt(String(s.kills), hx + 20, py + 56, 16, '#fff', 'left', 800); const kw = ctx.measureText(String(s.kills)).width; txt('ELIMINADOS', hx + 26 + kw, py + 55, 9, 'rgba(200,210,255,.7)', 'left', 700, 2);
    if (s.shield > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx + hw - 10, py + 50, 7, 0, TAU); ctx.stroke(); txt('ESCUDO', hx + hw - 20, py + 54, 9, '#fff', 'right', 800, 2); }
    else if (s.adr > 0) txt('ADRENALINA', hx + hw, py + 54, 9, PCOL('till'), 'right', 800, 2);

    // --- cronômetro com colchetes (como o logo) + nome do palco
    const cw = 160, cx0 = w / 2 - cw / 2; panel(cx0, 16, cw, 38, 10, 'rgba(62,240,255,.75)', .78);
    txt('[', cx0 + 14, 46, 36, '#3ef0ff', 'center', 100); txt(']', cx0 + cw - 14, 46, 36, '#ff2e88', 'center', 100);
    txt(mmss(Math.floor(s.t)), w / 2, 44, 24, '#fff', 'center', 300, 4); txt(map.name.toUpperCase() + (s.inf ? '  ∞' : ''), w / 2, 67, 10, s.inf ? '#ffd23f' : map.col, 'center', 700, 3);

    // --- barra do chefe
    const be = s.bossE;
    if (be && !be.dead) {
      const bw = Math.min(560, w * .5), bx = w / 2 - bw / 2, by = 100, bk = Math.max(0, be.hp) / be.maxhp;
      panel(bx - 12, by - 20, bw + 24, 58, 10, be.def.col, .8);
      txt('◆ ' + be.def.name.toUpperCase(), bx, by - 5, 13, '#fff', 'left', 800, 3); txt('CHEFE', bx + bw, by - 5, 10, be.def.col, 'right', 800, 3);
      gbar(bx, by + 2, bw, 16, 7, bk, '#ff2e88', be.def.col);
      if (bk > .01) { ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 2, bw * bk, 16); ctx.clip(); const sx2 = bx + ((s.t * 150) % (bw + 120)) - 60, sg = ctx.createLinearGradient(sx2 - 30, 0, sx2 + 30, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.4)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(bx, by + 2, bw, 16); ctx.restore(); }
      ctx.save(); ctx.shadowColor = be.def.col; ctx.shadowBlur = 12; ctx.strokeStyle = be.def.col; ctx.globalAlpha = .65; ctx.lineWidth = 1.5; chamf(bx, by + 2, bw, 16, 7); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.fillStyle = be.def.col; ctx.shadowColor = be.def.col; ctx.shadowBlur = 8; for (const dx of [bx - 9, bx + bw + 9]) { ctx.beginPath(); ctx.moveTo(dx, by + 3); ctx.lineTo(dx + 5, by + 10); ctx.lineTo(dx, by + 17); ctx.lineTo(dx - 5, by + 10); ctx.closePath(); ctx.fill(); } ctx.restore();
      ctx.fillStyle = 'rgba(2,3,14,.9)'; for (const q of [.3, .6]) ctx.fillRect(bx + bw * q - 1, by + 2, 2, 16);
      { const ph = bk < .33 ? 3 : bk < .66 ? 2 : 1; txt(be.def.sub, bx, by + 31, 10, 'rgba(255,255,255,.7)', 'left', 600, 1); txt('FASE ' + ph + ' / 3', bx + bw, by + 31, 10, ph === 3 ? '#ff5a7a' : be.def.col, 'right', 800, 2); }
      if (be.flash > 0) { chamf(bx, by + 2, bw, 16, 7); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(); }
    }

    // --- habilidade especial (E) + ultimate (ESPAÇO) + sinergia ativa
    const c = s.cmb, uw = 270, spw = 236, stack = w < 580, sy = h - 76, ux = stack ? w / 2 - uw / 2 : w / 2 - (spw + 12 + uw) / 2 + spw + 12, sx = stack ? ux : ux - spw - 12, sy2 = stack ? sy - 62 : sy, cy0 = (stack ? sy2 : sy);
    if (c) {
      const rc = RARITY[c.rar].col, pt = comboPartner(c, ch.id); panel(ux, cy0 - 40, uw, 32, 9, rc, .86);
      const im = cuts && cuts[pt]; ctx.save(); ctx.beginPath(); ctx.arc(ux + 22, cy0 - 24, 12, 0, TAU); ctx.fillStyle = 'rgba(8,10,34,.95)'; ctx.fill(); ctx.clip(); if (im && im.width) ctx.drawImage(im, 0, 0, im.width, im.width * 1.1, ux + 9, cy0 - 37, 26, 28); ctx.restore();
      ctx.strokeStyle = PCOL(pt); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ux + 22, cy0 - 24, 12, 0, TAU); ctx.stroke();
      txt('✦ ' + c.name.toUpperCase(), ux + 42, cy0 - 20, 12, '#fff', 'left', 800, 2, uw - 42 - 82); txt(RARITY[c.rar].n, ux + uw - 12, cy0 - 20, 9, rc, 'right', 800, 2);
    }
    const abil = (x, y, aw, name, st, key, icon, acol, ult) => {
      const rdy = st.cd <= 0, k = 1 - st.cd / st.max;
      if (rdy) { chamf(x - 2, y - 2, aw + 4, 60, 13); ctx.strokeStyle = acol; ctx.globalAlpha = .35 + .3 * pul; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha = 1; } panel(x, y, aw, 56, 12, rdy ? '#ffffff' : 'rgba(255,255,255,.4)', .88);
      ctx.fillStyle = rdy ? acol : '#3a3a68'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; dia(x + 28, y + 28, ult ? 17 : 15); ctx.fill(); ctx.stroke(); txt(icon, x + 28, y + 35, ult ? 19 : 17, rdy ? '#07081a' : '#aab', 'center', 800);
      txt(name.toUpperCase(), x + 52, y + 20, ult ? 13 : 12, '#fff', 'left', 800, 1, aw - 52 - 68);
      txt(rdy ? '[' + key + ']' : st.cd.toFixed(1) + 's', x + aw - 12, y + 20, 11, rdy ? acol : 'rgba(200,210,255,.7)', 'right', 800, 1);
      gbar(x + 52, y + 30, aw - 66, 14, 6, k, rdy ? acol : '#4a4a8a', rdy ? '#ffffff' : '#7a7ac0');
    };
    const kl = a => Settings.label(Settings.primary(a)).toUpperCase();      // HUD acompanha o mapeamento de teclas das configurações
    abil(sx, sy2, spw, ch.sp.n, s.sp, kl('sp'), '✦', ch.acc, false);
    abil(ux, sy, uw, c ? c.u.n : ch.sk.n, s.sk, kl('ult'), '★', ch.col, true);

    // --- buffs ativos (etiquetas)
    const tags = []; const B = s.b;
    if (B.rage > 0) tags.push(['FÚRIA', '#ff4d4d', B.rage]); if (B.hy > 0) tags.push(['IMPULSO', PACC('hyuna'), B.hy]); if (B.lk > 0) tags.push(['SÍNDROME', '#b57bff', B.lk]); if (B.vv > 0) tags.push(['ESCUDO', '#a56bff', B.vv]); if (B.cl > 0) tags.push(['FRENESI ×4', '#ffe066', B.cl]); if (B.fz > 0) tags.push(['FUGA', '#6ec8ff', B.fz]); if (B.hr > 0) tags.push(['ADRENALINA', '#ffe066', B.hr]); if (B.sac > 0) tags.push(['SACRIFÍCIO ×3', '#ffd23f', B.sac]);
    if (s.imm > 0 && !B.sac) tags.push(['IMUNE', '#fff2b0', s.imm]); if (s.pacify > 0) tags.push(['PALCO', '#c9b8ff', s.pacify]); if (s.freeze > 0) tags.push(['TEMPO PARADO', '#ff7a8c', s.freeze]); if ((s.cs || 0) > 0) tags.push(['CORAGEM ×' + s.cs, PACC('hyuna'), s.csT]); if ((s.stk || 0) > 0 && s.zone) tags.push(['TRANSFUSÃO ×' + s.stk, '#ff6a5c', 9]); if (s.absorb && s.absorb.t > 0) tags.push(['ABSORVENDO', PCOL('hyuna'), s.absorb.t]);
    tags.forEach((q, i) => { const tx = px + 72 + (i % 3) * 78, ty = py + 64 + Math.floor(i / 3) * 16; chamf(tx, ty, 74, 14, 4); ctx.fillStyle = 'rgba(8,10,34,.8)'; ctx.fill(); ctx.strokeStyle = q[1]; ctx.lineWidth = 1; ctx.stroke(); txt(q[0], tx + 37, ty + 10.5, 8, q[1], 'center', 800, 1, 68); });

    // --- armas e melhorias
    const chips = [['♪', s.w.mic, ch.weapon], ['◎', s.w.wave, 'Onda'], ['✦', s.w.orbit, 'Holofotes']].filter((q, i) => !i || q[1] > 0); if (p.mag > 0) chips.push(['⌖', p.mag, 'Ímã']);
    chips.forEach((q, i) => { const x = 14 + i * 46, y = h - 66; panel(x, y, 40, 46, 8, col, .84); txt(q[0], x + 20, y + 24, 20, '#fff', 'center', 800);
      for (let j = 0; j < MAXLV; j++) { ctx.fillStyle = j < q[1] ? col : 'rgba(255,255,255,.18)'; ctx.fillRect(x + 6 + j * 5, y + 33, 4, 5); } });
    { const dq = s.dsh, x = 14 + chips.length * 46, y = h - 66, rdy = dq.cd <= 0; panel(x, y, 40, 46, 8, rdy ? '#ffffff' : 'rgba(255,255,255,.3)', .84); txt('⇢', x + 20, y + 24, 20, rdy ? '#fff' : 'rgba(200,210,255,.5)', 'center', 800);
      txt(rdy ? kl('dash') : dq.cd.toFixed(1), x + 20, y + 40, 8, rdy ? col : 'rgba(200,210,255,.7)', 'center', 800); }
    // --- carta de tarô: progresso de desbloqueio ou nível atual
    const T = TAROT[ch.id], rec = T && cb.tarot && cb.tarot[ch.id], ti = tarotImg && tarotImg[ch.id];
    if (rec && rec.u) { const x = 14, y = h - 136; panel(x, y - 2, 46, 66, 8, col, .9); if (ti && ti.width) ctx.drawImage(ti, x + 4, y + 2, 38, 38 * ti.height / ti.width); ctx.globalAlpha = s.tr.tier ? 1 : .55;
      for (let j = 0; j < 3; j++) { ctx.fillStyle = j < s.tr.tier ? '#ffd23f' : 'rgba(255,255,255,.25)'; dia(x + 12 + j * 11, y + 56, 4); ctx.fill(); } ctx.globalAlpha = 1; }
    else if (rec) { const x = 14, y = h - 112, kk = Math.min(1, rec.p / T.goal); panel(x, y, 150, 34, 8, 'rgba(255,255,255,.3)', .8); txt('TARÔ · ' + T.n.toUpperCase(), x + 8, y + 13, 9, '#fff', 'left', 800, 1, 134); gbar(x + 8, y + 19, 134, 8, 4, kk, col, '#ffffff'); }
    ctx.restore();
  }
  function drawBan() {
    const b = s.ban; if (!b || b.t <= 0) return; const k = b.t / b.max, a = Math.min(1, k * 3, (1 - k) * 8 + .2), col = b.col || ch.col, big = b.sub && b.sub.startsWith('CHEFE DO');
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center'; const len = b.txt.length, fs = Math.min(46 + (1 - k) * 14, W * .92 / (len * .82 + 4)), yy = H * .24 - (1 - k) * 18;
    ctx.font = `800 ${fs}px ${FONT}`; if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(fs / 6) + 'px';
    ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = '#fff'; ctx.fillText(b.txt, W / 2, yy); ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeText(b.txt, W / 2, yy);
    if (b.sub) { ctx.font = `700 ${Math.max(11, fs * .3)}px ${FONT}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '5px'; ctx.fillStyle = col; ctx.fillText(b.sub, W / 2, yy + fs * .6); }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
  }

  // ---------- regras especiais de cada palco ----------
  // Karma: toda vez que você sofre dano, uma onda de retribuição devolve golpes aos aliens por perto
  function karmaWave(d) {
    const p = s.p, R = 190, dm = (14 + d * 2.2) * s.dmg;
    for (const q of s.en) if (!q.dead && hyp(q.x - p.x, q.y - p.y) < R + q.r) hurt(q, dm, '#ff4757');
    s.fx.push({ x: p.x, y: p.y, r: R, life: .5, col: '#ff4757' }); s.fx.push({ x: p.x, y: p.y, r: R * .6, life: .35, col: '#ffc15a' }); burst(p.x, p.y, '#ff4757', 14, 220, .5, 3);
  }
  function mapTick(dt) {
    const p = s.p;
    if (map.id === 'unknown') {         // Anomalia: a cada 25s algo inesperado acontece (quase sempre a seu favor)
      s.anoT = (s.anoT ?? 20) - dt;
      if (s.anoT <= 0 && !(s.ban && s.ban.t > 0)) {
        s.anoT = 25; const k = Math.floor(Math.random() * 4), COL = '#38e0d0', B = ['CHUVA DE NOTAS', 'CURA', 'ALIENS LENTOS', 'EMBOSCADA'][k];
        if (k === 0) for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, d = 50 + Math.random() * 130; dropGem(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 2); }
        else if (k === 1) { p.hp = Math.min(p.max, p.hp + p.max * .18); burst(p.x, p.y, '#38e0d0', 18, 170, .6, 3); }
        else if (k === 2) for (const q of s.en) slowE(q, 6, .45);
        else for (let i = 0; i < 8; i++) { const q = offscreenPos(70); minion('fast', q.x, q.y); }
        s.ban = { txt: 'ANOMALIA', t: 1.6, max: 1.6, col: COL, sub: B }; s.fl = { col: COL, t: .35, max: .35 };
      }
    }
    if (map.id === 'blacksorrow') {
      s.bubT = (s.bubT ?? 8) - dt;
      if (s.bubT <= 0 && s.bub.length < 3) { s.bubT = 18; const a = Math.random() * TAU, d = 180 + Math.random() * 160; const bq = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }; clampXY(bq, 30); s.bub.push(bq); }
      for (const b of s.bub) if (hyp(b.x - p.x, b.y - p.y) < p.r + 24) { b.got = 1; s.shield = 1; burst(b.x, b.y, '#fff', 14, 160, .5, 3); }
      compact(s.bub, b => !b.got);
    }
    if (map.id === 'cure') {
      s.strT = (s.strT ?? 3) - dt;
      if (s.strT <= 0 && s.en.length) { s.strT = 3.5; const c = s.en.filter(e => hyp(e.x - p.x, e.y - p.y) < 500), o = c.length ? c[Math.floor(Math.random() * c.length)] : null;
        if (o) s.eff.push({ t: 0, life: .7, x: o.x, y: o.y, boom: 0,
          upd(e) { if (!e.boom && e.t >= .3) { e.boom = 1; for (const q of s.en) if (hyp(q.x - e.x, q.y - e.y) < 85 + q.r) hurt(q, 45 * s.dmg, '#bff'); burst(e.x, e.y, '#bff', 16, 200, .5, 4); s.shake = Math.max(s.shake, .1); } },
          draw(e) { ctx.save(); const w = e.t < .3 ? 6 + e.t * 40 : 40 * (1 - (e.t - .3) / .4); ctx.globalAlpha = e.t < .3 ? .5 : Math.max(0, 1 - (e.t - .3) / .4);
            const g = ctx.createLinearGradient(0, e.y - 700, 0, e.y); g.addColorStop(0, 'rgba(190,240,255,0)'); g.addColorStop(1, '#dff'); ctx.fillStyle = g; ctx.fillRect(e.x - w / 2, e.y - 700, w, 700);
            ctx.strokeStyle = '#bff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(e.x, e.y, 85, 85 * .35, 0, 0, TAU); ctx.stroke(); ctx.restore(); } }); }
    }
  }

  // ---------- animação de morte própria de cada personagem ----------
  function deathFx() {
    const p = s.p, c = ch.col, id = ch.id, g = (n, glyph, sp, life, size, vy = 0) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random());
      s.pt.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + vy, life, max: life, col: c, size, g: glyph }); } };
    burst(p.x, p.y, c, 40, 260, .9, 4);
    if (id === 'sua') { g(0); for (let i = 0; i < 14; i++) s.pt.push({ x: p.x + (Math.random() - .5) * 50, y: p.y, vx: (Math.random() - .5) * 40, vy: -60 - Math.random() * 90, life: 1.4, max: 1.4, col: c, size: 14, g: '♪' }); s.fx.push({ x: p.x, y: p.y, r: 150, life: .8, col: c }); }
    else if (id === 'mizi') { g(16, '/', 320, .8, 14); g(10, '\\', 320, .8, 14); s.fx.push({ x: p.x, y: p.y, r: 90, life: .5, col: c }); }
    else if (id === 'till') { g(18, '▪', 300, .9, 8); for (let i = 0; i < 4; i++) s.fx.push({ x: p.x, y: p.y, r: 30 + i * 28, life: .25 + i * .12, col: c }); }
    else if (id === 'luka') { g(20, '★', 240, 1.2, 12, 120); s.fx.push({ x: p.x, y: p.y, r: 120, life: .6, col: c }); }
    else if (id === 'ivan') { g(22, '◆', 300, 1, 12, 60); s.fx.push({ x: p.x, y: p.y, r: 100, life: .5, col: c }); }
    else if (id === 'hyuna') { for (let i = 0; i < 4; i++) s.fx.push({ x: p.x, y: p.y, r: 120 + i * 110, life: .5 + i * .3, col: c }); g(14, '●', 340, 1, 14); s.shake = .9; }
  }

  function stepFx(dt) {
    if (s.fl) s.fl.t -= dt; if (s.ban) s.ban.t -= dt;
    if (s.cut) { const c = s.cut; c.t += dt;
      if (c.t >= c.max) s.cut = null;
      else if (cuts[c.id] && cuts[c.id].width) { const k = c.t / c.max, g = cutGeo(c), mote = (n, up) => { for (let i = 0; i < n; i++) s.cp.push({ x: g.cx + (Math.random() - .5) * g.ww * .95, y: g.by - Math.random() * g.hh * .95, vx: (Math.random() - .5) * 40, vy: -(35 + Math.random() * up), life: .9 + Math.random() * .5, max: 1.4, col: Math.random() < .5 ? c.col : '#ffffff', size: 3 + Math.random() * 7 }); };
        if (!c.dis && k > .4) { c.dis = 1; mote(40, 150); }                                  // explosão de faíscas quando começa a dissolver
        if (k > .36) { c.em = (c.em || 0) + dt * 60; while (c.em >= 1) { c.em--; mote(1, 110); } } } }
    for (const q of s.cp) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; } compact(s.cp, q => q.life > 0);
    for (const f of s.fx) f.life -= dt; compact(s.fx, f => f.life > 0);
    for (const g of s.gh) g.life -= dt; compact(s.gh, g => g.life > 0);
    { const cap = RS < .8 ? 300 : 600; if (s.pt.length > cap) s.pt.splice(0, s.pt.length - cap); }
    for (const q of s.pt) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    compact(s.pt, q => q.life > 0);
    for (const q of s.dn) { q.t += dt; q.x += q.vx * dt; q.y -= Math.max(8, 70 - q.t * 90) * dt; } compact(s.dn, q => q.t < .9);
  }

  const eyes = (ne, r, e, p, y0, sz) => { const ang = Math.atan2(p.y - e.y, p.x - e.x), er = r * sz;
    for (let i = 0; i < ne; i++) { const ex = (i - (ne - 1) / 2) * r * .62;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, y0, er, er * 1.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#100818'; ctx.beginPath(); ctx.arc(ex + Math.cos(ang) * er * .4, y0 + Math.sin(ang) * er * .4, er * .55, 0, TAU); ctx.fill(); } };
  const NE = { grunt: 2, fast: 1, tank: 3, boss: 5 };
  const crescent = R => { ctx.beginPath(); ctx.arc(0, 0, R, .863, TAU - .863); ctx.arc(R * .4, 0, R * .8, -1.256, 1.256, true); ctx.closePath(); };
  const poly = (n, r, rot) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
  // ================= v15: cada tipo de inimigo tem corpo próprio; o palco define cores, material e enfeites =================
  // Para ninguém se perder no cenário: base escura difusa + contorno duplo (escuro por fora, claro por dentro) + cores que contrastam com o fundo de cada palco.
  const KIND_ACC = { grunt: '#ffffff', fast: '#ffe14d', tank: '#ff8a3d', shooter: '#ff4d6d', charger: '#ff4d6d', exploder: '#ff9d2e', splitter: '#b9ff6a', weaver: '#7df9ff', swarm: '#ffd23f', sniper: '#ff2e5c', native: '#ffffff' };
  const DARKSPR = (() => { let c = null; return () => c || (c = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(4,4,14,.62)'); gr.addColorStop(.6, 'rgba(4,4,14,.38)'); gr.addColorStop(1, 'rgba(4,4,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return k; })()); })();
  const GLOWC = {}; const glowSpr = col => GLOWC[col] || (GLOWC[col] = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), gr = g.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, col + 'aa'); gr.addColorStop(.5, col + '44'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return k; })());
  // corpos: traçam o contorno (path) já virado para o jogador (a = ângulo até ele)
  const BODY = {
    grunt(r, t, a, e) { ctx.beginPath(); for (let i = 0; i <= 28; i++) { const q = i * TAU / 28, rr = r * (1.02 + .07 * Math.sin(3 * q + t * .9 + e.ph)); ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr * .94); } ctx.closePath(); },
    fast(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r * 1.65, 0); ctx.bezierCurveTo(r * .9, -r * .95, -r * .3, -r * .85, -r * .95, -r * .5); ctx.lineTo(-r * 1.25, 0); ctx.lineTo(-r * .95, r * .5); ctx.bezierCurveTo(-r * .3, r * .85, r * .9, r * .95, r * 1.65, 0); ctx.closePath(); ctx.restore(); },
    tank(r, t) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + .26; ctx.lineTo(Math.cos(q) * r * 1.18, Math.sin(q) * r * 1.18); } ctx.closePath(); },
    shooter(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.arc(0, 0, r * .95, 0, TAU); ctx.moveTo(r * .55, -r * .26); ctx.rect(r * .55, -r * .26, r * 1.05, r * .52); ctx.restore(); },
    charger(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-r * 1.1, -r * .7); ctx.lineTo(r * .5, -r * 1.05); ctx.lineTo(r * 1.15, -r * .35); ctx.lineTo(r * 1.15, r * .35); ctx.lineTo(r * .5, r * 1.05); ctx.lineTo(-r * 1.1, r * .7); ctx.closePath();
      for (const sg of [-1, 1]) { ctx.moveTo(r * .4, sg * r * .78); ctx.lineTo(r * 1.1, sg * r * 1.32); ctx.lineTo(r * 1.62, sg * r * .6); ctx.lineTo(r * 1.05, sg * r * .32); ctx.closePath(); } ctx.restore(); },
    exploder(r, t, a, e) { const f = e.fuse > 0, pu = 1 + .09 * Math.sin(t * (f ? 9 : 3)); ctx.beginPath(); for (let i = 0; i < 20; i++) { const q = i * TAU / 20 + t * .06, rr = r * pu * (i % 2 ? .82 : 1.32); ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); },
    splitter(r, t, a) { ctx.save(); ctx.rotate(a + Math.PI / 2); const sw = Math.sin(t * 1.6) * r * .06; ctx.beginPath(); ctx.arc(-r * .56 - sw, 0, r * .8, 0, TAU); ctx.moveTo(r * .56 + sw + r * .8, 0); ctx.arc(r * .56 + sw, 0, r * .8, 0, TAU); ctx.restore(); },
    weaver(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); const n = 10; for (let i = 0; i <= n; i++) { const x = -r * 1.5 + i * r * 3 / n, w = Math.sin(t * 1.4 - i * .7) * r * .22; ctx.lineTo(x, -r * .62 * Math.sin(Math.PI * i / n) * 1 - w * .3 + w); }
      for (let i = n; i >= 0; i--) { const x = -r * 1.5 + i * r * 3 / n, w = Math.sin(t * 1.4 - i * .7) * r * .22; ctx.lineTo(x, r * .62 * Math.sin(Math.PI * i / n) + w); } ctx.closePath(); ctx.restore(); },
    swarm(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(0, -r * .95); ctx.lineTo(-r * 1.1, 0); ctx.lineTo(0, r * .95); ctx.closePath(); ctx.restore(); },
    sniper(r, t, a) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r * 1.9, 0); ctx.lineTo(r * .3, -r * .8); ctx.lineTo(-r * 1.0, -r * .55); ctx.lineTo(-r * 1.35, 0); ctx.lineTo(-r * 1.0, r * .55); ctx.lineTo(r * .3, r * .8); ctx.closePath(); ctx.restore(); }
  };
  // quantos olhos e onde (em coordenadas viradas para o jogador): [n, x, tamanho]
  const EYE = { grunt: [2, .32, .2], fast: [1, .5, .22], tank: [3, .3, .15], shooter: [1, .1, .26], charger: [2, .6, .17], exploder: [1, .0, .3], splitter: [2, .5, .2], weaver: [1, .75, .24], swarm: [1, .35, .3], sniper: [1, .55, .22], native: [1, .15, .3] };
  function eyes2(k, r, a, e, ex2) {
    const [n, x0, sz] = EYE[k] || EYE.grunt, er = r * sz; ctx.save(); ctx.rotate(a);
    for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * r * (k === 'splitter' ? 1.12 : .5);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(r * x0, y, er * 1.1, er * 1.25, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = k === 'sniper' || k === 'charger' ? '#ff1744' : '#100818'; ctx.beginPath(); ctx.arc(r * x0 + er * .45, y, er * .62, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // temas dos palcos: cores que contrastam com o fundo + enfeites do material de cada espécie
  const TH = {
    clementis: { c: ['#3b0a52', '#d62a95', '#ff9bd6'], rim: '#fff3fb',       // água-viva: cores fortes de magenta sobre o céu azul-petróleo e coral
      back(r, k, t, e) { const n = { fast: 2, tank: 6, charger: 4, splitter: 3 }[k] || 4; ctx.strokeStyle = 'rgba(255,170,225,.85)'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, r * .13);
        for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * r * 1.8 / n; ctx.beginPath(); ctx.moveTo(ox, r * .5); ctx.bezierCurveTo(ox + Math.sin(t + i) * r * .5, r * 1.1, ox - Math.sin(t + i) * r * .5, r * 1.6, ox + Math.sin(t * 1.3 + i) * r * .4, r * 2.1); ctx.stroke(); } },
      front(r, k, t) { ctx.strokeStyle = 'rgba(70,0,80,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * .55, -r * .35); ctx.quadraticCurveTo(-r * .15, -r * .8, 0, -r * .3); ctx.quadraticCurveTo(r * .3, -r * .8, r * .6, -r * .3); ctx.stroke(); } },
    blinkgone: { c: ['#2a0a1c', '#ff3d7f', '#ffb3cf'], rim: '#ffeaf2',       // cristal neon: rosa e laranja quentes sobre o túnel azul
      back(r, k, t, e) { if (Math.sin(t * .7 + e.ph * 3) > .86) { ctx.strokeStyle = '#18e0ff'; ctx.lineWidth = 2; ctx.globalAlpha = .8; ctx.strokeRect(-r * 1.1 + 5, -r * 1.1, r * 2.2, r * 2.2); ctx.globalAlpha = 1; } },
      front(r, k, t) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; for (const y of [-.45, 0, .45]) { ctx.beginPath(); ctx.moveTo(-r * .8, r * y); ctx.lineTo(r * .8, r * y); ctx.stroke(); }
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; const q = r * 1.5, l = r * .35; ctx.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(sx * q, sy * (q - l)); ctx.lineTo(sx * q, sy * q); ctx.lineTo(sx * (q - l), sy * q); } ctx.stroke(); } },
    blacksorrow: { c: ['#0c0f1c', '#7e8aa6', '#f4f7ff'], rim: '#ffffff',       // esfera de aço com brilho e lágrima vermelha
      back(r, k, t, e) { const nb = k === 'tank' ? 3 : 2; ctx.fillStyle = 'rgba(235,240,255,.8)'; ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.5; for (let i = 0; i < nb; i++) { const q = t * .5 + i * TAU / nb; ctx.beginPath(); ctx.arc(Math.cos(q) * r * 1.65, Math.sin(q) * r * 1.65, r * .22, 0, TAU); ctx.fill(); ctx.stroke(); } },
      front(r, k, t) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-r * .4, -r * .5, r * .26, r * .14, -.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff2e4a'; ctx.beginPath(); ctx.moveTo(0, r * .95); ctx.quadraticCurveTo(r * .3, r * 1.35, 0, r * 1.6 + Math.sin(t) * 3); ctx.quadraticCurveTo(-r * .3, r * 1.35, 0, r * .95); ctx.fill(); } },
    ruler: { c: ['#25071a', '#a3203f', '#ff7a95'], rim: '#ffe9a8',            // mariposa-lua escura com borda dourada (o chão é cor de osso)
      back(r, k, t, e) { const w = Math.sin(t * 2) * .35; ctx.fillStyle = 'rgba(120,40,150,.72)'; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * r * .5, -r * .1); ctx.quadraticCurveTo(sx * r * 1.9, -r * (.9 + w), sx * r * 1.7, r * (.4 - w * .5)); ctx.quadraticCurveTo(sx * r * 1.1, r * .3, sx * r * .5, r * .3); ctx.fill(); ctx.stroke(); } },
      front(r, k, t) { ctx.strokeStyle = '#ffd86a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, -r * 1.45, r * .5, r * .15, 0, 0, TAU); ctx.stroke(); } },
    cure: { c: ['#06222c', '#17a3c0', '#a6f6ff'], rim: '#ffffff',              // disco com cúpula e luzes âmbar
      back(r, k, t) { ctx.fillStyle = 'rgba(160,240,255,.22)'; ctx.beginPath(); ctx.moveTo(-r * .45, r * .5); ctx.lineTo(r * .45, r * .5); ctx.lineTo(r * 1, r * 1.9); ctx.lineTo(-r * 1, r * 1.9); ctx.fill(); },
      front(r, k, t) { for (let i = 0; i < 6; i++) { const q = t * .8 + i * TAU / 6; ctx.fillStyle = Math.sin(q * 2) > 0 ? '#fff' : '#ffb02e'; ctx.beginPath(); ctx.arc(Math.cos(q) * r * .85, Math.sin(q) * r * .85, Math.max(2, r * .12), 0, TAU); ctx.fill(); }
        ctx.strokeStyle = '#a6f6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -r * 1.05); ctx.lineTo(0, -r * 1.55); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -r * 1.55, 3, 0, TAU); ctx.fill(); } },
    karma: { c: ['#071a52', '#2f7bff', '#bfe3ff'], rim: '#eaf6ff',              // fogo azul: complementar ao vermelho do palco
      back(r, k, t, e) { const f = Math.sin(t * 3 + e.ph) * r * .15; ctx.fillStyle = 'rgba(120,190,255,.7)'; for (let i = -1; i <= 1; i++) { const h = r * (1.0 + .35 * Math.sin(t * 2.7 + i * 2 + e.ph)) * (i ? .8 : 1.25); ctx.beginPath(); ctx.moveTo(i * r * .55 - r * .3, -r * .5); ctx.quadraticCurveTo(i * r * .55 + f, -r * .5 - h * .6, i * r * .55 + f * 1.4, -r * .5 - h); ctx.quadraticCurveTo(i * r * .55 + r * .1, -r * .5 - h * .4, i * r * .55 + r * .3, -r * .5); ctx.fill(); } },
      front(r, k, t) { ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const q = t * .9 + i * TAU / 3; ctx.beginPath(); ctx.arc(Math.cos(q) * r * 1.45, Math.sin(q) * r * 1.2, Math.max(1.8, r * .1), 0, TAU); ctx.fill(); } } },
    unknown: { c: ['#2a0a3c', '#a63fe6', '#f3dcff'], rim: '#ffffff',            // orbe do vazio claro, com ruído e olho em fenda
      back(r, k, t, e) { if (Math.sin(t * .8 + e.ph * 3) > .78) for (const [c2, dx] of [['#ff2e88', -4], ['#18e0ff', 4]]) { ctx.save(); ctx.translate(dx, 0); ctx.globalAlpha = .7; ctx.strokeStyle = c2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, TAU); ctx.stroke(); ctx.restore(); } },
      front(r, k, t) { ctx.fillStyle = '#fff'; const nq = k === 'fast' ? 3 : k === 'tank' ? 7 : 5; for (let i = 0; i < nq; i++) { const q = t * .5 + i * TAU / nq, d = r * (1.5 + .12 * Math.sin(t * 2 + i)); ctx.fillRect(Math.cos(q) * d - 2, Math.sin(q) * d - 2, 4, 4); } } }
  };
  // ================= v16: cada palco tem uma família própria de silhuetas (grunt/fast/tank/shooter) e uma espécie nativa =================
  const FK = { grunt: [1, 1], fast: [1.5, .72], tank: [1.22, 1.22], shooter: [1, 1] };      // esticar/encolher a forma base de cada tipo
  const FAMS = {
    clementis(r, t, a, e, sx, sy) {           // água-viva: cúpula na frente e borda ondulada atrás
      ctx.save(); ctx.rotate(a); ctx.scale(sx, sy); ctx.beginPath(); ctx.arc(0, 0, r * 1.02, -1.5708, 1.5708);
      for (let i = 0; i <= 4; i++) ctx.lineTo(-r * .62 + Math.sin(t * 1.6 + i * 1.3 + e.ph) * r * .16 * (i % 2 ? 1 : -1), r - i * r * .5);
      ctx.closePath(); ctx.restore(); },
    blinkgone(r, t, a, e, sx, sy, k) {        // cristais angulosos
      ctx.save(); ctx.rotate(a + (k === 'tank' ? .39 : 0)); ctx.scale(sx, sy); const n = k === 'fast' ? 3 : k === 'tank' ? 8 : k === 'shooter' ? 5 : 4, R = r * 1.15; ctx.beginPath();
      for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.lineTo(Math.cos(q) * R, Math.sin(q) * R); } ctx.closePath(); ctx.restore(); },
    blacksorrow(r, t, a, e, sx, sy, k) {      // gotas e esferas de prata
      ctx.save(); ctx.rotate(a); ctx.scale(sx, sy); ctx.beginPath();
      if (k === 'tank' || k === 'shooter') ctx.arc(0, 0, r, 0, TAU); else { ctx.arc(0, 0, r * .95, -2.4, 2.4); ctx.lineTo(-r * 1.9, 0); ctx.closePath(); } ctx.restore(); },
    ruler(r, t, a, e, sx, sy) { ctx.save(); ctx.rotate(a); ctx.scale(sx, sy); crescent(r * 1.15); ctx.restore(); },   // luas crescentes
    cure(r, t, a, e, sx, sy, k) {             // discos voadores achatados
      ctx.beginPath(); ctx.ellipse(0, 0, r * (k === 'fast' ? 1.5 : 1.4), r * (k === 'fast' ? .5 : .68), 0, 0, TAU);
      if (k === 'shooter') { ctx.moveTo(-r * .5, -r * .35); ctx.arc(0, -r * .35, r * .5, Math.PI, 0); } },
    karma(r, t, a, e, sx, sy, k) {            // chamas
      const w = k === 'fast' ? .75 : k === 'tank' ? 1.25 : 1, h = k === 'fast' ? 1.3 : k === 'tank' ? 1.15 : 1, f = Math.sin(t * 3 + e.ph) * r * .15;
      ctx.beginPath(); ctx.moveTo(f, -r * 1.7 * h); ctx.bezierCurveTo(r * .5 * w, -r * .7 * h, r * 1.1 * w, -r * .1, r * .8 * w, r * .55 * h);
      ctx.bezierCurveTo(r * .55 * w, r * 1.1 * h, -r * .55 * w, r * 1.1 * h, -r * .8 * w, r * .55 * h); ctx.bezierCurveTo(-r * 1.1 * w, -r * .1, -r * .5 * w, -r * .7 * h, f, -r * 1.7 * h); ctx.closePath(); },
    unknown(r, t, a, e, sx, sy) {             // olhos em forma de amêndoa
      ctx.beginPath(); ctx.moveTo(-r * 1.35 * sx, 0); ctx.quadraticCurveTo(0, -r * 1.7 * sy, r * 1.35 * sx, 0); ctx.quadraticCurveTo(0, r * 1.7 * sy, -r * 1.35 * sx, 0); ctx.closePath(); }
  };
  // espécies nativas (corpos maiores e mais elaborados que os comuns)
  const NATB = {
    clementis(r, t, a, e) {                   // Medusa Sináptica: cúpula grande com tentáculos
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.arc(0, 0, r * 1.15, -1.5708, 1.5708);
      for (let i = 0; i <= 5; i++) ctx.lineTo(-r * .5 + Math.sin(t * 1.4 + i + e.ph) * r * .15 * (i % 2 ? 1 : -1), r * 1.15 - i * r * .46); ctx.closePath();
      for (let i = -1; i <= 1; i++) { const y0 = i * r * .55, w = Math.sin(t * 2 + i * 1.7 + e.ph) * r * .5; ctx.moveTo(-r * .5, y0 - r * .12); ctx.lineTo(-r * 2, y0 + w); ctx.lineTo(-r * .5, y0 + r * .12); ctx.closePath(); }
      ctx.restore(); },
    blinkgone(r, t, a, e) {                   // Glitch: blocos deslocados
      const j = Math.sin(t * 3 + e.ph) * r * .15; ctx.beginPath(); ctx.rect(-r * 1.1, -r * 1.1, r * 2.2, r * .85); ctx.rect(-r * .8 + j, -r * .3, r * 2, r * .7); ctx.rect(-r * 1.2, r * .45, r * 1.7, r * .65); },
    blacksorrow(r) {                          // Lágrima: gota em pé
      ctx.beginPath(); ctx.moveTo(0, -r * 1.8); ctx.bezierCurveTo(r * .3, -r * .9, r * .95, -r * .2, r * .95, r * .35); ctx.arc(0, r * .35, r * .95, 0, Math.PI); ctx.bezierCurveTo(-r * .95, -r * .2, -r * .3, -r * .9, 0, -r * 1.8); ctx.closePath(); },
    ruler(r, t, a) {                          // Mariposa-lua: asas abertas
      const w = Math.sin(t * 2.2) * r * .25; ctx.save(); ctx.rotate(a); ctx.beginPath();
      for (const sg of [-1, 1]) { ctx.moveTo(r * .5, 0); ctx.quadraticCurveTo(-r * .2, sg * (r * 1.9 + w), -r * 1.1, sg * r * .9); ctx.quadraticCurveTo(-r * .6, sg * r * .2, -r * .9, 0); ctx.closePath(); }
      ctx.restore(); },
    cure(r) {                                 // Disco: nave com cúpula
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * .6, 0, 0, TAU); ctx.moveTo(-r * .6, -r * .25); ctx.arc(0, -r * .25, r * .6, Math.PI, 0); },
    karma(r, t, a, e) {                       // Brasa: cometa com cauda em zigue-zague
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.arc(0, 0, r * .9, -1.9, 1.9);
      for (let i = 1; i <= 3; i++) ctx.lineTo(-r * (.9 + i * .55), (i % 2 ? .5 : -.5) * r * (1 - i * .2) + Math.sin(t * 5 + i + e.ph) * r * .12); ctx.closePath(); ctx.restore(); },
    unknown(r) { ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); }      // Vigia: olho enorme
  };

  // ================= v18: cores seguras, brilho, visual alienígena dos inimigos, aura dos chefes e barra de vida =================
  const norm = c => /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : '#ffffff';
  const GSM = new Map(), RGBM = new Map();
  const GS = c => { let g = GSM.get(c); if (!g) { g = glowSpr(norm(c)); GSM.set(c, g); } return g; };
  const hexA = (c, a) => { let q = RGBM.get(c); if (!q) { const n = parseInt(norm(c).slice(1), 16); q = `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},`; RGBM.set(c, q); } return q + a + ')'; };
  // sprites de gradiente prontos (sombra, gloss e íris): desenhar um bitmap é bem mais barato do que criar gradientes a cada quadro
  const mkSpr = (n, paint) => { const k = document.createElement('canvas'); k.width = k.height = n; paint(k.getContext('2d'), n); return k; };
  const SHADE_S = mkSpr(32, (g, n) => { const q = g.createLinearGradient(0, 0, 0, n); q.addColorStop(.4, 'rgba(0,0,24,0)'); q.addColorStop(1, 'rgba(0,0,24,.45)'); g.fillStyle = q; g.fillRect(0, 0, n, n); });
  const GLOSS_S = mkSpr(64, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, n / 2); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); });
  const IRIS_C = new Map(), irisSpr = ir => { const key = ir.join(); let k = IRIS_C.get(key); if (!k) { k = mkSpr(64, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, ir[0]); q.addColorStop(.5, ir[1]); q.addColorStop(1, ir[2]); g.fillStyle = q; g.fillRect(0, 0, n, n); }); IRIS_C.set(key, k); } return k; };
  const rrect = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  const SPOTS = [[.3, -.35, .13], [-.25, -.42, .1], [.1, .38, .12], [-.42, .1, .09], [.46, .16, .08], [-.08, -.04, .07]];
  function alienAntennae(r, k, t, ang, e, th) {       // antenas com ponta luminosa
    if (!(k === 'grunt' || k === 'fast' || k === 'weaver' || k === 'swarm' || k === 'splitter' || k === 'shooter')) return;
    ctx.save(); ctx.rotate(ang); ctx.lineCap = 'round';
    for (const sg of [-1, 1]) {
      const w = Math.sin(t * 1.4 + sg * 1.7 + e.ph) * r * .2, tx = r * 1.3 + w, ty = sg * r * 1.25 + w * .6;
      ctx.beginPath(); ctx.moveTo(r * .45, sg * r * .4); ctx.quadraticCurveTo(r * 1.05, sg * r * .5 + w, tx, ty);
      ctx.strokeStyle = 'rgba(4,4,14,.9)'; ctx.lineWidth = Math.max(3.5, r * .15); ctx.stroke(); ctx.strokeStyle = th.c[2]; ctx.lineWidth = Math.max(1.6, r * .07); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .9; ctx.drawImage(GS(th.c[2]), tx - r * .4, ty - r * .4, r * .8, r * .8); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.6, r * .07), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function alienSkin(body, r, k, t, ang, e, th, fl) {       // pele: volume, veias luminosas, pintas bioluminescentes e brilho de gloss
    if (fl) return;
    ctx.save(); body(r, t, ang, e); ctx.clip();
    ctx.drawImage(SHADE_S, -r * 2.2, -r, r * 4.4, r * 2.15); ctx.fillStyle = 'rgba(0,0,24,.45)'; ctx.fillRect(-r * 2.2, r * 1.15, r * 4.4, r);
    if (SK > 0) {
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = th.c[2]; ctx.lineWidth = Math.max(1, r * .05); ctx.globalAlpha = .3 + .12 * Math.sin(t * .8 + e.ph);
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const a0 = e.ph + i * 1.571, wb = Math.sin(t * .7 + i) * r * .14; ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a0 + .55) * r * .6 + wb, Math.sin(a0 + .55) * r * .6, Math.cos(a0) * r * 1.3, Math.sin(a0) * r * 1.3); } ctx.stroke();
      for (let i = 0; i < SPOTS.length; i++) { const q = SPOTS[i], pu = .5 + .5 * Math.sin(t * 1.6 + i * 1.9 + e.ph), R = r * q[2] * (1.1 + .5 * pu); ctx.globalAlpha = .5 + .45 * pu; ctx.drawImage(GS(th.c[2]), q[0] * r - R * 2, q[1] * r - R * 2, R * 4, R * 4); }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = .38; ctx.drawImage(GLOSS_S, -r * 1.15, -r * 1.3, r * 1.6, r * 1.6);
    ctx.restore();
  }
  function eyes3(k, r, a, e, th, fl) {       // olhos alienígenas: órbita escura, íris brilhante, pupila em fenda, brilho e piscadas
    const [n, x0, sz] = EYE[k] || EYE.grunt, er = r * sz * 1.25, red = k === 'sniper' || k === 'charger', ir = red ? ['#fff0f0', '#ff4a5c', '#7a0010'] : ['#ffffff', th.c[2], th.c[1]];
    const bl = Math.sin(s.t * .8 + e.ph * 5) > .985 ? .12 : 1, L = [];
    for (let i = 0; i < n; i++) L.push([r * x0, (i - (n - 1) / 2) * r * (k === 'splitter' ? 1.12 : .5), er * (i % 2 ? .85 : 1)]);
    if (n <= 2 && k !== 'exploder' && k !== 'swarm' && k !== 'fast') L.push([r * (x0 - .42), Math.sin(e.ph * 3) * r * .22, er * .5]);
    ctx.save(); ctx.rotate(a);
    for (const [x, y, q] of L) {
      ctx.fillStyle = 'rgba(4,2,14,.92)'; ctx.beginPath(); ctx.ellipse(x, y, q * 1.4, q * 1.55 * bl, 0, 0, TAU); ctx.fill();
      if (!fl && SK > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .45; ctx.drawImage(GS(ir[1]), x - q * 2.7, y - q * 2.7, q * 5.4, q * 5.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      ctx.drawImage(irisSpr(ir), x - q * 1.2, y - q * 1.3 * bl, q * 2.4, q * 2.6 * bl);
      ctx.fillStyle = '#07030f'; ctx.beginPath(); ctx.ellipse(x + q * .25, y, q * .3, q * 1.05 * bl, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - q * .1, y - q * .45 * bl, q * .22, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function alienMouth(k, r, t, a, e) {       // dentes pequenos que abrem e fecham
    if (!(k === 'grunt' || k === 'tank' || k === 'charger' || k === 'fast')) return;
    ctx.save(); ctx.rotate(a); const op = .5 + .5 * Math.sin(t * 1.8 + e.ph), x = r * (k === 'fast' ? 1.38 : k === 'tank' ? 1.14 : 1.0), n = 4;
    ctx.fillStyle = '#f6f2e8'; ctx.strokeStyle = 'rgba(4,4,14,.85)'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * r * .2, L = r * (.1 + .09 * op) * (i % 2 ? .8 : 1.15); ctx.beginPath(); ctx.moveTo(x - r * .06, y - r * .075); ctx.lineTo(x + L, y); ctx.lineTo(x - r * .06, y + r * .075); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function bossShadow(e, r, T) {       // só o essencial sob o chefe: base escura (leitura contra o fundo), sombra no chão e anel de fúria abaixo de 50% da vida
    const f = e.hp / e.maxhp;
    ctx.save(); ctx.globalAlpha = .5; ctx.drawImage(DARKSPR(), -r * 2.3, -r * 2.3, r * 4.6, r * 4.6);
    ctx.globalAlpha = .5; ctx.fillStyle = 'rgba(2,2,10,.55)'; ctx.beginPath(); ctx.ellipse(0, r * .55, r * 1.35, r * .62, 0, 0, TAU); ctx.fill();
    if (f < .5) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (.5 - f) * 1.3 * (.6 + .4 * Math.sin(T * 4)); ctx.strokeStyle = '#ff2e4a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r * 1.25 + Math.sin(T * 3) * 6, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function hpBar(e, r) {       // só a barra de vida (nunca o número): com um rastro claro do dano recente
    const f = Math.max(0, Math.min(1, e.hp / e.maxhp)); e.chip = e.chip === undefined ? f : (e.chip > f ? Math.max(f, e.chip - .014) : f);
    const w = Math.max(32, r * 2.4), h = 6, x = -w / 2, y = -(r * 1.45 + 15);
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = .96;
    if (e.inf) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#8fb0ff'; ctx.lineWidth = 2; for (let i = 0; i < 2; i++) { ctx.globalAlpha = .5 - i * .2; ctx.beginPath(); ctx.arc(0, r * .55, r * (1.5 + i * .5) + Math.sin(s.t * 3 + i) * 3, 0, TAU); ctx.stroke(); } ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .96; }
    rrect(x - 2, y - 2, w + 4, h + 4, 4); ctx.fillStyle = e.el ? '#ffd23f' : '#05050f'; ctx.fill(); rrect(x - 1, y - 1, w + 2, h + 2, 3.5); ctx.fillStyle = '#05050f'; ctx.fill();
    rrect(x, y, w, h, 3); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill();
    if (e.chip > f) { rrect(x, y, Math.max(0, w * e.chip), h, 3); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); }
    if (f > 0) { const g = ctx.createLinearGradient(x, 0, x + w, 0); if (f > .5) { g.addColorStop(0, '#2fe88f'); g.addColorStop(1, '#b8ff6a'); } else if (f > .25) { g.addColorStop(0, '#ffb020'); g.addColorStop(1, '#ffe14d'); } else { g.addColorStop(0, '#ff2e4a'); g.addColorStop(1, '#ff7a5c'); }
      rrect(x, y, w * f, h, 3); ctx.fillStyle = g; ctx.fill(); rrect(x, y, w * f, h * .45, 3); ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fill(); }
    ctx.restore();
  }
  const BC = {};
  const bodyFor = k => BC[map.id + k] || (BC[map.id + k] = (() => {
    if (k === 'native') return NATB[map.id] || NATB.unknown;
    const f = FAMS[map.id], q = FK[k]; return f && q ? (r, t, a, e) => f(r, t, a, e, q[0], q[1], k) : (BODY[k] || BODY.grunt);
  })());
  TH.teste = { c: ['#161c40', '#6f8cff', '#dbe4ff'], rim: '#ffffff', back() {}, front() {} };
  // ================= v19: bestiário — cada palco tem uma espécie alienígena própria (anatomia, membros e olhos) + chefes orgânicos =================
  const aIr = (k, th) => k === 'sniper' || k === 'charger' ? ['#fff0f0', '#ff4a5c', '#7a0010'] : ['#ffffff', th.c[2], th.c[1]];
  const aBl = e => Math.sin(s.t * .8 + e.ph * 5) > .985 ? .15 : 1;
  const aGrad = (th, fl, y0, y1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, fl ? '#fff' : th.c[2]); g.addColorStop(.5, fl ? '#fff' : th.c[1]); g.addColorStop(1, fl ? '#fff' : th.c[0]); return g; };
  const VOL_S = mkSpr(64, (g, n) => { const q = g.createRadialGradient(n * .34, n * .27, 0, n * .56, n * .56, n * .78); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(.4, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,30,.55)'); g.fillStyle = q; g.fillRect(0, 0, n, n); });
  const aFin = (th, fl, y0, y1, lw = 5) => { ctx.fillStyle = aGrad(th, fl, y0, y1); ctx.fill(); ctx.lineJoin = 'round';       // v39: volume (luz em cima à esquerda) + contorno escuro grosso + luz de borda
    if (!fl) { const hh = Math.abs(y1 - y0) / 2 + 1, cy = (y0 + y1) / 2; ctx.save(); ctx.clip(); ctx.drawImage(VOL_S, -hh * 1.7, cy - hh * 1.5, hh * 3.4, hh * 3); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.strokeStyle = th.rim; ctx.lineWidth = lw * 2.2; ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = 'rgba(4,4,14,.94)'; ctx.lineWidth = lw + 3; ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : th.rim; ctx.lineWidth = lw * .36; ctx.stroke(); };
  const aGlow = (c, x, y, R, al) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(GS(c), x - R, y - R, R * 2, R * 2); ctx.restore(); };
  // v45: olho de monstro (nada de olho de anime): órbita funda, olho amendoado estreito de esclera amarelada e injetada, íris pequena com anel escuro,
  // pupila em fenda que segue o jogador, pálpebra pesada e franzida cortando o olho, bolsa embaixo e sobrancelha
  const aEye = (x, y, q, ir, a, bl) => {
    const ox = Math.cos(a) * q * .32, oy = Math.sin(a) * q * .26, sg = x < -q * .5 ? -1 : x > q * .5 ? 1 : 0, hh = q * .95 * bl, PI = Math.PI;
    ctx.fillStyle = 'rgba(6,2,12,.95)'; ctx.beginPath(); ctx.ellipse(x, y, q * 1.55, q * 1.3 * bl + q * .2, 0, 0, TAU); ctx.fill();
    const eye = () => { ctx.beginPath(); ctx.moveTo(x - q * 1.25, y); ctx.quadraticCurveTo(x, y - hh * 2, x + q * 1.25, y); ctx.quadraticCurveTo(x, y + hh * 1.5, x - q * 1.25, y); ctx.closePath(); };
    eye(); ctx.fillStyle = '#cdbd7e'; ctx.fill(); ctx.save(); ctx.clip();
    if (q > 3) { ctx.strokeStyle = 'rgba(170,20,36,.85)'; ctx.lineWidth = Math.max(.6, q * .07); ctx.beginPath(); ctx.moveTo(x - q * 1.2, y); ctx.lineTo(x - q * .55, y - q * .2); ctx.moveTo(x - q * 1.2, y + q * .15); ctx.lineTo(x - q * .5, y + q * .25); ctx.moveTo(x + q * 1.2, y); ctx.lineTo(x + q * .6, y + q * .2); ctx.moveTo(x + q * 1.15, y - q * .15); ctx.lineTo(x + q * .55, y - q * .25); ctx.stroke(); }
    ctx.fillStyle = ir[1]; ctx.beginPath(); ctx.arc(x + ox, y + oy, q * .66, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(130,0,12,.5)'; ctx.fill(); ctx.strokeStyle = '#2a0408'; ctx.lineWidth = Math.max(.8, q * .15); ctx.stroke();      // íris escurecida e avermelhada
    ctx.fillStyle = '#04010a'; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, q * .13, q * .6 * bl, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(8,3,16,.97)'; ctx.beginPath();
    if (sg) { ctx.moveTo(x + sg * q * 1.5, y - q * 1.8); ctx.lineTo(x - sg * q * 1.5, y - q * 1.8); ctx.lineTo(x - sg * q * 1.5, y + q * .1); ctx.lineTo(x + sg * q * 1.5, y - q * .85); }
    else { ctx.moveTo(x - q * 1.5, y - q * 1.8); ctx.lineTo(x + q * 1.5, y - q * 1.8); ctx.lineTo(x + q * 1.5, y - q * .5); ctx.lineTo(x, y - q * .1); ctx.lineTo(x - q * 1.5, y - q * .5); }
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(6,2,12,.95)'; ctx.lineWidth = Math.max(1, q * .22); eye(); ctx.stroke();
    if (q > 2.5) { ctx.strokeStyle = 'rgba(6,2,12,.7)'; ctx.lineWidth = Math.max(.8, q * .16); ctx.beginPath(); ctx.ellipse(x, y + q * .15, q * 1.5, q * .85 * bl + q * .1, 0, .25, PI - .25); ctx.stroke(); }      // bolsa embaixo
    if (sg) { ctx.strokeStyle = 'rgba(8,3,16,.92)'; ctx.lineWidth = Math.max(1.2, q * .3); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + sg * q * 1.5, y - q * 1.65); ctx.lineTo(x - sg * q * .8, y - q * 1.0); ctx.stroke(); }
    if (SK > 0 && q > 4 && ir && ir[1]) aGlow(ir[1], x, y, q * 1.9, .32);
  };
  // v45: boca de monstro detalhada (Faces.maw): (x, y) = centro do lábio de cima, w = largura, rot = giro; abre e fecha devagar
  const aMaw = (x, y, w, ph, seed = 0, rot = 0) => { if (w < 5) return; const sp = Faces.maw(w, seed), sc = w / sp.mw, k = .72 + .28 * Math.sin(s.t * 3 + ph * 2);
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.drawImage(sp.cv, -sp.ox * sc, -sp.oy * sc * k, sp.w * sc, sp.h * sc * k); ctx.restore(); };
  const aTent = (th, fl, x0, y0, cx, cy, x1, y1, w) => {      // tentáculo: contorno escuro, carne e veia clara
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = 'rgba(4,4,14,.88)'; ctx.lineWidth = w + 3.5; ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : th.c[1]; ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : th.c[2]; ctx.lineWidth = w * .35; ctx.stroke();
  };
  const SPC = {
    clementis(r, t, a, e, k, th, fl) {        // Sinaptozoário: sino translúcido com lobos de cérebro e tentáculos com ponta luminosa
      const T = s.t + e.ph, n = { fast: 3, tank: 7, native: 8, swarm: 3 }[k] || 5, pu = Math.sin(T * 2.2) * .07;
      for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * r * 1.5 / n, w = Math.sin(T * 2.4 + i * 1.3) * r * .5, L = r * (1.9 + (i % 3) * .4), tx = ox + Math.sin(T * 2 + i) * r * .35;
        aTent(th, fl, ox, r * .3, ox + w, r * 1.2, tx, L, Math.max(2.5, r * .13)); if (!fl) aGlow(th.c[2], tx, L, r * .32, .9); }
      ctx.beginPath(); ctx.moveTo(-r * 1.15, r * .35); ctx.bezierCurveTo(-r * 1.3, -r * (1.9 + pu * 3), r * 1.3, -r * (1.9 + pu * 3), r * 1.15, r * .35);
      for (let j = 0; j < 5; j++) { const x1 = r * 1.15 - (j + 1) * r * .46; ctx.quadraticCurveTo(x1 + r * .23, r * (.85 + .14 * Math.sin(T * 3 + j)), x1, r * .35); }
      ctx.closePath(); aFin(th, fl, -r * 1.5, r * .8);
      if (!fl && SK > 0) { ctx.save(); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = th.c[2]; ctx.globalAlpha = .4; ctx.lineWidth = Math.max(1.2, r * .06); ctx.beginPath();
        for (let i = 0; i < 3; i++) { const y = -r * (.2 + i * .35); ctx.moveTo(-r * .8, y); ctx.bezierCurveTo(-r * .4, y - r * .3, -r * .1, y + r * .2, 0, y - r * .05); ctx.bezierCurveTo(r * .1, y + r * .2, r * .4, y - r * .3, r * .8, y); } ctx.stroke(); ctx.restore();
        aGlow(th.c[2], 0, -r * .5, r * 1.1, .3 + .2 * Math.sin(T * 3)); }
      const ir = aIr(k, th), bl = aBl(e); aEye(0, -r * .35, r * .3, ir, a, bl); aEye(-r * .62, -r * .12, r * .17, ir, a, bl); aEye(r * .62, -r * .12, r * .17, ir, a, bl);
      if (!fl) aMaw(0, r * .18, r * .72, e.ph, 0);
    },
    blinkgone(r, t, a, e, k, th, fl) {        // Cristal fantasma: gema facetada com eco RGB, estilhaços em órbita e um olho ciclope
      const T = s.t + e.ph, n = k === 'fast' ? 3 : k === 'tank' ? 8 : k === 'native' ? 6 : 5, R = r * 1.2, rot = a + T * .3;
      const rad = i => R * (i % 2 ? 1.22 : .95), poly = (m, dx) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const q = rot + i * TAU / n; ctx.lineTo(dx + Math.cos(q) * rad(i) * m, Math.sin(q) * rad(i) * m); } ctx.closePath(); };
      if (!fl) { ctx.save(); ctx.globalAlpha = .65; ctx.lineWidth = 2; for (const [c, dx] of [['#18e0ff', -4], ['#ff2e88', 4]]) { poly(1.07, dx); ctx.strokeStyle = c; ctx.stroke(); } ctx.restore(); }
      poly(1, 0); aFin(th, fl, -r, r * 1.1);
      if (!fl) { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = rot + i * TAU / n; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * rad(i), Math.sin(q) * rad(i)); } ctx.stroke(); }
      for (let i = 0; i < 3; i++) { const q = T * .9 + i * TAU / 3; ctx.save(); ctx.translate(Math.cos(q) * r * 1.85, Math.sin(q) * r * 1.5); ctx.rotate(q * 2); ctx.beginPath(); ctx.moveTo(0, -r * .26); ctx.lineTo(r * .17, r * .16); ctx.lineTo(-r * .17, r * .16); ctx.closePath(); aFin(th, fl, -r * .3, r * .2, 3); ctx.restore(); }
      aEye(0, 0, r * .36, aIr(k, th), a, aBl(e));
      if (!fl) aMaw(0, r * .66, r * 1.0, e.ph, 1);
    },
    blacksorrow(r, t, a, e, k, th, fl) {      // Lacrimal: gota de mercúrio que chora, com gotículas em órbita
      const T = s.t + e.ph, pu = 1 + .05 * Math.sin(T * 2.6), n = k === 'tank' || k === 'native' ? 4 : 2;
      for (let i = 0; i < n; i++) { const q = T * .9 + i * TAU / n, x = Math.cos(q) * r * 1.65, y = Math.sin(q) * r * 1.25 - r * .2; ctx.beginPath(); ctx.arc(x, y, r * .2, 0, TAU); aFin(th, fl, y - r * .2, y + r * .2, 2.5); }
      ctx.save(); ctx.scale(pu, 2 - pu); ctx.beginPath(); ctx.moveTo(0, -r * 1.8); ctx.bezierCurveTo(r * .25, -r * .95, r * 1.05, -r * .25, r * 1.05, r * .35); ctx.arc(0, r * .35, r * 1.05, 0, Math.PI); ctx.bezierCurveTo(-r * 1.05, -r * .25, -r * .25, -r * .95, 0, -r * 1.8); ctx.closePath(); aFin(th, fl, -r * 1.8, r * 1.4); ctx.restore();
      if (!fl) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-r * .55, -r * .25, r * .13, r * .42, .3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(4,6,16,.5)'; ctx.beginPath(); ctx.ellipse(0, r * .9, r * .8, r * .17, 0, 0, TAU); ctx.fill(); }
      const ir = aIr(k, th), bl = aBl(e);
      for (const sg of [-1, 1]) { aEye(sg * r * .4, r * .2, r * .24, ir, a, bl); ctx.strokeStyle = 'rgba(4,4,14,.9)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(sg * r * .1, -r * .2); ctx.lineTo(sg * r * .75, r * .02); ctx.stroke();
        if (!fl) { const ty = r * .55 + (T * 30 + (sg + 1) * 9) % (r * .6); ctx.fillStyle = '#ff2e4a'; ctx.beginPath(); ctx.arc(sg * r * .42, ty, Math.max(1.6, r * .07), 0, TAU); ctx.fill(); } }
      if (!fl) aMaw(0, r * .76, r * .95, e.ph, 2);
    },
    ruler(r, t, a, e, k, th, fl) {            // Mariposa-lunar: asas com ocelos dourados, tórax peludo e antenas plumosas
      const T = s.t + e.ph, fw = Math.sin(T * 5) * .22, ir = aIr(k, th), bl = aBl(e); ctx.save(); ctx.rotate(a);
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .35, sg * r * .15); ctx.quadraticCurveTo(-r * .2, sg * r * (2.5 + fw * 3), -r * 1.7, sg * r * (1.2 + fw * 2)); ctx.quadraticCurveTo(-r * 1.1, sg * r * .35, -r * .35, sg * r * .2); ctx.closePath(); aFin(th, fl, -r * 2, r * 2);
        if (!fl) { const ox = -r * .85, oy = sg * r * (1.05 + fw); ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(ox, oy, r * .36, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a0820'; ctx.beginPath(); ctx.arc(ox, oy, r * .24, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ox + r * .06, oy - r * .06, r * .1, 0, TAU); ctx.fill(); } }
      for (const sg of [-1, 1]) { ctx.strokeStyle = fl ? '#fff' : '#ffd86a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * .95, sg * r * .2); ctx.quadraticCurveTo(r * 1.5, sg * r * .45, r * 1.75, sg * (r * .95 + Math.sin(T * 3) * r * .1)); for (let i = 1; i < 4; i++) { const x = r * (1.05 + i * .2), y = sg * r * (.28 + i * .17); ctx.moveTo(x, y); ctx.lineTo(x + r * .12, y + sg * r * .22); } ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(-r * .1, 0, r * .95, r * .5, 0, 0, TAU); aFin(th, fl, -r * .5, r * .5); ctx.beginPath(); ctx.arc(r * .75, 0, r * .4, 0, TAU); aFin(th, fl, -r * .4, r * .4);
      if (!fl) { ctx.strokeStyle = '#ffd86a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-r * .15, 0, r * .3, -1.2, 1.2); ctx.stroke(); }
      aEye(r * .84, -r * .16, r * .13, ir, 0, bl); aEye(r * .84, r * .16, r * .13, ir, 0, bl); if (!fl) aMaw(r * 1.05, 0, r * .46, e.ph, 3, -Math.PI / 2); ctx.restore();
    },
    cure(r, t, a, e, k, th, fl) {             // Larva-halo: verme segmentado de patas âmbar, mandíbulas e uma auréola flutuante
      const T = s.t + e.ph, n = k === 'tank' || k === 'native' ? 5 : k === 'fast' ? 3 : 4, ir = aIr(k, th), bl = aBl(e), hy = Math.sin(T * 5) * r * .28; ctx.save(); ctx.rotate(a);
      for (let i = n; i >= 0; i--) { const x = -i * r * .82, y = Math.sin(T * 5 - i * .9) * r * .28, q = r * (i ? .74 - i * .04 : 1);
        if (i) { ctx.strokeStyle = fl ? '#fff' : '#ffb02e'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); for (const sg of [-1, 1]) { ctx.moveTo(x, y + sg * q * .8); ctx.lineTo(x - q * .3, y + sg * q * 1.4 + Math.sin(T * 8 + i) * 2); } ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(x, y, q * .92, q, 0, 0, TAU); aFin(th, fl, y - q, y + q, 4);
        if (!fl) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, q * .55, -1.1, 1.1); ctx.stroke(); if (i) aGlow('#ffb02e', x, y, q * .55, .5); } }
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * .8, hy + sg * r * .3); ctx.quadraticCurveTo(r * 1.55, hy + sg * r * .75, r * 1.4, hy + sg * r * .08); ctx.strokeStyle = 'rgba(4,4,14,.9)'; ctx.lineWidth = r * .2 + 3; ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : th.c[2]; ctx.lineWidth = r * .16; ctx.stroke(); aEye(r * .38, hy + sg * r * .4, r * .25, ir, 0, bl); }
      if (!fl) aMaw(r * .95, hy, r * .5, e.ph, 4, -Math.PI / 2);
      ctx.restore();
      ctx.save(); ctx.translate(0, -r * 1.55 + hy * .4); ctx.scale(1, .32); ctx.strokeStyle = 'rgba(4,4,14,.8)'; ctx.lineWidth = r * .24 + 3; ctx.beginPath(); ctx.arc(0, 0, r * .85, 0, TAU); ctx.stroke(); ctx.strokeStyle = fl ? '#fff' : '#fff6c8'; ctx.lineWidth = r * .2; ctx.stroke(); ctx.restore();
      if (!fl) aGlow('#fff6c8', 0, -r * 1.55, r * 1.2, .35);
    },
    karma(r, t, a, e, k, th, fl) {            // Ígnis: demônio de fogo azul com chifres, juba de línguas e boca de presas
      const T = s.t + e.ph, w = k === 'fast' ? .8 : k === 'tank' ? 1.25 : 1, ir = aIr(k, th), bl = aBl(e);
      if (!fl) aGlow(th.c[2], 0, 0, r * 2.3, .3 + .15 * Math.sin(T * 6));
      for (let i = 0; i < 5; i++) { const q = -Math.PI + .35 + i * (Math.PI - .7) / 4, L = r * (1.55 + .35 * Math.sin(T * 5 + i * 1.7)), cs = Math.cos(q), sn = Math.sin(q); ctx.beginPath(); ctx.moveTo(cs * r * .8 - sn * r * .26, sn * r * .8 + cs * r * .26); ctx.quadraticCurveTo(cs * r * 1.5 + Math.sin(T * 4 + i) * r * .2, sn * r * 1.3, cs * L, sn * L); ctx.quadraticCurveTo(cs * r * 1.2, sn * r * 1.1, cs * r * .8 + sn * r * .26, sn * r * .8 - cs * r * .26); ctx.closePath(); aFin(th, fl, -r * 1.8, r * .5, 3); }
      FAMS.karma(r, t, a, e, w, 1, k); aFin(th, fl, -r * 1.7, r * 1.1);
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * r * .35, -r * .85); ctx.quadraticCurveTo(sg * r * 1.0, -r * 1.15, sg * r * .88, -r * 1.95); ctx.quadraticCurveTo(sg * r * .55, -r * 1.3, sg * r * .1, -r * .95); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#0a1236'; ctx.fill(); ctx.strokeStyle = fl ? '#fff' : th.rim; ctx.lineWidth = 1.6; ctx.stroke(); if (!fl) aGlow(th.c[2], sg * r * .88, -r * 1.95, r * .28, .9);
        aEye(sg * r * .38, -r * .28, r * .2, ir, a, bl); ctx.strokeStyle = 'rgba(4,4,14,.95)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(sg * r * .08, -r * .62); ctx.lineTo(sg * r * .7, -r * .42); ctx.stroke(); }
      ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(-r * .55 + i * r * .183, r * (i % 2 ? .62 : .3)); ctx.closePath(); ctx.fillStyle = '#0a0414'; ctx.fill();
      if (!fl) { ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const x = -r * .37 + i * r * .37; ctx.beginPath(); ctx.moveTo(x - r * .07, r * .32); ctx.lineTo(x, r * .5); ctx.lineTo(x + r * .07, r * .32); ctx.fill(); } }
      if (!fl) aMaw(0, r * .3, r * 1.15, e.ph, 5);
    },
    unknown(r, t, a, e, k, th, fl) {          // Vigia: globo ocular venoso com pedúnculos óticos e olhos-satélite
      const T = s.t + e.ph, n = k === 'tank' || k === 'native' ? 5 : k === 'fast' ? 2 : 3, ir = aIr(k, th), bl = aBl(e);
      for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * r * 1.0, sw = Math.sin(T * 2 + i * 1.7) * r * .4, tx = ox * 1.5 + sw, ty = r * (2.0 + (i % 2) * .4); aTent(th, fl, ox, r * .8, ox + sw * .4, r * 1.5, tx, ty, Math.max(2.5, r * .12)); aEye(tx, ty, r * .16, ir, a, bl); }
      ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, TAU); aFin(th, fl, -r * 1.2, r * 1.2);
      if (!fl && SK > 0) { ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,60,120,.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + .4; ctx.moveTo(Math.cos(q) * r * 1.25, Math.sin(q) * r * 1.25); ctx.quadraticCurveTo(Math.cos(q + .3) * r * .9, Math.sin(q + .3) * r * .9, Math.cos(q) * r * .62, Math.sin(q) * r * .62); } ctx.stroke(); ctx.restore(); }
      const ox = Math.cos(a) * r * .3, oy = Math.sin(a) * r * .3; ctx.fillStyle = ir[1]; ctx.beginPath(); ctx.ellipse(ox, oy, r * .66, r * .66 * bl, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(130,0,12,.5)'; ctx.fill(); ctx.strokeStyle = '#2a0408'; ctx.lineWidth = Math.max(1.5, r * .1); ctx.stroke();
      ctx.fillStyle = '#04010a'; ctx.beginPath(); ctx.ellipse(ox * 1.2, oy * 1.2, r * .12, r * .6 * bl, 0, 0, TAU); ctx.fill();
      if (!fl) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, TAU); ctx.clip(); ctx.fillStyle = 'rgba(8,3,16,.95)'; ctx.beginPath(); ctx.moveTo(-r * 1.4, -r * 1.4); ctx.lineTo(r * 1.4, -r * 1.4); ctx.lineTo(r * 1.4, -r * .5); ctx.lineTo(0, -r * .12); ctx.lineTo(-r * 1.4, -r * .5); ctx.closePath(); ctx.fill(); ctx.restore(); }      // pálpebra pesada
      if (bl < 1) { ctx.strokeStyle = 'rgba(4,2,14,.85)'; ctx.lineWidth = Math.max(2, r * .1); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ox - r * .75, oy); ctx.quadraticCurveTo(ox, oy + r * .18, ox + r * .75, oy); ctx.stroke(); }       // piscada: só uma pálpebra fina (antes um disco preto cobria o rosto todo)
      for (const [x, y] of [[-.85, -.7], [.9, -.5], [.7, .75]]) aEye(x * r, y * r, r * .12, ir, a, bl);
      if (!fl) aMaw(0, r * 1.0, r * 1.15, e.ph, 6);
    }
  };
  const VARB = EnemyArt.make({ ctx, TAU, aGlow, time: () => s.t });      // corpos dos inimigos comuns do bestiário (js/enemies.js)
  function kindMark(e, r, k, t, ang) {       // marca do tipo (investida, explosivo, atirador...) para o jogador ler o perigo
    const acc = KIND_ACC[k] || '#fff'; if (k === 'grunt' || k === 'native') return;
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = acc; ctx.strokeStyle = acc; ctx.globalAlpha = .95;
    if (k === 'fast') { ctx.beginPath(); ctx.moveTo(-r * 1.3, -r * .35); ctx.lineTo(-r * 1.8, 0); ctx.lineTo(-r * 1.3, r * .35); ctx.lineTo(-r * 1.05, 0); ctx.fill(); }
    else if (k === 'tank') { ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.stroke(); }
    else if (k === 'shooter' || k === 'sniper') { ctx.beginPath(); ctx.arc(r * 1.75, 0, Math.max(2.5, r * .17), 0, TAU); ctx.fill(); }
    else if (k === 'exploder') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.fuse > 0 ? .95 : .4 + .25 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(0, 0, r * (e.fuse > 0 ? .8 : .55), 0, TAU); ctx.fill(); }
    else if (k === 'splitter') { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(r * .12, -r * .4); ctx.lineTo(-r * .12, r * .4); ctx.lineTo(0, r * 1.3); ctx.stroke(); }
    else if (k === 'weaver') { ctx.beginPath(); ctx.arc(-r * 1.4, 0, r * .16, 0, TAU); ctx.arc(-r * 1.85, 0, r * .11, 0, TAU); ctx.fill(); }
    else if (k === 'charger') { ctx.beginPath(); ctx.moveTo(-r * 1.2, -r * .4); ctx.lineTo(-r * .5, 0); ctx.lineTo(-r * 1.2, r * .4); ctx.fill(); }
    else if (k === 'swarm') { ctx.beginPath(); ctx.arc(-r * 1.3, 0, r * .2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawEnemy(e, r, k, t, ang, p, fl) {
    const sp = SPC[map.id]; if (!sp) { drawEnemyOld(e, r, k, t, ang, p, fl); return; }
    ctx.globalAlpha = 1; ctx.drawImage(DARKSPR(), -r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
    if (k === 'exploder') { const pu = 1 + .09 * Math.sin(t * (e.fuse > 0 ? 9 : 3)); ctx.scale(pu, pu); }
    const KA = kit().kindArt, th = TH[map.id];
    if (k === 'swarm') { KA.bug(r, t, ang, e, th, fl); return; }       // enxame: inseto simples
    if (k !== 'exploder') { const br = .035 * Math.sin(t * 5 + e.ph * 3); ctx.scale(1 + br, 1 - br); }       // respira
    if (r >= 8 && SK > 0) fringe(e, r, th, fl, ang);
    KA.back(k, r, t, ang, e, th, fl);
    const sc = KA.scale[k], vb = k === 'native' && VARB[map.id]; ctx.save(); if (sc) ctx.scale(sc[0], sc[1]); if (vb) vb[e.nv || 0](r, t, ang, e, fl); else sp(r, t, ang, e, k, th, fl); ctx.restore();
    KA.front(k, r, t, ang, e, th, fl); if (r >= 8) lumens(e, r, th, fl);
  }
  // v42: membros alienígenas que saem do corpo; o tipo depende do palco: tentáculos com ventosas (Cure, Unknown), fitas (Ruler), fiapos de vazio (Black Sorrow),
  // crista de chifres (Blink Gone, Karma) e franjas de água-viva (My Clementis). Os tentáculos arrastam atrás do corpo, no sentido contrário ao que ele anda
  const LIMB = { blacksorrow: 'wisp', ruler: 'ribbon', cure: 'tent', blinkgone: 'spine', karma: 'spine', unknown: 'tent', clementis: 'frill' };
  function fringe(e, r, th, fl, ang) {
    const kind = LIMB[map.id] || 'tent', T = s.t * 1.3 + e.ph, C = th.c, hq = SK > 0 && r >= 12, k = e.kind, edge = 'rgba(4,4,14,.94)', SHD = AlienLimbs.shade, TNT = AlienLimbs.tint;
    ctx.save();
    if (kind === 'spine' || kind === 'frill') {
      const fr = kind === 'frill', n = fr ? 7 : (k === 'tank' ? 7 : 5);
      LMB.spines(0, -r * .35, -Math.PI / 2, n, r * (fr ? .8 : 1.35), fr ? 2.7 : 1.9, T, { col: SHD(C[1], .8), hi: C[2], edge, fl, w: r * (fr ? .22 : .4), simple: !hq, flat: true, n: 6, ew: 4 });
    } else {
      const wisp = kind === 'wisp', rib = kind === 'ribbon', n = rib ? 2 : wisp ? 4 : (k === 'tank' ? 5 : k === 'fast' ? 2 : 3), back = ang + Math.PI; if (wisp) ctx.globalAlpha = .85;
      for (let i = 0; i < n; i++) {
        const a = back + (i - (n - 1) / 2) * (rib ? .9 : .6) + Math.sin(T * 1.1 + i * 1.7) * .18, len = r * ((rib ? 2.7 : wisp ? 2.9 : 2.2) + (i % 2) * .6), w = r * (rib ? .8 : wisp ? .36 : .56);
        const t = LMB.tentacle(Math.cos(a) * r * .3, Math.sin(a) * r * .3, a, len, w, T, i * 2.1, { col: SHD(C[1], rib ? .95 : .8), hi: TNT(C[2], .15), edge, fl, n: 9, flat: true, sw: rib ? 1.2 : wisp ? 1 : .9, curl: (i % 2 ? 1 : -1) * (wisp ? .5 : .3), taper: rib ? .45 : .8, suck: null, glow: null, tip: hq && !rib ? 'orb' : 'none', simple: !hq, ew: 4.4 });
        if (hq && map.id === 'unknown' && i === 0 && !fl) { ctx.fillStyle = '#f4e9ee'; ctx.beginPath(); ctx.arc(t[0], t[1], r * .15, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff2e4a'; ctx.beginPath(); ctx.ellipse(t[0], t[1], r * .05, r * .11, t[2], 0, TAU); ctx.fill(); }      // olho na ponta
      }
    }
    ctx.restore();
  }
  // v39: pintas bioluminescentes que pulsam sobre o corpo
  function lumens(e, r, th, fl) {
    if (fl || !(SK > 0) || r < 10) return; const C = th.c, T = s.t + e.ph; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { const q = SPOTS[i], pu = .5 + .5 * Math.sin(T * 2.1 + i * 1.9), R = r * q[2] * (1 + .6 * pu); ctx.globalAlpha = .5 + .4 * pu; ctx.drawImage(GS(C[2]), q[0] * r * 1.1 - R * 2, q[1] * r * 1.1 - R * 2, R * 4, R * 4); }
    ctx.restore();
  }
  function drawEnemyOld(e, r, k, t, ang, p, fl) {
    const th = TH[map.id], body = bodyFor(k), acc = KIND_ACC[k] || '#fff';
    // 1) base escura difusa: separa o inimigo de qualquer fundo (claro ou escuro)
    ctx.globalAlpha = 1; ctx.drawImage(DARKSPR(), -r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
    alienAntennae(r, k, t, ang, e, th);
    th.back(r, k, t, e);
    // 2) corpo: degradê do palco + contorno duplo (escuro por fora, claro por dentro)
    body(r, t, ang, e);
    const g = ctx.createLinearGradient(0, -r, 0, r * 1.1); g.addColorStop(0, fl ? '#fff' : th.c[2]); g.addColorStop(.45, fl ? '#fff' : th.c[1]); g.addColorStop(1, fl ? '#fff' : th.c[0]);
    ctx.shadowColor = th.c[1]; ctx.shadowBlur = 9; ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(4,4,14,.88)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = fl ? '#fff' : th.rim; ctx.lineWidth = 2.6; ctx.stroke();
    // 3) enfeites do palco e marca do tipo (faixa/núcleo na cor do tipo)
    alienSkin(body, r, k, t, ang, e, th, fl);
    th.front(r, k, t, e);
    if (k !== 'grunt') { ctx.save(); ctx.rotate(ang); ctx.fillStyle = acc; ctx.globalAlpha = .95;
      if (k === 'fast') { ctx.beginPath(); ctx.moveTo(-r * .2, -r * .5); ctx.lineTo(-r * .85, 0); ctx.lineTo(-r * .2, r * .5); ctx.lineTo(r * .1, 0); ctx.fill(); }
      else if (k === 'tank') { ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + .26; ctx.lineTo(Math.cos(q) * r * .78, Math.sin(q) * r * .78); } ctx.closePath(); ctx.stroke(); }
      else if (k === 'shooter' || k === 'sniper') { ctx.beginPath(); ctx.arc(r * (k === 'sniper' ? 1.55 : 1.55), 0, Math.max(2.5, r * .17), 0, TAU); ctx.fill(); }
      else if (k === 'exploder') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.fuse > 0 ? .95 : .45 + .25 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(0, 0, r * (e.fuse > 0 ? .7 : .48), 0, TAU); ctx.fill(); }
      else if (k === 'splitter') { ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * .12, -r * .4); ctx.lineTo(-r * .12, r * .4); ctx.lineTo(0, r * 1.2); ctx.stroke(); }
      else if (k === 'weaver') { ctx.beginPath(); ctx.arc(-r * .55, 0, r * .16, 0, TAU); ctx.arc(-r * 1.0, 0, r * .12, 0, TAU); ctx.fill(); }
      else if (k === 'charger') { ctx.beginPath(); ctx.moveTo(-r * .9, -r * .35); ctx.lineTo(-r * .2, 0); ctx.lineTo(-r * .9, r * .35); ctx.fill(); }
      else if (k === 'swarm') { ctx.beginPath(); ctx.arc(-r * .2, 0, r * .22, 0, TAU); ctx.fill(); }
      ctx.restore(); }
    eyes3(k, r, ang, e, th, fl); alienMouth(k, r, t, ang, e);
  }
  // destaque dos inimigos: aura e anel no chão na cor do palco, para se separarem do cenário
  const HALO = { clementis: '#ff5cc8', blinkgone: '#ff4d8f', blacksorrow: '#dfe8ff', ruler: '#ffc861', cure: '#7ff5ff', karma: '#6aa8ff', unknown: '#d9a8ff' };
  function enemyHalo(e, r, T) {
    const hc = HALO[map.id] || map.col || '#ffffff', pu = .5 + .5 * Math.sin(T * 2 + e.ph);
    ctx.save();
    if (SK > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .44 + .16 * pu; ctx.drawImage(GS(hc), -r * 2.3, -r * 2.3, r * 4.6, r * 4.6); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = .85; ctx.strokeStyle = 'rgba(4,4,14,.8)'; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.ellipse(0, r * .95, r * 1.5, r * .55, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = .75 + .25 * pu; ctx.strokeStyle = hc; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  // o chefe "veste" a silhueta da espécie do palco (maior, translúcida e atrás do corpo): lembra os aliens comuns do mapa sem ser igual a eles
  function alien(e, p) {
    const t = s.t * 6 + e.ph, fl = e.flash > 0, k = e.kind, r = e.r, col = fl ? '#fff' : e.col, ang = Math.atan2(p.y - e.y, p.x - e.x);
    ctx.save(); ctx.translate(e.x, e.y);
    if (k === 'boss') { bossShadow(e, r, s.t); ctx.save(); { const br = .022 * Math.sin(s.t * 1.7); ctx.scale(1 + br, 1 - br); } ctx.scale(1.1, 1.1); const kd = kit().draw[e.bid]; if (kd) { try { bossLayer(e, r, s.t, false); kd(r, s.t, e.col, e, p, fl); bossLayer(e, r, s.t, true); } catch (er) { fail(er); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } } else { bossAura(e, r, s.t, false); bossAlien(e, r, s.t, p, false); BOSS[e.bid](r, s.t, e.col, e, p, fl); bossAlien(e, r, s.t, p, true); bossAura(e, r, s.t, true); } ctx.restore(); }       // um modelo só: o desenho próprio de cada chefe
    else { enemyHalo(e, r, s.t); ctx.save(); { const br = .035 * Math.sin(t * 1.2 + e.ph); ctx.scale(1.18 * (1 + br), 1.18 * (1 - br)); } drawEnemy(e, r, k, t, ang, p, fl); if (k === 'native' && e.nv && !VARB[map.id]) nvMark(e, r); ctx.restore(); if (e.nk) kindFx(e, r, ang); }   // desenho 18% maior que o hitbox: lê melhor
    if (e.el) { ctx.save(); ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 14; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -s.t * 30; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#ffd23f'; star4(0, -r * 1.85, 7, s.t * 2); ctx.fill(); ctx.restore(); }
    if (e.shoot !== undefined && e.shoot > 0 && e.shoot < .6) { const k2 = 1 - e.shoot / .6; ctx.globalAlpha = 1; ctx.strokeStyle = '#05050f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r * (1.2 + e.shoot * 2), 0, TAU); ctx.stroke(); ctx.strokeStyle = k2 > .6 ? '#fff' : '#ff2e5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * (1.2 + e.shoot * 2), 0, TAU); ctx.stroke(); ctx.fillStyle = '#ff2e5c'; ctx.beginPath(); ctx.moveTo(0, -r * 2.5); ctx.lineTo(7, -r * 2.5 - 12); ctx.lineTo(-7, -r * 2.5 - 12); ctx.closePath(); ctx.fill(); }
    if (e.frz > 0) { ctx.fillStyle = 'rgba(170,225,255,.5)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e6f6ff'; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + .3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .4, Math.sin(a) * r * .4); ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3); ctx.stroke(); } }
    if (e.stun > 0) { ctx.fillStyle = '#ffe066'; for (let i = 0; i < 3; i++) { const a = s.t * 5 + i * TAU / 3; star4(Math.cos(a) * r * .9, -r * 1.35 + Math.sin(a) * 4, 5, a); ctx.fill(); } }
    if (e.psn > 0) { ctx.fillStyle = 'rgba(125,255,154,.85)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc((i - 1) * r * .5, -r * .6 - ((s.t * 20 + i * 9) % 14), 2.6, 0, TAU); ctx.fill(); } }
    if (e.brn > 0) { ctx.fillStyle = 'rgba(255,140,50,.9)'; for (let i = 0; i < 3; i++) { const fx = (i - 1) * r * .55, fh = 8 + 5 * Math.sin(s.t * 14 + i * 2); ctx.beginPath(); ctx.moveTo(fx - 4, -r * .3); ctx.quadraticCurveTo(fx, -r * .3 - fh * 1.5, fx + 4, -r * .3); ctx.fill(); } }
    if (e.conf > 0 || e.chm > 0) { ctx.strokeStyle = e.chm > 0 ? '#b57bff' : '#ff9be8'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i < 28; i++) { const a = i * .5 + s.t * 8, rr = 2 + i * .32; ctx.lineTo(Math.cos(a) * rr, -r * 1.7 + Math.sin(a) * rr); } ctx.stroke(); if (e.chm > 0) { ctx.strokeStyle = '#b57bff'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); } }
    if (k !== 'boss' && (e.hp < e.maxhp * .999 || e.inf)) hpBar(e, r);
    ctx.restore();
  }

  function drawAura(p) {       // Onda de Voz: aura permanente com anel tracejado, arcos de onda sonora e notas orbitando
    const R = (50 + 15 * s.w.wave) * (1 + .1 * (s.pa.area || 0)), col = ch.col, T = s.t;
    ctx.save(); ctx.translate(p.x, p.y + 8); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .26 + .08 * Math.sin(T * 3); ctx.drawImage(GS(col), -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.globalAlpha = .5; ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) { const a0 = T * 1.2 + i * TAU / 3; ctx.globalAlpha = .6; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * .82, a0, a0 + .9); ctx.stroke(); ctx.globalAlpha = .32; ctx.beginPath(); ctx.arc(0, 0, R * .64, a0 + .5, a0 + 1.2); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.font = '700 15px sans-serif'; ctx.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = -T * .9 + i * TAU / 3; ctx.globalAlpha = .75; ctx.fillText(i % 2 ? '♫' : '♪', Math.cos(a) * R * .92, Math.sin(a) * R * .92 + 5); }
    ctx.strokeStyle = col; for (let i = 0; i < 3; i++) { const k = (T * .7 + i / 3) % 1; ctx.globalAlpha = (1 - k) * .45; ctx.lineWidth = 2.5 * (1 - k) + .5; ctx.beginPath(); ctx.arc(0, 0, R * (.25 + .75 * k), 0, TAU); ctx.stroke(); }       // ondas sonoras saindo do centro
    ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const a = T * .8 + i * TAU / 8, tw = .5 + .5 * Math.sin(T * 6 + i * 2); ctx.globalAlpha = .3 + .6 * tw; star4(Math.cos(a) * R, Math.sin(a) * R, 3 + 3 * tw, T * 2 + i); ctx.fill(); }
    ctx.restore();
  }
  const ORBS = new Map();
  const orbSpr = cc => { let o = ORBS.get(cc); if (!o) { o = document.createElement('canvas'); o.width = o.height = 40; const x = o.getContext('2d'), gr = x.createRadialGradient(20, 20, 1, 20, 20, 20); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, cc); gr.addColorStop(1, cc + '00'); x.fillStyle = gr; x.beginPath(); x.arc(20, 20, 20, 0, 6.283185307179586); x.fill(); ORBS.set(cc, o); } return o; };
  function drawShot(b) {
    const cc = b.c || ch.col, shp = b.sh;
    ctx.save(); ctx.translate(b.x, b.y); ctx.globalCompositeOperation = 'lighter'; ctx.shadowBlur = 0;
    ctx.globalAlpha = .2; ctx.drawImage(GS(shp === 'dagger' ? '#ff3b5c' : cc), -48, -48, 96, 96); ctx.globalAlpha = .55; ctx.drawImage(GS(shp === 'dagger' ? '#ff3b5c' : cc), -30, -30, 60, 60); ctx.globalAlpha = 1;      // brilho em sprite (shadowBlur custa ~4 ms por tiro sem GPU)
    ctx.fillStyle = ctx.strokeStyle = cc; ctx.lineCap = 'round';
    switch (shp) {
      case 'bullet': ctx.rotate(b.a); ctx.lineWidth = 5; ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(8, 0); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke(); ctx.fillStyle = '#4d86ff'; ctx.beginPath(); ctx.arc(10, 0, 3.6, 0, TAU); ctx.fill(); break;
      case 'petal': ctx.rotate(b.rot * .5); for (let k = 0; k < 5; k++) { ctx.rotate(TAU / 5); ctx.fillStyle = k % 2 ? '#ffffff' : cc; ctx.beginPath(); ctx.ellipse(0, -8, 4.2, 8.5, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); break;
      case 'dagger': ctx.rotate(b.a); ctx.fillStyle = '#e8ecff'; ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-11, 0); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, 0); ctx.stroke(); break;
      case 'wave': ctx.rotate(b.a); for (let k = 0; k < 3; k++) { ctx.globalAlpha = 1 - k * .28; ctx.lineWidth = 5 - k; ctx.strokeStyle = k ? cc : '#fff'; ctx.beginPath(); ctx.arc(-8 - k * 11, 0, 17 + k * 3, -1, 1); ctx.stroke(); } break;
      case 'chord': ctx.rotate(b.a); ctx.lineWidth = 4.5; for (let k = -1; k <= 1; k++) { ctx.globalAlpha = k ? .6 : 1; ctx.strokeStyle = k ? cc : '#fff'; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(-26 + i * 10, k * 10 + (i % 2 ? 6 : -6) * Math.sin(b.rot * 2 + k + i)); ctx.stroke(); } ctx.globalAlpha = .5; ctx.beginPath(); ctx.arc(-4, 0, b.r || 22, -1.1, 1.1); ctx.stroke(); break;
      case 'spark': ctx.rotate(b.rot); star4(0, 0, 13, 0); ctx.fill(); ctx.fillStyle = '#fff'; star4(0, 0, 6, .4); ctx.fill(); break;
      case 'note': ctx.rotate(Math.sin(b.rot) * .3); ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(-3, 8, 6.2, 4.4, -.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(2.4, 7); ctx.lineTo(2.4, -12); ctx.quadraticCurveTo(10, -9, 9, -2); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-3, 8, 3, 2, -.4, 0, TAU); ctx.fill(); break;
      default: ctx.drawImage(orbSpr(cc), -20, -20, 40, 40); ctx.fillStyle = '#fff'; ctx.globalAlpha = .85; star4(0, 0, 6 + 2 * Math.sin(s.t * 14 + b.x * .1), s.t * 3); ctx.fill();
    }
    ctx.restore();
  }
  function trail(b) {
    if (s.shots.length > 50 && Math.random() < .65) return;           // menos rastro quando há muitos tiros
    const c = b.c || ch.col, sh = b.sh, P = (o) => s.pt.push(o);
    if (sh === 'bullet') P({ x: b.x, y: b.y, vx: 0, vy: 0, life: .18, max: .18, col: c, size: 3 });
    else if (sh === 'petal') { if (Math.random() < .5) P({ x: b.x, y: b.y, vx: rnd(-20, 20), vy: rnd(-20, 20), life: .45, max: .45, col: c, size: 5, g: '*' }); }
    else if (sh === 'wave') { if (Math.random() < .4) P({ x: b.x, y: b.y + rnd(-10, 10), vx: 0, vy: 0, life: .3, max: .3, col: c, size: 4 }); }
    else if (sh === 'chord') { if (Math.random() < .8) P({ x: b.x + rnd(-10, 10), y: b.y + rnd(-10, 10), vx: 0, vy: 0, life: .35, max: .35, col: Math.random() < .5 ? c : '#fff', size: rnd(3, 6) }); }
    else if (sh === 'spark') { if (Math.random() < .7) P({ x: b.x, y: b.y, vx: rnd(-40, 40), vy: rnd(-40, 40), life: .4, max: .4, col: c, size: 6, g: '*' }); }
    else if (sh === 'note') { P({ x: b.x, y: b.y, vx: 0, vy: 0, life: .3, max: .3, col: c, size: 3 }); if (Math.random() < .12) P({ x: b.x, y: b.y, vx: rnd(-15, 15), vy: -20, life: .6, max: .6, col: c, size: 7, g: '♪' }); }
    else { if (Math.random() < .8) P({ x: b.x, y: b.y, vx: 0, vy: 0, life: .25, max: .25, col: c, size: 3 }); if (Math.random() < .22) P({ x: b.x, y: b.y, vx: rnd(-30, 30), vy: rnd(-30, 30), life: .4, max: .4, col: c, size: 5, g: '*' }); }
  }

  function drawReticle() {
    const x = aim.x, y = aim.y, pu = Math.sin(s.t * 6), r = 17 + pu * 1.6, g = 9, L = 14, col = ch.acc, ph = s.t * 1.4;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // linha tracejada fraca do personagem até a mira (mostra para onde o ataque vai)
    const px = s.p.x - (s.p.x - W / 2), py = s.p.y - (s.p.y - H / 2) - 18, dx = x - px, dy = y - py, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd > 60) { ctx.globalAlpha = .28; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.moveTo(px + dx / dd * 44, py + dy / dd * 44); ctx.lineTo(x - dx / dd * (r + 12), y - dy / dd * (r + 12)); ctx.stroke(); ctx.setLineDash([]); }
    // cada traço é desenhado duas vezes: contorno escuro grosso por baixo e traço claro por cima (aparece em qualquer fundo)
    const draw2 = (w1, c1, w2, c2, fn) => { ctx.globalAlpha = 1; ctx.strokeStyle = c1; ctx.lineWidth = w1; fn(); ctx.strokeStyle = c2; ctx.lineWidth = w2; fn(); };
    const shape = () => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.moveTo(x - r - L, y); ctx.lineTo(x - r + g - 3, y); ctx.moveTo(x + r - g + 3, y); ctx.lineTo(x + r + L, y); ctx.moveTo(x, y - r - L); ctx.lineTo(x, y - r + g - 3); ctx.moveTo(x, y + r - g + 3); ctx.lineTo(x, y + r + L); ctx.stroke(); };
    draw2(6.5, 'rgba(5,5,18,.9)', 3, '#ffffff', shape);
    // quatro marcadores girando na cor do personagem
    ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.strokeStyle = col; ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i++) { const a = ph + i * Math.PI / 2; ctx.beginPath(); ctx.arc(x, y, r + 7, a, a + .55); ctx.stroke(); } ctx.shadowBlur = 0;
    ctx.fillStyle = '#05051a'; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 1.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // ---------- borda do palco (o limite que ninguém passa) ----------
  // My Clementis: só a plateia | Karma: o fim do palco e a plateia pegando fogo | demais palcos: barreira de neon na cor do palco
  const hsh = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const PEOPLE = { crowd: ['#0e1a2e', '#1a1233', '#0b2228', '#2a1230', '#10162a'], fire: ['#1d0b0b', '#26100a', '#16070b', '#2a130c'] };
  const GLOWS = ['#3ef0ff', '#ff2e88', '#ffd23f', '#7dff9a', '#c28bff'];
  const HAIRS = ['#0d0a10', '#2a1a12', '#3d2a1a', '#18122a', '#4a2c1c', '#0b0d18', '#5b3a22', '#6b2d3a'], SKINS = ['#e9c3a6', '#c99572', '#a8714e', '#f1d4bd', '#8a5a3c', '#d6a888'];
  // Plateia de cada palco: cores dos corpos, luz da borda, cabeça e o que eles seguram (bastão, vela, celular, orbe, olhos, estrela, fogo)
  const CROWD = {
    clementis: { body: PEOPLE.crowd, rim: 'rgba(255,150,190,.42)', head: '#241b30', prop: 'stick', glows: GLOWS },
    blinkgone: { body: ['#0a1230', '#12103a', '#081f33', '#1a0f38'], rim: 'rgba(90,240,255,.5)', head: '#161433', prop: 'stick', glows: ['#3ef0ff', '#ff2e88', '#7dff9a', '#8a6bff'] },
    blacksorrow: { body: ['#0d1526', '#101a30', '#0a1020', '#141c34'], rim: 'rgba(200,215,255,.48)', head: '#1a2238', prop: 'candle', glows: ['#dfe9ff', '#ffe9b8', '#b8c8ff'] },
    ruler: { body: ['#1f0f1a', '#2a1220', '#180c16', '#26121c'], rim: 'rgba(255,215,130,.46)', head: '#2a1a22', prop: 'orb', glows: ['#ffd27a', '#fff0b8', '#ffb86b'] },
    cure: { body: ['#0c1a1c', '#0f2224', '#0a1517', '#12292b'], rim: 'rgba(150,255,240,.42)', head: '#14282a', prop: 'phone', glows: ['#9ffcf0', '#ffffff', '#c8fff6'] },
    karma: { body: PEOPLE.fire, rim: 'rgba(255,150,60,.5)', head: '#33180f', prop: 'fire', glows: ['#ff7a2a', '#ffc15a'] },
    unknown: { body: ['#120d26', '#1a1236', '#0d0a1e', '#17102e'], rim: 'rgba(150,120,255,.48)', head: '#1c1438', prop: 'eye', glows: ['#38e0d0', '#c8b8ff', '#ff5a7a'] }
  };
  // adereço de um espectador (x,y = centro da cabeça; r = tamanho). Tudo em modo 'lighter' com sprites de brilho (barato).
  function crowdProp(kind, gl, x, y, r, T, i, h1, h2, a) {
    const c = gl[(h2 * gl.length) | 0], wv = Math.sin(T * 4 + i) * 5;
    if (kind === 'stick') { ctx.globalAlpha = a; ctx.drawImage(GS(c), x - r * 1.15 + wv - 12, y - r - 20, 24, 24); ctx.drawImage(GS(c), x + r * 1.15 - wv - 12, y - r - 20, 24, 24); }
    else if (kind === 'candle') { const fl = .75 + .25 * Math.sin(T * 9 + i * 3); ctx.globalAlpha = a * fl; ctx.drawImage(GS(c), x + r * 1.1 - 13, y - r - 22, 26, 26); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillRect(x + r * 1.1 - 1, y - r - 9, 2, 4); }
    else if (kind === 'phone') { const hx = x - r * 1.1 + wv * .4, hy = y - r - 12; ctx.globalAlpha = a * .8; ctx.drawImage(GS(c), hx - 14, hy - 16, 28, 28); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(hx - 3.5, hy - 8, 7, 11); }
    else if (kind === 'orb') { ctx.globalAlpha = a; const oy = y - r - 24 - Math.sin(T * 2 + i) * 5; ctx.drawImage(GS(c), x - 15, oy - 15, 30, 30); ctx.globalAlpha = Math.min(1, a * 1.4); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, oy, 2.2, 0, TAU); ctx.fill(); }
    else if (kind === 'eye') { const bl = Math.sin(T * .9 + i * 5) > .93 ? .1 : 1; ctx.globalAlpha = Math.min(1, a * 1.3); ctx.drawImage(GS(c), x - r * .46 - 6, y - 6 * bl, 12, 12 * bl + .1); ctx.drawImage(GS(c), x + r * .46 - 6, y - 6 * bl, 12, 12 * bl + .1); }
    else if (kind === 'star') { ctx.globalAlpha = a; const hx = x + r * 1.15 - wv * .5, hy = y - r - 16, tw = .6 + .4 * Math.sin(T * 5 + i); ctx.drawImage(GS(c), hx - 14, hy - 14, 28, 28); ctx.fillStyle = '#fff'; ctx.globalAlpha = a * tw; ctx.fillRect(hx - 6 * tw, hy - .8, 12 * tw, 1.6); ctx.fillRect(hx - .8, hy - 6 * tw, 1.6, 12 * tw); }
  }
  function flame(x, y, h, w, ph) {
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 1.05, y - h * .5, x + Math.sin(ph) * w * .7, y - h);
    ctx.quadraticCurveTo(x + w * 1.05, y - h * .5, x + w, y); ctx.closePath(); ctx.fill();
  }
  function drawEdge() {
    const p = s.p, A = ARENA, x0 = p.x - W / 2 - 90, x1 = p.x + W / 2 + 90, y0 = p.y - H / 2 - 90, y1 = p.y + H / 2 + 90, NEAR = 420, T = s.t;
    if (x0 > -A + NEAR && x1 < A - NEAR && y0 > -A + NEAR && y1 < A - NEAR) return;       // longe das bordas: nada a desenhar
    const style = map.id === 'clementis' ? 'crowd' : map.id === 'karma' ? 'fire' : 'wall', col = map.col || '#3ef0ff', fire = style === 'fire';
    const CR = CROWD[map.id];
    const SIDES = [[-1, 0, x0 < -A], [1, 0, x1 > A], [0, -1, y0 < -A], [0, 1, y1 > A]];
    // sombra que escurece o chão perto da borda
    for (const [nx, ny, vis] of SIDES) {
      if (!(vis || (nx < 0 && x0 < -A + NEAR) || (nx > 0 && x1 > A - NEAR) || (ny < 0 && y0 < -A + NEAR) || (ny > 0 && y1 > A - NEAR))) continue;
      const ex = nx * A, ey = ny * A, g = ctx.createLinearGradient(ex, ey, ex - nx * NEAR, ey - ny * NEAR); g.addColorStop(0, fire ? 'rgba(60,0,0,.42)' : 'rgba(0,0,10,.38)'); g.addColorStop(1, 'rgba(0,0,10,0)'); ctx.fillStyle = g;
      if (nx) ctx.fillRect(nx < 0 ? -A : A - NEAR, y0, NEAR, y1 - y0); else ctx.fillRect(x0, ny < 0 ? -A : A - NEAR, x1 - x0, NEAR);
    }
    // luz do palco espalhada no chão perto da borda
    if (style !== 'wall') for (const [nx, ny, vis] of SIDES) {
      if (!(vis || (nx < 0 && x0 < -A + NEAR) || (nx > 0 && x1 > A - NEAR) || (ny < 0 && y0 < -A + NEAR) || (ny > 0 && y1 > A - NEAR))) continue;
      const ex = nx * A, ey = ny * A, g = ctx.createLinearGradient(ex, ey, ex - nx * 200, ey - ny * 200); g.addColorStop(0, hexA(fire ? '#ff7a2a' : '#ff4fa8', .3 + .08 * Math.sin(T * 2))); g.addColorStop(1, hexA(fire ? '#ff7a2a' : '#ff4fa8', 0)); ctx.fillStyle = g;
      if (nx) ctx.fillRect(nx < 0 ? ex : ex - 200, y0, 200, y1 - y0); else ctx.fillRect(x0, ny < 0 ? ey : ey - 200, x1 - x0, 200);
    }
    // fora do palco: escuro, com luz do palco batendo na plateia perto da borda
    for (const [nx, ny, vis] of SIDES) {
      if (!vis) continue;
      const ex = nx * A, ey = ny * A, g = ctx.createLinearGradient(ex, ey, ex + nx * 420, ey + ny * 420);
      if (fire) { g.addColorStop(0, '#3a0c06'); g.addColorStop(.25, '#1a0508'); g.addColorStop(1, '#070205'); }
      else if (style === 'crowd') { g.addColorStop(0, '#173246'); g.addColorStop(.25, '#0a1220'); g.addColorStop(1, '#04070f'); }
      else { g.addColorStop(0, '#0d1030'); g.addColorStop(1, '#03040c'); }
      ctx.fillStyle = g;
      if (nx) ctx.fillRect(nx < 0 ? x0 - 20 : A, y0 - 20, nx < 0 ? -A - x0 + 20 : x1 - A + 20, y1 - y0 + 40); else ctx.fillRect(x0 - 20, ny < 0 ? y0 - 20 : A, x1 - x0 + 40, ny < 0 ? -A - y0 + 20 : y1 - A + 20);
    }
    ctx.save();
    for (const [nx, ny, vis] of SIDES) {
      if (!vis) continue;
      const horiz = !nx, u0 = Math.floor((horiz ? x0 : y0) / 30) * 30, u1 = horiz ? x1 : y1, ex = nx * A, ey = ny * A;
      if (style === 'wall') {       // barreira de energia: brilho no chão, base metálica, linha de neon pulsante, setas correndo e postes de luz com feixe
        const pu = .5 + .5 * Math.sin(T * 2.2), line = (ox = 0) => { ctx.beginPath(); ctx.moveTo(horiz ? x0 : ex - nx * ox, horiz ? ey - ny * ox : y0); ctx.lineTo(horiz ? x1 : ex - nx * ox, horiz ? ey - ny * ox : y1); ctx.stroke(); };
        const fg = ctx.createLinearGradient(ex, ey, ex - nx * 170, ey - ny * 170); fg.addColorStop(0, hexA(col, .36 + .12 * pu)); fg.addColorStop(1, hexA(col, 0)); ctx.fillStyle = fg;
        if (nx) ctx.fillRect(nx < 0 ? ex : ex - 170, y0, 170, y1 - y0); else ctx.fillRect(x0, ny < 0 ? ey : ey - 170, x1 - x0, 170);
        ctx.fillStyle = '#0a0e26'; if (nx) ctx.fillRect(nx < 0 ? ex - 24 : ex, y0, 24, y1 - y0); else ctx.fillRect(x0, ny < 0 ? ey - 24 : ey, x1 - x0, 24);
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = col;
        ctx.lineWidth = 18; ctx.globalAlpha = .15 + .1 * pu; line(); ctx.lineWidth = 7; ctx.globalAlpha = .5; line(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.globalAlpha = .95; line();
        ctx.strokeStyle = col; ctx.setLineDash([22, 32]); ctx.lineDashOffset = -T * 90; ctx.lineWidth = 4; ctx.globalAlpha = .7; line(14); ctx.setLineDash([]);
        for (let u = Math.floor(u0 / 180) * 180; u < u1; u += 180) {
          const px = horiz ? u : ex, py = horiz ? ey : u, bg = ctx.createLinearGradient(px, py, px + nx * 100, py + ny * 100); bg.addColorStop(0, hexA(col, .65)); bg.addColorStop(1, hexA(col, 0));
          ctx.globalAlpha = 1; ctx.strokeStyle = bg; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + nx * 100, py + ny * 100); ctx.stroke();
          ctx.globalAlpha = .9; ctx.drawImage(GS(col), px - 32, py - 32, 64, 64); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(px, py - 8); ctx.lineTo(px + 6, py); ctx.lineTo(px, py + 8); ctx.lineTo(px - 6, py); ctx.closePath(); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!CR) continue;       // palcos de barreira também têm plateia atrás dela
      }
      if (style === 'crowd') {       // beira do palco: faixa de luz rosa e lâmpadas de camarim acendendo em sequência
        ctx.fillStyle = '#170d24'; if (nx) ctx.fillRect(nx < 0 ? ex - 20 : ex, y0, 20, y1 - y0); else ctx.fillRect(x0, ny < 0 ? ey - 20 : ey, x1 - x0, 20);
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff4fa8'; ctx.lineCap = 'round'; ctx.lineWidth = 14; ctx.globalAlpha = .22; ctx.beginPath(); ctx.moveTo(horiz ? x0 : ex, horiz ? ey : y0); ctx.lineTo(horiz ? x1 : ex, horiz ? ey : y1); ctx.stroke();
        ctx.strokeStyle = '#ffd6ec'; ctx.lineWidth = 2.5; ctx.globalAlpha = .9; ctx.stroke();
        for (let u = u0; u < u1; u += 48) { const px = horiz ? u : ex, py = horiz ? ey : u, on = Math.sin(T * 3 - u * .02) > -.25; ctx.globalAlpha = on ? 1 : .22; ctx.drawImage(GS('#ffe3a3'), px - 18, py - 18, 36, 36); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      if (fire) {       // Karma: a quina do palco (o fim do chão) com luzes de rampa
        ctx.fillStyle = '#3b0d0d'; if (horiz) ctx.fillRect(x0, ny < 0 ? ey - 16 : ey, x1 - x0, 16); else ctx.fillRect(nx < 0 ? ex - 16 : ex, y0, 16, y1 - y0);
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(horiz ? x0 : ex, horiz ? ey : y0); ctx.lineTo(horiz ? x1 : ex, horiz ? ey : y1); ctx.stroke();
        for (let u = u0; u < u1; u += 60) { const gl = ctx.createRadialGradient(horiz ? u : ex, horiz ? ey : u, 1, horiz ? u : ex, horiz ? ey : u, 26); gl.addColorStop(0, 'rgba(255,220,140,.95)'); gl.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(horiz ? u : ex, horiz ? ey : u, 26, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      // plateia vista de cima: 4 fileiras (de trás para a frente), cabeça + ombros, mãos/bastões ou fogo
      const rows = SK === 0 && QK === 0 ? 4 : 7, PCOLS = CR ? CR.body : PEOPLE[style], rim = CR ? CR.rim : 'rgba(255,150,190,.4)', gap = style === 'wall' ? 26 : 0;
      for (let row = rows - 1; row >= 0; row--) {
        const d = 30 + gap + row * 31, step = 21, off = (row % 2) * 10.5, rad = 12 + row * .8;
        for (let u = u0 - off - step; u < u1 + step; u += step) {
          const i = Math.round((u + off) / step), seed = i * 7 + row * 131 + (nx + 2) * 17 + (ny + 2) * 53, h1 = hsh(seed), h2 = hsh(seed + 1.7), h3 = hsh(seed + 3.3);
          const sway = Math.sin(s.t * (2.2 + h1) + seed) * 2.5, uu = u + off + (h2 - .5) * 8, px = horiz ? uu + sway : ex + nx * (d + (h3 - .5) * 8 + sway), py = horiz ? ey + ny * (d + (h3 - .5) * 8 + sway) : uu + sway;
          // pessoa vista de cima, iluminada pelo palco: braços (alguns levantados), ombros com luz de contorno, cabeça com cabelo e brilho voltado ao palco
          const lite = row < 2 ? 1 : .8, toS = Math.atan2(-ny, -nx), hairC = h3 < .42 ? (CR ? CR.head : '#241b30') : HAIRS[(h2 * HAIRS.length) | 0];
          ctx.globalAlpha = lite;
          if (row < 5 && h2 < .62) {       // braços para o alto, com as mãos acesas pela luz
            const wv = Math.sin(s.t * 3.2 + seed) * 4, ah = rad * 1.5 + h1 * 7; ctx.strokeStyle = PCOLS[(h1 * PCOLS.length) | 0]; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.beginPath();
            ctx.moveTo(px - rad * .95, py); ctx.lineTo(px - rad * 1.15 + wv, py - ah); if (h3 > .3) { ctx.moveTo(px + rad * .95, py); ctx.lineTo(px + rad * 1.15 - wv, py - ah * (.8 + h1 * .3)); } ctx.stroke();
            ctx.fillStyle = SKINS[(h3 * SKINS.length) | 0]; ctx.beginPath(); ctx.arc(px - rad * 1.15 + wv, py - ah, 2.7, 0, TAU); if (h3 > .3) { ctx.moveTo(px + rad * 1.15 - wv + 2.7, py - ah * (.8 + h1 * .3)); ctx.arc(px + rad * 1.15 - wv, py - ah * (.8 + h1 * .3), 2.7, 0, TAU); } ctx.fill();
          }
          ctx.fillStyle = PCOLS[(h1 * PCOLS.length) | 0]; ctx.strokeStyle = rim; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.ellipse(px, py, rad * 1.28, rad * 1.04, horiz ? 0 : Math.PI / 2, 0, TAU); ctx.fill();       // ombros
          ctx.beginPath(); ctx.arc(px, py, rad * 1.1, toS - .9, toS + .9); ctx.stroke();                                    // luz de contorno nos ombros (lado do palco)
          ctx.fillStyle = hairC; ctx.beginPath(); ctx.arc(px, py, rad * .66, 0, TAU); ctx.fill();                          // cabeça com cabelo
          ctx.strokeStyle = rim; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(px, py, rad * .66, toS - 1, toS + 1); ctx.stroke();       // brilho no cabelo
          ctx.fillStyle = SKINS[(h3 * SKINS.length) | 0]; ctx.globalAlpha = lite * .85; ctx.beginPath(); ctx.arc(px - nx * rad * .1, py - ny * rad * .1 + 1, rad * .34, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;       // rosto
          if (row === 0 && h1 > .9) {       // flash de câmera / celular aqui e ali
            const fl = Math.max(0, Math.sin(s.t * 2.3 + seed * 3.1)); if (fl > .85) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (fl - .85) * 6; ctx.drawImage(GS('#ffffff'), px - 26, py - rad - 30, 52, 52); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } }
          if (row > (fire ? 2 : 3) || !SK) continue;
          if (fire) {         // plateia pegando fogo: chamas nas mãos e na cabeça
            if (h2 < .8) { const fh = 16 + h3 * 22 + 6 * Math.sin(s.t * 11 + seed), fw = 5 + h1 * 4, ph = s.t * 7 + seed;
              ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .9; ctx.fillStyle = '#ff3b12'; flame(px, py, fh * 1.25, fw * 1.4, ph); ctx.fillStyle = '#ff9a1f'; flame(px, py, fh * .85, fw, ph + 1); ctx.fillStyle = '#ffe27a'; flame(px, py, fh * .45, fw * .5, ph + 2);
              const em = ((s.t * 38 + h1 * 90) % 70); ctx.globalAlpha = Math.max(0, 1 - em / 70); ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(px + Math.sin(em * .2 + seed) * 8, py - fh - em, 2, 0, TAU); ctx.fill();
              ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
          } else if (CR && h1 < .62) {         // adereço do palco: bastão, vela, celular, orbe, olhos ou estrela
            ctx.globalCompositeOperation = 'lighter'; crowdProp(CR.prop, CR.glows, px, py, rad, s.t, seed, h1, h2, .85); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          }
        }
      }
    }
    // luz do palco lavando a plateia perto da borda (cor do palco) e névoa de efeito
    for (const [nx, ny, vis] of SIDES) {
      if (!vis) continue; const ex = nx * A, ey = ny * A, wc = fire ? '#ff7a2a' : style === 'crowd' ? '#ff4fa8' : col, pu = .8 + .2 * Math.sin(T * 1.7 + nx * 2 + ny);
      const g = ctx.createLinearGradient(ex, ey, ex + nx * 300, ey + ny * 300); g.addColorStop(0, hexA(wc, .3 * pu)); g.addColorStop(.5, hexA(wc, .1 * pu)); g.addColorStop(1, hexA(wc, 0));
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; if (nx) ctx.fillRect(nx < 0 ? x0 - 20 : A, y0, nx < 0 ? -A - x0 + 20 : x1 - A + 20, y1 - y0); else ctx.fillRect(x0, ny < 0 ? y0 - 20 : A, x1 - x0, ny < 0 ? -A - y0 + 20 : y1 - A + 20);
      ctx.globalCompositeOperation = 'source-over';
    }
    // pilares de luz nos quatro cantos do palco
    for (const cxn of [-A, A]) for (const cyn of [-A, A]) {
      if (cxn < x0 - 120 || cxn > x1 + 120 || cyn < y0 - 120 || cyn > y1 + 120) continue;
      const cc = fire ? '#ff7a2a' : style === 'crowd' ? '#ff4fa8' : col, pu = .6 + .4 * Math.sin(T * 2.4 + cxn);
      ctx.save(); ctx.translate(cxn, cyn); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = .6 * pu; ctx.drawImage(GS(cc), -140, -140, 280, 280);
      const bg = ctx.createLinearGradient(0, 0, 0, -520); bg.addColorStop(0, hexA(cc, .6)); bg.addColorStop(1, hexA(cc, 0)); ctx.fillStyle = bg; ctx.globalAlpha = .8; ctx.fillRect(-16, -520, 32, 520);
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(14, 0); ctx.lineTo(0, 26); ctx.lineTo(-14, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = cc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 38 + 4 * pu, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  // plateia distante: a atmosfera do palco continua em qualquer ponto do mapa (não só perto da borda)
  function drawAmbient(cx, cy) {
    const CR = CROWD[map.id]; if (!CR) return;
    const fire = map.id === 'karma', T = s.t, o = { cx, cy, W, H }, kind = CR.prop, gl = CR.glows, arms = kind === 'stick' || kind === 'candle' || kind === 'phone' || kind === 'star';
    ctx.save();
    if (map.id === 'karma') {       // luzes distantes na atmosfera do palco (My Clementis não tem)
      ctx.globalCompositeOperation = 'lighter';
      if (fire) cells(o, .22, 150, (x, y, gx, gy) => { const k = (T * (.12 + .1 * H32(gx, gy, 3)) + H32(gx, gy, 4)) % 1; ctx.globalAlpha = Math.sin(k * Math.PI) * .55; const r = 5 + 8 * H32(gx, gy, 5); ctx.drawImage(GS(H32(gx, gy, 6) < .5 ? '#ff7a2a' : '#ffc15a'), x + Math.sin(T + gx) * 14 - r, y - k * 170 - r, r * 2, r * 2); });
      else cells(o, .22, 170, (x, y, gx, gy) => { const sw = Math.sin(T * 2.4 + gx * 1.7 + gy) * 7, c = GLOWS[(H32(gx, gy, 3) * GLOWS.length) | 0]; ctx.globalAlpha = .55 + .25 * Math.sin(T * 3 + gx + gy); ctx.drawImage(GS(c), x + sw - 14, y - 14, 28, 28); ctx.fillStyle = '#fff'; ctx.globalAlpha = .7; ctx.fillRect(x + sw - 1, y - 7, 2, 14); });
    }
    // plateia em primeiro plano, na base da tela: névoa escura, feixes de luz e bokeh do palco, 3 fileiras de silhuetas
    // (cabelo, braços com mãos e adereços que balançam no ritmo) e uma fileira escura bem à frente para dar profundidade
    const base = H - 10, step = 38, off = ((cx * .7) % step + step) % step, rowsN = ema > 20 ? 2 : 3, beat = Math.max(0, Math.sin(T * 4.4)), fancy = ema < 26;
    { const hz = 200, g = ctx.createLinearGradient(0, H - hz, 0, H); g.addColorStop(0, 'rgba(2,2,12,0)'); g.addColorStop(.55, 'rgba(2,2,12,.4)'); g.addColorStop(1, 'rgba(2,2,12,.85)'); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, H - hz, W, hz); }
    if (fancy) {
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 4; b++) { const bx = W * (b + .5) / 4 + Math.sin(T * .6 + b * 1.7) * W * .12, sw = Math.sin(T * .9 + b * 2.3) * 150, c = gl[b % gl.length], g = ctx.createLinearGradient(0, H - 340, 0, H); g.addColorStop(0, c + '00'); g.addColorStop(1, c + '38'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 14, H); ctx.lineTo(bx + sw - 100, H - 340); ctx.lineTo(bx + sw + 100, H - 340); ctx.lineTo(bx + 14, H); ctx.closePath(); ctx.fill(); }
      for (let i = 0; i < 10; i++) { const x = (((i * W / 10 + T * 9 * (i % 2 ? 1 : -1)) % W) + W) % W, y = H - 100 - H32(i, 1, 2) * 100; ctx.globalAlpha = .22 + .2 * Math.sin(T * 1.6 + i * 1.9); ctx.drawImage(GS(gl[i % gl.length]), x - 20, y - 20, 40, 40); }
    }
    for (let row = rowsN - 1; row >= 0; row--) {
      const r = 15 - row * 2, x0 = -step + off + (row % 2 ? step / 2 : 0), yb = base - row * 17 - 6, al = row === 0 ? .94 : row === 1 ? .8 : .62;
      const Y = (i, h1) => yb + Math.sin(T * (2 + h1) + i) * 2.5 - (arms ? Math.max(0, Math.sin(T * 3 + i)) * 1.5 : 0) - (h1 < .45 ? beat * 3.2 * (1 - row * .25) : 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al;
      if (arms) {       // braços levantados com contorno escuro e mãos
        const arm = new Path2D(), hand = new Path2D();
        for (let x = x0; x < W + step; x += step) { const i = Math.round((x - off) / step), h1 = H32(i + row * 31, row, 7); if (h1 >= .6) continue; const y = Y(i, h1), wv = Math.sin(T * 4 + i) * 5, lx = x - r * 1.15 + wv, ly = y - r - 8;
          arm.moveTo(x - r * .9, y + 10); arm.lineTo(lx, ly); hand.moveTo(lx + 3.6, ly); hand.arc(lx, ly, 3.6, 0, TAU);
          if (kind !== 'candle') { const rx = x + r * 1.15 - wv; arm.moveTo(x + r * .9, y + 10); arm.lineTo(rx, ly); hand.moveTo(rx + 3.6, ly); hand.arc(rx, ly, 3.6, 0, TAU); } }
        ctx.lineCap = 'round'; ctx.strokeStyle = '#04040c'; ctx.lineWidth = 8; ctx.stroke(arm); ctx.strokeStyle = CR.body[row % CR.body.length]; ctx.lineWidth = 5; ctx.stroke(arm); ctx.fillStyle = CR.head; ctx.fill(hand); ctx.strokeStyle = CR.rim; ctx.lineWidth = 1; ctx.globalAlpha = al * .6; ctx.stroke(hand); ctx.globalAlpha = al;
      }
      ctx.fillStyle = CR.body[(row * 2) % CR.body.length]; ctx.beginPath();       // corpos e cabeças
      for (let x = x0; x < W + step; x += step) { const i = Math.round((x - off) / step), h1 = H32(i + row * 31, row, 7), y = Y(i, h1);
        ctx.moveTo(x + r * 1.7, y + 18); ctx.ellipse(x, y + 18, r * 1.7, r * 1.15, 0, 0, Math.PI, true); ctx.moveTo(x + r * .64, y); ctx.arc(x, y, r * .64, 0, TAU); }
      ctx.fill();
      ctx.fillStyle = '#020208'; ctx.globalAlpha = al * .85; ctx.beginPath();       // cabelo: calota escura sobre a cabeça
      for (let x = x0; x < W + step; x += step) { const i = Math.round((x - off) / step), h1 = H32(i + row * 31, row, 7), y = Y(i, h1), hx = (h1 * 7 % 1) * .5; ctx.moveTo(x + r * .7, y); ctx.arc(x, y, r * .7, Math.PI * (.92 + hx * .1), Math.PI * (2.08 - hx * .1)); ctx.closePath(); }
      ctx.fill(); ctx.globalAlpha = al;
      ctx.strokeStyle = CR.rim; ctx.lineWidth = 1.6; ctx.beginPath();       // luz de contorno nos ombros e na cabeça (vem do palco)
      for (let x = x0; x < W + step; x += step) { const i = Math.round((x - off) / step), h1 = H32(i + row * 31, row, 7), y = Y(i, h1); ctx.moveTo(x - r * 1.5, y + 14); ctx.quadraticCurveTo(x - r * 1.3, y + 3, x - r * .6, y + 2); ctx.moveTo(x - r * .6, y - r * .1); ctx.arc(x, y, r * .66, Math.PI * 1.05, Math.PI * 1.75); }
      ctx.globalAlpha = al * .8; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (let x = x0; x < W + step; x += step) { const i = Math.round((x - off) / step), h1 = H32(i + row * 31, row, 7), h2 = H32(i + row * 31, row, 9), y = Y(i, h1);
        if (fire) { ctx.globalAlpha = row ? .3 : .5; const fh = 14 + h1 * 16 + 5 * Math.sin(T * 10 + i); ctx.fillStyle = '#ff5a1a'; flame(x, y - r * .4, fh, 5 + h1 * 3, T * 6 + i); ctx.fillStyle = '#ffd27a'; flame(x, y - r * .4, fh * .5, 3, T * 6 + i + 1); }
        else if (h1 < .6) { crowdProp(kind, gl, x, y, r, T, i, h1, h2, row ? .4 : .65); }
        else if (fancy && h1 > .93) { ctx.globalAlpha = (.4 + .5 * Math.abs(Math.sin(T * 9 + i * 3))) * (row ? .5 : .85); ctx.fillStyle = '#fff'; star4(x + r * .3, y - r * .9, 4 + 2 * h2, T * 2 + i); ctx.fill(); } }       // flashes de câmera/celular
    }
    if (fancy) {       // fileira escura da frente: cabeças grandes cortadas pela borda da tela
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; const r = 24, st = 88, o2 = ((cx * 1.15) % st + st) % st; ctx.fillStyle = '#03030a'; ctx.beginPath();
      for (let x = -st + o2; x < W + st; x += st) { const i = Math.round((x - o2) / st), y = H + 6 - H32(i, 5, 11) * 10 + Math.sin(T * 2.2 + i) * 2 - beat * 2; ctx.moveTo(x + r * 1.7, y + 22); ctx.ellipse(x, y + 22, r * 1.7, r * 1.2, 0, 0, Math.PI, true); ctx.moveTo(x + r * .62, y - 4); ctx.arc(x, y - 4, r * .62, 0, TAU); }
      ctx.fill(); ctx.strokeStyle = CR.rim; ctx.lineWidth = 2; ctx.globalAlpha = .55; ctx.beginPath();
      for (let x = -st + o2; x < W + st; x += st) { const i = Math.round((x - o2) / st), y = H + 6 - H32(i, 5, 11) * 10 + Math.sin(T * 2.2 + i) * 2 - beat * 2; ctx.moveTo(x - r * 1.45, y + 16); ctx.quadraticCurveTo(x - r * 1.25, y + 4, x - r * .55, y + 2); ctx.moveTo(x - r * .55, y - 6); ctx.arc(x, y - 4, r * .64, Math.PI * 1.05, Math.PI * 1.7); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ================= v31: atmosfera do chefe — o palco muda quando ele chega e volta ao normal quando ele cai =================
  // My Clementis: rosa acinzentado | Blink Gone: tela verde | Black Sorrow e Cure: chuva | Karma: fogo | Unknown: vermelho
  const ATMC = { clementis: 1, blinkgone: 1, blacksorrow: 1, cure: 1, karma: 1, unknown: 1 };
  let scanPat = null;
  const scanPattern = () => scanPat || (scanPat = (() => { const k = document.createElement('canvas'); k.width = 4; k.height = 4; const g = k.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 4, 1); return ctx.createPattern(k, 'repeat'); })());
  // camada de fundo (sob inimigos e jogador): chamas no chão do Karma e ondulações das gotas na chuva
  function atmBack(cx, cy) {
    const a = s.atm || 0; if (a <= .01 || !ATMC[map.id]) return; const k = a * a * (3 - 2 * a), T = s.t, id = map.id;
    const grid = (size, prob, fn) => { const gx0 = Math.floor(-cx / size) - 1, gy0 = Math.floor(-cy / size) - 1, nx = Math.ceil(W / size) + 3, ny = Math.ceil(H / size) + 3;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const gx = gx0 + i, gy = gy0 + j; if (H32(gx, gy, 1) > prob) continue; fn(gx * size + H32(gx, gy, 2) * size + cx, gy * size + H32(gx, gy, 3) * size + cy, gx, gy); } };
    ctx.save();
    if (id === 'karma') {
      ctx.globalCompositeOperation = 'lighter';
      grid(ema > 24 ? 160 : 110, .55, (x, y, gx, gy) => { const h = (26 + 34 * H32(gx, gy, 4)) * k, ph = T * 5 + gx * 1.3 + gy;
        ctx.globalAlpha = .28 * k; ctx.drawImage(GS('#ff5a1a'), x - 50, y - 46, 100, 70);
        ctx.globalAlpha = .75 * k; ctx.fillStyle = '#ff4a14'; flame(x, y, h, 11, ph); flame(x - 12, y + 4, h * .7, 8, ph + 1.4); flame(x + 13, y + 3, h * .6, 8, ph + 2.1);
        ctx.globalAlpha = .85 * k; ctx.fillStyle = '#ffb02e'; flame(x, y, h * .62, 6.5, ph + .6); ctx.fillStyle = '#fff3b0'; flame(x, y, h * .28, 3.2, ph + 1); });
    } else if (id === 'cure' || id === 'blacksorrow') {
      ctx.lineWidth = 1.6; ctx.strokeStyle = id === 'cure' ? '#c8f6ff' : '#dfe8ff';
      grid(ema > 24 ? 120 : 80, .6, (x, y, gx, gy) => { const ph = (T * (.9 + H32(gx, gy, 5) * .5) + H32(gx, gy, 6)) % 1; ctx.globalAlpha = (1 - ph) * .55 * k; ctx.beginPath(); ctx.ellipse(x, y, 4 + 24 * ph, (4 + 24 * ph) * .38, 0, 0, TAU); ctx.stroke(); });
    }
    ctx.restore();
  }
  // camada da frente: o filtro de cor + vinheta de cada palco é pré-renderizado UMA vez (pequeno) e desenhado esticado numa só operação por quadro;
  // só o que se mexe (chuva, código, chamas, brasas, ruído) é desenhado a cada quadro
  const atmCache = {};
  function atmLayer(id) {
    if (atmCache[id]) return atmCache[id];
    const w = 128, h = 72, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const fill = col => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
    const vig = col => { const r = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .72); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, col); g.fillStyle = r; g.fillRect(0, 0, w, h); };
    const lin = (y0, y1, c0, c1) => { const r = g.createLinearGradient(0, y0, 0, y1); r.addColorStop(0, c0); r.addColorStop(1, c1); g.fillStyle = r; g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); };
    if (id === 'clementis') { fill('rgba(135,128,135,.5)'); fill('rgba(196,163,180,.3)'); vig('rgba(74,44,66,.5)'); }
    else if (id === 'blinkgone') { fill('rgba(40,210,95,.42)'); vig('rgba(0,45,15,.5)'); }
    else if (id === 'cure') { fill('rgba(8,42,64,.4)'); vig('rgba(0,22,44,.5)'); lin(h * .55, h, 'rgba(160,230,255,0)', 'rgba(160,230,255,.2)'); }
    else if (id === 'blacksorrow') { fill('rgba(6,10,30,.42)'); vig('rgba(2,6,24,.62)'); }
    else if (id === 'karma') { fill('rgba(122,20,0,.26)'); vig('rgba(255,60,10,.42)'); lin(0, h * .4, 'rgba(24,4,0,.55)', 'rgba(24,4,0,0)'); }
    else if (id === 'unknown') { fill('rgba(255,50,75,.3)'); fill('rgba(90,0,20,.2)'); vig('rgba(60,0,10,.62)'); }
    return atmCache[id] = c;
  }
  function atmFront() {
    const a = s.atm || 0; if (a <= .01 || !ATMC[map.id]) return; const k = a * a * (3 - 2 * a), T = s.t, id = map.id, lo = ema > 24;
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const hb = id === 'unknown' ? Math.exp(-((T * 1.1) % 1) * 7) : 0;       // batimento do vazio: só muda a força do filtro
    ctx.globalAlpha = Math.min(1, k * (1 + hb * .3)); ctx.drawImage(atmLayer(id), 0, 0, W, H); ctx.globalAlpha = 1;
    const rain = (n, col, len, sp, lw, slope) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < n; i++) { const u = H32(i, 1, 1), v = H32(i, 2, 2), w = H32(i, 3, 3), y = ((T * sp * (.75 + .5 * w) + v * (H + 120)) % (H + 120)) - 60, x = u * (W + 260) - 130 + y * slope, L = len * (.8 + w * .5); ctx.moveTo(x, y); ctx.lineTo(x + L * slope * 1.2, y + L); } ctx.stroke(); };
    const flash = (rgb, th) => { const lf = Math.max(0, Math.sin(T * .8) * Math.sin(T * 2.1 + 1) - th) * 4.5; if (lf > .01) { ctx.globalAlpha = Math.min(.4, lf * .35) * k; ctx.fillStyle = rgb; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } };
    if (id === 'clementis') {         // cinzas rosadas à deriva
      ctx.fillStyle = '#ecc9da'; for (let i = 0; i < (lo ? 14 : 30); i++) { const u = H32(i, 1, 4), v = H32(i, 2, 5), x = (u * (W + 100) + Math.sin(T * .6 + i) * 40 + T * 12) % (W + 100) - 50, y = ((v * H + T * (22 + 20 * u)) % (H + 40)) - 20; ctx.globalAlpha = .5 * k; ctx.beginPath(); ctx.ellipse(x, y, 3.4, 1.7, T + i, 0, TAU); ctx.fill(); }
    } else if (id === 'blinkgone') {  // chuva de código
      ctx.globalCompositeOperation = 'lighter'; const cols = lo ? 12 : 22, cw = W / cols; for (let i = 0; i < cols; i++) { const sp = 140 + H32(i, 1, 1) * 220, hy = ((T * sp + H32(i, 2, 2) * H * 2) % (H * 1.6)) - H * .3, x = (i + .5) * cw + (H32(i, 3, 3) - .5) * cw * .5;
        for (let j = 0; j < 8; j++) { ctx.globalAlpha = (1 - j / 8) * .6 * k; ctx.fillStyle = j ? '#6dff95' : '#eafff0'; ctx.fillRect(x - 3, hy - j * 14, 6, 11 - (H32(i, j, Math.floor(T * 6)) > .6 ? 4 : 0)); } }
      if (Math.sin(T * 3.1) * Math.sin(T * 1.3) > .78) { ctx.globalAlpha = .22 * k; ctx.fillStyle = '#9dffb8'; ctx.fillRect(0, H32(Math.floor(T * 9), 1, 4) * H, W, 5 + 10 * H32(Math.floor(T * 9), 2, 6)); }
    } else if (id === 'cure') {       // chuva fina e rápida, clarões distantes
      // v51: chuva do chefe bem mais densa e visível (3 camadas: fina ao fundo, média e grossa na frente)
      ctx.globalAlpha = .8 * k; rain(lo ? 200 : 380, 'rgba(190,236,255,.9)', 34, 1000, 1.8, -.2);
      ctx.globalAlpha = .95 * k; rain(lo ? 150 : 280, 'rgba(225,248,255,1)', 54, 1350, 2.8, -.24);
      ctx.globalAlpha = 1 * k; rain(lo ? 50 : 100, 'rgba(255,255,255,1)', 80, 1750, 4.2, -.28); ctx.globalAlpha = 1; flash('#dff6ff', .78);
    } else if (id === 'blacksorrow') { // chuva pesada de prata e gotas grandes em forma de lágrima
      ctx.globalAlpha = .65 * k; rain(lo ? 50 : 90, 'rgba(214,226,255,.8)', 34, 1250, 1.9, -.28);
      ctx.fillStyle = 'rgba(224,234,255,.6)'; for (let i = 0; i < (lo ? 5 : 10); i++) { const u = H32(i, 4, 1), v = H32(i, 5, 2), x = u * W, y = ((T * (240 + 120 * v) + v * H * 2) % (H + 80)) - 40; ctx.globalAlpha = .6 * k; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.quadraticCurveTo(x + 7, y + 2, x, y + 8); ctx.quadraticCurveTo(x - 7, y + 2, x, y - 12); ctx.fill(); }
      ctx.globalAlpha = 1; flash('#cfdcff', .82);
    } else if (id === 'karma') {      // parede de fogo na base e brasas subindo
      ctx.globalCompositeOperation = 'lighter'; const st = lo ? 70 : 42;
      for (let x = -20, i = 0; x < W + 40; x += st, i++) { const fh = (80 + 70 * H32(i, 1, 1) + 26 * Math.sin(T * 5 + i)) * k, ph = T * 6 + i;
        ctx.globalAlpha = .7 * k; ctx.fillStyle = '#ff3d0a'; flame(x, H + 8, fh, 26, ph); ctx.globalAlpha = .8 * k; ctx.fillStyle = '#ff9a1e'; flame(x + 6, H + 8, fh * .66, 16, ph + 1); ctx.fillStyle = '#fff0a0'; flame(x + 4, H + 8, fh * .3, 8, ph + 2); }
      for (let i = 0; i < (lo ? 22 : 44); i++) { const u = H32(i, 1, 2), v = H32(i, 2, 3), x = u * W + Math.sin(T * 1.3 + i) * 30, y = H - ((T * (60 + v * 110) + H32(i, 3, 4) * H) % (H * 1.1)) + 20; ctx.globalAlpha = (.4 + .5 * v) * k; ctx.drawImage(GS(i % 3 ? '#ff9a3a' : '#ffd27a'), x - 5, y - 5, 10, 10); }
    } else if (id === 'unknown') {    // ruído vermelho e falhas
      ctx.fillStyle = '#ff6a84'; ctx.globalAlpha = .7 * k; for (let i = 0; i < (lo ? 16 : 32); i++) { const fr = Math.floor(T * 12); ctx.fillRect(H32(i, fr, 1) * W, H32(i, fr, 2) * H, 2 + H32(i, 3, 3) * 6, 2); }
      if (Math.sin(T * 2.7) * Math.sin(T * 1.1) > .75) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .22 * k; ctx.fillStyle = '#ff5a78'; ctx.fillRect(0, H32(Math.floor(T * 10), 1, 7) * H, W, 4 + 12 * H32(Math.floor(T * 10), 2, 8)); }
    }
    ctx.restore();
  }

  // ================= v31: teleporte com efeito (saída: coluna de luz que se fecha, anéis e fatias de glitch; chegada: clarão, anéis e estrela) =================
  const TELC = { clementis: '#ff9bd6', blinkgone: '#18e0ff', blacksorrow: '#bcd0ff', ruler: '#ffe9a8', cure: '#a6f6ff', karma: '#ff8a3c', unknown: '#c8a0ff' };
  function teleOut(x, y, col, r, big) {
    const R = Math.max(r || 14, 12) * (big ? 1.7 : 1); burst(x, y, col, big ? 26 : 14, 220, .5, 3);
    s.eff.push({ t: 0, life: .55, draw(q) { const k = q.t / .55, a = 1 - k, hh = 280 * (1 - k * .4); ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y - hh, 0, y + R); g.addColorStop(0, col + '00'); g.addColorStop(1, col + 'cc'); ctx.globalAlpha = a; ctx.fillStyle = g; const w = R * 1.5 * (1 - k); ctx.fillRect(x - w / 2, y - hh, w, hh + R);
      ctx.strokeStyle = col; ctx.lineWidth = 3; for (let i = 0; i < 2; i++) { ctx.globalAlpha = a * (1 - i * .4); ctx.beginPath(); ctx.arc(x, y, R * (2.6 * (1 - k) + .25) * (1 + i * .5), 0, TAU); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const yy = y - R + i * (R * 2 / 6), jx = Math.sin(q.t * 70 + i * 2) * R * .5; ctx.globalAlpha = a * .8; ctx.fillStyle = i % 2 ? '#fff' : col; ctx.fillRect(x - R * (1 - k) + jx, yy, R * 2 * (1 - k), R / 6); }
      ctx.restore(); } });
  }
  function teleIn(x, y, col, r, big, fx, fy) {
    const R = Math.max(r || 14, 12) * (big ? 1.7 : 1); burst(x, y, col, big ? 34 : 18, 260, .55, 4); if (big) s.shake = Math.max(s.shake, .2);
    s.eff.push({ t: 0, life: .6, draw(q) { const k = q.t / .6, a = 1 - k; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (fx !== undefined && hyp(x - fx, y - fy) > 40) { ctx.globalAlpha = a * .4; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); }
      const hh = 320 * Math.min(1, k * 3) * a + 20, g = ctx.createLinearGradient(0, y - hh, 0, y + R); g.addColorStop(0, col + '00'); g.addColorStop(1, col + 'dd'); ctx.globalAlpha = a; ctx.fillStyle = g; const w = R * (1.1 + k * 1.2) * a; ctx.fillRect(x - w / 2, y - hh, w, hh + R);
      ctx.strokeStyle = col; ctx.lineWidth = 4 * a + 1; for (let i = 0; i < 2; i++) { ctx.globalAlpha = a * (1 - i * .35); ctx.beginPath(); ctx.arc(x, y, R * (.4 + k * (2.8 + i * 1.3)), 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = a; ctx.fillStyle = '#fff'; star4(x, y, R * 2.3 * a + 4, k * 2); ctx.fill(); ctx.globalAlpha = a * .8; ctx.drawImage(GS('#ffffff'), x - R * 1.6, y - R * 1.6, R * 3.2, R * 3.2);
      ctx.restore(); } });
  }
  function teleFx(x0, y0, x1, y1, col, r, big) { teleOut(x0, y0, col, r, big); teleIn(x1, y1, col, r, big, x0, y0); }
  // marca das variantes da espécie nativa (cada uma tem uma habilidade diferente)
  function nvMark(e, r) {
    const hc = HALO[map.id] || '#fff', T = s.t + e.ph; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hc; ctx.fillStyle = hc; ctx.lineWidth = 2;
    if (e.nv === 1) { ctx.rotate(T * 1.2); ctx.globalAlpha = .8; ctx.strokeRect(-r * 1.45, -r * 1.45, r * 2.9, r * 2.9); ctx.rotate(.785); ctx.globalAlpha = .5; ctx.strokeRect(-r * 1.45, -r * 1.45, r * 2.9, r * 2.9); }
    else { ctx.globalAlpha = .9; for (let i = 0; i < 3; i++) { const a = T * 2 + i * TAU / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7, 3.4, 0, TAU); ctx.fill(); } ctx.globalAlpha = .4; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  // camada alienígena dos chefões (v32): cada palco tem a sua paleta e o seu motivo. Por trás: coluna de luz, círculo de invocação no chão,
  // coroa de energia, fitas, runas e o motivo do palco. Por cima: poros luminosos, esporos e brilhos.
  const BMOT = { clementis: ['#ff4fa8', '#7df9ff'], blinkgone: ['#18e0ff', '#ff2e88'], blacksorrow: ['#bcd0ff', '#6a7fc0'], ruler: ['#ffd27a', '#c9a0ff'], cure: ['#a6f6ff', '#ffffff'], karma: ['#ff6a2a', '#ffd27a'], unknown: ['#ff3b5c', '#a56bff'] };
  function bossLayer(e, r, T, front) {
    const id = map.id, mt = BMOT[id] || [e.col, '#fff'], c1 = mt[0], c2 = mt[1], lo = ema > 24; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (!front) {
      // coluna de luz que sobe atrás do chefe: destaca onde ele está
      { const g = ctx.createLinearGradient(0, -H * .6, 0, r * 1.1), w = r * (.8 + .12 * Math.sin(T * 2)); g.addColorStop(0, c1 + '00'); g.addColorStop(.7, c1 + '26'); g.addColorStop(1, c1 + '55'); ctx.fillStyle = g; ctx.fillRect(-w, -H * .6, w * 2, H * .6 + r * 1.1); }
      // círculo de invocação no chão: elipse achatada com anéis, runas e hexagrama girando
      ctx.save(); ctx.translate(0, r * .95); ctx.scale(1, .34); ctx.strokeStyle = c1; ctx.lineWidth = 3.2; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(0, 0, r * 2.15, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, TAU); ctx.stroke();
      ctx.rotate(T * .35); ctx.setLineDash([r * .3, r * .18]); ctx.strokeStyle = c2; ctx.globalAlpha = .65; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, r * 1.88, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = .38; ctx.strokeStyle = c1; ctx.lineWidth = 1.6; for (let t2 = 0; t2 < 2; t2++) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + t2 * Math.PI / 3; i ? ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6) : ctx.moveTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6); } ctx.closePath(); ctx.stroke(); }
      ctx.restore();
      ctx.globalAlpha = .38 + .1 * Math.sin(T * 2.2); ctx.drawImage(GS(c1), -r * 3.2, -r * 3.2, r * 6.4, r * 6.4);
      ctx.strokeStyle = c1;
      for (let i = 0; i < 3; i++) { const a0 = T * (.5 + i * .17) * (i % 2 ? -1 : 1) + i * 2.1, R = r * (1.7 + i * .28), len = 1.1 + .3 * Math.sin(T + i); ctx.strokeStyle = i % 2 ? c2 : c1; ctx.globalAlpha = .65 - i * .12; ctx.lineWidth = 3 - i * .6; ctx.beginPath(); ctx.arc(0, 0, R, a0, a0 + len); ctx.stroke(); ctx.globalAlpha = .22; ctx.lineWidth = 9 - i * 2; ctx.beginPath(); ctx.arc(0, 0, R, a0, a0 + len); ctx.stroke(); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha = .42; const NR = 22, R2 = r * 1.5, rot = T * .15; ctx.beginPath();
      for (let i = 0; i < NR; i++) { const a = rot + i * TAU / NR, h = 4 + 7 * H32(i, 7, 1), ty = H32(i, 3, 5), c0 = Math.cos(a), s0 = Math.sin(a), x1 = c0 * (R2 + h), y1 = s0 * (R2 + h);
        ctx.moveTo(c0 * R2, s0 * R2); ctx.lineTo(x1, y1); if (ty > .45) { ctx.moveTo(x1 - s0 * 3.5, y1 + c0 * 3.5); ctx.lineTo(x1 + s0 * 3.5, y1 - c0 * 3.5); } }
      ctx.stroke();
      // motivo do palco
      if (id === 'clementis') {            // tentáculos de água-viva com pontas luminosas
        ctx.lineWidth = 2.4; for (let i = 0; i < 7; i++) { const x0 = (i - 3) * r * .3, y0 = r * .5; ctx.strokeStyle = i % 2 ? c2 : c1; ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(x0, y0); let lx = x0, ly = y0; for (let j = 1; j <= 4; j++) { const nx = x0 + Math.sin(T * 1.6 + i + j * .9) * r * (.08 + .07 * j), ny = y0 + j * r * .42; ctx.quadraticCurveTo(lx + (nx - lx) * 1.4, (ly + ny) / 2, nx, ny); lx = nx; ly = ny; } ctx.stroke(); ctx.globalAlpha = .9; ctx.drawImage(GS(i % 2 ? c2 : c1), lx - 8, ly - 8, 16, 16); }
      } else if (id === 'blinkgone') {      // anel de dados e fatias de glitch
        ctx.fillStyle = c1; for (let i = 0; i < 12; i++) { const a = T * .5 + i * TAU / 12, d = r * 2.35; ctx.globalAlpha = .5 + .3 * Math.sin(T * 4 + i); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.rotate(a); ctx.fillRect(-4, -4, 8, 8); ctx.restore(); }
        const fr = Math.floor(T * 7); for (let i = 0; i < 4; i++) { const w = r * (1 + H32(i, fr, 2) * 1.6); ctx.globalAlpha = .38; ctx.fillStyle = i % 2 ? c1 : c2; ctx.fillRect(-w / 2 + (H32(i, fr, 3) - .5) * r * .8, (H32(i, fr, 1) - .5) * r * 3, w, 3); }
      } else if (id === 'blacksorrow') {    // coroa de lágrimas pendurada em volta
        ctx.fillStyle = c1; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + T * .15, d = r * 2.0, x = Math.cos(a) * d, y = Math.sin(a) * d * .8 + Math.sin(T * 1.4 + i) * 4, k = r * .13; ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(x, y - k * 1.6); ctx.quadraticCurveTo(x + k, y + k * .3, x, y + k); ctx.quadraticCurveTo(x - k, y + k * .3, x, y - k * 1.6); ctx.fill(); ctx.globalAlpha = .9; ctx.drawImage(GS('#ffffff'), x - 3, y - 3, 6, 6); }
      } else if (id === 'ruler') {          // duas luas crescentes girando e poeira estelar
        ctx.strokeStyle = c1; for (let i = 0; i < 2; i++) { const a0 = T * .45 + i * Math.PI; ctx.globalAlpha = .75; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r * 2.05, a0, a0 + 1.5); ctx.stroke(); ctx.globalAlpha = .25; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, 0, r * 2.05, a0, a0 + 1.5); ctx.stroke(); }
        ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { const a = T * .3 + i * TAU / 6, tw = .5 + .5 * Math.sin(T * 4 + i * 2); ctx.globalAlpha = .3 + .6 * tw; star4(Math.cos(a) * r * 2.5, Math.sin(a) * r * 2.5, 3 + 3 * tw, T + i); ctx.fill(); }
      } else if (id === 'cure') {           // halo angelical e raios de luz
        ctx.strokeStyle = c1; ctx.lineWidth = 4; ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(0, -r * 1.7, r * .95, r * .24, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 12; ctx.globalAlpha = .2; ctx.stroke();
        ctx.fillStyle = c2; ctx.globalAlpha = .12; for (let i = 0; i < 8; i++) { const a = T * .12 + i * TAU / 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - .05) * r * 3.2, Math.sin(a - .05) * r * 3.2); ctx.lineTo(Math.cos(a + .05) * r * 3.2, Math.sin(a + .05) * r * 3.2); ctx.closePath(); ctx.fill(); }
      } else if (id === 'karma') {          // anel de chamas
        for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + T * .2, x = Math.cos(a) * r * 1.5, y = Math.sin(a) * r * .95 + r * .5, h = r * .55 + Math.sin(T * 5 + i) * r * .12; ctx.globalAlpha = .6; ctx.fillStyle = c1; flame(x, y, h, r * .18, T * 6 + i); ctx.globalAlpha = .8; ctx.fillStyle = c2; flame(x, y, h * .55, r * .1, T * 6 + i + 1); }
      } else {                              // vazio: espirais e olhos que vigiam
        ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.strokeStyle = i % 2 ? c2 : c1; ctx.globalAlpha = .45; ctx.beginPath(); for (let j = 0; j <= 28; j++) { const q = j / 28, a = -T * .6 + q * 4.2 + i * TAU / 3, d = r * (.8 + q * 1.6); j ? ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d) : ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.stroke(); }
        for (let i = 0; i < 5; i++) { const a = T * .4 + i * TAU / 5, x = Math.cos(a) * r * 2.3, y = Math.sin(a) * r * 2.3, bl = Math.max(.15, Math.abs(Math.cos(T * .9 + i * 1.3)) * 1.2); ctx.globalAlpha = .85; ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, y, 8, 4.5 * Math.min(1, bl), a, 0, TAU); ctx.fill(); ctx.fillStyle = '#05050f'; ctx.beginPath(); ctx.ellipse(x, y, 2, 4 * Math.min(1, bl), a, 0, TAU); ctx.fill(); }
      }
    } else {
      for (let i = 0; i < 18; i++) { const q = i * 2.39996 + T * .2, d = r * .86 * Math.sqrt((i + .5) / 18), tw = .5 + .5 * Math.sin(T * 3 + i * 1.7); ctx.globalAlpha = .3 + .5 * tw; ctx.drawImage(GS(i % 3 ? (i % 2 ? c1 : c2) : '#ffffff'), Math.cos(q) * d - 7, Math.sin(q) * d - 7, 14, 14); }
      for (let i = 0; i < 9; i++) { const a = T * (.7 + H32(i, 1, 1) * .6) + i * 2.4, d = r * (1.25 + .6 * H32(i, 2, 2)) + Math.sin(T * 2 + i) * 6, x = Math.cos(a) * d, y = Math.sin(a) * d; ctx.globalAlpha = .45; ctx.drawImage(GS(i % 2 ? c2 : c1), x - 12, y - 12, 24, 24); ctx.globalAlpha = .85; ctx.drawImage(GS('#ffffff'), x - 4, y - 4, 8, 8); }
      if (!lo) { ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const a = i * 1.9 + Math.floor(T * 1.3 + i) * 2.7, d = r * (.7 + .5 * H32(i, Math.floor(T * 1.3 + i), 4)), k = (T * 1.3 + i) % 1; ctx.globalAlpha = Math.sin(k * Math.PI); star4(Math.cos(a) * d, Math.sin(a) * d, 4 + 5 * Math.sin(k * Math.PI), k * 3); ctx.fill(); } }       // brilhos que piscam na carapaça
    }
    ctx.restore();
  }

  // ================= v32: efeito especial quando um inimigo morre (cada palco tem o seu) =================
  function deathFx(e) {
    const id = map.id, c2 = TELC[id] || '#fff', col = e.col || c2, big = !!e.el, R = Math.max(10, e.r || 14) * (big ? 1.5 : 1), x = e.x, y = e.y;
    burst(x, y, c2, big ? 14 : 7, 150, .7, 2.6);
    if (s.eff.length > 90 || ema > 28) return;
    const life = big ? .8 : .6, hh = hyp(1, 1), seed = (x * 7 + y * 13) % 6;
    s.eff.push({ t: 0, life, draw(q) {
      const k = q.t / life, a = 1 - k; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a; ctx.strokeStyle = c2; ctx.lineWidth = 3 * a + .5; ctx.beginPath(); ctx.arc(x, y, R * (.6 + 2.8 * k), 0, TAU); ctx.stroke();      // anel de choque
      ctx.fillStyle = '#fff'; ctx.globalAlpha = a * a; star4(x, y, R * 1.8 * (1 - k * .5) + 3, k * 2 + seed); ctx.fill();                                    // clarão em estrela
      ctx.globalAlpha = a * .9; ctx.drawImage(GS(col), x - 8, y - 38 * k - 8 - 6, 16, 16);                                                                    // alma que sobe
      if (id === 'clementis') { ctx.fillStyle = '#ffb3dc'; for (let i = 0; i < 5; i++) { const an = i * TAU / 5 + seed, d = R * (.5 + 2.2 * k); ctx.save(); ctx.translate(x + Math.cos(an) * d, y + Math.sin(an) * d - 14 * k); ctx.rotate(an + k * 3); ctx.globalAlpha = a * .85; ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.3, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
      else if (id === 'blinkgone') { ctx.fillStyle = k < .5 ? '#fff' : '#18e0ff'; for (let i = 0; i < 9; i++) { const an = i * TAU / 9 + seed, d = R * (.5 + 2.6 * k), px = Math.round((x + Math.cos(an) * d) / 4) * 4, py = Math.round((y + Math.sin(an) * d) / 4) * 4; ctx.globalAlpha = a * (H32(i, Math.floor(q.t * 30), 1) > .25 ? 1 : .2); ctx.fillRect(px - 2.5, py - 2.5, 5, 5); } }
      else if (id === 'blacksorrow') { ctx.fillStyle = '#dfe8ff'; for (let i = 0; i < 6; i++) { const an = -Math.PI / 2 + (i - 2.5) * .45, v = 90 + 30 * H32(i, seed, 1), px = x + Math.cos(an) * v * q.t, py = y + Math.sin(an) * v * q.t + 260 * q.t * q.t; ctx.globalAlpha = a * .9; ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.quadraticCurveTo(px + 3, py, px, py + 3); ctx.quadraticCurveTo(px - 3, py, px, py - 5); ctx.fill(); } ctx.strokeStyle = '#dfe8ff'; ctx.lineWidth = 1.5; ctx.globalAlpha = a * .6; ctx.beginPath(); ctx.ellipse(x, y + R * .6, R * (.5 + 2.4 * k), R * (.5 + 2.4 * k) * .35, 0, 0, TAU); ctx.stroke(); }
      else if (id === 'ruler') { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4 * a + 1; ctx.beginPath(); ctx.arc(x, y, R * (1 + 2 * k), seed, seed + 2.1); ctx.stroke(); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const an = i * 1.3 + seed, d = R * (.8 + 2 * k); ctx.globalAlpha = a; star4(x + Math.cos(an) * d, y + Math.sin(an) * d, 3 + 2 * a, an + k * 4); ctx.fill(); } }
      else if (id === 'cure') { const g = ctx.createLinearGradient(0, y - 150, 0, y + 10); g.addColorStop(0, 'rgba(166,246,255,0)'); g.addColorStop(1, 'rgba(166,246,255,.85)'); ctx.globalAlpha = a; ctx.fillStyle = g; const w = R * .8 * (1 - k * .6); ctx.fillRect(x - w / 2, y - 150, w, 160); ctx.fillStyle = '#fff'; ctx.fillRect(x - R * 1.6 * a, y - .8, R * 3.2 * a, 1.6); }
      else if (id === 'karma') { for (let i = 0; i < 3; i++) { ctx.globalAlpha = a * .9; ctx.fillStyle = i ? '#ff9a1e' : '#ff4a14'; flame(x + (i - 1) * R * .7, y + R * .3, (R * 1.5 + 10) * (1 - k * .5) * (i === 1 ? 1.2 : .8), R * .45, q.t * 9 + i); } ctx.fillStyle = '#ffd27a'; for (let i = 0; i < 5; i++) { ctx.globalAlpha = a; ctx.fillRect(x + (H32(i, seed, 2) - .5) * R * 3, y - 70 * k * (.5 + H32(i, seed, 3)), 2.5, 2.5); } }
      else { const rr = R * (2.4 * (1 - k) + .2); ctx.globalAlpha = a; ctx.strokeStyle = '#a56bff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#05050f'; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, rr * .5, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = i * TAU / 6 + seed; ctx.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); ctx.lineTo(x + Math.cos(an) * (rr + R * 1.4 * k), y + Math.sin(an) * (rr + R * 1.4 * k)); } ctx.stroke(); }
      ctx.restore(); } });
  }

  let bgLow = false, bgK = .6, bgCv = null, bgCx = null, bgTick = 0; const PB = new Map();
  function draw() {
    if (!s) return;
    const p = s.p, sh = s.shake > 0 ? s.shake * 14 : 0;
    const cx = W / 2 - p.x + (Math.random() - .5) * sh, cy = H / 2 - p.y + (Math.random() - .5) * sh;
    ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const vis = (x, y, m) => Math.abs(x - p.x) < W / 2 + m && Math.abs(y - p.y) < H / 2 + m;       // está na tela?
    // Cenário do palco: com o jogo lento ele vira um canvas auxiliar de resolução menor (o fundo é macio, quase não se nota) atualizado a cada 2 quadros e só copiado nos demais.
    if (!bgLow && ema > 22) { bgLow = true; bgK = ema > 34 ? .45 : .6; bgCv = null; } else if (bgLow && ema < 17) bgLow = false;       // histerese: evita ficar alternando
    if (bgLow) {
      const bw = Math.max(1, Math.round(cv.width * bgK)), bh = Math.max(1, Math.round(cv.height * bgK));
      if (!bgCv || bgCv.width !== bw || bgCv.height !== bh) { bgCv = document.createElement('canvas'); bgCv.width = bw; bgCv.height = bh; bgCx = bgCv.getContext('2d', { alpha: false }); bgTick = 0; }
      if ((bgTick++ & 1) === 0) { bgCx.setTransform(RS * bgK, 0, 0, RS * bgK, 0, 0); bgCx.imageSmoothingEnabled = true; map.draw(bgCx, { W, H, cx, cy, t: s.t, game: true }); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bgCv, 0, 0, cv.width, cv.height); ctx.setTransform(RS, 0, 0, RS, 0, 0);
    } else map.draw(ctx, { W, H, cx, cy, t: s.t, game: true });
    atmBack(cx, cy); drawAmbient(cx, cy);
    ctx.save(); ctx.translate(cx, cy);
    drawEdge();
    ctx.save(); ctx.translate(-cx, -cy); atmFront(); ctx.restore();       // filtro/chuva/fogo só sobre o cenário; o que vem depois fica com a cor normal

    for (const f of s.fx) {       // ondas: disco de luz, halo largo, linha firme e fio branco
      const fx = f.follow ? p.x : f.x, fy = f.follow ? p.y : f.y, a = Math.min(1, f.life * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = f.col; ctx.strokeStyle = f.col;
      ctx.globalAlpha = a * .1; ctx.beginPath(); ctx.arc(fx, fy, f.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = a * .28; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(fx, fy, f.r, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.globalAlpha = a * .85; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(fx, fy, Math.max(1, f.r - 3), 0, TAU); ctx.stroke();
      ctx.globalAlpha = a * .9; ctx.fillStyle = '#fff'; if (f.r > 30) for (let i = 0; i < 10; i++) { const an = i * TAU / 10 + f.r * .02; star4(fx + Math.cos(an) * f.r, fy + Math.sin(an) * f.r, 3 + 3 * a, an); ctx.fill(); }
      ctx.globalAlpha = a * .22; ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx, fy, f.r * .72, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (s.w.wave) drawAura(p);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55;       // halo de cor no chão (mais destaque para as notas)
    for (const q of s.gems) { if (!vis(q.x, q.y, 50)) continue; const tr = gemTier(q.v), spr = noteSprite(tr), bw = spr.width * (1.1 + .25 * Math.sin(s.t * 5 + q.x * .05)); ctx.drawImage(spr, q.x - bw / 2, q.y - bw / 2, bw, bw); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    for (const q of s.gems) { if (!vis(q.x, q.y, 50)) continue; const spr = noteSprite(gemTier(q.v)), bob = Math.sin(s.t * 4 + q.x * .05) * 3, w = spr.width * (1 + .07 * Math.sin(s.t * 6 + q.y * .05)); ctx.drawImage(spr, q.x - w / 2, q.y - w / 2 + bob, w, w); }
    for (const q of s.ink) { if (!vis(q.x, q.y, q.r + 20)) continue; const f = Math.min(1, q.life * 1.5), k = q.life; ctx.save(); ctx.globalAlpha = f * .85; const g = ctx.createRadialGradient(q.x, q.y + 4, 2, q.x, q.y + 4, q.r); g.addColorStop(0, q.fire ? 'rgba(255,150,40,.9)' : 'rgba(150,10,22,.9)'); g.addColorStop(1, q.fire ? 'rgba(255,80,20,0)' : 'rgba(90,0,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y + 4, q.r, q.r * .6, 0, 0, TAU); ctx.fill();
      if (q.fire) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffb347'; for (let i = 0; i < 3; i++) { const fx = q.x + (i - 1) * q.r * .45, fh = 12 + 8 * Math.sin(s.t * 12 + i * 2 + q.x); ctx.beginPath(); ctx.moveTo(fx - 5, q.y + 4); ctx.quadraticCurveTo(fx, q.y - fh * 1.4, fx + 5, q.y + 4); ctx.fill(); } } ctx.restore(); }
    for (const h of s.hearts) { const yy = h.y + Math.sin(s.t * 4 + h.x) * 3; ctx.save(); ctx.shadowColor = '#ffd6ec'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { ctx.save(); ctx.translate(h.x, yy); ctx.rotate(k * TAU / 5 + s.t); ctx.fillStyle = k % 2 ? '#ffd6ec' : '#ffffff'; ctx.beginPath(); ctx.ellipse(0, -6, 3.2, 6.5, 0, 0, TAU); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#ff5fb0'; ctx.beginPath(); ctx.arc(h.x, yy, 2.6, 0, TAU); ctx.fill(); ctx.restore(); }
    for (const f of s.rf) if (vis(f.x, f.y, 120)) drawFlower(f);
    ctx.globalAlpha = 1;
    for (const e of s.eff) if (e.t >= 0 && e.draw) { ctx.save(); try { e.draw(e); } catch (er) { fail(er); e.t = 1e9; } ctx.restore(); }
    for (const b of s.bub) { const yy = b.y + Math.sin(s.t * 2) * 5, gr = ctx.createRadialGradient(b.x - 7, yy - 7, 2, b.x, yy, 24); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(160,170,190,.25)');
      ctx.fillStyle = gr; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, yy, 22, 0, TAU); ctx.fill(); ctx.stroke(); }
    for (const z of s.tz) AFX.drawZone(z);       // v41: cada estilo de zona tem aviso e explosão próprios
    let nEn = 0; for (const e of s.en) { if (!e.boss && !vis(e.x, e.y, e.r * 2.6 + 50)) continue; SK = nEn++ < 36 ? QK : 0; alien(e, p); } SK = QK;     // só desenha quem está na tela; brilho só nos 36 primeiros
    ctx.save(); ctx.lineCap = 'round'; const pul = .5 + .5 * Math.sin(s.t * 14), lodE = s.eb.length > 160;
    for (const b of s.eb) { if (!vis(b.x, b.y, 60)) continue; AFX.drawShot(b, pul, lodE); }        // v41: forma, rastro e movimento próprios de cada tipo de tiro
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    // partículas em lote: o modo 'lighter' é aditivo (a ordem não importa), então círculos e estrelas da mesma cor/opacidade viram UM traçado
    let nTxt = 0; for (const bk of PB.values()) bk.n = 0;
    for (const q of s.pt) {
      if (!vis(q.x, q.y, 30)) continue;
      const k = q.life / q.max;
      if (q.g && q.g !== '*') { if (++nTxt > 24) continue; ctx.globalAlpha = Math.max(0, k); ctx.fillStyle = q.col; ctx.font = '700 ' + q.size * 1.8 + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(q.g, q.x, q.y); continue; }
      const star = q.g === '*', al = Math.max(0, Math.round(k * 10) / 10), key = (star ? 's' : 'c') + q.col + al;
      let bk = PB.get(key); if (!bk) { if (PB.size > 240) PB.clear(); bk = { col: q.col, a: al, star, d: [], n: 0 }; PB.set(key, bk); }
      const d = bk.d, n = bk.n; d[n] = q.x; d[n + 1] = q.y; d[n + 2] = star ? q.size * (.5 + .7 * k) : q.size * (.4 + .6 * k); d[n + 3] = star ? q.life * 6 : 0; bk.n = n + 4;
    }
    for (const bk of PB.values()) {
      if (!bk.n) continue; const d = bk.d, n = bk.n; ctx.globalAlpha = bk.a; ctx.fillStyle = bk.col; ctx.beginPath();
      if (bk.star) { for (let i = 0; i < n; i += 4) { const x = d[i], y = d[i + 1], r = d[i + 2], rot = d[i + 3];
          for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * .2 : r, an = rot + j * .7853981633974483, px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); } }
      else for (let i = 0; i < n; i += 4) { ctx.moveTo(d[i] + d[i + 2], d[i + 1]); ctx.arc(d[i], d[i + 1], d[i + 2], 0, TAU); }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const b of s.shots) if (vis(b.x, b.y, 40)) drawShot(b);
    if (s.orbs.length) {       // Holofotes Orbitais: trilha, feixe de luz para fora e núcleo com brilho em estrela
      const ar = 85 * (1 + .1 * (s.pa.area || 0)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd23f'; ctx.globalAlpha = .13; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, ar, 0, TAU); ctx.stroke();
      for (const o of s.orbs) { const a = o.a || 0;
        { const gg = ctx.createLinearGradient(o.x, o.y, o.x + Math.cos(a) * 110, o.y + Math.sin(a) * 110); gg.addColorStop(0, 'rgba(255,240,170,.55)'); gg.addColorStop(1, 'rgba(255,210,80,0)'); ctx.globalAlpha = 1; ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(a - .3) * 110, o.y + Math.sin(a - .3) * 110); ctx.lineTo(o.x + Math.cos(a + .3) * 110, o.y + Math.sin(a + .3) * 110); ctx.closePath(); ctx.fill(); }
        for (let k = 1; k <= 4; k++) { const b = a - k * .14; ctx.globalAlpha = .4 - k * .09; ctx.drawImage(GS('#ffd23f'), p.x + Math.cos(b) * ar - 12, p.y + Math.sin(b) * ar - 12, 24, 24); }
        ctx.globalAlpha = .95; ctx.drawImage(GS('#ffd23f'), o.x - 26, o.y - 26, 52, 52); ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; star4(o.x, o.y, 10 + 2.5 * Math.sin(s.t * 8 + a), s.t * 3); ctx.fill(); ctx.globalAlpha = .5; ctx.fillRect(o.x - 26, o.y - .8, 52, 1.6); ctx.fillRect(o.x - .8, o.y - 26, 1.6, 52); }
      ctx.restore(); }

    // Personagem animada (balanço, squash & stretch, inclinação, respiração)
    { const bf = blinkFrame(s.t); img = frames[bf] && frames[bf].width ? frames[bf] : frames[0]; pix = rawFrames[bf] && rawFrames[bf].width ? rawFrames[bf] : rawFrames[0]; }   // piscar: troca o quadro do personagem e do retrato
    const ph = 64, pw = img.width / img.height * ph, mv = s.mv;
    for (const g of s.gh) { ctx.save(); ctx.globalAlpha = g.life / g.max * .42; ctx.shadowColor = g.col || PCOL('luka'); ctx.shadowBlur = 14; ctx.translate(g.x, g.y + 30); ctx.rotate(g.lean); ctx.drawImage(img, -pw / 2, -ph, pw, ph); ctx.restore(); }
    const bob = mv ? Math.abs(Math.sin(s.t * 12)) * 7 : Math.sin(s.t * 3) * 1.5, sq = mv ? Math.sin(s.t * 24) * .05 : Math.sin(s.t * 3) * .025;
    ctx.save(); ctx.translate(p.x, p.y + 30);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, pw * .32 * (1 - bob / 40), 6, 0, 0, TAU); ctx.fill();
    if (s.dying > 0) { const u = 1.4 - s.dying, m = ch.death.pose; ctx.globalAlpha = Math.max(0, s.dying / 1.4);
      if (m === 'rise') ctx.translate(0, -u * 50); else if (m === 'spin') { ctx.rotate(u * 9); ctx.translate(u * 60, -u * 40); } else if (m === 'shrink') { const k = Math.max(.01, 1 - u * .7); ctx.scale(k, k); } else ctx.rotate(u * 1.3); }
    else if (s.dsh.t > 0) ctx.globalAlpha = .5;
    else if (p.inv > 0 && Math.floor(s.t * 20) % 2) ctx.globalAlpha = .4;
    ctx.translate(0, -bob); ctx.rotate(s.lean + (mv ? Math.sin(s.t * 12) * .06 : 0)); ctx.scale(1 - sq, 1 + sq);
    ctx.drawImage(img, -pw / 2, -ph, pw, ph);
    ctx.restore();
    if (s.imm > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 3; ctx.globalAlpha = .55 + .25 * Math.sin(s.t * 14); ctx.beginPath(); ctx.arc(p.x, p.y + 30 - ph * .45, 44, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (s.dsh.t > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ch.col; ctx.lineWidth = 4; ctx.globalAlpha = .75; ctx.beginPath(); ctx.arc(p.x, p.y + 30 - ph * .45, 36 + Math.random() * 4, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (s.flw.length) for (const o of s.flw) { ctx.save(); ctx.translate(o.x, o.y + 30 - ph * .45); ctx.rotate(o.a + s.t * 2); ctx.shadowColor = '#c9b8ff'; ctx.shadowBlur = 14; for (let k = 0; k < 6; k++) { ctx.rotate(TAU / 6); ctx.fillStyle = k % 2 ? '#ffffff' : '#ff9ad0'; ctx.beginPath(); ctx.ellipse(0, -10, 5, 11, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#3a1050'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.restore(); }
    if (s.shield > 0) {       // escudo: bolha com facetas hexagonais girando e brilho na borda
      ctx.save(); ctx.translate(p.x, p.y + 30 - ph * .45); ctx.globalCompositeOperation = 'lighter'; const pu = .5 + .5 * Math.sin(s.t * 5);
      { const sg = ctx.createRadialGradient(-12, -14, 4, 0, 0, 44); sg.addColorStop(0, 'rgba(255,255,255,.6)'); sg.addColorStop(.55, 'rgba(160,220,255,.1)'); sg.addColorStop(1, 'rgba(200,170,255,.5)'); ctx.globalAlpha = .75 + .2 * pu; ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = -s.t * 1.1 + i * TAU / 5; ctx.globalAlpha = .6; star4(Math.cos(a) * 42, Math.sin(a) * 42, 3.5, a * 2); ctx.fill(); } }
      ctx.globalAlpha = .13 + .08 * pu; ctx.fillStyle = '#bfe9ff'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.fill();
      ctx.globalAlpha = .85; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .4; ctx.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = s.t * .6 + i * TAU / 6, hx = Math.cos(a) * 25, hy = Math.sin(a) * 25; ctx.beginPath(); for (let j = 0; j < 6; j++) { const b = j * TAU / 6 + a; ctx.lineTo(hx + Math.cos(b) * 11, hy + Math.sin(b) * 11); } ctx.closePath(); ctx.stroke(); }
      ctx.globalAlpha = .9; ctx.fillStyle = '#fff'; star4(Math.cos(s.t * 1.7) * 42, Math.sin(s.t * 1.7) * 42, 6 + 2 * pu, s.t * 2); ctx.fill(); ctx.restore(); }
    drawNums();
    ctx.restore();

    // partículas da aparição, HUD temático e avisos
    ctx.globalCompositeOperation = 'lighter'; for (const q of s.cp) { ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.col; star4(q.x, q.y, q.size * (.4 + .6 * q.life / q.max), q.life * 5); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const e of s.ov) { ctx.save(); try { e.draw(e); } catch (er) { fail(er); e.t = 1e9; } ctx.restore(); }
    if (aim.on && !s.lvl && !s.halt && s.dying <= 0) drawReticle();
    drawFlowerHint(); drawBossHint(); drawCut(); drawHUD();
    if (s.test) { ctx.save(); ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; ctx.fillStyle = 'rgba(190,210,255,.9)'; ctx.fillText('ALVO COM VIDA INFINITA · RECARGAS 3× MAIS RÁPIDAS · ESC PARA SAIR', W / 2, 92); ctx.restore(); }
    if (s.fl && s.fl.t > 0) { const a = s.fl.t / s.fl.max, g = ctx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, s.fl.col + '00'); g.addColorStop(1, s.fl.col + 'cc'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    drawBan();
    if (map.after) map.after(ctx, { W, H, t: s.t });
  }

  return { start, stop, pause, resume, skill: useUlt, special: useSpecial, dash: useDash, perf: () => ({ rs: RS, ms: +ema.toFixed(1), fps: fpsV }) };
})();
