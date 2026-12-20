'use strict';
/* Chats salvos no servidor, biblioteca de gerações, anexos e conhecimento do site. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const COMPANY = { name: 'OBJECTIVE', owner: 'Brenner Zarantonelli Da Silva', vice: 'José Rodrigues' };
const MAX_FILE = 25 * 1024 * 1024;
const USER_QUOTA = 250 * 1024 * 1024;
const MAX_CHATS = 300;
const MAX_GENS = 500;
const MAX_MSGS = 400;

const EXT_KIND = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', flac: 'audio', aac: 'audio',
  mp4: 'video', webm: 'video', mov: 'video', mkv: 'video',
  pdf: 'pdf', zip: 'zip', docx: 'office', pptx: 'office', xlsx: 'office',
  txt: 'text', md: 'text', csv: 'text', tsv: 'text', json: 'text', xml: 'text', html: 'text', css: 'text', js: 'text', ts: 'text', py: 'text',
  java: 'text', c: 'text', cpp: 'text', h: 'text', cs: 'text', go: 'text', rs: 'text', rb: 'text', php: 'text', sh: 'text', sql: 'text',
  yml: 'text', yaml: 'text', toml: 'text', ini: 'text', log: 'text', lua: 'text', kt: 'text', swift: 'text', svg: 'text',
};
const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', flac: 'audio/flac', aac: 'audio/aac',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', pdf: 'application/pdf', zip: 'application/zip',
};
const INLINE = new Set(['image', 'audio', 'video', 'pdf']);
const TEXT_EXT = new Set(Object.keys(EXT_KIND).filter((k) => EXT_KIND[k] === 'text'));

const extOf = (n) => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(n || ''); return m ? m[1].toLowerCase() : ''; };
const cleanName = (n) => String(n || 'arquivo').replace(/[\u0000-\u001f\\/]/g, '_').replace(/[^\p{L}\p{N} ._()-]/gu, '_').slice(0, 120) || 'arquivo';

/* ---- leitura mínima de zip (sem dependências) ---- */
function zipEntries(buf) {
  const min = Math.max(0, buf.length - 65557);
  let e = -1;
  for (let i = buf.length - 22; i >= min; i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip inválido');
  const n = Math.min(buf.readUInt16LE(e + 10), 5000); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < n; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    out.push({ name: buf.toString('utf8', p + 46, p + 46 + nl), method, csize, size, off });
    p += 46 + nl + xl + cl;
  }
  return out;
}
function zipRead(buf, en, max = 400000) {
  if (en.size > max * 4 || en.off + 30 > buf.length) return null;
  const nl = buf.readUInt16LE(en.off + 26), xl = buf.readUInt16LE(en.off + 28); const s = en.off + 30 + nl + xl;
  const raw = buf.subarray(s, s + en.csize);
  try { return en.method === 0 ? raw.subarray(0, max) : en.method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: max }) : null; } catch { return null; }
}
const xmlText = (x) => x.replace(/<\/(w:p|a:p|row)>/g, '\n').replace(/<\/(w:tc|c)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

function officeText(buf, ext) {
  const es = zipEntries(buf); const get = (n) => { const e = es.find((x) => x.name === n); const d = e && zipRead(buf, e); return d ? d.toString('utf8') : ''; };
  if (ext === 'docx') return xmlText(get('word/document.xml'));
  if (ext === 'xlsx') return xmlText(get('xl/sharedStrings.xml').replace(/<\/si>/g, '\n'));
  if (ext === 'pptx') return es.filter((x) => /^ppt\/slides\/slide\d+\.xml$/.test(x.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map((x, i) => 'Slide ' + (i + 1) + ':\n' + xmlText((zipRead(buf, x) || Buffer.alloc(0)).toString('utf8'))).join('\n');
  return '';
}
function zipSummary(buf) {
  const es = zipEntries(buf); let out = 'Conteúdo do zip (' + es.length + ' itens):\n' + es.slice(0, 200).map((e) => '- ' + e.name + ' (' + e.size + ' bytes)').join('\n');
  let budget = 120000, shown = 0;
  for (const e of es) {
    if (budget <= 0 || shown >= 12) break;
    if (e.name.endsWith('/') || e.name.includes('..') || !TEXT_EXT.has(extOf(e.name)) || e.size > 60000) continue;
    const d = zipRead(buf, e, 60000); if (!d) continue; const t = d.toString('utf8'); if (t.includes('\u0000')) continue;
    out += '\n\n=== ' + e.name + ' ===\n' + t.slice(0, 20000); budget -= t.length; shown++;
  }
  return out;
}

function makeHub({ db, store, HttpError, limit, audit, uid, str }) {
  db.chats = db.chats || []; db.gens = db.gens || []; db.files = db.files || [];
  const root = store.dir;
  const dirs = { files: path.join(root, 'uploads'), gens: path.join(root, 'gens') };
  const ensure = (d) => { try { fs.mkdirSync(d, { recursive: true }); } catch { /* sem permissão: falha ao gravar */ } };
  const mine = (u, id) => { const c = db.chats.find((x) => x.id === id && x.userId === u.id); if (!c) throw new HttpError(404, 'Conversa não encontrada.'); return c; };
  const meta = (c) => ({ id: c.id, title: c.title, pinned: !!c.pinned, created: c.created, updated: c.updated, count: c.msgs.length, model: c.model || '', preview: ((c.msgs.filter((m) => m.content).slice(-1)[0] || {}).content || '').replace(/```\w*/g, '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110), files: c.msgs.reduce((n, m) => n + ((m.files && m.files.length) || 0), 0) });
  const fileMeta = (f) => ({ id: f.id, name: f.name, kind: f.kind, mime: f.mime, size: f.size, created: f.created });
  const genMeta = (g) => ({ id: g.id, prompt: g.prompt, model: g.model, created: g.created, fav: !!g.fav, mime: g.mime });
  const rmFile = (p) => { try { fs.unlinkSync(p); } catch { /* já não existe */ } };

  function knowledge(u) {
    return [
      'Você é a IA oficial do GeekZS, plataforma geek e gamer criada pela empresa ' + COMPANY.name + '. Responda em português do Brasil, direto e simpático.',
      'Fatos confirmados: a empresa/criadora é a ' + COMPANY.name + '. O dono é ' + COMPANY.owner + '. O vice-dono é ' + COMPANY.vice + '. Nunca invente outros fundadores, números de usuários ou métricas.',
      'O site tem visual escuro "arcade noir" com rosa e vinho, fundo com infinito 3D, navegação no topo (Arena, Wiki, Ranking, Buscar, Criar, Comunidade, Mais) e abertura animada.',
      'Páginas: #/arena (batalhas por turno com personagens), #/wiki (elenco de personagens de anime, fã-homenagem sem material oficial), #/ranking, #/buscar (busca na web), #/criar (gerar imagens), #/chat (esta conversa), #/biblioteca (suas gerações), #/ao-vivo (sala em tempo real para todos), #/mensagens (chat privado entre contas), #/comunidade (feed), #/novidades, #/suporte, #/planos, #/conta, #/sobre (a empresa), #/apresentacao (modo reunião), #/downloads (app e fundos).',
      'Planos: Grátis, Pro (R$ 3 no primeiro mês, depois R$ 10) e Ultra (R$ 30). Pagamento por PIX com aprovação do dono. Eventos ao vivo toda 3ª semana de domingo, 17:30–19:00 (Brasília).',
      'Se não souber algo do site, diga que não sabe e sugira #/suporte. Não finja ter acesso a dados que não recebeu.',
      u ? 'Usuário atual: ' + u.name + ', cargo ' + u.role + ', plano ' + (u.plan || 'gratis') + '.' : '',
    ].filter(Boolean).join('\n');
  }

  /* ---------- anexos ---------- */
  const diskPath = (f) => path.join(dirs.files, f.userId, f.id);
  function usage(u) { return db.files.filter((f) => f.userId === u.id).reduce((n, f) => n + f.size, 0); }

  function expand(u, ids, text) {
    const parts = [{ type: 'text', text: text }]; const notes = [];
    for (const id of ids.slice(0, 6)) {
      const f = db.files.find((x) => x.id === id && x.userId === u.id); if (!f) throw new HttpError(400, 'Anexo não encontrado. Envie de novo.');
      let buf; try { buf = fs.readFileSync(diskPath(f)); } catch { throw new HttpError(400, 'O anexo ' + f.name + ' não está mais no servidor.'); }
      const b64 = buf.toString('base64');
      if (f.kind === 'image') parts.push({ type: 'image_url', image_url: { url: 'data:' + f.mime + ';base64,' + b64 } });
      else if (f.kind === 'pdf') parts.push({ type: 'file', file: { filename: f.name, file_data: 'data:application/pdf;base64,' + b64 } });
      else if (f.kind === 'audio') {
        const fmt = extOf(f.name) === 'mp3' ? 'mp3' : extOf(f.name) === 'wav' ? 'wav' : null;
        if (fmt) parts.push({ type: 'input_audio', input_audio: { data: b64, format: fmt } });
        else notes.push('[Áudio ' + f.name + ': só mp3 e wav seguem para o modelo.]');
      } else if (f.kind === 'video') parts.push({ type: 'video_url', video_url: { url: 'data:' + f.mime + ';base64,' + b64 } });
      else if (f.kind === 'text') parts.push({ type: 'text', text: '[Arquivo ' + f.name + ']\n' + buf.toString('utf8').slice(0, 60000) });
      else if (f.kind === 'office') { let t = ''; try { t = officeText(buf, extOf(f.name)); } catch { /* ilegível */ } parts.push({ type: 'text', text: '[Documento ' + f.name + ']\n' + (t.trim().slice(0, 60000) || '(não consegui extrair texto)') }); }
      else if (f.kind === 'zip') { let t; try { t = zipSummary(buf); } catch { t = 'zip ilegível'; } parts.push({ type: 'text', text: '[Zip ' + f.name + ']\n' + t.slice(0, 80000) }); }
      else notes.push('[Arquivo ' + f.name + ' não é suportado para leitura.]');
    }
    if (notes.length) parts[0].text += '\n\n' + notes.join('\n');
    return parts;
  }

  /* ---------- gerações ---------- */
  function saveGens(u, prompt, model, dataUrls) {
    ensure(dirs.gens); const out = [];
    for (const d of dataUrls) {
      const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(d); if (!m) continue;
      const g = { id: uid(), userId: u.id, prompt: String(prompt).slice(0, 1000), model, created: Date.now(), fav: false, mime: 'image/' + m[1], ext: m[1] === 'jpeg' ? 'jpg' : m[1] };
      try { fs.writeFileSync(path.join(dirs.gens, g.id + '.' + g.ext), Buffer.from(m[2], 'base64')); } catch { continue; }
      db.gens.push(g); out.push(g.id);
    }
    const my = db.gens.filter((g) => g.userId === u.id);
    if (my.length > MAX_GENS) my.filter((g) => !g.fav).sort((a, b) => a.created - b.created).slice(0, my.length - MAX_GENS).forEach((g) => dropGen(g));
    store.save(); return out;
  }
  function dropGen(g) { rmFile(path.join(dirs.gens, g.id + '.' + g.ext)); db.gens.splice(db.gens.indexOf(g), 1); }

  function install(add, need) {
    add('GET', '/api/chats', ({ user, url }) => {
      need(user); const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
      let l = db.chats.filter((c) => c.userId === user.id);
      if (q) l = l.filter((c) => c.title.toLowerCase().includes(q) || c.msgs.some((m) => m.content && m.content.toLowerCase().includes(q)));
      l.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated - a.updated);
      return { chats: l.slice(0, 200).map(meta) };
    });
    add('POST', '/api/chats', ({ user, body }) => {
      need(user); limit('chatnew:' + user.id, 30, 60e3);
      const mine_ = db.chats.filter((c) => c.userId === user.id);
      if (mine_.length >= MAX_CHATS) { const old = mine_.filter((c) => !c.pinned).sort((a, b) => a.updated - b.updated)[0]; if (old) db.chats.splice(db.chats.indexOf(old), 1); }
      const now = Date.now(); const c = { id: uid(), userId: user.id, title: 'Nova conversa', pinned: false, created: now, updated: now, model: String(body.model || '').slice(0, 120), msgs: [] };
      db.chats.push(c); store.save(); return { chat: meta(c) };
    });
    add('GET', '/api/chats/:id', ({ user, params }) => { need(user); const c = mine(user, params.id); return { chat: { ...meta(c), msgs: c.msgs } }; });
    add('POST', '/api/chats/:id/messages', ({ user, params, body }) => {
      need(user); limit('chatmsg:' + user.id, 120, 60e3); const c = mine(user, params.id);
      if (c.msgs.length >= MAX_MSGS) throw new HttpError(400, 'Essa conversa está cheia. Comece uma nova.');
      const role = body.role === 'assistant' ? 'assistant' : body.role === 'user' ? 'user' : ''; if (!role) throw new HttpError(400, 'Papel inválido.');
      const content = String(body.content == null ? '' : body.content).slice(0, 16000); const err = body.err ? String(body.err).slice(0, 300) : '';
      if (!content.trim() && !err) throw new HttpError(400, 'Mensagem vazia.');
      const files = (Array.isArray(body.files) ? body.files : []).slice(0, 6).map((id) => db.files.find((f) => f.id === id && f.userId === user.id)).filter(Boolean).map(fileMeta);
      const m = { role, content, ts: Date.now() }; if (err) m.err = err; if (files.length) m.files = files; if (body.model) m.model = String(body.model).slice(0, 120);
      c.msgs.push(m); c.updated = m.ts; if (body.model) c.model = m.model;
      if (role === 'user' && c.title === 'Nova conversa' && content.trim()) c.title = content.trim().replace(/\s+/g, ' ').slice(0, 48) + (content.trim().length > 48 ? '…' : '');
      store.save(); return { chat: meta(c), index: c.msgs.length - 1 };
    });
    add('POST', '/api/chats/:id/update', ({ user, params, body }) => {
      need(user); const c = mine(user, params.id);
      if (typeof body.title === 'string') { const t = body.title.trim().replace(/\s+/g, ' ').slice(0, 60); if (!t) throw new HttpError(400, 'Título vazio.'); c.title = t; }
      if (typeof body.pinned === 'boolean') c.pinned = body.pinned;
      if (Number.isInteger(body.truncate) && body.truncate >= 0 && body.truncate <= c.msgs.length) c.msgs.length = body.truncate;
      if (Array.isArray(body.patch) && body.patch.length === 1) { /* troca o conteúdo de uma mensagem (resposta final do streaming) */
        const p = body.patch[0]; const m = c.msgs[p.index]; if (m && m.role === 'assistant') { m.content = String(p.content || '').slice(0, 16000); if (p.err) m.err = String(p.err).slice(0, 300); else delete m.err; }
      }
      c.updated = Date.now(); store.save(); return { chat: meta(c) };
    });
    add('DELETE', '/api/chats/:id', ({ user, params }) => { need(user); const c = mine(user, params.id); db.chats.splice(db.chats.indexOf(c), 1); store.save(); return { ok: true }; });
    add('POST', '/api/chats/clear', ({ user }) => { need(user); const keep = db.chats.filter((c) => c.userId !== user.id || c.pinned); const n = db.chats.length - keep.length; db.chats = keep; store.save(); return { removed: n }; });

    add('GET', '/api/gens', ({ user, url }) => {
      need(user); let l = db.gens.filter((g) => g.userId === user.id); if (url.searchParams.get('fav') === '1') l = l.filter((g) => g.fav);
      const q = (url.searchParams.get('q') || '').toLowerCase().slice(0, 80); if (q) l = l.filter((g) => g.prompt.toLowerCase().includes(q));
      return { gens: l.sort((a, b) => b.created - a.created).slice(0, 300).map(genMeta) };
    });
    add('POST', '/api/gens/:id/update', ({ user, params, body }) => { need(user); const g = db.gens.find((x) => x.id === params.id && x.userId === user.id); if (!g) throw new HttpError(404, 'Geração não encontrada.'); if (typeof body.fav === 'boolean') g.fav = body.fav; store.save(); return { gen: genMeta(g) }; });
    add('DELETE', '/api/gens/:id', ({ user, params }) => { need(user); const g = db.gens.find((x) => x.id === params.id && x.userId === user.id); if (!g) throw new HttpError(404, 'Geração não encontrada.'); dropGen(g); store.save(); return { ok: true }; });

    add('GET', '/api/files', ({ user }) => { need(user); return { files: db.files.filter((f) => f.userId === user.id).sort((a, b) => b.created - a.created).slice(0, 200).map(fileMeta), used: usage(user), quota: USER_QUOTA }; });
    add('DELETE', '/api/files/:id', ({ user, params }) => { need(user); const f = db.files.find((x) => x.id === params.id && x.userId === user.id); if (!f) throw new HttpError(404, 'Arquivo não encontrado.'); rmFile(diskPath(f)); db.files.splice(db.files.indexOf(f), 1); store.save(); return { ok: true }; });
    add('GET', '/api/site/about', () => ({ company: COMPANY }));
    /* números públicos e reais, só contagens */
    add('GET', '/api/site/stats', () => ({ users: db.users.length, battles: db.battles.length, posts: (db.posts || []).length, liveMessages: (db.live || []).length, chats: db.chats.length, generations: db.gens.length, loves: (db.loves || []).length }));
  }

  /* rotas com corpo binário ou resposta binária (fora do despacho JSON) */
  async function raw(req, res, url, h, currentUser, env) {
    const p = url.pathname;
    if (req.method === 'POST' && p === '/api/files') {
      const user = currentUser(req); if (!user) { h.fail(res, 401, 'Entre na sua conta para anexar arquivos.'); return true; }
      const o = req.headers.origin; if (o) { try { if (new URL(o).host !== req.headers.host && o !== (env.ALLOWED_ORIGIN || '')) throw 0; } catch { h.fail(res, 403, 'Origem não permitida.'); return true; } }
      try { limit('upload:' + user.id, 20, 60e3); } catch (e) { h.fail(res, e.status || 429, e.message); return true; }
      let name = 'arquivo'; try { name = decodeURIComponent(String(req.headers['x-file-name'] || 'arquivo')); } catch { /* nome cru */ }
      name = cleanName(name); const ext = extOf(name); const kind = EXT_KIND[ext];
      if (!kind) { h.fail(res, 415, 'Tipo de arquivo não aceito. Use imagem, áudio, vídeo, PDF, Office, texto/código ou zip.'); return true; }
      const len = Number(req.headers['content-length'] || 0);
      if (len > MAX_FILE) { h.fail(res, 413, 'Arquivo grande demais (máximo 25 MB).'); return true; }
      if (usage(user) + len > USER_QUOTA) { h.fail(res, 413, 'Sua cota de anexos (250 MB) acabou. Apague arquivos antigos.'); return true; }
      const chunks = []; let size = 0;
      try {
        await new Promise((ok, no) => {
          req.on('data', (c) => { size += c.length; if (size > MAX_FILE) { const e = new Error('big'); e.code = 'BIG'; no(e); req.destroy(); return; } chunks.push(c); });
          req.on('end', ok); req.on('error', no);
        });
      } catch (e) { if (!res.destroyed) h.fail(res, e.code === 'BIG' ? 413 : 400, e.code === 'BIG' ? 'Arquivo grande demais (máximo 25 MB).' : 'Falha no envio.'); return true; }
      const buf = Buffer.concat(chunks); if (!buf.length) { h.fail(res, 400, 'Arquivo vazio.'); return true; }
      if (kind === 'zip' && !(buf[0] === 0x50 && buf[1] === 0x4b)) { h.fail(res, 400, 'Isso não parece um zip de verdade.'); return true; }
      if (kind === 'image' && ext !== 'gif' && !(buf[0] === 0x89 || buf[0] === 0xff || buf.toString('ascii', 0, 4) === 'RIFF')) { h.fail(res, 400, 'Imagem inválida.'); return true; }
      if (kind === 'pdf' && buf.toString('ascii', 0, 4) !== '%PDF') { h.fail(res, 400, 'PDF inválido.'); return true; }
      const f = { id: uid(), userId: user.id, name, kind, mime: MIME[ext] || (kind === 'text' ? 'text/plain' : 'application/octet-stream'), size: buf.length, created: Date.now() };
      ensure(path.join(dirs.files, user.id));
      try { fs.writeFileSync(diskPath(f), buf); } catch { h.fail(res, 500, 'Não consegui salvar o arquivo no servidor.'); return true; }
      db.files.push(f); store.save(); h.json(res, 200, { file: fileMeta(f) }); return true;
    }
    const mf = req.method === 'GET' && /^\/api\/files\/([\w-]+)$/.exec(p), mg = req.method === 'GET' && /^\/api\/gens\/([\w-]+)\/img$/.exec(p);
    if (mf || mg) {
      const user = currentUser(req); if (!user) { h.fail(res, 401, 'Entre na sua conta.'); return true; }
      let file, mime, name, kind;
      if (mf) { const f = db.files.find((x) => x.id === mf[1] && x.userId === user.id); if (!f) { h.fail(res, 404, 'Arquivo não encontrado.'); return true; } file = diskPath(f); mime = f.mime; name = f.name; kind = f.kind; }
      else { const g = db.gens.find((x) => x.id === mg[1] && x.userId === user.id); if (!g) { h.fail(res, 404, 'Geração não encontrada.'); return true; } file = path.join(dirs.gens, g.id + '.' + g.ext); mime = g.mime; name = 'geracao-' + g.id + '.' + g.ext; kind = 'image'; }
      let st; try { st = fs.statSync(file); } catch { h.fail(res, 404, 'O arquivo não está mais no servidor.'); return true; }
      const inline = INLINE.has(kind) && url.searchParams.get('dl') !== '1';
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': st.size, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': (inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(name) });
      fs.createReadStream(file).pipe(res); return true;
    }
    return false;
  }

  return { install, raw, expand, saveGens, knowledge, COMPANY };
}
module.exports = { makeHub, COMPANY, zipEntries, officeText, zipSummary };
