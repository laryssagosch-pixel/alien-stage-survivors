// Personagens, skins, armas, habilidades e telas de morte. Edite aqui para ajustar nomes e balanço.
// hp/spd/dm/cdm = multiplicadores (vida, velocidade, dano, intervalo entre ataques: menor = ataca mais rápido) | col/acc = cor principal e de destaque (vêm das fichas)
// weapon/wid = arma básica (o comportamento de cada wid fica em WEAPONS no game.js)
// sp = habilidade ESPECIAL (tecla E/Q) | sk = ULTIMATE (tecla ESPAÇO/R) | death = tela de morte própria
// As sinergias ficam em combos.js e as cartas de tarô em tarot.js.
// poly = área clicável do personagem na imagem de seleção (pixels da imagem 735x570)
const CHARS = [
  { id: 'sua', name: 'Sua', weapon: 'Notas de Clematis', wid: 'petal', blurb: 'Pétalas sônicas de clematis e anêmona que ricocheteiam entre os monstros.',
    hp: 0.85, spd: 1.25, dm: 0.9, cdm: 0.9, col: '#9fe3ff', acc: '#c9b8ff',
    skins: ['Real World', 'Ghost', 'Anakt Garden', 'Pré-Anakt Garden'],
    poly: [[363,292],[338,326],[306,356],[302,370],[296,378],[297,391],[292,409],[293,430],[290,447],[285,456],[282,480],[275,507],[282,513],[299,521],[344,535],[366,559],[377,564],[380,559],[394,550],[417,527],[433,508],[443,490],[463,475],[465,471],[435,394],[427,385],[409,352],[370,296]],
    sp: { n: 'Vingança Evasiva', d: 'Barreira translúcida de vidro: repele quem chega perto e o congela pelo frio e pela dor.', cd: 11 },
    sk: { n: 'Canto Compartilhado', d: 'Ilusão de palco: todos os inimigos param de atacar e sofrem angústia contínua enquanto você recupera vida.', cd: 48 },
    death: { title: 'SILÊNCIO', line: 'A voz se dissolveu no vazio do palco.', c1: '#9fe3ff', fx: 'fade', mode: 'rise', g: '♪', pose: 'rise' } },
  { id: 'mizi', name: 'Mizi', weapon: 'Brilho de Estrela', wid: 'stars', blurb: 'Leque de luzes coloridas que lembram fogos de artifício e holofotes de palco.',
    hp: 0.9, spd: 1.0, dm: 1.2, cdm: 1.12, col: '#ff5fb0', acc: '#6ec8ff',
    skins: ['Round 1', 'Real World', 'Rebel', 'Anakt Garden'],
    poly: [[514,5],[505,4],[502,0],[500,4],[468,10],[426,26],[384,28],[354,37],[323,51],[316,49],[296,58],[292,62],[283,83],[276,93],[276,101],[293,153],[297,183],[313,222],[325,235],[332,248],[334,258],[344,273],[369,285],[377,286],[405,263],[411,255],[423,222],[432,207],[490,146],[498,142],[519,112],[535,94],[537,80],[532,58],[532,25]],
    sp: { n: 'Lágrimas de Esperança', d: 'Chuva de energia celestial desacelera todos os inimigos da tela e cura um pouco da sua vida.', cd: 13 },
    sk: { n: 'A Ira da Bruxa', d: 'Feixe massivo de luz e chamas varre a tela num círculo completo, incinerando hordas e ferindo chefes.', cd: 50 },
    death: { title: 'CORTADA', line: 'A última nota foi cortada ao meio.', c1: '#ff5fb0', fx: 'split', mode: 'slash', g: '', pose: 'fall' } },
  { id: 'till', name: 'Till', weapon: 'Guitarra Holográfica', wid: 'chord', blurb: 'Ondas de choque pesadas e caóticas, em forma de acordes, que empurram tudo para longe.',
    hp: 1.45, spd: 0.88, dm: 1.25, cdm: 1.15, col: '#ff4d4d', acc: '#e6e8f5',
    skins: ['Round 3', 'Round 6', 'Round 7', 'Anakt Garden', 'Real World'],
    poly: [[351,286],[330,282],[313,283],[298,289],[286,289],[271,284],[261,284],[238,290],[222,291],[207,298],[167,325],[135,336],[121,338],[118,340],[117,349],[108,358],[93,397],[76,413],[82,429],[101,454],[108,459],[113,472],[118,477],[152,487],[163,500],[170,501],[189,511],[198,521],[221,527],[226,531],[239,535],[245,534],[269,509],[270,481],[268,464],[270,449],[274,438],[279,433],[278,418],[294,373],[295,362],[307,343],[342,309],[352,292]],
    sp: { n: 'Fúria Indisciplinada', d: 'Adrenalina pura: ataque muito mais rápido e dano crítico maior, mas a defesa cai.', cd: 14 },
    sk: { n: 'Transfusão Caótica', d: 'Zona de fogo e tinta vermelha que consome inimigos; cada abate dentro dela deixa Till mais forte e resistente.', cd: 50 },
    death: { title: 'SEM SINAL', line: 'A transmissão caiu. Tela preta.', c1: '#ff4d4d', fx: 'glitch', mode: 'glitch', g: '', pose: 'shrink' } },
  { id: 'luka', name: 'Luka', weapon: 'Violino de Cristal', wid: 'violin', blurb: 'Notas agudas e cortantes que perfuram fileiras inteiras em linha reta.',
    hp: 0.7, spd: 1.0, dm: 1.35, cdm: 1.0, col: '#b57bff', acc: '#ffe066',
    skins: ['Round 3', 'Round 7', 'Anakt Garden', 'Headspace Round 5'],
    poly: [[625,69],[623,67],[611,67],[591,76],[579,78],[543,94],[533,103],[459,198],[424,251],[412,261],[386,290],[395,294],[435,296],[443,293],[460,292],[479,296],[508,311],[521,314],[564,315],[583,310],[596,310],[632,291],[636,287],[640,275],[640,269],[636,267],[635,261],[645,217],[641,143],[636,106],[633,96],[624,83]],
    sp: { n: 'Manipulação Psicológica', d: 'Alucinações confundem os monstros: eles passam a atacar uns aos outros.', cd: 12 },
    sk: { n: 'Síndrome de Luka', d: 'Modo frenético: coração acelerado, velocidade extrema e projéteis roxos teleguiados que ignoram armadura.', cd: 45 },
    death: { title: 'ESTRELA CADENTE', line: 'A luz mais bonita do palco se apagou.', c1: '#b57bff', fx: 'star', mode: 'fall', g: '★', pose: 'fall' } },
  { id: 'ivan', name: 'Ivan', weapon: 'Lâmina Sombria', wid: 'blade', blurb: 'Golpes circulares de curto alcance com microfone e adagas. Sorri até o fim.',
    hp: 1.3, spd: 1.18, dm: 1.1, cdm: 0.9, col: '#ff3b5c', acc: '#2fd0c0',
    skins: ['Round 3', 'Round 6', 'Anakt Garden', 'Pré-Anakt Garden'],
    poly: [[241,32],[223,35],[206,44],[162,95],[146,129],[137,137],[128,140],[104,169],[94,178],[76,188],[70,198],[65,217],[66,229],[87,255],[119,309],[125,315],[146,323],[152,320],[167,302],[197,295],[225,281],[243,281],[291,274],[319,277],[329,275],[305,243],[298,228],[283,182],[281,151],[272,117],[254,74],[247,41]],
    sp: { n: 'Sorriso Fatalista', d: 'Escudo de invulnerabilidade por alguns segundos; ao expirar explode em espinhos de energia vermelha.', cd: 13 },
    sk: { n: 'O Beijo da Despedida', d: 'Sacrifica 50% da vida atual, congela o tempo por 4s e rasga a tela em cruz, eliminando elites menores.', cd: 55 },
    death: { title: 'ESTILHAÇADO', line: 'Nem os cacos ficaram de pé.', c1: '#ff3b5c', fx: 'shatter', mode: 'fall', g: '◆', pose: 'fall' } },
  { id: 'hyuna', name: 'Hyuna', weapon: 'Pistola da Rebelião', wid: 'pistol', blurb: 'Líder da rebelião. Tiros rápidos e diretos, pura sobrevivência.',
    hp: 1.1, spd: 1.0, dm: 0.85, cdm: 0.78, col: '#4d86ff', acc: '#ffd23f',
    skins: ['ALNST S49', 'Real World', 'Anakt Garden', 'Real World (Presente)'],
    poly: [[376,293],[398,320],[435,377],[453,414],[462,425],[475,461],[478,488],[485,505],[494,515],[526,524],[548,525],[604,541],[617,536],[630,525],[642,520],[643,511],[646,507],[646,477],[641,428],[633,403],[633,394],[638,386],[635,341],[636,320],[634,313],[624,309],[614,309],[595,315],[578,316],[567,321],[536,323],[514,320],[485,304],[468,300],[442,301],[429,305],[410,305]],
    sp: { n: 'Liderança Protetora', d: 'Lança granadas de fumaça e fomento: atordoam quem está perto e criam uma aura que regenera sua vida.', cd: 12 },
    sk: { n: 'Sacrifício Final', d: 'Absorve dano por 4s e então explode numa onda de choque que limpa a tela e dá bônus de velocidade e ataque.', cd: 45 },
    death: { title: 'IMPACTO', line: 'O cometa colidiu. O céu ficou em silêncio.', c1: '#4d86ff', fx: 'crash', mode: 'ring', g: '', pose: 'spin' } }
];
// Skins: a 1ª é livre; as seguintes abrem com este total de abates jogando COM o personagem (índice = skin)
const SKIN_KILLS = [0, 100, 350, 800, 1500];
// os arquivos 0.png (skin Headspace) foram retirados do jogo; a skin k da lista usa o arquivo k+1
const SPR_V = 47;   // muda o número para o navegador não usar sprites antigos em cache (o servidor guarda imagens por 1 h)
const spr = (c, k, f = 0) => `assets/chars/${c.id}/${k + 1}${f ? '_' + (f + 1) : ''}.png?v=${SPR_V}`;
// Piscar: 5 quadros por skin (0 = olhos abertos, 1-4 = pálpebra descendo/fechada/subindo; ver assets/chars*/<id>/<skin>_2..5.png).
// Olhos abertos na maior parte do tempo; a cada BLINK_PERIOD s o piscar dura ~0,28 s. Devolve o índice do quadro para o tempo t (em segundos).
const BLINK_PERIOD = 3.4, BLINK_STEP = .07, BLINK_REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const blinkFrame = t => { if (BLINK_REDUCED) return 0; const u = t % BLINK_PERIOD, st = BLINK_PERIOD - 4 * BLINK_STEP; return u < st ? 0 : Math.min(4, 1 + Math.floor((u - st) / BLINK_STEP)); };
// versão 6x dos mesmos sprites (ampliação em blocos, sem suavizar) para os menus; o motor do jogo continua usando spr()
const sprHD = (c, k, f = 0) => `assets/chars_hd/${c.id}/${k + 1}${f ? '_' + (f + 1) : ''}.png?v=${SPR_V}`;
const portrait = c => `assets/profile/${c.id}.webp`;       // foto de perfil (arte oficial) de cada personagem
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(i); i.src = src; });

