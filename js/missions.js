// Missões e melhorias de treino (dados compartilhados entre a interface e o motor do jogo)
// ---------- missões ----------
// t: 'boss' (derrotar os 3 chefões de um palco, cada um conta uma vez) | 'kill' (aliens derrotados, acumulado entre partidas) | 'dash' | 'special' (usos acumulados)
const MISSIONS = [
  { id: 'boss_clementis', t: 'boss', map: 'clementis', goal: 3, name: 'Soberanos de My Clementis', desc: 'Derrote os 3 chefões de My Clementis.' },
  { id: 'boss_blinkgone', t: 'boss', map: 'blinkgone', goal: 3, name: 'Fim do Sinal', desc: 'Derrote os 3 chefões de Blink Gone.' },
  { id: 'boss_blacksorrow', t: 'boss', map: 'blacksorrow', goal: 3, name: 'Fim da Tristeza', desc: 'Derrote os 3 chefões de Black Sorrow.' },
  { id: 'boss_ruler', t: 'boss', map: 'ruler', goal: 3, name: 'Quem Governa o Coração', desc: 'Derrote os 3 chefões de Ruler of My Heart.' },
  { id: 'boss_karma', t: 'boss', map: 'karma', goal: 3, name: 'Dívida Quitada', desc: 'Derrote os 3 chefões de Karma.' },
  { id: 'boss_unknown', t: 'boss', map: 'unknown', goal: 3, name: 'O Desconhecido Cai', desc: 'Derrote os 3 chefões de Unknown.' },
  { id: 'boss_cure', t: 'boss', map: 'cure', goal: 3, name: 'A Cura Chegou', desc: 'Derrote os 3 chefões de Cure.' },
  { id: 'kills_mizi_clementis', t: 'kill', map: 'clementis', ch: 'mizi', goal: 500, name: 'Brilho de Estrela', desc: 'Derrote 500 aliens em My Clementis jogando com a Mizi (vale somar várias partidas).' },
  { id: 'dash_hyuna', t: 'dash', ch: 'hyuna', goal: 67, name: 'Líder em Movimento', desc: 'Use o dash 67 vezes com a Hyuna (vale somar várias partidas).' },
  { id: 'special_ivan', t: 'special', ch: 'ivan', goal: 22, name: 'Sorriso Fatalista', desc: 'Use a habilidade especial do Ivan 22 vezes (vale somar várias partidas).' }
];
const MISSION_IDS = MISSIONS.map(m => m.id);
const popcnt = n => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };

// ---------- melhorias de treino ----------
// k = chave salva no banco | base/g = preço do nível 1 e crescimento por nível (preço = base × g^nível) | máximo UP_MAX níveis
const UP_MAX = 10;
const UPS = [
  { k: 'dmg', n: 'Voz Potente', d: '+10% de dano', base: 50, g: 1.38 },
  { k: 'hp', n: 'Corpo Forte', d: '+20 de vida máxima', base: 50, g: 1.38 },
  { k: 'spd', n: 'Passo Rápido', d: '+5% de velocidade', base: 45, g: 1.36 },
  { k: 'atk', n: 'Ritmo Acelerado', d: '+4% de velocidade de ataque', base: 70, g: 1.40 },
  { k: 'crit', n: 'Golpe Preciso', d: '+2% de chance de crítico', base: 80, g: 1.40 },
  { k: 'arm', n: 'Pele Dura', d: '−2,5% de dano recebido', base: 90, g: 1.42 },
  { k: 'reg', n: 'Fôlego de Palco', d: '+0,35 de vida por segundo', base: 80, g: 1.40 },
  { k: 'mag', n: 'Ouvido de Ímã', d: '+12% de alcance para pegar notas', base: 45, g: 1.36 },
  { k: 'xp', n: 'Ouvido Absoluto', d: '+5% de XP', base: 90, g: 1.42 },
  { k: 'cd', n: 'Voz Descansada', d: '−4% de recarga das habilidades', base: 100, g: 1.42 },
  { k: 'dsh', n: 'Pés Leves', d: '−5% de recarga do dash', base: 60, g: 1.38 },
  { k: 'lot', n: 'Sorte de Palco', d: '+5% de notas ganhas ao fim da partida', base: 120, g: 1.45 }
];
const UP_KEYS = UPS.map(u => u.k);
const upCost = (u, lv) => Math.round(u.base * Math.pow(u.g, lv));
