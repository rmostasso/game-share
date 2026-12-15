(function () {
  'use strict';

  var TIERS = [
    { amount: 100, effect: 'coins' },
    { amount: 1000, effect: 'hearts' },
    { amount: 5000, effect: 'shake' },
    { amount: 10000, effect: 'party' },
    { amount: 9999999, effect: 'gif' },
    { amount: 67000000, effect: 'mega' }
  ];

  var MAX_PARTICLES = 80;

  function tierFor(amount) {
    var a = Number(amount);
    if (!isFinite(a) || a <= 0) return 'coins';
    var best = TIERS[0], bestDiff = Math.abs(a - best.amount);
    for (var i = 1; i < TIERS.length; i++) {
      var diff = Math.abs(a - TIERS[i].amount);
      if (diff <= bestDiff) { best = TIERS[i]; bestDiff = diff; }
    }
    return best.effect;
  }

  function formatBRL(n) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  }

  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function el(container, cls, text) {
    var n = document.createElement('div');
    n.className = cls;
    if (text) n.textContent = text;
    container.appendChild(n);
    return n;
  }

  function later(fn, ms) { return setTimeout(fn, ms); }

  function particle(container, cls, text, dur, delay, vars) {
    if (container.querySelectorAll('.fx-p').length >= MAX_PARTICLES) return null;
    var n = el(container, 'fx-p ' + cls, text);
    for (var k in vars) n.style.setProperty(k, vars[k]);
    n.style.animationDuration = dur + 's';
    n.style.animationDelay = delay + 's';
    n.addEventListener('animationend', function () { if (n.parentNode) n.parentNode.removeChild(n); });
    later(function () { if (n.parentNode) n.parentNode.removeChild(n); }, (dur + delay) * 1000 + 600);
    return n;
  }

  function banner(container, d, ms, mega) {
    var b = el(container, 'fx-banner' + (mega ? ' fx-banner-mega' : ''));
    var l1 = el(b, 'fx-banner-l1');
    var who = document.createElement('span');
    who.className = 'fx-who';
    who.textContent = String(d.from == null ? '' : d.from);
    var mid = document.createElement('span');
    mid.textContent = ' donated ';
    var amt = document.createElement('span');
    amt.className = 'fx-amt';
    amt.textContent = formatBRL(d.amount);
    l1.appendChild(who); l1.appendChild(mid); l1.appendChild(amt);
    var m = String(d.msg || '');
    if (m.length > 100) m = m.slice(0, 100) + '…';
    if (m) el(b, 'fx-banner-l2', m);
    later(function () { b.classList.add('fx-banner-out'); }, ms - 400);
    later(function () { if (b.parentNode) b.parentNode.removeChild(b); }, ms);
  }

  function coins(c, soft) {
    var n = soft ? 10 : 25, list = ['💸', '🪙'];
    for (var i = 0; i < n; i++) {
      particle(c, 'fx-fall', pick(list), rnd(2, 3), rnd(0, 1), {
        '--x': rnd(2, 96) + '%', '--s': rnd(1.4, 2.6) + 'rem', '--r': rnd(-360, 360) + 'deg'
      });
    }
  }

  function hearts(c, soft) {
    var n = soft ? 10 : 30, list = ['❤️', '💖', '💕'];
    for (var i = 0; i < n; i++) {
      particle(c, 'fx-heart', pick(list), rnd(2, 3), rnd(0, 0.8), {
        '--x0': rnd(10, 90) + '%', '--dx': rnd(-30, 30) + 'vw', '--dy': -rnd(40, 85) + 'vh',
        '--s': rnd(1.5, 3) + 'rem'
      });
    }
  }

  function confetti(c, soft, extra) {
    var n = soft ? 14 : (extra ? 30 : 40), emo = ['🎉', '🎊', '✨'];
    var cols = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#a855f7', '#ec4899', '#fde047'];
    for (var i = 0; i < n; i++) {
      var ang = rnd(0, Math.PI * 2), dist = rnd(18, 48);
      var v = {
        '--dx': Math.cos(ang) * dist + 'vw', '--dy': Math.sin(ang) * dist * 0.8 + 'vh',
        '--r': rnd(-720, 720) + 'deg', '--s': rnd(1.2, 2.2) + 'rem'
      };
      if (i % 3 === 0) {
        var p = particle(c, 'fx-confetti', pick(emo), rnd(2, 3), rnd(0, 0.2), v);
      } else {
        v['--c'] = pick(cols);
        particle(c, 'fx-confetti fx-square', '', rnd(2, 3), rnd(0, 0.2), v);
      }
    }
  }

  function flash(c) {
    var f = el(c, 'fx-flash');
    later(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 900);
  }

  function stageClass(c, cls, ms) {
    var s = c.parentElement;
    if (!s) return;
    s.classList.add(cls);
    later(function () { s.classList.remove(cls); }, ms);
  }

  function burstText(c, text, cls, ms) {
    var t = el(c, cls, text);
    later(function () { if (t.parentNode) t.parentNode.removeChild(t); }, ms);
  }

  function gif(c, d, soft) {
    if (!d.gifUrl) return party(c, soft);
    var img = document.createElement('img');
    img.className = 'fx-gif';
    img.alt = '';
    img.src = d.gifUrl;
    c.appendChild(img);
    later(function () { img.classList.add('fx-gif-out'); }, 7600);
    later(function () { if (img.parentNode) img.parentNode.removeChild(img); }, 8000);
  }

  function party(c, soft) {
    if (!soft) flash(c);
    confetti(c, soft, false);
  }

  function shake(c, soft) {
    stageClass(c, soft ? 'fx-shake-soft' : 'fx-shake', 2500);
    burstText(c, '💥', 'fx-boom', 2500);
  }

  function mega(c, soft) {
    var stage = c.parentElement;
    if (!soft) {
      stageClass(c, 'fx-rainbow', 8000);
      stageClass(c, 'fx-shake', 8000);
    } else {
      stageClass(c, 'fx-shake-soft', 8000);
    }
    burstText(c, '67', 'fx-mega67', 8000);
    var round = 0;
    function wave() {
      if (round >= 4) return;
      round++;
      hearts(c, soft); coins(c, soft); confetti(c, soft, true);
      if (!soft) flash(c);
      later(wave, 1800);
    }
    wave();
    return stage;
  }

  function play(container, d) {
    if (!container || !d) return;
    var soft = reduced();
    var effect = d.effect || tierFor(d.amount);
    var isMega = effect === 'mega';
    if (soft) container.classList.add('fx-reduced');
    banner(container, d, isMega ? 8000 : 5000, isMega);
    switch (effect) {
      case 'coins': coins(container, soft); break;
      case 'hearts': hearts(container, soft); break;
      case 'shake': shake(container, soft); break;
      case 'party': party(container, soft); break;
      case 'gif': gif(container, d, soft); break;
      case 'mega': mega(container, soft); break;
      default: coins(container, soft);
    }
  }

  window.GSFX = { TIERS: TIERS, tierFor: tierFor, formatBRL: formatBRL, play: play };

  window.GSFX._selfTest = function () {
    return [50, 100, 600, 1000, 3000, 5000, 7500, 10000, 5e6, 9999999, 3e7, 4e7, 67e6, 1e9].map(tierFor);
  };
})();
