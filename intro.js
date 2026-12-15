/* MapperTV brand intro. Original ribbon "M" + synthesized sound. CSP-safe: no inline styles/markup. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var TOTAL = 3200; // ms
  var running = null;

  function svgEl(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function buildM(reduced) {
    var svg = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    var defs = svgEl('defs', {}, svg);
    function grad(id, a, b) {
      var g = svgEl('linearGradient', { id: id, x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
      svgEl('stop', { offset: '0', 'stop-color': a }, g);
      svgEl('stop', { offset: '0.55', 'stop-color': '#9a0c12' }, g);
      svgEl('stop', { offset: '1', 'stop-color': b }, g);
    }
    grad('mtvL', '#B20710', '#831010');
    grad('mtvR', '#831010', '#B20710');
    var sh = svgEl('radialGradient', { id: 'mtvSh', cx: '0.5', cy: '0.5', r: '0.5' }, defs);
    svgEl('stop', { offset: '0', 'stop-color': '#000', 'stop-opacity': '0.75' }, sh);
    svgEl('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': '0' }, sh);
    var clip = svgEl('clipPath', { id: 'mtvClip' }, defs);
    var clipRect = svgEl('rect', { x: '0', y: '0', width: '100', height: '100' }, clip);

    // curved bottom shadow
    svgEl('ellipse', { cx: '50', cy: '89', rx: '38', ry: '3.2', fill: 'url(#mtvSh)' }, svg);

    var barL = svgEl('rect', { x: '20', y: '15', width: '14', height: '70', fill: 'url(#mtvL)' }, svg);
    var barR = svgEl('rect', { x: '66', y: '15', width: '14', height: '70', fill: 'url(#mtvR)' }, svg);
    var diag = svgEl('g', { 'clip-path': 'url(#mtvClip)' }, svg);
    svgEl('polygon', { points: '20,15 34,15 57,85 43,85', fill: '#E50914' }, diag);
    svgEl('polygon', { points: '80,15 66,15 43,85 57,85', fill: '#E50914', 'fill-opacity': '0.92' }, diag);
    // fold shading where the ribbons cross at the bottom
    svgEl('polygon', { points: '43,85 50,66 57,85', fill: '#000', 'fill-opacity': '0.28' }, diag);

    var o = { transformBox: 'fill-box' };
    return { svg: svg, barL: barL, barR: barR, clipRect: clipRect, o: o, reduced: reduced };
  }

  /* ---------- sound ---------- */
  function startSound(volume) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var ctx;
    try { ctx = new AC(); } catch (e) { return null; }
    if (ctx.resume) ctx.resume();
    var t0 = ctx.currentTime + 0.05;
    var master = ctx.createGain();
    master.gain.value = Math.max(0, Math.min(1, volume)) * 0.8;
    master.connect(ctx.destination);

    // feedback delay "reverb" tail
    var dry = ctx.createGain(); dry.connect(master);
    var dl = ctx.createDelay(1); dl.delayTime.value = 0.21;
    var fb = ctx.createGain(); fb.gain.value = 0.42;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    var wet = ctx.createGain(); wet.gain.value = 0.35;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(master);
    var bus = ctx.createGain();
    bus.connect(dry); bus.connect(dl);

    var nbuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
    var nd = nbuf.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    function hit(t, dur, f0, f1, vol) {
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(bus);
      ['sine', 'triangle'].forEach(function (type, idx) {
        var o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + 0.18);
        var og = ctx.createGain(); og.gain.value = idx ? 0.35 : 0.8;
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + dur + 0.05);
      });
      var n = ctx.createBufferSource(); n.buffer = nbuf;
      var nf = ctx.createBiquadFilter(); nf.type = 'lowpass';
      nf.frequency.setValueAtTime(1400, t);
      nf.frequency.exponentialRampToValueAtTime(200, t + 0.08);
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.5, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      n.connect(nf); nf.connect(ng); ng.connect(bus);
      n.start(t);
    }

    hit(t0 + 0.50, 0.45, 110, 62, 0.7);
    hit(t0 + 0.95, 0.45, 110, 62, 0.75);
    var t3 = t0 + 1.50;
    hit(t3, 1.7, 120, 55, 1.0);
    // swelling chord (A1 E2 A2 C3 E3) under the third hit
    var cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t3);
    cg.gain.exponentialRampToValueAtTime(0.5, t3 + 0.35);
    cg.gain.exponentialRampToValueAtTime(0.0001, t3 + 1.7);
    var cf = ctx.createBiquadFilter(); cf.type = 'lowpass';
    cf.frequency.setValueAtTime(250, t3);
    cf.frequency.exponentialRampToValueAtTime(1400, t3 + 0.6);
    cf.connect(cg); cg.connect(bus);
    [55, 82.41, 110, 130.81, 164.81].forEach(function (f, i) {
      var o = ctx.createOscillator();
      o.type = i < 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = f * (i % 2 ? 1.003 : 1);
      var og = ctx.createGain(); og.gain.value = 0.22;
      o.connect(og); og.connect(cf);
      o.start(t3); o.stop(t3 + 1.8);
    });

    return {
      stop: function () {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
        } catch (e) {}
        setTimeout(function () { try { ctx.close(); } catch (e) {} }, 150);
      },
      closeLater: function () {
        setTimeout(function () { try { ctx.close(); } catch (e) {} }, 1000);
      }
    };
  }

  var cancelRunning = null;
  function cancel() { if (cancelRunning) cancelRunning(); }
  function play(el, opts) {
    if (running) return running;
    opts = opts || {};
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var anims = [];
    running = new Promise(function (resolve) {
      var done = false, timer = null, sound = null;

      function finish(skipped) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        el.removeEventListener('click', onSkip);
        anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
        if (sound) { if (skipped) sound.stop(); else sound.closeLater(); }
        el.replaceChildren();
        el.hidden = true;
        running = null;
        cancelRunning = null;
        resolve();
      }
      function onSkip() { finish(true); }
      cancelRunning = onSkip;

      timer = setTimeout(function () { finish(false); }, TOTAL);
      el.replaceChildren();
      el.hidden = false;
      try {
      el.style.display = 'flex';
      el.style.flexDirection = 'column';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.overflow = 'hidden';
      el.style.cursor = 'pointer';
      el.addEventListener('click', onSkip);

      var m = buildM(reduced);
      var stage = document.createElement('div');
      stage.style.width = 'min(52vmin, 440px)';
      stage.style.height = 'min(52vmin, 440px)';
      stage.style.willChange = 'transform, opacity';
      m.svg.style.width = '100%';
      m.svg.style.height = '100%';
      m.svg.style.overflow = 'visible';
      stage.appendChild(m.svg);
      var label = document.createElement('div');
      label.textContent = 'MapperTV';
      label.style.color = '#fff';
      label.style.fontFamily = 'system-ui, "Segoe UI", Arial, sans-serif';
      label.style.fontWeight = '700';
      label.style.fontSize = 'clamp(14px, 3.2vmin, 30px)';
      label.style.letterSpacing = '0.6em';
      label.style.textIndent = '0.6em';
      label.style.textTransform = 'uppercase';
      label.style.marginTop = '2vmin';
      label.style.opacity = '0';
      el.appendChild(stage);
      el.appendChild(label);

      function an(node, kf, o) {
        o.fill = 'both';
        var a = node.animate(kf, o);
        anims.push(a);
        return a;
      }
      var ease = 'cubic-bezier(.2,.7,.2,1)';
      var fade = (reduced ? 0 : 1);

      if (!reduced) {
        var fb = { transformBox: 'fill-box' };
        [m.barL, m.barR].forEach(function (b, i) {
          b.style.transformBox = 'fill-box';
          b.style.transformOrigin = '50% 100%';
          an(b, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
            { duration: 700, delay: 350 + i * 100, easing: ease });
        });
        m.clipRect.style.transformBox = 'fill-box';
        m.clipRect.style.transformOrigin = '50% 0%';
        an(m.clipRect, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
          { duration: 800, delay: 700, easing: 'cubic-bezier(.4,0,.2,1)' });
        // hold until 2100, then zoom through the M
        an(stage, [
          { transform: 'scale(1)', opacity: 1, offset: 0 },
          { transform: 'scale(1)', opacity: 1, offset: 2100 / TOTAL },
          { transform: 'scale(30)', opacity: 0, offset: 1 }
        ], { duration: TOTAL, easing: 'linear' });
        an(el, [
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 2600 / TOTAL },
          { opacity: 0, offset: 1 }
        ], { duration: TOTAL, easing: 'linear' });
      } else {
        // reduced motion: draw nothing, just fade the finished M in and out
        m.clipRect.setAttribute('height', '100');
        an(stage, [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 700 / TOTAL },
          { opacity: 1, offset: 2400 / TOTAL },
          { opacity: 0, offset: 1 }
        ], { duration: TOTAL, easing: 'linear' });
      }
      an(label, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: 800 / TOTAL },
        { opacity: 1, offset: 1400 / TOTAL },
        { opacity: 1, offset: 1900 / TOTAL },
        { opacity: 0, offset: 2300 / TOTAL },
        { opacity: 0, offset: 1 }
      ], { duration: TOTAL, easing: 'linear' });

      if (opts.volume > 0) {
        try { sound = startSound(Math.min(1, opts.volume)); } catch (e) { sound = null; }
      }
      } catch (e) { finish(true); }
    });
    return running;
  }

  window.MTVIntro = { play: play, cancel: cancel };
})();
