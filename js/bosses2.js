// Comportamento dos chefões do bestiário (v36): 3 por palco nos palcos Black Sorrow, Ruler of My Heart, Cure, Blink Gone, Karma e Unknown.
// Carregado depois de bosses.js. BossKit2(kit) acrescenta ao kit existente:
//   (o desenho de cada um fica em js/bossart.js)
//   kit.ai[id](e, dt)                      → ataques; devolve o multiplicador de movimento (1 = persegue, 0 = parado, <0 = recua)
// A fase (1, 2, 3) vem da vida: abaixo de 66% é a 2ª e abaixo de 33% é a 3ª; os ataques crescem a cada fase.
const BossKit2 = KIT => {
  const { draw, ai, T: X } = KIT, G = X.G;
  const { ctx, TAU, hyp, rnd, ang2, S } = G;
  const { shot, around, shake, zline, warnBox, sector, riftLine, converge, rainDown, spokes, chainBolt, relay, sats, well, portals, wall, spinBeams, boom, pillarRows, lockOn, callout, K, wrapAI, alive } = X;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, floor = Math.floor;

  // ---------------- ferramentas locais ----------------

  // investida em linha reta com aviso: startDash prepara e dashStep (chamado a cada quadro) executa
  const startDash = (e, c, a, warn, dur, v, trail, after) => { c.k.dh = { t: 0, a, w: warn, d: dur, v, trail, after }; warnBox(e, a, v * dur + 60, e.r * 1.5, warn); };
  const dashStep = (e, c, dt) => { const D = c.k.dh; if (!D) return false; D.t += dt;
    if (D.t < D.w) return true;
    if (D.t < D.w + D.d) { e.x += cos(D.a) * D.v * dt; e.y += sin(D.a) * D.v * dt; if (D.trail) D.trail(); return true; }
    c.k.dh = null; if (D.after) D.after(); return false; };
  // sumiço: some, reaparece perto de você (k.cloak vai a 1 enquanto está sumido e o desenho usa isso)
  const blinkAway = (e, c, d0, d1, after) => { c.k.vn = { t: .4, d0, d1, after }; };
  const blinkStep = (e, c, dt) => { const v = c.k.vn; if (!v) return false; v.t -= dt; c.k.cloak = 1; if (v.t > 0) return true; c.k.vn = null;
    G.burst(e.x, e.y, e.col, 14, 200, .4, 3); const [x, y] = around(c.p, v.d0, v.d1); e.x = x; e.y = y; G.burst(x, y, e.col, 14, 200, .4, 3); if (v.after) v.after(); return false; };
  const wrap = (id, fn, minions) => wrapAI(id, (e, dt, c) => { c.k.cloak = max(0, (c.k.cloak || 0) - dt * 2); if (dashStep(e, c, dt)) return 0; if (blinkStep(e, c, dt)) return 0; return fn(e, dt, c); }, minions);
  const fan = (e, a, n, spread, v, dmg, col, r = 6, life = 4.5) => { for (let i = 0; i < n; i++) shot(e.x, e.y, a + (i - (n - 1) / 2) * spread, v, dmg, col, r, life); };
  const P3 = (phz, a, b, c) => [a, b, c][phz - 1];
  const far = (e, p, d) => hyp(e.x - p.x, e.y - p.y) > d;
  const ringLater = (e, delay, n, v, dmg, col) => G.later(delay, () => { if (alive(e)) G.ering(e.x, e.y, n, v, dmg, col, rnd(0, TAU)); });

  // ======================================================================
  //   1. BLACK SORROW
  // ======================================================================
  // Nêmesis, o Coração do Vazio: gigante negro, núcleo azul no peito (vermelho na fase 2), asas de estilhaços, dois olhos brancos e nenhuma boca
  wrap('bs_nemesis', (e, dt, c) => { const { p, phz, k } = c, hot = phz >= 2 ? '#ff3b3b' : '#4fb8ff';
    if (c.tk('pulse', 3.3)) { k.a0 = (k.a0 || 0) + .31; G.ering(e.x, e.y, P3(phz, 12, 16, 20), 190, 11, hot, k.a0); }
    if (c.tk('wings', 7.5, 4)) fan(e, ang2(e, p), P3(phz, 5, 7, 9), .2, 240, 10, '#7fd6ff');
    if (c.tk('well', 11, 6)) { callout('PUXÃO DO VAZIO', '#4fb8ff'); well(p.x, p.y, 280, 1.7, 80, '#4fb8ff', 26); }
    if (phz >= 2 && c.tk('implode', 9, 5)) converge(p.x, p.y, 330, 22, 150, 11, '#ff3b3b', rnd(0, TAU), .45);
    return .6; });

  // Astra, a Última Estrela: entidade de luz azul e poeira estelar, cabelos flutuando, vestido de constelações e auréola de estrelas
  wrap('bs_astra', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('stars', 3.2)) rainDown(p, P3(phz, 6, 9, 12), 200, 9, '#cfe8ff', 6, 45);
    if (c.tk('constel', 8.5, 4)) { callout('CONSTELAÇÃO', '#9fd0ff'); relay(p, phz >= 2 ? 6 : 5, 280, '#9fd0ff', 1.1); }
    if (c.tk('halo', 10, 6)) sats(e, P3(phz, 4, 5, 6), 130, 1.3, '#9fd0ff', 10);
    if (phz >= 3 && c.tk('nova', 11, 6)) { callout('SUPERNOVA', '#ffffff'); spokes(e.x, e.y, 8, rnd(0, TAU), 520, 62, 34, .9, .08, 18, '#ffffff'); }
    if (c.tk('comet', 6.5, 3)) G.beamAttack(e.x, e.y, ang2(e, p), 1, '#9fd0ff', 34, 20);
    return .5; });

  // O Último Espectro: manto preto rasgado, rosto pálido de boca costurada, braços de sombra e cópias translúcidas
  wrap('bs_espectro', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('hands', 3.2)) { const a = ang2(e, p), n = P3(phz, 3, 4, 5); for (let i = 0; i < n; i++) G.eshotH(e.x, e.y, a + (i - (n - 1) / 2) * .5, 150, 10, '#9a8cff', 7, 5, 1.0); }
    if (c.tk('veil', 6.5, 3)) for (let i = 0; i < P3(phz, 3, 4, 5); i++) { const [x, y] = i ? around(p, 40, 200) : [p.x, p.y]; G.tzone(x, y, 58, 1, 22, col); }
    if (phz >= 2 && c.tk('echo', 8.5, 5)) { callout('CÓPIAS', col); portals(p, 3, 280, 3, .3, 220, 10, '#9a8cff', .9); }
    if (c.tk('vanish', 9, 5)) { blinkAway(e, c, 230, 320, () => G.ering(e.x, e.y, 10, 170, 10, col, rnd(0, 6))); return 0; }
    return .8; });

  // ======================================================================
  //   2. RULER OF MY HEART
  // ======================================================================
  // Imperador Veyron: pálido, cabelos prateados, coroa de rubis, armadura branca e dourada, espada; na fase 2 a armadura racha e vaza energia roxa
  wrap('ru_veyron', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('slash', 4.2, 2.5)) { sector(e, ang2(e, p), .75, 240, .85, 30, '#ffd86a'); if (phz >= 2) G.later(.55, () => { if (alive(e)) sector(e, ang2(e, S().p), .75, 240, .7, 30, '#b04bff'); }); }
    if (c.tk('charge', 8.5, 5) && far(e, p, 200)) { startDash(e, c, ang2(e, p), .8, .5, 640, null, () => { G.shockRing(e.x, e.y, col, e.r * .9); G.ering(e.x, e.y, 10, 180, 11, '#ffd86a', rnd(0, 6)); }); return 0; }
    if (c.tk('decree', 9, 4)) { callout('DECRETO', '#ffd86a'); wall(p, rnd(0, TAU), 7, floor(rnd(-3, 4)), 1, 60, 220, 10, '#ffd86a'); }
    if (phz >= 2 && c.tk('rupture', 9, 6)) { callout('RUPTURA', '#b04bff'); riftLine(p.x, p.y, rnd(0, PI), 60, 1.0, 30, '#b04bff'); }
    return 1; });

  // Madame Marionete: mulher alta e magra, vestido vinho e dourado, rosto de porcelana, dedos compridos e marionetes presas por fios
  wrap('ru_madame', (e, dt, c) => { const { p, phz, k, col } = c;
    if (c.tk('strings', 6, 3)) { callout('FIOS', '#ffd86a'); for (let i = 0; i < P3(phz, 3, 4, 5); i++) { const [x, y] = around(p, 260, 340); zline(x, y, p.x + rnd(-20, 20), p.y + rnd(-20, 20), 55, 26, .9 + i * .2, .05, 18, '#ffd86a'); } }
    if (c.tk('puppets', 12, 6)) for (let i = 0; i < P3(phz, 2, 3, 4); i++) G.minion('charger', e.x + rnd(-110, 110), e.y + rnd(-110, 110));
    if (c.tk('waltz', 3.6)) { k.a0 = (k.a0 || 0) + .5; G.ering(e.x, e.y, 10, 160, 10, '#ff5a6a', k.a0); }
    if (phz >= 3 && c.tk('snip', 7, 4)) { const a = ang2(e, p); sector(e, a - .5, .5, 260, .8, 28, col); sector(e, a + .5, .5, 260, .8, 28, col); }
    return .8; });

  // O Ídolo Perfeito: andrógino de cabelos prateados, sorriso artificial, traje branco com luzes douradas; o rosto se divide em imagens holográficas
  wrap('ru_idolo', (e, dt, c) => { const { p, phz, k } = c;
    if (c.tk('spot', 4.5)) pillarRows(p, P3(phz, 4, 5, 6), '#fff3c4', .9);
    if (c.tk('encore', 9, 5)) { callout('BIS!', '#ffd86a'); portals(p, P3(phz, 3, 4, 5), 260, 3, .28, 230, 10, '#ffd86a', .9); }
    if (c.tk('pose', 6, 3)) { k.a0 = (k.a0 || 0) + .35; G.ering(e.x, e.y, 16, 175, 10, '#ffd86a', k.a0); }
    if (phz >= 3 && c.tk('flash', 10, 6)) { c.s.fl = { col: '#ffffff', t: .35, max: .35 }; for (let i = 0; i < 5; i++) { const [x, y] = around(p, 30, 250); G.tzone(x, y, 58, .9 + i * .05, 22, '#ffffff', true); } }
    return .9; });

  // ======================================================================
  //   3. CURE
  // ======================================================================
  // Doutor Malachi: muito alto, jaleco comprido manchado, máscara cirúrgica metálica, quatro braços mecânicos com bisturis; na fase 2 a coluna se abre
  wrap('cu_malachi', (e, dt, c) => { const { p, phz } = c;
    if (c.tk('scalpels', 2.6)) fan(e, ang2(e, p), P3(phz, 5, 7, 9), .13, 300, 10, '#dfe6ee', 5, 3);
    if (c.tk('surgery', 7, 4)) { callout('INCISÃO', '#7fd6ee'); const a = rnd(0, PI); riftLine(p.x, p.y, a, 46, 1.0, 28, '#7fd6ee'); riftLine(p.x, p.y, a + PI / 2, 46, 1.0, 28, '#7fd6ee'); }
    if (c.tk('syringes', 8, 5)) rainDown(p, P3(phz, 5, 7, 9), 210, 9, '#6fe0f0', 6, 0, 1.1);
    if (phz >= 2 && c.tk('spinal', 10, 6)) spinBeams(e, 3, 26, 1.0, 2.4, .9, 18, '#7fd6ee');
    return .6; });

  // Paciente Zero: enorme e assimétrico, um braço gigante, pele cinza rachada em azul, vários olhos pequenos, tentáculos nas costas
  wrap('cu_zero', (e, dt, c) => { const { p, phz, k, col } = c;
    if (c.tk('smash', 7, 3.5) && far(e, p, 180)) { callout('ESMAGAR', col); startDash(e, c, ang2(e, p), .7, .45, 620, null, () => { k.dashAt = S().t; G.shockRing(e.x, e.y, col, e.r); G.ering(e.x, e.y, 12, 180, 11, col, rnd(0, 6)); }); return 0; }
    if (c.tk('tentacles', 5)) { const a = ang2(e, p), n = P3(phz, 3, 4, 5); for (let i = 0; i < n; i++) chainBolt(e, a + (i - (n - 1) / 2) * .5, 520, '#6aa7ff'); }
    if (c.tk('spores', 9, 5)) boom(e.x, e.y, P3(phz, 8, 10, 12), 190, 10, '#6aa7ff', 7, 1.1, 1.2);
    if (c.tk('infect', 12, 6)) for (let i = 0; i < P3(phz, 3, 4, 5); i++) G.minion('swarm', e.x + rnd(-120, 120), e.y + rnd(-120, 120));
    return .9; });

  // Coração Artificial: coração biológico num recipiente de vidro, cabos metálicos, costelas mecânicas; o vidro racha conforme perde vida
  wrap('cu_coracao', (e, dt, c) => { const { p, phz, k, col } = c;
    if (c.tk('beat', 3.4)) { callout('BATIMENTO', '#ff4a5a'); k.bt = S().t; G.ering(e.x, e.y, 16, 170, 11, '#ff4a5a', rnd(0, 6)); G.later(.3, () => { if (alive(e)) { k.bt = S().t; G.ering(e.x, e.y, 16, 170, 11, '#ff4a5a', rnd(0, 6)); shake(.2); } }); }
    if (c.tk('drip', 4.5, 2)) for (let i = 0; i < P3(phz, 3, 4, 5); i++) { const [x, y] = i ? around(p, 40, 200) : [p.x, p.y]; G.tzone(x, y, 58, 1, 22, col); }
    if (c.tk('cables', 9, 4)) spokes(e.x, e.y, P3(phz, 5, 6, 8), rnd(0, TAU), 560, 62, 32, .9, .08, 18, '#6fd0ff');
    if (phz >= 2 && c.tk('transf', 10, 6)) sats(e, 5, 120, 1.3, '#ff4a5a', 10);
    return .25; });

  // ======================================================================
  //   4. BLINK GONE
  // ======================================================================
  // Glitch, o Erro Vivo: gigante de partes digitais corrompidas, um braço enorme, olhos verde e roxo; na fase 2 divide-se em verde, azul e roxo
  wrap('bg_glitch', (e, dt, c) => { const { p, phz } = c, cs = ['#18ff7a', '#3aa8ff', '#b04bff'];
    if (c.tk('rgb', 3)) { const a = ang2(e, p); for (let ch = 0; ch < 3; ch++) for (let j = 0; j < P3(phz, 2, 3, 4); j++) shot(e.x, e.y, a + (ch - 1) * .35 + (j - 1) * .07, 250, 9, cs[ch], 6, 4); }
    if (c.tk('tear', 6, 3)) { callout('RASGO', '#18ff7a'); riftLine(p.x, p.y, Math.random() < .5 ? 0 : PI / 2, 50, .9, 26, '#18ff7a'); }
    if (c.tk('clone', 9, 5)) { callout('CLONE', '#18ff7a'); G.tzone(e.x, e.y, 90, 1.0, 28, '#18ff7a'); blinkAway(e, c, 200, 300); return 0; }
    if (phz >= 2 && c.tk('triple', 11, 6)) portals(p, 3, 270, 3, .3, 230, 10, '#3aa8ff', .9);
    return .8; });

  // SENTINELA-09: robô gigante preto com detalhes verdes, cabeça de lente circular (vermelha ao mirar), quatro braços, placas que abrem o núcleo
  wrap('bg_sentinela', (e, dt, c) => { const { p, phz, k } = c;
    if (c.tk('cannons', 2.4)) { const a = ang2(e, p); for (const sg of [-1, 1]) { shot(e.x + cos(a + PI / 2) * sg * e.r * .9, e.y + sin(a + PI / 2) * sg * e.r * .9, a, 300, 11, '#18ff7a', 7, 4); } }
    if (c.tk('lens', 8, 4)) { callout('LENTE TRAVADA', '#ff3b3b'); k.lens = S().t + 1.5; const a = ang2(e, p); for (let i = 0; i < P3(phz, 1, 2, 3); i++) G.beamAttack(e.x, e.y, a + (i - (P3(phz, 1, 2, 3) - 1) / 2) * .5, 1.2, '#ff3b3b', 48, 26); }
    if (phz >= 2 && c.tk('barrage', 7, 3)) rainDown(p, 9, 230, 10, '#18ff7a', 6, 0);
    if (phz >= 3 && c.tk('core', 9, 5)) G.ering(e.x, e.y, 24, 200, 11, '#ff9a3a', rnd(0, 6));
    return .5; });

  // Diva do Esquecimento: cabelos azuis e roxos, traje futurista, máscara holográfica que muda de expressão, fitas de energia verde; vira fragmentos ao sumir
  wrap('bg_diva', (e, dt, c) => { const { p, phz, k } = c;
    if (c.tk('ribbons', 9, 4)) { callout('FITAS', '#18ff7a'); spinBeams(e, P3(phz, 2, 3, 4), 24, 1.0, 2.4, .85, 18, '#18ff7a'); }
    if (c.tk('melody', 3.8)) for (let i = 0; i < 3; i++) G.later(i * .25, () => { if (alive(e)) { k.a0 = (k.a0 || 0) + .4; G.ering(e.x, e.y, 10, 170, 10, i % 2 ? '#b04bff' : '#3aa8ff', k.a0); } });
    if (c.tk('blink', 10, 6)) { callout('BLINK GONE', '#b04bff'); G.tzone(e.x, e.y, 80, 1.0, 26, '#b04bff'); blinkAway(e, c, 220, 320, () => G.ering(e.x, e.y, 14, 180, 10, '#18ff7a', rnd(0, 6))); return 0; }
    if (phz >= 2 && c.tk('forget', 8, 5)) wall(p, rnd(0, TAU), 7, floor(rnd(-3, 4)), 1, 60, 220, 10, '#b04bff');
    return .8; });

  // ======================================================================
  //   5. KARMA
  // ======================================================================
  // Inferno, o Julgamento: gigante demoníaco de rocha vulcânica, peito aberto em lava, dois chifres, garras enormes; na fase 2 fica incandescente
  wrap('ka_inferno', (e, dt, c) => { const { p, phz, k, col } = c;
    if (c.tk('meteors', 3.2)) rainDown(p, P3(phz, 6, 8, 10), 250, 11, '#ff7a1f', 9, 0);
    if (c.tk('slam', 8, 4) && far(e, p, 180)) { callout('PANCADA', col); startDash(e, c, ang2(e, p), .7, .4, 560, null, () => { G.shockRing(e.x, e.y, col, e.r * 1.1); G.ering(e.x, e.y, 14, 190, 11, '#ffb347', rnd(0, 6)); }); return 0; }
    if (c.tk('erupt', 6, 3)) for (let i = 0; i < P3(phz, 4, 5, 6); i++) { const [x, y] = i ? around(p, 40, 220) : [p.x, p.y]; G.tzone(x, y, 64, 1, 24, col, true); }
    if (phz >= 2 && c.tk('shoulders', 4, 2)) for (const sg of [-1, 1]) G.ering(e.x + sg * e.r * .8, e.y - e.r * .8, 8, 200, 10, '#ffb347', rnd(0, 6));
    if (phz >= 3 && c.tk('breath', 9, 5)) { callout('SOPRO', '#ff8a2a'); const a = ang2(e, p); for (let i = -1; i <= 1; i++) G.beamAttack(e.x, e.y, a + i * .4, 1.2, '#ff8a2a', 40, 24); }
    return .7; });

  // General Abaddon: alienígena comandante alto e musculoso, armadura preta e vermelha, máscara metálica, olho artificial, espada de energia e fuzil nas costas
  wrap('ka_abaddon', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('rifle', 3.4)) for (let i = 0; i < 3; i++) G.later(i * .14, () => { if (alive(e)) shot(e.x, e.y, ang2(e, S().p), 300, 11, '#ff3b3b', 6, 3.6); });
    if (c.tk('slash', 5, 3)) sector(e, ang2(e, p), .95, 260, .7, 32, '#ff3b3b');
    if (c.tk('lock', 9, 5)) { callout('ALVO TRAVADO', '#ff3b3b'); lockOn(p, P3(phz, 3, 4, 5), '#ff3b3b'); }
    if (c.tk('charge', 10, 6) && far(e, p, 220)) { startDash(e, c, ang2(e, p), .7, .45, 640, null, () => sector(e, ang2(e, S().p), .9, 200, .3, 28, '#ff3b3b')); return 0; }
    if (c.tk('troops', 13, 7)) for (let i = 0; i < 2; i++) G.minion('shooter', e.x + rnd(-110, 110), e.y + rnd(-110, 110));
    return 1; });

  // Fênix Carmesim: ave gigante, asas de fogo, penas negras de bordas incandescentes, crista de chamas, olhos brancos, garras metálicas; Renascimento em esfera de fogo
  wrap('ka_fenix', (e, dt, c) => { const { p, phz, k, col } = c;
    if (phz >= 3 && !k.rb) { k.rb = 1; k.rbT = 2.2; callout('RENASCIMENTO', '#ff7a2a'); e.hp = min(e.maxhp, e.hp + e.maxhp * .08); }
    if ((k.rbT || 0) > 0) { k.rbT -= dt; if (c.tk('rbr', .45, 0)) G.ering(e.x, e.y, 14, 200, 11, '#ffb347', rnd(0, 6)); return 0; }
    if (c.tk('feathers', 3)) fan(e, ang2(e, p), P3(phz, 7, 9, 11), .16, 230, 10, '#ff7a2a');
    if (c.tk('dive', 7, 4) && far(e, p, 200)) { callout('MERGULHO', col); startDash(e, c, ang2(e, p), .7, .5, 700, () => { if (Math.random() < .35) G.tzone(e.x, e.y, 26, .3, 12, '#ff7a2a'); }, () => G.ering(e.x, e.y, 10, 190, 10, '#ff7a2a', rnd(0, 6))); return 0; }
    if (c.tk('wall', 9, 5)) wall(p, rnd(0, TAU), 8, floor(rnd(-4, 5)), 1, 56, 220, 11, '#ff7a2a');
    return 1; });

  // ======================================================================
  //   6. UNKNOWN
  // ======================================================================
  // O Predador Sem Nome: quadrúpede gigante de pelos negros e ossos, quatro braços, cabeça alongada sem olhos, mandíbula de várias fileiras; invisível, só as marcas vermelhas ficam
  wrap('un_predador', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('stalk', 8, 4)) { callout('PREDADOR', col); blinkAway(e, c, 230, 320, () => startDash(e, c, ang2(e, S().p), .55, .4, 700, null, () => G.shockRing(e.x, e.y, col, e.r * .8))); return 0; }
    if (c.tk('claws', 4, 2)) { const a = ang2(e, p); sector(e, a, .8, 230, .7, 30, col); G.later(.5, () => { if (alive(e)) sector(e, ang2(e, S().p), .8, 230, .7, 30, col); }); }
    if (c.tk('roar', 9, 5)) { callout('RUGIDO', col); shake(.3); G.ering(e.x, e.y, P3(phz, 14, 18, 22), 190, 11, col, rnd(0, TAU)); }
    if (phz >= 2 && c.tk('hunt', 10, 6)) lockOn(p, 4, col);
    return 1; });

  // O Reflexo de Till: jovem de cabelos escuros, rosto rachado, um olho vermelho e outro branco, roupa rasgada e uma sombra gigante que age sozinha
  wrap('un_till', (e, dt, c) => { const { p, phz, k, col } = c;
    const tr = k.tr || (k.tr = []); k.tt = (k.tt || 0) - dt; if (k.tt <= 0) { k.tt = .18; tr.push([p.x, p.y]); if (tr.length > 9) tr.shift(); }
    if (c.tk('shadow', 4.5, 2.5)) { callout('A SOMBRA', '#9b5cff'); const n = min(tr.length, P3(phz, 4, 5, 6)); for (let i = 0; i < n; i++) G.tzone(tr[i][0], tr[i][1], 56, .8 + i * .12, 22, '#9b5cff'); }
    if (c.tk('slash', 5, 3)) riftLine(e.x, e.y, ang2(e, p), 34, .9, 26, '#e6e6f0');
    if (phz >= 2 && c.tk('mirror', 9, 5)) { callout('REFLEXOS', col); portals(p, 3, 240, 3, .3, 220, 10, '#ff3b5c', .9); }
    if (phz >= 2 && c.tk('arms', 8, 4)) spokes(e.x, e.y, P3(phz, 6, 6, 8), rnd(0, TAU), 520, 62, 32, .9, .08, 20, '#9b5cff');
    return .9; });

  // O Último Experimento: experimento biológico gigante (carne, metal e tecido alienígena), muitos braços, cabeça de flor monstruosa com boca circular; cresce a cada fase (Evolução)
  wrap('un_experimento', (e, dt, c) => { const { p, phz, col } = c;
    if (c.tk('petals', 8, 4)) { callout('PÉTALAS', col); spinBeams(e, P3(phz, 3, 4, 5), 28, 1.0, 2.6, .8, 18, '#b8ff4a'); }
    if (c.tk('tentacles', 5)) { const a = ang2(e, p), n = P3(phz, 3, 4, 5); for (let i = 0; i < n; i++) chainBolt(e, a + (i - (n - 1) / 2) * .45, 520, '#9b5cff'); }
    if (c.tk('spores', 6, 3)) for (let i = 0; i < 3; i++) G.eshotH(e.x, e.y, ang2(e, p) + (i - 1) * .6, 120, 10, '#9b5cff', 7, 5, 1.0);
    if (c.tk('mutate', 13, 6)) for (let i = 0; i < P3(phz, 2, 3, 4); i++) G.minion(i % 2 ? 'exploder' : 'splitter', e.x + rnd(-120, 120), e.y + rnd(-120, 120));
    if (phz >= 3 && c.tk('evolve', 11, 6)) { callout('EVOLUÇÃO', '#b8ff4a'); G.ering(e.x, e.y, 26, 190, 11, '#b8ff4a', rnd(0, 6)); for (let i = 0; i < 4; i++) { const [x, y] = around(p, 40, 220); G.tzone(x, y, 60, 1, 24, '#9b5cff', true); } }
    return .6; });

  return KIT;
};
