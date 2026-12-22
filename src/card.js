// One flat: its card with the plan, its light on the tower and the view from its balcony. The numbers come from flats.js, what is sold from the table (crm.html).
import * as T from '../vendor/three.module.js';
import { DOORS, FLOORS, SIDE, SIGN, STATUS, balcony, describe, from, idOf, loadPlan, loadTable, number, outline, parse, planPicture, stand } from './flats.js?v=e77e175a';

const NS = 'http://www.w3.org/2000/svg', svg = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
const line = p => p.map(q => q.map(v => v.toFixed(2)).join(' ')).join(' L'), mix = (a, b, k) => a + (b - a) * k, near = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = k => k * k * (3 - 2 * k), clamp = (x, a, b) => Math.min(Math.max(x, a), b);

// host: canvas, cam, ctl, towers, flyTo(target, distance, height angle, side), stopFly(), stopSpin(), storey(p): back to the whole storey, hint(on), glass(): the panels have moved
export function makeCard({ canvas, cam, ctl, towers, flyTo, stopFly, stopSpin, storey, hint, glass }) {
  const $ = id => document.getElementById(id), box = $('card'), root = document.documentElement, V = (...a) => new T.Vector3(...a), tall = () => innerWidth < innerHeight;
  let flat = null, mode = null, back = 'inside', plan = null, table = null, k = 0, shown = false, swing = null, look = null, slide = [0, 0], fov = 0;
  const self = { get on() { return !!flat; }, get flat() { return flat; }, get mode() { return mode; }, get outside() { return !look; }, get k() { return soft(k); }, bar: 1 };

  // the table and the plan ------------------------------------------------------------------------------------------------
  const read = () => loadTable().then(t => { table = t; if (flat) state(); marks(); }).catch(() => {}), of = p => table?.[idOf(p)] ?? ['', ''];
  loadPlan().then(p => { plan = p; if (flat) fill(); }).catch(e => console.error(e)); read();
  if ('BroadcastChannel' in window) new BroadcastChannel('flats').onmessage = read; document.addEventListener('visibilitychange', () => { if (!document.hidden) read(); }); setInterval(() => { if (!document.hidden && (flat || towers.pick)) read(); }, 30000);

  // a small card over every flat of the open storey: its number and what it costs, a tap opens it; with a flat chosen only the numbers of the others stay ------
  const tags = DOORS.map(q => { const b = document.createElement('button'); b.className = 'flat'; b.append(...['b', 'i', 'span', 'small', 'em'].map(n => document.createElement(n))); b.firstChild.className = 'w'; b.onclick = () => { const p = towers.pick; if (p) open({ t: p.t, f: p.f, q }, 'inside'); }; $('flats').append(b); return { q, b, no: b.children[2], say: b.children[3], s: '' }; });
  function marks() { const p = towers.pick; if (!p?.f) return; for (const g of tags) { const no = number(p.f, g.q), [s, price] = of({ t: p.t, f: p.f, q: g.q }), key = [no, s, price].join(); if (g.s === key) continue; g.s = key; g.half = 0; g.no.textContent = no; g.say.textContent = s === 'available' && price || STATUS[s] || 'Open'; g.b.dataset.state = s; g.b.setAttribute('aria-label', `Apartment ${no}${s ? ', ' + STATUS[s].toLowerCase() : ''}`); } }
  const w3 = V(), eye = V();
  function place() {
    const p = towers.pick, on = p?.f && !look && !swing && (mode === 'tower' || !p.shut && !towers.moving); if (on) marks(); const w = on && towers.where(p), over = w && shown && box.getBoundingClientRect(); if (self.big !== !flat) { self.big = !flat; $('flats').classList.toggle('big', !flat); for (const g of tags) g.half = 0; }
    for (const g of tags) {
      const mine = flat?.q === g.q; let see = on && (mode === 'tower') === mine; if (see) {
        if (mode === 'tower') { const [x, z, a, b] = outline(from(g.q) + .125), n = towers.turn(a, b), [X, Z] = towers.at(p.t, x + a * 3, z + b * 3); w3.set(X, w.y + 6.6, Z); see = n[0] * (cam.position.x - X) + n[1] * (cam.position.z - Z) > 0; }
        else { const [a, b] = SIGN[g.q], [X, Z] = towers.at(p.t, a * 6.6, b * 5.3); w3.set(X, w.y + (flat ? 1.7 : 1), Z); }
        eye.copy(w3).project(cam); see &&= eye.z < 1; if (see) { const x = (eye.x + 1) / 2 * innerWidth, y = (1 - eye.y) / 2 * innerHeight; g.half ||= g.b.offsetWidth / 2; const m = g.half + 8, X = !flat && x > -30 && x < innerWidth + 30 ? clamp(x, m, innerWidth - m) : x, tip = clamp(x - X, 18 - g.half, g.half - 18).toFixed(1), z = String(Math.round((1 - eye.z) * 1e5)); g.b.style.transform = `translate(${X.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,var(--lift))`; if (g.tip !== tip) g.b.style.setProperty('--tip', (g.tip = tip) + 'px'); if (g.z !== z) g.b.style.zIndex = g.z = z; if (over) see = X + g.half < over.left || X - g.half > over.right || y + 17 < over.top || y - 17 > over.bottom; } }        // a number does not lie over the card
      if (g.see !== see) { g.see = see; g.b.classList.toggle('on', !!see); g.b.inert = !see; } if (g.mine !== mine) { g.mine = mine; g.b.setAttribute('aria-pressed', mine); } }
  }

  // the card -------------------------------------------------------------------------------------------------------------------
  function state() {
    const [s, price] = of(flat); $('cState').textContent = s ? STATUS[s] : ''; $('cState').dataset.state = s; $('cPrice').textContent = s === 'sold' ? 'This apartment is sold' : s === 'reserved' ? 'This apartment is reserved' : price || 'Price on request';
    for (const g of $('cPlan').querySelectorAll('.quarter')) g.dataset.state = of({ ...flat, q: +g.dataset.q })[0];
  }
  function fill() {
    const { t, f, q } = flat, high = towers.where(flat).y, b = balcony(f, q); $('cName').textContent = `Apartment ${number(f, q)}`; $('cWhere').textContent = `Tower ${t + 1} · Floor ${f + 1} · ${SIDE[q]}`; $('cUp').disabled = f >= FLOORS[t] - 1; $('cDn').disabled = f <= 1; $('cText').textContent = describe(flat, high);
    for (const m of $('cMode').children) m.setAttribute('aria-pressed', m.dataset.m === mode); if (!plan) return;
    $('cFacts').replaceChildren(...[[`${plan.area} m²`, 'area'], [`${Math.round(b.area)} m²`, 'balcony'], ['2', 'bedrooms'], [`${Math.round(high)} m`, 'above ground']].map(([a, c]) => { const d = document.createElement('div'), v = document.createElement('b'); v.textContent = a; d.append(v, c); return d; }));
    $('cRooms').replaceChildren(...plan.rooms.map(r => { const l = document.createElement('li'), a = document.createElement('span'); a.textContent = `${r.area.toFixed(1)} m²`; l.append(r.name, a); return l; })); draw(b); state();
  }
  function draw(b) {        // metres; north is up, so the plan stands as on a map
    const { q } = flat, [sx, sz] = SIGN[q], [w, h] = plan.size, W = 14.2, H = 11.7, s = svg('svg', { viewBox: `${sx > 0 ? -.2 : .2 - W} ${sz > 0 ? -.2 : .2 - H} ${W} ${H}`, role: 'group', 'aria-label': 'Plan of the apartment' });
    s.append(svg('path', { class: 'deck', d: `M${line([...b.inner, ...b.outer.slice().reverse()])}Z` }), svg('path', { class: 'rail', d: `M${line(b.outer)}` }), svg('path', { class: 'batten', d: b.battens.map(([x, z, X, Z]) => `M${x.toFixed(2)} ${z.toFixed(2)}L${X.toFixed(2)} ${Z.toFixed(2)}`).join('') }), svg('image', { href: planPicture, x: 0, y: 0, width: w, height: h, transform: `scale(${sx} ${sz})` }));
    plan.rooms.forEach((r, i) => { const g = svg('g', { class: 'room', transform: `translate(${r.at[0] * sx} ${r.at[1] * sz})` }, svg('circle', { r: .43 }), svg('text', { y: .02 })); g.lastChild.textContent = i + 1; s.append(g); });
    // the storey in small, where the lifts are: which of the four flats this is; the others can be opened from here
    const m = .165, map = svg('g', { transform: `translate(${2.35 * sx} ${1.86 * sz})` }); for (const o of DOORS) { const p = Array.from({ length: 17 }, (_, i) => outline(from(o) + i / 64).slice(0, 2).map(v => v * m)), g = svg('path', { class: 'quarter', 'data-q': o, d: `M0 0L${line(p)}Z`, role: 'button', tabindex: 0, 'aria-label': `Apartment ${number(flat.f, o)}`, 'aria-pressed': o === q }); g.onclick = () => open({ ...flat, q: o }, mode); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.onclick(); } }; map.append(g); }
    const north = svg('g', { class: 'north', transform: `translate(${(W - .85) * sx} ${sz > 0 ? H - 1.35 : 1.2 - H})` }, svg('path', { d: 'M0 -.75L.3 .1L0 -.08L-.3 .1Z' }), svg('text', { y: .52 })); north.lastChild.textContent = 'N'; s.append(map, north); $('cPlan').replaceChildren(s);
  }

  // where the camera goes ---------------------------------------------------------------------------------------------------------
  const spot = () => { const { t, f, q } = flat, w = towers.where(flat), o = towers.towers[1 - t], hides = w.y < o.top, over = Math.atan2(o.z - w.z, o.x - w.x), face = (a, b) => { const n = towers.turn(a, b); return Math.atan2(n[1], n[0]); };
    const g = stand(f, q, s => { const [, , a, b] = outline(s); return hides ? Math.max(0, 1.3 - Math.abs(near(face(a, b) - over))) * .9 : 0; }), [x, z, a, b] = outline(g.s), e = g.w - (g.w > 1.7 ? .95 : .68), [X, Z] = towers.at(t, x + a * e, z + b * e), d = Math.hypot(o.x - X, o.z - Z), yaw = face(a, b);
    let turn = 0; if (hides) { const c = near(Math.atan2(o.z - Z, o.x - X) - yaw), half = Math.asin(Math.min(14 / d, 1)) + .38, m = near(face(SIGN[q][0], SIGN[q][1]) - yaw); if (Math.abs(c) < half) turn = clamp(m < c ? c - half : c + half, -1.1, 1.1); }        // past the other tower, to the corner of the flat
    return { p: V(X, w.y + 1.62, Z), yaw: yaw + turn, mid: yaw, pitch: -.05 - Math.min(w.y, 80) * .0026 }; };
  const outside = () => {        // the target, the distance, the angles
    const { t, f, q } = flat, w = towers.where(flat), [a, b] = SIGN[q], n = towers.turn(a * .8, b * .6), o = towers.towers[1 - t]; let h = Math.atan2(n[1], n[0]); const e = Math.atan2(o.z - w.z, o.x - w.x), s = near(h - e); if (Math.abs(s) < .95) h = e + (s < 0 ? -.95 : .95);        // not through the other tower
    if (mode === 'tower') return [V(w.x, Math.max(w.y * .3 + 30, 40), w.z), tall() ? 230 : 165, .15, h]; const [X, Z] = towers.at(t, a * 5.4, b * 4.3); return [V(X, w.y + .4, Z), tall() ? 35 : 28, .86, h]; };
  const angles = () => { const d = cam.getWorldDirection(eye); return [Math.atan2(d.z, d.x), Math.asin(clamp(d.y, -1, 1))]; }, wide = () => tall() ? 74 : 60;
  function glideTo(p, yaw, pitch, lens, time, out, done) { const w = towers.where(flat), a = angles(), c = v => [Math.atan2(v.z - w.z, v.x - w.x), Math.hypot(v.x - w.x, v.z - w.z), v.y], c0 = c(cam.position), c1 = c(p); swing = { w, c0, c1, turn: near(c1[0] - c0[0]), a, yaw: near(yaw - a[0]), pitch, f0: cam.fov, lens, time, out, done, k: 0 }; }
  function go(keep) {        // keep: another floor, seen from the same side
    stopSpin(); stopFly(); if (mode === 'view') { const s = spot(), was = !!look; look = { ...s, fov: look?.fov ?? wide() }; ctl.enabled = false; glideTo(s.p, s.yaw, s.pitch, look.fov, was ? 1.3 : 2.4, was ? 5 : 0, null); return; }
    const [p, r, e, h] = outside(); if (look) { look = null; const at = V(Math.cos(h) * Math.cos(e), Math.sin(e), Math.sin(h) * Math.cos(e)).multiplyScalar(r).add(p); glideTo(at, h + Math.PI, -e, 0, 2.1, 0, () => { ctl.target.copy(p); ctl.enabled = true; ctl.update(); }); return; }
    if (swing) { swing = null; ctl.enabled = true; } const d = eye.subVectors(cam.position, ctl.target), l = d.length(); if (keep) flyTo(p, l, Math.asin(d.y / l), Math.atan2(d.z, d.x)); else flyTo(p, r, e, h);
  }
  function open(p, m = 'inside', move = true) {
    const keep = flat && flat.t === p.t && flat.q === p.q && m === mode; flat = p; if (m !== 'view') back = m; mode = m; towers.set({ ...p, shut: m !== 'inside', dark: m === 'view' }); link(); fill(); shown = m !== 'view'; box.inert = !shown; root.classList.toggle('card', shown); if (shown) $('cBody').scrollTop = keep || k ? $('cBody').scrollTop : 0;
    if (m === 'view') { $('floor').textContent = `Apartment ${number(p.f, p.q)}`; $('facts').textContent = `View from the balcony, ${Math.round(towers.where(p).y)} m up`; $('up').disabled = p.f >= FLOORS[p.t] - 1; $('dn').disabled = p.f <= 1; } hint(m === 'view'); glass(); if (move) go(keep);
  }
  function close() { if (!flat) return; if (look) { mode = back; go(); } flat = null; mode = null; shown = false; box.inert = true; root.classList.remove('card'); link(); }
  function link() { const u = new URL(location.href); if (flat) u.searchParams.set('flat', idOf(flat)); else u.searchParams.delete('flat'); history.replaceState(null, '', u); }
  const bump = n => { const f = flat.f + n; if (f > 0 && f < FLOORS[flat.t]) open({ ...flat, f }, mode); };

  $('cUp').onclick = () => bump(1); $('cDn').onclick = () => bump(-1); $('cShut').onclick = () => { const { t, f } = flat; storey({ t, f }); }; for (const m of $('cMode').children) m.onclick = () => { if (m.dataset.m !== mode) open(flat, m.dataset.m); };
  $('cLink').onclick = async () => { const u = `${location.origin}${location.pathname}?flat=${idOf(flat)}`; let ok = true; try { await navigator.clipboard.writeText(u); } catch { const i = document.createElement('textarea'); i.value = u; i.style.cssText = 'position:fixed;opacity:0'; document.body.append(i); i.select(); ok = document.execCommand('copy'); i.remove(); } $('cLink').textContent = ok ? 'Link copied' : 'Use the address bar'; setTimeout(() => { $('cLink').textContent = 'Copy link'; }, 1800); };
  const more = () => { const b = $('cBody'); b.classList.toggle('moved', b.scrollTop > 2); b.classList.toggle('more', b.scrollTop + b.clientHeight < b.scrollHeight - 3); }; $('cBody').addEventListener('scroll', more, { passive: true }); new ResizeObserver(more).observe($('cBody')); new ResizeObserver(more).observe($('cText'));

  // looking round from the balcony: drag, wheel, two fingers ----------------------------------------------------------------------------
  const on = new Map(); let wideAt = 0; const gap = () => { const [a, b] = [...on.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, zoom = f => { look.fov = clamp(f, 24, wide() + 8); };
  canvas.addEventListener('pointerdown', e => { if (!look) return; on.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (on.size === 2) wideAt = look.fov * gap(); });
  canvas.addEventListener('pointermove', e => { const p = on.get(e.pointerId); if (!look || !p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (swing) return; if (on.size === 2) { zoom(wideAt / Math.max(gap(), 1)); return; } const s = cam.fov * Math.PI / 180 / innerHeight; look.yaw = look.mid + clamp(near(look.yaw - look.mid) - dx * s, -1.5, 1.5); look.pitch = clamp(look.pitch + dy * s, -1.1, .6); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => on.delete(e.pointerId)); canvas.addEventListener('wheel', e => { if (look && !swing) zoom(look.fov * Math.exp(e.deltaY * .0008)); }, { passive: true });

  const aim = (yaw, pitch) => { eye.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)); cam.up.set(0, 1, 0); cam.lookAt(w3.copy(cam.position).add(eye)); ctl.target.copy(cam.position).addScaledVector(eye, 30); };
  return Object.assign(self, {
    open, close, bump, parse, leave: () => open(flat, back), get busy() { return !!swing; },
    // a tap at a point of the city: true when a flat of the open storey was meant
    tap(p) { const q = towers.flatAt(p); if (q < 0 || q === flat?.q) return q >= 0; const { t, f } = towers.pick; open({ t, f, q }, 'inside'); return true; },
    // the camera of the balcony and of the way there; true: the orbit rests
    drive(dt) {
      if (swing) { const s = swing; s.k = Math.min(s.k + dt / s.time, 1); const m = soft(s.k), r = soft(clamp((s.k - .1) / .9, 0, 1)), a = s.c0[0] + s.turn * m, l = mix(s.c0[1], s.c1[1], m) + s.out * Math.sin(Math.PI * s.k); cam.position.set(s.w.x + Math.cos(a) * l, mix(s.c0[2], s.c1[2], m), s.w.z + Math.sin(a) * l); aim(s.a[0] + s.yaw * r, mix(s.a[1], s.pitch, r)); fov = mix(s.f0, s.lens || (tall() ? 46 : 32), r); if (s.k >= 1) { swing = null; s.done?.(); if (!look) fov = 0; } return true; }
      if (!look) return false; look.fov = Math.min(look.fov, wide() + 8); cam.position.copy(look.p); aim(look.yaw, look.pitch); fov += (look.fov - fov) * (1 - Math.exp(-dt * 14)); return true;
    },
    // the lens, and the picture moved aside so that the card hides nothing
    lens(dt, snap) {
      const w = shown ? 1 : 0, r = shown && box.getBoundingClientRect(), want = !shown ? [0, 0] : tall() ? [0, (innerHeight - r.top) / 2] : [(innerWidth - r.left) / 2, 0], e = snap ? 1 : 1 - Math.exp(-dt * 6); if (k !== w) { k = clamp(k + (w ? dt : -dt) / .3, 0, 1); box.style.opacity = soft(k); }
      self.bar = tall() ? 1 - soft(k) : 1; slide = slide.map((v, i) => Math.abs(want[i] - v) < .3 ? want[i] : mix(v, want[i], e)); const f = fov || (tall() ? 46 : 32), n = look || swing ? .3 : .8, key = [f, n, ...slide, innerWidth, innerHeight].join(); if (key === self.key) return; self.key = key;
      cam.fov = f; cam.near = n; if (slide[0] || slide[1]) cam.setViewOffset(innerWidth, innerHeight, slide[0], slide[1], innerWidth, innerHeight); else { cam.clearViewOffset(); cam.updateProjectionMatrix(); }
    },
    place,
  });
}