// Status das fichas oficiais (0 a 5, de meio em meio ponto). Mude os números aqui e o gráfico animado acompanha.
// a = ângulo do eixo no radar (graus, 0 = direita, sentido horário), na mesma posição das fichas.
const STAT_DEF = [
  { k: 'vocals', n: 'Vocais', s: 'Vocais', a: -120 }, { k: 'stamina', n: 'Resistência', s: 'Resistência', a: -60 }, { k: 'talent', n: 'Talento', s: 'Talento', a: 0 },
  { k: 'mental', n: 'Força Mental', s: 'Mental', a: 60 }, { k: 'star', n: 'Potencial de Estrela', s: 'Potencial', a: 120 }, { k: 'visuals', n: 'Visuais', s: 'Visuais', a: 180 }
];
const STATS = {
  sua:   { vocals: 2.5, stamina: 1,   talent: 1,   mental: 2,   star: 3.5, visuals: 4.5 },
  mizi:  { vocals: 3.5, stamina: 3.5, talent: 3.5, mental: 4,   star: 2.5, visuals: 3.5 },
  till:  { vocals: 2,   stamina: 4,   talent: 3.5, mental: 1,   star: 4,   visuals: 2.5 },
  luka:  { vocals: 4.5, stamina: 3,   talent: 4.5, mental: 4,   star: 4.5, visuals: 4.5 },
  ivan:  { vocals: 4,   stamina: 4.5, talent: 2.5, mental: 2.5, star: 2.5, visuals: 3.5 },
  hyuna: { vocals: 4.5, stamina: 5,   talent: 5,   mental: 5,   star: 4.5, visuals: 4 }
};

