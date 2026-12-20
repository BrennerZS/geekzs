/* GeekZS · Arena: voz, legendas e efeitos sonoros.
   Regras desta camada:
   - Só toca depois de um clique do jogador (política de reprodução dos navegadores).
   - Um canal de voz só: cada fala nova corta a anterior. Nunca duas vozes juntas.
   - Voz de personagem = arquivo em /assets/chars/<id>/voice/<categoria>-<n>.mp3 (o servidor diz quais existem
     em /api/characters → c.art.voices). Sem arquivo, usa a voz sintetizada do navegador (pt-BR) e deixa isso
     visível na interface. Sem nenhuma das duas, a fala fica só em legenda.
   - Efeitos sonoros são gerados na hora com Web Audio: nenhum arquivo, nenhum download. */
(() => {
  'use strict';
  const KEY = 'gz-aud';
  const S = { voice: true, sfx: true, subs: true, vol: 0.8 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sem armazenamento */ }
  S.vol = Math.min(1, Math.max(0, Number(S.vol) || 0));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ok */ } };
  let ctx = null, unlocked = false, cur = null, last = null, subs = [];
  const tts = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  function unlock() {
    if (unlocked) return true;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume(); } } catch (e) { /* sem WebAudio */ }
    try { if (tts) { const u = new SpeechSynthesisUtterance(''); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* ok */ }
    unlocked = true; subs.forEach((f) => f()); return true;
  }
  const hasAny = () => !!ctx || tts;

  /* ---------- efeitos sonoros sintetizados ---------- */
  function tone(f0, f1, dur, type, vol, at = 0) {
    if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, hp, at = 0) {
    if (!ctx) return; const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination); s.start(t);
  }
  const SFX = {
    select: () => tone(520, 760, 0.07, 'triangle', 0.10),
    hit: () => { noise(0.12, 0.30, 900); tone(180, 60, 0.14, 'sine', 0.35); },
    crit: () => { noise(0.2, 0.40, 600); tone(260, 50, 0.22, 'sawtooth', 0.28); tone(900, 300, 0.12, 'square', 0.10, 0.02); },
    special: () => { tone(220, 880, 0.35, 'sawtooth', 0.14); noise(0.3, 0.16, 2500, 0.08); },
    heal: () => { tone(520, 520, 0.12, 'sine', 0.14); tone(780, 780, 0.18, 'sine', 0.14, 0.1); },
    guard: () => { tone(300, 200, 0.12, 'square', 0.10); },
    stun: () => { tone(900, 200, 0.25, 'square', 0.12); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.16, i * 0.12)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.98, 0.3, 'sine', 0.16, i * 0.16))
  };
  function sfx(name) { if (!S.sfx || !unlocked || !ctx) return; try { (SFX[name] || SFX.select)(); } catch (e) { /* ok */ } }
  /* volume geral só vale para vozes; efeitos usam ganhos próprios, proporcionais */

  /* ---------- voz ---------- */
  function stopVoice() {
    if (cur) { try { cur.pause(); cur.src = ''; } catch (e) { /* ok */ } cur = null; }
    if (tts) try { speechSynthesis.cancel(); } catch (e) { /* ok */ }
  }
  const hashN = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  let ptVoice = null; const pickVoice = () => { if (!tts) return null; const v = speechSynthesis.getVoices(); return ptVoice = ptVoice || v.find((x) => /pt[-_]BR/i.test(x.lang)) || v.find((x) => /^pt/i.test(x.lang)) || null; };
  if (tts) try { speechSynthesis.onvoiceschanged = () => { ptVoice = null; }; } catch (e) { /* ok */ }
  const PITCH = { Tanque: 0.8, Bruto: 0.85, Atacante: 1.0, Assassino: 0.95, Estrategista: 1.05, Controle: 1.1, Mago: 1.15 };

  /* devolve como a fala foi dita: 'arquivo' | 'sintetizada' | 'legenda' */
  function speak(c, cat, text, n = 0) {
    last = { c, cat, text, n }; stopVoice();
    if (!S.voice || !unlocked || S.vol <= 0) return 'legenda';
    const files = c.art && c.art.voices && c.art.voices[cat];
    if (files) {
      const a = new Audio(`/assets/chars/${encodeURIComponent(c.id)}/voice/${cat}-${n % files}.mp3`); a.volume = S.vol; cur = a;
      a.onerror = () => { if (cur === a) { cur = null; synth(c, text); } };
      a.play().catch(() => { if (cur === a) { cur = null; synth(c, text); } }); return 'arquivo';
    }
    return synth(c, text);
  }
  function synth(c, text) {
    if (!tts) return 'legenda';
    try {
      const u = new SpeechSynthesisUtterance(text.replace(/[*_"]/g, '')); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'pt-BR';
      u.volume = S.vol; u.pitch = Math.min(2, Math.max(0.5, (PITCH[c.classe] || 1) + ((hashN(c.id) % 21) - 10) / 100)); u.rate = 1.02;
      speechSynthesis.speak(u); return 'sintetizada';
    } catch (e) { return 'legenda'; }
  }
  const replay = () => last ? speak(last.c, last.cat, last.text, last.n) : 'legenda';

  /* ---------- falas por categoria ----------
     Entrada, ataque, vitória e derrota vêm da ficha do personagem (lib/characters.js).
     As demais seguem o arquétipo (classe) e citam o golpe, o elemento e o adversário. */
  const L = {
    Atacante: { turno: ['Vamos com tudo!', 'Sem recuar, é agora.', 'Minha vez de avançar.'], especial: ['{move}! Segura essa!', 'Chegou a hora de {move}!', '{move}, com tudo!'], dano: ['Boa pancada…', 'Ainda não acabou!', 'Isso doeu, mas eu volto.'], taunt: ['É só isso, {opp}?', 'Vem mais forte, {opp}!', 'Eu aguento o dia inteiro.'], inter: ['{opp}, vou te mostrar o meu {elem}.', 'Então é você, {opp}. Ótimo.', 'Vamos ver quem aguenta mais, {opp}.'] },
    Assassino: { turno: ['Silêncio… agora.', 'Espero a brecha.', 'Um golpe basta.'], especial: ['{move}. Tarde demais.', 'Você não viu {move} chegar.', '{move}, sem aviso.'], dano: ['Me acharam…', 'Um arranhão.', 'Vou lembrar disso.'], taunt: ['Lento demais, {opp}.', 'Eu já estava atrás de você.', 'Respire fundo, {opp}.'], inter: ['{opp}, não vai dar tempo de piscar.', 'Seu ponto fraco, {opp}? Já achei.', 'Nada pessoal, {opp}.'] },
    Bruto: { turno: ['Chega de conversa!', 'Minha vez. Cuidado.', 'Hora de quebrar tudo.'], especial: ['{move}! Sente o peso!', 'Aguenta {move}!', '{move}, sem dó!'], dano: ['Hah! Fez cócegas!', 'Agora me irritou.', 'Ugh… de novo!'], taunt: ['Fraco, {opp}!', 'Corre, {opp}, se puder.', 'Quero ver aguentar mais um.'], inter: ['{opp}, prepare os ossos.', 'Quem fica de pé é quem manda, {opp}.', 'Vem, {opp}. Sem truques.'] },
    Controle: { turno: ['Tudo no tempo certo.', 'Sinta o campo mudar.', 'Peça por peça.'], especial: ['{move}. Você está preso.', 'Observe {move}.', '{move}: o jogo é meu.'], dano: ['Interessante…', 'Um desvio no plano.', 'Isso eu não previa.'], taunt: ['Previsível, {opp}.', 'Você dançou na minha mão.', 'Cada passo seu já estava anotado.'], inter: ['{opp}, o {elem} obedece a mim.', 'Vamos ver se você escapa, {opp}.', 'Já li seus movimentos, {opp}.'] },
    Estrategista: { turno: ['Calculando o próximo passo.', 'Hora de pensar três jogadas à frente.', 'Vamos com método.'], especial: ['{move}, exatamente como previsto.', 'Executando {move}.', '{move}: o plano funciona.'], dano: ['Ajustando o plano.', 'Um custo aceitável.', 'Anotado. Respondo agora.'], taunt: ['Seu padrão é claro, {opp}.', 'Mais uma falha sua, {opp}.', 'Você está jogando sozinho, {opp}.'], inter: ['{opp}, vou vencer sem pressa.', 'Boa sorte, {opp}. Vai precisar.', 'Estudei você, {opp}.'] },
    Tanque: { turno: ['Firme. Sem pressa.', 'Pode vir, eu seguro.', 'Meu ritmo, meu campo.'], especial: ['{move}! Ninguém passa!', 'Aguente {move}!', '{move}, e eu continuo de pé.'], dano: ['Isso nem arranhou.', 'Continuo aqui.', 'Mais forte que isso, por favor.'], taunt: ['Bate, {opp}. Eu espero.', 'Sua força acabou, {opp}?', 'Parede é parede, {opp}.'], inter: ['{opp}, você não passa por mim.', 'Experimente me mover, {opp}.', 'Vamos testar quem cede primeiro, {opp}.'] },
    Mago: { turno: ['O {elem} responde ao meu chamado.', 'Hora de conjurar.', 'Sinto a energia subir.'], especial: ['{move}! Que o {elem} desperte!', 'Recite comigo: {move}!', '{move}, em plena força!'], dano: ['Minha concentração balançou!', 'Ainda tenho magia de sobra.', 'Isso vai custar caro.'], taunt: ['Magia não perdoa, {opp}.', 'Já sentiu o {elem}, {opp}?', 'Falta estudo, {opp}.'], inter: ['{opp}, o {elem} já escolheu o vencedor.', 'Prepare-se, {opp}.', 'Que comece o encantamento, {opp}.'] }
  };
  const FALLBACK = L.Atacante;
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] || '');
  const KEYS = { turno: 'turno', especial: 'especial', dano: 'dano', taunt: 'taunt', interacao: 'inter' };
  /* devolve {text, n}. n escolhe a variação de forma determinística (turno, golpe), sem sorteio. */
  function line(c, cat, v = {}) {
    const n = v.n | 0, f = c.frases || {}; let pool;
    if (cat === 'entrada') pool = f.entrada ? [f.entrada] : ['Pronto para lutar!'];
    else if (cat === 'ataque') pool = f.ataque && f.ataque.length ? f.ataque : ['Toma essa!'];
    else if (cat === 'vitoria') pool = f.vitoria ? [f.vitoria] : ['Vitória!'];
    else if (cat === 'derrota') pool = f.derrota ? [f.derrota] : ['Eu volto mais forte…'];
    else { pool = (L[c.classe] || FALLBACK)[KEYS[cat]] || ['…']; if (cat === 'taunt' && f.taunt) pool = [f.taunt, ...pool]; }
    const text = fill(pool[n % pool.length], { move: v.move, opp: v.opp, elem: (c.elemento || '').toLowerCase() });
    return { text, n };
  }
  window.GZ = window.GZ || {};
  GZ.aud = { S, save, unlock, unlocked: () => unlocked, hasAny, speak, stopVoice, replay, sfx, line, canTts: tts, onUnlock: (f) => subs.push(f), CATS: ['entrada', 'turno', 'ataque', 'especial', 'dano', 'taunt', 'vitoria', 'derrota', 'interacao'] };
})();
