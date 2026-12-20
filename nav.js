/* GeekZS · navegação: indicador deslizante, menu "Mais" (padrão de divulgação, com Esc e clique fora) e rótulos acessíveis. */
(() => {
  'use strict';
  const nav = document.getElementById('navLinks'); if (!nav) return;
  const ind = nav.querySelector('.nav-ind'), moreBtn = document.getElementById('moreBtn'), panel = document.getElementById('morePanel');
  let hoverEl = null;
  const place = el => {
    if (!el || !el.offsetWidth) { ind.classList.remove('on'); return; }
    const a = nav.getBoundingClientRect(), b = el.getBoundingClientRect();
    ind.style.width = b.width + 'px'; ind.style.transform = 'translate3d(' + (b.left - a.left) + 'px,0,0)'; ind.classList.add('on');
  };
  const active = () => nav.querySelector('.nl[aria-current=page]') || (panel.querySelector('[aria-current=page]') ? moreBtn : null);
  const sync = () => place(hoverEl || active());
  nav.addEventListener('pointerover', e => { const el = e.target.closest('.nl'); if (el && el !== hoverEl) { hoverEl = el; sync(); } });
  nav.addEventListener('pointerleave', () => { hoverEl = null; sync(); });
  nav.addEventListener('focusin', e => { const el = e.target.closest('.nl'); if (el) { hoverEl = el; sync(); } });
  nav.addEventListener('focusout', () => { hoverEl = null; sync(); });
  new MutationObserver(sync).observe(document.getElementById('navbar'), { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
  addEventListener('resize', sync); document.fonts && document.fonts.ready.then(sync);
  setTimeout(sync, 60);

  const setMore = open => {
    panel.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open));
    if (open) { const first = panel.querySelector('a'); first && first.focus({ preventScroll: true }); }
  };
  moreBtn.addEventListener('click', () => setMore(panel.hidden));
  panel.addEventListener('click', e => { if (e.target.closest('a')) setMore(false); });
  document.addEventListener('pointerdown', e => { if (!panel.hidden && !e.target.closest('.more')) setMore(false); });
  document.addEventListener('keydown', e => {
    if (panel.hidden) return;
    if (e.key === 'Escape') { setMore(false); moreBtn.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const l = [...panel.querySelectorAll('a')], i = l.indexOf(document.activeElement); if (i >= 0) { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); } }
  });
  panel.addEventListener('focusout', e => { if (!panel.hidden && e.relatedTarget && !e.relatedTarget.closest('.more')) setMore(false); });
})();

/* tooltips: título vira data-tip (aparece em hover e foco, também no teclado) e sai do atributo title para não duplicar */
(() => {
  const set = () => document.querySelectorAll('.nav [title],.mobile-panel [title]').forEach((e) => { if (e.title && !e.dataset.tip) { e.dataset.tip = e.title; e.removeAttribute('title'); } });
  set(); new MutationObserver(set).observe(document.getElementById('navbar') || document.body, { childList: true, subtree: true });
})();
