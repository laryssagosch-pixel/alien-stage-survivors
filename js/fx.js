// Efeitos globais: transição de estrelas entre telas, animação de clique do mouse e céu estrelado dos menus
const FX = (() => {
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const COLS = ['#3ef0ff', '#ff2e88', '#ffd23f', '#ffffff', '#a56bff'];
  const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  // ---------- transição: a tela fecha numa estrela giratória e abre em outra ----------
  const tc = $('trans'), c = tc.getContext('2d');
  let W, H; const rs = () => { W = tc.width = innerWidth; H = tc.height = innerHeight; }; addEventListener('resize', rs); rs();
  let an = null, parts = [], lastT = 0;
  const compact = (list, keep) => { let write = 0; for (let read = 0; read < list.length; read++) { const item = list[read]; if (keep(item)) list[write++] = item; } list.length = write; };
  const star = (x, y, r, rot) => { c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .2 : r, a = rot + i * Math.PI / 4; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); };
  const starPath = (R, rot) => { c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? R * .46 : R, a = rot + i * Math.PI / 5 - Math.PI / 2; c.lineTo(W / 2 + Math.cos(a) * rr, H / 2 + Math.sin(a) * rr); } c.closePath(); };
  function emit(x, y, n, sp, life) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, s: 5 + Math.random() * 13, r: Math.random() * TAU, col: COLS[Math.random() * COLS.length | 0] }); } }
  function run(mid) {
    if (an) { if (an.t >= an.mid) mid(); else an.cb = mid; return; }
    an = { t: 0, mid: .42, end: .9, cb: mid, fired: false }; parts = []; tc.classList.remove('hidden'); lastT = performance.now(); requestAnimationFrame(step);
  }
  function step(now) {
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; an.t += dt;
    const diag = Math.hypot(W, H) * .62, closing = an.t < an.mid;
    const k = closing ? an.t / an.mid : (an.t - an.mid) / (an.end - an.mid), R = Math.max(0, closing ? diag * (1 - ease(k)) : diag * ease(k)), rot = an.t * 5;
    if (an.t >= an.mid && !an.fired) { an.fired = true; an.cb(); emit(W / 2, H / 2, 60, 700, .9); }
    // estrelas voando a partir da borda da estrela
    for (let i = 0; i < 7; i++) { const a = Math.random() * TAU, rr = R * (.5 + Math.random() * .5); parts.push({ x: W / 2 + Math.cos(a) * rr, y: H / 2 + Math.sin(a) * rr, vx: Math.cos(a) * (closing ? -120 : 200), vy: Math.sin(a) * (closing ? -120 : 200), life: .7, max: .7, s: 5 + Math.random() * 12, r: Math.random() * TAU, col: COLS[Math.random() * COLS.length | 0] }); }
    c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, diag); g.addColorStop(0, '#1a0f3d'); g.addColorStop(1, '#03040f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out'; starPath(R, rot); c.fill();
    c.globalCompositeOperation = 'lighter';
    if (R > 2) { c.save(); c.shadowColor = '#ff2e88'; c.shadowBlur = 28; c.strokeStyle = '#ff7ac0'; c.lineWidth = 5; starPath(R, rot); c.stroke(); c.shadowColor = '#3ef0ff'; c.strokeStyle = '#7ff6ff'; c.lineWidth = 2; starPath(R * .96, rot); c.stroke(); c.restore(); }
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; q.r += dt * 4; c.globalAlpha = Math.max(0, q.life / q.max); c.fillStyle = q.col; star(q.x, q.y, q.s * (.4 + .6 * q.life / q.max), q.r); c.fill(); }
    c.globalAlpha = 1; compact(parts, q => q.life > 0);
    if (an.t < an.end) requestAnimationFrame(step); else { c.clearRect(0, 0, W, H); tc.classList.add('hidden'); an = null; }
  }

  // ---------- som de clique + ondas e faíscas ----------
  // Coloque o arquivo em assets/audio/click.mp3 (caminho relativo à index.html).
  const audioBase = 'assets/audio/';
  const clickAudio = new Audio(audioBase + 'click.mp3');
  const menuMusic = new Audio(audioBase + 'fundo.mp3');
  // As músicas dos palcos (~3 MB cada) só são baixadas quando o palco é usado (stageTrack), não na abertura do jogo.
  const stageFiles = { clementis: 'clementis.m4a', blinkgone: 'blink%20gone.m4a', blacksorrow: 'black%20sorrow.m4a', cure: 'cure.m4a', ruler: 'ruler.m4a', karma: 'karma.m4a', unknown: 'unknown.m4a' };
  const stageMusic = {};
  const stageTrack = id => stageMusic[id] || (stageMusic[id] = hookMuffle(Object.assign(new Audio(audioBase + (stageFiles[id] || stageFiles.clementis)), { loop: true, volume: 0.30 * (Settings.music / 100), preload: 'auto', muted })));
  // ---- música abafada na pausa: filtro passa-baixa (Web Audio). Sem Web Audio (ex.: file://) cai para só baixar o volume ----
  let actx = null, lowpass = null, muffled = false;
  const canWA = /^https?:/.test(location.protocol) && (window.AudioContext || window.webkitAudioContext);
  function ensureCtx() {
    if (actx || !canWA) return actx;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      lowpass = actx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 22000; lowpass.Q.value = .7;
      const g = actx.createGain(); g.gain.value = 1; lowpass.connect(g); g.connect(actx.destination);
    } catch (_) { actx = lowpass = null; }
    return actx;
  }
  function hookMuffle(a) {
    if (a._wa || !ensureCtx() || !lowpass) return a;
    try { actx.createMediaElementSource(a).connect(lowpass); a._wa = true; } catch (_) {}
    return a;
  }
  function setMuffle(on) {
    muffled = on;
    if (lowpass) { const t = actx.currentTime; lowpass.frequency.cancelScheduledValues(t); lowpass.frequency.setTargetAtTime(on ? 380 : 22000, t, on ? .09 : .06); lowpass.Q.setTargetAtTime(on ? 1.1 : .7, t, .1); }
    applyMusicVol();
  }
  // volume da música: no modo abafado, o filtro faz o grosso do trabalho; sem filtro, baixa o volume
  const muffleK = () => muffled ? (lowpass ? .72 : .3) : 1;
  function applyMusicVol() { const k = Settings.music / 100 * muffleK(); menuMusic.volume = 0.24 * k; Object.values(stageMusic).forEach(a => { a.volume = 0.30 * k; }); }
  const buttonAudio = new Audio(audioBase + 'som%20%20de%20quando%20clica%20em%20botao.mp3.mp3');
  const skillAudio = new Audio(audioBase + 'som%20de%20quando%20ganha%20habilidade.mp3.mp3');
  buttonAudio.preload = skillAudio.preload = 'auto';
  buttonAudio.volume = 0.38;
  skillAudio.volume = 0.48;
  let currentStage = 'clementis';
  clickAudio.preload = menuMusic.preload = 'auto';
  clickAudio.volume = 0.32;
  menuMusic.loop = true;
  menuMusic.volume = 0.24 * (Settings.music / 100);
  let musicMode = 'menu', musicUnlocked = false, muted = !!Settings.muted;
  menuMusic.muted = muted;                                    // "mutar música" mexe só nas trilhas; cliques e sons de opções têm volume próprio
  const SFX_BASE = [[clickAudio, .32], [buttonAudio, .38], [skillAudio, .48]];
  const applySfxVol = () => { const k = Settings.sfx / 100; SFX_BASE.forEach(([a, v]) => { a.volume = v * k; }); };
  applySfxVol();
  let baseMode = 'menu';       // último modo que não é 'pause' (a pausa mantém a trilha do jogo, só que abafada)
  function playMusic(mode, stageId) {
    if (mode === 'pause') {
      if (baseMode !== 'game') { musicMode = 'pause'; return; }          // sala de teste (silent) ou menu: nada a abafar
      musicMode = 'pause'; setMuffle(true);
      const t = stageTrack(currentStage); if (!muted && musicUnlocked && t.paused) t.play().catch(() => {});
      return;
    }
    baseMode = mode; musicMode = mode;
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    if (muffled) setMuffle(false);
    if (mode === 'silent') { [menuMusic, ...Object.values(stageMusic)].forEach(a => a.pause()); return; }      // sala de teste: nenhuma música
    if (stageId && stageFiles[stageId]) currentStage = stageId;
    const target = mode === 'game' ? stageTrack(currentStage) : menuMusic;
    [menuMusic, ...Object.values(stageMusic)].forEach(a => { if (a !== target) a.pause(); });
    if (muted) { target.pause(); return; }
    if (musicUnlocked && target.paused) target.play().catch(() => {});
  }
  // nova partida: a trilha do palco volta para o começo (só chamado ao iniciar; retomar do pause continua de onde parou)
  function restartStage(id) {
    const a = stageTrack(stageFiles[id] ? id : currentStage);
    try { a.pause(); a.currentTime = 0; } catch (_) {}
  }
  function sfx(name) {
    if (Settings.sfx <= 0) return;
    const source = name === 'skill' ? skillAudio : name === 'button' ? buttonAudio : null;
    if (!source) return;
    try { source.currentTime = 0; source.play().catch(() => {}); } catch (_) {}
  }
  function unlockAudio() {
    musicUnlocked = true;
    if (ensureCtx()) { hookMuffle(menuMusic); Object.values(stageMusic).forEach(hookMuffle); if (actx.state === 'suspended') actx.resume().catch(() => {}); }
    if (!muted && musicMode !== 'silent' && !(musicMode === 'pause' && baseMode !== 'game')) {
      const target = (musicMode === 'game' || (musicMode === 'pause' && baseMode === 'game')) ? stageTrack(currentStage) : menuMusic;
      target.play().catch(() => {});
    }
  }
  function setMuted(m) {
    muted = !!m; Settings.muted = muted;
    [menuMusic, ...Object.values(stageMusic)].forEach(a => { a.muted = muted; });
    if (!muted) unlockAudio(); else [menuMusic, ...Object.values(stageMusic)].forEach(a => a.pause());
    return muted;
  }
  const toggleMute = () => setMuted(!muted);
  // volume da música (0-100): vale para o menu e para as trilhas dos palcos
  function setVolume(v) { Settings.music = v; applyMusicVol(); }

  // volume dos efeitos (0-100): cliques e sons de botões/habilidades, independente da música
  function setSfxVolume(v) { Settings.sfx = v; applySfxVol(); }

  addEventListener('keydown', () => { if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); });
  addEventListener('pointerdown', e => {
    unlockAudio();
    // Reutiliza o áudio de clique, evitando criar um novo elemento a cada interação.
    const isButton = e.target && e.target.closest && e.target.closest('button');
    if (isButton) sfx('button');
    else if (Settings.sfx > 0) { try { clickAudio.currentTime = 0; clickAudio.play().catch(() => {}); } catch (_) {} }
    if (document.body.classList.contains('ingame')) return;      // durante a partida não cria ondas/faíscas (o mouse é a mira)
    for (let i = 0; i < 2; i++) { const r = document.createElement('i'); r.className = 'ripple' + (i ? ' b' : ''); r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 850); }
    for (let i = 0; i < 10; i++) { const s = document.createElement('i'), a = i * TAU / 10 + Math.random() * .4, d = 36 + Math.random() * 46;
      s.className = 'cspark'; s.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--c:${COLS[i % COLS.length]};--z:${8 + Math.random() * 9}px`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 750); }
  });

  // ---------- céu estrelado animado dos menus (com estrelas cadentes) ----------
  const tw = $('twinkle'), t2 = tw.getContext('2d'); let on = false, raf = 0, ss = [], shoot = [], nextShoot = 1.5, tt = 0, lastB = 0;
  const rs2 = () => { tw.width = innerWidth; tw.height = innerHeight; ss = Array.from({ length: 130 }, () => ({ x: Math.random() * tw.width, y: Math.random() * tw.height, r: .6 + Math.random() * 2, p: Math.random() * TAU, v: .5 + Math.random() * 2, dr: (Math.random() - .5) * 8, col: COLS[Math.random() * COLS.length | 0] })); };
  addEventListener('resize', rs2); rs2();
  // brilho das estrelas: um sprite por cor (bem mais barato que shadowBlur a cada frame)
  const glowCache = {};
  const glowOf = col => glowCache[col] || (glowCache[col] = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return c; })());

  // ---------- fundo dinâmico: nebulosas à deriva, holofotes de palco, notas subindo, equalizador e paralaxe do mouse ----------
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1;
  let mpx = 0, mpy = 0, tpx = 0, tpy = 0;                      // posição do mouse (-1 a 1), suavizada
  addEventListener('pointermove', e => { tpx = e.clientX / innerWidth * 2 - 1; tpy = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const spriteOf = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; };
  const BLOB_COLS = ['#ff2e88', '#3ef0ff', '#a56bff', '#ffd23f'];
  const blobSpr = BLOB_COLS.map(col => spriteOf(256, 256, g => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, col); gr.addColorStop(.45, col + '55'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }));
  const blobs = BLOB_COLS.map((_, i) => ({ s: blobSpr[i], fx: .09 + Math.random() * .1, fy: .07 + Math.random() * .09, ph: Math.random() * TAU, r: .34 + Math.random() * .16, a: .2 + Math.random() * .08 }));
  const NOTE_COLS = ['#3ef0ff', '#ff2e88', '#ffd23f', '#d9c2ff'];
  const noteSpr = []; NOTE_COLS.forEach(col => ['♪', '♫'].forEach(ch => noteSpr.push(spriteOf(72, 72, g => { g.font = '700 46px "Segoe UI Symbol","Noto Sans Symbols2",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = col; g.fillText(ch, 36, 38); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(ch, 36, 38); }))));
  const notes = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: 18 + Math.random() * 46, sw: 14 + Math.random() * 40, f: .4 + Math.random() * .9, ph: Math.random() * TAU, z: 16 + Math.random() * 30, s: noteSpr[Math.random() * noteSpr.length | 0] }));
  const beams = [{ x: .16, c: '255,46,136', sp: .33, ph: 0, w: .13 }, { x: .5, c: '62,240,255', sp: .27, ph: 2.1, w: .1 }, { x: .84, c: '165,107,255', sp: .38, ph: 4.2, w: .14 }, { x: .68, c: '255,210,63', sp: .22, ph: 5.3, w: .08 }];
  function drawAmbient(dt, W, H) {
    mpx += (tpx - mpx) * Math.min(1, dt * 3); mpy += (tpy - mpy) * Math.min(1, dt * 3);
    t2.globalCompositeOperation = 'lighter';
    // nebulosas: grandes manchas de luz que flutuam e se afastam do mouse
    for (const b of blobs) { const R = Math.max(W, H) * b.r * (1 + .1 * Math.sin(tt * .6 + b.ph)), cx = W * (.5 + .4 * Math.sin(tt * b.fx + b.ph)) - mpx * 46, cy = H * (.5 + .36 * Math.cos(tt * b.fy + b.ph * 1.3)) - mpy * 30;
      t2.globalAlpha = b.a * (.8 + .2 * Math.sin(tt * 1.1 + b.ph)); t2.drawImage(b.s, cx - R, cy - R, R * 2, R * 2); }
    // holofotes de palco: feixes que balançam no ritmo
    for (const m of beams) { const ang = Math.sin(tt * m.sp * calm + m.ph) * .55 + mpx * .08, len = H * 1.35, ox = W * m.x, oy = -30, k = .75 + .25 * Math.sin(tt * 2.6 + m.ph);
      const x1 = ox + Math.sin(ang - m.w) * len, y1 = oy + Math.cos(ang - m.w) * len, x2 = ox + Math.sin(ang + m.w) * len, y2 = oy + Math.cos(ang + m.w) * len;
      const gr = t2.createLinearGradient(ox, oy, ox + Math.sin(ang) * len, oy + Math.cos(ang) * len); gr.addColorStop(0, `rgba(${m.c},${.2 * k})`); gr.addColorStop(.6, `rgba(${m.c},${.05 * k})`); gr.addColorStop(1, `rgba(${m.c},0)`);
      t2.globalAlpha = 1; t2.fillStyle = gr; t2.beginPath(); t2.moveTo(ox, oy); t2.lineTo(x1, y1); t2.lineTo(x2, y2); t2.closePath(); t2.fill(); }
    // equalizador no rodapé
    const n = Math.ceil(W / 30), bw = W / n; t2.fillStyle = '#3ef0ff';
    for (let i = 0; i < n; i++) { const h = (.5 + .5 * Math.sin(tt * 2.3 * calm + i * .55)) * (.5 + .5 * Math.sin(tt * 1.1 + i * 1.7)) * H * .1 + 4; t2.globalAlpha = .07 + .05 * Math.sin(tt + i); t2.fillRect(i * bw + 3, H - h, bw - 6, h); }
    // notas musicais subindo
    for (const q of notes) { q.y -= q.v * dt * calm / H; if (q.y < -.08) { q.y = 1.08; q.x = Math.random(); }
      const x = q.x * W + Math.sin(tt * q.f + q.ph) * q.sw - mpx * q.z * .8, y = q.y * H - mpy * q.z * .5, a = Math.min(1, q.y * 5, (1.06 - q.y) * 5);
      t2.globalAlpha = Math.max(0, a) * .62; t2.drawImage(q.s, x - q.z, y - q.z, q.z * 2, q.z * 2); }
    t2.globalAlpha = 1; t2.globalCompositeOperation = 'source-over';
  }
  function loopBg(now) { if (document.hidden) { raf = requestAnimationFrame(loopBg); return; }
    if (!on) { raf = 0; return; }
    const dt = Math.min(.05, (now - lastB) / 1000); lastB = now; tt += dt;
    t2.clearRect(0, 0, tw.width, tw.height); drawAmbient(dt, tw.width, tw.height);
    for (const s of ss) { t2.setTransform(1, 0, 0, 1, -mpx * s.r * 14, -mpy * s.r * 9); s.y -= s.dr * dt * .5; s.x += s.dr * dt; if (s.x < -5) s.x = tw.width + 5; if (s.x > tw.width + 5) s.x = -5; if (s.y < -5) s.y = tw.height + 5; if (s.y > tw.height + 5) s.y = -5;
      const a = .25 + .75 * (.5 + .5 * Math.sin(tt * s.v + s.p)); t2.globalAlpha = a * .6; const gs = glowOf(s.col), gz = s.r * 7; t2.drawImage(gs, s.x - gz / 2, s.y - gz / 2, gz, gz); t2.globalAlpha = a; t2.fillStyle = s.col;
      t2.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s.r * .5 : s.r * 2.4, an2 = i * Math.PI / 4 + tt * .3; t2.lineTo(s.x + Math.cos(an2) * rr, s.y + Math.sin(an2) * rr); } t2.fill(); }
    t2.setTransform(1, 0, 0, 1, 0, 0); t2.shadowBlur = 0; nextShoot -= dt;
    if (nextShoot <= 0) { nextShoot = 2 + Math.random() * 3; shoot.push({ x: Math.random() * tw.width * .8, y: Math.random() * tw.height * .4, life: .9 }); }
    for (const m of shoot) { m.life -= dt; m.x += 700 * dt; m.y += 300 * dt; const a = Math.max(0, m.life / .9), gr = t2.createLinearGradient(m.x - 160, m.y - 70, m.x, m.y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,255,255,${a})`); t2.globalAlpha = 1; t2.strokeStyle = gr; t2.lineWidth = 2.5; t2.beginPath(); t2.moveTo(m.x - 160, m.y - 70); t2.lineTo(m.x, m.y); t2.stroke(); }
    compact(shoot, m => m.life > 0); t2.globalAlpha = 1; raf = requestAnimationFrame(loopBg);
  }
  const sky = v => { on = v; tw.classList.toggle('hidden', !v); if (v && !raf) { lastB = performance.now(); raf = requestAnimationFrame(loopBg); } };
  const preload = id => { if (stageFiles[id]) stageTrack(id); };   // começa a baixar a música do palco escolhido
  return { run, sky, music: playMusic, sfx, toggleMute, setMuted, setVolume, setSfxVolume, applySfx: applySfxVol, preload, restartStage, isMuted: () => muted };
})();
