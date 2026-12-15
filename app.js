(() => {
  'use strict';
  const PREFIX = 'gameshare-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
  const MAX_VIEWERS = 10;
  const UPLOAD_BUDGET = 16000000; // bits/s of video shared across all viewers (each viewer gets 1.5-8 Mbps)
  const PEER_OPTS = { config: { iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ] } };
  const $ = id => document.getElementById(id);

  // Refuse to run inside another site's frame (stops tricking someone into clicking Accept).
  if (window.top !== window.self) { document.documentElement.hidden = true; return; }

  function show(id) {
    for (const v of ['home', 'hostView', 'watchView']) $(v).hidden = (v !== id);
  }
  function setText(el, text, cls) { el.textContent = text; el.className = 'status' + (cls ? ' ' + cls : ''); }
  function cleanName(x) {
    return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮]/g, '').trim().slice(0, 20);
  }

  function makeCode() {
    const a = new Uint32Array(6);
    crypto.getRandomValues(a);
    return Array.from(a, n => ALPHABET[n % ALPHABET.length]).join('');
  }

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

  if (typeof Peer === 'undefined') {
    setText($('homeStatus'), 'Could not load the connection library. Reload the page.', 'err');
    $('shareBtn').disabled = $('watchBtn').disabled = true;
    return;
  }

  // ---------------- Host (the one sharing) ----------------
  let hostPeer = null, screenStream = null;
  const viewers = new Map(); // peerId -> { call, conn, name }
  const pending = new Map(); // peerId -> { conn, name, timer }
  const blocked = new Set(); // peerIds rejected or removed this session

  const VIDEO = { frameRate: { ideal: 60, max: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } };
  const AUDIO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2, sampleRate: 48000 };
  let shareMode = 'window', sharing = false;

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
    window: 'Game sound: OFF. Update Chrome/Edge (version 141 or newer), pick the game in the Window tab, and keep "Share audio" on. Or use Entire screen.',
    screen: 'Game sound: OFF. Click Stop, Share again, choose Entire screen and turn on "Also share system audio".',
    obs: 'Game sound: OFF. Stop, Share again and, after OBS is found, pick the game window with "Share audio" on.'
  };
  const AUDIO_ON = { window: 'Game sound: ON (game only)', screen: 'Game sound: ON (all PC sound)', obs: 'Game sound: ON (game only, video from OBS)' };

  function startHost(stream) {
    if (screenStream && screenStream !== stream) screenStream.getTracks().forEach(t => t.stop());
    screenStream = stream;
    const v = stream.getVideoTracks()[0];
    const a = stream.getAudioTracks()[0];
    if (v && 'contentHint' in v) v.contentHint = 'motion';
    if (a && 'contentHint' in a) a.contentHint = 'music';
    show('hostView');
    $('preview').srcObject = stream;
    if (a) setText($('audioStatus'), AUDIO_ON[shareMode] || 'Game sound: ON', 'ok');
    else setText($('audioStatus'), NO_AUDIO_HELP[shareMode] || NO_AUDIO_HELP.screen, 'warn');
    if (v) v.addEventListener('ended', stopShare);
    if (a) a.addEventListener('ended', () => { if (screenStream === stream) setText($('audioStatus'), 'Game sound stopped. Click Stop and Share again to get sound back.', 'warn'); });
    createHostPeer(0);
  }

  function createHostPeer(tries) {
    const code = makeCode();
    const peer = new Peer(PREFIX + code, PEER_OPTS);
    let opened = false;
    hostPeer = peer;
    peer.on('open', () => {
      opened = true;
      $('codeOut').textContent = code;
      renderPeople();
    });
    peer.on('connection', conn => {
      conn.on('open', () => {
        if (hostPeer !== peer) return conn.close();
        const id = conn.peer;
        // Duplicate IDs and people already rejected/removed this session are refused.
        if (viewers.has(id) || pending.has(id) || blocked.has(id)) {
          if (blocked.has(id)) conn.send({ type: 'rejected' });
          setTimeout(() => conn.close(), 500);
          return;
        }
        if (viewers.size >= MAX_VIEWERS) {
          conn.send({ type: 'full' });
          setTimeout(() => conn.close(), 500);
          return;
        }
        const name = (cleanName(conn.metadata && conn.metadata.name) || 'Someone') + ' #' + id.slice(-4).toUpperCase();
        pending.set(id, { conn, name, timer: null });
        acceptViewer(id); // having the code is enough to join (Rafael, 2026-12-14)
        conn.on('close', () => {
          // Only clean up if this connection is still the one on record.
          const p = pending.get(id), v = viewers.get(id);
          if ((p && p.conn === conn) || (v && v.conn === conn)) dropViewer(id);
        });
      });
    });
    peer.on('disconnected', () => { if (!peer.destroyed && hostPeer === peer) peer.reconnect(); });
    peer.on('error', err => {
      if (hostPeer !== peer) return;
      // A new code is only picked before the first code was shown; never swap it silently later.
      if (err.type === 'unavailable-id' && !opened && tries < 3) { peer.destroy(); createHostPeer(tries + 1); return; }
      if (err.type === 'peer-unavailable') return; // a viewer left mid-handshake
      setText($('hostStatus'), 'Connection problem (' + err.type + '). Stop and share again.', 'err');
    });
  }

  function acceptViewer(peerId) {
    const p = pending.get(peerId);
    if (!p || !hostPeer || !screenStream) return;
    if (viewers.size >= MAX_VIEWERS) return rejectViewer(peerId, 'full');
    pending.delete(peerId);
    clearTimeout(p.timer);
    const { conn, name } = p;
    conn.send({ type: 'accepted' });
    const call = hostPeer.call(peerId, screenStream, { sdpTransform: stereoSdp });
    viewers.set(peerId, { call, conn, name });
    renderPeople();
    const pc = call.peerConnection;
    let lostTimer = null;
    if (pc) pc.addEventListener('connectionstatechange', () => {
      const st = pc.connectionState;
      clearTimeout(lostTimer);
      if (st === 'connected') retuneAll();
      else if (st === 'disconnected') lostTimer = setTimeout(() => dropViewer(peerId), 10000);
      else if (st === 'failed' || st === 'closed') dropViewer(peerId);
    });
    call.on('close', () => dropViewer(peerId));
    call.on('error', () => dropViewer(peerId));
  }

  function rejectViewer(peerId, type) {
    const p = pending.get(peerId) || viewers.get(peerId);
    if (!p) return;
    try { p.conn.send({ type }); } catch (e) { /* already closed */ }
    if (type === 'rejected' || type === 'kicked') blocked.add(peerId);
    dropViewer(peerId, 500);
    renderPeople();
  }

  function dropViewer(peerId, delay) {
    const v = viewers.get(peerId);
    viewers.delete(peerId);
    const p = pending.get(peerId);
    pending.delete(peerId);
    if (p) clearTimeout(p.timer);
    const conn = (v && v.conn) || (p && p.conn);
    setTimeout(() => { if (v) v.call.close(); if (conn) conn.close(); }, delay || 0);
    if (v || p) renderPeople();
    if (v) retuneAll();
  }

  let retuneTimer = null;
  function retuneAll() { clearTimeout(retuneTimer); retuneTimer = setTimeout(retuneNow, 300); }
  function retuneNow() {
    for (const v of viewers.values()) {
      const pc = v.call.peerConnection;
      if (pc && pc.connectionState === 'connected') tuneSenders(pc);
    }
  }

  async function tuneSenders(pc) {
    for (const s of pc.getSenders()) {
      if (!s.track) continue;
      const p = s.getParameters();
      if (!p.encodings || !p.encodings.length) continue;
      if (s.track.kind === 'video') { p.encodings[0].maxBitrate = Math.round(Math.max(1500000, Math.min(8000000, UPLOAD_BUDGET / Math.max(1, viewers.size)))); const many = viewers.size > 4; p.encodings[0].maxFramerate = many ? 30 : 60; p.encodings[0].scaleResolutionDownBy = many ? 1.5 : 1; }
      else { p.encodings[0].maxBitrate = 256000; }
      try { await s.setParameters(p); } catch (e) { console.warn('setParameters', e); }
    }
  }

  function personRow(name, label, buttons) {
    const row = document.createElement('div');
    row.className = 'person';
    const who = document.createElement('span');
    who.textContent = name + ' ' + label;
    row.appendChild(who);
    for (const [text, cls, fn] of buttons) {
      const b = document.createElement('button');
      b.textContent = text;
      if (cls) b.className = cls;
      b.onclick = fn;
      row.appendChild(b);
    }
    return row;
  }

  function renderPeople() {
    const box = $('people');
    box.replaceChildren();
    for (const [id, v] of viewers) {
      box.appendChild(personRow(v.name, 'is watching', [['Remove', 'ghost', () => rejectViewer(id, 'kicked')]]));
    }
    const n = viewers.size;
    $('hostCount').textContent = 'Watching: ' + n + ' / ' + MAX_VIEWERS;
    for (const v of viewers.values()) { try { v.conn.send({ type: 'count', n }); } catch (e) { /* closing */ } }
    if (n) setText($('hostStatus'), n + (n === 1 ? ' friend watching' : ' friends watching') + ' (max ' + MAX_VIEWERS + ')', 'ok');
    else setText($('hostStatus'), 'Waiting for your friend to enter the code…');
    document.title = n ? '(' + n + ' watching) Game Share' : 'Game Share';
  }

  function stopShare() {
    for (const id of [...viewers.keys(), ...pending.keys()]) dropViewer(id);
    if (screenStream) screenStream.getTracks().forEach(t => t.stop());
    screenStream = null;
    if (hostPeer) { const p = hostPeer; hostPeer = null; p.destroy(); }
    $('preview').srcObject = null;
    $('codeOut').textContent = '······';
    $('people').replaceChildren();
    $('hostCount').textContent = 'Watching: 0';
    document.title = 'Game Share';
    show('home');
    setText($('homeStatus'), 'Stopped sharing.');
  }

  // ---------------- Viewer (the one watching) ----------------
  let viewPeer = null, watchTimer = null, gotStream = false;

  function startWatch() {
    const code = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) return setText($('homeStatus'), 'The code has 6 characters.', 'err');
    const name = cleanName($('nameIn').value);
    leaveWatch(true);
    gotStream = false;
    $('watchBtn').disabled = true;
    setText($('homeStatus'), 'Connecting…');
    const hostId = PREFIX + code;
    const peer = new Peer(PEER_OPTS);
    viewPeer = peer;
    watchTimer = setTimeout(() => watchFail('No answer. Check the code and that your friend is still sharing.'), 25000);

    peer.on('open', () => {
      const conn = peer.connect(hostId, { reliable: true, metadata: { name } });
      conn.on('open', () => {
        if (viewPeer !== peer) return;
        clearTimeout(watchTimer);
        setText($('homeStatus'), 'Connected. Starting video…');
        watchTimer = setTimeout(() => watchFail('Video did not start. Ask your friend to check the share, then try again.'), 30000);
      });
      conn.on('data', msg => {
        if (viewPeer !== peer || !msg || typeof msg !== 'object') return;
        if (msg.type === 'count') {
          const n = Number(msg.n);
          if (Number.isInteger(n) && n >= 0 && n <= MAX_VIEWERS) $('viewerCount').textContent = 'Watching: ' + n;
        }
        else if (msg.type === 'rejected') watchFail('You were removed from this share.');
        else if (msg.type === 'full') watchFail('This share already has ' + MAX_VIEWERS + ' viewers.');
        else if (msg.type === 'kicked') watchEnded('Your friend removed you.');
      });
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
        if (viewPeer !== peer) return;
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
      call.on('stream', stream => {
        if (viewPeer !== peer) return;
        clearTimeout(watchTimer);
        if (!gotStream) { gotStream = true; playStream(stream); }
      });
      call.on('close', () => { if (viewPeer === peer && gotStream) watchEnded('Your friend stopped sharing.'); });
    });
    peer.on('error', err => {
      if (viewPeer !== peer) return;
      if (err.type === 'peer-unavailable') watchFail('Code not found. Check it with your friend (codes change each time they share).');
      else watchFail('Connection problem (' + err.type + '). Try again.');
    });
  }

  function playStream(stream) {
    show('watchView');
    $('watchBtn').disabled = false;
    const vid = $('remote');
    vid.srcObject = stream;
    vid.muted = false;
    vid.volume = Number($('vol').value);
    vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); $('unmute').hidden = false; });
    showWatchStatus();
  }

  function showWatchStatus() {
    const s = $('remote').srcObject;
    const hasAudio = !!s && s.getAudioTracks().length > 0;
    $('watchStatus').textContent = hasAudio ? 'Connected, with game audio' : 'Connected, but no game audio. Ask your friend to share again with "Also share system audio" on.';
    $('watchStatus').className = hasAudio ? 'ok' : 'warn';
  }

  function watchFail(msg) {
    leaveWatch(true);
    show('home');
    setText($('homeStatus'), msg, 'err');
  }
  function watchEnded(msg) {
    leaveWatch(true);
    show('home');
    setText($('homeStatus'), msg);
  }
  function leaveWatch(quiet) {
    clearTimeout(watchTimer);
    $('watchBtn').disabled = false;
    if (viewPeer) { const p = viewPeer; viewPeer = null; p.destroy(); }
    const vid = $('remote');
    vid.pause(); vid.srcObject = null;
    $('unmute').hidden = true;
    $('viewerCount').textContent = '';
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!quiet) { show('home'); setText($('homeStatus'), ''); }
  }

  // ---------------- Buttons ----------------
  $('shareBtn').onclick = startShare;
  $('stopBtn').onclick = stopShare;
  $('copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText($('codeOut').textContent); $('copyBtn').textContent = 'Copied'; }
    catch (e) { $('copyBtn').textContent = 'Select and copy'; }
    setTimeout(() => { $('copyBtn').textContent = 'Copy code'; }, 1500);
  };
  $('watchBtn').onclick = startWatch;
  $('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') startWatch(); });
  $('leaveBtn').onclick = () => leaveWatch(false);
  $('unmute').onclick = () => { const v = $('remote'); v.muted = false; v.play(); $('unmute').hidden = true; };
  $('vol').oninput = e => { $('remote').volume = Number(e.target.value); };
  $('fsBtn').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen(); };
  $('remote').ondblclick = () => $('fsBtn').onclick();
  window.addEventListener('beforeunload', () => { if (hostPeer) hostPeer.destroy(); if (viewPeer) viewPeer.destroy(); });

  // Test hook, only on localhost with ?test (used for automated checks, never on the live site).
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('test')) {
    window.GameShare = { startHost };
  }
})();
