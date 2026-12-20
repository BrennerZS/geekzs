/* GeekZS · movimento global: inclinação 3D de cartas, revelação em cascata, luz que segue o ponteiro.
   Só transform/opacity. Desliga com animações reduzidas, sem mouse fino ou na qualidade Eco. */
(() => {
  'use strict';
  const SEL = '.gcard,.cc,.card,.plan';
  const fine = matchMedia('(pointer:fine)').matches;
  const off = () => !window.GZ || (GZ.isReduced && GZ.isReduced()) || document.documentElement.dataset.quality === 'eco';

  /* inclinação: um listener só, delegado */
  let el = null, raf = 0, ev = null;
  function tick() {
    raf = 0; if (!el || !ev) return;
    const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    el.style.setProperty('--ry', ((x - .5) * 7).toFixed(2) + 'deg');
    el.style.setProperty('--rx', ((.5 - y) * 6).toFixed(2) + 'deg');
    el.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
  }
  function reset(c) { if (!c) return; c.classList.remove('tilting'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); }
  if (fine) {
    document.addEventListener('pointermove', e => {
      if (off() || e.pointerType !== 'mouse') return;
      const c = e.target.closest && e.target.closest(SEL);
      if (c !== el) { reset(el); el = c; }
      if (!c || c.matches('[data-notilt]') || c.querySelector('input,textarea,select')) return;
      c.classList.add('tilting'); ev = e; if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { reset(el); el = null; }, true);
  }

  /* revelação: marca cartas e blocos de cada view quando ela entra */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const t = en.target; t.classList.add('in'); io.unobserve(t); setTimeout(() => t.classList.remove('rv', 'in'), 1400); } }), { rootMargin: '0px 0px -8% 0px', threshold: .06 }) : null;
  function reveal(root) {
    if (!io || off()) return;
    let n = 0;
    root.querySelectorAll(SEL + ',.vhead + *,.tabs,.row-item,.lb-row').forEach(t => {
      if (t.classList.contains('rv')) return;
      t.style.setProperty('--i', String(Math.min(n++, 10)));
      t.classList.add('rv'); io.observe(t);
    });
  }
  const views = document.getElementById('views');
  if (views) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType === 1) { reveal(nd); } }))).observe(views, { childList: true, subtree: true });
  /* a home também (seções com cartas) */
  addEventListener('load', () => { const m = document.getElementById('main'); if (m) setTimeout(() => reveal(m), 100); });
})();
