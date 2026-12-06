/* TRACE — tracetheft.com site script (no dependencies) */
(function () {
  document.documentElement.classList.remove('no-js');

  /* Mobile nav */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* Reveal on scroll */
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add('in'); }); }

  /* Footer year */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

/* ── Download + version (reads the broker's electron-updater feed) ── */
var BROKER_UPDATES = 'https://trace-broker-production.up.railway.app/updates/';
var latestRelease = null;

function setText(sel, text) {
  document.querySelectorAll(sel).forEach(function (el) { el.textContent = text; });
}

async function fetchLatestRelease() {
  try {
    var res = await fetch(BROKER_UPDATES + 'latest.yml', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var text = await res.text();
    var m = function (re) { var r = text.match(re); return r ? r[1].trim().replace(/^['"]|['"]$/g, '') : null; };
    var version = m(/^version:\s*(.+)$/m);
    var filename = m(/^path:\s*(.+)$/m) || m(/url:\s*(.+)$/m);
    var size = parseInt(m(/size:\s*(\d+)/) || '0', 10);
    var date = m(/^releaseDate:\s*(.+)$/m);
    if (!version || !filename) return;
    latestRelease = { version: version, url: BROKER_UPDATES + encodeURIComponent(filename) };
    var v = 'v' + version;
    var bits = [v, 'Windows 10/11'];
    if (size) bits.push('~' + Math.round(size / 1048576) + ' MB');
    setText('[data-version]', v);
    setText('[data-version-meta]', bits.join(' · '));
    var released = '';
    if (date) {
      var d = new Date(date);
      if (!isNaN(d)) released = ' · ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    setText('[data-version-badge]', 'TRACE ' + v + ' now available' + released);
    document.querySelectorAll('[data-download]').forEach(function (a) { a.setAttribute('href', latestRelease.url); });
  } catch (e) {
    console.log('Could not fetch latest release info', e);
  }
}

function downloadTrace(ev) {
  if (latestRelease && latestRelease.url) {
    if (ev) ev.preventDefault();
    if (typeof gtag === 'function') gtag('event', 'download_trial', { version: latestRelease.version });
    window.location.href = latestRelease.url;
    return false;
  }
  /* No feed: let the link fall through to #contact and explain */
  var note = document.getElementById('dl-fallback');
  if (note) note.hidden = false;
  return true;
}

document.querySelectorAll('[data-download]').forEach(function (a) {
  a.addEventListener('click', downloadTrace);
});
fetchLatestRelease();


/* ── TRACE Network background (subtle canvas; no dependencies) ── */
(function () {
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canvas = document.createElement('canvas');
  canvas.id = 'trace-network-bg';
  canvas.setAttribute('aria-hidden', 'true');
  if (document.body.firstChild) document.body.insertBefore(canvas, document.body.firstChild);
  else document.body.appendChild(canvas);

  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var CYAN = [34, 211, 238];
  var PINK = [255, 79, 163];
  var VIOLET = [155, 123, 255];

  var nodes = [];
  var pulses = [];
  var w = 0, h = 0, dpr = 1;
  var raf = 0, running = false, last = 0, acc = 0;
  var visible = document.visibilityState !== 'hidden';
  var onscreen = true;
  var spawnAcc = 0, nextSpawn = 1.4;

  function reduced() { return reduceMQ.matches; }
  function small() { return window.innerWidth < 640; }

  function resize() {
    var sm = small();
    dpr = Math.min(window.devicePixelRatio || 1, sm ? 1.25 : 2);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    draw(true);
  }

  function seed() {
    var sm = small();
    var n = sm ? 11 : (w < 1100 ? 20 : 28);
    var seed = 1337;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    nodes = [];
    for (var i = 0; i < n; i++) {
      var color = (i % 5 === 0) ? VIOLET : (i % 2 === 0 ? CYAN : PINK);
      var ang = rnd() * Math.PI * 2;
      var spd = sm ? (5 + rnd() * 7) : (7 + rnd() * 12);
      nodes.push({
        x: rnd() * w,
        y: rnd() * h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: sm ? 1.15 + rnd() * 1.05 : 1.35 + rnd() * 1.5,
        phase: rnd() * Math.PI * 2,
        pulse: 0.45 + rnd() * 0.75,
        color: color
      });
    }
    pulses = [];
    spawnAcc = 0;
    nextSpawn = 1.4;
  }

  function linkDist() { return small() ? 108 : 168; }

  function drawGrid() {
    var step = small() ? 48 : 56;
    ctx.strokeStyle = 'rgba(155,123,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    var x, y;
    for (x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(103,232,249,0.11)';
    for (x = 0; x <= w; x += step) {
      for (y = 0; y <= h; y += step) ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
    }
  }

  function draw(staticFrame) {
    ctx.clearRect(0, 0, w, h);
    drawGrid();
    var ld = linkDist();
    var ld2 = ld * ld;
    var i, j, a, b, dx, dy, d2, d, t, alpha, n, pulse, r, c, g, glowR, P, fade, px, py, col;

    ctx.lineWidth = 1;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        b = nodes[j];
        dx = a.x - b.x; dy = a.y - b.y;
        d2 = dx * dx + dy * dy;
        if (d2 > ld2 || d2 < 1) continue;
        d = Math.sqrt(d2);
        t = 1 - d / ld;
        alpha = t * t * 0.2;
        if (a.color === PINK || b.color === PINK) ctx.strokeStyle = 'rgba(255,79,163,' + (alpha * 0.9) + ')';
        else ctx.strokeStyle = 'rgba(103,232,249,' + alpha + ')';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    for (i = 0; i < pulses.length; i++) {
      P = pulses[i];
      a = nodes[P.i]; b = nodes[P.j];
      if (!a || !b) continue;
      fade = Math.sin(Math.min(1, Math.max(0, P.t)) * Math.PI);
      px = a.x + (b.x - a.x) * P.t;
      py = a.y + (b.y - a.y) * P.t;
      col = P.pink ? PINK : CYAN;
      g = ctx.createRadialGradient(px, py, 0, px, py, 11);
      g.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.5 * fade) + ')');
      g.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.8 * fade) + ')';
      ctx.beginPath();
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      pulse = staticFrame ? 0.65 : (0.55 + 0.45 * Math.sin(n.phase));
      r = n.r * (0.85 + 0.28 * pulse);
      c = n.color;
      glowR = r * 6;
      g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowR);
      g.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.16 * pulse) + ')');
      g.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.26 + 0.26 * pulse) + ')';
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function trySpawn() {
    var ld = linkDist() * 1.15;
    var ld2 = ld * ld;
    var cands = [];
    var i, j, dx, dy, d2;
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        dx = nodes[i].x - nodes[j].x; dy = nodes[i].y - nodes[j].y;
        d2 = dx * dx + dy * dy;
        if (d2 < ld2 && d2 > 1600) cands.push([i, j]);
      }
    }
    if (!cands.length) return;
    var pick = cands[(Math.random() * cands.length) | 0];
    pulses.push({ i: pick[0], j: pick[1], t: 0, dur: 1.6 + Math.random() * 1.2, pink: Math.random() < 0.45 });
  }

  function step(dt) {
    if (dt > 0.08) dt = 0.08;
    var margin = 24, i, n, P;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.phase += n.pulse * dt;
      if (n.x < -margin) n.x = w + margin;
      else if (n.x > w + margin) n.x = -margin;
      if (n.y < -margin) n.y = h + margin;
      else if (n.y > h + margin) n.y = -margin;
    }
    for (i = pulses.length - 1; i >= 0; i--) {
      P = pulses[i];
      P.t += dt / P.dur;
      if (P.t >= 1) pulses.splice(i, 1);
    }
    spawnAcc += dt;
    if (spawnAcc > nextSpawn && pulses.length < 2) {
      spawnAcc = 0;
      nextSpawn = 2.2 + Math.random() * 2.8;
      trySpawn();
    }
  }

  function loop(ts) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!last) { last = ts; return; }
    var dt = (ts - last) / 1000;
    last = ts;
    acc += dt;
    var budget = small() ? 0.04 : 0.033;
    if (acc < budget) return;
    var use = Math.min(acc, 0.08);
    acc = 0;
    step(use);
    draw(false);
  }

  function stop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    last = 0;
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    acc = 0;
    raf = requestAnimationFrame(loop);
  }

  function sync() {
    if (reduced() || !visible || !onscreen) {
      stop();
      draw(true);
    } else start();
  }

  document.addEventListener('visibilitychange', function () {
    visible = document.visibilityState === 'visible';
    sync();
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      onscreen = !!(entries[0] && entries[0].isIntersecting);
      sync();
    });
    io.observe(canvas);
  }

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); sync(); }, 150);
  });

  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', function () { resize(); sync(); });
  else if (reduceMQ.addListener) reduceMQ.addListener(function () { resize(); sync(); });

  resize();
  sync();
})();
