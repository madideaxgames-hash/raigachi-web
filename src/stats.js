// Counts which flats are opened and for how long they are looked at; shown by stats.html, and the country the clock of the device is set to. No names, no addresses, nothing is kept on the visitor's device:
// a visit is a random word that lives until the page is closed. The address of the receiver stands in <meta name="stats">; without it nothing is sent.
// The page opened once with ?me is not counted on this device any more (for ourselves), ?me=0 takes that back.
// With ?test a visit is written down but not shown (stats.html?test shows it): to try the receiver.
import { idOf } from './flats.js?v=1fbf8ffc';
import { countryOf } from './country.js?v=1fbf8ffc';

const TICK = 250, SHORT = 1000, IDLE = 60000, SEND = 30000, MODES = ['inside', 'tower', 'view'];

export function countStats(card) {
  const url = document.querySelector('meta[name=stats]')?.content, Q = new URLSearchParams(location.search); let me = false;
  try { if (Q.has('me')) { if (Q.get('me') === '0') localStorage.removeItem('stats-me'); else localStorage.setItem('stats-me', '1'); } me = localStorage.getItem('stats-me') === '1'; } catch { me = Q.has('me') && Q.get('me') !== '0'; }
  if (!url || me) return null;
  const word = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]).join(''), visit = Q.has('test') ? 'test0' + word : word, side = Math.min(screen.width, screen.height), device = !matchMedia('(pointer: coarse)').matches ? 'computer' : side < 600 ? 'phone' : 'tablet', country = countryOf();
  let now = null, rows = [], fresh = true, spent = 0, was = performance.now(), touched = was, sent = -1e9;
  const sec = ms => Math.round(ms / 100) / 10;
  // now: the flat on the screen; first: it has just been opened, the later parts of the same look are only added to it
  const put = () => { if (now && (now.first ? now.ms >= SHORT : now.ms >= 500)) { rows.push([now.id, now.first ? 1 : 0, sec(now.ms), ...now.by.map(sec)]); now = { ...now, first: false, ms: 0, by: [0, 0, 0] }; } };
  function send() {
    if (fresh || spent >= 1000) { rows.push(['', fresh ? 1 : 0, sec(spent), 0, 0, 0]); fresh = false; spent = 0; } if (!rows.length) return; sent = performance.now();
    const text = JSON.stringify({ v: visit, d: device, c: country, r: rows.splice(0, 40) }); if ('keepalive' in Request.prototype) fetch(url, { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body: text }).catch(() => {}); else navigator.sendBeacon?.(url, text);        // without the visitor's cookies
  }
  function tick() {
    const t = performance.now(), dt = Math.min(t - was, 1500), id = card.on ? idOf(card.flat) : ''; was = t; if (document.hidden) return;
    if (id !== (now?.id ?? '')) { put(); now = id ? { id, first: true, ms: 0, by: [0, 0, 0] } : null; }
    if (t - touched < IDLE) { spent += dt; if (now) { now.ms += dt; now.by[Math.max(MODES.indexOf(card.mode), 0)] += dt; } }        // a phone left on the table does not count
    if (t - sent > SEND && (rows.length || fresh && spent > 2500)) send();
  }
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove']) addEventListener(e, () => { touched = performance.now(); }, { passive: true, capture: true });
  const leave = () => { tick(); put(); send(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) { put(); send(); } else was = touched = performance.now(); }); addEventListener('pagehide', leave);
  setInterval(tick, TICK); return { visit, device, country, send: leave };
}
