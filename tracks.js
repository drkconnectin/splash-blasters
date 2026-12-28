/* SPLASH BLASTERS - vector art library, themes and the four water circuits. */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var INK = '#14284b';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  /* =====================================================================
   * Art: every sprite is a vector function. Small sizes are rasterised once
   * per half-octave of scale at device resolution; big close-ups are drawn
   * straight as vectors, so nothing is ever upscaled.
   * ===================================================================== */
  var Art = (function () {
    var defs = {}, cache = new Map(), pixels = 0;
    var MAX_PIXELS = 48e6, DIRECT = 900;
    var A = { dpr: 1, INK: INK };

    A.def = function (name, w, h, ax, ay, frames, draw) {
      defs[name] = { w: w, h: h, ax: ax, ay: ay, frames: frames, draw: draw };
    };
    A.get = function (name) { return defs[name]; };

    function raster(name, d, frame, lvl) {
      var key = name + '|' + frame + '|' + lvl, hit = cache.get(key);
      if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
      var ppu = Math.pow(2, lvl / 2);
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(d.w * ppu)); cv.height = Math.max(1, Math.ceil(d.h * ppu));
      var c = cv.getContext('2d');
      c.scale(ppu, ppu); c.translate(d.ax, d.ay);
      c.lineJoin = c.lineCap = 'round';
      d.draw(c, frame);
      cache.set(key, cv); pixels += cv.width * cv.height;
      while (pixels > MAX_PIXELS && cache.size > 1) {
        var k = cache.keys().next().value, old = cache.get(k);
        pixels -= old.width * old.height; old.width = old.height = 0; cache.delete(k);
      }
      return cv;
    }

    /* x,y = anchor on screen, s = css px per art unit */
    A.draw = function (c, name, frame, x, y, s, flip, rot, sqx, sqy) {
      var d = defs[name];
      if (!d || s <= 0) return;
      frame = ((frame | 0) % d.frames + d.frames) % d.frames;
      var kx = (flip ? -1 : 1) * (sqx || 1), ky = sqy || 1, need = s * A.dpr;
      var direct = Math.max(d.w, d.h) * need > DIRECT;
      c.save();
      c.translate(x, y);
      if (rot) c.rotate(rot);
      if (direct) {
        c.scale(s * kx, s * ky); c.lineJoin = c.lineCap = 'round';
        d.draw(c, frame);
      } else {
        var cv = raster(name, d, frame, Math.max(-8, Math.ceil(Math.log2(need) * 2)));
        c.scale(kx, ky);
        c.drawImage(cv, -d.ax * s, -d.ay * s, d.w * s, d.h * s);
      }
      c.restore();
    };

    /* small drawing vocabulary */
    A.ell = function (c, x, y, rx, ry, fill, stroke, lw, rot) {
      c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 5; c.stroke(); }
    };
    A.path = function (c, d, fill, stroke, lw) {
      var p = new Path2D(d);
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 5; c.stroke(p); }
    };
    A.tube = function (c, d, w, fill, stroke, lw) {
      var p = new Path2D(d);
      c.lineCap = 'round';
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = w + (lw || 5) * 2; c.stroke(p); }
      c.strokeStyle = fill; c.lineWidth = w; c.stroke(p);
    };
    A.lin = function (c, x0, y0, x1, y1, stops) {
      var g = c.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(function (s, i) { g.addColorStop(i / (stops.length - 1), s); });
      return g;
    };
    A.rad = function (c, x, y, r, stops, ox, oy) {
      var g = c.createRadialGradient(x + (ox || 0), y + (oy || 0), 0, x, y, r);
      stops.forEach(function (s, i) { g.addColorStop(i / (stops.length - 1), s); });
      return g;
    };
    A.star = function (c, x, y, r, inner, n, fill, stroke, lw, rot) {
      c.beginPath();
      for (var i = 0; i < n * 2; i++) {
        var a = i / (n * 2) * TAU - Math.PI / 2 + (rot || 0), q = i % 2 ? r * inner : r;
        c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 4; c.stroke(); }
    };
    /* white frill where a floating thing meets the water */
    A.foam = function (c, x, y, rx, ry, col) {
      c.strokeStyle = col || 'rgba(255,255,255,.9)'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0.12, Math.PI - 0.12); c.stroke();
      c.globalAlpha = 0.5; c.lineWidth = 4;
      c.beginPath(); c.ellipse(x, y + 3, rx * 1.14, ry * 1.45, 0, 0.3, Math.PI - 0.3); c.stroke();
      c.globalAlpha = 1;
    };
    return A;
  })();

  var ell = Art.ell, path = Art.path, tube = Art.tube, lin = Art.lin, rad = Art.rad, star = Art.star, foam = Art.foam;

  /* ---------- Flamingo Fiesta scenery ---------- */
  Art.def('flamingo', 380, 420, 190, 385, 1, function (c) {
    var pink = lin(c, 0, -340, 0, 0, ['#ff9ccb', '#ff5fa8', '#f0368c']);
    path(c, 'M-118 -70 C-170 -100 -176 -150 -150 -168 C-146 -132 -118 -118 -84 -108 Z', '#ff86bd', INK, 6);
    ell(c, 0, -42, 150, 56, pink, INK, 7);
    ell(c, -4, -58, 104, 28, '#c92374', INK, 5);
    path(c, 'M-96 -62 C-110 -132 -30 -158 44 -96 C10 -74 -40 -60 -96 -62 Z', '#ff86bd', INK, 6);
    path(c, 'M-74 -80 C-50 -112 -14 -112 14 -96 M-58 -72 C-36 -90 -14 -92 2 -86', null, '#ffc4de', 7);
    tube(c, 'M92 -70 C150 -150 28 -200 60 -282 C74 -320 118 -322 130 -294', 44, pink, INK, 7);
    ell(c, 118, -300, 42, 38, '#ff7db8', INK, 7);
    path(c, 'M146 -322 C186 -322 192 -284 176 -256 C168 -268 158 -276 142 -280 Z', '#fff4e2', INK, 6);
    path(c, 'M187 -296 C190 -276 184 -264 176 -254 C170 -264 166 -268 158 -273 C170 -276 180 -284 187 -296 Z', INK);
    ell(c, 122, -308, 13, 15, '#fff', INK, 4); ell(c, 126, -306, 6, 8, INK); ell(c, 128, -310, 2.5, 3, '#fff');
    path(c, 'M110 -322 L100 -332 M117 -326 L112 -338', null, INK, 4);
    path(c, 'M66 -262 C50 -220 96 -186 104 -140', null, 'rgba(255,255,255,.65)', 9);
    path(c, 'M-122 -42 C-116 -24 -84 -12 -56 -8', null, 'rgba(255,255,255,.6)', 9);
    foam(c, 0, -16, 156, 26);
  });

  Art.def('tiki', 360, 360, 180, 325, 1, function (c) {
    path(c, 'M-140 -44 L140 -44 L150 -8 L-150 -8 Z', '#b9793c', INK, 6);
    path(c, 'M-142 -26 L144 -26 M-90 -44 L-94 -8 M-30 -44 L-32 -8 M30 -44 L32 -8 M90 -44 L94 -8', null, '#7d4a1f', 4);
    path(c, 'M-92 -150 L92 -150 L92 -44 L-92 -44 Z', '#7a4a26', INK, 6);
    path(c, 'M-66 -128 L66 -128 L66 -78 L-66 -78 Z', '#ffcf6b', INK, 5);
    path(c, 'M-76 -84 L76 -84 L76 -68 L-76 -68 Z', '#e59a4c', INK, 5);
    ell(c, -34, -98, 10, 12, '#ff5a7a', INK, 4); ell(c, 6, -96, 12, 13, '#7ddc4a', INK, 4); ell(c, 40, -98, 9, 14, '#ffa21f', INK, 4);
    tube(c, 'M-112 -44 L-112 -170', 13, '#c98d50', INK, 5); tube(c, 'M112 -44 L112 -170', 13, '#c98d50', INK, 5);
    path(c, 'M0 -300 C-50 -240 -110 -190 -166 -160 L-146 -142 L-122 -154 L-100 -136 L-74 -150 L-48 -132 L-20 -148 L4 -132 L30 -148 L54 -132 L80 -150 L104 -136 L126 -154 L148 -142 L166 -160 C110 -190 50 -240 0 -300 Z', lin(c, 0, -300, 0, -130, ['#ffd976', '#d99a35']), INK, 6);
    path(c, 'M-24 -262 L-64 -190 M-4 -270 L-14 -184 M22 -262 L48 -190 M56 -226 L96 -180 M-60 -222 L-104 -176', null, '#a96f1d', 5);
    path(c, 'M-26 -70 h52 v44 q-26 20 -52 0 Z', '#2fb58c', INK, 5);
    ell(c, -11, -52, 7, 7, '#fff', INK, 3); ell(c, 11, -52, 7, 7, '#fff', INK, 3);
    path(c, 'M-15 -36 H15', null, '#fff', 7);
    foam(c, 0, -10, 158, 18);
  });

  Art.def('palm', 420, 460, 210, 420, 1, function (c) {
    ell(c, 0, -14, 188, 44, '#ffe1a0', INK, 6);
    ell(c, -10, -28, 142, 32, '#fff0c4');
    path(c, 'M-128 -34 C-116 -76 -78 -74 -64 -48 C-46 -86 2 -82 14 -44 Z', '#4cc367', INK, 5);
    tube(c, 'M22 -38 C36 -130 4 -210 44 -308', 26, '#b77a41', INK, 6);
    path(c, 'M12 -90 l32 -4 M8 -130 l32 -2 M6 -170 l31 0 M10 -212 l30 2 M20 -252 l29 4', null, '#7d4d22', 5);
    function frond(a, L, col) {
      c.save(); c.translate(44, -312); c.rotate(a);
      path(c, 'M0 0 C' + L * 0.3 + ' -54 ' + L * 0.8 + ' -42 ' + L + ' 26 C' + L * 0.84 + ' 6 ' + L * 0.76 + ' 12 ' + L * 0.7 + ' 24 C' + L * 0.6 + ' 0 ' + L * 0.5 + ' 6 ' + L * 0.44 + ' 20 C' + L * 0.32 + ' 0 ' + L * 0.2 + ' 6 0 0 Z', col, INK, 5);
      path(c, 'M8 -6 C' + L * 0.3 + ' -34 ' + L * 0.7 + ' -26 ' + L * 0.9 + ' 6', null, 'rgba(255,255,255,.35)', 5);
      c.restore();
    }
    frond(-2.5, 122, '#2f9f55'); frond(-0.75, 124, '#2f9f55'); frond(2.95, 150, '#3dbb63');
    frond(0.12, 148, '#3dbb63'); frond(2.35, 118, '#55d276'); frond(0.85, 116, '#55d276');
    ell(c, 30, -300, 14, 14, '#8a5427', INK, 5); ell(c, 56, -294, 14, 14, '#9d6433', INK, 5);
    tube(c, 'M-86 -40 L-74 -150', 7, '#fff', INK, 4);
    path(c, 'M-142 -128 C-134 -190 -30 -206 -10 -146 C-32 -156 -46 -152 -56 -142 C-72 -156 -88 -152 -98 -136 C-112 -146 -128 -142 -142 -128 Z', '#ff5a5a', INK, 5);
    path(c, 'M-98 -136 C-98 -160 -88 -178 -76 -183 C-62 -178 -56 -160 -56 -142 C-72 -156 -88 -152 -98 -136 Z', '#fff', INK, 4);
    foam(c, 0, -6, 196, 40);
  });

  Art.def('beachball', 150, 150, 75, 118, 1, function (c) {
    ell(c, 0, -46, 62, 62, '#fff', INK, 6);
    path(c, 'M0 -108 C-40 -90 -52 -30 -34 6 C-66 -14 -72 -76 -36 -96 Z', '#ff4d6d');
    path(c, 'M0 -108 C34 -90 40 -20 14 14 C50 8 68 -30 60 -62 C48 -92 24 -106 0 -108 Z', '#22b7e6');
    path(c, 'M0 -108 C-14 -70 -14 -30 -8 15 C-20 14 -28 10 -34 6 C-50 -30 -40 -86 0 -108 Z', '#ffd02e');
    ell(c, 0, -46, 62, 62, null, INK, 6);
    ell(c, -22, -78, 14, 9, 'rgba(255,255,255,.8)', null, 0, -0.6);
    foam(c, 0, 4, 62, 13);
  });

  /* ---------- Rubber Duckie scenery ---------- */
  Art.def('duck', 380, 380, 190, 345, 1, function (c) {
    var y = lin(c, 0, -320, 0, 0, ['#fff07a', '#ffd21f', '#ffb000']);
    path(c, 'M-120 -96 C-176 -110 -182 -160 -158 -176 C-140 -146 -112 -140 -74 -138 Z', '#ffd21f', INK, 7);
    path(c, 'M-140 -92 C-140 -150 -60 -150 -8 -146 C60 -140 146 -150 150 -84 C152 -20 80 2 0 2 C-90 2 -140 -22 -140 -92 Z', y, INK, 7);
    ell(c, 44, -214, 86, 80, y, INK, 7);
    path(c, 'M10 -290 C6 -318 34 -326 38 -302 C48 -324 74 -312 60 -288', '#ffe34d', INK, 6);
    path(c, 'M112 -208 C142 -220 182 -206 180 -190 C178 -176 142 -168 108 -178 Z', '#ff8a1f', INK, 6);
    path(c, 'M112 -190 C140 -188 160 -190 178 -190', null, INK, 5);
    path(c, 'M-92 -88 C-84 -132 10 -132 34 -84 C16 -44 -66 -36 -92 -88 Z', '#ffc21a', INK, 6);
    path(c, 'M-66 -84 C-46 -62 -16 -60 6 -78', null, '#e79600', 6);
    path(c, 'M-20 -240 L132 -240 L128 -214 C124 -194 92 -194 84 -218 L78 -226 L68 -218 C62 -188 18 -188 10 -222 Z', '#16203a', INK, 5);
    path(c, 'M22 -230 L46 -230 L30 -206 Z M92 -230 L110 -230 L100 -210 Z', 'rgba(140,220,255,.85)');
    path(c, 'M4 -268 C14 -282 28 -286 40 -286', null, 'rgba(255,255,255,.85)', 11);
    path(c, 'M-122 -92 C-122 -110 -108 -120 -96 -124', null, 'rgba(255,255,255,.7)', 10);
    foam(c, 4, -8, 146, 24);
  });

  Art.def('donut', 220, 220, 110, 180, 1, function (c) {
    c.save(); c.translate(0, -78);
    ell(c, 0, 0, 92, 92, '#e5a55c', INK, 7);
    c.beginPath();
    for (var i = 0; i <= 60; i++) {
      var a = i / 60 * TAU, r = 80 + Math.sin(a * 7) * 6 + Math.sin(a * 3 + 1) * 3;
      c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.fillStyle = lin(c, 0, -80, 0, 80, ['#ff9ad0', '#ff63b0']); c.fill();
    c.strokeStyle = '#d93f8d'; c.lineWidth = 4; c.stroke();
    ell(c, 0, 0, 32, 32, '#b97a37', INK, 6);
    ell(c, 0, 3, 24, 23, '#2b7fc4');
    var cols = ['#fff', '#ffe14a', '#4de0ff', '#7dff8a', '#a96bff'];
    for (i = 0; i < 20; i++) {
      var an = i / 20 * TAU + hash(i) * 0.2, rr = 45 + hash(i + 40) * 26;
      c.save(); c.translate(Math.cos(an) * rr, Math.sin(an) * rr); c.rotate(hash(i + 9) * 6);
      tube(c, 'M-5 0 L5 0', 5.5, cols[i % 5]); c.restore();
    }
    path(c, 'M-62 -34 C-54 -52 -42 -62 -26 -68', null, 'rgba(255,255,255,.8)', 9);
    c.restore();
    foam(c, 0, 0, 84, 16);
  });

  Art.def('pier', 420, 300, 210, 262, 1, function (c) {
    [-160, -70, 20, 110, 170].forEach(function (x) { tube(c, 'M' + x + ' -100 L' + x + ' 2', 17, '#8a5a30', INK, 5); });
    path(c, 'M-190 -112 L190 -112 L190 -84 L-190 -84 Z', '#cf9455', INK, 6);
    path(c, 'M-140 -112 V-84 M-90 -112 V-84 M-40 -112 V-84 M10 -112 V-84 M60 -112 V-84 M110 -112 V-84 M160 -112 V-84', null, '#8a5a30', 4);
    path(c, 'M-124 -200 L26 -200 L26 -112 L-124 -112 Z', '#fff4dc', INK, 6);
    path(c, 'M-140 -200 L-116 -238 L18 -238 L42 -200 Z', '#fff', INK, 6);
    for (var i = 0; i < 3; i++) path(c, 'M' + (-114 + i * 52) + ' -200 l' + (10 - i * 3) + ' -38 l24 0 l' + (-6 - i) + ' 38 Z', '#ff5a5a');
    path(c, 'M-140 -200 L-116 -238 L18 -238 L42 -200 Z', null, INK, 6);
    path(c, 'M-104 -180 L-20 -180 L-20 -142 L-104 -142 Z', '#58c9f3', INK, 5);
    path(c, 'M-8 -176 h22 v64 h-22 Z', '#2f80c4', INK, 5);
    tube(c, 'M150 -112 L150 -206', 9, '#fff', INK, 5);
    path(c, 'M154 -206 L196 -190 L154 -172 Z', '#ffd02e', INK, 5);
    ell(c, 92, -128, 17, 17, '#fff', INK, 4); ell(c, 92, -128, 8, 8, '#cf9455', INK, 4);
    path(c, 'M80 -140 L86 -134 M104 -140 L98 -134 M80 -116 L86 -122 M104 -116 L98 -122', null, '#ff4d4d', 6);
    [-160, -70, 20, 110, 170].forEach(function (x) { foam(c, x, 0, 16, 5); });
  });

  Art.def('lighthouse', 260, 480, 130, 440, 1, function (c) {
    path(c, 'M-104 0 C-108 -52 -52 -62 0 -60 C56 -62 108 -50 104 0 Z', '#8d9bb5', INK, 6);
    path(c, 'M-70 -30 L-40 -44 M20 -40 L60 -30', null, '#c3cde0', 7);
    path(c, 'M-52 -52 L-34 -310 L34 -310 L52 -52 Z', '#fff', INK, 7);
    path(c, 'M-48 -112 L-43.5 -176 L43.5 -176 L48 -112 Z M-39 -240 L-35 -300 L35 -300 L39 -240 Z', '#ff4d5e');
    path(c, 'M-52 -52 L-34 -310 L34 -310 L52 -52 Z', null, INK, 7);
    path(c, 'M-50 -326 L50 -326 L44 -306 L-44 -306 Z', '#25324f', INK, 5);
    path(c, 'M-28 -376 L28 -376 L28 -326 L-28 -326 Z', '#ffe98a', INK, 6);
    ell(c, 0, -350, 13, 15, '#fff');
    path(c, 'M-40 -376 L0 -418 L40 -376 Z', '#ff4d5e', INK, 6);
    path(c, 'M-14 -52 v-34 q14 -18 28 0 v34 Z', '#25324f', INK, 4);
    foam(c, 0, 0, 112, 16);
  });

  Art.def('sailboat', 280, 340, 140, 308, 1, function (c) {
    tube(c, 'M-4 -52 L-4 -288', 8, '#fff', INK, 5);
    path(c, 'M8 -280 C74 -214 104 -140 112 -74 L8 -74 Z', '#fff', INK, 6);
    path(c, 'M8 -190 L84 -154 L96 -124 L8 -124 Z', '#38c6f4');
    path(c, 'M8 -280 C74 -214 104 -140 112 -74 L8 -74 Z', null, INK, 6);
    path(c, 'M-16 -250 C-58 -190 -84 -130 -92 -78 L-16 -78 Z', '#ffd02e', INK, 6);
    path(c, 'M-122 -56 L126 -56 C116 -14 86 0 52 2 L-62 2 C-96 0 -114 -22 -122 -56 Z', '#ff5a5a', INK, 7);
    path(c, 'M-116 -36 L120 -36', null, '#fff', 8);
    foam(c, 0, -2, 104, 13);
  });

  /* ---------- Shark-Nado scenery ---------- */
  Art.def('boulder', 260, 210, 130, 172, 1, function (c) {
    path(c, 'M-104 0 C-122 -58 -84 -120 -30 -138 C24 -156 78 -126 96 -78 C110 -44 112 -18 104 0 Z', lin(c, 0, -150, 0, 0, ['#aab3c9', '#6f7a98']), INK, 7);
    path(c, 'M-30 -138 C-44 -96 -30 -66 -56 -34 M40 -132 C34 -100 60 -76 52 -44', null, '#566082', 6);
    path(c, 'M-80 -90 C-70 -108 -56 -118 -42 -124', null, 'rgba(255,255,255,.7)', 9);
    path(c, 'M-38 -140 C-10 -160 44 -152 66 -124 C46 -116 34 -126 18 -118 C2 -110 -22 -122 -38 -140 Z', '#54c26a', INK, 5);
    ell(c, -22, -78, 15, 17, '#fff', INK, 4); ell(c, 22, -78, 15, 17, '#fff', INK, 4);
    ell(c, -18, -74, 6, 8, INK); ell(c, 18, -74, 6, 8, INK);
    path(c, 'M-20 -44 Q0 -30 20 -44', null, INK, 6);
    foam(c, 0, 0, 114, 20);
  });

  Art.def('pines', 420, 460, 210, 420, 1, function (c) {
    path(c, 'M-184 0 C-196 -66 -120 -100 -50 -106 C40 -118 176 -84 184 0 Z', lin(c, 0, -110, 0, 0, ['#a68a74', '#6d5749']), INK, 7);
    path(c, 'M-150 -46 L-112 -58 L-96 -30 M20 -72 L50 -44 L104 -56', null, '#4d3b31', 6);
    path(c, 'M-160 -70 C-110 -122 90 -128 156 -70 C110 -84 60 -72 20 -82 C-40 -74 -100 -90 -160 -70 Z', '#5fcf72', INK, 5);
    function tree(x, y, s, a, b) {
      c.save(); c.translate(x, y); c.scale(s, s);
      tube(c, 'M0 0 L0 -40', 18, '#8a5a34', INK, 6);
      path(c, 'M-66 -30 Q0 -14 66 -30 L34 -86 L-34 -86 Z', a, INK, 6);
      path(c, 'M-54 -78 Q0 -62 54 -78 L26 -134 L-26 -134 Z', b, INK, 6);
      path(c, 'M-40 -126 Q0 -112 40 -126 L0 -198 Z', a, INK, 6);
      path(c, 'M-14 -148 L-2 -172 M-28 -96 L-16 -118', null, 'rgba(255,255,255,.45)', 7);
      c.restore();
    }
    tree(-92, -86, 1.0, '#1d8a5c', '#249a68'); tree(84, -84, 1.15, '#1d8a5c', '#249a68'); tree(-2, -90, 1.5, '#27a870', '#30ba7e');
    foam(c, 0, 0, 192, 24);
  });

  Art.def('falls', 460, 480, 230, 445, 4, function (c, f) {
    path(c, 'M-210 0 L-196 -300 C-170 -380 -90 -400 -58 -396 L70 -400 C130 -398 190 -360 200 -290 L212 0 Z', lin(c, 0, -400, 0, 0, ['#a68a74', '#64503f']), INK, 8);
    path(c, 'M-176 -270 L-130 -250 L-120 -180 M-180 -130 L-128 -110 M170 -250 L124 -220 L128 -150 M176 -110 L130 -80', null, '#4a3a2e', 7);
    path(c, 'M-80 -396 C-84 -300 -92 -150 -98 0 L98 0 C92 -150 84 -300 80 -398 Z', lin(c, 0, -400, 0, 0, ['#d6fff6', '#62e3cf', '#c8fff5']), INK, 6);
    c.setLineDash([54, 46]); c.lineDashOffset = -f * 25;
    path(c, 'M-52 -390 L-62 0 M-16 -392 L-20 0 M24 -392 L28 0 M56 -390 L66 0', null, 'rgba(255,255,255,.9)', 11);
    c.setLineDash([]);
    path(c, 'M-214 -298 C-200 -380 -120 -424 -60 -404 C-90 -386 -110 -340 -140 -344 C-160 -346 -176 -300 -214 -298 Z M216 -290 C206 -372 130 -424 62 -406 C96 -384 116 -340 146 -340 C168 -342 180 -296 216 -290 Z', '#4fc56b', INK, 6);
    for (var i = 0; i < 9; i++) ell(c, -108 + i * 27, -6 - ((i + f) % 2) * 11, 24, 22, '#fff');
  });

  Art.def('nado', 380, 560, 190, 520, 8, function (c, f) {
    var p = f / 8 * TAU, i;
    for (i = 0; i < 9; i++) {
      var y = -34 - i * 50, r = 34 + i * 15.5, x = Math.sin(p + i * 0.7) * (6 + i * 2.2);
      ell(c, x, y, r, r * 0.3, i % 2 ? '#a9dfe6' : '#d5f5f4', INK, 5);
      c.beginPath(); c.ellipse(x, y, r * 0.72, r * 0.18, 0, p + i, p + i + 3.2); c.strokeStyle = '#fff'; c.lineWidth = 7; c.stroke();
    }
    for (i = 0; i < 4; i++) {
      var a = p + i * TAU / 4, h = -130 - i * 92, R = 78 + i * 22;
      c.save(); c.translate(Math.cos(a) * R, h + Math.sin(a) * 18); c.rotate(Math.sin(a) * 0.5 - 0.2);
      if (Math.sin(a) < 0) { c.globalAlpha = 0.55; }
      c.scale(Math.cos(a + 1.5) > 0 ? 1 : -1, 1);
      path(c, 'M-44 2 C-30 -26 18 -30 42 -4 C28 18 -22 22 -44 2 Z', '#5ab3ea', INK, 5);
      path(c, 'M-42 2 L-66 -18 L-60 4 L-66 22 Z', '#5ab3ea', INK, 5);
      path(c, 'M-8 -22 L-4 -42 L14 -22 Z', '#4498d2', INK, 5);
      ell(c, 20, -8, 9, 9, '#fff', INK, 3); ell(c, 22, -7, 3.5, 4, INK);
      path(c, 'M12 8 Q24 12 34 3', null, INK, 4);
      c.restore();
    }
    foam(c, 0, -14, 62, 14); ell(c, 0, -10, 46, 12, 'rgba(255,255,255,.8)');
  });

  Art.def('log', 240, 110, 120, 80, 1, function (c) {
    tube(c, 'M-78 -28 L78 -28', 44, '#a9713d', INK, 6);
    path(c, 'M-70 -40 H40 M-50 -26 H60 M-76 -14 H20', null, '#7b4c22', 5);
    ell(c, 80, -28, 17, 22, '#f0c083', INK, 5); ell(c, 80, -28, 8, 11, null, '#a9713d', 4);
    tube(c, 'M-20 -46 L-8 -66', 11, '#a9713d', INK, 5);
    ell(c, -2, -70, 13, 8, '#57c86f', INK, 4);
    foam(c, 0, -8, 108, 11);
  });

  /* ---------- Neon Disco scenery ---------- */
  Art.def('disco', 260, 280, 130, 226, 8, function (c, f) {
    ell(c, 0, -106, 126, 126, rad(c, 0, -106, 126, ['rgba(190,150,255,.55)', 'rgba(255,90,220,.18)', 'rgba(255,90,220,0)']));
    path(c, 'M-60 0 C-60 -30 60 -30 60 0 C40 14 -40 14 -60 0 Z', '#ff3fd0', '#fff', 5);
    c.save(); c.beginPath(); c.arc(0, -106, 78, 0, TAU); c.clip();
    ell(c, 0, -106, 80, 80, '#4a3d8f');
    var cols = ['#ff5fd2', '#6ff2ff', '#ffe95a', '#b38bff', '#ffffff', '#6a5acd', '#3d6bff', '#8affc1'];
    for (var r = -5; r < 5; r++) {
      var y0 = r / 5, y1 = (r + 1) / 5;
      for (var k = 0; k < 9; k++) {
        var a0 = -Math.PI / 2 + (k + (f / 8)) * Math.PI / 8 - Math.PI / 8, a1 = a0 + Math.PI / 8;
        var w = Math.sqrt(Math.max(0, 1 - Math.pow((y0 + y1) / 2, 2)));
        var x0 = Math.sin(clamp(a0, -1.57, 1.57)) * w * 78, x1 = Math.sin(clamp(a1, -1.57, 1.57)) * w * 78;
        c.fillStyle = cols[Math.floor(hash(r * 17 + k * 3 + f * 5) * 8)];
        c.globalAlpha = 0.55 + 0.45 * hash(r * 7 + k * 11 + f);
        c.fillRect(x0 + 1, -106 + y0 * 78 + 1, x1 - x0 - 2, 13.6);
      }
    }
    c.globalAlpha = 1;
    ell(c, 0, -106, 80, 80, rad(c, 0, -106, 80, ['rgba(255,255,255,.35)', 'rgba(20,10,60,0)', 'rgba(20,10,60,.55)'], -24, -28));
    c.restore();
    ell(c, 0, -106, 78, 78, null, '#fff', 5);
    star(c, -30 + (f % 4) * 9, -142 + (f % 3) * 6, 26, 0.18, 4, '#fff');
    foam(c, 0, 4, 66, 13, '#ff9bea');
  });

  function glowLine(c, d, col, w) {
    path(c, d, null, col.replace('1)', '.22)'), w * 4.2);
    path(c, d, null, col.replace('1)', '.4)'), w * 2.3);
    path(c, d, null, col, w); path(c, d, null, 'rgba(255,255,255,.85)', w * 0.36);
  }
  Art.def('neonpalm', 380, 420, 190, 380, 1, function (c) {
    ell(c, 0, -10, 150, 30, '#22104f', '#7b4dff', 6);
    glowLine(c, 'M6 -26 C34 -130 -20 -190 18 -280', 'rgba(255,140,60,1)', 11);
    [['M18 -282 C70 -340 130 -320 150 -262', 0], ['M18 -282 C-30 -346 -100 -328 -128 -262', 0], ['M18 -282 C80 -290 118 -240 118 -196', 1], ['M18 -282 C-50 -290 -92 -240 -88 -190', 1], ['M18 -282 C20 -330 40 -350 66 -362', 0]].forEach(function (a) {
      glowLine(c, a[0], a[1] ? 'rgba(60,255,210,1)' : 'rgba(70,255,120,1)', 10);
    });
    ell(c, 6, -268, 11, 11, '#ff4fd8', '#fff', 3); ell(c, 32, -266, 11, 11, '#ff4fd8', '#fff', 3);
    foam(c, 0, -4, 156, 26, '#8d6bff');
  });

  Art.def('speaker', 280, 400, 140, 362, 4, function (c, f) {
    var b = [0, 5, 8, 3][f];
    path(c, 'M-104 -34 H104 V-4 H-104 Z', '#2a1262', '#ff4fd8', 6);
    path(c, 'M-88 -336 H88 V-34 H-88 Z', lin(c, 0, -336, 0, 0, ['#3c1f86', '#1a0b47']), '#4df3ff', 7);
    ell(c, 0, -270, 42, 42, '#0d0530', '#ffe14a', 7); ell(c, 0, -270, 18 + b * 0.6, 18 + b * 0.6, '#ffe14a');
    ell(c, 0, -132, 72, 72, '#0d0530', '#ff4fd8', 8); ell(c, 0, -132, 48 + b, 48 + b, '#31167a', '#4df3ff', 5);
    ell(c, 0, -132, 20 + b, 20 + b, '#ff4fd8', '#fff', 4);
    ell(c, 0, -132, 86 + b * 2, 86 + b * 2, null, 'rgba(255,79,216,.35)', 5);
    foam(c, 0, -2, 112, 14, '#4df3ff');
  });

  Art.def('jelly', 240, 300, 120, 260, 4, function (c, f) {
    var s = Math.sin(f / 4 * TAU) * 8;
    ell(c, 0, -150, 118, 116, rad(c, 0, -150, 118, ['rgba(80,240,255,.5)', 'rgba(80,240,255,0)']));
    ['rgba(255,110,230,1)', 'rgba(130,120,255,1)', 'rgba(80,255,230,1)', 'rgba(255,110,230,1)'].forEach(function (col, i) {
      var x = -48 + i * 32;
      glowLine(c, 'M' + x + ' -120 C' + (x + s) + ' -90 ' + (x - s) + ' -56 ' + (x + s * 1.3) + ' -14', col, 6);
    });
    path(c, 'M-80 -116 C-88 -226 88 -226 80 -116 C62 -100 48 -124 28 -110 C10 -100 -6 -122 -28 -110 C-46 -98 -62 -120 -80 -116 Z', 'rgba(90,220,255,.82)', '#fff', 6);
    ell(c, -26, -150, 12, 15, '#fff', '#241055', 4); ell(c, 26, -150, 12, 15, '#fff', '#241055', 4);
    ell(c, -24, -147, 5, 7, '#241055'); ell(c, 28, -147, 5, 7, '#241055');
    path(c, 'M-10 -130 Q0 -121 10 -130', null, '#241055', 5);
    path(c, 'M-56 -166 C-50 -184 -36 -192 -22 -196', null, 'rgba(255,255,255,.9)', 9);
  });

  /* ---------- shared ---------- */
  [['buoyA', '#ff4d5e', '#fff'], ['buoyB', '#ffd02e', '#fff'], ['buoyC', '#ff7ab8', '#fff'], ['buoyD', '#2fc4ff', '#fff'], ['buoyE', '#ff8a2b', '#fff8d8']].forEach(function (b) {
    Art.def(b[0], 110, 140, 55, 112, 1, function (c) {
      path(c, 'M-34 -22 C-34 -74 -16 -92 0 -92 C16 -92 34 -74 34 -22 C34 6 -34 6 -34 -22 Z', b[1], INK, 6);
      path(c, 'M-32 -46 C-14 -36 14 -36 32 -46 L34 -26 C16 -14 -16 -14 -34 -26 Z', b[2]);
      path(c, 'M-34 -22 C-34 -74 -16 -92 0 -92 C16 -92 34 -74 34 -22 C34 6 -34 6 -34 -22 Z', null, INK, 6);
      ell(c, 0, -96, 8, 8, '#fff', INK, 5);
      path(c, 'M-18 -56 C-16 -68 -12 -74 -6 -78', null, 'rgba(255,255,255,.85)', 7);
      foam(c, 0, -6, 38, 9);
    });
  });
  [['buoyN1', '#ff3fd0', '255,63,208'], ['buoyN2', '#3ff0ff', '63,240,255']].forEach(function (b) {
    Art.def(b[0], 170, 190, 85, 140, 1, function (c) {
      ell(c, 0, -46, 82, 88, rad(c, 0, -46, 84, ['rgba(' + b[2] + ',.6)', 'rgba(' + b[2] + ',0)']));
      path(c, 'M-32 -20 C-32 -72 -16 -90 0 -90 C16 -90 32 -72 32 -20 C32 6 -32 6 -32 -20 Z', '#1b0c4a', b[1], 8);
      path(c, 'M-24 -50 H24 M-28 -30 H28', null, '#fff', 6);
      foam(c, 0, -4, 38, 9, b[1]);
    });
  });
  [['arrow', '#ffd02e', INK, INK], ['arrowN', '#1b0c4a', '#ffe14a', '#ff3fd0']].forEach(function (b) {
    Art.def(b[0], 240, 210, 120, 180, 1, function (c) {
      tube(c, 'M-58 0 L-58 -70', 13, '#f2f5fb', INK, 5); tube(c, 'M58 0 L58 -70', 13, '#f2f5fb', INK, 5);
      path(c, 'M-92 -164 H92 Q106 -164 106 -150 V-64 Q106 -50 92 -50 H-92 Q-106 -50 -106 -64 V-150 Q-106 -164 -92 -164 Z', b[1], b[3], 8);
      path(c, 'M-66 -140 L-30 -107 L-66 -74 M-16 -140 L20 -107 L-16 -74 M34 -140 L70 -107 L34 -74', null, b[2], 15);
      foam(c, -58, 0, 18, 5); foam(c, 58, 0, 18, 5);
    });
  });
  Art.def('cloud', 420, 190, 210, 150, 1, function (c) {
    c.fillStyle = '#cfeeff';
    [[-120, -34, 58], [-50, -66, 74], [40, -72, 80], [120, -40, 62]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1] + 8, p[2] * 0.86, 0, TAU); c.fill(); });
    c.fillStyle = '#fff';
    [[-122, -40, 50], [-52, -74, 66], [38, -78, 70], [120, -46, 54]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], p[2] * 0.86, 0, TAU); c.fill(); });
    c.beginPath(); c.roundRect(-172, -52, 344, 54, 27); c.fill();
  });

  /* =====================================================================
   * Skies. V = { w, h, hx, hy, foc, yaw, t }
   * ===================================================================== */
  function wrap(a) { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; }
  function ridge(c, V, col, base, amp, fr, ph) {
    c.fillStyle = col; c.beginPath(); c.moveTo(-40, V.hy + 2);
    for (var x = -40; x <= V.w + 40; x += Math.max(8, V.w / 60)) {
      var a = V.yaw + Math.atan((x - V.hx) / V.foc);
      var h = base + amp * (Math.sin(a * fr + ph) * 0.5 + Math.sin(a * (fr * 2 + 1) + ph * 2) * 0.3 + Math.sin(a * (fr * 5 + 2) + ph) * 0.12);
      c.lineTo(x, V.hy - Math.max(0, h) * V.h);
    }
    c.lineTo(V.w + 40, V.hy + 2); c.closePath(); c.fill();
  }
  function atAngle(V, a, pad) {
    var d = wrap(a - V.yaw);
    if (Math.abs(d) > 1.35) return null;
    var x = V.hx + Math.tan(d) * V.foc;
    return x < -pad || x > V.w + pad ? null : x;
  }
  function clouds(c, V, n, alpha) {
    c.globalAlpha = alpha;
    for (var i = 0; i < n; i++) {
      var s = (0.5 + hash(i + 3) * 0.8) * V.h / 1000, x = atAngle(V, i / n * TAU + V.t * 0.004 * (1 + hash(i)), 300 * s);
      if (x !== null) Art.draw(c, 'cloud', 0, x, V.hy * (0.28 + hash(i + 8) * 0.5), s, i % 2);
    }
    c.globalAlpha = 1;
  }
  function sun(c, V, az, alt, r, core, halo) {
    var x = atAngle(V, az, r * 4);
    if (x === null) return;
    var y = V.hy - alt * V.h, R = r * V.h;
    c.fillStyle = rad(c, x, y, R * 4, [halo, 'rgba(255,255,255,0)']);
    c.fillRect(x - R * 4, y - R * 4, R * 8, R * 8);
    c.save(); c.translate(x, y); c.rotate(V.t * 0.06); c.fillStyle = core; c.globalAlpha = 0.5;
    for (var i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(R * 1.2, -R * 0.12); c.lineTo(R * 1.75, 0); c.lineTo(R * 1.2, R * 0.12); c.fill(); }
    c.globalAlpha = 1; c.restore();
    ell(c, x, y, R, R, core);
  }

  var THEMES = {
    lagoon: {
      sky: ['#1fa2ee', '#7fd8fb', '#fff3cf'], haze: '#eafbe6',
      deep: ['#7fe9e2', '#22bfd4', '#0c93bf'], lane: ['#b4fbea', '#4fe6dc', '#20c9d2'], inner: 'rgba(255,255,255,.10)',
      caustic: '255,255,255', shade: '0,110,160', foam: '#ffffff', rope: '#fff6d6',
      buoys: ['buoyA', 'buoyC'], sunAz: -0.9, glint: '255,248,205', glow: false, arrow: 'arrow',
      back: function (c, V) {
        sun(c, V, -0.9, 0.2, 0.052, '#fff6bf', 'rgba(255,240,170,.85)');
        clouds(c, V, 9, 0.95);
        ridge(c, V, '#8fd6cf', 0.03, 0.05, 3, 1); ridge(c, V, '#4fbf94', 0.008, 0.045, 4, 2.4); ridge(c, V, '#ffe7ac', 0.004, 0.012, 5, 2.4);
      }
    },
    harbor: {
      sky: ['#2f7df0', '#8cc9ff', '#eaf7ff'], haze: '#e2f3ff',
      deep: ['#8fd3ff', '#2b8fe6', '#1564c0'], lane: ['#bfeaff', '#55bdf8', '#2a97ec'], inner: 'rgba(255,255,255,.10)',
      caustic: '235,250,255', shade: '10,60,150', foam: '#ffffff', rope: '#ffe9a3',
      buoys: ['buoyB', 'buoyD'], sunAz: 1.2, glint: '255,255,255', glow: false, arrow: 'arrow',
      back: function (c, V) {
        sun(c, V, 1.2, 0.24, 0.045, '#fffbe0', 'rgba(255,250,215,.8)');
        clouds(c, V, 11, 0.95);
        ridge(c, V, '#a9d0f0', 0.03, 0.03, 4, 0.6);
        var cols = ['#ff8b7a', '#ffd36b', '#7fd6c2', '#fff1dc', '#f7a8c9', '#8fb7ff'];
        for (var i = 0; i < 90; i++) {
          if (hash(i * 3) < 0.35) continue;
          var a = i / 90 * TAU, x = atAngle(V, a, 90);
          if (x === null) continue;
          var w = V.foc * TAU / 90 * 0.96 / Math.pow(Math.cos(wrap(a - V.yaw)), 2), h = (0.03 + hash(i + 50) * 0.045) * V.h;
          c.fillStyle = cols[Math.floor(hash(i + 7) * 6)]; c.fillRect(x - w / 2, V.hy - h, w, h + 1);
          c.fillStyle = '#c4524f'; c.beginPath(); c.moveTo(x - w * 0.56, V.hy - h); c.lineTo(x, V.hy - h - w * 0.32); c.lineTo(x + w * 0.56, V.hy - h); c.fill();
          c.fillStyle = 'rgba(40,80,140,.55)';
          for (var k = 0; k < 3; k++) c.fillRect(x - w * 0.34 + k * w * 0.26, V.hy - h * 0.72, w * 0.14, h * 0.26);
        }
      }
    },
    rapids: {
      sky: ['#3a8fb7', '#9fdcd0', '#fbf0c8'], haze: '#dcf5e2',
      deep: ['#83e0bd', '#1fa57f', '#0b7664'], lane: ['#c2ffe3', '#4fdcae', '#1fbf93'], inner: 'rgba(255,255,255,.12)',
      caustic: '240,255,248', shade: '0,80,70', foam: '#ffffff', rope: '#ffe2b0',
      buoys: ['buoyE', 'buoyB'], sunAz: 2.2, glint: '255,250,210', glow: false, arrow: 'arrow',
      back: function (c, V) {
        sun(c, V, 2.2, 0.22, 0.045, '#fff3c0', 'rgba(255,238,170,.8)');
        clouds(c, V, 8, 0.85);
        ridge(c, V, '#93b9b4', 0.12, 0.09, 3, 0.4); ridge(c, V, '#5b9b83', 0.065, 0.06, 5, 1.9); ridge(c, V, '#2f7a5c', 0.028, 0.034, 11, 0.2);
      }
    },
    disco: {
      sky: ['#07031f', '#2a0f63', '#b0338f'], haze: '#7b2c8f',
      deep: ['#46208a', '#170d54', '#0a0632'], lane: ['#7a3fd0', '#2b2f9e', '#1a1c70'], inner: 'rgba(77,243,255,.10)',
      caustic: '70,245,255', shade: '255,60,210', foam: '#7ff8ff', rope: '#ff3fd0',
      buoys: ['buoyN1', 'buoyN2'], sunAz: 0.3, glint: '255,190,250', glow: true, arrow: 'arrowN',
      back: function (c, V) {
        c.fillStyle = '#fff';
        for (var i = 0; i < 130; i++) {
          var x = atAngle(V, hash(i) * TAU, 4);
          if (x === null) continue;
          c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(V.t * (0.6 + hash(i + 2)) + i));
          var r = (0.7 + hash(i + 5) * 1.5) * V.h / 700;
          c.beginPath(); c.arc(x, V.hy * hash(i + 20) * 0.92, r, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
        var mx = atAngle(V, 0.3, V.h * 0.3);
        if (mx !== null) {
          var my = V.hy * 0.42, R = V.h * 0.075;
          c.fillStyle = rad(c, mx, my, R * 3.4, ['rgba(255,170,250,.6)', 'rgba(255,120,240,0)']); c.fillRect(mx - R * 3.4, my - R * 3.4, R * 6.8, R * 6.8);
          ell(c, mx, my, R, R, '#fff0ff'); ell(c, mx - R * 0.3, my - R * 0.2, R * 0.2, R * 0.2, '#f1cdf5'); ell(c, mx + R * 0.35, my + R * 0.25, R * 0.28, R * 0.26, '#f1cdf5'); ell(c, mx + R * 0.2, my - R * 0.45, R * 0.12, R * 0.12, '#f1cdf5');
        }
        /* sweeping club beams */
        c.globalCompositeOperation = 'lighter';
        ['80,240,255', '255,70,210', '255,225,80', '120,110,255'].forEach(function (col, k) {
          for (var j = 0; j < 2; j++) {
            var bx = atAngle(V, k * 0.8 + j * Math.PI + 0.4, V.w); if (bx === null) continue;
            var sw = Math.sin(V.t * 0.7 + k * 1.7 + j) * 0.7, L = V.hy * 1.3;
            var g = c.createLinearGradient(bx, V.hy, bx + Math.sin(sw) * L, V.hy - Math.cos(sw) * L);
            g.addColorStop(0, 'rgba(' + col + ',.42)'); g.addColorStop(1, 'rgba(' + col + ',0)');
            c.fillStyle = g; c.beginPath(); c.moveTo(bx - 3, V.hy); c.lineTo(bx + Math.sin(sw - 0.07) * L, V.hy - Math.cos(sw - 0.07) * L); c.lineTo(bx + Math.sin(sw + 0.07) * L, V.hy - Math.cos(sw + 0.07) * L); c.lineTo(bx + 3, V.hy); c.fill();
          }
        });
        c.globalCompositeOperation = 'source-over';
        var neon = ['#ff4fd8', '#4df3ff', '#ffe14a', '#8d6bff'];
        for (i = 0; i < 110; i++) {
          var a = i / 110 * TAU, bx2 = atAngle(V, a, 80);
          if (bx2 === null) continue;
          var w = V.foc * TAU / 110 * 1.02 / Math.pow(Math.cos(wrap(a - V.yaw)), 2), h = (0.03 + Math.pow(hash(i + 31), 2) * 0.13) * V.h;
          c.fillStyle = i % 2 ? '#1c0b4d' : '#150838'; c.fillRect(bx2 - w / 2, V.hy - h, w, h + 1);
          c.fillStyle = neon[i % 4]; c.fillRect(bx2 - w / 2, V.hy - h, w, Math.max(1.5, V.h * 0.003));
          c.globalAlpha = 0.75;
          for (var q = 0; q < 5; q++) if (hash(i * 5 + q + Math.floor(V.t * 0.5 + hash(i) * 4)) > 0.45) c.fillRect(bx2 - w * 0.3 + (q % 2) * w * 0.34, V.hy - h * (0.85 - q * 0.15), w * 0.2, h * 0.07);
          c.globalAlpha = 1;
        }
      }
    }
  };

  /* =====================================================================
   * Circuits. pts: [x, y, halfWidth]. s-positions below are lap fractions,
   * lateral positions are -1..1 across the drivable width.
   * ===================================================================== */
  var LIST = [
    {
      id: 'flamingo', name: 'Flamingo Fiesta Lagoon', tag: 'Sunny, breezy, extremely pink', level: 'Easy breezy',
      theme: 'lagoon', color: '#ff5fa8', seed: 11, flow: 0, pad: 'chevron',
      pts: [[0, 0, 17], [90, -6, 17], [180, 6, 17], [262, 58, 18], [282, 150, 19], [214, 214, 18], [116, 204, 17], [30, 226, 17], [-44, 292, 18], [-146, 296, 19], [-214, 226, 18], [-204, 128, 17], [-150, 46, 17], [-76, 6, 17]],
      ramps: [0.13, 0.6], pads: [[0.06, 0], [0.3, 0.45], [0.47, -0.4], [0.74, 0], [0.92, 0.4]],
      melons: [[0.1, 5], [0.27, 6], [0.44, 5], [0.68, 6], [0.87, 5]],
      bumpers: [['flamingo', 0.2, -0.1, 5.5], ['beachball', 0.38, 0.4, 3.4], ['beachball', 0.4, -0.35, 3.4], ['flamingo', 0.55, 0.25, 5.5], ['beachball', 0.8, 0.1, 3.4]],
      sharks: [0.16, 0.35, 0.52, 0.78], whirl: [], gates: [],
      scenery: [['flamingo', 15, 0.3], ['palm', 19, 0.36], ['tiki', 14, 0.22], ['beachball', 5, 0.12]]
    },
    {
      id: 'duckie', name: 'Rubber Duckie Harbor', tag: 'Cool ducks. Frosted donuts. Mild quacking.', level: 'Quack-tical',
      theme: 'harbor', color: '#ffc21a', seed: 23, flow: 0, pad: 'bubble',
      pts: [[0, 0, 17], [100, 0, 17], [200, -4, 17], [292, 26, 17], [330, 106, 18], [286, 184, 17], [190, 196, 16], [118, 244, 16], [132, 330, 17], [118, 420, 17], [28, 446, 17], [-46, 392, 16], [-52, 296, 16], [-62, 204, 16], [-148, 168, 17], [-196, 92, 18], [-160, 20, 17], [-84, 0, 17]],
      ramps: [0.09, 0.47, 0.72], pads: [[0.04, -0.4], [0.2, 0.3], [0.37, 0], [0.6, -0.3], [0.68, 0.35], [0.94, 0]],
      melons: [[0.14, 5], [0.32, 5], [0.52, 6], [0.77, 5], [0.9, 4]],
      bumpers: [['duck', 0.17, 0.2, 5.5], ['donut', 0.27, -0.4, 3.8], ['donut', 0.29, 0.35, 3.8], ['duck', 0.42, -0.2, 5.5], ['donut', 0.56, 0.1, 3.8], ['duck', 0.65, 0.05, 5.5], ['donut', 0.82, -0.3, 3.8], ['donut', 0.84, 0.35, 3.8]],
      sharks: [0.12, 0.34, 0.5, 0.63, 0.87], whirl: [], gates: [],
      scenery: [['duck', 17, 0.34], ['donut', 8, 0.2], ['pier', 13, 0.22], ['lighthouse', 26, 0.09], ['sailboat', 14, 0.15]]
    },
    {
      id: 'sharknado', name: 'Shark-Nado Rapids', tag: 'Whirly water and way too many baby sharks', level: 'Wild ride',
      theme: 'rapids', color: '#1fbf93', seed: 37, flow: 5, pad: 'chevron',
      pts: [[0, 0, 17], [96, 2, 17], [186, 22, 17], [226, 100, 17], [296, 152, 17], [386, 136, 17], [458, 184, 18], [452, 278, 17], [376, 322, 17], [284, 296, 16], [200, 262, 16], [116, 300, 17], [58, 372, 17], [-36, 382, 18], [-98, 312, 17], [-70, 222, 16], [-112, 142, 17], [-150, 62, 18], [-90, 4, 17]],
      ramps: [0.05, 0.27, 0.5, 0.8], pads: [[0.12, 0], [0.33, -0.35], [0.45, 0.4], [0.6, 0], [0.9, -0.3]],
      melons: [[0.09, 4], [0.24, 5], [0.42, 6], [0.64, 5], [0.86, 5]],
      bumpers: [['boulder', 0.17, -0.45, 4.2], ['log', 0.38, 0.35, 2.4], ['boulder', 0.47, -0.4, 4.2], ['log', 0.68, -0.3, 2.4], ['boulder', 0.75, 0.4, 4.2]],
      sharks: [0.1, 0.19, 0.31, 0.4, 0.55, 0.66, 0.73, 0.88, 0.94],
      whirl: [[0.21, 0.4], [0.365, -0.4], [0.57, 0.35], [0.71, 0.1], [0.93, 0.45]], gates: [],
      scenery: [['pines', 21, 0.44], ['falls', 27, 0.2], ['boulder', 8, 0.18], ['nado', 26, 0.14], ['log', 3.6, 0.04]]
    },
    {
      id: 'disco', name: 'Neon Disco Bay', tag: 'The sharks brought glow sticks', level: 'Maximum groove',
      theme: 'disco', color: '#ff3fd0', seed: 53, flow: 0, pad: 'neon',
      pts: [[0, 0, 17], [94, 0, 17], [186, 8, 17], [250, 72, 17], [226, 158, 16], [252, 240, 16], [336, 270, 17], [364, 352, 18], [300, 420, 17], [206, 408, 16], [130, 352, 16], [44, 336, 16], [-32, 384, 17], [-126, 396, 18], [-184, 324, 17], [-154, 238, 16], [-76, 190, 16], [-70, 126, 16], [-138, 92, 17], [-152, 28, 18], [-84, 0, 17]],
      ramps: [0.11, 0.55], pads: [[0.24, 0.35], [0.42, -0.35], [0.6, 0], [0.83, 0.3]],
      melons: [[0.07, 5], [0.28, 5], [0.46, 5], [0.66, 6], [0.9, 5]],
      bumpers: [['disco', 0.19, 0.1, 5], ['disco', 0.35, -0.35, 5], ['disco', 0.37, 0.4, 5], ['disco', 0.57, 0.4, 5], ['disco', 0.7, -0.1, 5], ['disco', 0.87, 0.3, 5]],
      sharks: [0.15, 0.32, 0.44, 0.52, 0.73, 0.94], whirl: [], gates: [0.04, 0.3, 0.5, 0.78],
      scenery: [['neonpalm', 18, 0.36], ['speaker', 13, 0.22], ['jelly', 11, 0.24], ['disco', 12, 0.18]]
    }
  ];

  var STEP = 4;

  function build(index) {
    var def = LIST[index];
    if (def.built) return def.built;
    var P = def.pts, n = P.length, fine = [], i, j, k;
    function cr(a, b, c2, d, t) {
      return 0.5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (3 * b - a - 3 * c2 + d) * t * t * t);
    }
    for (i = 0; i < n; i++) {
      var a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n], e = P[(i + 2) % n];
      for (j = 0; j < 40; j++) {
        var u = j / 40;
        fine.push([cr(a[0], b[0], d[0], e[0], u), cr(a[1], b[1], d[1], e[1], u), cr(a[2], b[2], d[2], e[2], u)]);
      }
    }
    var acc = [0], m = fine.length;
    for (i = 0; i < m; i++) { var q = fine[(i + 1) % m]; acc.push(acc[i] + Math.hypot(q[0] - fine[i][0], q[1] - fine[i][1])); }
    var L = acc[m], N = Math.round(L / STEP), ds = L / N;
    var T = { def: def, theme: THEMES[def.theme], index: index, N: N, L: L, ds: ds, flow: def.flow,
      X: new Float32Array(N), Y: new Float32Array(N), TX: new Float32Array(N), TY: new Float32Array(N), HW: new Float32Array(N), K: new Float32Array(N) };
    for (i = 0, k = 0; i < N; i++) {
      var s = i * ds;
      while (acc[k + 1] < s) k++;
      var f = (s - acc[k]) / (acc[k + 1] - acc[k]), p0 = fine[k], p1 = fine[(k + 1) % m];
      T.X[i] = p0[0] + (p1[0] - p0[0]) * f; T.Y[i] = p0[1] + (p1[1] - p0[1]) * f; T.HW[i] = p0[2] + (p1[2] - p0[2]) * f;
    }
    for (i = 0; i < N; i++) {
      var A0 = (i + N - 1) % N, B0 = (i + 1) % N, tx = T.X[B0] - T.X[A0], ty = T.Y[B0] - T.Y[A0], tl = Math.hypot(tx, ty);
      T.TX[i] = tx / tl; T.TY[i] = ty / tl;
    }
    for (i = 0; i < N; i++) {
      var i0 = (i + N - 2) % N, i1 = (i + 2) % N;
      T.K[i] = wrap(Math.atan2(T.TY[i1], T.TX[i1]) - Math.atan2(T.TY[i0], T.TX[i0])) / (4 * ds);
    }

    T.wrapS = function (v) { v %= L; return v < 0 ? v + L : v; };
    /* world position for arc length s and lateral offset lat (metres, + = right) */
    T.at = function (s2, lat, out) {
      out = out || {};
      var g = T.wrapS(s2) / ds, ia = Math.floor(g) % N, ib = (ia + 1) % N, fr = g - Math.floor(g);
      var x2 = T.TX[ia] + (T.TX[ib] - T.TX[ia]) * fr, y2 = T.TY[ia] + (T.TY[ib] - T.TY[ia]) * fr, l2 = Math.hypot(x2, y2) || 1;
      x2 /= l2; y2 /= l2;
      out.tx = x2; out.ty = y2; out.hw = T.HW[ia] + (T.HW[ib] - T.HW[ia]) * fr; out.k = T.K[ia];
      out.x = T.X[ia] + (T.X[ib] - T.X[ia]) * fr - y2 * lat; out.y = T.Y[ia] + (T.Y[ib] - T.Y[ia]) * fr + x2 * lat;
      out.a = Math.atan2(y2, x2);
      return out;
    };
    /* closest track coordinates; hint is a previous sample index */
    T.locate = function (x, y, hint, out) {
      out = out || {};
      var best = 1e12, bi = 0, z, id, dd;
      if (hint == null || hint < 0) {
        for (z = 0; z < N; z++) { dd = (T.X[z] - x) * (T.X[z] - x) + (T.Y[z] - y) * (T.Y[z] - y); if (dd < best) { best = dd; bi = z; } }
      } else {
        for (z = -9; z <= 9; z++) { id = (hint + z + N) % N; dd = (T.X[id] - x) * (T.X[id] - x) + (T.Y[id] - y) * (T.Y[id] - y); if (dd < best) { best = dd; bi = id; } }
      }
      var rx = x - T.X[bi], ry = y - T.Y[bi], al = rx * T.TX[bi] + ry * T.TY[bi];
      out.i = bi; out.s = T.wrapS(bi * ds + clamp(al, -ds, ds)); out.lat = -rx * T.TY[bi] + ry * T.TX[bi]; out.hw = T.HW[bi];
      out.tx = T.TX[bi]; out.ty = T.TY[bi];
      return out;
    };
    function straightest(frac) {
      var c0 = Math.round(frac * N), bs = 1e9, br = c0;
      for (var w = -Math.round(N * 0.025); w <= N * 0.025; w++) {
        var sum = 0; for (var v = -2; v < 14; v++) sum += Math.abs(T.K[(c0 + w + v + N) % N]);
        if (sum < bs) { bs = sum; br = c0 + w; }
      }
      return T.wrapS(br * ds);
    }
    function gap(a1, b1) { var g = Math.abs(a1 - b1) % L; return Math.min(g, L - g); }

    /* ---- fixtures ---- */
    T.ramps = def.ramps.map(function (fr, ri) {
      var s3 = straightest(fr), o = T.at(s3, (ri % 2 ? 0.28 : -0.28) * T.HW[0]);
      return { s: s3, x: o.x, y: o.y, a: o.a, c: Math.cos(o.a), n: Math.sin(o.a), len: 11, w: 12, h: 3, lat: (ri % 2 ? 0.28 : -0.28) * T.HW[0] };
    });
    T.pads = def.pads.map(function (pd) {
      var s3 = pd[0] * L, hw = T.at(s3, 0).hw, lat = pd[1] * hw, o = T.at(s3, lat);
      return { s: s3, lat: lat, x: o.x, y: o.y, a: o.a, c: Math.cos(o.a), n: Math.sin(o.a), len: 11, w: 7.5 };
    });
    T.gates = def.gates.map(function (g) { var o = T.at(g * L, 0); return { s: g * L, x: o.x, y: o.y, tx: o.tx, ty: o.ty, hw: o.hw }; });
    T.whirls = def.whirl.map(function (wl) { var o = T.at(wl[0] * L, 0), h = o.hw * wl[1]; o = T.at(wl[0] * L, h); return { s: wl[0] * L, lat: h, x: o.x, y: o.y, r: 8 }; });
    T.bumpers = def.bumpers.map(function (bp) {
      var o = T.at(bp[1] * L, 0), lat = o.hw * bp[2]; o = T.at(bp[1] * L, lat);
      return { type: bp[0], s: bp[1] * L, lat: lat, x: o.x, y: o.y, h: bp[3], r: bp[3] * 0.42, wob: 0 };
    });

    /* ---- pickups ---- */
    var R = rng(def.seed);
    function blocked(s4, lat, pad) {
      return T.bumpers.some(function (o) { return gap(o.s, s4) < o.r + pad && Math.abs(o.lat - lat) < o.r + pad; }) ||
        T.whirls.some(function (o) { return gap(o.s, s4) < o.r + pad && Math.abs(o.lat - lat) < o.r + pad; }) ||
        T.ramps.some(function (o) { return s4 > o.s - 3 && s4 < o.s + o.len + 3 && Math.abs(o.lat - lat) < o.w / 2 + pad; });
    }
    T.coins = []; T.melons = [];
    function coin(s4, lat, z) { var o = T.at(s4, lat); T.coins.push({ x: o.x, y: o.y, z: z || 0, s: T.wrapS(s4), lat: lat, on: true, t: 0 }); }
    def.melons.forEach(function (mp) {
      var w = T.at(mp[0] * L, 0).hw;
      for (var z = 0; z < mp[1]; z++) {
        for (var tr = 0; tr < 12; tr++) {
          var s4 = mp[0] * L + (z - mp[1] / 2) * 7 + R() * 5, lat = (R() * 1.5 - 0.75) * w;
          if (blocked(s4, lat, 2.5)) continue;
          var o = T.at(s4, lat);
          T.melons.push({ x: o.x, y: o.y, s: T.wrapS(s4), lat: lat, cut: z % 2, on: true, t: 0 });
          break;
        }
      }
    });
    var lines = Math.round(L / 78);
    for (i = 0; i < lines; i++) {
      var base = (i + 0.4) / lines * L, ph = R() * 6, amp = 0.15 + R() * 0.4, off = (R() - 0.5) * 0.6, cnt = 7 + Math.floor(R() * 4);
      for (j = 0; j < cnt; j++) {
        var sc = base + j * 4.6, w2 = T.at(sc, 0).hw, la = clamp(off + Math.sin(ph + j * 0.38) * amp, -0.78, 0.78) * w2;
        if (!blocked(sc, la, 2) && !T.melons.some(function (ml) { return gap(ml.s, sc) < 3 && Math.abs(ml.lat - la) < 3; })) coin(sc, la, 0);
      }
    }
    /* an arc of sky coins behind every ramp */
    T.ramps.forEach(function (rp) { for (var z = 0; z < 6; z++) coin(rp.s + rp.len + 7 + z * 7, rp.lat * (1 - z * 0.08), 4.4 + Math.sin((z + 0.6) / 6 * Math.PI) * 2.2); });

    T.sharkHomes = def.sharks.map(function (fr, si) { return { s: fr * L, lat: (si % 2 ? 0.3 : -0.3) * 17 }; });

    /* ---- borders and scenery ---- */
    T.buoys = [];
    var every = 12;
    for (i = 0; i < Math.round(L / every); i++) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var ob = T.at(i * L / Math.round(L / every), 0); var lt = sd * (ob.hw + 0.4), oc = T.at(ob ? i * L / Math.round(L / every) : 0, lt);
        T.buoys.push({ x: oc.x, y: oc.y, k: T.theme.buoys[(i >> 1) % 2], ph: i * 1.7 + sd });
      }
    }
    T.signs = [];
    var lastSign = -99;
    for (i = 0; i < N; i++) {
      if (Math.abs(T.K[i]) > 0.0115 && i - lastSign > 9) {
        var dir = T.K[i] > 0 ? 1 : -1, os = T.at(i * ds, -dir * (T.HW[i] + 5));
        T.signs.push({ x: os.x, y: os.y, dir: dir, a: Math.atan2(T.TY[i], T.TX[i]) }); lastSign = i;
      }
    }
    function clearOf(x, y, r) {
      for (var z = 0; z < N; z++) if (Math.hypot(T.X[z] - x, T.Y[z] - y) < T.HW[z] + r) return false;
      return true;
    }
    T.scenery = [];
    function pick() { var v = R(), t = 0; for (var z = 0; z < def.scenery.length; z++) { t += def.scenery[z][2]; if (v <= t) return def.scenery[z]; } return def.scenery[0]; }
    for (i = 0; i < Math.round(L / 13); i++) {
      for (sd = -1; sd <= 1; sd += 2) {
        var sp = pick(), a0 = Art.get(sp[0]), half = sp[1] * (a0.w / a0.ay) * 0.4, far = Math.pow(R(), 1.6) * 75;
        var sh = sp[1] * (0.85 + R() * 0.35), om = T.at(i * 13 + R() * 9, 0), ow = T.at(i * 13 + R() * 9, sd * (om.hw + half + 6 + far));
        if (!clearOf(ow.x, ow.y, half + 4)) continue;
        if (T.scenery.some(function (o) { return Math.hypot(o.x - ow.x, o.y - ow.y) < o.half + half + 1; })) continue;
        T.scenery.push({ k: sp[0], x: ow.x, y: ow.y, h: sh, half: half, ph: R() * 6, flip: R() < 0.5 });
      }
    }

    /* ---- minimap ---- */
    var x0 = 1e9, x1 = -1e9, yy0 = 1e9, yy1 = -1e9;
    for (i = 0; i < N; i++) { x0 = Math.min(x0, T.X[i]); x1 = Math.max(x1, T.X[i]); yy0 = Math.min(yy0, T.Y[i]); yy1 = Math.max(yy1, T.Y[i]); }
    T.box = { x: x0, y: yy0, w: x1 - x0, h: yy1 - yy0 };
    T.mapFit = function (w, h, pad) { var s5 = Math.min((w - pad * 2) / T.box.w, (h - pad * 2) / T.box.h); return { s: s5, x: (w - T.box.w * s5) / 2 - T.box.x * s5, y: (h - T.box.h * s5) / 2 - T.box.y * s5 }; };
    T.mapDraw = function (c, w, h, pad, thick) {
      var ft = T.mapFit(w, h, pad); c.save(); c.lineJoin = 'round'; c.beginPath();
      for (var z = 0; z < N; z += 2) c.lineTo(T.X[z] * ft.s + ft.x, T.Y[z] * ft.s + ft.y);
      c.closePath(); c.strokeStyle = 'rgba(8,24,56,.85)'; c.lineWidth = thick + 4; c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = thick; c.stroke(); c.strokeStyle = def.color; c.lineWidth = thick * 0.5; c.stroke();
      var ox = T.X[0] * ft.s + ft.x, oy = T.Y[0] * ft.s + ft.y; c.strokeStyle = '#111c38'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(ox + T.TY[0] * thick, oy - T.TX[0] * thick); c.lineTo(ox - T.TY[0] * thick, oy + T.TX[0] * thick); c.stroke();
      c.restore(); return ft;
    };
    def.built = T;
    return T;
  }

  window.GameTracks = { list: LIST, build: build, themes: THEMES, Art: Art, util: { clamp: clamp, wrap: wrap, hash: hash, rng: rng, TAU: TAU } };
})();
