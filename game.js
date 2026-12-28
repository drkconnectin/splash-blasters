/* SPLASH BLASTERS - engine, racing rules, rendering, lobby. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- phone controller boot path ---------- */
  function controllerMode() {
    try { return window.PhoneBridge && window.PhoneBridge.isControllerMode ? window.PhoneBridge.isControllerMode() : null; } catch (e) { return null; }
  }
  var cm = controllerMode();
  if (cm && cm.active) {
    $('game').hidden = true;
    $('controller-root').hidden = false;
    document.documentElement.classList.add('is-controller');
    window.PhoneBridge.mountController($('controller-root'), cm.roomCode);
    return;
  }

  var U = window.GameTracks.util, Art = window.GameTracks.Art, Sound = window.GameAudio;
  var clamp = U.clamp, wrap = U.wrap, hash = U.hash, TAU = U.TAU, INK = Art.INK;
  var ell = Art.ell, path = Art.path, star = Art.star;
  var FONT = '"Arial Rounded MT Bold","Nunito","Baloo 2","Trebuchet MS","Segoe UI",system-ui,sans-serif';
  var LAPS = 3, CHECKPOINTS = 8, MIN_RACERS = 4, MAX_HUMANS = 6;

  var RACERS = [
    { color: '#ff3b5c', accent: '#ffe14a', suit: '#ffe14a', skin: '#f2b48a', cpu: 'Captain Crouton', top: 'mohawk' },
    { color: '#ffc91f', accent: '#22b7e6', suit: '#2a9df4', skin: '#8d5a3b', cpu: 'Wavy Davey', top: 'bunny' },
    { color: '#9b5cff', accent: '#7dffce', suit: '#38e0a4', skin: '#ffd2ad', cpu: 'Bubbles McGee', top: 'duck' },
    { color: '#35d66b', accent: '#ff7ab8', suit: '#ff7ab8', skin: '#b97a50', cpu: 'Sir Splash', top: 'leaf' },
    { color: '#ff7a1f', accent: '#fff07c', suit: '#ff4f8b', skin: '#d99b6c', cpu: 'Turbo Taco', top: 'mohawk' },
    { color: '#22d3ee', accent: '#ffe14a', suit: '#6d4aff', skin: '#f5c29b', cpu: 'Captain Splash', top: 'duck' }
  ];
  var KEYS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], boost: ['ShiftLeft'], shoot: ['Space'], hint: 'WASD · L-Shift boost · Space shoot' },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], boost: ['ShiftRight', 'Enter'], shoot: ['Slash', 'Period'], hint: 'Arrows · R-Shift / Enter boost · / or . shoot' },
    { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], boost: ['KeyU'], shoot: ['KeyO'], hint: 'IJKL · U boost · O shoot' },
    { up: ['Numpad8'], down: ['Numpad5', 'Numpad2'], left: ['Numpad4'], right: ['Numpad6'], boost: ['Numpad0'], shoot: ['NumpadEnter'], hint: 'Numpad 8456 · 0 boost · Enter shoot' },
    { up: ['KeyT'], down: ['KeyG'], left: ['KeyF'], right: ['KeyH'], boost: ['KeyR'], shoot: ['KeyY'], hint: 'TFGH · R boost · Y shoot' },
    { up: ['KeyX'], down: ['KeyQ'], left: ['KeyZ'], right: ['KeyC'], boost: ['KeyV'], shoot: ['KeyB'], hint: 'Z/X/C · V boost · B shoot' }
  ];

  /* =====================================================================
   * Extra art: sharks and pickups
   * ===================================================================== */
  function sharkArt(name, mood, neon) {
    var hi = neon ? '#8b7bff' : '#7cc8f5', lo = neon ? '#4a2fd0' : '#3b8fd0', line = neon ? '#0c0433' : INK, fin = neon ? '#ff4fd8' : '#4a9fdc';
    Art.def(name, 330, 270, 165, 222, 8, function (c, f) {
      var p = f / 8 * TAU, w = Math.sin(p), w2 = Math.cos(p);
      if (neon) ell(c, 8, -84, 156, 130, Art.rad(c, 8, -84, 156, ['rgba(77,243,255,.55)', 'rgba(255,79,216,.2)', 'rgba(255,79,216,0)']));
      /* tail */
      c.save(); c.translate(-86, -34); c.rotate(w * 0.26);
      path(c, 'M8 -14 C-18 -26 -30 -62 -56 -74 C-58 -44 -48 -26 -38 -16 C-52 -8 -58 8 -52 24 C-30 18 -8 14 10 12 Z', fin, line, 6); c.restore();
      /* dorsal fin */
      c.save(); c.translate(-18, -122); c.rotate(w2 * 0.13);
      path(c, 'M-34 18 C-34 -20 -32 -46 -46 -66 C-8 -58 22 -26 32 14 Z', fin, line, 6);
      path(c, 'M-26 -44 C-10 -34 4 -20 12 -4', null, 'rgba(255,255,255,.55)', 6); c.restore();
      /* body */
      var body = 'M-104 -8 C-100 -66 -66 -140 14 -146 C92 -150 128 -104 128 -62 C128 -32 118 -10 104 2 L-86 2 C-98 2 -104 0 -104 -8 Z';
      path(c, body, Art.lin(c, 0, -146, 0, 0, [hi, lo]), line, 7);
      path(c, 'M-62 0 C-44 -34 6 -26 22 -48 C52 -62 104 -66 124 -54 C126 -30 114 -8 104 -1 Z', neon ? '#d9d4ff' : '#eefaff');
      path(c, body, null, line, 7);
      path(c, 'M-58 -78 C-44 -108 -20 -124 2 -130', null, 'rgba(255,255,255,.65)', 9);
      path(c, 'M-66 -44 q8 12 2 24 M-50 -48 q8 14 2 28', null, 'rgba(20,40,75,.45)', 5);
      /* mouth */
      if (mood === 'chomp') {
        path(c, 'M18 -66 C40 -86 104 -84 120 -66 C126 -34 104 -2 68 -2 C34 -2 14 -32 18 -66 Z', '#8d1838', line, 6);
        path(c, 'M40 -18 C54 -34 88 -34 100 -18 C86 -4 54 -4 40 -18 Z', '#ff8fb0');
        path(c, 'M26 -74 q8 22 15 0 q8 24 16 -3 q8 24 16 0 q8 24 16 1 q7 20 14 4 M34 -14 q8 -18 15 5 M88 -8 q8 -18 14 -8', '#fff', line, 3.5);
      } else if (mood === 'dizzy') {
        path(c, 'M30 -46 Q46 -58 60 -46 T92 -46 T114 -50', null, line, 8);
        path(c, 'M72 -44 C74 -18 100 -20 96 -46 Z', '#ff8fb0', line, 5);
      } else {
        path(c, 'M22 -56 C40 -46 96 -46 118 -62 C116 -26 92 -14 70 -14 C44 -14 26 -30 22 -56 Z', '#8d1838', line, 6);
        path(c, 'M46 -22 C58 -34 86 -34 96 -24 C86 -14 58 -14 46 -22 Z', '#ff8fb0');
        path(c, 'M28 -53 q7 15 14 2 q7 16 15 1 q7 16 15 0 q7 16 15 -1 q7 15 14 -4', '#fff', line, 3.5);
      }
      /* silly eyes */
      function eye(x, y, r, k) {
        ell(c, x, y, r, r * 1.08, '#fff', line, 6);
        if (mood === 'dizzy') {
          c.beginPath();
          for (var i = 0; i < 26; i++) { var a = i * 0.55 + p * k, q = i / 26 * r * 0.8; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
          c.strokeStyle = line; c.lineWidth = 4.5; c.stroke();
        } else {
          var ox = Math.cos(p * k + k) * r * 0.26 + r * 0.12, oy = Math.sin(p * k) * r * 0.24;
          ell(c, x + ox, y + oy, r * 0.46, r * 0.5, line); ell(c, x + ox - r * 0.14, y + oy - r * 0.18, r * 0.17, r * 0.17, '#fff');
        }
      }
      eye(30, -108, 31, 1); eye(88, -104, 27, -1);
      if (mood === 'chomp') path(c, 'M2 -146 L38 -138 M78 -138 L112 -140', null, line, 8);
      ell(c, 8, -64, 15, 10, 'rgba(255,120,160,.75)'); ell(c, 120, -76, 8, 8, 'rgba(255,120,160,.75)');
      /* waving flipper */
      c.save(); c.translate(-26, -26); c.rotate(-0.2 + w * 0.35);
      path(c, 'M-12 -8 C-30 6 -44 26 -40 40 C-14 38 10 22 16 0 Z', fin, line, 6); c.restore();
      Art.foam(c, 10, -2, 126, 19, neon ? '#7ff8ff' : '#fff');
      ell(c, -96 + w * 6, 6, 13, 8, 'rgba(255,255,255,.9)'); ell(c, 116 - w * 6, 6, 15, 9, 'rgba(255,255,255,.9)'); ell(c, 134, 0, 8, 6, 'rgba(255,255,255,.9)');
    });
  }
  ['grin', 'chomp', 'dizzy'].forEach(function (m) { sharkArt('shark_' + m, m, false); sharkArt('sharkN_' + m, m, true); });

  Art.def('melon', 170, 150, 85, 118, 1, function (c) {
    ell(c, 0, -52, 70, 56, Art.rad(c, 0, -52, 76, ['#7be35a', '#35b34a', '#1d8a3c'], -20, -22), INK, 7);
    c.save(); c.beginPath(); c.ellipse(0, -52, 66, 52, 0, 0, TAU); c.clip();
    path(c, 'M-46 -110 q-22 14 -6 30 q-18 14 -4 30 q-14 16 4 48 M-14 -112 q-14 16 -2 32 q-12 14 0 30 q-10 18 2 50 M20 -112 q12 16 0 32 q12 14 2 30 q10 18 -2 50 M50 -106 q18 16 4 32 q16 14 2 30 q12 14 -8 40', null, '#0f6a34', 11);
    c.restore();
    path(c, 'M-2 -106 C-4 -122 6 -128 16 -126', null, INK, 10); path(c, 'M-2 -106 C-4 -122 6 -128 16 -126', null, '#6cc04a', 5);
    path(c, 'M-46 -68 C-42 -84 -30 -92 -18 -94', null, 'rgba(255,255,255,.85)', 9);
    Art.foam(c, 0, -6, 66, 12);
  });
  Art.def('slice', 170, 150, 85, 118, 1, function (c) {
    c.save(); c.translate(0, -14); c.rotate(-0.12);
    path(c, 'M-74 -58 A74 66 0 0 0 74 -58 Z', '#1f9445', INK, 7);
    path(c, 'M-64 -58 A64 56 0 0 0 64 -58 Z', '#d7ffb8');
    path(c, 'M-57 -58 A57 48 0 0 0 57 -58 Z', Art.lin(c, 0, -58, 0, -8, ['#ff4d6d', '#ff7a90']));
    path(c, 'M-74 -58 A74 66 0 0 0 74 -58 Z', null, INK, 7);
    [[-34, -46], [-12, -42], [12, -44], [34, -46], [-20, -26], [2, -22], [22, -28]].forEach(function (s, i) { ell(c, s[0], s[1], 3.6, 6, '#2b1420', null, 0, (i % 3 - 1) * 0.4); });
    path(c, 'M-48 -52 C-46 -40 -40 -30 -34 -26', null, 'rgba(255,255,255,.7)', 6);
    c.restore(); Art.foam(c, 0, -2, 54, 11);
  });
  Art.def('coin', 130, 130, 65, 65, 16, function (c, f) {
    var a = f / 16 * TAU, k = Math.cos(a), w = Math.max(0.09, Math.abs(k)), side = Math.sin(a) * 9;
    ell(c, side, 0, 50 * w, 50, '#c27a00', INK, 6);
    if (Math.abs(k) > 0.1) {
      c.save(); c.translate(-side * 0.4, 0); c.scale(w, 1);
      ell(c, 0, 0, 50, 50, Art.lin(c, -40, -50, 40, 50, ['#fff3a0', '#ffd02e', '#ff9f0a']), INK, 6);
      ell(c, 0, 0, 37, 37, null, '#e08a00', 5);
      star(c, 0, 1, 27, 0.5, 5, '#fff6bd', '#d98200', 4);
      path(c, 'M-34 -14 C-30 -26 -22 -33 -12 -36', null, '#fff', 7); c.restore();
    }
    if (f === 1 || f === 9) star(c, 22, -26, 24, 0.16, 4, '#fff');
  });
  Art.def('torpedo', 170, 150, 85, 75, 8, function (c, f) {
    c.save(); c.rotate(f / 8 * TAU);
    ell(c, 0, 0, 56, 56, Art.rad(c, 0, 0, 58, ['#8bf062', '#35b34a', '#177a36']), INK, 7);
    for (var i = 0; i < 4; i++) { c.rotate(TAU / 8); path(c, 'M0 -53 q14 26 0 53 q-14 26 0 53', null, '#0f6a34', 9); }
    c.restore();
    ell(c, -16, -10, 15, 16, '#fff', INK, 5); ell(c, 18, -10, 15, 16, '#fff', INK, 5); ell(c, -13, -8, 6, 7, INK); ell(c, 21, -8, 6, 7, INK);
    path(c, 'M-34 -32 L-8 -22 M36 -32 L10 -22', null, INK, 8); path(c, 'M-18 18 Q2 34 22 16', '#fff', INK, 6);
  });
  Art.def('halo', 200, 200, 100, 100, 1, function (c) { ell(c, 0, 0, 98, 98, Art.rad(c, 0, 0, 98, ['rgba(255,120,235,.75)', 'rgba(77,243,255,.28)', 'rgba(77,243,255,0)'])); });
  Art.def('dstar', 90, 90, 45, 45, 1, function (c) { star(c, 0, 2, 34, 0.48, 5, '#ffe14a', INK, 6); });

  /* =====================================================================
   * State
   * ===================================================================== */
  var canvas = $('view'), cx2d = canvas.getContext('2d', { alpha: false });
  var W = 0, H = 0, DPR = 1;
  var G = { mode: 'lobby', paused: false, t: 0, raceT: 0, count: 0, skis: [], views: [], bolts: [], torps: [], parts: [], rings: [], sharks: [], loose: [], T: null, humans: 1, finished: 0, endT: 0, overT: -1, goT: 0 };
  var cfg = { humans: 2, track: 0, auto: [null, null, null, null, null, null], device: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto'], touch: null, tilt: 'normal', riders: [{}, {}, {}, {}, {}, {}] };
  /* same-screen tilt presets: degrees that count as level, and degrees that give a full turn */
  var TILTS = { gentle: { label: 'Gentle', dead: 2, full: 16 }, normal: { label: 'Normal', dead: 3, full: 26 }, strong: { label: 'Strong', dead: 4, full: 42 } };
  var TILT_ORDER = ['gentle', 'normal', 'strong'];
  /* what players can pick in the lobby */
  var TOPS = ['mohawk', 'bunny', 'duck', 'leaf'], TOP_LABEL = { mohawk: 'Mohawk', bunny: 'Bunny', duck: 'Duck', leaf: 'Leaf' };
  var COLOR_LABEL = { '#ff3b5c': 'Red', '#ffc91f': 'Yellow', '#9b5cff': 'Purple', '#35d66b': 'Green', '#ff7a1f': 'Orange', '#22d3ee': 'Cyan' };
  var COLORS = Object.keys(COLOR_LABEL), NAME_MAX = 14;
  /* v2 key: older saves could pin a returning visitor to one player */
  var CFG_KEY = 'sb_cfg_v2';
  try {
    var saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if (saved) { if (saved.humans >= 1 && saved.humans <= MAX_HUMANS && saved.humans % 1 === 0) cfg.humans = +saved.humans; cfg.track = clamp(saved.track | 0, 0, 3); if (typeof saved.touch === 'boolean') cfg.touch = saved.touch;
      if (TILT_ORDER.indexOf(saved.tilt) >= 0) cfg.tilt = saved.tilt;
      if (Array.isArray(saved.riders)) cfg.riders = cfg.riders.map(function (_, i) { return cleanRider(saved.riders[i]); }); }
  } catch (e) { /* fresh start */ }
  function saveCfg() { try { localStorage.setItem(CFG_KEY, JSON.stringify({ humans: cfg.humans, track: cfg.track, touch: cfg.touch, tilt: cfg.tilt, riders: cfg.riders })); } catch (e) { /* ignore */ } }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pickOf(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* Rider profiles: what each player picked in the lobby, with anything a connected phone sends layered on top.
     Every field is optional; a missing one falls back to the slot's default. */
  var phoneRider = [{}, {}, {}, {}, {}, {}], phoneSent = [{}, {}, {}, {}, {}, {}];
  function cleanName(v) { return typeof v === 'string' ? Array.from(v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').trim()).slice(0, NAME_MAX).join('').trim() : ''; }
  function cleanRider(r) {
    var out = {}, name, color, top;
    if (!r || typeof r !== 'object') return out;
    name = cleanName(r.name); color = String(r.color || '').toLowerCase(); top = String(r.top || '').toLowerCase();
    if (name) out.name = name;
    if (/^#[0-9a-f]{6}$/.test(color)) out.color = color;
    if (TOPS.indexOf(top) >= 0) out.top = top;
    return out;
  }
  function riderName(slot) { return phoneRider[slot].name || cfg.riders[slot].name || 'P' + (slot + 1); }
  function riderLook(slot) {
    var base = RACERS[slot], color = phoneRider[slot].color || cfg.riders[slot].color || base.color;
    /* each palette color brings the suit and trim that were designed to go with it */
    var kit = RACERS.filter(function (r) { return r.color === color; })[0] || base;
    return { color: color, accent: kit.accent, suit: kit.suit, skin: base.skin, top: phoneRider[slot].top || cfg.riders[slot].top || base.top, hi: shade(color, 0.35), lo: shade(color, -0.22), lo2: shade(color, -0.38) };
  }
  function editRider(slot, field, value) {
    delete phoneRider[slot][field];
    if (value) cfg.riders[slot][field] = value; else delete cfg.riders[slot][field];
    saveCfg(); applyRiders();
  }
  function applyRiders() { G.skis.forEach(function (k) { if (k.human) { k.name = riderName(k.slot); k.look = riderLook(k.slot); } }); }
  function esc(v) { return String(v).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }

  function makeSki(slot, human) {
    return {
      slot: slot, human: human, name: human ? riderName(slot) : RACERS[slot].cpu, look: human ? riderLook(slot) : RACERS[slot],
      x: 0, y: 0, z: 0, vz: 0, a: 0, vx: 0, vy: 0, speed: 0, steer: 0, lean: 0, pitch: 0, air: false, airT: 0, flip: 0, flipping: false, ramp: null,
      idx: 0, s: 0, lat: 0, prog: 0, cp: 0, lap: 0, rank: slot + 1, done: false, place: 0, time: 0, lapStart: 0, bestLap: 0,
      score: 0, coins: 0, melons: 0, coinMeter: 0, charge: 0, boost: 0.5, boosting: false, padT: 0, spinT: 0, spinA: 0, safeT: 0, soak: 0, soakT: 0, slowT: 0,
      fireCd: 0, torpCd: 0, shootWas: false, combo: 0, comboT: 0, sharks: 0, hits: 0, wrongT: 0, whirl: null, whirlT: 0, shake: 0, wet: 0, trail: [], trailD: 0, emit: 0,
      inp: { steer: 0, gas: 0, brake: 0, boost: false, shoot: false }, bumpT: 0, stuckT: 0, lostPhone: false,
      cpu: { lane: 0, think: 0, skill: 0.94 + slot * 0.012 + Math.random() * 0.02, burst: 0, wantBoost: false, foe: false, torpT: 2 }, autopilot: !human
    };
  }

  function loadTrack(i) {
    G.T = window.GameTracks.build(i);
    var T = G.T, neon = T.theme.glow;
    T.coins.concat(T.melons).forEach(function (o) { o.on = true; o.t = 0; });
    G.sharks = T.sharkHomes.map(function (h, k) {
      var p = T.at(h.s, h.lat);
      return { s0: h.s, s: h.s, lat: h.lat, x: p.x, y: p.y, a: p.a, sp: 6, idx: -1, chompT: 0, dizzyT: 0, tired: 0, chasing: false, ph: k * 1.3, kind: neon ? 'sharkN_' : 'shark_', dir: 1, hop: 0 };
    });
    G.bolts = []; G.torps = []; G.parts = []; G.rings = []; G.loose = [];
  }

  function startWorld(track, humans, mode) {
    loadTrack(track);
    G.mode = mode; G.humans = humans; G.paused = false; G.raceT = 0; G.finished = 0; G.endT = 0; G.overT = -1; G.count = mode === 'race' ? 4.2 : 0; G.lastCount = 9; G.goT = 0;
    var totalRacers = Math.max(MIN_RACERS, humans), wide = totalRacers > 4;
    G.skis = [];
    for (var r = 0; r < totalRacers; r++) G.skis.push(makeSki(r, r < humans));
    var T = G.T;
    G.skis.forEach(function (k, i) {
      /* staggered grid: two lanes for four racers, three lanes for bigger fields so the back row stays close */
      var lane = wide ? (i % 3 - 1) * 6.4 : (i % 2 ? 1 : -1) * 5.2, p = T.at(-9 - i * (wide ? 3.2 : 5), lane);
      k.x = p.x; k.y = p.y; k.a = p.a; k.cpu.lane = lane;
      var q = T.locate(k.x, k.y, -1); k.idx = q.i; k.s = q.s; k.prog = q.s - T.L;
    });
    rankAll();
    G.views = [];
    var n = mode === 'race' ? humans : 1;
    for (var v = 0; v < n; v++) G.views.push(newView(v));
    layout();
  }

  function newView(slot) {
    var k = G.skis[slot];
    return { slot: slot, x: 0, y: 0, w: 1, h: 1, yaw: k.a, eye: k.a, cyaw: k.a, camX: k.x, camY: k.y, zoom: 1, look: 0, z: 0, s: k.s, roll: 0, pops: [], drops: [], orbit: 0, banner: null, lift: [] };
  }

  /* =====================================================================
   * Canvas sizing and split screen
   * ===================================================================== */
  function resize() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    var bw = Math.round(W * DPR), bh = Math.round(H * DPR);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    Art.dpr = DPR;
    layout();
    refreshTouchPad();
  }
  /* three and four players share a 2x2 grid; five and six a 3x2 grid */
  function gridCols(n) { return n > 4 ? 3 : 2; }
  function layout() {
    var v = G.views, n = v.length, hw = W / 2, hh = H / 2;
    function put(i, x, y, w, h) { v[i].x = x; v[i].y = y; v[i].w = w; v[i].h = h; }
    if (n === 1) put(0, 0, 0, W, H);
    else if (n === 2) {
      if (W >= H * 1.05) { put(0, 0, 0, hw, H); put(1, hw, 0, hw, H); } else { put(0, 0, 0, W, hh); put(1, 0, hh, W, hh); }
    } else {
      var cols = gridCols(n), cw = W / cols;
      for (var i = 0; i < n; i++) put(i, i % cols * cw, Math.floor(i / cols) * hh, cw, hh);
    }
  }

  /* =====================================================================
   * Input: keyboard + gamepads + phones, merged per slot
   * ===================================================================== */
  var down = Object.create(null), GAMEKEYS = {};
  KEYS.forEach(function (m) { ['up', 'down', 'left', 'right', 'boost', 'shoot'].forEach(function (k) { m[k].forEach(function (c) { GAMEKEYS[c] = 1; }); }); });
  window.addEventListener('keydown', function (e) {
    Sound.unlock();
    if (typing()) { if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape') document.activeElement.blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    down[e.code] = true;
    if (G.mode === 'race') {
      if (GAMEKEYS[e.code] && !overlayOpen()) e.preventDefault();
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); setPause(!G.paused); }
      if (!e.repeat && e.code === 'Enter' && !$('results').hidden && !onButton() && resultsReady()) { e.preventDefault(); startRace(); }
    } else if (!e.repeat) lobbyKey(e);
    if (!e.repeat && e.code === 'KeyM') $('btn-music').click();
  });
  window.addEventListener('keyup', function (e) { down[e.code] = false; });
  window.addEventListener('blur', function () { down = Object.create(null); releaseTouch(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && G.mode === 'race') setPause(true); });
  ['pointerdown', 'touchend'].forEach(function (n) { window.addEventListener(n, function () { Sound.unlock(); }, { passive: true }); });

  function typing() { return !!document.activeElement && document.activeElement.tagName === 'INPUT'; }
  function onButton() { return !!document.activeElement && document.activeElement !== document.body; }
  function held(list) { for (var i = 0; i < list.length; i++) if (down[list[i]]) return true; return false; }

  /* On-screen pad: drives P1 on the same screen that shows the race. cfg.touch is null until the player picks ON or OFF. */
  var touchPadEnabled = false, touchInset = 0, touchHeld = { left: [], right: [], boost: [], shoot: [] };
  var tilt = { on: false, pending: false, seen: false, dip: 0, steer: 0, timer: 0 };
  function wantsTouch() { return cfg.touch === null ? 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900 : cfg.touch; }
  function touchDown(name) { return touchHeld[name].length > 0; }
  function touchSteer() { return clamp((touchDown('right') ? 1 : 0) - (touchDown('left') ? 1 : 0) + (tilt.on ? tilt.steer : 0), -1, 1); }

  var pads = [];
  function pollPads() {
    var out = [], raw = [];
    try { raw = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { raw = []; }
    for (var i = 0; i < raw.length; i++) if (raw[i] && raw[i].connected && raw[i].buttons.length >= 4) out.push(readPad(raw[i]));
    pads = out;
  }
  function readPad(g) {
    function b(i) { var q = g.buttons[i]; return !!q && (q.pressed || q.value > 0.35); }
    var x = g.axes[0] || 0, y = g.axes[1] || 0, up = b(12), dn = b(13), lf = b(14), rt = b(15);
    /* unmapped pads report the D-pad as a hat axis */
    if (g.mapping !== 'standard' && g.axes.length > 9 && Math.abs(g.axes[9]) <= 1.01) {
      var d = Math.round((g.axes[9] + 1) * 3.5);
      if (g.axes[9] !== 0) { up = up || d === 0 || d === 1 || d === 7; rt = rt || d === 1 || d === 2 || d === 3; dn = dn || d === 3 || d === 4 || d === 5; lf = lf || d === 5 || d === 6 || d === 7; }
    }
    var m = Math.abs(x), sx = m < 0.14 ? 0 : Math.sign(x) * Math.pow((m - 0.14) / 0.86, 1.25);
    if (lf) sx = -1; if (rt) sx = 1;
    var gas = b(0) || b(7) ? 1 : 0, brake = dn || (y > 0.65 && m < 0.6) ? 1 : 0;
    if (!gas && !brake && (Math.hypot(x, y) > 0.35 || lf || rt || up)) gas = 1;
    return { index: g.index, name: padName(g.id), steer: clamp(sx, -1, 1), gas: gas, brake: brake, boost: b(1) || b(4) || b(6), shoot: b(2) || b(3) || b(5), a: b(0), bb: b(1), start: b(9), up: up || y < -0.6, down: dn || y > 0.6, left: lf || x < -0.6, right: rt || x > 0.6 };
  }
  function padName(id) {
    if (/joy-?con/i.test(id)) return 'Joy-Con';
    if (/057e|pro controller|switch/i.test(id)) return 'Switch Pro';
    if (/xbox|xinput|045e/i.test(id)) return 'Xbox';
    if (/dualsense|dualshock|054c|playstation/i.test(id)) return 'PlayStation';
    return 'Gamepad';
  }
  function humansNow() { return G.mode === 'race' ? G.humans : cfg.humans; }
  /* explicitly chosen pads win; the rest fill "auto" players who have no phone */
  function padFor(slot) {
    var dev = cfg.device[slot], n = humansNow(), i, s;
    if (dev.indexOf('pad') === 0) { for (i = 0; i < pads.length; i++) if (pads[i].index === +dev.slice(3)) return pads[i]; return null; }
    if (dev !== 'auto' || phoneOn(slot)) return null;
    var free = pads.filter(function (p) { for (var q = 0; q < n; q++) if (cfg.device[q] === 'pad' + p.index) return false; return true; });
    for (i = 0, s = 0; s < n; s++) {
      if (cfg.device[s] !== 'auto' || phoneOn(s)) continue;
      if (s === slot) return free[i] || null;
      i++;
    }
    return null;
  }

  function readInput(slot, out) {
    var steer = 0, gas = 0, brake = 0, boost = false, shoot = false, dev = cfg.device[slot], viaPhone = false;
    if (dev === 'auto' || dev === 'keys') {
      /* a solo player can use either WASD or the arrows */
      (humansNow() === 1 ? [KEYS[0], KEYS[1]] : [KEYS[slot]]).forEach(function (q) {
        if (held(q.left)) steer -= 1; if (held(q.right)) steer += 1;
        if (held(q.up)) gas = 1; if (held(q.down)) brake = 1;
        if (held(q.boost)) boost = true; if (held(q.shoot)) shoot = true;
      });
      steer = clamp(steer, -1, 1);
    }
    var p = padFor(slot);
    if (p) { if (Math.abs(p.steer) > Math.abs(steer)) steer = p.steer; gas = Math.max(gas, p.gas); brake = Math.max(brake, p.brake); boost = boost || p.boost; shoot = shoot || p.shoot; }
    if (dev === 'auto' || dev === 'phone') {
      var f = phoneInput(slot);
      if (f) {
        viaPhone = true;
        if (Math.abs(f.steer) > Math.abs(steer)) steer = clamp(+f.steer || 0, -1, 1);
        gas = Math.max(gas, f.throttle == null ? 1 : +f.throttle || 0); boost = boost || !!f.boost; shoot = shoot || !!f.shoot;
      }
    }
    if (slot === 0 && touchPadEnabled) {
      steer = clamp(steer + touchSteer(), -1, 1);
      if (touchDown('boost')) { boost = true; gas = 1; } /* no GAS button, so BOOST also drives when Auto-Gas is off */
      if (touchDown('shoot')) shoot = true;
    }
    if (autoGas(slot, viaPhone) && !brake) gas = 1;
    out.steer = steer; out.gas = brake ? 0 : gas; out.brake = brake; out.boost = boost; out.shoot = shoot;
  }
  function autoGas(slot, viaPhone) {
    if (cfg.auto[slot] !== null) return cfg.auto[slot];
    return (slot === 0 && touchPadEnabled) || (viaPhone === undefined ? phoneOn(slot) : viaPhone);
  }

  /* =====================================================================
   * Phones
   * ===================================================================== */
  var host = null, hostState = 'off', phones = [], qrFor = '', phoneSeen = [false, false, false, false, false, false];
  function phoneAt(slot) { for (var i = 0; i < phones.length; i++) if (phones[i] && phones[i].slot === slot && phones[i].connected !== false) return phones[i]; return null; }
  function phoneOn(slot) { return (cfg.device[slot] === 'auto' || cfg.device[slot] === 'phone') && !!phoneAt(slot); }
  function phoneInput(slot) {
    if (!host || !host.getInput) return null;
    try { var i = host.getInput(slot); return i && i.connected !== false ? i : null; } catch (e) { return null; }
  }
  function onPhones(list, status) {
    var before = phones.filter(function (p) { return p && p.connected !== false; }).map(function (p) { return p.slot; });
    phones = Array.isArray(list) ? list.map(function (p) { return p && { slot: p.slot, name: p.name, color: p.color, top: p.top, connected: p.connected }; }) : [];
    if (status) hostState = status;
    phones.forEach(function (p) {
      if (!p || p.connected === false || !(p.slot >= 0 && p.slot < MAX_HUMANS)) return;
      phoneSeen[p.slot] = true;
      if (before.indexOf(p.slot) < 0) { phoneRider[p.slot] = {}; phoneSent[p.slot] = {}; }
      phoneProfile(p);
      if (before.indexOf(p.slot) < 0) {
        Sound.play('join'); toast('P' + (p.slot + 1) + ' phone connected!');
        if (G.mode === 'lobby' && p.slot + 1 > cfg.humans) { cfg.humans = p.slot + 1; saveCfg(); }
      }
    });
    before.forEach(function (s) { if (!phoneAt(s)) toast('P' + (s + 1) + ' phone dropped out' + (G.mode === 'race' ? '. Autopilot has the wheel.' : '')); });
    applyRiders(); refreshLobby(); refreshPhonePanel();
  }
  /* A field counts only when it is non-empty and new, so a repeated update cannot undo an edit made in the lobby */
  function phoneProfile(p) {
    var got = cleanRider(p);
    /* the bridge's stock label means no name was chosen, or that it was cleared on the phone */
    if (/^Player \d+$/.test(got.name)) { delete got.name; delete phoneSent[p.slot].name; delete phoneRider[p.slot].name; }
    Object.keys(got).forEach(function (f) {
      if (phoneSent[p.slot][f] === got[f]) return;
      phoneSent[p.slot][f] = phoneRider[p.slot][f] = got[f];
    });
  }
  function startHost() {
    if (!window.PhoneBridge || !window.PhoneBridge.createHost) { hostState = 'missing'; refreshPhonePanel(); return; }
    if (host && host.destroy) { try { host.destroy(); } catch (e) { /* already gone */ } }
    host = null; qrFor = ''; hostState = 'connecting'; refreshPhonePanel();
    try {
      var r = window.PhoneBridge.createHost({ onPlayersChange: onPhones, onInput: function () {} });
      if (r && r.roomCode) { host = r; refreshPhonePanel(); }
      Promise.resolve(r).then(function (h) { host = h; if (h && h.status) hostState = h.status; refreshPhonePanel(); refreshLobby(); },
        function () { hostState = 'error'; refreshPhonePanel(); });
    } catch (e) { hostState = 'error'; refreshPhonePanel(); }
  }
  function joinUrl() {
    if (!host) return '';
    return location.protocol === 'file:' ? location.href.split(/[?#]/)[0] + '?controller=' + host.roomCode : host.joinUrl;
  }
  function refreshPhonePanel() {
    var st = host && host.status ? host.status : hostState, code = host && host.roomCode, ok = !!code && st !== 'error';
    var joined = phones.filter(function (p) { return p && p.connected !== false; }).length;
    $('room-code').textContent = ok ? code : '····';
    $('phone-panel').dataset.state = st;
    $('phone-status').textContent = joined ? joined + (joined === 1 ? ' phone' : ' phones') + ' connected!' +
      (joined >= MAX_HUMANS ? ' Everyone is in.' : st === 'ready' ? ' Scan to add more.' : ' Reopening the room so more can join…') :
      st === 'missing' ? 'Phone controllers are not available in this copy of the game.' :
      st === 'error' ? 'Could not open a phone room. Check the internet connection, then try again.' :
        st === 'ready' ? (location.protocol === 'file:' ? 'Room is open on this computer. Put the game on a web address so phones can scan in.' : 'Scan with a phone camera. Tilt to steer!') : 'Opening a phone room…';
    $('btn-retry').hidden = st !== 'error';
    $('btn-open-phone').disabled = !ok;
    var url = ok ? joinUrl() : '';
    if (url && url !== qrFor) {
      qrFor = url; $('qr').textContent = '';
      try { window.PhoneBridge.renderQRCode($('qr'), url); } catch (e) { $('qr').textContent = 'Go to ' + url; }
      $('join-url').textContent = url.replace(/^https?:\/\//, '');
    } else if (!url) { qrFor = ''; $('qr').textContent = ''; $('join-url').textContent = ''; }
  }

  /* =====================================================================
   * Particles and feedback
   * ===================================================================== */
  function part(x, y, z, vx, vy, vz, life, r, col, g) {
    if (G.parts.length > 620) return;
    G.parts.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: 0, life: life, r: r, col: col, g: g == null ? 15 : g });
  }
  function burst(x, y, z, n, sp, cols, r, up) {
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = sp * (0.35 + Math.random() * 0.65); part(x, y, z, Math.cos(a) * v, Math.sin(a) * v, (up || 6) * (0.4 + Math.random() * 0.8), rnd(0.4, 0.95), r * rnd(0.5, 1.2), pickOf(cols)); }
  }
  function ring(x, y, r1, life, col, wide) { if (G.rings.length > 60) G.rings.shift(); G.rings.push({ x: x, y: y, r1: r1, life: life, t: 0, col: col || '255,255,255', wide: wide || 0.5 }); }
  var FOAM = ['#ffffff', '#e4fbff', '#c5f3ff'], JUICE = ['#ff4d6d', '#ff8fa3', '#ff2f58', '#ffd1da', '#4cc35a'], RAINBOW = ['#ff4d5e', '#ff9f1c', '#ffe14a', '#4be07a', '#35b9ff', '#a96bff'];

  function viewOf(k) { for (var i = 0; i < G.views.length; i++) if (G.views[i].slot === k.slot) return G.views[i]; return null; }
  function pop(k, text, col, big) { var v = G.mode === 'race' && viewOf(k); if (!v) return; if (v.pops.length > 3) v.pops.shift(); v.pops.push({ text: text, col: col || '#fff', t: 0, big: !!big }); }
  function banner(k, text, col, life) { var v = G.mode === 'race' && viewOf(k); if (v && !k.done || v && life > 9) v.banner = { text: text, col: col || '#fff', t: 0, life: life || 1.5 }; }
  function shake(k, a) { k.shake = Math.min(1.6, Math.max(k.shake, a)); }
  /* full volume beside a human, quieter with distance */
  function hear(name, x, y, vol, extra) {
    if (G.mode !== 'race') return;
    var best = 1e9;
    for (var i = 0; i < G.humans; i++) best = Math.min(best, Math.hypot(G.skis[i].x - x, G.skis[i].y - y));
    var v = (vol == null ? 1 : vol) * clamp(1.1 - best / 75, 0, 1);
    if (v > 0.05) Sound.play(name, v, extra);
  }
  function sayTo(k, name, vol, extra) { if (G.mode === 'race' && k.human) Sound.play(name, vol, extra); }

  /* =====================================================================
   * Rules
   * ===================================================================== */
  function addScore(k, n) { if (!k.done) k.score = Math.max(0, k.score + n); }
  function gainCharge(k) { if (k.charge < 3) { k.charge++; if (k.charge === 1) pop(k, 'TORPEDO READY!', '#9dff6b'); } }

  function takeCoin(k, o) {
    k.combo = k.comboT > 0 ? k.combo + 1 : 1; k.comboT = 1.7;
    var bonus = k.combo >= 3 ? Math.min(k.combo, 10) * 10 : 0;
    k.coins++; k.coinMeter++; addScore(k, 50 + bonus); k.boost = Math.min(1, k.boost + 0.035);
    if (k.coinMeter >= 8) { k.coinMeter = 0; gainCharge(k); }
    pop(k, bonus ? '+' + (50 + bonus) + '  x' + k.combo : '+50', '#ffe14a');
    sayTo(k, 'coin', 0.8, k.combo - 1);
    for (var i = 0; i < 6; i++) part(o.x, o.y, 1.3 + (o.z || 0), rnd(-4, 4) + k.vx * 0.5, rnd(-4, 4) + k.vy * 0.5, rnd(2, 7), 0.5, 0.16, i % 2 ? '#fff6bd' : '#ffd02e');
  }
  function takeMelon(k, o) {
    k.melons++; addScore(k, 150); k.boost = Math.min(1, k.boost + 0.5); gainCharge(k);
    pop(k, '+150 MELON!', '#ff8fa3', true); sayTo(k, 'melon');
    burst(o.x, o.y, 1, 22, 9, JUICE, 0.32, 8);
    for (var i = 0; i < 5; i++) part(o.x, o.y, 1, rnd(-6, 6), rnd(-6, 6), rnd(5, 10), 0.9, 0.12, '#2b1420');
    ring(o.x, o.y, 5, 0.6, '255,140,165');
  }
  function dropCoins(k, n) {
    n = Math.min(n, k.coins); if (n <= 0) return;
    k.coins -= n; addScore(k, -50 * n);
    for (var i = 0; i < n; i++) {
      if (G.loose.length > 40) G.loose.shift();
      G.loose.push({ x: k.x, y: k.y, z: k.z + 1, vx: rnd(-9, 9) + k.vx * 0.3, vy: rnd(-9, 9) + k.vy * 0.3, vz: rnd(7, 12), t: 0 });
    }
  }
  function spinOut(k, time, from) {
    if (k.safeT > 0 || k.spinT > 0 || k.done || k.whirlT > 0) return false;
    k.spinT = time; k.spinA = 0; k.safeT = time + 2.2; k.soak = 0; k.boosting = false;
    k.vx *= 0.45; k.vy *= 0.45; shake(k, 1.1); k.wet = 1;
    burst(k.x, k.y, k.z + 0.6, 20, 9, FOAM, 0.4, 8); ring(k.x, k.y, 7, 0.7);
    sayTo(k, 'spin', 0.8);
    if (from) from.hits++;
    return true;
  }
  function dizzyShark(sh, by) {
    if (sh.dizzyT > 0) return;
    sh.dizzyT = 5; sh.chompT = 0; sh.hop = 1; ring(sh.x, sh.y, 6, 0.6); burst(sh.x, sh.y, 1.4, 14, 7, FOAM, 0.35, 7);
    if (by) { by.sharks++; addScore(by, 200); pop(by, '+200 DIZZY SHARK!', '#8be9ff', true); }
    hear('dizzy', sh.x, sh.y, 0.9);
  }
  function boom(x, y, owner) {
    burst(x, y, 1, 46, 17, JUICE.concat(FOAM), 0.6, 15); burst(x, y, 1, 16, 8, FOAM, 0.8, 20);
    ring(x, y, 13, 0.65, '255,255,255', 1.6); ring(x, y, 9, 0.9, '255,120,150', 1); ring(x, y, 16, 1.1, '255,255,255', 0.5);
    hear('boom', x, y, 1);
    G.skis.forEach(function (k) {
      var d = Math.hypot(k.x - x, k.y - y);
      if (d < 45) shake(k, 1.2 * (1 - d / 45));
      if (k === owner || d > 10.5 || k.z > 5) return;
      if (spinOut(k, 1.5, owner)) {
        k.vz = 8; k.air = true; k.airT = 0; dropCoins(k, 5);
        addScore(owner, 200); pop(owner, '+200 MELONED ' + k.name.toUpperCase() + '!', '#9dff6b', true);
        banner(k, 'MELONED!', '#ff8fa3', 1.2);
      }
    });
    G.sharks.forEach(function (sh) { if (Math.hypot(sh.x - x, sh.y - y) < 11) dizzyShark(sh, owner); });
    G.T.bumpers.forEach(function (b) { if (Math.hypot(b.x - x, b.y - y) < 12) b.wob = 1; });
  }

  function fire(k, dt) {
    k.fireCd -= dt; k.torpCd -= dt;
    var press = k.inp.shoot && !k.shootWas; k.shootWas = k.inp.shoot;
    if (k.spinT > 0 || k.whirlT > 0 || k.done || !k.inp.shoot) return;
    /* a fresh press launches a loaded torpedo; holding streams the cannon */
    if (press && k.charge > 0 && k.torpCd <= 0) {
      k.charge--; k.torpCd = 0.9; k.fireCd = 0.35;
      G.torps.push({ x: k.x + Math.cos(k.a) * 4, y: k.y + Math.sin(k.a) * 4, z: k.z + 0.9, a: k.a, sp: Math.max(62, k.speed + 24), t: 0, owner: k, idx: k.idx });
      hear('launch', k.x, k.y, 1); shake(k, 0.45);
      burst(k.x + Math.cos(k.a) * 3, k.y + Math.sin(k.a) * 3, 1, 10, 7, FOAM, 0.35, 5);
      return;
    }
    if (k.fireCd > 0) return;
    k.fireCd = 0.115;
    /* gentle aim assist inside a narrow cone */
    var best = 1e9, aim = k.a;
    function consider(x, y, vx, vy) {
      var dx = x - k.x, dy = y - k.y, d = Math.hypot(dx, dy); if (d > 62 || d < 1) return;
      var lead = d / 95, a = Math.atan2(dy + vy * lead, dx + vx * lead), off = Math.abs(wrap(a - k.a));
      if (off < 0.24 && d * (1 + off * 4) < best) { best = d * (1 + off * 4); aim = a; }
    }
    G.skis.forEach(function (o) { if (o !== k && !o.done) consider(o.x, o.y, o.vx - k.vx, o.vy - k.vy); });
    G.sharks.forEach(function (o) { if (o.dizzyT <= 0) consider(o.x, o.y, -k.vx, -k.vy); });
    aim += rnd(-0.018, 0.018);
    G.bolts.push({ x: k.x + Math.cos(k.a) * 3.2, y: k.y + Math.sin(k.a) * 3.2, z: k.z + 1.5, vx: Math.cos(aim) * 95 + k.vx * 0.9, vy: Math.sin(aim) * 95 + k.vy * 0.9, t: 0, owner: k });
    hear('cannon', k.x, k.y, k.human ? 0.8 : 0.4);
  }

  function soakSki(k, by) {
    k.slowT = 0.5; k.soakT = 1.6; k.wet = Math.min(1, k.wet + 0.35); shake(k, 0.25);
    hear('hit', k.x, k.y, 0.7);
    if (k.safeT > 0 || k.spinT > 0) return;
    k.soak++;
    if (k.soak % 3 === 0) dropCoins(k, 1);
    if (k.soak >= 7 && spinOut(k, 1.1, by)) { addScore(by, 100); pop(by, '+100 SOAKED ' + k.name.toUpperCase() + '!', '#8be9ff', true); }
  }

  /* =====================================================================
   * CPU driving (also used for finished racers and dropped phones)
   * ===================================================================== */
  function inSights(k, o, range) { var dx = o.x - k.x, dy = o.y - k.y; return Math.hypot(dx, dy) < range && Math.abs(wrap(Math.atan2(dy, dx) - k.a)) < 0.2; }
  function drive(k, dt) {
    var c = k.cpu, T = G.T, inp = k.inp, hw = T.HW[k.idx];
    c.think -= dt;
    if (c.think <= 0) {
      c.think = 0.22 + Math.random() * 0.12;
      var bestV = -1e9, bestLane = c.lane, bend = T.K[(k.idx + 9) % T.N];
      for (var i = -3; i <= 3; i++) {
        var lane = i / 3 * (hw - 4), v = -Math.abs(lane - k.lat) * 0.045 - Math.abs(lane) * 0.01 + clamp(lane * bend * 3, -0.6, 0.6);
        v += laneValue(k, lane, T.coins, 0.5) + laneValue(k, lane, T.melons, 1.5);
        v -= laneRisk(k, lane, T.bumpers, 3) + laneRisk(k, lane, T.whirls, 2) + sharkRisk(k, lane);
        if (Math.abs(lane - c.lane) < 2) v += 0.25;
        if (v > bestV) { bestV = v; bestLane = lane; }
      }
      c.lane = bestLane;
      c.wantBoost = k.boost > (c.wantBoost ? 0.06 : 0.5) && Math.abs(T.K[(k.idx + 6) % T.N]) < 0.02;
      c.foe = G.skis.some(function (o) { return o !== k && !o.done && inSights(k, o, 42); }) || G.sharks.some(function (o) { return o.dizzyT <= 0 && inSights(k, o, 30); });
      if (c.foe && Math.random() < 0.4) c.burst = 0.4;
    }
    c.burst -= dt; c.torpT -= dt;
    var look = 13 + k.speed * 0.42, p = T.at(k.s + look, c.lane), err = wrap(Math.atan2(p.y - k.y, p.x - k.x) - k.a);
    inp.steer = clamp(err * 2.6, -1, 1); inp.gas = Math.abs(err) > 1.1 ? 0.5 : 1; inp.brake = 0; inp.boost = c.wantBoost && !k.done;
    if (k.charge > 0) { inp.shoot = c.torpT <= 0 && !k.shootWas && (c.foe || k.rank > 1); if (inp.shoot) c.torpT = rnd(3.5, 7); } else inp.shoot = c.burst > 0;
    if (k.done) inp.shoot = false;
  }
  function ahead(k, s) { return G.T.wrapS(s - k.s); }
  function laneValue(k, lane, list, worth) {
    var v = 0;
    for (var i = 0; i < list.length; i++) { var o = list[i]; if (!o.on || o.z) continue; var d = ahead(k, o.s); if (d > 6 && d < 55 && Math.abs(o.lat - lane) < 3.4) v += worth * (1 - d / 70); }
    return Math.min(v, 2.4);
  }
  function laneRisk(k, lane, list, bad) {
    var v = 0;
    for (var i = 0; i < list.length; i++) { var o = list[i], d = ahead(k, o.s); if (d < 48 && Math.abs(o.lat - lane) < o.r + 2.6) v += bad; }
    return v;
  }
  function sharkRisk(k, lane) {
    var v = 0;
    for (var i = 0; i < G.sharks.length; i++) { var o = G.sharks[i]; if (o.dizzyT <= 0 && ahead(k, o.s) < 40 && Math.abs(o.lat - lane) < 4) v += 1.6; }
    return v;
  }

  /* =====================================================================
   * Simulation
   * ===================================================================== */
  var loc = {}, tmpP = {};
  function lapDelta(d) { var L = G.T.L; d %= L; return d > L / 2 ? d - L : d < -L / 2 ? d + L : d; }

  function stepSki(k, dt) {
    var T = G.T, inp = k.inp, racing = G.count <= 0, i;
    if (k.autopilot || k.done || k.lostPhone) drive(k, dt); else readInput(k.slot, inp);
    if (!racing) { inp.gas = 0; inp.boost = false; inp.brake = 0; inp.shoot = false; k.shootWas = true; }

    k.padT = Math.max(0, k.padT - dt); k.safeT = Math.max(0, k.safeT - dt); k.slowT = Math.max(0, k.slowT - dt); k.soakT = Math.max(0, k.soakT - dt);
    k.comboT = Math.max(0, k.comboT - dt); k.bumpT = Math.max(0, k.bumpT - dt);
    if (k.soakT <= 0) k.soak = 0;
    k.shake = Math.max(0, k.shake - dt * 2.6); k.wet = Math.max(0, k.wet - dt * 0.55);
    k.steer += (inp.steer - k.steer) * Math.min(1, dt * 9);

    var c = Math.cos(k.a), n = Math.sin(k.a), fwd = k.vx * c + k.vy * n, side = -k.vx * n + k.vy * c, spinning = k.spinT > 0;
    if (spinning) { k.spinT -= dt; k.spinA += dt * 11 * clamp(k.spinT * 1.6, 0.25, 1); if (k.spinT <= 0) { k.spinT = 0; k.spinA = 0; } }

    /* turbo */
    var was = k.boosting;
    k.boosting = racing && !spinning && inp.boost && k.boost > (was ? 0 : 0.06) && !k.done;
    if (k.boosting) { k.boost = Math.max(0, k.boost - dt * 0.3); if (!was) { sayTo(k, 'boost', 0.9); shake(k, 0.4); } }
    else k.boost = Math.min(1, k.boost + dt * 0.03);

    /* speed */
    var top = 41, acc = 25;
    if (k.boosting) { top = 57; acc = 52; }
    if (k.padT > 0) { top = Math.max(top, 60); acc = 75; }
    if (k.slowT > 0) top *= 0.74;
    if (G.mode === 'race' && !k.done) {
      var lead = -1e9, hb = -1e9;
      for (i = 0; i < G.skis.length; i++) { if (!G.skis[i].done) lead = Math.max(lead, G.skis[i].prog); if (i < G.humans) hb = Math.max(hb, G.skis[i].prog); }
      top *= 1 + clamp((lead - k.prog) / 900, 0, 0.1);
      if (!k.human) top *= k.cpu.skill * (1 - clamp((k.prog - hb - 25) / 700, 0, 0.13));
    }
    if (k.done) top = 26;
    var gas = spinning ? 0 : inp.gas;
    if (!k.air) {
      if (fwd < top) fwd = Math.min(top, fwd + acc * gas * dt * (1.25 - 0.6 * clamp(fwd / top, 0, 1)));
      else fwd += (top - fwd) * Math.min(1, dt * 1.7);
      if (inp.brake && !spinning) fwd = Math.max(-9, fwd - 46 * dt);
      if (gas < 0.05 && !inp.brake) fwd -= fwd * Math.min(1, dt * (spinning ? 1.5 : 0.75));
    }
    /* steering bites early; carving keeps a little slide */
    var bite = clamp(Math.abs(fwd) / 11, 0, 1) * (2.15 - 0.65 * clamp(fwd / 57, 0, 1)) * (k.air ? 0.45 : 1) * (fwd < -1 ? -1 : 1);
    if (!spinning) k.a = wrap(k.a + k.steer * bite * dt);
    var c2 = Math.cos(k.a), n2 = Math.sin(k.a);
    if (k.air) {
      var sp0 = Math.hypot(k.vx, k.vy), va = Math.atan2(k.vy, k.vx); va += wrap(k.a - va) * Math.min(1, dt * 1.6);
      if (sp0 > 1) { k.vx = Math.cos(va) * sp0; k.vy = Math.sin(va) * sp0; }
    } else {
      /* turning the nose creates slip, and grip turns that slip back into speed */
      k.vx = c * fwd - n * side; k.vy = n * fwd + c * side;
      if (!spinning) {
        var f2 = k.vx * c2 + k.vy * n2, s2 = -k.vx * n2 + k.vy * c2, keep = f2 * f2 + s2 * s2;
        s2 *= Math.exp(-dt * 4.6); f2 = (f2 < 0 ? -1 : 1) * Math.sqrt(Math.max(0, keep - s2 * s2));
        k.vx = c2 * f2 - n2 * s2; k.vy = n2 * f2 + c2 * s2;
      }
    }
    if (T.flow && !k.air && racing) { k.x += T.TX[k.idx] * T.flow * dt; k.y += T.TY[k.idx] * T.flow * dt; }
    k.x += k.vx * dt; k.y += k.vy * dt;

    /* whirlpools: drag in, twirl, fling out downstream */
    for (i = 0; i < T.whirls.length; i++) {
      var w = T.whirls[i], dx = k.x - w.x, dy = k.y - w.y, d = Math.hypot(dx, dy);
      if (d < w.r + 1 && !k.air && k.whirl !== w && k.safeT <= 0 && racing && !k.done) { k.whirl = w; k.whirlT = 0.85; k.spinA = 0; sayTo(k, 'spin', 0.7); banner(k, 'WHOOOOA!', '#b6ffe6', 1); shake(k, 0.8); }
      if (k.whirl === w && k.whirlT > 0) {
        k.whirlT -= dt; var ang = Math.atan2(dy, dx) + dt * 8, rr = Math.max(2.5, Math.min(d, w.r) - dt * 3);
        k.x = w.x + Math.cos(ang) * rr; k.y = w.y + Math.sin(ang) * rr; k.spinA += dt * 14; k.vx = k.vy = 0;
        if (k.whirlT <= 0) {
          var q = T.at(w.s, 0); k.whirlT = 0; k.a = q.a; k.vx = q.tx * 47; k.vy = q.ty * 47; k.vz = 7.5; k.z = 0.3; k.air = true; k.airT = 0; k.spinA = 0; k.safeT = Math.max(k.safeT, 1.6); k.padT = 0.4;
          burst(k.x, k.y, 1, 24, 10, FOAM, 0.4, 10); sayTo(k, 'ramp'); addScore(k, 50); pop(k, '+50 WHEEE!', '#b6ffe6', true);
        }
      } else if (k.whirl === w && d > w.r + 5) k.whirl = null;
    }

    /* giant inflatables */
    for (i = 0; i < T.bumpers.length; i++) {
      var b = T.bumpers[i], bx = k.x - b.x, by = k.y - b.y, bd = Math.hypot(bx, by), min = b.r + 1.5;
      if (bd >= min || k.z >= b.h * 0.6) continue;
      bx /= bd || 1; by /= bd || 1; k.x = b.x + bx * min; k.y = b.y + by * min;
      var into = k.vx * bx + k.vy * by; if (into >= 0) continue;
      k.vx -= bx * into * 1.6; k.vy -= by * into * 1.6;
      /* head-on hits also slide you past, so nobody gets parked on a duck */
      var sgn = -bx * T.TY[k.idx] + by * T.TX[k.idx] >= 0 ? 1 : -1; k.vx += -T.TY[k.idx] * sgn * 7; k.vy += T.TX[k.idx] * sgn * 7;
      if (into < -4) { b.wob = 1; shake(k, 0.6); burst(k.x, k.y, 0.6, 12, 7, FOAM, 0.35, 6); hear(b.type === 'duck' ? 'quack' : 'bump', k.x, k.y, 0.9); pop(k, b.type === 'duck' ? 'QUACK!' : 'BOING!', b.type === 'duck' ? '#ffe14a' : '#fff'); }
    }

    /* track bounds: springy, forgiving buoy lines */
    T.locate(k.x, k.y, k.idx, loc);
    var lim = loc.hw - 1.7;
    if (Math.abs(loc.lat) > lim) {
      var sg = loc.lat > 0 ? 1 : -1, over = Math.abs(loc.lat) - lim, nx = -loc.ty * sg, ny = loc.tx * sg, vn = k.vx * nx + k.vy * ny;
      k.x -= nx * over; k.y -= ny * over;
      if (vn > 0) {
        k.vx -= nx * vn * 1.45; k.vy -= ny * vn * 1.45;
        if (vn > 7 && k.bumpT <= 0) { k.bumpT = 0.35; shake(k, clamp(vn / 40, 0.15, 0.6)); burst(k.x + nx, k.y + ny, 0.5, 10, 6, FOAM, 0.3, 6); hear('bump', k.x, k.y, 0.5); }
      }
      var turn = wrap(Math.atan2(loc.ty, loc.tx) - k.a);
      if (Math.abs(turn) < 1.7) k.a = wrap(k.a + turn * Math.min(1, dt * 4.5));
      T.locate(k.x, k.y, k.idx, loc);
    }
    k.idx = loc.i; k.lat = loc.lat;
    var ds = lapDelta(loc.s - k.s); k.s = loc.s; k.prog += ds;

    /* ramps */
    var onRamp = null;
    if (!k.air) for (i = 0; i < T.ramps.length; i++) {
      var r = T.ramps[i], rx = k.x - r.x, ry = k.y - r.y, u = rx * r.c + ry * r.n, v = -rx * r.n + ry * r.c, run = k.vx * r.c + k.vy * r.n;
      if (Math.abs(v) >= r.w / 2 + 0.7 || u < -0.5 || u > r.len + 3 || run < 7) continue;
      if (u < r.len) { if (u < r.len * 0.45 || k.ramp === r) { onRamp = r; k.z += (Math.max(0, u / r.len * r.h) - k.z) * Math.min(1, dt * 22); } }
      else if (k.ramp === r) {
        var hot = k.boosting || k.padT > 0; k.air = true; k.airT = 0; k.z = r.h; k.vz = clamp(run * 0.2 + (hot ? 2.6 : 0), 5, 14);
        k.flipping = hot; k.flip = 0; sayTo(k, 'ramp'); burst(k.x, k.y, k.z, 14, 6, FOAM, 0.3, 5);
      }
    }
    k.ramp = onRamp;

    /* flight, with a little hang time at the top */
    if (k.air) {
      k.airT += dt; k.vz -= (Math.abs(k.vz) < 3.5 ? 9 : 16) * dt; k.z += k.vz * dt;
      if (k.flipping) k.flip = Math.min(1, k.flip + dt * 0.95);
      if (k.z <= 0) {
        k.z = 0; k.air = false; var big = k.airT > 0.7;
        burst(k.x, k.y, 0.3, big ? 26 : 10, big ? 11 : 6, FOAM, 0.42, big ? 9 : 5); ring(k.x, k.y, big ? 8 : 5, 0.7); shake(k, big ? 0.75 : 0.3); hear('splash', k.x, k.y, big ? 0.9 : 0.4);
        if (big && !spinning && !k.done) {
          var flipd = k.flipping && k.flip > 0.7, pts = Math.round(k.airT * 6) * 10 + (flipd ? 100 : 0); addScore(k, pts);
          pop(k, '+' + pts + (flipd ? ' SUPER FLIP!' : ' BIG AIR!'), '#ffd1f4', true);
        }
        k.flipping = false; k.flip = 0; k.vz = 0;
      }
    } else if (!onRamp && k.z > 0) k.z = Math.max(0, k.z - dt * 9);

    /* boost pads and laser gates */
    if (racing) {
      if (k.z < 1.5) for (i = 0; i < T.pads.length; i++) {
        var pd = T.pads[i], px = k.x - pd.x, py = k.y - pd.y;
        if (Math.abs(px * pd.c + py * pd.n) < pd.len / 2 + 1 && Math.abs(-px * pd.n + py * pd.c) < pd.w / 2 + 0.8) kick(k);
      }
      for (i = 0; i < T.gates.length; i++) { var gd = lapDelta(k.s - T.gates[i].s); if (gd >= 0 && gd < 3 && ds > 0) kick(k); }
      /* pickups */
      collect(k, T.coins, 3.1, takeCoin, 9); collect(k, T.melons, 3.3, takeMelon, 10);
      if (!spinning && !k.done) for (i = G.loose.length - 1; i >= 0; i--) { var lo = G.loose[i]; if (lo.t > 0.7 && Math.hypot(lo.x - k.x, lo.y - k.y) < 3.2 && k.z < 3) { takeCoin(k, lo); G.loose.splice(i, 1); } }
    }

    fire(k, dt);
    if (racing) laps(k, dt);

    /* pose */
    k.speed = Math.hypot(k.vx, k.vy);
    k.lean += (k.steer * clamp(k.speed / 26, 0, 1) * 0.5 - k.lean) * Math.min(1, dt * 7);
    var turbo = k.boosting || k.padT > 0, wantPitch = onRamp ? 0.27 : k.air ? clamp(k.vz * 0.035, -0.3, 0.4) : clamp(gas * 0.05 + (turbo ? 0.13 : 0), 0, 0.2);
    k.pitch += (wantPitch - k.pitch) * Math.min(1, dt * 8);

    /* wake and spray */
    k.trailD += k.speed * dt;
    if (k.trailD > 1.5) {
      k.trailD = 0;
      k.trail.push({ x: k.x - c2 * 2.4, y: k.y - n2 * 2.4, nx: -n2, ny: c2, t: G.t, on: k.z < 0.6, bo: turbo });
      if (k.trail.length > 56) k.trail.shift();
    }
    k.emit += dt * (k.speed * 0.8 + (k.boosting ? 40 : 0));
    while (k.emit > 1) {
      k.emit -= 1; if (k.z > 0.8 && !turbo) continue;
      var sd = rnd(-0.7, 0.7);
      part(k.x - c2 * 2.6 - n2 * sd, k.y - n2 * 2.6 + c2 * sd, k.z + 0.3, k.vx * 0.35 - c2 * 4 + rnd(-2, 2), k.vy * 0.35 - n2 * 4 + rnd(-2, 2), rnd(2.5, turbo ? 8 : 5.5), rnd(0.3, 0.7), rnd(0.12, turbo ? 0.42 : 0.28), turbo && Math.random() < 0.6 ? pickOf(RAINBOW) : pickOf(FOAM));
      if (Math.abs(k.lean) > 0.2 && !k.air) { var o2 = k.lean > 0 ? 1.1 : -1.1; part(k.x - n2 * o2, k.y + c2 * o2, 0.2, k.vx * 0.5 + n2 * o2 * 5, k.vy * 0.5 - c2 * o2 * 5, rnd(2, 6), 0.5, rnd(0.14, 0.32), '#fff'); }
    }
  }

  function kick(k) {
    if (k.padT < 0.6) { sayTo(k, 'pad', 0.8); shake(k, 0.5); ring(k.x, k.y, 6, 0.5, '255,240,140'); pop(k, 'ZOOM!', '#ffe14a'); }
    k.padT = 1.15;
  }
  function collect(k, list, rad2, fn, respawn) {
    if (k.spinT > 0.2 || k.done) return;
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (!o.on) continue;
      var dx = o.x - k.x, dy = o.y - k.y;
      if (dx * dx + dy * dy < rad2 * rad2 && Math.abs((o.z || 0) - k.z) < 3.4) { o.on = false; o.t = respawn; fn(k, o); }
    }
  }

  function laps(k, dt) {
    var T = G.T, sector = Math.floor(k.s / T.L * CHECKPOINTS) % CHECKPOINTS;
    if (sector === k.cp) {
      k.cp = (k.cp + 1) % CHECKPOINTS;
      if (sector === 0) {
        k.lap++;
        if (k.lap > 1) { var lt = G.raceT - k.lapStart; if (!k.bestLap || lt < k.bestLap) k.bestLap = lt; }
        k.lapStart = G.raceT;
        if (G.mode === 'race' && !k.done) {
          if (k.lap > LAPS) finish(k);
          else if (k.lap > 1) { sayTo(k, 'lap'); banner(k, k.lap === LAPS ? 'FINAL LAP!' : 'LAP ' + k.lap, '#ffe14a', 1.6); }
        }
      }
    }
    var along = Math.cos(k.a) * T.TX[k.idx] + Math.sin(k.a) * T.TY[k.idx];
    k.wrongT = along < -0.35 && k.spinT <= 0 && k.whirlT <= 0 ? k.wrongT + dt : 0;
    /* anything wedged for a while gets a helping current */
    if (k.inp.gas > 0.5 && k.speed < 2.5 && k.spinT <= 0 && k.whirlT <= 0) {
      k.stuckT += dt;
      if (k.stuckT > 2) { k.stuckT = 0; var p = T.at(k.s, 0); k.a = p.a; k.vx = p.tx * 14; k.vy = p.ty * 14; k.x += (p.x - k.x) * 0.3; k.y += (p.y - k.y) * 0.3; }
    } else k.stuckT = 0;
  }

  var PRIZE = [1000, 600, 300, 100, 50, 25], PLACE = ['1ST PLACE!', '2ND PLACE!', '3RD PLACE!', '4TH PLACE!', '5TH PLACE!', '6TH PLACE!'];
  function finish(k) {
    k.place = ++G.finished; k.time = G.raceT; k.score += PRIZE[k.place - 1]; k.done = true; k.lap = LAPS; k.boosting = false;
    if (!k.human) return;
    Sound.play('fanfare', k.place === 1 ? 1 : 0.7); banner(k, PLACE[k.place - 1], '#ffe14a', 99);
    for (var i = 0; i < 60; i++) part(k.x + rnd(-6, 6) + k.vx * 0.4, k.y + rnd(-6, 6) + k.vy * 0.4, rnd(3, 9), k.vx * 0.7 + rnd(-5, 5), k.vy * 0.7 + rnd(-5, 5), rnd(1, 9), rnd(1.2, 2.4), 0.28, pickOf(RAINBOW), 6);
  }

  function rankAll() {
    var o = G.skis.slice().sort(function (a, b) { if (a.done !== b.done) return a.done ? -1 : 1; return a.done ? a.place - b.place : b.prog - a.prog; });
    o.forEach(function (k, i) { k.rank = i + 1; });
    return o;
  }

  function stepShark(sh, dt) {
    var T = G.T;
    sh.hop = Math.max(0, sh.hop - dt * 1.6); sh.tired = Math.max(0, sh.tired - dt); sh.chompT = Math.max(0, sh.chompT - dt);
    var q = T.locate(sh.x, sh.y, sh.idx, tmpP); sh.idx = q.i; sh.lat = q.lat; sh.s = q.s;
    if (sh.dizzyT > 0) { sh.dizzyT -= dt; if (sh.dizzyT <= 0) sh.tired = 1.5; return; }
    var tx, ty, sp, tgt = null, bd = 30, away = Math.abs(lapDelta(sh.s - sh.s0));
    if (sh.tired <= 0) G.skis.forEach(function (k) { if (k.done || k.safeT > 0 || k.air) return; var d = Math.hypot(k.x - sh.x, k.y - sh.y); if (d < bd) { bd = d; tgt = k; } });
    if (tgt && away < 60) {
      var ld = clamp(bd / 40, 0, 0.8); tx = tgt.x + tgt.vx * ld; ty = tgt.y + tgt.vy * ld; sp = 19;
      if (!sh.chasing) { sh.chasing = true; hear('giggle', sh.x, sh.y, 0.5); }
    } else {
      sh.chasing = false; var p = T.at(sh.s0 + Math.sin(G.t * 0.35 + sh.ph) * 16, Math.sin(G.t * 0.6 + sh.ph * 2) * (q.hw - 5)); tx = p.x; ty = p.y; sp = away > 25 ? 13 : 7;
    }
    sh.a = wrap(sh.a + clamp(wrap(Math.atan2(ty - sh.y, tx - sh.x) - sh.a), -3.2 * dt, 3.2 * dt)); sh.sp += (sp - sh.sp) * Math.min(1, dt * 2.5);
    if (Math.hypot(tx - sh.x, ty - sh.y) > 0.8) { sh.x += Math.cos(sh.a) * sh.sp * dt; sh.y += Math.sin(sh.a) * sh.sp * dt; }
    q = T.locate(sh.x, sh.y, sh.idx, tmpP); var lim = q.hw - 2.5;
    if (Math.abs(q.lat) > lim) { var ov = (Math.abs(q.lat) - lim) * Math.sign(q.lat); sh.x += q.ty * ov; sh.y -= q.tx * ov; }
    G.skis.forEach(function (k) {
      if (k.z > 1.8 || k.done || sh.tired > 0 || Math.hypot(k.x - sh.x, k.y - sh.y) > 3.1) return;
      if (!spinOut(k, 0.95)) return;
      sh.chompT = 1.1; sh.tired = 4; sh.hop = 1; hear('chomp', sh.x, sh.y, 1); banner(k, pickOf(['CHOMP!', 'NOM NOM!', 'SHARK HUG!']), '#ffb3c8', 1.1); dropCoins(k, 2);
      burst(sh.x, sh.y, 1, 18, 9, FOAM, 0.45, 10);
    });
  }

  function stepShots(dt) {
    var i, j, T = G.T;
    for (i = G.bolts.length - 1; i >= 0; i--) {
      var b = G.bolts[i], dead = false; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z -= dt * 1.1;
      if (b.t > 0.62) { dead = true; ring(b.x, b.y, 2, 0.35); }
      for (j = 0; j < G.skis.length && !dead; j++) { var k = G.skis[j]; if (k !== b.owner && !k.done && Math.hypot(k.x - b.x, k.y - b.y) < 2.7 && Math.abs(k.z + 1 - b.z) < 3) { soakSki(k, b.owner); burst(b.x, b.y, b.z, 5, 6, FOAM, 0.28, 4); dead = true; } }
      for (j = 0; j < G.sharks.length && !dead; j++) { var sh = G.sharks[j]; if (Math.hypot(sh.x - b.x, sh.y - b.y) < 3) { dizzyShark(sh, b.owner); dead = true; } }
      for (j = 0; j < T.bumpers.length && !dead; j++) { var o = T.bumpers[j]; if (Math.hypot(o.x - b.x, o.y - b.y) < o.r + 0.6) { o.wob = Math.max(o.wob, 0.5); if (o.type === 'duck') hear('quack', o.x, o.y, 0.5); burst(b.x, b.y, b.z, 4, 5, FOAM, 0.25, 4); dead = true; } }
      if (dead) G.bolts.splice(i, 1);
    }
    for (i = G.torps.length - 1; i >= 0; i--) if (stepTorp(G.torps[i], dt)) { var t = G.torps[i]; G.torps.splice(i, 1); boom(t.x, t.y, t.owner); }
  }
  function stepTorp(t, dt) {
    t.t += dt; var T = G.T, q = T.locate(t.x, t.y, t.idx, tmpP); t.idx = q.i; var s = q.s, lat = q.lat, hw = q.hw, goal = null, gd = 55;
    function seek(o, range, cone) { var d = Math.hypot(o.x - t.x, o.y - t.y); if (d < Math.min(gd, range) && Math.abs(wrap(Math.atan2(o.y - t.y, o.x - t.x) - t.a)) < cone) { gd = d; goal = o; } }
    /* home on racers first, then sharks, otherwise follow the course */
    G.skis.forEach(function (k) { if (k !== t.owner && !k.done && k.safeT <= 0) seek(k, 55, 1.2); });
    if (!goal) G.sharks.forEach(function (o) { if (o.dizzyT <= 0) seek(o, 26, 0.7); });
    if (!goal) goal = T.at(s + 18, clamp(lat, -hw + 4, hw - 4) * 0.8);
    t.a = wrap(t.a + clamp(wrap(Math.atan2(goal.y - t.y, goal.x - t.x) - t.a), -4.6 * dt, 4.6 * dt));
    t.x += Math.cos(t.a) * t.sp * dt; t.y += Math.sin(t.a) * t.sp * dt; t.z += (0.9 - t.z) * dt * 3;
    part(t.x - Math.cos(t.a) * 1.5, t.y - Math.sin(t.a) * 1.5, t.z, rnd(-3, 3), rnd(-3, 3), rnd(2, 6), 0.6, rnd(0.2, 0.42), pickOf(Math.random() < 0.5 ? FOAM : JUICE));
    return t.t > 3.6 || Math.abs(lat) > hw + 1 ||
      G.skis.some(function (k) { return k !== t.owner && !k.done && k.z < 4 && Math.hypot(k.x - t.x, k.y - t.y) < 3.2; }) ||
      G.sharks.some(function (o) { return o.dizzyT <= 0 && Math.hypot(o.x - t.x, o.y - t.y) < 3; }) ||
      T.bumpers.some(function (o) { return Math.hypot(o.x - t.x, o.y - t.y) < o.r + 1; });
  }

  function bumpSkis() {
    for (var i = 0, n = G.skis.length; i < n; i++) for (var j = i + 1; j < n; j++) {
      var a = G.skis[i], b = G.skis[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 3 || d < 0.01 || Math.abs(a.z - b.z) > 1.8) continue;
      dx /= d; dy /= d; var push = (3 - d) / 2; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
      var rel = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy; if (rel <= 0) continue;
      var ka = b.boosting && !a.boosting ? 1.15 : 0.75, kb = a.boosting && !b.boosting ? 1.15 : 0.75;
      a.vx -= dx * rel * ka; a.vy -= dy * rel * ka; b.vx += dx * rel * kb; b.vy += dy * rel * kb;
      if (rel > 3 && a.bumpT <= 0) { a.bumpT = b.bumpT = 0.3; shake(a, 0.4); shake(b, 0.4); burst((a.x + b.x) / 2, (a.y + b.y) / 2, 0.8, 10, 6, FOAM, 0.3, 6); hear('bump', a.x, a.y, 0.7); }
    }
  }

  function step(dt) {
    G.t += dt; var i;
    if (G.count > 0) {
      G.count -= dt; var n = Math.ceil(G.count);
      if (n !== G.lastCount) { G.lastCount = n; if (n >= 1 && n <= 3) Sound.play('count'); }
      if (G.count <= 0) { Sound.play('go'); G.goT = G.t; }
    } else G.raceT += dt;

    for (i = 0; i < G.skis.length; i++) stepSki(G.skis[i], dt);
    bumpSkis(); for (i = 0; i < G.sharks.length; i++) stepShark(G.sharks[i], dt); stepShots(dt);
    [G.T.coins, G.T.melons].forEach(function (list) { for (var j = 0; j < list.length; j++) if (!list[j].on) { list[j].t -= dt; if (list[j].t <= 0) list[j].on = true; } });
    G.T.bumpers.forEach(function (b) { b.wob = Math.max(0, b.wob - dt * 0.9); });
    for (i = G.loose.length - 1; i >= 0; i--) {
      var l = G.loose[i]; l.t += dt; l.x += l.vx * dt; l.y += l.vy * dt; l.vz -= 22 * dt; l.z += l.vz * dt;
      if (l.z < 0) { l.z = 0; l.vz = 0; l.vx *= 0.9; l.vy *= 0.9; }
      if (l.t > 9) G.loose.splice(i, 1);
    }
    for (i = G.parts.length - 1; i >= 0; i--) {
      var p = G.parts[i]; p.t += dt; p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.t > p.life || p.z < -0.3) { G.parts[i] = G.parts[G.parts.length - 1]; G.parts.pop(); }
    }
    for (i = G.rings.length - 1; i >= 0; i--) { G.rings[i].t += dt; if (G.rings[i].t > G.rings[i].life) G.rings.splice(i, 1); }
    rankAll();
    G.views.forEach(function (v) { stepCam(v, dt); });

    if (G.mode === 'race' && G.count <= 0) {
      var left = 0; for (i = 0; i < G.humans; i++) if (!G.skis[i].done) left++;
      if (left === 0) { if (G.overT < 0) G.overT = 0; G.overT += dt; if (G.overT > 3.2) showResults(); }
      else if (left < G.humans) { G.endT += dt; if (G.endT > 45) showResults(); }
    }
  }

  function stepCam(v, dt) {
    var k = G.skis[v.slot], race = G.mode === 'race';
    if (!race) v.orbit += dt * 0.16; else if (k.done) v.orbit += dt * 0.5;
    var slip = k.speed > 8 && k.spinT <= 0 && k.whirlT <= 0 ? wrap(Math.atan2(k.vy, k.vx) - k.a) : 0; if (Math.abs(slip) > 1.2) slip = 0;
    var intro = race && G.count > 0 ? Math.pow(clamp((G.count - 1) / 3.2, 0, 1), 1.5) * 2.7 : 0;
    v.yaw = wrap(v.yaw + wrap(k.a + slip * 0.35 + k.steer * 0.05 - v.yaw) * (1 - Math.exp(-dt * 6)));
    v.eye = v.yaw + intro + (!race ? Math.sin(v.orbit) * 0.7 : v.orbit);
    /* lead the target by one time constant so the ski holds its place on screen at speed */
    var kf = 1 - Math.exp(-dt * 20); v.camX += (k.x + k.vx * 0.045 - v.camX) * kf; v.camY += (k.y + k.vy * 0.045 - v.camY) * kf;
    v.zoom += ((k.boosting || k.padT > 0 ? 0.84 : 1) - v.zoom) * Math.min(1, dt * 4);
    v.look += (clamp(k.speed / 57, 0, 1.1) - v.look) * Math.min(1, dt * 3);
    v.z += (k.z - v.z) * Math.min(1, dt * 7);
    v.roll += (-k.lean * 0.1 - v.roll) * Math.min(1, dt * 5);
    for (var i = v.pops.length - 1; i >= 0; i--) { v.pops[i].t += dt; if (v.pops[i].t > 1.25) v.pops.splice(i, 1); }
    if (v.banner) { v.banner.t += dt; if (v.banner.t > v.banner.life) v.banner = null; }
    if (k.wet > 0.5 && v.drops.length < 14 && Math.random() < dt * 30) v.drops.push({ x: Math.random(), y: Math.random(), r: rnd(0.012, 0.035), t: 0 });
    for (i = v.drops.length - 1; i >= 0; i--) { var d = v.drops[i]; d.t += dt; d.y += dt * d.r * 3; if (d.t > 1.3) v.drops.splice(i, 1); }
  }

  /* =====================================================================
   * Projection: a pinhole camera over a flat sea. Everything stays vector.
   * ===================================================================== */
  var NEAR = 0.7, cam = { x: 0, y: 0, z: 0, fx: 1, fy: 0, foc: 1, hx: 0, hy: 0, w: 1, h: 1, u: 1 };
  var PX = 0, PY = 0, PS = 0, PD = 0;
  function P(x, y, z) {
    var dx = x - cam.x, dy = y - cam.y; PD = dx * cam.fx + dy * cam.fy;
    if (PD < NEAR) return false;
    PS = cam.foc / PD; PX = cam.hx + (-dx * cam.fy + dy * cam.fx) * PS; PY = cam.hy - (z - cam.z) * PS; return true;
  }
  /* add a world-space polygon to the current path, clipped at the near plane */
  var cl = new Float64Array(60);
  function poly(c, pts) {
    var n = pts.length / 3, i, any = false, all = true, first = true;
    for (i = 0; i < n; i++) {
      var dx = pts[i * 3] - cam.x, dy = pts[i * 3 + 1] - cam.y, d = dx * cam.fx + dy * cam.fy;
      cl[i * 3] = -dx * cam.fy + dy * cam.fx; cl[i * 3 + 1] = d; cl[i * 3 + 2] = pts[i * 3 + 2] - cam.z;
      if (d >= NEAR) any = true; else all = false;
    }
    if (!any) return false;
    function put(a, b, e) { var s = cam.foc / b, X = cam.hx + a * s, Y = cam.hy - e * s; if (first) { c.moveTo(X, Y); first = false; } else c.lineTo(X, Y); }
    for (i = 0; i < n; i++) {
      var k = i * 3, l = ((i + 1) % n) * 3, d0 = cl[k + 1], d1 = cl[l + 1];
      if (d0 >= NEAR) put(cl[k], d0, cl[k + 2]);
      if (!all && (d0 >= NEAR) !== (d1 >= NEAR)) { var f = (NEAR - d0) / (d1 - d0); put(cl[k] + (cl[l] - cl[k]) * f, NEAR, cl[k + 2] + (cl[l + 2] - cl[k + 2]) * f); }
    }
    c.closePath(); return true;
  }
  function fillPoly(c, pts, col) { c.beginPath(); if (!poly(c, pts)) return false; c.fillStyle = col; c.fill(); return true; }
  function swell(x, y) { return Math.sin(x * 0.11 + G.t * 1.5) * 0.16 + Math.sin(y * 0.13 - G.t * 1.15) * 0.14; }
  function flatEllipse(c, x, y, r) { if (!P(x, y, 0) || PD < 1.5) return false; c.beginPath(); c.ellipse(PX, PY, r * PS, Math.max(0.5, r * PS * cam.z / PD), 0, 0, TAU); return true; }

  /* =====================================================================
   * Water
   * ===================================================================== */
  var gv = null, BANDS = [[0, 13], [13, 26], [26, 48], [48, 84]], FADE = [0.9, 1, 0.75, 0.4];
  /* animated honeycomb of wobbling light lines: sunlight on a pool floor */
  function caustics(c, rgb, alpha, dx, dy, thick) {
    var S = 7.5, R = 62, n = Math.ceil(R / S), w = n * 2 + 1, i, j, id, b;
    var ci = Math.round((cam.x + cam.fx * R * 0.62) / S), cj = Math.round((cam.y + cam.fy * R * 0.62) / S);
    if (!gv) gv = { x: new Float32Array(w * w), y: new Float32Array(w * w), s: new Float32Array(w * w), b: new Float32Array(w * w), ok: new Uint8Array(w * w) };
    for (j = 0; j < w; j++) for (i = 0; i < w; i++) {
      var gx = ci + i - n, gy = cj + j - n, h = hash(gx * 1.31 + gy * 7.77), h2 = h * 61.7 % 1; id = j * w + i;
      gv.ok[id] = P((gx + (h - 0.5) * 0.62 + Math.sin(G.t * 0.9 + h * 20) * 0.17) * S + dx, (gy + ((gx + gy) & 1 ? 0.2 : -0.2) + (h2 - 0.5) * 0.5 + Math.cos(G.t * 0.8 + h2 * 20) * 0.17) * S + dy, 0) && PD < R * 1.35 && PX > -cam.w * 0.4 && PX < cam.w * 1.4 ? 1 : 0;
      gv.x[id] = PX; gv.y[id] = PY; gv.s[id] = PS; gv.b[id] = Math.sin(G.t * 1.3 + h * 30);
    }
    function seg(a, e) {
      c.moveTo(gv.x[a], gv.y[a]);
      if (b < 3) c.quadraticCurveTo((gv.x[a] + gv.x[e]) / 2 + gv.b[a] * gv.s[a] * S * 0.16, (gv.y[a] + gv.y[e]) / 2 + gv.b[e] * gv.s[a] * S * 0.07, gv.x[e], gv.y[e]);
      else c.lineTo(gv.x[e], gv.y[e]);
    }
    c.lineCap = 'round';
    for (b = 0; b < 4; b++) {
      var hi = cam.foc / Math.max(NEAR, BANDS[b][0]), lo = cam.foc / BANDS[b][1], mid = cam.foc * 2 / (BANDS[b][0] + BANDS[b][1]);
      c.beginPath();
      for (j = 0; j < w; j++) for (i = 0; i < w; i++) {
        id = j * w + i; if (!gv.ok[id] || gv.s[id] > hi || gv.s[id] <= lo) continue;
        if (i + 1 < w && gv.ok[id + 1]) seg(id, id + 1);
        if (((ci + i + cj + j) & 1) === 0 && j + 1 < w && gv.ok[id + w]) seg(id, id + w);
      }
      c.strokeStyle = 'rgba(' + rgb + ',' + (alpha * FADE[b]).toFixed(3) + ')'; c.lineWidth = clamp(mid * thick, 0.8, 0.012 * cam.h); c.stroke();
    }
  }

  var quad = new Array(12); quad[2] = quad[5] = quad[8] = quad[11] = 0;
  /* the course as one path; a,b push past the edges (metres) or, if frac, are fractions of the half width */
  function ribbon(c, a, b, frac) {
    var T = G.T, N = T.N; c.beginPath();
    for (var i = 0; i < N; i++) {
      var j = (i + 1) % N, d = (T.X[i] - cam.x) * cam.fx + (T.Y[i] - cam.y) * cam.fy; if (d < -30 || d > 430) continue;
      var wi = T.HW[i], wj = T.HW[j], la = frac ? a * wi : -wi - a, lb = frac ? b * wi : wi + b, lc = frac ? a * wj : -wj - a, ld = frac ? b * wj : wj + b;
      quad[0] = T.X[i] - T.TY[i] * la; quad[1] = T.Y[i] + T.TX[i] * la; quad[3] = T.X[i] - T.TY[i] * lb; quad[4] = T.Y[i] + T.TX[i] * lb;
      quad[6] = T.X[j] - T.TY[j] * ld; quad[7] = T.Y[j] + T.TX[j] * ld; quad[9] = T.X[j] - T.TY[j] * lc; quad[10] = T.Y[j] + T.TX[j] * lc;
      poly(c, quad);
    }
  }
  /* on a flat sea screen height is depth, so a vertical gradient shades by distance */
  function depthGrad(c, stops) {
    var g = c.createLinearGradient(0, cam.hy, 0, cam.h);
    g.addColorStop(0, stops[0]); g.addColorStop(0.2, stops[1]); g.addColorStop(1, stops[2]); return g;
  }

  function water(c, v, lite) {
    var T = G.T, th = T.theme, t = G.t, i, m, k = cam.h / 700;
    c.fillStyle = depthGrad(c, th.deep); c.fillRect(-60, cam.hy, cam.w + 120, cam.h - cam.hy + 60);
    ribbon(c, 1.6 + Math.sin(t * 2) * 0.35, 1.6 + Math.sin(t * 2 + 1) * 0.35); c.globalAlpha = 0.5; c.fillStyle = th.foam; c.fill(); c.globalAlpha = 1;
    ribbon(c, 0.3, 0.3); c.fillStyle = depthGrad(c, th.lane); c.fill();
    ribbon(c, -0.42, 0.42, true); c.fillStyle = th.inner; c.fill();
    if (!lite) caustics(c, th.shade, th.glow ? 0.3 : 0.2, 1.6, 1.1, 0.24);
    caustics(c, th.caustic, th.glow ? 0.5 : 0.55, 0, 0, 0.14);

    /* rolling crests */
    c.lineCap = 'round'; c.beginPath();
    var ox = Math.round(cam.x / 13), oy = Math.round(cam.y / 13);
    for (i = -7; i <= 7; i++) for (m = -7; m <= 7; m++) {
      var h = hash((ox + i) * 3.1 + (oy + m) * 9.7), life = Math.sin(t * 0.9 + h * 40);
      if (life < 0 || !P((ox + i + h) * 13 + Math.sin(t * 0.5 + h * 9) * 3, (oy + m + h * 7 % 1) * 13, life * 0.2) || PD > 95 || PD < 4) continue;
      var L = (1 + h * 1.8) * PS * life; c.moveTo(PX - L, PY); c.quadraticCurveTo(PX, PY - L * 0.24, PX + L, PY);
    }
    c.strokeStyle = 'rgba(' + th.glint + ',.62)'; c.lineWidth = clamp(2.4 * k, 1.2, 6); c.stroke();

    /* glitter path below the sun or moon */
    var da = wrap(th.sunAz - v.cyaw);
    if (Math.abs(da) < 1.2) {
      var sx = cam.hx + Math.tan(da) * cam.foc; c.fillStyle = 'rgba(' + th.glint + ',.75)'; c.beginPath();
      for (i = 0; i < 34; i++) {
        var q = i / 34, ww = (4 + q * 60) * (0.4 + 0.6 * Math.abs(Math.sin(t * 2.6 + i * 2.1))) * k, xx = sx + Math.sin(i * 7.3 + t * 1.3) * (6 + q * 70) * k;
        c.roundRect(xx - ww, cam.hy + 2 + q * q * (cam.h - cam.hy) * 0.5, ww * 2, 1.2 + q * 4 * k, 2);
      }
      c.fill();
    }
    /* dance-floor light pools */
    if (th.glow) {
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 22; i++) {
        var ps = T.at(T.L * i / 22 + Math.sin(t * 0.7 + i) * 10, Math.sin(t * 0.9 + i * 2) * 11), rr = 6 + Math.sin(t * 1.4 + i) * 1.6, col = ['255,63,208', '63,240,255', '255,225,74', '125,90,255'][i % 4];
        if (Math.hypot(ps.x - cam.x, ps.y - cam.y) > 120) continue;
        for (m = 1; m > 0.5; m -= 0.4) if (flatEllipse(c, ps.x, ps.y, rr * m)) { c.fillStyle = 'rgba(' + col + ',.17)'; c.fill(); }
      }
      c.globalCompositeOperation = 'source-over';
    }
    /* current streaks: fast in the rapids, lazy elsewhere */
    c.beginPath(); var sp = T.flow ? 20 : 3, base = Math.floor(v.s / 9), wrapN = Math.max(1, Math.round(T.L / 9));
    for (i = -2; i < 15; i++) for (m = 0; m < 2; m++) {
      var id = (base + i + wrapN) % wrapN, hh = hash(id * 2.3 + m * 17), p0 = T.at(id * 9 + ((t * sp * (0.7 + hh * 0.6)) % 9) + hh * 5, (hh * 2 - 1) * 14.5), len = T.flow ? 6 : 2.6;
      if (!P(p0.x, p0.y, 0) || PD > 110) continue; var ax = PX, ay = PY; if (!P(p0.x + p0.tx * len, p0.y + p0.ty * len, 0)) continue; c.moveTo(ax, ay); c.lineTo(PX, PY);
    }
    c.strokeStyle = 'rgba(' + th.caustic + ',' + (T.flow ? 0.75 : 0.42) + ')'; c.lineWidth = clamp(3.4 * k, 1.5, 8); c.stroke();
  }

  /* =====================================================================
   * Things lying on the water
   * ===================================================================== */
  function depth(o) { return (o.x - cam.x) * cam.fx + (o.y - cam.y) * cam.fy; }
  function near2(o, r) { var d = depth(o); return d > -14 && d < r; }
  /* local frame helpers: u along, v across, for anything with {x,y,c,n} */
  function w3(o, u, v, z) { return [o.x + o.c * u - o.n * v, o.y + o.n * u + o.c * v, z]; }
  function rectOn(o, u0, u1, v0, v1, z) { return w3(o, u0, v0, z).concat(w3(o, u0, v1, z), w3(o, u1, v1, z), w3(o, u1, v0, z)); }

  var PADCOL = { chevron: ['#ffffff', '#ff8a1f', '#ffe14a'], bubble: ['#e9fbff', '#38c6f4', '#ffffff'], neon: ['#ff3fd0', '#25106a', '#4df3ff'] };
  function decals(c) {
    var T = G.T, t = G.t, i, j, p = T.at(0, 0);
    if (near2(p, 220)) {
      var o = { x: p.x, y: p.y, c: p.tx, n: p.ty }, cell = p.hw * 2 / 16;
      fillPoly(c, rectOn(o, -1.8, 1.8, -p.hw, p.hw, 0), 'rgba(255,255,255,.92)'); c.beginPath();
      for (i = 0; i < 16; i++) for (j = 0; j < 2; j++) if ((i + j) % 2) poly(c, rectOn(o, -1.8 + j * 1.8, j * 1.8, -p.hw + i * cell, -p.hw + (i + 1) * cell, 0));
      c.fillStyle = '#17264a'; c.fill();
    }
    T.pads.forEach(function (d) {
      if (!near2(d, 170)) return;
      var L = d.len / 2, w = d.w / 2, cols = PADCOL[T.def.pad], arm = 1.6;
      fillPoly(c, rectOn(d, -L - 0.4, L + 0.4, -w - 0.4, w + 0.4, 0.02), cols[0]); fillPoly(c, rectOn(d, -L, L, -w, w, 0.02), cols[1]);
      c.beginPath();
      for (i = 0; i < 4; i++) {
        var u = -L + ((i / 4 * d.len + t * 9) % d.len), u1 = Math.min(L, u + 1.5); if (u - arm < -L) continue;
        poly(c, [].concat(w3(d, u - arm, -w * 0.8, 0.03), w3(d, u, 0, 0.03), w3(d, u - arm, w * 0.8, 0.03), w3(d, u1 - arm, w * 0.8, 0.03), w3(d, u1, 0, 0.03), w3(d, u1 - arm, -w * 0.8, 0.03)));
      }
      c.fillStyle = cols[2]; c.fill();
      if (T.def.pad === 'bubble') for (i = 0; i < 9; i++) {
        var f = (t * 0.9 + hash(i)) % 1, q = w3(d, (hash(i + 3) - 0.5) * d.len, (hash(i + 8) - 0.5) * d.w, f * 3);
        if (P(q[0], q[1], q[2])) { var br = (0.2 + hash(i) * 0.35) * PS; ell(c, PX, PY, br, br, 'rgba(255,255,255,.35)', 'rgba(255,255,255,' + (1 - f).toFixed(2) + ')', Math.max(1, PS * 0.07)); }
      }
    });
    T.whirls.forEach(function (w) {
      if (!near2(w, 150)) return;
      [[1.12, 'rgba(255,255,255,.5)'], [1, '#128a70'], [0.72, '#0b6c5b'], [0.42, '#064a42'], [0.18, '#02302c']].forEach(function (q) { if (flatEllipse(c, w.x, w.y, w.r * q[0])) { c.fillStyle = q[1]; c.fill(); } });
      if (!P(w.x, w.y, 0)) return;
      c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.88)'; c.lineWidth = clamp(PS * 0.32, 1, 12); c.beginPath();
      for (i = 0; i < 4; i++) {
        var pen = false;
        for (j = 0; j < 22; j++) { var a = i * TAU / 4 + j * 0.24 + t * 5.5, r = w.r * (1 - j / 23); if (P(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, 0)) { c[pen ? 'lineTo' : 'moveTo'](PX, PY); pen = true; } else pen = false; }
      }
      c.stroke();
    });
    G.rings.forEach(function (r) { var f = r.t / r.life; if (near2(r, 120) && flatEllipse(c, r.x, r.y, r.r1 * (1 - Math.pow(1 - f, 2)))) { c.strokeStyle = 'rgba(' + r.col + ',' + ((1 - f) * 0.9).toFixed(2) + ')'; c.lineWidth = clamp(r.wide * PS * (1 - f * 0.6), 1, 40); c.stroke(); } });
    G.skis.forEach(function (k) { wake(c, k); });
  }

  var wq = new Array(12); wq[2] = wq[5] = wq[8] = wq[11] = 0.03;
  function wake(c, k) {
    var tr = k.trail, n = tr.length, i, g, h; if (n < 2 || !near2(k, 170) && !near2(tr[0], 170)) return;
    function strip(from, to, o0, o1, col, rainbow) {
      c.beginPath();
      for (i = Math.max(1, from); i < to; i++) {
        var a = tr[i - 1], b = tr[i]; if (!a.on || !b.on || rainbow && !b.bo) continue;
        var wa = Math.min(5.5, 0.7 + (G.t - a.t) * 1.5), wb = Math.min(5.5, 0.7 + (G.t - b.t) * 1.5);
        wq[0] = a.x + a.nx * wa * o0; wq[1] = a.y + a.ny * wa * o0; wq[3] = a.x + a.nx * wa * o1; wq[4] = a.y + a.ny * wa * o1;
        wq[6] = b.x + b.nx * wb * o1; wq[7] = b.y + b.ny * wb * o1; wq[9] = b.x + b.nx * wb * o0; wq[10] = b.y + b.ny * wb * o0; poly(c, wq);
      }
      c.fillStyle = col; c.fill();
    }
    for (g = 0; g < 4; g++) {
      var f0 = Math.floor(n * g / 4), f1 = Math.floor(n * (g + 1) / 4), al = (g + 0.7) / 4, bo = false;
      for (h = f0; h < f1; h++) if (tr[h].bo) bo = true;
      c.globalAlpha = al * 0.36; strip(f0, f1, -1, 1, '#fff');
      if (bo) { c.globalAlpha = al * 0.9; for (h = 0; h < 6; h++) strip(f0, f1, -0.84 + h * 0.28, -0.56 + h * 0.28, RAINBOW[h], true); }
      c.globalAlpha = al * 0.95; strip(f0, f1, -1.1, -0.84, '#fff'); strip(f0, f1, 0.84, 1.1, '#fff');
    }
    c.globalAlpha = 1;
  }

  /* =====================================================================
   * Jet ski + rider: lofted hull and capsule character, depth sorted
   * ===================================================================== */
  var HULL = [[-1.7, 0.64, 0.6, 0.1, 0.52], [-0.8, 0.76, 0.66, 0.08, 0.58], [0.2, 0.76, 0.64, 0.08, 0.66], [1.0, 0.6, 0.5, 0.14, 0.78], [1.65, 0.33, 0.27, 0.3, 0.86], [2.05, 0.06, 0.05, 0.56, 0.82]];
  var SK = 1.38, shapes = [];
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), t = f > 0 ? 255 : 0, q = Math.abs(f);
    function m(v) { return Math.round(v + (t - v) * q); }
    return 'rgb(' + m(n >> 16) + ',' + m(n >> 8 & 255) + ',' + m(n & 255) + ')';
  }
  RACERS.forEach(function (r) { r.hi = shade(r.color, 0.35); r.lo = shade(r.color, -0.22); r.lo2 = shade(r.color, -0.38); });

  function drawSki(c, k) {
    var L = k.look, ya = k.a + k.spinA, cy = Math.cos(ya), sy = Math.sin(ya), pitch = k.pitch + (k.flipping ? k.flip * TAU : 0), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(k.lean), sr = Math.sin(k.lean);
    var bz = k.z + swell(k.x, k.y) + 0.05, pivot = k.flipping ? 1 : 0, list = shapes, i, z; list.length = 0;
    if (!P(k.x, k.y, bz) || PD < 2) return;
    var ink = Math.max(1, PS * 0.075);
    /* model space (x forward, y right, z up) to screen: [sx, sy, depth, scale] */
    function M(x, y, z0) {
      z0 -= pivot; var y1 = y * cr + z0 * sr, z1 = z0 * cr - y * sr, x1 = x * cp - z1 * sp, z2 = (z1 * cp + x * sp + pivot) * SK;
      x1 *= SK; y1 *= SK; P(k.x + x1 * cy - y1 * sy, k.y + x1 * sy + y1 * cy, bz + z2); return [PX, PY, PD, PS * SK];
    }
    function face(a, b, d, e, col, bias) { list.push({ d: (a[2] + b[2] + d[2] + e[2]) / 4 + bias, f: [a, b, d, e], col: col }); }
    function cap(x0, y0, z0, x1, y1, z1, r, col, bias) { var a = M(x0, y0, z0), b = M(x1, y1, z1); list.push({ d: (a[2] + b[2]) / 2 + (bias || 0), a: a, b: b, r: r, col: col }); }
    function ball(x, y, z0, r, col, bias, bare) { var a = M(x, y, z0); list.push({ d: a[2] + (bias || 0), a: a, r: r, col: col, bare: bare }); }
    function trace(q) { c.moveTo(q.f[0][0], q.f[0][1]); for (z = 1; z < 4; z++) c.lineTo(q.f[z][0], q.f[z][1]); c.closePath(); }

    if (flatEllipse(c, k.x, k.y, 2.3)) { c.fillStyle = 'rgba(6,30,70,' + clamp(0.32 - k.z * 0.03, 0.1, 0.32).toFixed(2) + ')'; c.fill(); }
    if (k.safeT > 0 && k.spinT <= 0 && Math.floor(G.t * 12) % 2) c.globalAlpha = 0.55;

    var st = HULL.map(function (h) { return [M(h[0], -h[1] * 0.55, h[3] - 0.24), M(h[0], h[1] * 0.55, h[3] - 0.24), M(h[0], -h[1], h[3] + 0.08), M(h[0], h[1], h[3] + 0.08), M(h[0], -h[2], h[4]), M(h[0], h[2], h[4]), M(h[0], -h[2] * 0.34, h[4] + 0.03), M(h[0], h[2] * 0.34, h[4] + 0.03)]; });
    var HB = 1.2; /* seen from above, the hull always sits behind the rider */
    face(st[0][2], st[0][3], st[0][5], st[0][4], L.lo2, HB); face(st[0][0], st[0][1], st[0][3], st[0][2], '#e8eef8', HB);
    for (i = 0; i < HULL.length - 1; i++) {
      var a = st[i], b = st[i + 1];
      face(a[0], b[0], b[2], a[2], '#f3f7ff', HB); face(a[1], b[1], b[3], a[3], '#dbe4f3', HB);
      face(a[2], b[2], b[4], a[4], L.color, HB); face(a[3], b[3], b[5], a[5], L.lo, HB);
      face(a[4], b[4], b[5], a[5], L.hi, HB - 0.05); face(a[6], b[6], b[7], a[7], i > 1 ? L.accent : '#25304d', HB - 0.1);
    }
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = ink * 2.2; c.beginPath(); list.forEach(trace); c.stroke();

    var ln = k.lean * 0.34, hop = Math.sin(G.t * 9 + k.slot) * 0.02 * clamp(k.speed / 20, 0, 1), hx = -0.26, hy = ln * 1.5, hz = 2.14 + hop;
    cap(-1.3, 0, 0.76, -0.15, 0, 0.84, 0.25, '#2c3858', 0.7); cap(-1.5, 0, 0.8, -1.5, 0, 0.98, 0.12, L.accent, 0.7);
    cap(0.75, 0, 0.8, 0.42, 0, 1.2, 0.17, L.color, 0.2); cap(0.38, -0.55, 1.28, 0.38, 0.55, 1.28, 0.075, '#25304d', 0.1);
    [-1, 1].forEach(function (s) {
      cap(-0.62, s * 0.24, 1, 0.02, s * 0.46, 1.02, 0.17, L.suit, 0.12); cap(0.02, s * 0.46, 1.02, -0.18, s * 0.52, 0.62, 0.14, L.skin, 0.12);
      cap(-0.34, s * 0.36 + ln, 1.66 + hop, -0.02, s * 0.62 + ln * 0.5, 1.4, 0.115, L.skin); cap(-0.02, s * 0.62 + ln * 0.5, 1.4, 0.36, s * 0.46, 1.32, 0.11, L.skin);
      ball(0.38, s * 0.46, 1.32, 0.14, '#fff');
    });
    cap(-0.66, 0, 1.06, -0.4, ln, 1.58 + hop, 0.33, L.suit); cap(-0.5, ln * 0.7, 1.34, -0.44, ln * 0.85, 1.44, 0.36, L.accent, -0.02);
    ball(hx, hy, hz, 0.47, L.color, -0.03); ball(hx + 0.13, hy, hz - 0.05, 0.4, L.skin); ball(hx + 0.02, hy, hz + 0.12, 0.44, L.color, -0.01, true);
    /* goggles and grin live on the front of the head */
    [-1, 1].forEach(function (s) { ball(hx + 0.36, hy + s * 0.17, hz + 0.03, 0.15, '#22d3ff'); }); cap(hx + 0.42, hy - 0.1, hz - 0.24, hx + 0.42, hy + 0.1, hz - 0.24, 0.045, '#fff');
    if (L.top === 'mohawk') for (i = 0; i < 5; i++) ball(hx + 0.3 - i * 0.17, hy, hz + 0.42 + Math.sin((i + 0.7) / 5 * 3) * 0.16, 0.15, L.accent, -0.05);
    if (L.top === 'bunny') [-1, 1].forEach(function (s) { cap(hx - 0.02, hy + s * 0.18, hz + 0.4, hx - 0.18 - k.speed * 0.004, hy + s * 0.3, hz + 0.95, 0.13, '#fff', -0.05); });
    if (L.top === 'duck') { ball(hx - 0.06, hy, hz + 0.54, 0.2, '#ffe14a', -0.05); ball(hx + 0.06, hy, hz + 0.8, 0.15, '#ffe14a', -0.06); ball(hx + 0.23, hy, hz + 0.78, 0.07, '#ff8a1f', -0.05); }
    if (L.top === 'leaf') for (i = 0; i < 5; i++) { var q = i / 5 * TAU; cap(hx, hy, hz + 0.42, hx + Math.cos(q) * 0.3, hy + Math.sin(q) * 0.3, hz + 0.86, 0.085, i % 2 ? '#1f9445' : '#5fe07a', -0.05); }

    list.sort(function (m, n) { return n.d - m.d; });
    c.lineCap = 'round';
    for (i = 0; i < list.length; i++) {
      var s = list[i]; c.beginPath();
      if (s.f) { trace(s); c.fillStyle = s.col; c.fill(); c.strokeStyle = s.col; c.lineWidth = Math.max(0.6, ink * 0.3); c.stroke(); }
      else if (s.b) { var w = s.r * 2 * s.a[3]; c.moveTo(s.a[0], s.a[1]); c.lineTo(s.b[0] + 0.01, s.b[1]); c.strokeStyle = INK; c.lineWidth = w + ink * 1.5; c.stroke(); c.strokeStyle = s.col; c.lineWidth = w; c.stroke(); }
      else { c.arc(s.a[0], s.a[1], s.r * s.a[3], 0, TAU); if (!s.bare) { c.strokeStyle = INK; c.lineWidth = ink * 1.5; c.stroke(); } c.fillStyle = s.col; c.fill(); }
    }
    var hd = M(hx, hy, hz + 0.1); c.beginPath(); c.arc(hd[0], hd[1], 0.31 * hd[3], 3.6, 4.5); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.09 * hd[3]; c.stroke();
    c.globalAlpha = 1;
    if (k.spinT > 0) dizzyStars(c, k.x, k.y, bz + 4.3, 1.3);
  }
  function dizzyStars(c, x, y, z, r) {
    if (!P(x, y, z)) return; var X = PX, Y = PY, S = PS;
    for (var i = 0; i < 4; i++) { var a = G.t * 5 + i * TAU / 4; Art.draw(c, 'dstar', 0, X + Math.cos(a) * r * S, Y + Math.sin(a) * r * 0.32 * S, S * 0.0105 * (1 + Math.sin(a) * 0.2), false, a); }
  }

  /* =====================================================================
   * Scene
   * ===================================================================== */
  var items = [];
  function add(d, fn, o) { items.push({ d: d, fn: fn, o: o }); }
  function sees(o, far, pad) { var d = depth(o); if (d < 0.9 || d > far) return 0; var l = Math.abs(-(o.x - cam.x) * cam.fy + (o.y - cam.y) * cam.fx); return (l - pad) * cam.foc / d < cam.w * 0.58 ? d : 0; }
  function sprite(c, name, frame, x, y, z, h, flip, rot, sx, sy) { if (P(x, y, z)) Art.draw(c, name, frame, PX, PY, h * PS / Art.get(name).ay, flip, rot, sx, sy); }
  function shadow(c, x, y, r, a) { if (flatEllipse(c, x, y, r)) { c.fillStyle = 'rgba(6,30,70,' + (a || 0.22) + ')'; c.fill(); } }
  function halo(c, x, y, z, k, a) { if (P(x, y, z)) { c.globalAlpha = a; Art.draw(c, 'halo', 0, PX, PY, PS * k); c.globalAlpha = 1; } }

  var ROOTED = { palm: 1, pines: 1, falls: 1, pier: 1, lighthouse: 1 };
  function dScenery(c, o) {
    c.globalAlpha = clamp((330 - depth(o)) / 72, 0, 1); var root = ROOTED[o.k], fr = Art.get(o.k).frames > 1 ? G.t * (o.k === 'nado' ? 10 : 6) + o.ph : 0;
    sprite(c, o.k, fr, o.x, o.y, root ? 0 : swell(o.x, o.y) * 1.2, o.h, o.flip, root ? 0 : Math.sin(G.t * 0.9 + o.ph) * 0.035); c.globalAlpha = 1;
  }
  function dBumper(c, o) { var w = Math.sin(o.wob * 26) * o.wob; shadow(c, o.x, o.y, o.r * 1.15); sprite(c, o.type, o.type === 'disco' ? G.t * 7 : 0, o.x, o.y, swell(o.x, o.y), o.h, false, w * 0.25 + Math.sin(G.t * 1.3 + o.s) * 0.04, 1 + w * 0.2, 1 - w * 0.2); }
  function dBuoy(c, o) { sprite(c, o.k, 0, o.x, o.y, swell(o.x, o.y) * 1.3, 1.9, false, Math.sin(G.t * 1.8 + o.ph) * 0.13); }
  function dSign(c, o) { var s = 1 + Math.sin(G.t * 6) * 0.03; sprite(c, G.T.theme.arrow, 0, o.x, o.y, 0, 5, o.dir * (Math.cos(o.a) * cam.fx + Math.sin(o.a) * cam.fy) < 0, 0, s, s); }
  function dCoin(c, o) { var z = o.z + 1.25 + Math.sin(G.t * 2.4 + o.s) * 0.18; if (!o.z) shadow(c, o.x, o.y, 0.8); if (G.T.theme.glow) halo(c, o.x, o.y, z, 0.017, 0.7); if (P(o.x, o.y, z)) Art.draw(c, 'coin', G.t * 13 + o.s * 0.4, PX, PY, PS * 0.0178); }
  function dLoose(c, o) { if (o.t > 7 && Math.floor(G.t * 10) % 2) return; if (P(o.x, o.y, o.z + 0.9)) Art.draw(c, 'coin', G.t * 18, PX, PY, PS * 0.0165); }
  function dMelon(c, o) { if (G.T.theme.glow) halo(c, o.x, o.y, 1, 0.024, 0.85); else shadow(c, o.x, o.y, 1.35); sprite(c, o.cut ? 'slice' : 'melon', 0, o.x, o.y, swell(o.x, o.y) * 1.4 + 0.05, 2.25, false, Math.sin(G.t * 1.7 + o.s) * 0.13); }
  function dShark(c, o) {
    var mood = o.dizzyT > 0 ? 'dizzy' : o.chompT > 0 ? 'chomp' : 'grin', z = Math.sin((1 - o.hop) * Math.PI) * 2.4 * (o.hop > 0 ? 1 : 0) + swell(o.x, o.y), side = -Math.cos(o.a) * cam.fy + Math.sin(o.a) * cam.fx, f = (G.t * 1.6 + o.ph) % 1;
    if (Math.abs(side) > 0.12) o.dir = side > 0 ? 1 : -1;
    shadow(c, o.x, o.y, 2.1);
    if (flatEllipse(c, o.x, o.y, 2.2 + f * 1.6)) { c.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - f)).toFixed(2) + ')'; c.lineWidth = clamp(PS * 0.12, 1, 6); c.stroke(); }
    sprite(c, o.kind + mood, G.t * (o.chasing ? 17 : 10) + o.ph, o.x, o.y, z, 4.5, o.dir < 0, Math.sin(G.t * 3 + o.ph) * 0.07);
    if (o.dizzyT > 0) dizzyStars(c, o.x, o.y, 4.5, 1.6);
  }
  function dTorp(c, o) { halo(c, o.x, o.y, o.z + 0.3, 0.022, 0.8); if (P(o.x, o.y, o.z + 0.3)) Art.draw(c, 'torpedo', G.t * 24, PX, PY, PS * 0.02); }
  function dBolt(c, b) {
    if (!P(b.x, b.y, b.z)) return; var x = PX, y = PY, s = PS; if (!P(b.x - b.vx * 0.022, b.y - b.vy * 0.022, b.z + 0.05)) return;
    c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(PX, PY); c.strokeStyle = 'rgba(40,170,255,.75)'; c.lineWidth = clamp(s * 0.55, 2, 60); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = clamp(s * 0.26, 1, 28); c.stroke();
  }
  function dRamp(c, r) {
    var hw = r.w / 2, neon = G.T.theme.glow, i, u; function pt(a, v, z) { return w3(r, a, v, z == null ? a / r.len * r.h : z); }
    fillPoly(c, [].concat(pt(r.len, -hw, 0), pt(r.len, hw, 0), pt(r.len, hw), pt(r.len, -hw)), neon ? '#1d0b52' : '#7a4a22');
    [-1, 1].forEach(function (s) { fillPoly(c, [].concat(pt(0, s * hw), pt(r.len, s * hw), pt(r.len, s * hw, 0)), neon ? '#2a1270' : '#a4672f'); });
    fillPoly(c, [].concat(pt(0, -hw), pt(0, hw), pt(r.len, hw), pt(r.len, -hw)), neon ? '#3b1c8c' : '#e2a460'); c.beginPath();
    for (i = 1; i < 8; i++) { u = i / 8 * r.len; poly(c, [].concat(pt(u - 0.07, -hw), pt(u - 0.07, hw), pt(u + 0.07, hw), pt(u + 0.07, -hw))); }
    c.fillStyle = neon ? '#ff3fd0' : '#a4672f'; c.fill(); c.beginPath();
    for (i = 0; i < 3; i++) { u = 1.2 + i * 3; poly(c, [].concat(pt(u, -hw * 0.6), pt(u + 1.9, 0), pt(u, hw * 0.6), pt(u + 1.3, hw * 0.6), pt(u + 3.2, 0), pt(u + 1.3, -hw * 0.6))); }
    var blink = Math.floor(G.t * 5) % 2; c.fillStyle = neon ? (blink ? '#4df3ff' : '#ffe14a') : (blink ? '#ff4d5e' : '#ff7a45'); c.fill();
    [-1, 1].forEach(function (s) { fillPoly(c, [].concat(pt(0, s * hw), pt(r.len, s * hw), pt(r.len, s * (hw - 0.55)), pt(0, s * (hw - 0.55))), '#fff'); });
  }
  function post(c, x, y, h, r, cols) {
    if (!P(x, y, 0) || PS * r > cam.w) return; var x0 = PX, y0 = PY, s = PS; P(x, y, h); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(PX, PY); c.strokeStyle = INK; c.lineWidth = r * 2 * s + Math.max(2, s * 0.2); c.stroke(); c.strokeStyle = cols[0]; c.lineWidth = r * 2 * s; c.stroke();
    c.setLineDash([h * s * 0.11, h * s * 0.11]); c.lineCap = 'butt'; c.strokeStyle = cols[1]; c.stroke(); c.setLineDash([]); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0 - r * s * 0.45, y0); c.lineTo(PX - r * s * 0.45, PY); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = r * 0.35 * s; c.stroke();
  }
  function dArch(c) {
    var p = G.T.at(0, 0), e = p.hw + 1.4, o = { x: p.x, y: p.y, c: p.tx, n: p.ty }, i, j, n = 14, z0 = 7.4, z1 = 11, sheet = function (a, b, z, y) { return w3(o, 0, a, z).concat(w3(o, 0, b, z), w3(o, 0, b, y), w3(o, 0, a, y)); };
    post(c, p.x - p.ty * e, p.y + p.tx * e, 10.5, 1.1, ['#fff', G.T.def.color]); post(c, p.x + p.ty * e, p.y - p.tx * e, 10.5, 1.1, ['#fff', G.T.def.color]);
    if (!fillPoly(c, sheet(-e, e, z0 - 0.3, z1 + 0.3), INK)) return; fillPoly(c, sheet(-e, e, z0, z1), '#fff'); c.beginPath();
    for (i = 0; i < n; i++) for (j = 0; j < 2; j++) if ((i + j) % 2 && (i < 4 || i > 9)) poly(c, sheet(-e + i * e * 2 / n, -e + (i + 1) * e * 2 / n, z0 + j * 1.8, z0 + (j + 1) * 1.8));
    c.fillStyle = INK; c.fill(); fillPoly(c, sheet(-e * 0.43, e * 0.43, z0, z1), G.T.def.color);
    var face = p.tx * cam.fx + p.ty * cam.fy;
    if (Math.abs(face) > 0.35 && P(p.x, p.y, (z0 + z1) / 2)) { c.save(); c.translate(PX, PY); c.scale(Math.abs(face), 1); text(c, face > 0 ? 'SPLASH BLASTERS' : 'WRONG WAY!', 0, PS * 0.05, PS * 1.45, '#fff', 'center', PS * 0.3, e * 0.8 * PS); c.restore(); }
  }
  function dGate(c, g) {
    var e = g.hw + 0.6, top = 7.5, i; c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (i = 0; i < 12; i++) {
      var z = 0.5 + i / 12 * top + Math.sin(G.t * 5 + i) * 0.12; if (!P(g.x + g.ty * e, g.y - g.tx * e, z)) break; var x = PX, y = PY, s = PS; if (!P(g.x - g.ty * e, g.y + g.tx * e, z)) break;
      c.beginPath(); c.moveTo(x, y); c.lineTo(PX, PY); c.strokeStyle = RAINBOW[(i + Math.floor(G.t * 8)) % 6]; c.globalAlpha = 0.28; c.lineWidth = clamp(s * 0.55, 1, 40); c.stroke(); c.globalAlpha = 0.85; c.lineWidth = clamp(s * 0.13, 1, 9); c.stroke();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    post(c, g.x - g.ty * e, g.y + g.tx * e, top + 1, 0.55, ['#ff3fd0', '#4df3ff']); post(c, g.x + g.ty * e, g.y - g.tx * e, top + 1, 0.55, ['#4df3ff', '#ff3fd0']);
  }
  function dSki(c, k) { drawSki(c, k); }
  /* Name pills float over the finished scene. Nearest skis get first pick of position; anything that would cover them slides up. */
  function nameTags(c, v) {
    var tags = [], u = cam.u;
    G.skis.forEach(function (k) {
      if (!P(k.x, k.y, k.z + 5) || PD < 2 || PD > 95) return;
      var size = clamp(PS * 0.8, Math.max(9, 12 * u), Math.max(10, (k.slot === v.slot ? 16 : 22) * u));
      c.font = '900 ' + size.toFixed(1) + 'px ' + FONT;
      var w = Math.min(c.measureText(k.name).width + size * 1.2, v.w * 0.45), h = size * 1.55;
      if (PX + w / 2 > 0 && PX - w / 2 < v.w) tags.push({ k: k, d: PD, x: PX, y: PY - h, y0: PY - h, w: w, h: h, size: size });
    });
    tags.sort(function (a, b) { return a.d - b.d; });
    tags.forEach(function (t, i) {
      for (var j = 0; j < i; j++) {
        var o = tags[j];
        if (Math.abs(o.x - t.x) < (o.w + t.w) / 2 + 2 && t.y < o.y + o.h + 2 && t.y + t.h + 2 > o.y) { t.y = o.y - t.h - 3; j = -1; }
      }
    });
    for (var n = tags.length - 1; n >= 0; n--) {
      var t = tags[n], s = t.k.slot, up = v.lift[s] || 0; v.lift[s] = up += (t.y0 - t.y - up) * 0.2;
      /* step back where a pill would sit behind the rank, lap and score readouts */
      var x0 = t.x - t.w / 2, y0 = t.y0 - up;
      c.globalAlpha = y0 < 0 || x0 < 150 * u && y0 < 122 * u || x0 + t.w > v.w - 90 * u && y0 < 108 * u ? 0.3 : 1;
      plate(c, x0, y0, t.w, t.h, t.h / 2, 'rgba(10,22,54,.84)', t.k.look.color);
      c.font = '900 ' + t.size.toFixed(1) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.fillText(t.k.name, t.x, y0 + t.h * 0.53, t.w - t.size);
    }
    c.globalAlpha = 1;
  }

  function setCam(v) {
    var k = G.skis[v.slot], h = v.h, w = v.w, ht = 5.1; cam.w = w; cam.h = h;
    /* narrow three-column cells get proportionally larger HUD text so it reads from the couch */
    cam.u = clamp(Math.min(w / (G.views.length > 4 ? 520 : 640), h / 420), 0.5, 4);
    var foc = clamp(w * 0.5, h * 0.62, h * 0.82), dist = ht * foc / (h * 0.39) * (1 + v.look * 0.1), sway = k.steer * 1.1 * v.look, q = k.shake * k.shake * h * 0.016;
    cam.foc = foc * v.zoom; cam.hx = w / 2 + Math.sin(G.t * 71) * q; cam.hy = h * 0.34 + Math.cos(G.t * 83) * q;
    v.cyaw = v.eye; cam.fx = Math.cos(v.eye); cam.fy = Math.sin(v.eye); v.s = k.s;
    cam.x = v.camX - cam.fx * dist - cam.fy * sway; cam.y = v.camY - cam.fy * dist + cam.fx * sway; cam.z = ht + v.z * 0.72;
  }

  function scene(c, v) {
    var T = G.T, th = T.theme, i, o, d, g, roll = Math.abs(v.roll); setCam(v);
    c.save(); c.beginPath(); c.rect(v.x, v.y, v.w, v.h); c.clip(); c.translate(v.x, v.y);
    c.save(); c.translate(v.w / 2, v.h * 0.6); c.rotate(v.roll); c.scale(1 + roll * 1.6, 1 + roll * 1.6); c.translate(-v.w / 2, -v.h * 0.6);
    g = c.createLinearGradient(0, -20, 0, cam.hy); g.addColorStop(0, th.sky[0]); g.addColorStop(0.62, th.sky[1]); g.addColorStop(1, th.sky[2]); c.fillStyle = g; c.fillRect(-60, -60, v.w + 120, cam.hy + 62);
    th.back(c, { w: v.w, h: v.h, hx: cam.hx, hy: cam.hy, foc: cam.foc, yaw: v.cyaw, t: G.t });
    water(c, v, G.views.length > 2);
    /* haze where sea meets sky */
    g = c.createLinearGradient(0, cam.hy - v.h * 0.03, 0, cam.hy + v.h * 0.07); g.addColorStop(0, th.haze + '00'); g.addColorStop(0.3, th.haze); g.addColorStop(1, th.haze + '00');
    c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(-60, cam.hy - v.h * 0.03, v.w + 120, v.h * 0.1); c.globalAlpha = 1;
    decals(c);

    /* floating rope between buoys */
    c.beginPath();
    for (i = 0; i < T.buoys.length; i++) {
      o = T.buoys[i]; d = depth(o); if (d > 130 || d < 0) continue; var o2 = T.buoys[(i + 2) % T.buoys.length];
      if (!P(o.x, o.y, 0.35)) continue; var ax = PX, ay = PY, as = PS; if (!P(o2.x, o2.y, 0.35)) continue; c.moveTo(ax, ay); c.quadraticCurveTo((ax + PX) / 2, (ay + PY) / 2 + as * 0.35, PX, PY);
    }
    c.strokeStyle = th.rope; c.lineCap = 'round'; c.lineWidth = clamp(cam.h * 0.005, 1.4, 9); c.stroke();

    /* depth-sorted world */
    items.length = 0;
    function each(list, far, pad, nearest, fn) { for (var j = 0; j < list.length; j++) { var q = list[j]; if (q.on === false) continue; d = sees(q, far, pad || q.half * 1.6 || q.h); if (d > nearest) add(d, fn, q); } }
    each(T.scenery, 330, 0, 5, dScenery); each(T.buoys, 210, 2, 1.5, dBuoy); each(T.signs, 230, 5, 3, dSign); each(T.bumpers, 230, 0, 2, dBumper);
    each(T.coins, 125, 2, 1.5, dCoin); each(G.loose, 110, 2, 1.5, dLoose); each(T.melons, 160, 2, 1.5, dMelon);
    each(G.sharks, 170, 4, 2, dShark); each(G.torps, 170, 4, 1.5, dTorp); each(G.bolts, 150, 3, 1.5, dBolt); each(G.skis, 230, 5, 2, dSki);
    /* a ramp sorts by its far lip so anything riding it draws on top */
    T.ramps.forEach(function (q) { if (near2(q, 220)) add(Math.max(depth(q), depth(q) + (q.c * cam.fx + q.n * cam.fy) * q.len) + 0.5, dRamp, q); });
    T.gates.forEach(function (q) { d = depth(q); if (d > 1 && d < 230) add(d, dGate, q); });
    o = T.at(0, 0); d = depth(o); if (d > 1.5 && d < 330) add(d, dArch, o);
    items.sort(function (a, b) { return b.d - a.d; });
    for (i = 0; i < items.length; i++) items[i].fn(c, items[i].o, v);

    /* spray */
    for (i = 0; i < G.parts.length; i++) {
      var p = G.parts[i]; if (!P(p.x, p.y, p.z) || PD > 130 || PD < 1.6) continue; var f = 1 - p.t / p.life, r = Math.min(p.r * PS * (0.45 + f * 0.75), v.h * 0.045);
      if (r < 0.4 || PX < -r || PX > v.w + r) continue; c.globalAlpha = Math.min(1, f * 1.8) * 0.92; c.fillStyle = p.col; c.beginPath(); c.arc(PX, PY, r, 0, TAU); c.fill();
    }
    c.globalAlpha = 1; if (G.mode === 'race') nameTags(c, v);
    c.restore();
    if (G.mode === 'race') { speedLines(c, v); lensDrops(c, v); hud(c, v); }
    c.restore();
  }

  function speedLines(c, v) {
    var k = G.skis[v.slot], a = clamp((k.speed - 46) / 12, 0, 1); if (a <= 0 || k.done) return;
    c.save(); c.translate(v.w / 2, v.h * 0.42); c.fillStyle = 'rgba(255,255,255,' + (a * 0.42).toFixed(2) + ')'; c.beginPath(); var R = Math.hypot(v.w, v.h) * 0.56, fr = Math.floor(G.t * 24);
    for (var i = 0; i < 26; i++) { var an = (i + hash(i + fr)) / 26 * TAU, r0 = R * (0.62 + hash(i * 3 + fr) * 0.25), w = 0.006 + hash(i + fr * 2) * 0.01; c.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); c.lineTo(Math.cos(an - w) * R, Math.sin(an - w) * R); c.lineTo(Math.cos(an + w) * R, Math.sin(an + w) * R); }
    c.fill(); c.restore();
  }
  function lensDrops(c, v) {
    v.drops.forEach(function (d) { var r = d.r * v.h; c.globalAlpha = (1 - d.t / 1.3) * 0.8; ell(c, d.x * v.w, d.y * v.h, r, r * 1.12, 'rgba(190,240,255,.32)', 'rgba(255,255,255,.75)', Math.max(1, r * 0.1)); ell(c, d.x * v.w - r * 0.3, d.y * v.h - r * 0.4, r * 0.26, r * 0.2, '#fff'); });
    c.globalAlpha = 1;
  }

  /* =====================================================================
   * HUD
   * ===================================================================== */
  function text(c, str, x, y, size, col, align, line, maxW) {
    c.font = '900 ' + size.toFixed(1) + 'px ' + FONT; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    var fit = 1; if (maxW) { var m = c.measureText(str).width; if (m > maxW) fit = maxW / m; }
    c.save(); c.translate(x, y); if (fit < 1) c.scale(fit, fit);
    c.strokeStyle = 'rgba(14,26,58,.95)'; c.lineWidth = line || size * 0.24; c.strokeText(str, 0, 0); c.fillStyle = col; c.fillText(str, 0, 0); c.restore();
  }
  function plate(c, x, y, w, h, r, col, edge) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = col; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = clamp(h * 0.05, 1.5, 6); c.stroke(); } }
  var ORD = ['ST', 'ND', 'RD', 'TH', 'TH', 'TH'], MEDAL = ['#ffe14a', '#e4eefb', '#ffb27a', '#b9c8e6', '#a9bbdf', '#9caed6'];
  function fmt(t) { t = Math.floor(t * 10) / 10; var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 9.95 ? '0' : '') + s.toFixed(1); }
  function num(n) { return n.toLocaleString('en-US'); }

  function hud(c, v) {
    var k = G.skis[v.slot], u = cam.u, w = v.w, h = v.h, p = 14 * u, i, s;
    /* bottom gauges sit above the on-screen buttons */
    var low = touchInset && v.y + v.h > H - 1 ? h - Math.min(touchInset, h * 0.55) : h;
    /* place */
    text(c, String(k.rank), p, p + 32 * u, 62 * u, MEDAL[k.rank - 1]); c.font = '900 ' + 62 * u + 'px ' + FONT; var rw = c.measureText(String(k.rank)).width;
    text(c, ORD[k.rank - 1], p + rw + 5 * u, p + 16 * u, 22 * u, MEDAL[k.rank - 1]);
    /* the name badge grows with the name but stops short of the coin counter and the Menu button */
    c.font = '900 ' + 14 * u + 'px ' + FONT;
    var bdx = p + rw + 5 * u, room = Math.min(170 * u, w - bdx - p - 74 * u), menuX = (W - pauseBtn.offsetWidth) / 2 - v.x;
    if (menuX > bdx && v.y + p + 31 * u < 8 + pauseBtn.offsetHeight) room = Math.min(room, menuX - bdx - 4);
    var bdw = clamp(c.measureText(k.name).width + 14 * u, 32 * u, Math.max(32 * u, room));
    plate(c, bdx, p + 31 * u, bdw, 20 * u, 7 * u, k.look.color); text(c, k.name, bdx + bdw / 2, p + 41.5 * u, 14 * u, '#fff', 'center', 3 * u, bdw - 8 * u);
    /* lap and clock */
    text(c, 'LAP ' + clamp(k.lap, 1, LAPS) + '/' + LAPS, p, p + 78 * u, 21 * u, '#fff'); text(c, fmt(k.done ? k.time : G.raceT), p, p + 101 * u, 15 * u, '#cfe9ff');
    /* score, coins, melons */
    text(c, num(k.score), w - p, p + 17 * u, 31 * u, '#fff', 'right');
    Art.draw(c, 'coin', G.t * 9, w - p - 11 * u, p + 49 * u, 0.2 * u); text(c, String(k.coins), w - p - 27 * u, p + 50 * u, 19 * u, '#ffe14a', 'right');
    Art.draw(c, 'slice', 0, w - p - 11 * u, p + 85 * u, 0.17 * u); text(c, String(k.melons), w - p - 27 * u, p + 77 * u, 19 * u, '#ff9fb2', 'right');
    /* boost bar + torpedoes */
    var bw = Math.min(230 * u, w * 0.46), bh = 20 * u, bx = p, by = low - p - bh;
    plate(c, bx - 3 * u, by - 3 * u, bw + 6 * u, bh + 6 * u, bh * 0.65, '#0e1a3a'); plate(c, bx, by, bw, bh, bh / 2, 'rgba(255,255,255,.18)');
    c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.clip(); var g = c.createLinearGradient(bx, 0, bx + bw, 0);
    if (k.boosting) RAINBOW.forEach(function (q, j) { g.addColorStop(j / 5, q); }); else { g.addColorStop(0, '#ff6a3d'); g.addColorStop(1, '#ffd02e'); }
    c.fillStyle = g; c.fillRect(bx, by, bw * k.boost, bh); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(bx, by + bh * 0.14, bw * k.boost, bh * 0.22); c.restore();
    text(c, 'BOOST', bx + 10 * u, by + bh * 0.54, 12.5 * u, '#fff', 'left', 3 * u);
    for (i = 0; i < 3; i++) { var on = i < k.charge; c.globalAlpha = on ? 1 : 0.28; Art.draw(c, 'torpedo', 0, bx + 15 * u + i * 33 * u, by - 22 * u, (0.215 + (on ? Math.sin(G.t * 6 + i) * 0.012 : 0)) * u); c.globalAlpha = 1; }
    if (k.charge < 3) for (i = 0; i < 8; i++) ell(c, bx + 108 * u + i * 9 * u, by - 20 * u, 3.2 * u, 3.2 * u, i < k.coinMeter ? '#ffe14a' : 'rgba(255,255,255,.3)', '#0e1a3a', 1.5 * u);
    /* speed */
    text(c, String(Math.round(k.speed * 1.6)), w - p - 34 * u, low - p - 14 * u, 34 * u, k.boosting || k.padT > 0 ? '#ffe14a' : '#fff', 'right'); text(c, 'MPH', w - p, low - p - 8 * u, 13 * u, '#cfe9ff', 'right');
    if (G.views.length < 3 || G.views.length === 6) { var ms = clamp(Math.min(w, h) * 0.22, 84, 300), my = low - ms - p - 40 * u; if (low === h || my > p + 92 * u) minimap(c, w - ms - p, my, ms, ms); }

    /* messages */
    v.pops.forEach(function (q, j) { var f = q.t / 1.25, z = q.t < 0.14 ? 0.5 + q.t / 0.14 * 0.65 : 1.15 - Math.min(0.15, q.t - 0.14); c.globalAlpha = clamp((1 - f) * 2.4, 0, 1); text(c, q.text, w / 2, h * 0.5 - f * 40 * u - (v.pops.length - 1 - j) * 25 * u, (q.big ? 25 : 20) * u * z, q.col, 'center', 0, w * 0.9); });
    c.globalAlpha = 1;
    if (v.banner) { var b = v.banner; s = b.t < 0.2 ? 0.3 + b.t / 0.2 * 0.85 : 1.15 - Math.min(0.15, (b.t - 0.2) * 0.8); c.globalAlpha = clamp((b.life - b.t) * 3, 0, 1); text(c, b.text, w / 2, h * 0.24, 52 * u * s, b.col, 'center', 0, w * 0.9); c.globalAlpha = 1; }
    if (k.done && G.overT < 0) text(c, 'Waiting for the others…', w / 2, h * 0.36, 18 * u, '#fff', 'center', 0, w * 0.9);
    if (k.wrongT > 0.9 && !k.done && Math.floor(G.t * 4) % 2) text(c, 'WRONG WAY!', w / 2, h * 0.4, 42 * u, '#ff5a6e', 'center', 0, w * 0.9);
    if (k.lostPhone && !k.done) text(c, 'Phone lost: autopilot on', w / 2, h * 0.88, 16 * u, '#ffe14a', 'center', 0, w * 0.4);
    if (G.count > 0) {
      var n = Math.ceil(G.count), fr = n - G.count;
      if (n <= 3) text(c, String(n), w / 2, h * 0.4, (150 - fr * 45) * u, ['#ff5a6e', '#ffb02e', '#ffe14a'][3 - n], 'center');
      else { text(c, G.T.def.name, w / 2, h * 0.36, 40 * u, '#fff', 'center', 0, w * 0.9); text(c, G.T.def.tag, w / 2, h * 0.36 + 38 * u, 19 * u, '#ffe14a', 'center', 0, w * 0.9); }
    } else if (G.goT && G.t - G.goT < 0.9) { s = G.t - G.goT; c.globalAlpha = clamp((0.9 - s) * 3, 0, 1); text(c, 'GO!', w / 2, h * 0.4, (130 + s * 80) * u, '#6dff8f', 'center'); c.globalAlpha = 1; }
  }

  var mapCache = {}, mapCount = 0;
  function minimap(c, x, y, w, h) {
    var T = G.T, key = T.index + '|' + Math.round(w) + '|' + Math.round(h) + '|' + DPR, m = mapCache[key], pad = w * 0.09;
    if (!m) {
      if (++mapCount > 12) { mapCache = {}; mapCount = 1; }
      m = mapCache[key] = document.createElement('canvas'); m.width = Math.ceil(w * DPR); m.height = Math.ceil(h * DPR); var q = m.getContext('2d'); q.scale(DPR, DPR); T.mapDraw(q, w, h, pad, clamp(w * 0.055, 5, 26));
    }
    c.drawImage(m, x, y, m.width / DPR, m.height / DPR);
    var f = T.mapFit(w, h, pad), r = clamp(w * 0.034, 3.4, 16);
    G.sharks.forEach(function (s) { ell(c, x + s.x * f.s + f.x, y + s.y * f.s + f.y, r * 0.45, r * 0.45, '#7cc8f5', INK, 1); });
    G.skis.slice().sort(function (a, b) { return b.rank - a.rank; }).forEach(function (k) { ell(c, x + k.x * f.s + f.x, y + k.y * f.s + f.y, r, r, k.look.color, '#fff', r * 0.36); });
  }

  /* fills the spare cell in three- and five-player races */
  function board(c, x, y, w, h) {
    var u = clamp(Math.min(w / 640, h / 420), 0.5, 4), g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#123a86'); g.addColorStop(1, '#0a1c4d');
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = g; c.fillRect(x, y, w, h);
    for (var i = 0; i < 16; i++) { var f = (G.t * 0.07 + hash(i)) % 1, r = (6 + hash(i + 9) * 18) * u; ell(c, x + hash(i + 5) * w, y + h * (1.05 - f * 1.1), r, r, 'rgba(120,200,255,.09)', 'rgba(160,220,255,.22)', 1.5 * u); }
    text(c, 'LIVE STANDINGS', x + 24 * u, y + 38 * u, 27 * u, '#ffe14a');
    rankAll().forEach(function (k, j) {
      var ry = y + 68 * u + j * 60 * u, rw = Math.min(w * 0.52, 330 * u); plate(c, x + 20 * u, ry, rw, 52 * u, 13 * u, k.look.lo2, k.look.color);
      text(c, String(k.rank), x + 44 * u, ry + 27 * u, 30 * u, MEDAL[j], 'center'); text(c, k.name, x + 68 * u, ry + 18 * u, 18 * u, '#fff', 'left', 0, rw - 80 * u);
      text(c, (k.done ? 'FINISHED' : 'LAP ' + clamp(k.lap, 1, LAPS)) + '  ·  ' + num(k.score), x + 68 * u, ry + 38 * u, 13 * u, '#cfe9ff', 'left', 0, rw - 80 * u);
    });
    var free = h - Math.min(touchInset, h * 0.55), ms = Math.min(w * 0.42, free * 0.78); minimap(c, x + w - ms - 12 * u, y + (free - ms) / 2, ms, ms);
    text(c, G.T.def.name, x + 24 * u, y + (touchInset ? Math.max(free - 36 * u, (82 + G.skis.length * 60) * u) : h - 36 * u), 18 * u, '#fff', 'left', 0, w * 0.55); c.restore();
  }

  function render() {
    var c = cx2d, n = G.views.length; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = 1; c.imageSmoothingQuality = 'high';
    G.views.forEach(function (v) { scene(c, v); });
    var cols = gridCols(n), cw = W / cols;
    if (n === 3 || n === 5) board(c, cw * (cols - 1), H / 2, cw, H / 2);
    if (n < 2) return;
    var g = Math.max(3, H * 0.005), side = n === 2 && G.views[1].x > 0; c.fillStyle = '#0e1a3a';
    if (n > 2 || side) for (var i = 1; i < cols; i++) c.fillRect(cw * i - g / 2, 0, g, H);
    if (n > 2 || !side) c.fillRect(0, H / 2 - g / 2, W, g);
    if (n === 4) { var ms = clamp(Math.min(W, H) * 0.2, 80, 420); plate(c, W / 2 - ms / 2, H / 2 - ms / 2, ms, ms, ms * 0.16, 'rgba(12,28,66,.78)', '#fff'); minimap(c, W / 2 - ms / 2, H / 2 - ms / 2, ms, ms); }
  }

  /* =====================================================================
   * Lobby, Pause, Results, Phone HUD Sync, and Main Loop
   * ===================================================================== */
  var hudSyncT = 0, resultsAt = 0, lastPadCount = -1;

  function resultsReady() { return performance.now() - resultsAt > 600; }

  /* Inject compact lobby / pause / toast styles without touching styles.css */
  (function injectUiStyles() {
    var st = document.createElement('style');
    st.textContent = [
      '#lobby-panel{position:absolute;left:var(--left);bottom:var(--bottom);width:min(34em,100% - var(--left) - var(--right));max-height:calc(100% - var(--top) - var(--bottom) - 5.2em);overflow:auto;padding:1em 1.15em;background:rgba(0,26,72,.92);border:2px solid #5befff;border-radius:1.2em;box-shadow:0 .35em 0 rgba(0,20,58,.65);display:flex;flex-direction:column;gap:.75em;z-index:4}',
      '@media(min-width:980px){#lobby-panel{width:min(34em,calc(100% - 25.5em - var(--left) - var(--right)))}}',
      '.sb-sec-title{margin:0;font-size:.78em;letter-spacing:.09em;text-transform:uppercase;color:#7dfaff;font-weight:900}',
      '.sb-row{display:flex;flex-wrap:wrap;gap:.45em;align-items:center}',
      '.sb-pill{flex:1 1 auto;min-width:3.4em;padding:.45em .65em;border-radius:.75em;border:2px solid rgba(121,237,255,.45);background:rgba(5,45,105,.85);color:#fff;font-weight:850;cursor:pointer;text-align:center}',
      '@media(max-width:560px){#game .sb-pill{flex:1 1 0;min-width:0;padding:.45em .2em}}',
      '#game .sb-pill[data-on="1"]{background:linear-gradient(#ffe95c,#ff9f1c);color:#3a1800;border-color:#fff6a0;box-shadow:0 3px #8a3f00}',
      '.sb-tracks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5em}',
      '.sb-track{padding:.55em .7em;border-radius:.85em;border:2px solid rgba(121,237,255,.4);background:rgba(6,44,102,.88);color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:.15em}',
      '#game .sb-track[data-on="1"]{border-color:#ffe14a;background:rgba(16,74,158,.96);box-shadow:0 0 0 2px rgba(255,225,74,.45)}',
      '.sb-track strong{font-size:.95em;display:flex;align-items:center;gap:.4em}',
      '.sb-track small{font-size:.72em;color:#bfeaff;font-weight:650}',
      '.sb-dot{width:.7em;height:.7em;border-radius:50%;display:inline-block;flex:0 0 auto;border:1.5px solid #fff}',
      '.sb-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45em}',
      '.sb-slots[data-cols="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '.sb-slots[data-cols="3"] .sb-slot{flex-direction:column;align-items:stretch}',
      '@media(max-width:560px){.sb-slots[data-cols="3"]{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.sb-slot{padding:.45em .6em;border-radius:.75em;background:rgba(3,32,78,.88);border:2px solid rgba(255,255,255,.18);display:flex;align-items:center;justify-content:space-between;gap:.4em;font-size:.78em}',
      '.sb-slot-info{display:flex;flex-direction:column;min-width:0}',
      '.sb-slot-info b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sb-slot-info span{color:#a9e5ff;font-size:.86em}',
      '.sb-slot.sb-human{flex-direction:column;align-items:stretch}',
      '.sb-id{display:flex;align-items:center;gap:.4em}',
      '.sb-id b{flex:0 0 auto}',
      /* 16px keeps iPhones from zooming the page when the box is tapped */
      '.sb-name{flex:1 1 0;min-width:0;width:100%;height:36px;padding:0 .5em;border-radius:.5em;border:2px solid rgba(121,237,255,.5);background:rgba(0,16,48,.85);color:#fff;font:inherit;font-size:16px;font-weight:850}',
      '.sb-name:focus{outline:3px solid #ffe14a;outline-offset:1px}',
      '.sb-look{display:flex;flex-wrap:wrap;gap:.4em}',
      '#game .sb-look button{flex:1 1 auto;min-height:36px;display:flex;align-items:center;justify-content:center;gap:.35em}',
      '#game .sb-look .sb-swatch{flex:0 0 44px;padding:0;border-color:#fff}',
      '#game .sb-mini{min-height:30px;padding:.2em .55em;font-size:.78em;border-radius:.55em}',
      '#game #btn-start-race{flex:0 0 auto;position:sticky;top:0;z-index:1;width:100%;min-height:64px;padding:.6em .5em;font-size:1.3em;line-height:1.15;text-wrap:balance;letter-spacing:.04em;background:linear-gradient(#6dff8f,#18b85a);border-color:#c8ffd6;color:#05361a;box-shadow:0 5px #07592a}',
      '#pause-panel{position:absolute;inset:0;display:grid;place-items:center;background:rgba(2,18,48,.72);z-index:8}',
      '.sb-pause-box{width:min(22em,90vw);padding:1.25em;border-radius:1.2em;background:#001e50;border:2px solid #5befff;text-align:center;display:flex;flex-direction:column;gap:.65em;box-shadow:0 12px 32px rgba(0,0,0,.5)}',
      '.sb-pause-box h2{margin:0 0 .2em;font-size:1.5em;color:#ffe14a}',
      '#sb-toast{position:absolute;top:var(--top);left:50%;transform:translateX(-50%);padding:.5em 1em;border-radius:999px;background:rgba(0,22,60,.94);border:2px solid #5befff;color:#fff;font-weight:800;font-size:.85em;z-index:10;pointer-events:none;transition:opacity .25s}',
      '#btn-pause-hud{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:5;min-height:34px;padding:.25em .75em;font-size:.75em;opacity:.9}',
      '#game .sb-toggle{flex:1 1 9em;padding:.45em .7em;font-size:.85em}',
      '#game .sb-toggle[aria-pressed="true"],#game .sb-toggle[aria-expanded="true"]{background:#0a5c9e;border-color:#ffe14a}',
      '@media(min-width:980px){#game .sb-narrow{display:none}}',
      '#touch-pad{--tp:clamp(60px,min(20vw,24vh),116px);position:absolute;left:0;right:0;bottom:0;z-index:3;display:flex;align-items:flex-end;justify-content:space-between;gap:6px;padding:0 max(10px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));pointer-events:none}',
      '#touch-pad,#touch-pad *{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}',
      '.tp-group{display:flex;gap:8px}',
      '#game .tp-btn{pointer-events:auto;width:var(--tp);height:var(--tp);min-height:0;padding:0;border-width:3px;border-radius:26%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15em;font-size:calc(var(--tp)*.19);line-height:1;font-weight:950;color:#fff;background:rgba(3,40,94,.62);text-shadow:0 1px 3px rgba(0,12,40,.8)}',
      '.tp-btn i{font-style:normal;font-size:2em;pointer-events:none}',
      '#game .tp-boost{background:linear-gradient(rgba(255,214,64,.88),rgba(255,122,24,.88));border-color:#fff0a0;color:#3a1800;text-shadow:none}',
      '#game .tp-shoot{background:linear-gradient(rgba(34,211,238,.85),rgba(255,59,92,.85));border-color:#c4f8ff}',
      '#game .tp-btn[data-down="1"]{transform:scale(.93);filter:brightness(1.35);border-color:#fff}',
      '#game .tp-tilt{pointer-events:auto;min-height:44px;padding:.3em .6em;font-size:12px;line-height:1.15;background:rgba(3,40,94,.62)}',
      '#game .tp-tilt[aria-pressed="true"]{background:#ffe14a;color:#3a1800;border-color:#fff}',
      '.tp-mid{flex:1 1 0;min-width:0;max-width:250px;display:flex;flex-direction:column;gap:6px;margin:0 auto}',
      '.tp-mid-row{display:flex;flex-wrap:wrap;gap:6px}',
      '#game .tp-mid-row button{flex:1 1 70px;min-width:0;padding:.3em .2em;font-size:12px}',
      '.tp-meter{padding:4px 6px 5px;border-radius:10px;border:2px solid rgba(121,237,255,.7);background:rgba(3,30,76,.78);text-align:center}',
      '.tp-meter b{display:block;font-size:12px;line-height:1.25;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '@media(orientation:portrait) and (max-width:400px){.tp-meter{padding:4px 1px 5px}.tp-meter b{font-size:11px}}',
      '.tp-bar{position:relative;height:12px;border-radius:6px;overflow:hidden;background:rgba(255,255,255,.2)}',
      '.tp-bar i{position:absolute;top:0;bottom:0;width:50%;transform:scaleX(0);background:var(--sev,#6dff8f)}',
      '.tp-bar .tp-l{right:50%;transform-origin:right}',
      '.tp-bar .tp-r{left:50%;transform-origin:left}',
      '.tp-bar::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff}',
      /* upright phones stack BOOST over SHOOT so four big buttons and TILT fit across */
      '@media(orientation:portrait) and (max-width:600px){.tp-right{flex-direction:column}#touch-pad{--tp:clamp(60px,23vw,104px)}}',
      '.sb-res-title{margin:0 0 .2em;font-size:1.7em;color:#ffe14a}',
      '.sb-res-sub{margin:0 0 .8em;color:#bfeaff;font-weight:700}',
      '.sb-res-list{display:flex;flex-direction:column;gap:.45em;margin-bottom:.9em;text-align:left}',
      '.sb-res-row{display:grid;grid-template-columns:2.4em minmax(0,1fr) auto;align-items:center;gap:.6em;padding:.55em .8em;border-radius:.85em;background:rgba(6,44,104,.9);border:2px solid rgba(121,237,255,.35)}',
      '.sb-res-row[data-rank="1"]{border-color:#ffe14a;background:rgba(28,78,158,.95)}',
      '.sb-res-row strong{overflow-wrap:anywhere}',
      '.sb-res-medal{font-size:1.3em;font-weight:950;text-align:center}',
      '.sb-res-meta{font-size:.78em;color:#bfeaff}',
      '.sb-res-score{font-weight:950;font-size:1.05em;color:#ffe14a;text-align:right}',
      '.sb-awards{display:flex;flex-wrap:wrap;justify-content:center;gap:.45em;margin-bottom:.9em}',
      '.sb-award{padding:.3em .7em;border-radius:999px;background:rgba(255,225,74,.16);border:1.5px solid #ffe14a;font-size:.78em;font-weight:800;color:#fff6b8}',
      '.sb-res-actions{display:flex;flex-wrap:wrap;gap:.6em;justify-content:center}',
      '#game .sb-res-actions button{flex:1 1 8em}'
    ].join('');
    document.head.appendChild(st);
  })();

  /* Build Lobby, Pause, HUD Pause Button, and Toast DOM inside #game */
  var gameEl = $('game');
  var lobbyEl = document.createElement('section');
  lobbyEl.id = 'lobby-panel';
  lobbyEl.setAttribute('aria-label', 'Race setup');
  gameEl.appendChild(lobbyEl);

  /* Below 980px the QR box is closed until asked for (see styles.css); wide screens always show it */
  function showPhonePanel(on) {
    gameEl.classList.toggle('phones-open', on);
    var b = $('btn-phones');
    if (b) b.setAttribute('aria-expanded', String(on));
  }
  var phoneCloseBtn = document.createElement('button');
  phoneCloseBtn.id = 'btn-close-phones';
  phoneCloseBtn.type = 'button';
  phoneCloseBtn.textContent = 'Close';
  phoneCloseBtn.onclick = function () { showPhonePanel(false); };
  $('phone-panel').appendChild(phoneCloseBtn);

  var touchEl = document.createElement('div');
  touchEl.id = 'touch-pad';
  touchEl.hidden = true;
  touchEl.setAttribute('role', 'group');
  touchEl.setAttribute('aria-label', 'Player 1 touch controls');
  /* U+FE0E keeps phones from swapping the arrows for emoji */
  touchEl.innerHTML =
    '<div class="tp-group">' +
      '<button type="button" class="tp-btn" data-touch="left"><i>\u25C0\uFE0E</i>LEFT</button>' +
      '<button type="button" class="tp-btn" data-touch="right"><i>\u25B6\uFE0E</i>RIGHT</button>' +
    '</div>' +
    '<div class="tp-mid">' +
      '<div id="tilt-meter" class="tp-meter" role="meter" aria-label="Turn strength" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">' +
        '<b>CENTER</b><div class="tp-bar"><i class="tp-l"></i><i class="tp-r"></i></div>' +
      '</div>' +
      '<div class="tp-mid-row">' +
        '<button type="button" id="btn-tilt" class="tp-tilt" aria-pressed="false">TILT</button>' +
        '<button type="button" id="btn-tilt-sense" class="tp-tilt"></button>' +
      '</div>' +
    '</div>' +
    '<div class="tp-group tp-right">' +
      '<button type="button" class="tp-btn tp-boost" data-touch="boost">BOOST</button>' +
      '<button type="button" class="tp-btn tp-shoot" data-touch="shoot">SHOOT</button>' +
    '</div>';
  gameEl.appendChild(touchEl);
  touchEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  touchEl.querySelectorAll('[data-touch]').forEach(function (btn) {
    var ids = touchHeld[btn.dataset.touch];
    btn.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      if (ids.indexOf(e.pointerId) < 0) ids.push(e.pointerId);
      btn.dataset.down = '1';
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* pointer already lifted */ }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      btn.addEventListener(n, function (e) {
        var i = ids.indexOf(e.pointerId);
        if (i >= 0) ids.splice(i, 1);
        btn.dataset.down = ids.length ? '1' : '0';
      });
    });
  });
  function releaseTouch() {
    Object.keys(touchHeld).forEach(function (n) { touchHeld[n].length = 0; });
    touchEl.querySelectorAll('[data-touch]').forEach(function (btn) { btn.dataset.down = '0'; });
  }
  /* Browsers send no click for a second finger, so in-race buttons also answer touchend (which iOS accepts for motion access) */
  function onTap(btn, fn) {
    btn.onclick = fn;
    btn.addEventListener('touchend', function (e) {
      e.preventDefault();
      var t = e.changedTouches[0];
      if (btn.contains(document.elementFromPoint(t.clientX, t.clientY))) fn();
    });
  }
  /* The pad shows only while a race is actually running */
  function refreshTouchPad() {
    touchPadEnabled = wantsTouch();
    if (!touchEl) return;
    var show = touchPadEnabled && G.mode === 'race' && !G.paused && $('results').hidden;
    if (!show) releaseTouch();
    touchEl.hidden = !show;
    touchInset = show ? touchEl.offsetHeight : 0;
  }

  function onTilt(e) {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
    if (!tilt.seen) { tilt.seen = true; clearTimeout(tilt.timer); showTilt(); }
    var o = window.screen && screen.orientation, turn = (o && typeof o.angle === 'number' ? o.angle : window.orientation || 0) * Math.PI / 180;
    var b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    /* how far the right edge of the picture dips below level, whichever way the phone is held */
    var dip = Math.asin(clamp(Math.cos(b) * Math.sin(g) * Math.cos(turn) + Math.sin(b) * Math.sin(turn), -1, 1)) * 180 / Math.PI;
    tilt.dip = dip; steerFromDip();
  }
  function steerFromDip() {
    var q = TILTS[cfg.tilt];
    tilt.steer = Math.sign(tilt.dip) * clamp((Math.abs(tilt.dip) - q.dead) / (q.full - q.dead), 0, 1);
  }
  function showSense() { $('btn-tilt-sense').textContent = 'Tilt: ' + TILTS[cfg.tilt].label; }
  showSense();
  onTap($('btn-tilt-sense'), function () {
    cfg.tilt = TILT_ORDER[(TILT_ORDER.indexOf(cfg.tilt) + 1) % TILT_ORDER.length];
    saveCfg(); steerFromDip(); showSense();
    toast(TILTS[cfg.tilt].label + ' tilt: ' + TILTS[cfg.tilt].full + '\u00B0 is a full turn');
  });

  /* Shows the steering the pad is really sending, from tilt and the LEFT / RIGHT buttons together */
  var meterEl = $('tilt-meter'), meterText = meterEl.querySelector('b'), meterL = meterEl.querySelector('.tp-l'), meterR = meterEl.querySelector('.tp-r'), meterPct = 0;
  function updateMeter() {
    if (touchEl.hidden) return;
    var pct = Math.round(touchSteer() * 100), a = Math.abs(pct);
    if (pct === meterPct) return;
    meterPct = pct;
    meterL.style.transform = 'scaleX(' + (pct < 0 ? a / 100 : 0) + ')';
    meterR.style.transform = 'scaleX(' + (pct > 0 ? a / 100 : 0) + ')';
    meterEl.style.setProperty('--sev', a < 45 ? '#6dff8f' : a < 80 ? '#ffe14a' : '#ff5a4d');
    meterText.textContent = pct ? (pct < 0 ? '\u25C0\uFE0E ' + a + '%' : a + '% \u25B6\uFE0E') : 'CENTER';
    meterEl.setAttribute('aria-valuenow', pct);
    meterEl.setAttribute('aria-valuetext', pct ? (pct < 0 ? 'Left ' : 'Right ') + a + '%' : 'Center');
  }
  function showTilt() {
    var b = $('btn-tilt');
    b.textContent = tilt.on ? (tilt.seen ? 'TILT ON' : 'TILT\u2026') : 'TILT';
    b.setAttribute('aria-pressed', String(tilt.on));
  }
  function setTilt(on) {
    clearTimeout(tilt.timer);
    window.removeEventListener('deviceorientation', onTilt);
    tilt.on = on; tilt.seen = false; tilt.dip = tilt.steer = 0;
    if (on) {
      window.addEventListener('deviceorientation', onTilt);
      tilt.timer = setTimeout(function () { setTilt(false); toast('No tilt sensor found. Use LEFT and RIGHT.'); }, 2500);
    }
    showTilt();
  }
  onTap($('btn-tilt'), function () {
    if (tilt.on) { setTilt(false); return; }
    if (tilt.pending) return;
    var sensor = window.DeviceOrientationEvent;
    if (!sensor) { toast('Tilt is not available in this browser.'); return; }
    if (typeof sensor.requestPermission !== 'function') { setTilt(true); return; }
    /* iOS 13+ only grants motion access from a tap */
    tilt.pending = true;
    sensor.requestPermission().then(function (answer) {
      tilt.pending = false;
      if (answer === 'granted') setTilt(true); else toast('Tilt was not allowed. Use LEFT and RIGHT.');
    }, function () { tilt.pending = false; toast('Tilt is not available. Use LEFT and RIGHT.'); });
  });

  var pauseBtn = document.createElement('button');
  pauseBtn.id = 'btn-pause-hud';
  pauseBtn.type = 'button';
  pauseBtn.textContent = 'Menu';
  pauseBtn.hidden = true;
  onTap(pauseBtn, function () { setPause(!G.paused); });
  gameEl.appendChild(pauseBtn);

  var pauseEl = document.createElement('div');
  pauseEl.id = 'pause-panel';
  pauseEl.hidden = true;
  pauseEl.innerHTML =
    '<div class="sb-pause-box">' +
      '<h2>PAUSED</h2>' +
      '<button id="btn-resume" type="button">Resume Race</button>' +
      '<button id="btn-restart" type="button">Restart Track</button>' +
      '<button id="btn-lobby" type="button">Back to Lobby</button>' +
    '</div>';
  gameEl.appendChild(pauseEl);

  var toastEl = document.createElement('div');
  toastEl.id = 'sb-toast';
  toastEl.hidden = true;
  gameEl.appendChild(toastEl);
  var toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.style.opacity = '0';
      setTimeout(function () { toastEl.hidden = true; }, 260);
    }, 2600);
  }

  function overlayOpen() {
    return !$('results').hidden || !pauseEl.hidden || !lobbyEl.hidden;
  }

  function setPause(on) {
    if (G.mode !== 'race' || !$('results').hidden) return;
    G.paused = !!on;
    pauseEl.hidden = !G.paused;
    if (G.paused) Sound.stopEngines();
    refreshTouchPad();
  }

  $('btn-resume').onclick = function () { setPause(false); };
  $('btn-restart').onclick = function () { setPause(false); startRace(); };
  $('btn-lobby').onclick = function () { enterLobby(); };

  function slotDeviceLabel(slot) {
    if (phoneOn(slot)) return 'iPhone Tilt/Boost';
    var gp = padFor(slot);
    if (gp) return gp.name;
    if (slot === 0) return touchPadEnabled ? 'Touch Pad or WASD' : 'WASD + Shift + Space';
    if (slot === 1) return 'Arrows + Enter + /';
    if (slot === 2) return 'IJKL + U + O';
    if (slot === 3) return 'Numpad + 0 + Enter';
    if (slot === 4) return 'TFGH + R + Y';
    return 'ZXC + Q + V + B';
  }

  /* The lobby is rebuilt whenever a phone or gamepad comes or goes; keep a half-typed name, its cursor, and keyboard focus */
  function keepFocus() {
    var el = document.activeElement, sel = null, text = '', from = 0, to = 0;
    if (el && lobbyEl.contains(el)) {
      ['name', 'color', 'top'].forEach(function (n) { if (el.dataset[n] !== undefined && (n === 'name' || el.matches(':focus-visible'))) sel = '[data-' + n + '="' + el.dataset[n] + '"]'; });
      if (typing()) { text = el.value; from = el.selectionStart; to = el.selectionEnd; }
    }
    return function () {
      var now = sel && lobbyEl.querySelector(sel);
      if (!now) return;
      now.focus({ preventScroll: true });
      if (now.tagName === 'INPUT') { now.value = text; now.setSelectionRange(from, to); }
    };
  }

  function refreshLobby() {
    if (G.mode !== 'lobby') return;
    var tracks = window.GameTracks.list;
    var html = [], keep = keepFocus();
    html.push('<button id="btn-start-race" type="button">PLAY NOW \u2014 START ' + cfg.humans + 'P RACE!</button>');
    html.push('<div class="sb-row">');
    html.push('<button id="btn-touch" type="button" class="sb-toggle" aria-pressed="' + touchPadEnabled + '">Touch Pad: ' + (touchPadEnabled ? 'ON' : 'OFF') + '</button>');
    html.push('<button id="btn-phones" type="button" class="sb-toggle sb-narrow" aria-controls="phone-panel" aria-expanded="' + gameEl.classList.contains('phones-open') + '">Join Extra Phones (QR)</button>');
    html.push('</div>');
    html.push('<h3 class="sb-sec-title">Split-Screen Players</h3>');
    html.push('<div class="sb-row">');
    for (var n = 1; n <= MAX_HUMANS; n++) {
      html.push('<button type="button" class="sb-pill" data-humans="' + n + '" data-on="' + (cfg.humans === n ? 1 : 0) + '">' + n + 'P</button>');
    }
    html.push('</div>');

    html.push('<h3 class="sb-sec-title">Water Levels</h3>');
    html.push('<div class="sb-tracks">');
    tracks.forEach(function (tr, idx) {
      html.push(
        '<button type="button" class="sb-track" data-track="' + idx + '" data-on="' + (cfg.track === idx ? 1 : 0) + '">' +
          '<strong><i class="sb-dot" style="background:' + tr.color + '"></i>' + tr.name + '</strong>' +
          '<small>' + tr.tag + '</small>' +
        '</button>'
      );
    });
    html.push('</div>');

    html.push('<h3 class="sb-sec-title">Racers &amp; Controls</h3>');
    var slots = Math.max(MIN_RACERS, cfg.humans);
    html.push('<div class="sb-slots" data-cols="' + (slots > 4 ? 3 : 2) + '">');
    for (var s = 0; s < slots; s++) {
      if (s >= cfg.humans) {
        html.push(
          '<div class="sb-slot"><div class="sb-slot-info">' +
            '<b><i class="sb-dot" style="background:' + RACERS[s].color + '"></i> ' + RACERS[s].cpu + ' (CPU)</b>' +
            '<span>AI Rival</span>' +
          '</div></div>'
        );
        continue;
      }
      var look = riderLook(s), tag = 'P' + (s + 1);
      html.push(
        '<div class="sb-slot sb-human" style="border-color:' + look.color + '">' +
          '<div class="sb-id"><b>' + tag + '</b>' +
            '<input class="sb-name" type="text" data-name="' + s + '" maxlength="' + NAME_MAX + '" value="' + esc(riderName(s)) + '" placeholder="' + tag + '" aria-label="' + tag + ' name" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">' +
          '</div>' +
          '<div class="sb-look">' +
            '<button type="button" class="sb-mini sb-swatch" data-color="' + s + '" style="background:' + look.color + '" title="Change color" aria-label="' + tag + ' color: ' + (COLOR_LABEL[look.color] || 'Custom') + '"></button>' +
            '<button type="button" class="sb-mini" data-top="' + s + '" title="Change hat" aria-label="' + tag + ' hat: ' + TOP_LABEL[look.top] + '">' + TOP_LABEL[look.top] + '</button>' +
            '<button type="button" class="sb-mini" data-auto="' + s + '">Auto-Gas: ' + (autoGas(s) ? 'ON' : 'OFF') + '</button>' +
          '</div>' +
          '<div class="sb-slot-info"><span>' + slotDeviceLabel(s) + '</span></div>' +
        '</div>'
      );
    }
    html.push('</div>');

    lobbyEl.innerHTML = html.join('');
    keep();

    lobbyEl.querySelectorAll('[data-name]').forEach(function (box) {
      var sl = Number(box.dataset.name);
      box.onfocus = function () { box.select(); };
      box.oninput = function () { editRider(sl, 'name', cleanName(box.value)); };
      box.onblur = function () { box.value = riderName(sl); };
    });
    lobbyEl.querySelectorAll('[data-color]').forEach(function (btn) {
      btn.onclick = function () {
        var sl = Number(btn.dataset.color);
        editRider(sl, 'color', COLORS[(COLORS.indexOf(riderLook(sl).color) + 1) % COLORS.length]);
        Sound.play('click');
        refreshLobby();
      };
    });
    lobbyEl.querySelectorAll('[data-top]').forEach(function (btn) {
      btn.onclick = function () {
        var sl = Number(btn.dataset.top);
        editRider(sl, 'top', TOPS[(TOPS.indexOf(riderLook(sl).top) + 1) % TOPS.length]);
        Sound.play('click');
        refreshLobby();
      };
    });

    lobbyEl.querySelectorAll('[data-humans]').forEach(function (btn) {
      btn.onclick = function () {
        cfg.humans = Number(btn.dataset.humans);
        saveCfg();
        Sound.play('click');
        refreshLobby();
      };
    });
    lobbyEl.querySelectorAll('[data-track]').forEach(function (btn) {
      btn.onclick = function () {
        cfg.track = Number(btn.dataset.track);
        saveCfg();
        Sound.play('click');
        startWorld(cfg.track, 1, 'lobby');
        refreshLobby();
      };
    });
    lobbyEl.querySelectorAll('[data-auto]').forEach(function (btn) {
      btn.onclick = function () {
        var sl = Number(btn.dataset.auto);
        cfg.auto[sl] = !autoGas(sl);
        Sound.play('click');
        refreshLobby();
      };
    });
    var goBtn = $('btn-start-race');
    if (goBtn) goBtn.onclick = function () { startRace(); };
    $('btn-touch').onclick = function () {
      cfg.touch = !touchPadEnabled;
      saveCfg();
      Sound.play('click');
      refreshTouchPad();
      refreshLobby();
    };
    $('btn-phones').onclick = function () {
      Sound.play('click');
      showPhonePanel(!gameEl.classList.contains('phones-open'));
    };
  }

  function lobbyKey(e) {
    if (e.code === 'Enter' || e.code === 'Space') {
      if (!onButton()) { e.preventDefault(); startRace(); }
    } else if (/^Digit[1-6]$/.test(e.code)) {
      cfg.humans = Number(e.code.slice(-1)); saveCfg(); refreshLobby();
    } else if (e.code === 'ArrowRight') {
      cfg.track = (cfg.track + 1) % window.GameTracks.list.length; saveCfg(); startWorld(cfg.track, 1, 'lobby'); refreshLobby();
    } else if (e.code === 'ArrowLeft') {
      cfg.track = (cfg.track + window.GameTracks.list.length - 1) % window.GameTracks.list.length; saveCfg(); startWorld(cfg.track, 1, 'lobby'); refreshLobby();
    }
  }

  function enterLobby() {
    G.paused = false;
    pauseEl.hidden = true;
    pauseBtn.hidden = true;
    $('results').hidden = true;
    $('phone-panel').hidden = false;
    lobbyEl.hidden = false;
    Sound.stopEngines();
    Sound.stopMusic();
    startWorld(cfg.track, 1, 'lobby');
    refreshTouchPad();
    refreshLobby();
    refreshPhonePanel();
  }

  function startRace() {
    Sound.unlock();
    if (typing()) document.activeElement.blur();
    G.paused = false;
    pauseEl.hidden = true;
    $('results').hidden = true;
    lobbyEl.hidden = true;
    $('phone-panel').hidden = true;
    pauseBtn.hidden = false;
    showPhonePanel(false);
    startWorld(cfg.track, cfg.humans, 'race');
    refreshTouchPad();
    Sound.startMusic(cfg.track);
  }

  function showResults() {
    if (!$('results').hidden) return;
    resultsAt = performance.now();
    Sound.stopEngines();
    Sound.play('win');
    var ranked = rankAll();
    var medals = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];
    var melonKing = ranked.slice().sort(function (a, b) { return b.melons - a.melons; })[0];
    var sharkKing = ranked.slice().sort(function (a, b) { return b.sharks - a.sharks; })[0];
    var coinKing = ranked.slice().sort(function (a, b) { return b.coins - a.coins; })[0];

    var rows = ranked.map(function (k, idx) {
      return (
        '<div class="sb-res-row" data-rank="' + (idx + 1) + '">' +
          '<div class="sb-res-medal" style="color:' + MEDAL[idx] + '">' + medals[idx] + '</div>' +
          '<div>' +
            '<strong><i class="sb-dot" style="background:' + k.look.color + '"></i> ' + esc(k.name) + '</strong>' +
            '<div class="sb-res-meta">' + k.coins + ' coins · ' + k.melons + ' watermelons · ' + k.sharks + ' shark zaps</div>' +
          '</div>' +
          '<div class="sb-res-score">' + num(k.score) + ' pts</div>' +
        '</div>'
      );
    }).join('');

    var awards = [
      '<span class="sb-award">Wave Champion: ' + esc(ranked[0].name) + '</span>',
      melonKing && melonKing.melons > 0 ? '<span class="sb-award">Melon Muncher: ' + esc(melonKing.name) + ' (' + melonKing.melons + ')</span>' : '',
      sharkKing && sharkKing.sharks > 0 ? '<span class="sb-award">Shark Zapper: ' + esc(sharkKing.name) + ' (' + sharkKing.sharks + ')</span>' : '',
      coinKing && coinKing.coins > 0 ? '<span class="sb-award">Coin Magnet: ' + esc(coinKing.name) + ' (' + coinKing.coins + ')</span>' : ''
    ].filter(Boolean).join('');

    var resEl = $('results');
    resEl.innerHTML =
      '<h2 class="sb-res-title">RACE COMPLETE!</h2>' +
      '<p class="sb-res-sub">' + G.T.def.name + '</p>' +
      '<div class="sb-res-list">' + rows + '</div>' +
      '<div class="sb-awards">' + awards + '</div>' +
      '<div class="sb-res-actions">' +
        '<button id="btn-race-again" type="button">Race Again</button>' +
        '<button id="btn-next-track" type="button">Next Track</button>' +
        '<button id="btn-res-lobby" type="button">Lobby</button>' +
      '</div>';
    resEl.hidden = false;
    refreshTouchPad();
    $('btn-race-again').onclick = function () { startRace(); };
    $('btn-next-track').onclick = function () {
      cfg.track = (cfg.track + 1) % window.GameTracks.list.length;
      saveCfg();
      startRace();
    };
    $('btn-res-lobby').onclick = function () { enterLobby(); };
  }

  function syncPhoneHud(dt) {
    if (!host || !host.sendHud || G.mode !== 'race') return;
    hudSyncT += dt;
    if (hudSyncT < 0.15) return;
    hudSyncT = 0;
    for (var s = 0; s < G.humans; s++) {
      if (!phoneAt(s)) continue;
      var k = G.skis[s];
      try {
        host.sendHud(s, {
          rank: k.rank,
          lap: clamp(k.lap, 1, LAPS),
          totalLaps: LAPS,
          score: k.score,
          coins: k.coins,
          watermelons: k.melons,
          boostPct: Math.round(k.boost * 100)
        });
      } catch (e) { /* ignore transient channel close */ }
    }
  }

  /* Wire header/panel buttons */
  function updateMusicBtn() {
    $('btn-music').textContent = Sound.musicOn ? 'Music: ON' : 'Music: OFF';
  }
  $('btn-music').onclick = function () { Sound.unlock(); Sound.toggleMusic(); updateMusicBtn(); };
  $('btn-retry').onclick = function () { startHost(); };
  $('btn-open-phone').onclick = function () {
    var u = joinUrl();
    if (u) window.open(u, '_blank', 'noopener');
  };
  updateMusicBtn();

  /* Boot */
  window.addEventListener('resize', function () {
    var was = touchPadEnabled;
    resize();
    if (was !== touchPadEnabled) refreshLobby();
  });
  resize();
  startHost();
  enterLobby();

  var lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    pollPads();
    if (G.mode === 'lobby' && pads.length !== lastPadCount) {
      lastPadCount = pads.length;
      refreshLobby();
    }
    if (!G.paused) {
      step(dt);
      syncPhoneHud(dt);
    }
    updateMeter();
    render();
  }
  requestAnimationFrame(frame);
})();
