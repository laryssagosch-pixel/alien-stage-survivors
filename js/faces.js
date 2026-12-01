// Rostos e bocas de monstro (v45): desenhados UMA vez em um canvas escondido (com o dobro de resolução) e só colados a cada quadro,
// então podem ter muito detalhe sem pesar no jogo.
const Faces = (() => {
  const SC = 2, TAU = Math.PI * 2, mawC = new Map(), faceC = new Map();
  const K = i => ((i * 37 + 11) % 13) / 13;                 // "aleatório" repetível: o mesmo rosto sai igual toda vez
  const mk = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * SC); cv.height = Math.ceil(h * SC); const g = cv.getContext('2d'); g.scale(SC, SC); return [cv, g]; };

  // Boca de monstro em (cx, cy) = centro do lábio de cima, largura w, altura h: lábios rasgados, interior escuro, gengiva, duas fileiras de dentes
  // irregulares (alguns quebrados, de alturas e larguras diferentes), língua com sulco, fio de baba e pontos nos cantos.
  const drawMaw = (g, cx, cy, w, h, seed = 0) => {
    const hw = w / 2, up = t => -.36 * h * t * (1 - t), lo = t => 1.8 * h * t * (1 - t), X = t => cx - hw + t * w, path = () => { g.beginPath(); g.moveTo(cx - hw, cy); g.quadraticCurveTo(cx, cy - .18 * h * 2, cx + hw, cy); g.quadraticCurveTo(cx, cy + h * 1.8, cx - hw, cy); g.closePath(); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    path(); const gr = g.createLinearGradient(0, cy - h * .2, 0, cy + h * .9); gr.addColorStop(0, '#3a0614'); gr.addColorStop(1, '#070104'); g.fillStyle = gr; g.fill();
    g.save(); path(); g.clip();
    g.fillStyle = '#9a2a48'; g.beginPath(); g.ellipse(cx, cy + h * .62, hw * .5, h * .26, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,4,20,.7)'; g.lineWidth = Math.max(.5, w * .012); g.beginPath(); g.moveTo(cx - hw * .4, cy + h * .62); g.lineTo(cx + hw * .4, cy + h * .62); g.stroke();      // língua
    g.strokeStyle = '#a82a3a'; g.lineWidth = Math.max(1, h * .16); g.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12; i ? g.lineTo(X(t), cy + up(t) + h * .06) : g.moveTo(X(t), cy + up(t) + h * .06); } g.stroke();      // gengiva de cima
    const n = Math.max(5, Math.round(w / (w * .11)) | 0), m = n - 2;
    for (let i = 0; i < m; i++) { const t = (i + 1.2) / (m + .4), h2 = h * (.1 + .22 * K(i + seed + 5)) * (i === (seed + 2) % m ? .4 : 1), x = X(t), y = cy + lo(t) - h * .02, tw = w / m * .3;      // dentes de baixo
      g.beginPath(); g.moveTo(x - tw, y + 1); g.lineTo(x + tw, y + 1); g.lineTo(x + (K(i) - .5) * tw * .6, y - h2); g.closePath(); g.fillStyle = '#d9cca0'; g.fill(); g.strokeStyle = 'rgba(30,10,6,.75)'; g.lineWidth = .6; g.stroke(); }
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, bump = 1 + .55 * (1 - Math.abs(2 * t - 1)), h2 = h * (.16 + .34 * K(i + seed)) * bump * (i === (seed + 1) % n ? .35 : 1), x = X(t), y = cy + up(t) + h * .02, tw = w / n * .4 * (.8 + K(i + 3) * .5);      // dentes de cima (presas no meio)
      g.beginPath(); g.moveTo(x - tw, y - 1); g.lineTo(x + tw, y - 1); g.lineTo(x + (K(i + 2) - .5) * tw * .5, y + h2); g.closePath(); g.fillStyle = '#eadfb4'; g.fill(); g.strokeStyle = 'rgba(30,10,6,.8)'; g.lineWidth = .6; g.stroke();
      g.strokeStyle = 'rgba(120,90,40,.45)'; g.lineWidth = .5; g.beginPath(); g.moveTo(x - tw * .3, y + 1); g.lineTo(x - tw * .1, y + h2 * .7); g.stroke(); }
    g.restore();
    path(); g.strokeStyle = 'rgba(14,2,8,.96)'; g.lineWidth = Math.max(1, w * .045); g.stroke();
    g.strokeStyle = 'rgba(90,20,36,.8)'; g.lineWidth = Math.max(.6, w * .02); g.beginPath(); g.moveTo(cx - hw, cy); g.quadraticCurveTo(cx, cy - .36 * h, cx + hw, cy); g.stroke();      // lábio de cima
    g.strokeStyle = 'rgba(10,2,10,.85)'; g.lineWidth = Math.max(.6, w * .02); for (const sg of [-1, 1]) for (let q = -1; q <= 1; q++) { const px = cx + sg * hw * 1.02, py = cy + q * h * .22; g.beginPath(); g.moveTo(px - sg * w * .02, py - h * .08); g.lineTo(px + sg * w * .07, py + h * .08); g.stroke(); }      // pontos/rachaduras nos cantos
    g.strokeStyle = 'rgba(235,235,255,.45)'; g.lineWidth = Math.max(.5, w * .012); const dx = X(.38 + .1 * K(seed)); g.beginPath(); g.moveTo(dx, cy + lo(.38) - h * .02); g.quadraticCurveTo(dx + w * .01, cy + h * 1.0, dx, cy + h * 1.25); g.stroke();      // fio de baba
  };

  // sprite de boca (aMaw nas espécies): origem (ox, oy) no centro do lábio de cima
  const maw = (w, seed = 0) => { const wb = Math.max(6, Math.round(w / 2) * 2), key = wb + '|' + seed; let s = mawC.get(key); if (s) return s;
    const h = wb * .55, pad = wb * .12, W = wb + pad * 2, H = h * 1.8 + pad * 2.4, [cv, g] = mk(W, H); drawMaw(g, W / 2, pad + h * .3, wb, h, seed); s = { cv, w: W, h: H, ox: W / 2, oy: pad + h * .3, mw: wb, mh: h }; mawC.set(key, s); return s; };

  // rosto ameaçador de cabeça de raio R: cada olho tem órbita funda com dobras, esclera amarelada e injetada, íris pequena acesa e pupila em fenda
  // (sem brilho de anime); sobrancelha pesada, nariz com narinas, bochechas encovadas, rugas, cicatriz costurada e uma boca de monstro
  const face = (R, c, o = {}) => { const key = Math.round(R * 2) + '|' + c + '|' + (o.scar === false ? 0 : 1) + '|' + (o.seed || 0); let s = faceC.get(key); if (s) return s;
    const W = R * 2.1, H = R * 2.1, [cv, g] = mk(W, H), cx = W / 2, cy = R * .88; g.translate(cx, cy); g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(8,2,12,.42)'; for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * R * .52, R * .38, R * .2, R * .32, sg * .3, 0, TAU); g.fill(); }      // bochechas encovadas
    g.strokeStyle = 'rgba(8,2,12,.4)'; g.lineWidth = Math.max(.5, R * .03); for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(-R * (.42 - q * .03), -R * (.62 + q * .1)); g.quadraticCurveTo(0, -R * (.68 + q * .1), R * (.42 - q * .03), -R * (.62 + q * .1)); g.stroke(); }      // rugas
    for (const sg of [-1, 1]) {
      g.save(); g.translate(sg * R * .34, -R * .1); g.rotate(-sg * .4);
      g.fillStyle = 'rgba(6,2,10,.55)'; g.beginPath(); g.ellipse(0, R * .02, R * .4, R * .3, 0, 0, TAU); g.fill();                                // sombra funda em volta
      g.fillStyle = '#05020a'; g.beginPath(); g.ellipse(0, 0, R * .31, R * .21, 0, 0, TAU); g.fill();                                              // órbita
      g.fillStyle = '#c4b072'; g.beginPath(); g.ellipse(0, 0, R * .22, R * .13, 0, 0, TAU); g.fill();                                              // esclera amarelada
      g.strokeStyle = 'rgba(170,20,36,.85)'; g.lineWidth = Math.max(.4, R * .018); for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(-R * .22, (q - 1.5) * R * .045); g.lineTo(-R * .08, (q - 1.5) * R * .02); g.moveTo(R * .22, (q - 1.5) * R * .045); g.lineTo(R * .08, (q - 1.5) * R * .02); g.stroke(); }
      g.fillStyle = c; g.beginPath(); g.arc(sg * R * .02, 0, R * .1, 0, TAU); g.fill(); g.fillStyle = '#04020a'; g.beginPath(); g.ellipse(sg * R * .02, 0, R * .028, R * .098, 0, 0, TAU); g.fill();      // íris acesa e pupila em fenda
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = Math.max(.5, R * .03); g.beginPath(); g.ellipse(0, 0, R * .22, R * .13, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();      // pálpebra de cima pesada
      g.strokeStyle = 'rgba(20,4,16,.55)'; g.lineWidth = Math.max(.4, R * .025); g.beginPath(); g.ellipse(0, R * .04, R * .3, R * .2, 0, .2, Math.PI - .2); g.stroke();      // bolsa embaixo do olho
      g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(sg * R * .34, -R * .1, 0, sg * R * .34, -R * .1, R * .42); gl.addColorStop(0, c); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = .5; g.fillStyle = gl; g.beginPath(); g.arc(sg * R * .34, -R * .1, R * .42, 0, TAU); g.fill(); g.restore();      // brilho do olho
    }
    g.fillStyle = '#05030a'; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * R * .02, -R * .16); g.lineTo(sg * R * .74, -R * .56); g.lineTo(sg * R * .76, -R * .38); g.lineTo(sg * R * .1, -R * .03); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = Math.max(.4, R * .02); g.beginPath(); g.moveTo(sg * R * .1, -R * .2); g.lineTo(sg * R * .7, -R * .58); g.stroke(); }      // sobrancelha pesada
    g.fillStyle = 'rgba(8,2,14,.85)'; for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * R * .07, R * .17, R * .035, R * .07, sg * .3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(8,2,14,.5)'; g.lineWidth = Math.max(.5, R * .03); g.beginPath(); g.moveTo(0, -R * .05); g.lineTo(R * .02, R * .13); g.stroke();      // nariz
    if (o.scar !== false) { g.strokeStyle = 'rgba(140,20,36,.9)'; g.lineWidth = Math.max(.7, R * .05); g.beginPath(); g.moveTo(-R * .5, -R * .42); g.lineTo(-R * .2, R * .1); g.stroke(); g.strokeStyle = 'rgba(10,3,14,.9)'; g.lineWidth = Math.max(.4, R * .025); for (let q = 0; q < 4; q++) { const t = (q + .5) / 4, px = -R * .5 + R * .3 * t, py = -R * .42 + R * .52 * t; g.beginPath(); g.moveTo(px - R * .06, py - R * .02); g.lineTo(px + R * .06, py + R * .02); g.stroke(); } }      // cicatriz com pontos
    drawMaw(g, 0, R * .5, R * 1.24, R * .5, o.seed || 0);
    s = { cv, w: W, h: H, ox: cx, oy: cy }; faceC.set(key, s); return s; };

  return { maw, face };
})();
