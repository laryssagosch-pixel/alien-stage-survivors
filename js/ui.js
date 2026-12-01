// Menus, seleção de personagem e de palco, pause, tela de morte, loja e ranking
(() => {
  const $ = id => document.getElementById(id);
  // Sprites grandes sempre em escala INTEIRA (cada pixel do desenho = N pixels da tela) e sem suavização: pixels uniformes e nítidos.
  // A imagem HD é o sprite ampliado 6x por vizinho mais próximo, então qualquer escala inteira cai exatamente na grade.
  const SPR_T = { heroImg: () => Math.min(innerHeight * .46, innerWidth * .46), prevImg: () => Math.max(96, Math.min(128, innerHeight * .14)) * .8, dressImg: () => Math.min(innerHeight * .5, innerWidth * .4), dressImg2: () => Math.min(innerHeight * .5, innerWidth * .4) };
  function fitSprite(img) {
    const f = SPR_T[img.id]; if (!f || !img.naturalHeight) return;
    const nh = img.naturalHeight / 6, d = devicePixelRatio || 1, k = Math.max(1, Math.round(f() * d / nh));
    img.style.height = (nh * k / d) + 'px'; img.style.width = 'auto'; img.style.imageRendering = 'pixelated';
    if (img.id === 'dressImg') {       // o espelho acompanha o tamanho do personagem
      const hero = img.closest('.hero'); if (hero) {
        const h = nh * k / d, w = h * img.naturalWidth / img.naturalHeight;
        hero.style.setProperty('--ch', h.toFixed(1) + 'px'); hero.style.setProperty('--cw', w.toFixed(1) + 'px');
      }
    }
  }
  document.addEventListener('load', e => { if (e.target && e.target.id in SPR_T) fitSprite(e.target); }, true);
  addEventListener('resize', () => Object.keys(SPR_T).forEach(id => { const el = document.getElementById(id); if (el) fitSprite(el); }));
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Piscar nos menus: troca o quadro de toda <img> que aponta para assets/chars_hd/<id>/<skin>[_n].png (seleção, camarim, tela de morte...).
  // Os quadros são pré-carregados e só são trocados quando prontos, para não piscar em branco.
  if (!REDUCED) {
    const RE = /(assets\/chars_hd\/\w+\/\d+)(?:_\d)?\.png(?:\?v=\d+)?/, ready = {};
    const want = (base, f) => { const u = base + (f ? '_' + (f + 1) : '') + '.png?v=' + SPR_V; if (ready[u] === undefined) { ready[u] = false; const i = new Image(); i.onload = () => { ready[u] = true; }; i.src = u; } return ready[u] ? u : null; };
    setInterval(() => {
      const f = blinkFrame(performance.now() / 1000);
      document.querySelectorAll('img[src*="chars_hd/"]').forEach(el => {
        const m = RE.exec(el.getAttribute('src')); if (!m) return;
        for (let k = 1; k <= 4; k++) want(m[1], k);                 // pré-carrega os 4 quadros do piscar
        const u = want(m[1], f), cur = el.getAttribute('src'), nx = u && cur.replace(RE, u); if (nx && nx !== cur) el.setAttribute('src', nx);
      });
    }, 70);
  }
  const easeOutBack = x => { const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const SCREENS = ['auth', 'premise', 'menu', 'dress', 'settings', 'select', 'story', 'maps', 'codex', 'tarot', 'missions', 'train', 'rank', 'levelup', 'pause', 'over', 'deathFx', 'victory', 'vicFx'];
  const WITH_BG = ['auth', 'premise', 'menu', 'dress', 'settings', 'select', 'story', 'maps', 'codex', 'tarot', 'missions', 'train', 'rank'];
  let user = null, prog = API.emptyProgress(), playing = false;
  let sel = { c: 0, s: 0 }, mapI = 0, mapTmp = 0;
  // Preferências (personagem, skin, palco, som, teclas) só são lembradas por contas. Convidado começa sempre do zero e nada é gravado.
  let selSaved = { ...sel };
  function applyPrefs() {
    Settings.setPersist(!!user); sel = { c: 0, s: 0 }; mapI = 0; infOn = false;
    if (user) {
      try { const v = JSON.parse(localStorage.getItem('as_sel')); if (v && CHARS[v.c] && v.s < CHARS[v.c].skins.length) sel = v; } catch (e) {}
      try { const v = +localStorage.getItem('as_map'); if (MAPS[v]) mapI = v; } catch (e) {}
      try { infOn = localStorage.getItem('as_inf') === '1'; } catch (e) {}
    }
    selSaved = { ...sel };
    FX.setVolume(Settings.music); FX.applySfx(); if (FX.isMuted() !== Settings.muted) FX.toggleMute();
  }
  const cur = () => CHARS[sel.c], curMap = () => MAPS[mapI];
  // Skins: a primeira é livre; as outras abrem conforme você elimina aliens jogando COM aquele personagem (SKIN_KILLS em chars.js)
  const charKills = id => ((prog.chars || {})[id] || {}).kills || 0;
  const skinOpen = (c, k) => charKills(c.id) >= (SKIN_KILLS[k] ?? 1e9);
  const fixSel = () => { if (!skinOpen(cur(), sel.s)) sel.s = 0; };
  const fixProg = p => { p.missions = p.missions || {}; p.chars = p.chars || {}; p.up = Object.assign(Object.fromEntries(UP_KEYS.map(k => [k, 0])), p.up || {}); return p; };   // contas antigas não têm missões nem as melhorias novas
  const fmt = t => Math.floor(t / 60) + 'min ' + (t % 60) + 's';
  const assetUrl = p => './' + String(p).replace(/^\.\//, '');
  const setBgMap = m => { $('bgMap').style.backgroundImage = `url("${assetUrl(m.img)}")`; };

  let curId = 'boot', silentRoom = false;      // silentRoom: sala de teste (sem música)
  function show(id, cb) {
    if (curId === 'boot' || id === curId || id === 'pause' || curId === 'pause') { _show(id); if (cb) cb(); } else FX.run(() => { _show(id); if (cb) cb(); });
  }
  function _show(id) {
    curId = id;
    FX.music(id === null ? (silentRoom ? 'silent' : 'game') : (id === 'pause' ? 'pause' : 'menu'), id === null ? curMap().id : undefined);
    document.body.classList.toggle('ingame', id === null); if (id !== null) document.body.classList.remove('lvopen');
    FX.sky(id !== null && id !== 'pause' && id !== 'over' && id !== 'maps' && WITH_BG.includes(id));
    SCREENS.forEach(x => $(x).classList.toggle('hidden', x !== id));
    $('bg').classList.toggle('hidden', !WITH_BG.includes(id)); $('ver').classList.toggle('hidden', id === null);
    $('btnPause').classList.toggle('hidden', !playing || id !== null);
    $('skillBtn').classList.toggle('hidden', !playing || id !== null); $('spBtn').classList.toggle('hidden', !playing || id !== null); $('dashBtn').classList.toggle('hidden', !playing || id !== null);
  }
  // Salvar: confere a resposta do servidor. Se falhar (sessão expirada, servidor fora), guarda uma cópia no navegador e reenvia no próximo login.
  const bkKey = n => 'as_backup_' + n;
  let saveWarned = 0;
  async function persist() {
    if (!user) return API.guestSave(prog);
    const r = await API.call('save', { progress: prog });
    if (r && r.ok) { try { localStorage.removeItem(bkKey(user)); } catch (e) {} return r; }
    try { localStorage.setItem(bkKey(user), JSON.stringify(prog)); } catch (e) {}
    if (Date.now() - saveWarned > 15000) { saveWarned = Date.now(); toast({ label: 'NÃO FOI POSSÍVEL SALVAR', name: (r && r.error) || 'Servidor indisponível', desc: 'Seu progresso foi guardado neste navegador. Entre de novo (ou reinicie o servidor) e ele será enviado.' }); }
    return r;
  }
  function restoreBackup(name, serverProg) {     // se sobrou um progresso que não chegou ao servidor, ele volta a ser o atual e é reenviado
    let b = null; try { b = JSON.parse(localStorage.getItem(bkKey(name))); } catch (e) {}
    if (!b || typeof b !== 'object' || !b.up) return fixProg(serverProg);
    prog = fixProg(b); user = name; persist(); return prog;
  }
  const saveSel = () => { selSaved = { ...sel }; if (user) try { localStorage.setItem('as_sel', JSON.stringify(sel)); } catch (e) {} };
  let infOn = false;       // Modo Infinito (só existe depois de derrotar os 3 chefões de todos os palcos)
  const saveInf = () => { if (user) try { localStorage.setItem('as_inf', infOn ? '1' : '0'); } catch (e) {} };
  const saveMap = () => { if (user) try { localStorage.setItem('as_map', mapI); } catch (e) {} };

  function openMenu() {
    if (playing) persist();
    playTok++; Game.stop(); playing = false;
    fixSel();
    $('who').textContent = user ? 'Participante: ' + user : 'Modo convidado (o progresso se perde ao sair)';
    $('stats').textContent = `Notas ${prog.shards} | Melhor ${fmt(prog.best_time)} | Recorde ${prog.best_kills}`;
    $('msMini').textContent = `${missionsDone()}/${MISSIONS.length}`; $('cdxMini').textContent = `${foundCount()}/${COMBO_IDS.length}`; $('trMini').textContent = `${tarotCount()}/${TAROT_IDS.length}`;
    $('mapNow').textContent = 'Palco: ' + curMap().name; setBgMap(curMap());
    $('heroImg').src = sprHD(cur(), sel.s); $('heroName').textContent = cur().name.toUpperCase();
    show('menu');
  }

  function openDress() {
    fixSel(); $('trMini').textContent = `${tarotCount()}/${TAROT_IDS.length}`; $('cdxMini').textContent = `${foundCount()}/${COMBO_IDS.length}`;
    $('dressImg').src = $('dressImg2').src = sprHD(cur(), sel.s); $('dressName').textContent = cur().name.toUpperCase() + ' · ' + cur().skins[sel.s]; $('dressMap').textContent = dressMapTxt();
    setBgMap(curMap()); show('dress');
  }

  // ---------- seleção de personagem (imagem grande com áreas clicáveis e brilhos) ----------
  const IW = 735, IH = 570, layers = $('shardLayers'), sparkBox = $('shardSpark');
  // cada caco vira uma camada recortada: brilha ao passar o mouse e sobe ao ser escolhido
  layers.innerHTML = CHARS.map((c, i) => {
    const cx = c.poly.reduce((a, q) => a + q[0], 0) / c.poly.length / IW * 100, cy = c.poly.reduce((a, q) => a + q[1], 0) / c.poly.length / IH * 100;
    return `<div class="sh" data-i="${i}" style="--cc:${c.col};transform-origin:${cx}% ${cy}%"><div class="shIn" style="clip-path:polygon(${c.poly.map(q => (q[0] / IW * 100).toFixed(2) + '% ' + (q[1] / IH * 100).toFixed(2) + '%').join(',')})"></div></div>`;
  }).join('');
  sparkBox.innerHTML = Array.from({ length: 18 }, () => `<i class="fl" style="--x:${Math.random() * 100}%;--d:${4 + Math.random() * 5}s;--w:${-Math.random() * 8}s;--z:${5 + Math.random() * 9}px;--c:${['#3ef0ff', '#ff2e88', '#ffd23f', '#fff'][Math.random() * 4 | 0]}"></i>`).join('');
  const retrig = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  function burstAt(i) {
    const c = CHARS[i].poly, cx = c.reduce((a, q) => a + q[0], 0) / c.length / IW * 100, cy = c.reduce((a, q) => a + q[1], 0) / c.length / IH * 100, col = CHARS[i].col;
    let h = `<i class="fring" style="--x:${cx}%;--y:${cy}%;--c:${col}"></i><i class="fring b" style="--x:${cx}%;--y:${cy}%;--c:#fff"></i>`;
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + Math.random() * .3, d = 40 + Math.random() * 90; h += `<i class="sb" style="--x:${cx}%;--y:${cy}%;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--z:${8 + Math.random() * 12}px;--c:${k % 3 ? col : '#fff'}"></i>`; }
    const w = document.createElement('div'); w.className = 'burst'; w.innerHTML = h; sparkBox.appendChild(w); setTimeout(() => w.remove(), 1000);
  }
  // barras de status do palco: as linhas são criadas uma vez; ao trocar de personagem a largura desliza e o número conta até o novo valor
  const BAR_DEF = [['Vida', c => c.hp], ['Vel.', c => c.spd], ['Dano', c => c.dm], ['Ritmo', c => 1 / c.cdm]];
  let barCur = [0, 0, 0, 0], barRaf = 0;
  function updBars(c) {
    const box = $('bars');
    if (box.children.length !== BAR_DEF.length) box.innerHTML = BAR_DEF.map(([n]) => `<div class="bar"><span>${n}</span><i><b style="width:0"></b></i><em>0,00</em></div>`).join('');
    const to = BAR_DEF.map(([, f]) => f(c)), from = barCur.slice(), rows = [...box.children], t0 = performance.now();
    cancelAnimationFrame(barRaf);
    const step = now => { const k = Math.min(1, (now - t0) / (REDUCED ? 1 : 650)), e = easeOutBack(k);
      rows.forEach((r, i) => { const v = from[i] + (to[i] - from[i]) * e; barCur[i] = v; r.querySelector('b').style.width = Math.max(0, Math.min(100, (v - .4) / 1.1 * 100)) + '%'; r.querySelector('em').textContent = '×' + v.toFixed(2).replace('.', ','); });
      if (k < 1) barRaf = requestAnimationFrame(step); };
    barRaf = requestAnimationFrame(step);
  }
  function renderSelect(anim) {
    const c = cur();
    layers.querySelectorAll('.sh').forEach((pl, i) => pl.classList.toggle('on', i === sel.c));
    const sc = $('select'); sc.style.setProperty('--cc', c.col);
    $('prevImg').src = sprHD(c, sel.s); $('cName').textContent = c.name; $('cWeapon').textContent = c.weapon; $('cBlurb').textContent = c.blurb;
    $('cName').style.color = c.col; $('cName').style.textShadow = `0 0 18px ${c.col}`;
    $('cSpecial').textContent = c.sp.n + ' — ' + c.sp.d; $('cSkill').textContent = c.sk.n + ' — ' + c.sk.d; $('cTarot').textContent = TAROT[c.id].n + ' — ' + TAROT[c.id].hint;
    { const U = CHAR_UPS[c.id]; $('cStyle').textContent = U.style + ' · ' + U.tag; $('cEx').textContent = U.ex.map(e => e.name).join(' · '); $('cEx').title = U.ex.map(e => e.name + ': ' + e.desc).join('\n'); }
    updBars(c);
    if (anim === 'skin') { $('skins').querySelectorAll('.skin').forEach((b, k) => b.classList.toggle('on', k === sel.s)); retrig($('prevImg'), 'pop'); return; }
    const kl = charKills(c.id), nx = c.skins.findIndex((_, k) => !skinOpen(c, k));
    $('skinMsg').textContent = nx < 0 ? `Todas as skins de ${c.name} desbloqueadas!` : `Jogue com ${c.name} para desbloquear: ${kl}/${SKIN_KILLS[nx]} abates`;
    $('skins').innerHTML = c.skins.map((n, k) => { const ok = skinOpen(c, k), rq = SKIN_KILLS[k] || 0;
      return `<button class="skin ${k === sel.s ? 'on' : ''}${ok ? '' : ' lock'}" data-k="${k}" style="--i:${k}"><img src="${sprHD(c, k)}" alt=""><span>${n}${ok ? '' : `<small>🔒 ${Math.min(kl, rq)}/${rq} abates</small><em class="sbar"><b style="width:${Math.min(100, kl / rq * 100)}%"></b></em>`}</span></button>`; }).join('');
    $('lblSp').textContent = `Especial [${Settings.label(Settings.primary('sp'))}]`; $('lblUlt').textContent = `Ultimate [${Settings.label(Settings.primary('ult'))}]`;
    if (anim === 'char') { retrig($('info'), 'in'); retrig($('prevImg'), 'pop'); retrig($('skins'), 'in'); burstAt(sel.c); } else if (anim === 'skin') retrig($('prevImg'), 'pop');
  }
  const openSelect = () => { fixSel(); renderSelect(); show('select', () => { retrig($('info'), 'in'); retrig($('skins'), 'in'); burstAt(sel.c); }); };
  const pickChar = i => { sel = { c: (i + CHARS.length) % CHARS.length, s: 0 }; renderSelect('char'); };
  const pickSkin = k => {
    const c = cur(), n = c.skins.length; k = (k + n) % n;
    if (!skinOpen(c, k)) { const m = $('skinMsg'); m.textContent = `🔒 "${c.skins[k]}": elimine ${SKIN_KILLS[k]} aliens jogando com ${c.name} (${charKills(c.id)}/${SKIN_KILLS[k]}).`; retrig(m, 'pop'); return; }
    sel.s = k; renderSelect('skin');
  };
  const stepSkin = d => { const n = cur().skins.length; for (let i = 1; i < n; i++) { const k = (sel.s + d * i + n * n) % n; if (skinOpen(cur(), k)) return pickSkin(k); } };
  // O caco sob o cursor é calculado por geometria (ponto dentro do polígono) sobre uma área parada.
  // Antes o hover/clique dependia de elementos que cresciam e inclinavam, então o alvo mudava sozinho perto das bordas.
  const shardsEl = $('shards'), tiltEl = $('tilt');
  const BOX = CHARS.map(c => { const xs = c.poly.map(q => q[0]), ys = c.poly.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  const AREA = CHARS.map(c => Math.abs(c.poly.reduce((a, q, i) => { const r = c.poly[(i + 1) % c.poly.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) / 2));
  const inPoly = (x, y, P) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
  function charAt(cx, cy) {
    const r = shardsEl.getBoundingClientRect(); if (!r.width) return -1;
    const x = (cx - r.left) / r.width * IW, y = (cy - r.top) / r.height * IH; let best = -1, ba = Infinity;
    for (let i = 0; i < CHARS.length; i++) { const b = BOX[i]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (AREA[i] < ba && inPoly(x, y, CHARS[i].poly)) { ba = AREA[i]; best = i; } }   // se duas áreas se tocam, vale a menor
    return best;
  }
  let hovI = -1;
  const setHover = i => { if (i === hovI) return; hovI = i; layers.querySelectorAll('.sh').forEach((pl, k) => pl.classList.toggle('hov', k === i)); shardsEl.classList.toggle('over', i >= 0); };
  shardsEl.addEventListener('click', e => { const i = charAt(e.clientX, e.clientY); if (i >= 0 && i !== sel.c) pickChar(i); });
  shardsEl.addEventListener('pointerleave', () => setHover(-1));
  $('skins').onclick = e => { const b = e.target.closest('.skin'); if (b) pickSkin(+b.dataset.k); };
  $('select').addEventListener('pointermove', e => { const r = shardsEl.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / innerWidth, dy = (e.clientY - r.top - r.height / 2) / innerHeight; tiltEl.style.transform = `rotateY(${dx * 12}deg) rotateX(${-dy * 10}deg)`; setHover(charAt(e.clientX, e.clientY)); });
  $('selOk').onclick = () => { saveSel(); openDress(); };
  $('selTest').onclick = () => { saveSel(); play(true); };      // Sala de Teste: palco vazio com um alvo de vida infinita
  $('selBack').onclick = () => { sel = { ...selSaved }; fixSel(); openDress(); };

  // ---------- premissa: aparece uma vez, logo depois de entrar ou de jogar sem cadastro ----------
  $('pmLead').textContent = PREMISE[0];
  $('premTx').innerHTML = PREMISE.slice(1).map((p, i) => `<p style="--i:${i}">${p}</p>`).join('');
  $('pmCast').innerHTML = CHARS.map((c, i) => `<i style="--cc:${c.col};--i:${i};background-image:url('${portrait(c)}')" title="${c.name}"></i>`).join('');
  const openPremise = () => { const b = $('premTx'); b.scrollTop = 0; show('premise', () => retrig($('premise').querySelector('.pmWrap'), 'in')); };
  $('premGo').onclick = openMenu;
  addEventListener('keydown', e => { if (curId === 'premise' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openMenu(); } });

  // ---------- histórias: imagem com os 6 personagens, zoom no escolhido, seletor de retratos e texto que se escreve sozinho ----------
  let stI = -1, typeRaf = 0, stSkip = false; const storySeen = new Set();
  const stColOf = q => (CHARS.find(x => x.id === q.id) || {}).col;
  $('stBands').innerHTML = STORY_IMG.map((q, i) => { const c = CHARS.find(x => x.id === q.id);
    return `<button class="stBand" data-i="${i}" style="left:${q.x[0]}%;width:${q.x[1] - q.x[0]}%;--cc:${c.col}" aria-label="${c.name}"><span>${c.name}</span></button>`; }).join('');
  $('stChips').innerHTML = STORY_IMG.map((q, i) => { const c = CHARS.find(x => x.id === q.id);
    return `<button class="stChip" data-i="${i}" style="--cc:${c.col};--i:${i}"><img src="${portrait(c)}" alt=""><span>${c.name}</span></button>`; }).join('');
  $('stFx').innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 6.4 + Math.random() * 5) % 100}%;--d:${9 + Math.random() * 9}s;--w:${-Math.random() * 14}s;--z:${14 + Math.random() * 22}px">${i % 3 ? '♪' : '♫'}</i>`).join('');
  function typeStory(box, paras) {            // escreve o texto aos poucos (clique para mostrar tudo)
    cancelAnimationFrame(typeRaf); stSkip = false;
    const els = [...box.querySelectorAll('.stBody p.tw')], total = paras.reduce((a, x) => a + x.length, 0), t0 = performance.now();
    const step = n => {
      const shown = stSkip ? Infinity : Math.floor((n - t0) / 5); let rem = shown, cursor = els.length - 1;
      for (let i = 0; i < els.length; i++) { const seg = Math.max(0, Math.min(paras[i].length, rem)); els[i].textContent = paras[i].slice(0, seg); if (seg < paras[i].length && cursor === els.length - 1 && rem < paras[i].length) cursor = i; rem -= paras[i].length; }
      els.forEach((el, i) => el.classList.toggle('typing', shown < total && i === cursor));
      if (shown < total) typeRaf = requestAnimationFrame(step);
    };
    typeRaf = requestAnimationFrame(step);
  }
  // ---- status animado: radar hexagonal + barras. Ao trocar de personagem os valores deslizam do anterior para o novo ----
  const RAD = 96, rpt = (a, v) => [Math.cos(a * Math.PI / 180) * RAD * v / 5, Math.sin(a * Math.PI / 180) * RAD * v / 5];
  const GAME_ST = [['Vida', c => c.hp], ['Velocidade', c => c.spd], ['Dano', c => c.dm], ['Ritmo de ataque', c => 1 / c.cdm]];
  const stValues = c => [...STAT_DEF.map(s => STATS[c.id][s.k]), ...GAME_ST.map(([, f]) => f(c))];
  const fmt1 = v => v.toFixed(1).replace('.', ',');
  function statsHtml(c) {
    const ring = l => STAT_DEF.map(s => rpt(s.a, l).map(n => n.toFixed(1)).join(',')).join(' ');
    const lab = STAT_DEF.map(s => { const [x, y] = rpt(s.a, 5), cs = Math.cos(s.a * Math.PI / 180), ax = cs > .3 ? 'start' : cs < -.3 ? 'end' : 'middle';
      return `<text class="rLab" x="${(x * 1.18 + (cs > .3 ? 4 : cs < -.3 ? -4 : 0)).toFixed(1)}" y="${(y * 1.18 + (Math.abs(cs) < .3 ? 4 : 3)).toFixed(1)}" text-anchor="${ax}">${s.s}</text>`; }).join('');
    return `<svg class="radar" viewBox="-165 -128 330 256" role="img" aria-label="Status de ${c.name}">
      <defs><radialGradient id="rgFill" r="1"><stop offset="0" stop-color="${c.col}" stop-opacity=".15"/><stop offset="1" stop-color="${c.col}" stop-opacity=".62"/></radialGradient>
        <linearGradient id="rgSweep" x1="0" x2="1"><stop offset="0" stop-color="${c.col}" stop-opacity="0"/><stop offset="1" stop-color="${c.col}" stop-opacity=".5"/></linearGradient></defs>
      <circle class="rOut" r="${RAD + 10}"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="40s" repeatCount="indefinite"/></circle>
      ${[1, 2, 3, 4, 5].map(l => `<polygon class="rRing${l === 5 ? ' top' : ''}" points="${ring(l)}"/>`).join('')}
      ${STAT_DEF.map(s => { const [x, y] = rpt(s.a, 5); return `<line class="rAx" x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('')}
      <g class="rSweep"><path d="M0 0 L${RAD} 0 A${RAD} ${RAD} 0 0 0 ${(RAD * Math.cos(-.6)).toFixed(1)} ${(RAD * Math.sin(-.6)).toFixed(1)} Z" fill="url(#rgSweep)"/><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="7s" repeatCount="indefinite"/></g>
      <polygon class="rPoly" points="0,0 0,0 0,0 0,0 0,0 0,0"/>
      ${STAT_DEF.map(() => '<circle class="rDot" r="3.6" cx="0" cy="0"/>').join('')}
      ${lab}
      <text class="rAvg" x="0" y="4" text-anchor="middle">0,0</text>
    </svg>
    <div class="stList">
      ${STAT_DEF.map((s, i) => `<div class="stat" style="--i:${i}"><span>${s.n}</span><i><b data-b></b></i><em data-v>0,0</em></div>`).join('')}
      <p class="stGrp">No palco</p>
      ${GAME_ST.map(([n], i) => `<div class="stat g" style="--i:${i + 6}"><span>${n}</span><i><b data-b></b></i><em data-v>×0,00</em></div>`).join('')}
    </div>`;
  }
  let statCur = null, statRaf = 0, stTab = 'h';
  function animStats(c) {
    cancelAnimationFrame(statRaf);
    const root = $('stBox').querySelector('.stStatsPane'); if (!root) return;
    const to = stValues(c), from = statCur || to.map(() => 0), t0 = performance.now(), dur = REDUCED ? 1 : 1000;
    const poly = root.querySelector('.rPoly'), dots = root.querySelectorAll('.rDot'), bars = root.querySelectorAll('[data-b]'), vals = root.querySelectorAll('[data-v]'), avg = root.querySelector('.rAvg');
    const draw = cur => {
      const pts = STAT_DEF.map((s, i) => rpt(s.a, Math.max(0, cur[i])));
      poly.setAttribute('points', pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      pts.forEach((q, i) => { dots[i].setAttribute('cx', q[0].toFixed(1)); dots[i].setAttribute('cy', q[1].toFixed(1)); });
      cur.forEach((v, i) => { const g = i >= 6; bars[i].style.width = Math.max(0, Math.min(100, g ? (v - .4) / 1.1 * 100 : v / 5 * 100)) + '%'; vals[i].textContent = g ? '×' + Math.max(0, v).toFixed(2).replace('.', ',') : fmt1(Math.max(0, v)); });
      avg.textContent = fmt1(Math.max(0, cur.slice(0, 6).reduce((a, x) => a + x, 0) / 6));
    };
    draw(from);
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = easeOutBack(k); statCur = from.map((v, i) => v + (to[i] - v) * e); draw(statCur);
      if (k < 1) statRaf = requestAnimationFrame(step); else { statCur = to.slice(); draw(statCur); } };
    statRaf = requestAnimationFrame(step);
  }
  // a aba escolhida (História/Status) é lembrada ao trocar de personagem
  function applyTab(c) {
    const box = $('stBox'); box.dataset.tab = stTab;
    box.querySelectorAll('.stTab').forEach(b => b.classList.toggle('on', b.dataset.t === stTab));
    box.querySelectorAll('.stPane').forEach(p => { p.hidden = p.dataset.p !== stTab; });
    if (stTab === 's' && c) animStats(c); else { cancelAnimationFrame(statRaf); statCur = null; }
  }
  function renderStory() {
    const q = STORY_IMG[stI], c = q && CHARS.find(x => x.id === q.id), img = $('stImg');
    img.classList.toggle('has', !!c);
    if (c) { img.style.setProperty('--ox', ((q.x[0] + q.x[1]) / 2) + '%'); img.style.setProperty('--zs', '1.12'); } else img.style.setProperty('--zs', '1');
    $('stBands').querySelectorAll('.stBand').forEach((b, i) => b.classList.toggle('on', i === stI));
    $('stChips').querySelectorAll('.stChip').forEach((b, i) => b.classList.toggle('on', i === stI));
    $('story').style.setProperty('--cc', c ? c.col : '#3ef0ff');
    const box = $('stBox'); box.style.setProperty('--cc', c ? c.col : '#3ef0ff'); cancelAnimationFrame(typeRaf);
    if (!c) { box.className = 'empty'; box.innerHTML = '<p class="stHint">♪ Escolha um personagem na imagem ou nos retratos para ler a história dele.</p>'; return; }
    const D = STORY_DATA[c.id], n = D.paras.length, kl = charKills(c.id), open = storyOpen(c.id, kl), paras = D.paras.slice(0, open), pad = x => String(x).padStart(2, '0');
    const locks = D.paras.slice(open).map((_, j) => { const i = open + j, need = storyNeed(i);
      return `<div class="stLock${j ? '' : ' next'}"><b>🔒</b><span>Trecho ${pad(i + 1)}</span><em>${j ? need + ' abates' : kl + ' / ' + need + ' abates'}</em>${j ? '' : `<i style="--p:${Math.min(100, kl / need * 100).toFixed(1)}%"></i>`}</div>`; }).join('');
    box.className = ''; box.dataset.tab = 'h'; box.innerHTML = `<img class="stArt" src="${tarotSrc(c.id)}" alt="">
      <div class="stPf"><div class="stCard"><img class="stPort" src="${portrait(c)}" alt="${c.name}"></div>
        <div class="stTabs"><button class="stTab on" data-t="h">História</button><button class="stTab" data-t="s">Status</button></div></div>
      <div class="stTx"><small class="stNum">PERSONAGEM ${pad(stI + 1)} / ${pad(STORY_IMG.length)}</small><h3>${c.name}</h3><small class="stWeap">${c.weapon}</small>
        <p class="stMeta"><b>Personalidade</b> ${D.traits}${D.age ? `<br><b>Idade</b> ${D.age}` : ''}<br><b>Relações</b> ${D.rels}</p>
        <div class="stPane" data-p="h"><p class="stProg"><b>${open} / ${n}</b> trechos abertos &nbsp;•&nbsp; ${kl} abates com ${c.name}</p>
          <div class="stBody">${paras.map(() => '<p class="tw"></p>').join('')}${locks}</div>
          ${open < n ? `<p class="stTip">🎤 Jogue com ${c.name} e elimine aliens para abrir o próximo trecho.</p>` : '<p class="stTip done">✦ História completa desbloqueada.</p>'}</div>
        <div class="stPane" data-p="s" hidden><div class="stStatsPane">${statsHtml(c)}</div></div>
      </div>`;
    typeStory(box, paras); retrig(box, 'in'); applyTab(c);
    const seen = `${c.id}:${open}`; if (storySeen.has(seen)) stSkip = true; storySeen.add(seen);      // o que já foi lido nesta sessão aparece inteiro
  }
  const pickStory = i => { stI = (i + STORY_IMG.length) % STORY_IMG.length; renderStory(); };
  const openStory = () => { stI = -1; stTab = 'h'; statCur = null; renderStory(); show('story'); };
  $('stBands').onclick = e => { const b = e.target.closest('.stBand'); if (b) pickStory(+b.dataset.i); };
  $('stChips').onclick = e => { const b = e.target.closest('.stChip'); if (b) pickStory(+b.dataset.i); };
  $('stBox').onclick = e => { stSkip = true; const t = e.target.closest('.stTab'); if (!t) return;
    const q = STORY_IMG[stI], c = q && CHARS.find(x => x.id === q.id); if (t.dataset.t === stTab) return;
    stTab = t.dataset.t; statCur = null; applyTab(c); };      // ao abrir a aba Status o gráfico cresce do centro
  $('story').addEventListener('pointermove', e => { const r = $('stImg').getBoundingClientRect(); $('stImg').style.setProperty('--ry', ((e.clientX - r.left - r.width / 2) / innerWidth * 8).toFixed(2) + 'deg'); $('stImg').style.setProperty('--rx', (-(e.clientY - r.top - r.height / 2) / innerHeight * 6).toFixed(2) + 'deg'); });
  $('selStory').onclick = openStory; $('stBack').onclick = openSelect;

  // ---------- seleção de palco (fundo animado com o próprio palco, cards que se expandem) ----------
  const mb = $('mapBg'), mx = mb.getContext('2d'); let mraf = 0, mt = 0, mlast = 0;
  const visMaps = () => MAPS.map((m, i) => i);
  // palcos já jogados (guardado neste aparelho, por conta; convidado só vale na sessão). Quem já derrotou um chefe no palco também conta como "conhecido".
  let seenMem = {};
  const seenKey = () => user ? 'as_seen_' + user : null;
  const seenLoad = () => { const k = seenKey(); if (!k) return seenMem; try { return Object.assign({}, JSON.parse(localStorage.getItem(k) || '{}'), seenMem); } catch (e) { return seenMem; } };
  const markSeen = id => { seenMem[id] = 1; const k = seenKey(); if (k) try { localStorage.setItem(k, JSON.stringify(Object.assign(seenLoad(), seenMem))); } catch (e) {} };
  const mapKnown = id => !!(seenLoad()[id] || (prog.bosses && prog.bosses[id]));
  const renderMapCards = () => {
    $('mapCards').innerHTML = visMaps().map((i, n) => { const m = MAPS[i], k = prog.bosses[m.id] || 0, nt = NATIVES[m.id], kn = mapKnown(m.id);
      return `<button class="mapCard" data-i="${i}" style="--mc:${m.col}"><img src="${assetUrl(m.img)}" alt="Imagem do palco ${m.name}" loading="eager" onerror="this.style.display='none';this.parentElement.style.background='radial-gradient(ellipse at center, '+this.parentElement.style.getPropertyValue('--mc')+', #05071a 75%)'"><u class="n">0${n + 1}</u><div class="mc"><b>${m.name}</b><span>${m.desc}</span><em>★ ${m.rule}</em>${nt ? `<p class="nt">☠ Aliens: ${kn ? (nt.v || [[nt.n]]).map(x => `<u>${x[0]}</u>`).join(' · ') : '<u>???</u> — desconhecidos'}</p>` : ''}<p class="bs">◆ CHEFES${k ? ` <i>Derrotados ${k}×</i>` : ''}${kn ? m.bosses.map(b => `<br><u>${b.name}</u> — ${b.sub || b.hint}`).join('') : '<br><u>???</u> — desconhecidos'}</p></div></button>`; }).join('');
    updMaps();
  };
  function updMaps() { document.querySelectorAll('.mapCard').forEach(c => c.classList.toggle('on', +c.dataset.i === mapTmp)); retrig(mb, 'swap'); }
  function mapLoop(now) {
    if ($('maps').classList.contains('hidden')) { mraf = 0; return; }
    const dt = Math.min(.05, (now - mlast) / 1000); mlast = now; mt += dt;
    if (mb.width !== innerWidth || mb.height !== innerHeight) { mb.width = innerWidth; mb.height = innerHeight; }
    const m = MAPS[mapTmp], o = { W: mb.width, H: mb.height, cx: -mt * 45, cy: -mt * 14 + Math.sin(mt * .4) * 30, t: mt };
    m.draw(mx, o); if (m.after) m.after(mx, o); mraf = requestAnimationFrame(mapLoop);
  }
  $('infBtn').onclick = () => { if (!infOpen()) return; infOn = !infOn; saveInf(); updInf(); };
  const openMaps = () => { mapTmp = mapI; updInf(); renderMapCards(); show('maps', () => { if (!mraf) { mlast = performance.now(); mraf = requestAnimationFrame(mapLoop); } }); };
  const pickMap = i => { if (!MAPS[i] || i === mapTmp) return; mapTmp = i; updMaps(); };
  const stepMap = d => { const v = visMaps(), n = v.indexOf(mapTmp); mapTmp = v[(n + d + v.length) % v.length]; updMaps(); };
  $('mapCards').onclick = e => { const b = e.target.closest('.mapCard'); if (b && +b.dataset.i !== mapTmp) pickMap(+b.dataset.i); };
  $('mapOk').onclick = () => { mapI = mapTmp; saveMap(); openDress(); };
  $('mapBack').onclick = openDress;

  // ---------- treino: cartas dinâmicas (brilho que segue o mouse, animação ao comprar, contador de notas, poder total) ----------
  const nf = v => String(+v.toFixed(2)).replace('.', ',');
  const pc = v => `+${nf(v)}%`, mn = v => `−${nf(v)}%`;
  // ic = símbolo | col = cor | per = ganho por nível | f = como mostrar o valor
  const TI = { dmg: { ic: '✦', col: '#ff5a7a', per: 10, f: pc }, hp: { ic: '♥', col: '#ff7aa8', per: 20, f: v => `+${nf(v)}` }, spd: { ic: '➤', col: '#3ef0ff', per: 5, f: pc },
    atk: { ic: '↻', col: '#ffb347', per: 4, f: pc }, crit: { ic: '✹', col: '#ffd23f', per: 2, f: pc }, arm: { ic: '◈', col: '#9fb4ff', per: 2.5, f: mn },
    reg: { ic: '✚', col: '#7dff9a', per: .35, f: v => `+${nf(v)}/s` }, mag: { ic: '◎', col: '#c28bff', per: 12, f: pc }, xp: { ic: '★', col: '#fff27a', per: 5, f: pc },
    cd: { ic: '◐', col: '#5cc8ff', per: 4, f: mn }, dsh: { ic: '≫', col: '#7df9ff', per: 5, f: mn }, lot: { ic: '♪', col: '#ff9bd6', per: 5, f: pc } };
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  const RANKS = ['Calouro', 'Aprendiz', 'Veterano', 'Estrela', 'Lenda'];
  let bankShown = 0, bankRaf = 0;
  function tweenBank(to) {
    const el = $('trBank'), from = bankShown, t0 = performance.now(); cancelAnimationFrame(bankRaf);
    const step = n => { const k = Math.min(1, (n - t0) / 450); bankShown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); el.textContent = bankShown; if (k < 1) bankRaf = requestAnimationFrame(step); };
    bankRaf = requestAnimationFrame(step); retrig($('trBankBox'), 'pop');
  }
  function updTrain(buyK) {
    const tot = UPS.length * UP_MAX, lvTot = UPS.reduce((a, u) => a + (prog.up[u.k] || 0), 0), pct = lvTot / tot;
    $('trPbar').style.width = (pct * 100) + '%';
    $('trPowTxt').innerHTML = `Poder do treino: <b>${lvTot} / ${tot}</b> · ${RANKS[Math.min(RANKS.length - 1, Math.floor(pct * RANKS.length))]}`;
    $('shop').querySelectorAll('.up').forEach(c => {
      const u = UPS.find(x => x.k === c.dataset.k), I = TI[u.k], lv = prog.up[u.k] || 0, cost = upCost(u, lv), max = lv >= UP_MAX, can = !max && prog.shards >= cost;
      c.classList.toggle('max', max); c.classList.toggle('can', can);
      c.querySelector('.lv').textContent = max ? 'MAX' : `Nv ${lv}/${UP_MAX}`;
      c.querySelector('.ef').innerHTML = max ? `<span class="now">Total</span><span class="nx">${I.f(I.per * lv)}</span>` : `<span class="now">Agora ${lv ? I.f(I.per * lv) : '—'}</span><span class="arr">➜</span><span class="nx">${I.f(I.per * (lv + 1))}</span>`;
      c.querySelectorAll('.pips u').forEach((p, i) => { p.classList.remove('new'); const on = i < lv; if (on && !p.classList.contains('on') && buyK === u.k) p.classList.add('new'); p.classList.toggle('on', on); });
      const b = c.querySelector('.buy'); b.disabled = !can; b.textContent = max ? 'NÍVEL MÁXIMO' : can ? `Treinar · ${cost} ♪` : `Faltam ${cost - prog.shards} ♪`;
    });
  }
  function trainFx(c, u) {      // número flutuante + faíscas saindo da carta
    const f = document.createElement('i'); f.className = 'upfx'; f.textContent = prog.up[u.k] >= UP_MAX ? 'MÁXIMO!' : `Nv ${prog.up[u.k]}`; c.appendChild(f); setTimeout(() => f.remove(), 900);
    for (let i = 0; i < 12; i++) { const q = document.createElement('i'), a = Math.random() * 6.28, d = 40 + Math.random() * 70; q.className = 'upsp'; q.style.cssText = `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--z:${4 + Math.random() * 6}px`; c.appendChild(q); setTimeout(() => q.remove(), 750); }
  }
  function openTrain() {
    bankShown = prog.shards; $('trBank').textContent = prog.shards;
    $('shop').innerHTML = UPS.map((u, i) => { const I = TI[u.k];
      return `<div class="up" data-k="${u.k}" style="--uc:${I.col};--ur:${rgbOf(I.col)};--i:${i}"><div class="uh"><span class="ui">${I.ic}</span><span class="un"><b>${u.n}</b><small>${u.d}</small></span><em class="lv"></em></div><div class="ef"></div><div class="pips">${'<u></u>'.repeat(UP_MAX)}</div><button class="buy"></button></div>`; }).join('');
    updTrain(); show('train');
  }
  $('shop').onclick = async e => {
    const b = e.target.closest('.buy'); if (!b || b.disabled) return;
    const c = b.closest('.up'), u = UPS.find(x => x.k === c.dataset.k), lv = prog.up[u.k] || 0, cost = upCost(u, lv);
    if (lv >= UP_MAX || prog.shards < cost) return;
    prog.shards -= cost; prog.up[u.k] = lv + 1;
    FX.sfx('skill'); retrig(c, 'flash'); trainFx(c, u); tweenBank(prog.shards); updTrain(u.k);
    await persist();
  };
  $('shop').addEventListener('pointermove', e => { const c = e.target.closest('.up'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  async function openRank() {
    show('rank'); $('rankList').innerHTML = '<li>Carregando...</li>';
    const r = await API.call('ranking');
    $('rankList').innerHTML = (r.ranking || []).map(x => `<li>${x.username} — ${fmt(x.best_time)} (${x.best_kills})</li>`).join('') || '<li>Ninguém no palco ainda</li>';
  }
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = openMenu);

  // ---------- configurações: volume/mudo da música e teclas personalizáveis ----------
  let listening = null;
  function renderAudio() {
    const m = FX.isMuted(), v = Settings.music; $('musicVol').value = v; $('musicVolTxt').textContent = v + '%'; $('musicVol').style.setProperty('--v', v + '%');
    $('btnMute').textContent = m ? '🔇 Música desligada — clique para ligar' : '🔊 Música ligada — clique para desligar'; $('btnMute').classList.toggle('off', m); $('settings').classList.toggle('muted', m);
    const sv = Settings.sfx; $('sfxVol').value = sv; $('sfxVolTxt').textContent = sv + '%'; $('sfxVol').style.setProperty('--v', sv + '%');
  }
  // nomes das teclas nos botões de toque, nos textos do menu e no HUD da partida (o HUD lê Settings direto a cada quadro)
  function updKeyHints() {
    const L = a => Settings.label(Settings.primary(a));
    $('dashBtn').title = `Dash (${L('dash')})`; $('skillBtn').title = `Ultimate (${L('ult')})`;
    $('lblSp').textContent = `Especial [${L('sp')}]`; $('lblUlt').textContent = `Ultimate [${L('ult')}]`;
  }
  function renderKeys() {
    updKeyHints();
    $('keyList').innerHTML = Settings.ACTIONS.map(a => `<div class="kRow"><span>${a.n}</span>${[0, 1].map(i => { const on = listening && listening.a === a.id && listening.i === i;
      return `<button class="kBtn${on ? ' listen' : ''}${Settings.binds[a.id][i] ? '' : ' empty'}" data-a="${a.id}" data-i="${i}">${on ? 'Aperte uma tecla…' : Settings.label(Settings.binds[a.id][i])}</button>`; }).join('')}</div>`).join('');
  }
  function openSettings() {
    listening = null; $('keyMsg').textContent = ''; renderAudio(); renderKeys();
    $('accBox').classList.toggle('hidden', !user); $('accDel').disabled = false; $('accMsg').textContent = ''; $('accName').textContent = user || '';   // só contas têm o que excluir
    show('settings');
  }
  // Excluir conta: um único botão apaga a conta no servidor e volta para a tela de login. Convidado não tem conta, então o bloco fica escondido.
  let accBusy = false;
  async function deleteAccount() {
    if (!user || accBusy) return;
    accBusy = true; $('accDel').disabled = true; $('accMsg').textContent = '';
    const r = await API.call('delete_account', {});
    accBusy = false; $('accDel').disabled = false;
    if (!r || !r.ok) { $('accMsg').textContent = (r && r.error) || 'Não foi possível excluir a conta.'; return; }
    const name = user; user = null; prog = API.emptyProgress();                      // user = null antes de tudo: nada mais é salvo para essa conta
    try { ['as_backup_' + name, 'as_seen_' + name, 'as_sel', 'as_map', 'as_inf'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
    applyPrefs(); show('auth'); $('authMsg').textContent = 'Conta "' + name + '" excluída permanentemente.';
  }
  $('accDel').onclick = deleteAccount;
  $('musicVol').oninput = e => { const v = +e.target.value; if (FX.isMuted() && v > 0) FX.setMuted(false); FX.setVolume(v); renderAudio(); };
  $('sfxVol').oninput = e => { FX.setSfxVolume(+e.target.value); renderAudio(); };
  $('sfxVol').onchange = () => FX.sfx('button');         // ao soltar, toca um clique para você ouvir o nível
  $('btnMute').onclick = () => { FX.setMuted(!FX.isMuted()); renderAudio(); };
  $('keyList').onclick = e => { const b = e.target.closest('.kBtn'); if (!b) return; listening = { a: b.dataset.a, i: +b.dataset.i }; $('keyMsg').textContent = 'Aperte a nova tecla (Esc cancela, Backspace limpa).'; renderKeys(); };
  $('keyReset').onclick = () => { Settings.reset(); listening = null; $('keyMsg').textContent = 'Teclas restauradas.'; renderKeys(); };
  addEventListener('keydown', e => {        // captura a próxima tecla (fase de captura: o jogo e os menus não recebem)
    if (!listening) return; e.preventDefault(); e.stopImmediatePropagation();
    const k = e.key.toLowerCase(), { a, i } = listening;
    if (['control', 'alt', 'meta', 'altgraph', 'capslock', 'contextmenu', 'dead', 'unidentified'].includes(k)) return;
    listening = null;
    if (k === 'escape') { $('keyMsg').textContent = ''; }
    else if (k === 'backspace' || k === 'delete') { Settings.clear(a, i); $('keyMsg').textContent = 'Tecla removida.'; }
    else { const r = Settings.rebind(a, i, k); $('keyMsg').textContent = r.err || (r.taken ? `Essa tecla estava em "${r.taken}" e foi trocada.` : 'Tecla salva.'); }
    renderKeys();
  }, true);

  // ---------- login ----------
  async function authenticate(action) {
    const res = await API.call(action, { username: $('user').value, password: $('pass').value });
    if (res.error) { $('authMsg').textContent = res.error; return; }
    user = res.username; seenMem = {}; prog = restoreBackup(res.username, res.progress); applyPrefs(); openPremise();
  }
  $('btnLogin').onclick = () => authenticate('login');
  $('btnReg').onclick = () => authenticate('register');
  $('btnGuest').onclick = () => { user = null; seenMem = {}; prog = fixProg(API.guestLoad()); applyPrefs(); openPremise(); };
  $('btnOut').onclick = async () => { if (user) await API.call('logout'); else { API.guestReset(); prog = API.emptyProgress(); } user = null; applyPrefs(); show('auth'); };
  $('btnChars').onclick = openSelect; $('btnMaps').onclick = openMaps; $('btnTrain').onclick = openTrain; $('btnRank').onclick = openRank;
  $('btnDress').onclick = () => openDress(); $('btnDressBack').onclick = openMenu; $('btnSettings').onclick = () => openSettings(); $('setBack').onclick = openMenu;

  // ---------- partida ----------
  let playTok = 0, testMode = false;
  async function play(test) {
    testMode = silentRoom = test === true; $('pMenu').textContent = testMode ? 'Sair da sala de teste' : 'Menu principal';
    $('pauseHint').textContent = testMode ? 'Sala de teste: o alvo tem vida infinita e nada aqui conta para missões ou progresso.' : 'O ataque é automático. As teclas podem ser mudadas em Configurações.';
    fixSel(); const tok = ++playTok, c = cur(); playing = true;
    Game.stop();                                    // descarta qualquer partida anterior (estado, projéteis, tempo...)
    if (!testMode) { FX.preload(curMap().id); FX.restartStage(curMap().id); }   // a trilha do palco volta para 0:00 (a sala de teste não toca música)
    if (!testMode) markSeen(curMap().id);
    show(null);
    const frames = await Promise.all([0, 1, 2, 3, 4].map(f => loadImg(spr(c, sel.s, f)))), img = frames[0], face = await loadImg(portrait(c)); await loadCuts();
    if (tok !== playTok || !playing) return;        // saiu para o menu enquanto carregava
    Game.start({ up: prog.up, ch: c, img, frames, face, map: testMode ? TEST_MAP : curMap(), test: testMode, inf: infActive(), cut: cutImgs, tarotImg: tarotImgs, found: prog.combos, tarot: prog.tarot, onEnd: end, onLevel: levelUi,
      onEvt: missionEvt,                                                                           // missões: kill / dash / especial / chefão
      onTarot: () => persist(),                                                                     // carta desbloqueada/evoluída: salva na hora
      onFound: id => { prog.combos[id] = prog.combos[id] || { uses: 0 }; persist(); },        // sinergia nova: salva na hora
      onBoss: id => { prog.bosses[id] = (prog.bosses[id] || 0) + 1; persist(); } });             // chefe derrotado: salva na hora
  }

  // ---------- recortes dos personagens usados nas sinergias ----------
  const cutImgs = {}, tarotImgs = {};
  const loadCuts = () => Promise.all([...CHARS.filter(c => !cutImgs[c.id]).map(async c => { cutImgs[c.id] = await loadImg(cutSrc(c.id)); }), ...CHARS.filter(c => !tarotImgs[c.id]).map(async c => { tarotImgs[c.id] = await loadImg(tarotSrc(c.id)); })]);
  const foundCount = () => COMBO_IDS.filter(id => prog.combos[id]).length;
  const tarotCount = () => TAROT_IDS.filter(id => prog.tarot[id] && prog.tarot[id].u).length;

  // ---------- tela de Sinergias (5 duplas; a maioria começa escondida) ----------
  function renderCodex() {
    $('cdxCount').textContent = `${foundCount()} / ${COMBO_IDS.length} sinergias descobertas`;
    $('cdxGrid').innerHTML = COMBO_IDS.map((id, i) => {
      const c = COMBOS[id], A = CHARS.find(x => x.id === c.a), B = CHARS.find(x => x.id === c.b), f = prog.combos[id], R = RARITY[c.rar], st = f ? 'found' : c.hid ? 'hid' : 'known';
      const body = st === 'hid' ? `<small>SINERGIA OCULTA</small><strong>? ? ?</strong><p>Continue jogando com ${A.name} ou ${B.name} para descobrir.</p>`
        : `<small style="color:${R.col}">✦ ${R.n}${st === 'known' ? ' · AINDA NÃO REALIZADA' : ''}</small><strong>${c.name}</strong><p class="th">${c.theme}</p>
           <p><b>Arma — ${c.w.n}:</b> ${c.w.d}</p><p><b>Ultimate — ${c.u.n}:</b> ${c.u.d}</p>
           <p class="px"><b style="color:${A.col}">${A.name}</b> + <b style="color:${B.col}">${B.name}</b></p>${f ? `<p class="us">Usada ${f.uses || 0}×</p>` : ''}`;
      return `<div class="cx pair ${st}" style="--rc:${st === 'hid' ? '#4a4f8a' : R.col};--pc:${A.col};--i:${i}"><div class="pic"><img class="pa" src="${cutSrc(c.a)}" alt=""><img class="pb" src="${cutSrc(c.b)}" alt=""></div><div class="tx">${body}</div></div>`; }).join('');
  }
  const openCodex = () => { renderCodex(); show('codex'); };
  $('cdxBack').onclick = openDress; $('btnCodex').onclick = openCodex;

  // ---------- tela de Cartas de Tarô ----------
  let trI = 0;
  function renderTarot() {
    renderTarotGrid(); renderTarotDetail();
  }
  function renderTarotGrid() {
    $('trCount').textContent = `${tarotCount()} / ${TAROT_IDS.length} cartas desbloqueadas`;
    $('trGrid').innerHTML = CHARS.map((c, i) => {
      const T = TAROT[c.id], r = prog.tarot[c.id] || { p: 0, u: 0, t: 0 }, pr = Math.min(100, r.p / T.goal * 100);
      return `<button class="tc ${r.u ? 'on' : 'lock'} ${i === trI ? 'sel' : ''}" data-i="${i}" style="--cc:${c.col};--i:${i}"><div class="art"><img src="${tarotSrc(c.id)}" alt="${T.n}"></div>
        <div class="tl"><b>${T.n}</b><small>${c.name}</small>${r.u ? `<span class="pips">${[1, 2, 3].map(n => `<i class="${n <= (r.t || 0) ? 'on' : ''}"></i>`).join('')}</span>` : `<span class="prog"><i style="width:${pr}%"></i></span><em>${Math.floor(r.p)} / ${T.goal} ${T.unit}</em>`}</div></button>`; }).join('');
  }
  function renderTarotDetail() {
    const c = CHARS[trI], T = TAROT[c.id], r = prog.tarot[c.id] || { p: 0, u: 0, t: 0 };
    $('trDetail').style.setProperty('--cc', c.col);
    $('trDetail').innerHTML = `<h3>${T.n} <span>${T.num} · ${c.name}</span></h3><p class="unl ${r.u ? 'ok' : ''}">${r.u ? '✔ Desbloqueada' : 'Como desbloquear: ' + T.hint + ` (${Math.floor(r.p)}/${T.goal})`}</p>
      <div class="tiers">${T.t.map((x, n) => `<div class="tier ${(r.t || 0) > n ? 'got' : ''} ${r.u ? '' : 'dim'}"><i>${n + 1}</i><div><b>${x.n}</b> <small>${x.k} · a partir do nv ${x.lv}</small><p>${x.d}</p></div></div>`).join('')}</div>`;
  }
  const openTarot = () => { renderTarot(); show('tarot'); };
  const selTarot = i => { trI = (i + CHARS.length) % CHARS.length; $('trGrid').querySelectorAll('.tc').forEach((b, k) => b.classList.toggle('sel', k === trI)); renderTarotDetail(); };
  $('trGrid').onclick = e => { const b = e.target.closest('.tc'); if (b && +b.dataset.i !== trI) selTarot(+b.dataset.i); };
  $('trBack').onclick = openDress; $('btnTarot').onclick = openTarot;

  // ---------- missões: progresso, aviso ao completar e tela ----------
  const mState = m => prog.missions[m.id] || { p: 0, f: 0, d: 0 };
  const missionsDone = () => MISSIONS.filter(m => mState(m).d).length;
  const BOSS_MS = MISSIONS.filter(m => m.t === 'boss'), bossMsDone = () => BOSS_MS.filter(m => mState(m).d).length;
  const infOpen = () => bossMsDone() === BOSS_MS.length;                       // derrotou os 3 chefões de todos os palcos
  const infActive = () => infOn && infOpen() && !testMode;
  let infNew = false;
  function updInf() {
    const b = $('infBtn'); if (!b) return; const ok = infOpen();
    b.disabled = !ok; b.classList.toggle('on', ok && infOn);
    b.textContent = ok ? `∞ Modo Infinito: ${infOn ? 'LIGADO' : 'desligado'}` : `🔒 Modo Infinito (${bossMsDone()}/${BOSS_MS.length} palcos)`;
    b.title = ok ? 'Sem fim: os chefes continuam vindo, cada vez mais fortes.' : 'Derrote os 3 chefões de todos os palcos para liberar.';
  }
  const dressMapTxt = () => 'Palco: ' + curMap().name + (infActive() ? '  ·  ∞ INFINITO' : '');
  const toastQ = [];
  function toast(m) {
    toastQ.push(m); if (toastQ.length > 1) return; const run = () => {
      const q = toastQ[0]; if (!q) return; const el = document.createElement('div'); el.className = 'toast';
      el.innerHTML = `<i>★</i><div><small>${q.label || 'MISSÃO CUMPRIDA'}</small><strong>${q.name}</strong><span>${q.desc.replace(/ \(vale somar.*\)\.$/, '.')}</span></div>`;
      $('toasts').appendChild(el); FX.sfx('skill'); setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); toastQ.shift(); run(); }, 450); }, 4200);
    }; run();
  }
  // chamado pelo motor do jogo a cada kill / dash / especial / chefão derrotado
  function missionEvt(type, d) {
    for (const m of MISSIONS) {
      if (m.t !== type || (m.map && m.map !== d.map) || (m.ch && m.ch !== d.ch)) continue;
      const r = prog.missions[m.id] || (prog.missions[m.id] = { p: 0, f: 0, d: 0 }); if (r.d) continue;
      if (type === 'boss') { const bit = 1 << (d.idx < 0 ? 0 : d.idx); if (r.f & bit) continue; r.f |= bit; r.p = popcnt(r.f); } else r.p++;
      if (r.p >= m.goal) { r.p = m.goal; r.d = 1; toast(m); if (m.t === 'boss' && infOpen()) { infNew = true; toast({ label: 'MODO INFINITO', name: 'Modo Infinito desbloqueado', desc: 'Você derrotou os 3 chefões de todos os palcos! Ligue em Palcos e jogue sem limite.' }); }
      persist(); }
    }
  }
  function renderMissions() {
    $('msCount').textContent = `${missionsDone()} / ${MISSIONS.length} concluídas`;
    const nm = id => (MAPS.find(x => x.id === id) || {}).name || id, cn = id => (CHARS.find(x => x.id === id) || {}).name || id;
    $('msList').innerHTML = MISSIONS.map((m, i) => {
      const r = mState(m), k = Math.min(1, r.p / m.goal), tag = m.t === 'boss' ? nm(m.map) : m.t === 'kill' ? `${cn(m.ch)} · ${nm(m.map)}` : cn(m.ch), col = m.map ? (MAPS.find(x => x.id === m.map) || {}).col : (CHARS.find(x => x.id === m.ch) || {}).col;
      const extra = m.t === 'boss' ? `<span class="bn">${[0, 1, 2].map(n => `<b class="${r.f & (1 << n) ? 'on' : ''}">${r.f & (1 << n) ? '✔' : '○'} ${(BOSSES[m.map][n] || {}).name || ''}</b>`).join('')}</span>` : '';
      return `<div class="ms ${r.d ? 'done' : ''}" style="--mc:${col || '#3ef0ff'};--i:${i}"><div class="mi">${r.d ? '✔' : String(i + 1).padStart(2, '0')}</div><div class="mt"><small>${tag}</small><strong>${m.name}</strong><p>${m.desc}</p>${extra}
        <div class="mbar"><i style="width:${k * 100}%"></i></div></div><div class="mn">${r.d ? 'COMPLETA' : `${r.p} / ${m.goal}`}</div></div>`; }).join('');
  }
  const openMissions = () => { renderMissions(); show('missions'); };
  $('msBack').onclick = openMenu; $('btnMissions').onclick = openMissions;

  // ---------- tela de morte única de cada personagem ----------
  const SLICES = {
    split: ['polygon(0 0,54% 0,46% 100%,0 100%)', 'polygon(54% 0,100% 0,100% 100%,46% 100%)'],
    shatter: ['polygon(0 0,50% 0,30% 100%,0 100%)', 'polygon(50% 0,100% 0,100% 45%,70% 100%,30% 100%)', 'polygon(100% 45%,100% 100%,70% 100%)']
  };
  function deathScreen(c, src) {
    const d = c.death, box = $('overImgs'), fx = $('deathFx'), ov = $('over');
    ov.className = 'panel ov d-' + c.id; fx.className = 'd-' + c.id + ' dfx-' + d.mode;
    ov.style.setProperty('--dc', d.c1); fx.style.setProperty('--dc', d.c1);
    box.className = 'fx-' + d.fx;
    const sl = SLICES[d.fx];
    box.innerHTML = sl ? `<img src="${src}" alt="" class="sp">` + sl.map((cp, i) => `<img src="${src}" alt="" class="abs s${i}" style="clip-path:${cp}">`).join('') : `<img src="${src}" alt="">`;
    const t = $('overTitle'); t.textContent = d.title; t.dataset.t = d.title; $('overLine').textContent = d.line;
    const R = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
    let h = '';
    if (d.mode === 'slash') for (let i = 0; i < 9; i++) h += `<b style="--y:${R(5, 95)};--r:${R(-35, 35)};--w:${R(0, 2.4)}"></b>`;
    else if (d.mode === 'glitch') for (let i = 0; i < 12; i++) h += `<u style="--y:${R(0, 98)};--s:${R(3, 26)};--w:${R(0, 1.6)}"></u>`;
    else if (d.mode === 'ring') for (let i = 0; i < 4; i++) h += `<s style="--w:${R(0, 1.8)}"></s>`;
    else for (let i = 0; i < 26; i++) h += `<i style="--x:${R(0, 100)};--d:${R(4, 8)};--s:${R(14, 34)};--w:${R(0, 8)}">${d.g}</i>`;
    fx.innerHTML = h;
  }
  async function end(r) {
    playing = false;
    const rec = r.t > prog.best_time;
    for (const id in (r.cuse || {})) { prog.combos[id] = prog.combos[id] || { uses: 0 }; prog.combos[id].uses = (prog.combos[id].uses || 0) + r.cuse[id]; }
    const cc = cur(), kBefore = charKills(cc.id), cs = prog.chars[cc.id] || (prog.chars[cc.id] = { runs: 0, kills: 0, time: 0 });
    cs.runs++; cs.kills += r.kills; cs.time += r.t;
    cc.skins.forEach((nm, k) => { if (k && kBefore < SKIN_KILLS[k] && cs.kills >= SKIN_KILLS[k]) toast({ label: 'SKIN DESBLOQUEADA', name: nm, desc: `${cc.name} — ${cs.kills} abates no total. Escolha em Camarim › Personagens.` }); });
    { const a0 = storyOpen(cc.id, kBefore), a1 = storyOpen(cc.id, cs.kills); if (a1 > a0) toast({ label: 'HISTÓRIA DESBLOQUEADA', name: `${cc.name} — trecho ${a1} de ${STORY_DATA[cc.id].paras.length}`, desc: 'Camarim › Personagens › Ver história.' }); }
    prog.shards += r.shards; prog.runs++; prog.best_time = Math.max(prog.best_time, r.t); prog.best_kills = Math.max(prog.best_kills, r.kills);
    await persist();
    if (r.win) { victoryScreen(r, rec); return; }
    deathScreen(cc, sprHD(cur(), sel.s));
    $('overTxt').textContent = `${r.inf ? '∞ ' : ''}${curMap().name} • Sobreviveu ${fmt(r.t)} • ${r.kills} aliens • nível ${r.lv} • +${r.shards} notas${r.bosses ? ` • ${r.bosses} chefe${r.bosses > 1 ? 's' : ''} derrotado${r.bosses > 1 ? 's' : ''}` : ''}`;
    $('overRec').textContent = rec ? '★ Novo recorde de tempo!' : '';
    show('over', () => $('deathFx').classList.remove('hidden'));
  }
  // ---------- tela de vitória ----------
  function victoryScreen(r, rec) {
    const c = cur(), m = curMap(), v = $('victory'), fx = $('vicFx');
    v.style.setProperty('--vc', c.col || '#ffd23f'); fx.style.setProperty('--vc', c.col || '#ffd23f');
    $('vicImg').src = sprHD(c, sel.s);
    $('vicLine').textContent = `${c.name} derrotou os 3 chefões de ${m.name}.`;
    $('vicBoss').innerHTML = m.bosses.map(b => `<span style="--bc:${b.col}">◆ ${b.name}</span>`).join('');
    $('vicTxt').textContent = `${m.name} • ${fmt(r.t)} • ${r.kills} aliens • nível ${r.lv} • +${r.shards} notas (com bônus de vitória)`;
    $('vicRec').textContent = rec ? '★ Novo recorde de tempo!' : '';
    $('vicUnlock').innerHTML = infNew ? '∞ <b>Modo Infinito desbloqueado!</b><br>Você derrotou os 3 chefões de todos os palcos. Ligue-o em Palcos e jogue sem limite.' : '';
    $('btnVInf').classList.toggle('hidden', !infOpen()); infNew = false;
    const R = (a, b) => (a + Math.random() * (b - a)).toFixed(2); let h = '';
    for (let i = 0; i < 34; i++) h += `<i style="--x:${R(0, 100)};--d:${R(4, 9)};--s:${R(12, 30)};--w:${R(0, 7)};--h:${i % 3 ? 'var(--vc)' : i % 2 ? '#ffd23f' : '#fff'}">${i % 4 ? '✦' : '♪'}</i>`;
    fx.innerHTML = h;
    show('victory', () => fx.classList.remove('hidden'));
  }
  $('btnVAgain').onclick = () => play(); $('btnVMenu').onclick = openMenu;
  $('btnVInf').onclick = () => { infOn = true; saveInf(); play(); };
  const UPK = { weap: { n: 'ARMA', c: '#ff2e88' }, atk: { n: 'OFENSIVA', c: '#ff7a3c' }, def: { n: 'DEFESA', c: '#46e08a' }, util: { n: 'UTILIDADE', c: '#3ef0ff' }, ex: { n: 'EXCLUSIVA', c: '#ffd23f' } };
  const UPC = { mic: 'weap', wave: 'weap', orbit: 'weap', dmg: 'atk', atk: 'atk', crit: 'atk', area: 'atk', rng: 'atk', vamp: 'atk', hp: 'def', arm: 'def', reg: 'def', thorn: 'def', shd: 'def', heal: 'def', spd: 'util', mag: 'util', xpg: 'util', dshc: 'util', cdr: 'util', luck: 'util' };
  const UPI = { mic: '🎤', wave: '🔊', orbit: '🔦', spd: '👟', hp: '❤️', mag: '🧲', dmg: '💥', atk: '⚡', crit: '🎯', arm: '🛡️', reg: '💚', xpg: '🎼', dshc: '💨', cdr: '⏳', vamp: '🩸', thorn: '🌵', area: '📡', luck: '🍀', rng: '🔭', shd: '🫧', heal: '🌹' };
  function levelUi(opts, pick) {
    $('choices').innerHTML = '';
    opts.forEach((o, idx) => {
      const b = document.createElement('button');
      if (o.card) {
        const T = TAROT[o.card.cid], c = CHARS.find(x => x.id === o.card.cid); b.className = 'tcd'; b.style.setProperty('--cc', c.col);
        b.innerHTML = `<i class="ctr"><img src="${tarotSrc(o.card.cid)}" alt=""></i><div><small>♠ CARTA · ${T.n.toUpperCase()} · NÍVEL ${o.card.tier} · ${o.card.k.toUpperCase()}</small><strong>${o.card.n}</strong><span>${o.card.d}</span></div>`;
      } else if (o.combo) {
        const c = o.combo, R = RARITY[c.rar], P = CHARS.find(x => x.id === o.partner);
        b.className = 'cmb' + (o.seen ? '' : ' hid'); b.style.setProperty('--rc', R.col); b.style.setProperty('--pc', P.col);
        b.innerHTML = `<i class="cpt"><img src="${cutSrc(P.id)}" alt=""></i><div><small>✦ SINERGIA ${R.n}${o.replace ? ' · troca a atual' : ''}</small><strong>${o.seen ? c.name : '??? ??? ???'}</strong>
          <span>${o.seen ? `<b>Arma:</b> ${c.w.n} · <b>Ultimate:</b> ${c.u.n} — com ${P.name}` : 'Um poder desconhecido ecoa nos bastidores. Escolha para descobrir quem canta com você.'}</span></div>`;
      } else {       // melhoria comum: cartão com ícone, categoria, nível em pontos e descrição
        const K = o.ex ? UPK.ex : (UPK[UPC[o.id]] || UPK.util), mx = ['mic', 'wave', 'orbit'].includes(o.id) ? 6 : 5;
        b.className = 'upg'; b.style.setProperty('--uc', K.c);
        const pips = o.lv !== undefined ? `<em class="pips">${Array.from({ length: mx }, (_, j) => `<i class="${j < o.lv ? 'on' : j === o.lv ? 'nx' : ''}"></i>`).join('')}<b>NV ${o.lv} → ${o.lv + 1}</b></em>` : `<em class="pips"><b>${o.id === 'heal' ? 'USO ÚNICO' : 'ACUMULA'}</b></em>`;
        b.innerHTML = `<i class="uic">${UPI[o.id] || '★'}</i><small class="uk">${o.ex ? '★ ' : ''}${K.n}</small><strong>${o.name}</strong>${pips}<span class="ud">${o.desc}</span>`;
      }
      b.insertAdjacentHTML('afterbegin', `<span class="kn">${idx + 1}</span>`); b.style.setProperty('--i', idx);
      b.onclick = () => { FX.sfx('skill'); $('levelup').classList.add('hidden'); document.body.classList.remove('lvopen'); pick(o.id); };
      $('choices').appendChild(b);
    });
    $('levelup').classList.remove('hidden'); document.body.classList.add('lvopen');   // mostra o cursor enquanto escolhe a carta
  }
  $('btnPlay').onclick = () => play(); $('btnAgain').onclick = () => play(); $('btnToMenu').onclick = openMenu;
  $('skillBtn').addEventListener('pointerdown', e => { e.stopPropagation(); Game.skill(); });
  $('spBtn').addEventListener('pointerdown', e => { e.stopPropagation(); Game.special(); });
  $('dashBtn').addEventListener('pointerdown', e => { e.stopPropagation(); Game.dash(); });

  // ---------- pause ----------
  function togglePause() {
    if (!playing || !$('levelup').classList.contains('hidden')) return;
    if ($('pause').classList.contains('hidden')) { Game.pause(); show('pause'); } else { Game.resume(); show(null); }
  }
  $('btnPause').onclick = togglePause; $('pResume').onclick = togglePause;
  $('pRestart').onclick = () => { Game.stop(); play(testMode); };
  const cqOpen = () => !$('confirmQuit').classList.contains('hidden');
  const cqHide = () => { $('confirmQuit').classList.add('hidden'); };
  $('pMenu').onclick = () => { if (testMode) { playTok++; Game.stop(); playing = false; testMode = silentRoom = false; openSelect(); } else { $('confirmQuit').classList.remove('hidden'); $('cqStay').focus(); } };       // pede confirmação: a partida em andamento será perdida
  $('cqStay').onclick = cqHide;
  $('cqLeave').onclick = () => { cqHide(); openMenu(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && $('pause').classList.contains('hidden') && $('levelup').classList.contains('hidden')) togglePause(); });

  // ---------- teclado ----------
  addEventListener('keydown', e => {
    const k = e.key, kl = k.toLowerCase(), typing = /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '') && e.target.type !== 'range';
    if (Settings.is('mute', kl) && !typing) { FX.toggleMute(); if (!$('settings').classList.contains('hidden')) renderAudio(); return; }   // tecla de som (não vale ao digitar no login)
    if (cqOpen()) { if (k === 'Escape') cqHide(); return; }       // aviso de saída aberto: Esc volta para a pausa
    if (playing && (k === 'Escape' || Settings.is('pause', kl))) return togglePause();
    if (!$('settings').classList.contains('hidden')) { if (k === 'Escape') openMenu(); return; }
    if (!$('dress').classList.contains('hidden')) { if (k === 'Escape') openMenu(); return; }
    if (playing && !$('levelup').classList.contains('hidden') && k >= '1' && k <= '3') { const b = $('choices').children[+k - 1]; if (b) b.click(); return; }
    if (!$('missions').classList.contains('hidden')) { if (k === 'Escape') openMenu(); return; }
    if (!$('train').classList.contains('hidden')) { if (k === 'Escape') openMenu(); return; }
    if (!$('story').classList.contains('hidden')) { if (k === 'Escape') openSelect(); else if (k === 'ArrowRight') pickStory(stI + 1); else if (k === 'ArrowLeft') pickStory(stI < 0 ? 0 : stI - 1); return; }
    if (!$('codex').classList.contains('hidden')) {
      if (k === 'Escape') openDress();
      return;
    }
    if (!$('tarot').classList.contains('hidden')) {
      if (k === 'ArrowRight') selTarot(trI + 1); else if (k === 'ArrowLeft') selTarot(trI - 1); else if (k === 'Escape') openDress();
      return;
    }
    if (!$('select').classList.contains('hidden')) {
      if (k === 'ArrowRight') pickChar(sel.c + 1); else if (k === 'ArrowLeft') pickChar(sel.c - 1);
      else if (k === 'ArrowDown') stepSkin(1); else if (k === 'ArrowUp') stepSkin(-1);
      else if (k === 'Enter') $('selOk').click(); else if (k === 'Escape') $('selBack').click();
    } else if (!$('maps').classList.contains('hidden')) {
      if (k === 'ArrowRight' || k === 'ArrowDown') stepMap(1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') stepMap(-1);
      else if (k === 'Enter') $('mapOk').click(); else if (k === 'Escape') $('mapBack').click();
    }
  });

  // ---------- cursor com brilho ----------
  let lastSpark = 0;
  addEventListener('pointermove', e => {
    if (curId === null) return;
    const n = performance.now(); if (n - lastSpark < 45) return; lastSpark = n;
    const s = document.createElement('i'); s.className = 'spark' + (Math.random() < .5 ? ' p' : '');
    s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; document.body.appendChild(s); setTimeout(() => s.remove(), 700);
  });

  API.call('me').then(r => { if (r.username) { user = r.username; seenMem = {}; prog = restoreBackup(r.username, r.progress); applyPrefs(); openMenu(); } else show('auth'); });
})();
