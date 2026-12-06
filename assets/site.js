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