// Estilo de jogo e upgrades de nível por personagem.
//  style = como o personagem joga (aparece na seleção)
//  w     = peso de cada melhoria comum no sorteio do nível (1 = normal, 0 = nunca aparece). Quem luta de perto não recebe "alcance de tiro", por exemplo.
//  ex    = upgrades EXCLUSIVOS dele (5 níveis cada). Os efeitos ficam em exMods()/PAS no game.js; as chaves terminam em _id.
const CHAR_UPS = {
  hyuna: { style: 'Atiradora de precisão', tag: 'Longa distância · tiro rápido',
    w: { rng: 1.5, atk: 1.7, crit: 1.7, spd: 1.2, dshc: 1.5, vamp: .8, wave: .45, orbit: .45, area: .35, thorn: .4 },
    ex: [ { id: 'hy_pierce', name: 'Munição Perfurante', desc: 'Seus tiros atravessam +1 inimigo' },
          { id: 'hy_burst', name: 'Rajada de Coragem', desc: '+1 projétil a cada 2 níveis (nv 1, 3 e 5)' },
          { id: 'hy_aim', name: 'Mira Firme', desc: '+10% de dano da arma' } ] },
  sua: { style: 'Controle e suporte', tag: 'Ricochete · cura · lentidão',
    w: { reg: 1.7, shd: 1.8, cdr: 1.5, luck: 1.5, spd: 1.3, heal: 1.4, thorn: .6, wave: .7 },
    ex: [ { id: 'su_bounce', name: 'Ricochete Infinito', desc: '+1 ricochete das pétalas' },
          { id: 'su_frost', name: 'Vidro Frio', desc: 'Seus tiros deixam os inimigos lentos' },
          { id: 'su_bloom', name: 'Brisa Curativa', desc: 'Cada ricochete cura um pouco de vida' } ] },
  mizi: { style: 'Maga de área', tag: 'Leque de luzes · explosões',
    w: { area: 1.6, cdr: 1.6, xpg: 1.4, orbit: 1.3, wave: 1.2, atk: 1.2, rng: .8, vamp: .5 },
    ex: [ { id: 'mi_fan', name: 'Leque Ampliado', desc: '+1 estrela em cada leque' },
          { id: 'mi_big', name: 'Fogos Maiores', desc: '+14% de tamanho e +10% de alcance dos tiros' },
          { id: 'mi_step', name: 'Passos de Fogos', desc: '+10% de velocidade de movimento' } ] },
  till: { style: 'Brutamontes', tag: 'Corpo duro · empurrão · fúria',
    w: { arm: 1.8, hp: 1.8, thorn: 1.7, vamp: 1.6, dmg: 1.4, reg: 1.3, spd: .6, rng: .6, luck: .6 },
    ex: [ { id: 'ti_heavy', name: 'Acorde Pesado', desc: '+22 de empurrão e +12% de tamanho dos acordes' },
          { id: 'ti_rage', name: 'Adrenalina', desc: '+12% de dano da arma enquanto abaixo de 50% da vida' },
          { id: 'ti_skin', name: 'Pele Dura', desc: '+25 de vida máxima e −3% de dano recebido' } ] },
  luka: { style: 'Canhão de vidro', tag: 'Dano alto · vida baixa · perfura',
    w: { crit: 2, dmg: 1.8, rng: 1.5, atk: 1.4, dshc: 1.3, shd: 1.4, arm: .6, hp: .8, wave: .5, orbit: .5, thorn: .4 },
    ex: [ { id: 'lu_edge', name: 'Cristal Afiado', desc: '+12% de dano da arma' },
          { id: 'lu_string', name: 'Cordas Longas', desc: '+14% de alcance e +10% de velocidade dos tiros' },
          { id: 'lu_vib', name: 'Vibrato', desc: '+1 onda extra a cada 2 níveis (nv 1, 3 e 5)' } ] },
  ivan: { style: 'Corpo a corpo', tag: 'Lâmina curta · resistente',
    w: { rng: 0, area: 2, wave: 2, orbit: 1.6, arm: 1.8, hp: 1.6, vamp: 1.8, thorn: 1.8, reg: 1.4, mag: .8 },
    ex: [ { id: 'iv_reach', name: 'Lâmina Longa', desc: '+10% de alcance dos golpes' },
          { id: 'iv_double', name: 'Golpe Duplo', desc: '+18% de chance de um segundo golpe' },
          { id: 'iv_thirst', name: 'Sede de Sangue', desc: 'Cura um pouco de vida a cada alien eliminado' } ] }
};
