/* GeekZS · abertura. Canvas 2D com projeção 3D própria (sem biblioteca).
   Cena: um cometa desenha o símbolo do infinito como curva 3D enquanto a câmera gira,
   três órbitas com satélites surgem em profundidade, partículas convergem para a curva,
   uma onda de choque acende a marca. Tudo derivado do matiz vivo (GZTheme.acc()).
   Tempo da linha do tempo em ms "cheios"; `speed` < 1 comprime tudo (versão rápida). */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const E = { out: t => 1 - Math.pow(1 - t, 3), io: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) };

  /* curva: lemniscata com torção em z, para as duas voltas ficarem em profundidades diferentes */
  const NS = 168;
  const CURVE = Array.from({ length: NS + 1 }, (_, i) => {
    const u = i / NS * TAU, s = Math.sin(u), c = Math.cos(u), d = 1 + s * s;
    return [c / d, s * c / d, .5 * s];
  });
  const RINGS = [
    { ax: 1.15, bz: -.5, r: 1.12, w: .00055, off: 0 },
    { ax: .55, bz: .85, r: 1.0, w: -.0008, off: 2.1 },
    { ax: -.9, bz: 1.6, r: 1.24, w: .00042, off: 4.2 }
  ];

  function create(cv, opt) {
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 100, raf = 0, t0 = 0, speed = 1, running = false;
    let parts = [], sprite = null, spriteKey = '', dts = [], adapted = false, last = 0;

    const rgb = () => (window.GZTheme && GZTheme.acc && GZTheme.acc()) || '255,0,140';

    function makeSprite() {
      const key = rgb();
      if (key === spriteKey) return;
      spriteKey = key;
      const s = document.createElement('canvas'); s.width = s.height = 64;
      const g = s.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(.16, 'rgba(' + key + ',.9)');
      gr.addColorStop(.5, 'rgba(' + key + ',.22)');
      gr.addColorStop(1, 'rgba(' + key + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      sprite = s;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const r = cv.getBoundingClientRect();
      W = cv.width = Math.max(2, Math.round(r.width * dpr));
      H = cv.height = Math.max(2, Math.round(r.height * dpr));
      const a = opt.anchor && opt.anchor();
      if (a && a.width) {
        cx = (a.left + a.width / 2 - r.left) * dpr; cy = (a.top + a.height / 2 - r.top) * dpr;
        R = Math.min(a.width * .42, a.height * 1.2) * dpr;
      } else { cx = W / 2; cy = H / 2; R = Math.min(W, H) * .28; }
    }

    function seed() {
      const n = (opt.particles && opt.particles()) || 80, diag = Math.hypot(W, H) / 2;
      parts = Array.from({ length: n }, () => {
        const th = Math.random() * TAU, dist = diag * (.5 + Math.random() * .55);
        return { sx: cx + Math.cos(th) * dist, sy: cy + Math.sin(th) * dist * .8, u: Math.random() * TAU, d: Math.random() * 1500, dur: 1000 + Math.random() * 900, z: .5 + Math.random() };
      });
    }

    /* projeção: gira em Y e X, perspectiva simples */
    let SY = 0, SX = 0, cyaw = 1, syaw = 0, cpit = 1, spit = 0;
    function cam(ry, rx) { SY = ry; SX = rx; cyaw = Math.cos(ry); syaw = Math.sin(ry); cpit = Math.cos(rx); spit = Math.sin(rx); }
    function proj(x, y, z) {
      const x1 = x * cyaw + z * syaw, z1 = -x * syaw + z * cyaw;
      const y1 = y * cpit - z1 * spit, z2 = y * spit + z1 * cpit, s = 3.2 / (3.2 + z2);
      return [cx + x1 * R * s, cy + y1 * R * s, s];
    }
    const glow = (x, y, r, a) => { if (a <= .004) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };

    function frame(now) {
      raf = 0; if (!running) return;
      if (last) { dts.push(now - last); if (dts.length > 40) dts.shift(); }
      last = now;
      /* se a máquina não segura 40 fps, corta partículas pela metade uma única vez */
      if (!adapted && dts.length === 40 && dts.reduce((a, b) => a + b, 0) / 40 > 26) { adapted = true; parts = parts.slice(0, parts.length >> 1); }
      const T = (now - t0) / speed, col = spriteKey;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const sw = E.io(seg(T, 0, 3000));
      cam(1.28 * (1 - sw) + .3 * sw + .14 * Math.sin(T * .0009) * sw, .1 + .24 * sw);

      /* partículas convergindo */
      for (const p of parts) {
        const k = seg(T, p.d, p.d + p.dur); if (k <= 0 || k >= 1) continue;
        const e = E.out(k), t = proj(...CURVE[Math.floor(p.u / TAU * NS)]);
        const x = p.sx + (t[0] - p.sx) * e, y = p.sy + (t[1] - p.sy) * e;
        glow(x, y, (3 + 5 * p.z) * dpr, Math.sin(k * Math.PI) * .75);
      }

      /* curva */
      const P = E.io(seg(T, 250, 2350)), lit = Math.floor(P * NS), ign = E.out(seg(T, 2350, 3100));
      const pp = CURVE.map(c => proj(c[0], c[1], c[2]));
      if (lit > 1) {
        ctx.beginPath(); ctx.moveTo(pp[0][0], pp[0][1]);
        for (let i = 1; i <= lit; i++) ctx.lineTo(pp[i][0], pp[i][1]);
        ctx.lineWidth = (1.3 + 1.6 * ign) * dpr; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(' + col + ',' + (.26 + .6 * ign).toFixed(3) + ')'; ctx.stroke();
      }
      const comet = (head, len, str) => {
        for (let k = 0; k < len; k++) {
          const i = ((head - k) % NS + NS) % NS, j = (i + NS - 1) % NS, f = 1 - k / len;
          ctx.beginPath(); ctx.moveTo(pp[j][0], pp[j][1]); ctx.lineTo(pp[i][0], pp[i][1]);
          ctx.lineWidth = (1 + 3.4 * pp[i][2] * f) * dpr; ctx.strokeStyle = 'rgba(255,240,248,' + (Math.pow(f, 1.7) * str).toFixed(3) + ')'; ctx.stroke();
        }
        const h = pp[((head % NS) + NS) % NS];
        glow(h[0], h[1], 30 * dpr * h[2], str); glow(h[0], h[1], 9 * dpr * h[2], str);
      };
      if (P < 1) comet(lit, 46, clamp(P * 12));
      else comet(Math.floor(((T - 2350) / 2600 % 1) * NS), 34, .85 * seg(T, 2350, 2900));

      /* órbitas e satélites */
      RINGS.forEach((rg, i) => {
        const f = E.out(seg(T, 900 + i * 260, 1900 + i * 260)); if (f <= 0) return;
        const pts = [], cA = Math.cos(rg.ax), sA = Math.sin(rg.ax), cB = Math.cos(rg.bz), sB = Math.sin(rg.bz);
        const place = a => {
          const r = rg.r * (.55 + .45 * f); let x = r * Math.cos(a), y = 0, z = r * Math.sin(a);
          const y1 = y * cA - z * sA, z1 = y * sA + z * cA, x2 = x * cB - y1 * sB, y2 = x * sB + y1 * cB;
          return proj(x2, y2, z1);
        };
        for (let k = 0; k <= 72; k++) pts.push(place(k / 72 * TAU));
        ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
        ctx.lineWidth = dpr; ctx.strokeStyle = 'rgba(' + col + ',' + (.2 * f).toFixed(3) + ')'; ctx.stroke();
        const q = place(T * rg.w * 3 + rg.off);
        glow(q[0], q[1], 15 * dpr * q[2], f * .95); glow(q[0], q[1], 4.5 * dpr * q[2], f);
      });

      /* onda de choque e brilho da ignição */
      const sk = seg(T, 2350, 3200);
      if (sk > 0 && sk < 1) {
        ctx.beginPath(); ctx.ellipse(cx, cy, E.out(sk) * R * 2.2, E.out(sk) * R * 1.35, 0, 0, TAU);
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = 'rgba(' + col + ',' + ((1 - sk) * .55).toFixed(3) + ')'; ctx.stroke();
        glow(cx, cy, R * 1.5, (1 - sk) * .5);
      }
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    }

    return {
      start(sp) {
        speed = sp || 1; makeSprite(); resize(); seed(); dts = []; last = 0; adapted = false;
        running = true; t0 = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
      },
      stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); },
      resize() { if (running) { resize(); } }
    };
  }
  window.GZBoot = { create };
})();
