/* GeekZS: desenho da tela de login. Só o símbolo do infinito, em traço fino, com um ponto que passa devagar.
   Sem partículas, sem brilho. Com "reduzir movimento" fica parado. */
(() => {
'use strict';
let cv, ctx, W = 0, H = 0, dpr = 1, raf = 0, running = false, t0 = 0;
const reduced = () => window.GZ && GZ.isReduced();
const lem = (s, a) => { const d = 1 + Math.sin(s) ** 2; return [a * Math.cos(s) / d, a * Math.sin(s) * Math.cos(s) / d]; };
function size() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const col = (window.GZTheme && GZTheme.acc()) || '255,106,0';
  const wide = W >= 760, gx = Math.min(64, Math.max(16, W * .04)), colW = W - Math.min(400, W - 32) - gx * 2 - 16, tiny = !wide && H < 640;
  const gi = document.querySelector('.gate-in'), gr = gi && gi.getBoundingClientRect();
  const A = wide ? Math.max(44, Math.min(colW * .2, H * .13)) : tiny ? Math.min(W * .09, 34) : Math.min(W * .3, H * .1);
  /* no layout largo o símbolo fica logo acima do título, alinhado à esquerda do texto */
  const cx = wide && gr ? gr.left + A : tiny ? W * .84 : wide ? gx + A : W * .5;
  const cy = wide && gr ? Math.max(A + 24, gr.top - A * .5 - 28) : tiny ? 54 : Math.max(200, H * .28);
  ctx.save(); ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(${col},.55)`; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath();
  for (let k = 0; k <= 200; k++) { const [x, y] = lem(k / 200 * 6.2832, A); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.closePath(); ctx.stroke();
  const [hx, hy] = lem(t * .6, A); ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 6.2832); ctx.fill();
  ctx.restore();
}
function frame(now) { raf = 0; if (!running) return; draw((now - t0) / 1000); if (!reduced()) raf = requestAnimationFrame(frame); }
const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (running && !raf && !reduced()) raf = requestAnimationFrame(frame); };
let ro;
window.GateFx = {
  start(canvas) {
    if (running) return; cv = canvas; ctx = cv.getContext('2d'); if (!ctx) return; running = true; t0 = performance.now(); size();
    ro = new ResizeObserver(() => { size(); if (reduced()) draw(0); }); ro.observe(cv); document.addEventListener('visibilitychange', onVis);
    if (reduced()) draw(0); else raf = requestAnimationFrame(frame);
  },
  stop() { running = false; cancelAnimationFrame(raf); raf = 0; ro && ro.disconnect(); document.removeEventListener('visibilitychange', onVis); }
};
})();
