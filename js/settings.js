// Configurações do jogador: teclas personalizáveis, volume da música e volume dos efeitos (cliques). Salvas no navegador (localStorage).
// Cada ação tem 2 teclas (a 2ª pode ficar vazia). Esc e F3 são reservadas; números 1-6 escolhem cartas no level-up.
const Settings = (() => {
  const ACTIONS = [
    { id: 'up', n: 'Andar para cima' }, { id: 'down', n: 'Andar para baixo' }, { id: 'left', n: 'Andar para a esquerda' }, { id: 'right', n: 'Andar para a direita' },
    { id: 'dash', n: 'Dash' }, { id: 'sp', n: 'Habilidade especial' }, { id: 'ult', n: 'Ultimate' }, { id: 'pause', n: 'Pausar (Esc sempre pausa)' }, { id: 'mute', n: 'Ligar / desligar música' }
  ];
  const DEF = {
    up: ['w', 'arrowup'], down: ['s', 'arrowdown'], left: ['a', 'arrowleft'], right: ['d', 'arrowright'],
    dash: ['shift', ''], sp: ['e', 'q'], ult: [' ', 'r'], pause: ['p', ''], mute: ['m', '']
  };
  const RESERVED = ['escape', 'f3', '1', '2', '3', '4', '5', '6', 'tab', 'enter'];
  const copy = o => JSON.parse(JSON.stringify(o));
  const S = { binds: copy(DEF), music: 100, sfx: 100, muted: false };   // muted vale só para a MÚSICA; sfx = volume dos cliques e sons de opções
  // Só contas salvam configurações no navegador. Convidado (persist = false) começa sempre do padrão e nada é gravado.
  let persist = false;
  const defaults = () => { for (const a of ACTIONS) S.binds[a.id] = DEF[a.id].slice(); S.music = 100; S.sfx = 100; S.muted = false; };
  const load = () => {
    try {
      const v = JSON.parse(localStorage.getItem('as_settings'));
      if (v) {
        if (v.binds) for (const a of ACTIONS) if (Array.isArray(v.binds[a.id])) S.binds[a.id] = [String(v.binds[a.id][0] || ''), String(v.binds[a.id][1] || '')];
        if (typeof v.music === 'number') S.music = Math.max(0, Math.min(100, v.music));
        if (typeof v.sfx === 'number') S.sfx = Math.max(0, Math.min(100, v.sfx));
        S.muted = !!v.muted;
      }
    } catch (e) {}
  };
  const save = () => { if (!persist) return; try { localStorage.setItem('as_settings', JSON.stringify({ binds: S.binds, music: S.music, sfx: S.sfx, muted: S.muted })); } catch (e) {} };
  const NAMES = { ' ': 'Espaço', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', shift: 'Shift', control: 'Ctrl', alt: 'Alt', escape: 'Esc', enter: 'Enter', tab: 'Tab', backspace: '⌫' };
  return {
    ACTIONS, binds: S.binds,
    // account = true: carrega as configurações salvas e passa a salvar | false (convidado): volta ao padrão e não salva nada
    setPersist(account) { persist = !!account; defaults(); if (persist) load(); },
    get music() { return S.music; }, set music(v) { S.music = Math.max(0, Math.min(100, Math.round(v))); save(); },
    get sfx() { return S.sfx; }, set sfx(v) { S.sfx = Math.max(0, Math.min(100, Math.round(v))); save(); },
    get muted() { return S.muted; }, set muted(v) { S.muted = !!v; save(); },
    is: (act, k) => !!k && S.binds[act].includes(k),
    down: (act, keys) => S.binds[act].some(k => k && keys[k]),
    label: k => k ? (NAMES[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1))) : '—',
    primary: act => S.binds[act].find(k => k) || '',
    // troca a tecla de uma ação; se já estava em outra ação, essa perde a tecla. Devolve o nome da ação afetada (ou '')
    rebind(act, slot, k) {
      if (RESERVED.includes(k)) return { err: 'Essa tecla é reservada.' };
      let taken = '';
      for (const a of ACTIONS) for (let i = 0; i < 2; i++) if (S.binds[a.id][i] === k && !(a.id === act && i === slot)) { S.binds[a.id][i] = ''; taken = a.n; }
      S.binds[act][slot] = k;
      if (!S.binds[act].some(x => x)) { S.binds[act][slot] = DEF[act][slot] || DEF[act][0]; }   // nunca deixa uma ação sem tecla
      save(); return { taken };
    },
    clear(act, slot) { S.binds[act][slot] = ''; if (!S.binds[act].some(x => x)) S.binds[act][0] = DEF[act][0]; save(); },
    reset() { for (const a of ACTIONS) S.binds[a.id] = DEF[a.id].slice(); save(); }
  };
})();
