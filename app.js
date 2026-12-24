(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  // Refuse to run inside another site's frame (clickjacking).
  if (window.top !== window.self) { document.documentElement.hidden = true; return; }

  const PREFIX = 'gameshare-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
  // Codes: 4-20 of A-Z, 0-9, single dashes between (fits PeerJS id rules). Random codes are 6 letters/digits.
  const CODE_RE = /^(?=.{4,20}$)[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
  const normCode = s => String(s || '').toUpperCase().trim().replace(/[\s_]+/g, '-').replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20).replace(/-$/, '');
  // Two codes with the same key are the same code: dashes, O/0 and I/1 mix-ups don't matter. L is kept, random codes use it.
  const codeKey = code => code.replace(/-/g, '').replace(/O/g, '0').replace(/I/g, '1');
  const codePeerId = code => PREFIX + codeKey(code); // host and viewer must both build the PeerJS id here
  const CODES_MAX = 5;
  const FAV_MAX = 20;
  const NO_NAME = 'SELECT A NAME';
  const MAX_VIEWERS = 10;
  const UPLOAD_BUDGET = 16000000; // bits/s of video shared across all viewers
  const SOUNDS = ['sounds/laugh-squeaky.mp3', 'sounds/laugh-deep.mp3'];
  const SOUND_COOLDOWN = 30000;
  const GIF_MAX = 5 * 1024 * 1024;
  const GIF_PART = 11000; // raw bytes per chunk; base64 JSON stays under PeerJS' 16300-byte JSON limit
  const GIF_PARTS_MAX = Math.ceil(GIF_MAX / GIF_PART);
  const IMG_SIDE_MAX = 4096, IMG_PIXELS_MAX = 16e6;
  const GIF_GAP = 15000, MEGA_GAP = 30000; // stream-wide, so effects can't run back to back
  const MSG_WINDOW = 5000, MSG_MAX = 300;  // per viewer; above this the viewer is removed
  const TTS_GAP = 8000, TTS_MSG_MAX = 80;
  // Quality levels: height, frames per second, video bitrate.
  const QUALITY = {
    '1080p60': { h: 1080, fps: 60, br: 8000000, rank: 4 },
    '720p60': { h: 720, fps: 60, br: 5000000, rank: 3 },
    '720p30': { h: 720, fps: 30, br: 3000000, rank: 2 },
    '480p30': { h: 480, fps: 30, br: 1500000, rank: 1 }
  };
  const validQ = q => (q === 'auto' || Object.prototype.hasOwnProperty.call(QUALITY, q)) ? q : 'auto';
  const EFFECTS = ['coins', 'hearts', 'shake', 'party', 'gif', 'mega'];
  const CHAT_GAP = 700, DONATE_GAP = 4000;
  const PEER_OPTS = { config: { iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ] } };
  const EMOJIS = ['😂', '🤣', '😭', '😍', '🥰', '😎', '🤔', '😮', '😱', '😡', '🥶', '🤯', '🥳', '😴', '🤡', '💀',
    '👍', '👎', '👏', '🙏', '💪', '🫡', '🤝', '👀', '🔥', '💯', '❤️', '💔', '✨', '🎉', '🏆', '👑',
    '🎮', '🕹️', '⚔️', '🛡️', '💣', '💥', '🚀', '🍿', '🐸', '🐱', '🐐', '🤑', '💸', '😈', '🫠', '⚡'];

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  function showView(v) {
    $('home').hidden = v !== 'home';
    $('live').hidden = v === 'home';
    $('hostView').hidden = v !== 'host';
    $('watchView').hidden = v !== 'watch';
    $('netPill').textContent = v === 'host' ? '🔴 Live' : v === 'watch' ? '👀 Watching' : '🟢 Ready';
  }
  function setText(el, text, cls) { el.textContent = text; el.className = 'status' + (cls ? ' ' + cls : ''); }
  function cleanText(x, max) {
    return String(x == null ? '' : x).slice(0, max * 4).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim().slice(0, max);
  }
  const cleanName = x => cleanText(x, 20);
  function makeCode() {
    const a = new Uint32Array(6);
    crypto.getRandomValues(a);
    return Array.from(a, n => ALPHABET[n % ALPHABET.length]).join('');
  }
  function send(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) { /* closing */ } }

  // Ask for stereo, high-bitrate Opus so game audio sounds right (default is mono, voice-tuned).
  function stereoSdp(sdp) {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
    if (!m) return sdp;
    const pt = m[1];
    return sdp.replace(new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)'), (line, params) => {
      const extra = ['stereo=1', 'sprop-stereo=1', 'maxaveragebitrate=320000']
        .filter(p => !params.includes(p.split('=')[0] + '='));
      return extra.length ? line + ';' + extra.join(';') : line;
    });
  }

  // Image bytes -> MIME type, or null when it is not a GIF/WebP/PNG/JPEG.
  function sniffImage(b) {
    if (!b || b.length < 12) return null;
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
        b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
    return null;
  }
  // Width/height from the file header, so giant "image bombs" are refused before decoding.
  function imageDims(b) {
    const u16le = i => b[i] | (b[i + 1] << 8), u16be = i => (b[i] << 8) | b[i + 1];
    const u32be = i => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    const t = sniffImage(b);
    if (t === 'image/gif') return { w: u16le(6), h: u16le(8) };
    if (t === 'image/png') return b.length > 24 ? { w: u32be(16), h: u32be(20) } : null;
    if (t === 'image/webp' && b.length > 30) {
      const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
      if (kind === 'VP8 ') return { w: u16le(26) & 0x3fff, h: u16le(28) & 0x3fff };
      if (kind === 'VP8L') return { w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
      if (kind === 'VP8X') return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
      return null;
    }
    if (t === 'image/jpeg') {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const m = b[i + 1];
        if (m === 0xff) { i++; continue; }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16be(i + 7), h: u16be(i + 5) };
        i += 2 + u16be(i + 2);
      }
    }
    return null;
  }
  // MIME type if the bytes are a safe-to-show image (type + size + dimensions), else null.
  function checkImage(b) {
    if (!b || b.byteLength > GIF_MAX) return null;
    const type = sniffImage(b), d = type && imageDims(b);
    if (!d || !d.w || !d.h || d.w > IMG_SIDE_MAX || d.h > IMG_SIDE_MAX || d.w * d.h > IMG_PIXELS_MAX) return null;
    return type;
  }
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function unb64(s) { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function imageParts(bytes, id) {
    const n = Math.ceil(bytes.length / GIF_PART), out = [];
    for (let i = 0; i < n; i++) out.push({ type: 'gifpart', id, i, n, d: b64(bytes.subarray(i * GIF_PART, (i + 1) * GIF_PART)) });
    return out;
  }
  function sendImage(conn, bytes, id) { for (const m of imageParts(bytes, id)) send(conn, m); }
  // Collects one image at a time from chunks; returns the finished bytes or null. Bounded in size and count.
  function takePart(state, msg) {
    const { id, i, n, d } = msg;
    if (!Number.isInteger(id) || !Number.isInteger(n) || !Number.isInteger(i) || n < 1 || n > GIF_PARTS_MAX || i < 0 || i >= n ||
        typeof d !== 'string' || d.length > Math.ceil(GIF_PART / 3) * 4) return null;
    if (!state.cur || state.cur.id !== id || state.cur.n !== n) state.cur = { id, n, parts: new Array(n), got: 0, bytes: 0 };
    const c = state.cur;
    if (c.parts[i]) return null;
    let part;
    try { part = unb64(d); } catch (e) { state.cur = null; return null; }
    c.bytes += part.length;
    if (c.bytes > GIF_MAX) { state.cur = null; return null; }
    c.parts[i] = part;
    c.got++;
    if (c.got < n) return null;
    const out = new Uint8Array(c.bytes);
    let o = 0;
    for (const p of c.parts) { out.set(p, o); o += p.length; }
    state.done = { id, bytes: out };
    state.cur = null;
    return out;
  }
  function toBytes(x) {
    if (x instanceof ArrayBuffer) return new Uint8Array(x);
    if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
    return null;
  }

  if (typeof Peer === 'undefined' || typeof window.GSFX === 'undefined') {
    setText($('homeStatus'), 'Could not load the page scripts. Reload the page.', 'err');
    $('shareBtn').disabled = $('watchBtn').disabled = true;
    return;
  }
  const FX = window.GSFX;

  // ---------------- Theme, theatre, speech ----------------
  function applyTheme(theme) {
    document.body.classList.toggle('light', theme === 'light');
    $('themeBtn').textContent = theme === 'light' ? '🌙' : '☀️';
    $('themeBtn').title = theme === 'light' ? 'Dark mode' : 'Light mode';
  }
  let theme = store.get('gs-theme') === 'light' ? 'light' : 'dark'; // dark by default
  applyTheme(theme);
  $('themeBtn').onclick = () => { theme = theme === 'light' ? 'dark' : 'light'; store.set('gs-theme', theme); applyTheme(theme); };

  $('hostQuality').value = validQ(store.get('gs-hq'));
  $('hostQuality').onchange = e => { store.set('gs-hq', validQ(e.target.value)); retuneAll(); };
  $('viewerQuality').value = validQ(store.get('gs-vq'));
  $('viewerQuality').onchange = e => {
    const q = validQ(e.target.value);
    store.set('gs-vq', q);
    if (viewConn && viewConn.open) send(viewConn, { type: 'quality', q });
  };

  function syncViewButtons() {
    const th = document.body.classList.contains('theatre'), nc = document.body.classList.contains('nochat');
    for (const id of ['theatreBtn', 'hostTheatreBtn']) $(id).textContent = th ? 'Exit theatre' : 'Theatre';
    for (const id of ['chatToggleBtn', 'hostChatToggleBtn']) $(id).textContent = nc ? 'Show chat' : 'Hide chat';
    if (window.I18N) window.I18N.apply();
  }
  function toggleBody(cls) { document.body.classList.toggle(cls); syncViewButtons(); }
  for (const id of ['theatreBtn', 'hostTheatreBtn']) $(id).onclick = () => toggleBody('theatre');
  for (const id of ['chatToggleBtn', 'hostChatToggleBtn']) $(id).onclick = () => toggleBody('nochat');
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !document.body.classList.contains('theatre') || document.fullscreenElement) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || !$('emojiPicker').hidden) return;
    toggleBody('theatre');
  });
  function resetViewModes() { document.body.classList.remove('theatre', 'nochat'); syncViewButtons(); }

  // Text-to-speech for donations: a natural voice in the page language, never when muted.
  let voices = [];
  const loadVoices = () => { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener('voiceschanged', loadVoices); }
  const pageLang = () => (store.get('gs-lang') === 'pt-BR' ? 'pt-BR' : 'en');
  function pickVoice(lang) {
    const base = lang.slice(0, 2).toLowerCase();
    const same = voices.filter(v => (v.lang || '').toLowerCase().startsWith(base));
    const exact = same.filter(v => (v.lang || '').toLowerCase() === lang.toLowerCase());
    const pool = exact.length ? exact : same;
    return pool.find(v => /natural|neural|online/i.test(v.name)) || pool.find(v => /google/i.test(v.name)) || pool[0] || null;
  }
  function speakDonation(d, volume) {
    if (!('speechSynthesis' in window) || !(volume > 0)) return;
    if (speechSynthesis.pending) return; // one waiting line at most, so a burst can't pile up
    const lang = pageLang();
    const who = String(d.from).replace(/\s#[A-Z0-9]{4}$/, '');
    const amt = Number(d.amount).toLocaleString(lang, { maximumFractionDigits: 2 });
    const msg = String(d.msg || '').slice(0, TTS_MSG_MAX);
    const text = ((lang === 'pt-BR' ? who + ' doou ' + amt + ' reais. ' : who + ' donated ' + amt + ' reais. ') + msg)
      .replace(/[<>&]/g, ' '); // no speech markup
    const u = new SpeechSynthesisUtterance(text.slice(0, 140));
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.volume = Math.max(0, Math.min(1, volume));
    u.rate = 1;
    speechSynthesis.speak(u);
  }
  function stopSpeech() { try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  function viewerVolume() { const v = $('remote'); return v.muted ? 0 : v.volume; }
  function cancelIntro() { if (window.MTVIntro && window.MTVIntro.cancel) window.MTVIntro.cancel(); }
  function playIntro(volume) {
    const el = $('intro');
    const hide = () => { if (el) { el.hidden = true; el.replaceChildren(); } };
    if (!el || !window.MTVIntro) return hide();
    let p;
    try { p = window.MTVIntro.play(el, { volume }); } catch (e) { return hide(); }
    Promise.resolve(p).catch(hide);
    setTimeout(() => { if (!el.hidden) { cancelIntro(); hide(); } }, 5000); // never leave a black cover
  }

  // ---------------- Chat (shared by host and viewers) ----------------
  let chatSend = null; // set when live: host posts directly, viewer sends to host
  let lastChatSent = 0;

  function addChatLine(from, text, sys) {
    const log = $('chatLog');
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    const row = document.createElement('div');
    if (sys) {
      row.className = 'chat-sys';
      row.textContent = text;
    } else {
      row.className = 'chat-msg';
      const n = document.createElement('span');
      n.className = 'chat-name';
      n.textContent = from + ': ';
      const t = document.createElement('span');
      t.className = 'chat-text';
      t.textContent = text;
      row.append(n, t);
    }
    log.appendChild(row);
    while (log.childElementCount > 200) log.firstElementChild.remove();
    if (nearBottom) log.scrollTop = log.scrollHeight;
  }

  function buildEmojiPicker() {
    const pick = $('emojiPicker');
    pick.replaceChildren();
    for (const e of EMOJIS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = e;
      b.title = e;
      b.onclick = () => {
        const inp = $('chatIn');
        const s = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
        const end = inp.selectionEnd == null ? s : inp.selectionEnd;
        inp.value = (inp.value.slice(0, s) + e + inp.value.slice(end)).slice(0, 200);
        inp.focus();
        const pos = Math.min(s + e.length, inp.value.length);
        inp.setSelectionRange(pos, pos);
      };
      pick.appendChild(b);
    }
  }
  buildEmojiPicker();
  $('emojiBtn').onclick = e => { e.stopPropagation(); $('emojiPicker').hidden = !$('emojiPicker').hidden; };
  document.addEventListener('click', e => {
    if (!$('emojiPicker').hidden && !$('emojiPicker').contains(e.target)) $('emojiPicker').hidden = true;
  });
  $('chatForm').addEventListener('submit', e => {
    e.preventDefault();
    const text = cleanText($('chatIn').value, 200);
    if (!text || !chatSend) return;
    if (Date.now() - lastChatSent < CHAT_GAP + 50) return; // keep the text; host would drop it
    lastChatSent = Date.now();
    chatSend(text);
    $('chatIn').value = '';
    $('emojiPicker').hidden = true;
  });

  function playClip(i, volume) {
    if (!(i === 0 || i === 1) || volume <= 0) return;
    const a = new Audio(SOUNDS[i]);
    a.volume = Math.max(0, Math.min(1, volume));
    a.play().catch(() => {});
  }

  function showDonation(container, d) {
    if (d.effect !== 'none') {
      let gifUrl = null;
      if (d.gif && d.gifType) {
        container.querySelectorAll('.fx-gif').forEach(e => e.remove());
        gifUrl = URL.createObjectURL(new Blob([d.gif], { type: d.gifType }));
      }
      FX.play(container, { effect: d.effect, from: d.from, amount: d.amount, msg: d.msg, gifUrl });
      if (gifUrl) setTimeout(() => URL.revokeObjectURL(gifUrl), 15000);
    }
    addChatLine('', '💸 ' + d.from + ' donated ' + FX.formatBRL(d.amount) + (d.msg ? ': ' + d.msg : ''), true);
  }

  // ---------------- Fixed codes (all of them work while sharing) ----------------
  let myCodes = []; // newest first
  function validCodes(a) {
    const seen = new Set();
    return a.filter(c => typeof c === 'string').map(normCode).filter(c => {
      if (!CODE_RE.test(c) || seen.has(codeKey(c))) return false;
      seen.add(codeKey(c));
      return true;
    }).slice(0, CODES_MAX);
  }
  function parseCodes(json) { // [] when missing or damaged
    try { const a = JSON.parse(json); return Array.isArray(a) ? validCodes(a) : []; } catch (e) { return []; }
  }
  function loadCodes() {
    let a = parseCodes(store.get('gs-codes'));
    // Nothing usable saved: keep this page's list (private mode) or the single code older versions saved.
    if (!a.length) a = validCodes(myCodes.length ? myCodes : [store.get('gs-code')]);
    return a.length ? a : [makeCode()];
  }
  // Another tab changed the list. Only codes really deleted there stop working here; a cleared or damaged list changes nothing.
  // Never write to storage in here, or two tabs could keep answering each other.
  window.addEventListener('storage', e => {
    if (e.key !== 'gs-codes') return;
    const now = parseCodes(e.newValue).map(codeKey), before = parseCodes(e.oldValue).map(codeKey);
    if (!now.length) return;
    myCodes = parseCodes(e.newValue);
    renderCodes();
    for (const h of [...hostCodes]) {
      const k = codeKey(h.code);
      if (before.includes(k) && !now.includes(k)) dropHostCode(h);
    }
  });
  function saveCodes(a) {
    myCodes = a;
    store.set('gs-codes', JSON.stringify(a));
    store.set('gs-code', a[0]); // so a removed code can't come back from the old single-code key
    renderCodes();
  }
  function codeLabel(text, masked) {
    const c = document.createElement('span');
    c.className = masked ? 'my-code masked' : 'my-code'; // i18n.js never translates a real code, only a masked label
    c.textContent = text;
    return c;
  }
  function codeChip(codeEl, label, title, onclick) {
    const wrap = document.createElement('span');
    wrap.className = 'fav';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ghost fav-del'; b.textContent = label;
    b.title = title; b.setAttribute('aria-label', title);
    b.onclick = () => onclick(b);
    wrap.append(codeEl, b);
    return wrap;
  }
  function renderCodes() {
    $('myCodes').replaceChildren(...myCodes.map(code => codeChip(codeLabel(code), '✕', 'Remove code', () => removeCode(code))));
  }
  function addCode(code, random) {
    const codes = loadCodes(); // read again: another tab may have changed the list
    if (codes.some(c => codeKey(c) === codeKey(code))) { setText($('homeStatus'), 'You already have that code. Dashes, O/0 and I/1 count as the same.', 'warn'); return false; }
    if (codes.length >= CODES_MAX) { setText($('homeStatus'), 'You can save up to 5 codes. Remove one first.', 'warn'); return false; }
    saveCodes([code, ...codes]);
    const weak = !random && (codeKey(code).length < 8 || /^[A-Z-]+$/.test(code));
    setText($('homeStatus'), weak ? 'Easy to guess: ' + code + '. Add numbers or make it longer to keep strangers out.' : 'New code ready: ' + code, weak ? 'warn' : 'ok');
    return true;
  }
  function removeCode(code) {
    if (hostCodes.length) return;
    if (loadCodes().length < 2) return setText($('homeStatus'), 'You need at least one code. Add a new one first, then remove this one.', 'warn');
    if (!confirm('Remove the code ' + code + '? It stops working, and friends who use it will need another one.')) return;
    const left = loadCodes().filter(c => codeKey(c) !== codeKey(code));
    if (!left.length) return;
    saveCodes(left);
    setText($('homeStatus'), 'Code removed: ' + code, 'ok');
  }
  saveCodes(loadCodes());
  $('newCodeBtn').onclick = () => { if (!hostCodes.length) addCode(makeCode(), true); };
  function useCustomCode() {
    if (hostCodes.length) return;
    const c = normCode($('customCodeIn').value);
    if (!CODE_RE.test(c) || codeKey(c).length < 4) return setText($('homeStatus'), 'Codes use 4-20 letters, numbers or dashes.', 'err'); // dashes don't count
    if (addCode(c)) $('customCodeIn').value = '';
  }
  $('setCodeBtn').onclick = useCustomCode;
  $('customCodeIn').addEventListener('keydown', e => { if (e.key === 'Enter') useCustomCode(); });

  // ---------------- Host (the one sharing) ----------------
  let hostCodes = []; // while sharing, one per saved code: { code, label (what the live page shows), peer, chip, dead, note, cls }
  let screenStream = null, shareMode = 'window', sharing = false, soundUntil = 0;
  let lastTtsAt = 0;
  let lastGifAt = 0, lastMegaAt = 0, opening = 0, gifSeq = 1;
  const viewers = new Map(); // peerId -> { call, conn, name, via (the hostCodes entry they joined through), lastChat, lastDonate }
  const blocked = new Set(); // peerIds removed this session
  const VIDEO = { frameRate: { ideal: 60, max: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } };
  const AUDIO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2, sampleRate: 48000 };

  // Game window: Chrome/Edge 141+ can send only that window's sound (windowAudio: 'window').
  function pickGameWindow(withVideo) {
    return navigator.mediaDevices.getDisplayMedia({
      video: withVideo ? VIDEO : true,
      audio: AUDIO,
      windowAudio: 'window',
      systemAudio: 'exclude',
      monitorTypeSurfaces: 'exclude',
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include'
    });
  }

  async function getObsCamera() {
    const listCams = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    let cams = await listCams();
    if (cams.length && cams.every(d => !d.label)) { // names hidden until camera permission is given once
      let probe = null;
      try { probe = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); }
      finally { if (probe) probe.getTracks().forEach(t => t.stop()); }
      cams = await listCams();
    }
    // Exact OBS name only, so a real webcam (e.g. "OBSBOT") is never picked by mistake.
    const obs = cams.find(d => /^obs virtual camera/i.test(d.label.trim()));
    if (!obs) throw new Error('OBS Virtual Camera not found. In OBS, click "Start Virtual Camera" first.');
    return navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: obs.deviceId }, ...VIDEO } });
  }

  async function startShare() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      return setText($('homeStatus'), 'This browser cannot share the screen. Use Chrome or Edge on Windows.', 'err');
    }
    if (sharing) return;
    sharing = true;
    $('shareBtn').disabled = true;
    shareMode = (document.querySelector('input[name=mode]:checked') || {}).value || 'window';
    let stream;
    try {
      if (shareMode === 'screen') {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: VIDEO, audio: AUDIO, systemAudio: 'include', windowAudio: 'system',
          selfBrowserSurface: 'exclude', surfaceSwitching: 'include'
        });
      } else if (shareMode === 'obs') {
        const cam = await getObsCamera();
        setText($('homeStatus'), 'OBS camera found. Now pick the GAME window so only its sound is sent.');
        let snd = null;
        try { snd = await pickGameWindow(false); } catch (e) { /* no sound picked: video only */ }
        stream = new MediaStream(cam.getVideoTracks());
        if (snd) {
          snd.getVideoTracks().forEach(t => t.stop()); // only its sound is used
          snd.getAudioTracks().forEach(t => stream.addTrack(t));
        }
      } else {
        stream = await pickGameWindow(true);
      }
    } catch (e) {
      return setText($('homeStatus'), e.name === 'NotAllowedError' ? 'Sharing was cancelled.' : 'Could not start sharing: ' + e.message, 'err');
    } finally {
      sharing = false;
      $('shareBtn').disabled = false;
    }
    startHost(stream);
  }

  const NO_AUDIO_HELP = {
    window: 'Game sound: OFF. Update Chrome/Edge (141 or newer), pick the game in the Window tab, and keep "Share audio" on. Or use Entire screen.',
    screen: 'Game sound: OFF. Click Stop, Start sharing again, choose Entire screen and turn on "Also share system audio".',
    obs: 'Game sound: OFF. Stop, start again and, after OBS is found, pick the game window with "Share audio" on.'
  };
  const AUDIO_ON = { window: 'Game sound: ON (game only)', screen: 'Game sound: ON (all PC sound)', obs: 'Game sound: ON (game only, video from OBS)' };

  function startHost(stream) {
    if (screenStream && screenStream !== stream) screenStream.getTracks().forEach(t => t.stop());
    screenStream = stream;
    const v = stream.getVideoTracks()[0];
    const a = stream.getAudioTracks()[0];
    if (v && 'contentHint' in v) v.contentHint = 'motion';
    if (a && 'contentHint' in a) a.contentHint = 'music';
    showView('host');
    $('chatLog').replaceChildren();
    $('preview').srcObject = stream;
    if (a) setText($('audioStatus'), AUDIO_ON[shareMode] || 'Game sound: ON', 'ok');
    else setText($('audioStatus'), NO_AUDIO_HELP[shareMode] || NO_AUDIO_HELP.screen, 'warn');
    if (v) v.addEventListener('ended', stopShare);
    if (a) a.addEventListener('ended', () => { if (screenStream === stream) setText($('audioStatus'), 'Game sound stopped. Click Stop and start again to get sound back.', 'warn'); });
    const hostName = (cleanName($('nameIn').value) || 'Streamer') + ' ⭐';
    chatSend = text => postChat(hostName, text);
    saveCodes(loadCodes()); // another tab may have changed the list
    // On Entire screen viewers see this page too, so the codes are hidden (numbered in the order of the saved list).
    const masked = shareMode === 'screen';
    hostCodes = myCodes.map((code, i) => {
      const label = masked ? 'Code ' + (i + 1) + ' ••••' : code;
      return { code, label, masked, peer: null, chip: codeChip(codeLabel(label, masked), 'Copy', 'Copy code', b => copyCode(code, b)), dead: false, note: '', cls: '' };
    });
    $('codeOut').replaceChildren(...hostCodes.map(h => h.chip));
    renderCodeProblems();
    setText($('hostStatus'), 'Getting your code ready…');
    if (shareMode !== "screen") playIntro(1); // on Entire screen it would be captured into the stream
    for (const h of hostCodes) createHostPeer(h, 0);
  }

  // Tells the host which code is not working; the other codes carry on.
  function setCodeNote(h, note, cls) { h.note = note; h.cls = cls || ''; renderCodeProblems(); }
  function renderCodeProblems() {
    const rows = [];
    for (const h of hostCodes) {
      h.chip.classList.toggle('bad', !!h.note);
      if (!h.note) continue;
      const row = document.createElement('p');
      const t = document.createElement('span');
      t.textContent = h.note;
      row.append(codeLabel(h.label, h.masked), ' ', t);
      row.className = 'status ' + h.cls;
      rows.push(row);
    }
    $('codeProblems').replaceChildren(...rows);
    if (screenStream && hostCodes.every(h => h.dead)) setText($('hostStatus'), 'None of your codes are working. Click Stop and start again.', 'err');
  }
  // The code was deleted in another tab: its viewers leave and nobody else gets in with it.
  function dropHostCode(h) {
    hostCodes = hostCodes.filter(x => x !== h); // first, so its retries and reconnects stop
    for (const [id, v] of [...viewers]) if (v.via === h) dropViewer(id);
    h.peer.destroy();
    h.chip.remove();
    renderCodeProblems();
  }

  function createHostPeer(h, tries) {
    const peer = new Peer(codePeerId(h.code), PEER_OPTS);
    const mine = () => h.peer === peer && hostCodes.includes(h);
    let opened = false;
    h.peer = peer;
    peer.on('open', () => {
      if (!mine()) return;
      opened = true;
      h.dead = false;
      setCodeNote(h, '');
      // Back after a drop: a call that never connected may have been lost on the way, so call again.
      for (const [id, v] of viewers) {
        if (v.via !== h) continue;
        const lost = v.call, pc = lost && lost.peerConnection;
        if (pc && !/^(new|connecting)$/.test(pc.connectionState)) continue;
        callViewer(id);
        if (lost && v.call !== lost) lost.close();
        if (v.oldCall) { clearTimeout(v.oldTimer); v.oldTimer = setTimeout(() => settleRecall(v), 8000); } // full time for the new call
      }
      renderPeople();
    });
    peer.on('connection', conn => {
      // JSON only: PeerJS' binary chunking has no size limits, so binary connections are refused.
      if (conn.serialization !== 'json' || opening >= 5) { conn.close(); return; }
      opening++;
      let counted = true;
      const settle = () => { if (counted) { counted = false; opening--; } };
      setTimeout(settle, 15000);
      conn.on('close', settle);
      conn.on('open', () => {
        settle();
        if (!mine()) return conn.close();
        const id = conn.peer;
        if (viewers.has(id) || blocked.has(id)) {
          if (blocked.has(id)) send(conn, { type: 'kicked' });
          setTimeout(() => conn.close(), 500);
          return;
        }
        if (viewers.size >= MAX_VIEWERS) {
          send(conn, { type: 'full' });
          setTimeout(() => conn.close(), 500);
          return;
        }
        const raw = cleanName(conn.metadata && conn.metadata.name).replace(/⭐|donated|played a laugh/gi, '').trim();
        const name = (raw || 'Viewer') + ' #' + id.slice(-4).toUpperCase();
        addViewer(id, conn, name, h);
        conn.on('data', msg => onViewerData(id, conn, msg));
        conn.on('close', () => { const v = viewers.get(id); if (v && v.conn === conn) dropViewer(id); });
      });
    });
    // Wait a moment first: PeerJS also fires this halfway through destroy(), and reconnecting there would leave a
    // stray connection holding the code. It also stops several codes from hammering the server when the network drops.
    peer.on('disconnected', () => { setTimeout(() => { if (mine() && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1000); });
    peer.on('error', err => {
      if (!mine()) return;
      // The fixed code can stay reserved for a moment after the last share; wait and retry.
      if (err.type === 'unavailable-id' && !opened) {
        peer.destroy();
        if (tries < 20) {
          setCodeNote(h, tries < 3
            ? 'Your code is still being released from last time… retrying (' + (tries + 1) + '/20)'
            : 'That code looks taken. If someone else uses it, click Stop and pick another code.', 'warn');
          setTimeout(() => { if (mine()) createHostPeer(h, tries + 1); }, 3000);
        } else {
          h.dead = true;
          setCodeNote(h, 'That code is taken. Click Stop and pick another code.', 'err');
        }
        return;
      }
      if (err.type === 'peer-unavailable') return; // a viewer left mid-handshake
      if (!opened) h.dead = true;
      setCodeNote(h, 'Connection problem (' + err.type + '). Stop and start again.', 'err');
    });
  }

  let lastRecallAny = 0;
  function closeOldCall(v) {
    clearTimeout(v.oldTimer);
    const old = v.oldCall;
    v.oldCall = null;
    try { if (old) old.close(); } catch (e) { /* ignore */ }
  }
  // The viewer never answered the new call but still gets the old one: keep the old video instead of cutting them off.
  function settleRecall(v) {
    const call = v.call, old = v.oldCall;
    const pc = call && call.peerConnection, oldPc = old && old.peerConnection;
    if (!oldPc || oldPc.connectionState !== 'connected' || (pc && pc.remoteDescription)) return closeOldCall(v);
    v.call = old;
    v.oldCall = null;
    if (call) call.close();
  }
  function callViewer(id) {
    const v = viewers.get(id);
    if (!v || !screenStream || !v.via.peer.open) return;
    // Call from the code they typed: viewers refuse video from any other.
    const call = v.via.peer.call(id, screenStream, { sdpTransform: stereoSdp });
    v.call = call;
    const pc = call.peerConnection;
    let lostTimer = null;
    const mine = () => viewers.get(id) === v && v.call === call; // ignore events from a replaced call
    if (pc) pc.addEventListener('connectionstatechange', () => {
      if (!mine()) return;
      const st = pc.connectionState;
      clearTimeout(lostTimer);
      if (st === 'connected') { retuneAll(); if (v.oldCall) setTimeout(() => closeOldCall(v), 1500); }
      else if (st === 'disconnected') lostTimer = setTimeout(() => { if (mine()) dropViewer(id); }, 10000);
      else if (st === 'failed' || st === 'closed') dropViewer(id);
    });
    call.on('close', () => { if (mine()) dropViewer(id); });
    call.on('error', () => { if (mine()) dropViewer(id); });
  }
  function addViewer(id, conn, name, via) {
    viewers.set(id, { call: null, conn, name, via, lastChat: 0, lastDonate: 0, img: {}, msgs: [] });
    callViewer(id);
    renderPeople();
    addChatLine('', '👋 ' + name + ' joined', true);
    broadcast({ type: 'sys', text: '👋 ' + name + ' joined' }, id);
    const left = soundUntil - Date.now();
    if (left > 0) send(conn, { type: 'cooldown', ms: left });
  }

  function broadcast(msg, exceptId) {
    for (const [id, v] of viewers) if (id !== exceptId) send(v.conn, msg);
  }

  function postChat(from, text) {
    addChatLine(from, text);
    broadcast({ type: 'chat', from, text });
  }

  function onViewerData(id, conn, msg) {
    const v = viewers.get(id);
    if (!v || v.conn !== conn) return;
    const now = Date.now();
    if (msg && msg.type === 'gifpart') {
      v.imgBytes = (now - (v.imgSince || 0) > GIF_GAP) ? 0 : (v.imgBytes || 0);
      if (!v.imgBytes) v.imgSince = now;
      v.imgParts = v.imgBytes ? (v.imgParts || 0) + 1 : 1;
      v.imgBytes += Math.max(512, typeof msg.d === 'string' ? msg.d.length : 0);
      // ~2 full images per 15 s, counted by size and by number of chunks
      if (v.imgBytes > GIF_MAX * 2 * 1.4 || v.imgParts > GIF_PARTS_MAX * 2 + 10) { kickViewer(id); return; }
      takePart(v.img, msg);
      return;
    }
    v.msgs.push(now);
    while (v.msgs.length && now - v.msgs[0] > MSG_WINDOW) v.msgs.shift();
    if (v.msgs.length > MSG_MAX) { kickViewer(id); return; } // flooding
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'quality') {
      const q = validQ(msg.q);
      if (q === v.q || now - (v.lastQ || 0) < 2000) return;
      v.lastQ = now;
      v.q = q;
      const pc = v.call && v.call.peerConnection;
      if (pc && pc.connectionState === 'connected') tuneSenders(pc, v);
    } else if (msg.type === 'recall') {
      if (now - (v.lastRecall || 0) < 15000 || now - lastRecallAny < 3000 || !screenStream || v.oldCall || !v.via.peer.open) return;
      v.lastRecall = now;
      lastRecallAny = now;
      v.oldCall = v.call;
      callViewer(id); // new video first; the viewer switches to it, then the old one is closed
      v.oldTimer = setTimeout(() => settleRecall(v), 8000);
    } else if (msg.type === 'chat') {
      if (now - v.lastChat < CHAT_GAP) return;
      const text = cleanText(msg.text, 200);
      if (!text) return;
      v.lastChat = now;
      postChat(v.name, text);
    } else if (msg.type === 'donate') {
      if (now - v.lastDonate < DONATE_GAP) return send(conn, { type: 'notice', text: 'One donation every 4 seconds.' });
      const amount = Number(msg.amount);
      if (!Number.isFinite(amount) || amount < 1 || amount > 1e12) return;
      v.lastDonate = now;
      let effect = FX.tierFor(amount), gif = null, gifType = null;
      if (effect === 'gif') {
        if (v.img.done && v.img.done.id === msg.gifId) { gif = v.img.done.bytes; gifType = checkImage(gif); }
        v.img.done = null;
        if (!gifType || now - lastGifAt < (viewers.size > 3 ? GIF_GAP * 2 : GIF_GAP)) { gif = null; gifType = null; effect = 'party'; }
        else lastGifAt = now;
      } else if (effect === 'mega') {
        if (now - lastMegaAt < MEGA_GAP) effect = 'party'; else lastMegaAt = now;
      }
      if (!$('allowFx').checked) { effect = 'none'; gif = null; gifType = null; }
      const d = { from: v.name, amount: Math.round(amount * 100) / 100, msg: cleanText(msg.msg, 100), effect, gif, gifType };
      showDonation($('hostFx'), d);
      // Stream-wide gap so one person cannot hog the voice.
      const tts = $('allowTts').checked && now - lastTtsAt >= TTS_GAP;
      if (tts) lastTtsAt = now;
      if (tts) speakDonation(d, 1);
      // Entire-screen mode already sends the host's PC sound, so viewers must not play it a second time.
      const local = shareMode !== 'screen';
      const gifId = gif ? gifSeq++ : 0;
      const parts = gif ? imageParts(gif, gifId) : [];
      for (const w of viewers.values()) {
        for (const m of parts) send(w.conn, m);
        send(w.conn, { type: 'donate', from: d.from, amount: d.amount, msg: d.msg, effect, gifId, tts, local });
      }
    } else if (msg.type === 'sound') {
      if (!$('allowSounds').checked) return send(conn, { type: 'notice', text: 'The streamer turned laugh sounds off.' });
      if (now < soundUntil) return send(conn, { type: 'cooldown', ms: soundUntil - now });
      soundUntil = now + SOUND_COOLDOWN;
      const clip = Math.random() < 0.5 ? 0 : 1;
      playClip(clip, 1);
      addChatLine('', '🔊 ' + v.name + ' played a laugh', true);
      broadcast({ type: 'sound', clip, from: v.name, ms: SOUND_COOLDOWN, local: shareMode !== 'screen' });
    }
  }

  function kickViewer(id) {
    const v = viewers.get(id);
    if (!v) return;
    send(v.conn, { type: 'kicked' });
    blocked.add(id);
    dropViewer(id, 500);
    setTimeout(() => setText($('hostStatus'), 'Removed. To keep them out: Stop, then delete the code they used (' + v.via.label + ') and any other code they know.', 'warn'), 600);
  }

  function dropViewer(id, delay) {
    const v = viewers.get(id);
    if (!v) return;
    viewers.delete(id);
    setTimeout(() => { closeOldCall(v); if (v.call) v.call.close(); v.conn.close(); }, delay || 0);
    renderPeople();
    retuneAll();
    addChatLine('', '🚪 ' + v.name + ' left', true);
  }

  let retuneTimer = null;
  function retuneAll() { clearTimeout(retuneTimer); retuneTimer = setTimeout(retuneNow, 300); }
  function retuneNow() {
    for (const v of viewers.values()) {
      const pc = v.call && v.call.peerConnection;
      if (pc && pc.connectionState === 'connected') tuneSenders(pc, v);
    }
  }
  // Picks the level for one viewer: their choice, never above the streamer's limit; "auto" shares the upload.
  function levelFor(v) {
    const cap = QUALITY[validQ($('hostQuality').value)];
    const mine = QUALITY[validQ(v && v.q)];
    if (mine && cap) return mine.rank <= cap.rank ? mine : cap;
    return mine || cap || null;
  }
  async function tuneSenders(pc, v) {
    for (const s of pc.getSenders()) {
      if (!s.track) continue;
      const p = s.getParameters();
      if (!p.encodings || !p.encodings.length) continue;
      if (s.track.kind === 'video') {
        const many = viewers.size > 4;
        const share = Math.max(1500000, Math.min(8000000, UPLOAD_BUDGET / Math.max(1, viewers.size)));
        const lv = levelFor(v);
        const srcH = (s.track.getSettings && s.track.getSettings().height) || 1080;
        if (lv) {
          const capped = validQ($('hostQuality').value) !== 'auto';
          p.encodings[0].maxBitrate = Math.round(capped ? Math.min(lv.br, Math.max(share, 2500000)) : Math.min(lv.br, share));
          p.encodings[0].maxFramerate = lv.fps;
          p.encodings[0].scaleResolutionDownBy = Math.max(1, srcH / lv.h);
        } else {
          p.encodings[0].maxBitrate = Math.round(share);
          p.encodings[0].maxFramerate = many ? 30 : 60;
          p.encodings[0].scaleResolutionDownBy = many ? 1.5 : 1;
        }
      } else {
        p.encodings[0].maxBitrate = 256000;
      }
      try { await s.setParameters(p); } catch (e) { console.warn('setParameters', e); }
    }
  }

  function renderPeople() {
    const box = $('people');
    box.replaceChildren();
    for (const [id, v] of viewers) {
      const row = document.createElement('div');
      row.className = 'person';
      const who = document.createElement('span');
      who.textContent = v.name;
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = 'Remove';
      b.onclick = () => kickViewer(id);
      row.append(who, b);
      box.appendChild(row);
    }
    const n = viewers.size;
    $('hostCount').textContent = 'Watching: ' + n + ' / ' + MAX_VIEWERS;
    broadcast({ type: 'count', n });
    if (n) setText($('hostStatus'), n + (n === 1 ? ' friend watching' : ' friends watching'), 'ok');
    else setText($('hostStatus'), 'Live. Waiting for friends to enter your code…');
    document.title = n ? '(' + n + ' watching) MapperTV' : 'MapperTV';
  }

  function stopShare() {
    for (const id of [...viewers.keys()]) dropViewer(id);
    if (screenStream) screenStream.getTracks().forEach(t => t.stop());
    screenStream = null;
    const codes = hostCodes;
    hostCodes = [];
    for (const h of codes) h.peer.destroy();
    renderCodeProblems();
    chatSend = null;
    $('preview').srcObject = null;
    $('people').replaceChildren();
    $('hostCount').textContent = 'Watching: 0 / ' + MAX_VIEWERS;
    document.title = 'MapperTV';
    stopSpeech();
    cancelIntro();
    resetViewModes();
    showView('home');
    setText($('homeStatus'), 'Stopped sharing.');
  }

  // ---------------- Viewer (the one watching) ----------------
  let hostImg = {};
  let curCall = null, frameTimer = null, recallAt = 0;
  // If no picture shows up a few seconds after the stream starts, nudge the player, then ask the host to resend.
  function watchFrames() {
    clearTimeout(frameTimer);
    let step = 0;
    const check = () => {
      const vid = $('remote');
      if (!viewPeer || !gotStream) return;
      if (vid.videoWidth > 0 && vid.readyState >= 2 && !vid.paused) return; // picture is there
      step++;
      if (step === 1) { const s = vid.srcObject; vid.srcObject = null; vid.srcObject = s; vid.play().catch(() => {}); }
      else if (step === 2 && Date.now() - recallAt > 15000 && viewConn && viewConn.open) {
        recallAt = Date.now();
        $('watchStatus').textContent = 'No picture yet, asking for the video again…'; $('watchStatus').className = 'warn';
        send(viewConn, { type: 'recall' });
      } else if (step >= 3) { $('unmute').hidden = false; return; } // last resort: the click-to-play button
      frameTimer = setTimeout(check, 4000);
    };
    frameTimer = setTimeout(check, 4000);
  }
  let viewPeer = null, viewConn = null, watchTimer = null, gotStream = false, cdTimer = null, lastDonateSent = 0;

  $('nameIn').value = cleanName(store.get('gs-name') || '');
  $('codeIn').value = normCode(store.get('gs-last'));

  // ---- Favorites: codes saved on this browser, one click to join with the last name used
  function loadFavs() {
    let a = [];
    try { a = JSON.parse(store.get('gs-favs') || '[]'); } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    return [...new Set(a.map(normCode).filter(c => CODE_RE.test(c)))].slice(0, FAV_MAX);
  }
  function saveFavs(a) { store.set('gs-favs', JSON.stringify(a.slice(0, FAV_MAX))); renderFavs(); }
  function isFav(code) { return loadFavs().includes(code); }
  function renderFavs() {
    const favs = loadFavs(), list = $('favList');
    list.replaceChildren();
    for (const code of favs) {
      const wrap = document.createElement('span');
      wrap.className = 'fav';
      const join = document.createElement('button');
      join.type = 'button'; join.className = 'ghost fav-join'; join.textContent = '⭐ ' + code;
      join.onclick = () => startWatch({ code, name: cleanName(store.get('gs-name') || '') || NO_NAME });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost fav-del'; del.textContent = '✕';
      del.title = 'Remove favorite'; del.setAttribute('aria-label', 'Remove favorite');
      del.onclick = () => saveFavs(loadFavs().filter(c => c !== code));
      wrap.append(join, del);
      list.appendChild(wrap);
    }
    $('favBox').hidden = !favs.length;
    updateFavBtn();
  }
  let watchCode = '';
  function updateFavBtn() { $('favBtn').textContent = watchCode && isFav(watchCode) ? '⭐ Favorited' : '☆ Favorite'; }
  $('favBtn').onclick = () => {
    if (!watchCode) return;
    const favs = loadFavs();
    if (favs.includes(watchCode)) saveFavs(favs.filter(c => c !== watchCode));
    else if (favs.length >= FAV_MAX) setText($('watchStatus'), 'Favorites are full (20). Remove one first.', 'warn');
    else saveFavs([watchCode, ...favs]);
  };
  renderFavs();

  function startWatch(fav) {
    const code = normCode(fav && fav.code ? fav.code : $('codeIn').value);
    if (!CODE_RE.test(code)) return setText($('homeStatus'), 'Codes use 4-20 letters, numbers or dashes.', 'err');
    let name;
    if (fav && fav.code) {
      name = fav.name; // last name used, or SELECT A NAME; typed fields stay as they are
    } else {
      name = cleanName($('nameIn').value);
      if (name) store.set('gs-name', name);
      $('codeIn').value = code;
    }
    store.set('gs-last', code);
    watchCode = code;
    updateFavBtn();
    leaveWatch(true);
    $('chatLog').replaceChildren();
    hostImg = {};
    gotStream = false;
    $('watchBtn').disabled = true;
    setText($('homeStatus'), 'Connecting…');
    const hostId = codePeerId(code);
    const peer = new Peer(PEER_OPTS);
    viewPeer = peer;
    watchTimer = setTimeout(() => watchFail('No answer. Check the code and that your friend is sharing.'), 25000);

    peer.on('open', () => {
      const conn = peer.connect(hostId, { reliable: true, serialization: 'json', metadata: { name } });
      viewConn = conn;
      conn.on('open', () => {
        if (viewPeer !== peer) return;
        clearTimeout(watchTimer);
        setText($('homeStatus'), 'Connected. Starting video…');
        const q = validQ($('viewerQuality').value);
        if (q !== 'auto') send(conn, { type: 'quality', q });
        watchTimer = setTimeout(() => watchFail('Video did not start. Ask your friend to check the share, then try again.'), 30000);
      });
      conn.on('data', msg => onHostData(peer, msg));
      conn.on('close', () => {
        if (viewPeer !== peer) return;
        if (gotStream) watchEnded('Your friend stopped sharing.');
        else watchFail('Your friend closed the connection.');
      });
    });
    peer.on('call', call => {
      if (viewPeer !== peer || call.peer !== hostId) { call.close(); return; } // only take video from the code we typed
      call.answer(undefined, { sdpTransform: stereoSdp });
      const pc = call.peerConnection;
      let lostTimer = null;
      if (pc) pc.addEventListener('connectionstatechange', () => {
        if (viewPeer !== peer || curCall !== call) return;
        const st = pc.connectionState;
        clearTimeout(lostTimer);
        if (st === 'connected') {
          if (gotStream) showWatchStatus();
        } else if (st === 'disconnected') {
          $('watchStatus').textContent = 'Connection lost, retrying…'; $('watchStatus').className = 'warn';
          lostTimer = setTimeout(() => { if (viewPeer === peer) watchEnded('Lost the connection to your friend.'); }, 10000);
        } else if (st === 'failed' || st === 'closed') {
          if (gotStream) watchEnded('Lost the connection to your friend.');
          else watchFail('Your networks blocked a direct connection. Try another network (e.g. phone hotspot) or use Discord.');
        }
      });
      const prev = curCall;
      curCall = call;
      call.on('stream', stream => {
        if (viewPeer !== peer || curCall !== call) return;
        clearTimeout(watchTimer);
        if (!gotStream) { gotStream = true; playStream(stream); }
        else { const vid = $('remote'); vid.srcObject = stream; vid.play().catch(() => {}); watchFrames(); }
        if (prev && prev !== call) { try { prev.close(); } catch (e) { /* ignore */ } }
      });
      call.on('close', () => { if (viewPeer === peer && gotStream && curCall === call) watchEnded('Your friend stopped sharing.'); });
    });
    peer.on('error', err => {
      if (viewPeer !== peer) return;
      if (err.type === 'peer-unavailable') watchFail('Code not found. Check it, and that your friend has started sharing.');
      else watchFail('Connection problem (' + err.type + '). Try again.');
    });
  }

  function onHostData(peer, msg) {
    if (viewPeer !== peer || !msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'gifpart': takePart(hostImg, msg); break;
      case 'count': {
        const n = Number(msg.n);
        if (Number.isInteger(n) && n >= 0 && n <= MAX_VIEWERS) $('viewerCount').textContent = 'Watching: ' + n;
        break;
      }
      case 'chat': {
        const text = cleanText(msg.text, 200);
        if (text) addChatLine(cleanText(msg.from, 32) || '?', text);
        break;
      }
      case 'sys': { const t = cleanText(msg.text, 80); if (t) addChatLine('', t, true); break; }
      case 'notice': { const t = cleanText(msg.text, 80); if (t) setText($('donateStatus'), t, 'warn'); break; }
      case 'donate': {
        const amount = Number(msg.amount);
        if (!Number.isFinite(amount) || amount < 1 || amount > 1e12) break;
        let gif = null, gifType = null;
        if (msg.gifId && hostImg.done && hostImg.done.id === msg.gifId) { gif = hostImg.done.bytes; gifType = checkImage(gif); if (!gifType) gif = null; }
        hostImg.done = null;
        let effect = msg.effect === 'none' || EFFECTS.includes(msg.effect) ? msg.effect : FX.tierFor(amount);
        if (effect === 'gif' && !gif) effect = 'party';
        const dd = { from: cleanText(msg.from, 32) || '?', amount, msg: cleanText(msg.msg, 100), effect, gif, gifType };
        showDonation($('fx'), dd);
        if (msg.tts === true && msg.local !== false && $('viewerTts').checked) speakDonation(dd, viewerVolume());
        break;
      }
      case 'sound': {
        const clip = msg.clip === 0 || msg.clip === 1 ? msg.clip : null;
        if (clip !== null) {
          if (msg.local !== false) playClip(clip, viewerVolume());
          addChatLine('', '🔊 ' + (cleanText(msg.from, 32) || '?') + ' played a laugh', true);
        }
        startCooldown(Number(msg.ms));
        break;
      }
      case 'cooldown': startCooldown(Number(msg.ms)); break;
      case 'full': watchFail('This share already has ' + MAX_VIEWERS + ' viewers.'); break;
      case 'kicked': watchEnded('Your friend removed you.'); break;
    }
  }

  function startCooldown(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    const until = Date.now() + Math.min(ms, SOUND_COOLDOWN);
    clearInterval(cdTimer);
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000);
      if (left <= 0) { clearInterval(cdTimer); $('soundBtn').disabled = false; $('soundCd').textContent = ''; return; }
      $('soundBtn').disabled = true;
      $('soundCd').textContent = 'Ready in ' + left + 's';
    };
    tick();
    cdTimer = setInterval(tick, 500);
  }

  function playStream(stream) {
    showView('watch');
    chatSend = text => send(viewConn, { type: 'chat', text });
    $('watchBtn').disabled = false;
    const vid = $('remote');
    vid.srcObject = stream;
    vid.muted = false;
    vid.volume = Number($('vol').value);
    vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); $('unmute').hidden = false; updateMuteBtn(); cancelIntro(); });
    updateMuteBtn();
    showWatchStatus();
    playIntro(navigator.userActivation && !navigator.userActivation.hasBeenActive ? 0 : viewerVolume());
    watchFrames();
  }

  function showWatchStatus() {
    const s = $('remote').srcObject;
    const hasAudio = !!s && s.getAudioTracks().length > 0;
    $('watchStatus').textContent = hasAudio ? 'Connected, with game sound' : 'Connected, but no game sound. Ask your friend to share again with sound on.';
    $('watchStatus').className = hasAudio ? 'ok' : 'warn';
  }

  function watchFail(msg) { leaveWatch(true); showView('home'); setText($('homeStatus'), msg, 'err'); }
  function watchEnded(msg) { leaveWatch(true); showView('home'); setText($('homeStatus'), msg); }
  function leaveWatch(quiet) {
    clearTimeout(watchTimer);
    clearInterval(cdTimer);
    $('soundBtn').disabled = false;
    $('soundCd').textContent = '';
    $('watchBtn').disabled = false;
    chatSend = null;
    viewConn = null;
    if (viewPeer) { const p = viewPeer; viewPeer = null; p.destroy(); }
    const vid = $('remote');
    vid.pause(); vid.srcObject = null;
    $('unmute').hidden = true;
    $('viewerCount').textContent = '';
    stopSpeech();
    cancelIntro();
    clearTimeout(frameTimer);
    curCall = null;
    resetViewModes();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!quiet) { showView('home'); setText($('homeStatus'), ''); }
  }

  // Mute keeps the slider where it was, so unmuting returns to the same volume.
  function updateMuteBtn() {
    const m = $('remote').muted;
    $('muteBtn').textContent = m ? '🔇' : '🔊';
    $('muteBtn').title = m ? 'Unmute' : 'Mute';
    $('muteBtn').setAttribute('aria-label', m ? 'Unmute' : 'Mute');
  }
  $('muteBtn').onclick = () => {
    const v = $('remote');
    v.muted = !v.muted;
    if (v.muted) stopSpeech();
    if (!v.muted) { $('unmute').hidden = true; v.play().catch(() => {}); }
    updateMuteBtn();
  };

  // ---------------- Donations (fake money) and soundboard ----------------
  for (const b of document.querySelectorAll('.tier')) {
    b.onclick = () => {
      for (const o of document.querySelectorAll('.tier')) o.classList.toggle('active', o === b);
      $('donateAmt').value = b.dataset.amount;
    };
  }
  $('donateAmt').addEventListener('input', () => {
    for (const o of document.querySelectorAll('.tier')) o.classList.toggle('active', o.dataset.amount === $('donateAmt').value);
  });

  $('donateBtn').onclick = async () => {
    if (!viewConn || !viewConn.open) return setText($('donateStatus'), 'Not connected.', 'err');
    const amount = Math.round(Number($('donateAmt').value) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 1 || amount > 1e12) return setText($('donateStatus'), 'Pick an amount from R$ 1 up.', 'err');
    if (Date.now() - lastDonateSent < DONATE_GAP) return setText($('donateStatus'), 'One donation every 4 seconds.', 'warn');
    const prevSent = lastDonateSent;
    lastDonateSent = Date.now();
    const fail = (text) => { lastDonateSent = prevSent; setText($('donateStatus'), text, 'err'); };
    const msg = { type: 'donate', amount, msg: cleanText($('donateMsg').value, 100) };
    let note = 'Sent ' + FX.formatBRL(amount) + '!';
    if (FX.tierFor(amount) === 'gif') {
      const f = $('gifIn').files && $('gifIn').files[0];
      if (f) {
        if (f.size > GIF_MAX) return fail('That image is over 5 MB.');
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (!sniffImage(bytes)) return fail('That file is not a GIF/WebP/PNG/JPEG.');
        if (!checkImage(bytes)) return fail('That image is too big (max 4096 px per side).');
        msg.gifId = gifSeq++;
        msg.gifBytes = bytes;
      } else {
        note = 'Sent! No GIF picked, so it plays the party animation.';
      }
    }
    lastDonateSent = Date.now();
    if (!viewConn || !viewConn.open) return fail('Not connected.');
    if (msg.gifBytes) { sendImage(viewConn, msg.gifBytes, msg.gifId); delete msg.gifBytes; }
    send(viewConn, msg);
    $('donateMsg').value = '';
    setText($('donateStatus'), note, 'ok');
  };

  $('soundBtn').onclick = () => {
    if (!viewConn || !viewConn.open || $('soundBtn').disabled) return;
    send(viewConn, { type: 'sound' });
    startCooldown(3000); // short lock until the host answers with the real cooldown
  };

  // ---------------- Buttons ----------------
  $('shareBtn').onclick = startShare;
  $('stopBtn').onclick = stopShare;
  async function copyCode(code, btn) {
    try { await navigator.clipboard.writeText(code); btn.textContent = 'Copied'; }
    catch (e) { btn.textContent = 'Select and copy'; }
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  }
  $('watchBtn').onclick = () => startWatch();
  $('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') startWatch(); });
  $('leaveBtn').onclick = () => leaveWatch(false);
  $('unmute').onclick = () => { const v = $('remote'); v.muted = false; v.play().catch(() => {}); $('unmute').hidden = true; updateMuteBtn(); };
  $('vol').oninput = e => { $('remote').volume = Number(e.target.value); if (!(Number(e.target.value) > 0)) stopSpeech(); };
  $('fsBtn').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen(); };
  $('remote').ondblclick = () => $('fsBtn').onclick();
  window.addEventListener('beforeunload', () => { for (const h of hostCodes) h.peer.destroy(); if (viewPeer) viewPeer.destroy(); });
  showView('home');

  // Test hook, only on localhost with ?test (used for automated checks, never on the live site).
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('test')) {
    window.GameShare = { startHost, recall: () => send(viewConn, { type: 'recall' }) };
  }
})();
