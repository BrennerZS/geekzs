/* GeekZS: tema com cor que muda devagar. Laranja elétrico de base; automático oscila de laranja a âmbar. Opções fixas: laranja, âmbar, verde, petróleo.
   Define variáveis CSS a partir de um único matiz (--h). Com movimento reduzido fica no rosa fixo. */
(() => {
  'use strict';
  const root = document.documentElement;
  const START = 24, SPAN = 16, PERIOD = 70; // 24° (laranja) → 40° (âmbar); segundos por ida
  const subs = [];
  let t0 = performance.now(), timer = 0, hue = START, lastKey = '', fixed = null;
  try { const v = localStorage.getItem('gz-hue'); if (v && v !== 'auto' && Number.isFinite(+v) && +v >= 10 && +v < 300) fixed = +v; } catch (e) {}
  const hsl2rgb = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]; };
  const ease = (x) => x * x * (3 - 2 * x);
  const hueAt = (sec) => { const p = (sec % (PERIOD * 2)) / PERIOD; const t = p <= 1 ? p : 2 - p; return START + SPAN * ease(t); };
  function apply(h, force) {
    const key = Math.round(h * 2); if (!force && key === lastKey) return; lastKey = key; hue = h;
    const H = ((h % 360) + 360) % 360;
    const s = root.style, set = (k, v) => s.setProperty(k, v);
    const acc = hsl2rgb(H, 100, 54);
    set('--h', H.toFixed(1)); set('--pink', `hsl(${H.toFixed(1)} 100% 54%)`); set('--glitter', `hsl(${H.toFixed(1)} 100% 70%)`); set('--blush', `hsl(${H.toFixed(1)} 100% 90%)`);
    set('--magenta', `hsl(${H.toFixed(1)} 100% 38%)`); set('--wine', `hsl(${H.toFixed(1)} 72% 10%)`); set('--wine-deep', `hsl(${H.toFixed(1)} 72% 5%)`);
    set('--line', `hsl(${H.toFixed(1)} 8% 14%)`); set('--line2', `hsl(${H.toFixed(1)} 8% 22%)`); set('--overlay', `hsl(${H.toFixed(1)} 10% 8%)`);
    set('--acc', acc.join(' ')); root.dataset.hue = H < 38 ? 'laranja' : H < 70 ? 'ambar' : H < 165 ? 'verde' : 'petroleo';
    const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = `hsl(${H.toFixed(0)} 60% 4%)`;
    subs.forEach((f) => { try { f(H); } catch (e) {} });
  }
  const reduced = () => root.dataset.motion === 'reduced';
  function tick() { if (document.hidden || reduced() || fixed != null) return; apply(hueAt((performance.now() - t0) / 1000)); }
  function run() { clearInterval(timer); if (fixed != null) { apply(fixed, true); return; } if (reduced()) { apply(START, true); return; } timer = setInterval(tick, 125); tick(); }
  window.GZTheme = {
    hue: () => hue,
    mode: () => (fixed == null ? 'auto' : String(fixed)),
    setMode: (m) => { fixed = m === 'auto' ? null : Number(m); try { localStorage.setItem('gz-hue', m === 'auto' ? 'auto' : String(fixed)); } catch (e) {} if (fixed == null) { const want = ((((hue - START) % 360) + 360) % 360) / SPAN; let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; ease(mid) < Math.min(1, want) ? lo = mid : hi = mid; } t0 = performance.now() - lo * PERIOD * 1000; } run(); },
    PRESETS: [['auto', 'Automática'], ['24', 'Laranja'], ['42', 'Âmbar'], ['140', 'Verde'], ['175', 'Petróleo']],
    acc: () => hsl2rgb(hue, 100, 54).join(','),
    glit: () => hsl2rgb(hue, 100, 70).join(','),
    onChange: (f) => { subs.push(f); },
    refresh: run
  };
  apply(fixed != null ? fixed : START, true); run();
  new MutationObserver(run).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();
