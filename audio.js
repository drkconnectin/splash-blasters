/* SPLASH BLASTERS - synthesized arcade audio (no samples, no downloads). */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master, sfxBus, musicBus, noiseBuf;
  var muted = false, musicOn = true, musicActive = false;
  var lastPlayed = {};
  var engines = {};

  try {
    muted = localStorage.getItem('sb_muted') === '1';
    musicOn = localStorage.getItem('sb_music') !== '0';
  } catch (e) { /* storage can be blocked */ }

  function save(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* ignore */ } }

  function ensure() {
    if (ctx || !AC) return !!ctx;
    try { ctx = new AC(); } catch (e) { return false; }
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = 0.18;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    var len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state !== 'running') ctx.resume().catch(function () {});
  }

  /* ---- voice helpers ---- */
  function tone(o) {
    var t = (o.at || ctx.currentTime) + (o.delay || 0), dur = o.dur || 0.2;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.glide || dur));
    if (o.vib) {
      var l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.vibAmt || 20;
      l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    var v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(o) {
    var t = (o.at || ctx.currentTime) + (o.delay || 0), dur = o.dur || 0.2;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = o.filter || 'bandpass'; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    var v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  /* ---- effects: each gets (volume 0..1, extra) ---- */
  var FX = {
    coin: function (v, n) {
      var up = Math.pow(2, Math.min(n || 0, 12) / 12);
      tone({ type: 'square', f: 988 * up, dur: 0.07, vol: 0.12 * v });
      tone({ type: 'square', f: 1319 * up, dur: 0.28, vol: 0.12 * v, delay: 0.06 });
      tone({ f: 2637 * up, dur: 0.25, vol: 0.07 * v, delay: 0.06 });
    },
    melon: function (v) {
      tone({ f: 190, f2: 720, dur: 0.11, vol: 0.5 * v });
      noise({ f: 1500, f2: 420, dur: 0.24, vol: 0.4 * v, q: 1.6, delay: 0.03 });
      tone({ type: 'triangle', f: 660, dur: 0.1, vol: 0.2 * v, delay: 0.1 });
      tone({ type: 'triangle', f: 990, dur: 0.2, vol: 0.2 * v, delay: 0.17 });
    },
    cannon: function (v) {
      noise({ f: 2600, f2: 700, dur: 0.1, vol: 0.17 * v, q: 0.9 });
      tone({ f: 880, f2: 240, dur: 0.08, vol: 0.09 * v });
    },
    hit: function (v) {
      noise({ f: 900, f2: 300, dur: 0.18, vol: 0.32 * v });
      tone({ f: 320, f2: 130, dur: 0.12, vol: 0.2 * v });
    },
    launch: function (v) {
      noise({ f: 300, f2: 2400, dur: 0.45, vol: 0.35 * v, q: 1.2 });
      tone({ type: 'sawtooth', f: 130, f2: 620, dur: 0.4, vol: 0.14 * v });
    },
    boom: function (v) {
      tone({ f: 170, f2: 34, dur: 0.6, vol: 0.85 * v });
      noise({ filter: 'lowpass', f: 2600, f2: 180, dur: 0.75, vol: 0.65 * v });
      noise({ f: 3800, f2: 900, dur: 0.6, vol: 0.18 * v, delay: 0.12 });
    },
    chomp: function (v) {
      tone({ type: 'square', f: 260, f2: 85, dur: 0.09, vol: 0.28 * v });
      noise({ f: 1900, dur: 0.05, vol: 0.4 * v, delay: 0.07, q: 3 });
      noise({ f: 800, f2: 300, dur: 0.3, vol: 0.3 * v, delay: 0.1 });
      FX.giggle(v * 0.9, 0.22);
    },
    giggle: function (v, d) {
      for (var i = 0; i < 5; i++) {
        tone({ type: 'triangle', f: 780 - i * 45 + (i % 2) * 90, f2: 1050 - i * 60, dur: 0.085, vol: 0.2 * v, delay: (d || 0) + i * 0.095 });
      }
    },
    dizzy: function (v) {
      tone({ f: 1200, f2: 420, dur: 0.7, vol: 0.2 * v, vib: 13, vibAmt: 130 });
      tone({ type: 'triangle', f: 1568, dur: 0.14, vol: 0.14 * v, delay: 0.1 });
      tone({ type: 'triangle', f: 2093, dur: 0.24, vol: 0.14 * v, delay: 0.22 });
    },
    boost: function (v) {
      noise({ f: 420, f2: 3400, dur: 0.55, vol: 0.36 * v, q: 0.9, att: 0.05 });
      tone({ type: 'sawtooth', f: 140, f2: 540, dur: 0.45, vol: 0.12 * v, att: 0.03 });
    },
    pad: function (v) {
      [523, 784, 1047, 1568].forEach(function (f, i) {
        tone({ type: 'square', f: f, dur: 0.12, vol: 0.1 * v, delay: i * 0.045 });
      });
      noise({ f: 600, f2: 4200, dur: 0.4, vol: 0.24 * v });
    },
    ramp: function (v) { tone({ f: 260, f2: 940, dur: 0.38, vol: 0.28 * v }); noise({ f: 1200, f2: 3000, dur: 0.3, vol: 0.14 * v }); },
    splash: function (v) {
      noise({ filter: 'lowpass', f: 3600, f2: 320, dur: 0.5, vol: 0.5 * v });
      tone({ f: 130, f2: 52, dur: 0.2, vol: 0.4 * v });
    },
    bump: function (v) {
      tone({ f: 150, f2: 330, dur: 0.1, vol: 0.35 * v });
      tone({ f: 330, f2: 170, dur: 0.16, vol: 0.28 * v, delay: 0.09 });
    },
    quack: function (v) {
      tone({ type: 'sawtooth', f: 560, f2: 370, dur: 0.12, vol: 0.2 * v });
      tone({ type: 'sawtooth', f: 600, f2: 340, dur: 0.17, vol: 0.22 * v, delay: 0.15 });
    },
    spin: function (v) { tone({ f: 950, f2: 210, dur: 0.8, vol: 0.22 * v, vib: 9, vibAmt: 90 }); },
    count: function (v) { tone({ type: 'square', f: 440, dur: 0.2, vol: 0.2 * v }); tone({ f: 880, dur: 0.25, vol: 0.2 * v }); },
    go: function (v) {
      [880, 1109, 1319, 1760].forEach(function (f) { tone({ type: 'square', f: f, dur: 0.65, vol: 0.1 * v }); });
      noise({ f: 900, f2: 5000, dur: 0.5, vol: 0.2 * v });
    },
    lap: function (v) {
      [659, 784, 1047, 1319].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.18, vol: 0.25 * v, delay: i * 0.08 }); });
    },
    fanfare: function (v) {
      var seq = [[523, 0], [523, 0.13], [523, 0.26], [784, 0.4], [659, 0.62], [784, 0.78], [1047, 0.95]];
      seq.forEach(function (n, i) {
        var d = i === 6 ? 0.9 : 0.17;
        tone({ type: 'square', f: n[0], dur: d, vol: 0.13 * v, delay: n[1] });
        tone({ type: 'triangle', f: n[0] * 1.26, dur: d, vol: 0.13 * v, delay: n[1] });
        tone({ type: 'sawtooth', f: n[0] / 2, dur: d, vol: 0.08 * v, delay: n[1] });
      });
    },
    click: function (v) { tone({ f: 620, f2: 900, dur: 0.07, vol: 0.2 * v }); },
    join: function (v) { [523, 659, 988].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.2, vol: 0.22 * v, delay: i * 0.09 }); }); }
  };

  var GAP = { cannon: 0.06, hit: 0.08, coin: 0.03, splash: 0.12, bump: 0.15, giggle: 0.8, quack: 0.25 };

  function play(name, vol, extra) {
    if (!ctx || muted || ctx.state !== 'running' || !FX[name]) return;
    var now = ctx.currentTime;
    if (now - (lastPlayed[name] || -9) < (GAP[name] || 0.04)) return;
    lastPlayed[name] = now;
    FX[name](vol == null ? 1 : vol, extra);
  }

  /* ---- jet engines, one soft voice per human ---- */
  function engine(id, speed01, boosting) {
    if (!ctx || ctx.state !== 'running') return;
    var e = engines[id];
    if (!e) {
      e = engines[id] = {};
      e.o = ctx.createOscillator(); e.o.type = 'sawtooth';
      e.o2 = ctx.createOscillator(); e.o2.type = 'square';
      e.f = ctx.createBiquadFilter(); e.f.type = 'lowpass'; e.f.frequency.value = 300;
      e.n = ctx.createBufferSource(); e.n.buffer = noiseBuf; e.n.loop = true;
      e.nf = ctx.createBiquadFilter(); e.nf.type = 'bandpass'; e.nf.frequency.value = 700; e.nf.Q.value = 0.5;
      e.ng = ctx.createGain(); e.ng.gain.value = 0;
      e.g = ctx.createGain(); e.g.gain.value = 0;
      e.o.connect(e.f); e.o2.connect(e.f); e.f.connect(e.g);
      e.n.connect(e.nf); e.nf.connect(e.ng); e.ng.connect(sfxBus); e.g.connect(sfxBus);
      e.o.start(); e.o2.start(); e.n.start();
    }
    var t = ctx.currentTime, base = 46 + id * 5 + speed01 * 72 + (boosting ? 26 : 0);
    e.o.frequency.setTargetAtTime(base, t, 0.07);
    e.o2.frequency.setTargetAtTime(base * 1.505, t, 0.07);
    e.f.frequency.setTargetAtTime(220 + speed01 * 620 + (boosting ? 500 : 0), t, 0.08);
    e.g.gain.setTargetAtTime(0.028 + speed01 * 0.02, t, 0.1);
    e.nf.frequency.setTargetAtTime(500 + speed01 * 1500, t, 0.1);
    e.ng.gain.setTargetAtTime(speed01 * (boosting ? 0.075 : 0.035), t, 0.1);
  }

  function stopEngines() {
    if (!ctx) return;
    Object.keys(engines).forEach(function (k) {
      var e = engines[k], t = ctx.currentTime;
      e.g.gain.setTargetAtTime(0, t, 0.08); e.ng.gain.setTargetAtTime(0, t, 0.08);
      [e.o, e.o2, e.n].forEach(function (n) { n.stop(t + 0.6); });
    });
    engines = {};
  }

  /* ---- soundtrack: a small step sequencer with one flavour per track ---- */
  var SONGS = [
    { bpm: 118, root: 60, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], lead: 'triangle',
      mel: [12, -1, 16, -1, 19, -1, 16, 14, 12, -1, 14, 16, -1, 14, 12, -1, 9, -1, 12, -1, 16, -1, 14, 12, 14, -1, 11, -1, 7, -1, 11, 14] },
    { bpm: 128, root: 62, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], lead: 'square',
      mel: [7, 7, -1, 12, -1, 12, 11, 12, 14, -1, 12, -1, 9, -1, 5, -1, 7, -1, 11, -1, 14, 14, -1, 16, 12, -1, -1, 7, 12, -1, -1, -1] },
    { bpm: 142, root: 57, chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], lead: 'square',
      mel: [12, -1, 12, 15, -1, 12, 10, -1, 8, -1, 12, -1, 15, -1, 17, 15, 19, -1, 15, -1, 12, -1, 10, 12, 14, -1, 10, -1, 17, -1, 14, -1] },
    { bpm: 124, root: 57, chords: [[0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 11, 14]], lead: 'sawtooth',
      mel: [0, -1, -1, 12, -1, -1, 10, -1, 12, -1, 8, -1, -1, 5, -1, 8, 12, -1, -1, 15, -1, -1, 14, -1, 11, -1, 14, -1, 19, -1, 17, 14] }
  ];
  var song = SONGS[0], step = 0, nextT = 0, timer = null;

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    if (nextT < ctx.currentTime - 0.2) nextT = ctx.currentTime + 0.05;
    var sd = 60 / song.bpm / 4;
    while (nextT < ctx.currentTime + 0.18) {
      var s16 = step % 16, bar = Math.floor(step / 16) % 4, ch = song.chords[bar];
      var at = nextT + (step % 2 ? sd * 0.1 : 0);
      if (s16 % 4 === 0) tone({ at: at, f: 150, f2: 45, dur: 0.18, vol: 0.75, bus: musicBus });
      if (s16 % 8 === 4) noise({ at: at, f: 1900, dur: 0.13, vol: 0.32, bus: musicBus });
      if (s16 % 2 === 0) noise({ at: at, filter: 'highpass', f: 7500, dur: s16 % 4 === 2 ? 0.09 : 0.03, vol: 0.14, bus: musicBus });
      if ([0, 3, 6, 8, 11, 14].indexOf(s16) >= 0) {
        tone({ at: at, type: 'triangle', f: hz(song.root - 24 + ch[0] + (s16 === 6 || s16 === 14 ? 7 : 0)), dur: sd * 2.2, vol: 0.55, bus: musicBus });
      }
      if (s16 % 4 === 2) {
        ch.forEach(function (n) { tone({ at: at, type: 'square', f: hz(song.root + n), dur: 0.11, vol: 0.055, bus: musicBus }); });
      }
      /* the lead rests every fourth phrase so the loop breathes */
      var phrase = Math.floor(step / 64) % 4;
      if (step % 2 === 0 && phrase !== 3) {
        var n = song.mel[(step / 2) % 32];
        if (n >= 0) {
          tone({ at: at, type: song.lead, f: hz(song.root + n + (phrase === 2 ? 12 : 0)), dur: sd * 2.4, vol: song.lead === 'triangle' ? 0.26 : 0.09, bus: musicBus });
        }
      }
      nextT += sd; step++;
    }
  }

  function refreshMusic() {
    var want = musicOn && musicActive;
    if (want && !timer) { nextT = 0; step = 0; timer = setInterval(schedule, 50); }
    if (!want && timer) { clearInterval(timer); timer = null; }
  }

  window.GameAudio = {
    unlock: unlock,
    play: play,
    engine: engine,
    stopEngines: stopEngines,
    startMusic: function (i) { song = SONGS[i] || SONGS[0]; step = 0; musicActive = true; refreshMusic(); },
    stopMusic: function () { musicActive = false; refreshMusic(); },
    toggleMusic: function () { musicOn = !musicOn; save('sb_music', musicOn); refreshMusic(); return musicOn; },
    toggleMute: function () {
      muted = !muted; save('sb_muted', muted);
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.02);
      return muted;
    },
    get musicOn() { return musicOn; },
    get muted() { return muted; }
  };
})();
