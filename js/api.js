// Comunicação com o PHP + modo convidado (só em memória: ao sair/recarregar, o progresso some)
const API = {
  async call(action, data = {}) {
    try {
      const r = await fetch('php/api.php?action=' + action, {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data)
      });
      return await r.json();
    } catch (e) { return { error: 'Servidor indisponível. Abra o terminal na pasta do jogo e rode: python run.py (não use o Live Server)' }; }
  },
  emptyProgress: () => ({ shards: 0, best_time: 0, best_kills: 0, runs: 0, up: Object.fromEntries(UP_KEYS.map(k => [k, 0])), combos: {}, bosses: {}, tarot: {}, missions: {}, chars: {} }),
  _guest: null,
  guestLoad() { try { localStorage.removeItem('as_guest'); } catch (e) {} API._guest = API.emptyProgress(); return API._guest; },   // sempre começa do zero
  guestSave(p) { API._guest = p; },                                                                                                  // fica só na memória da página
  guestReset() { API._guest = null; try { localStorage.removeItem('as_guest'); } catch (e) {} }
};
