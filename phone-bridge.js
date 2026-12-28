(() => {
  'use strict';

  // Byte mode, level L. Only version 6 needs two interleaved blocks.
  function codewords(bytes, version) {
    const capacity = [0,19,34,55,80,108,136][version];
    const degree = [0,7,10,15,20,26,18][version];
    const data = [0x40 | (bytes.length >> 4)];
    let tail = bytes.length << 4;
    for (const b of bytes) {
      data.push((tail & 240) | (b >> 4));
      tail = b << 4;
    }
    data.push(tail & 240); // Four zero terminator bits
    for (let i = 0; data.length < capacity; i++) data.push(i % 2 ? 17 : 236);

    function multiply(a, b) {
      let p = 0;
      while (b) {
        if (b & 1) p ^= a;
        a = (a << 1) ^ (a & 128 ? 0x11d : 0);
        b >>= 1;
      }
      return p;
    }
    // Reed-Solomon generator with successive powers of 2 as roots.
    const g = [1];
    for (let i = 0, root = 1; i < degree; i++, root = multiply(root, 2)) {
      g.push(0);
      for (let j = g.length - 1; j > 0; j--) g[j] ^= multiply(g[j-1], root);
    }
    const blocks = version === 6 ? [data.slice(0,68), data.slice(68)] : [data];
    for (const block of blocks) {
      const rem = Array(degree).fill(0);
      for (const b of block) {
        const factor = rem.shift() ^ b;
        rem.push(0);
        for (let i = 0; i < degree; i++) rem[i] ^= multiply(g[i+1], factor);
      }
      block.push(...rem);
    }
    return blocks[0].flatMap((_, i) => blocks.map(block => block[i]));
  }

  function penalty(grid) {
    const n = grid.length;
    let score = 0, dark = 0;
    function line(row) {
      let run = 0, last;
      for (const bit of row) {
        run = bit === last ? run + 1 : 1;
        last = bit;
        if (run >= 5) score += run === 5 ? 3 : 1;
      }
      score += 40 * (row.join('').match(/(?=00001011101|10111010000)/g) || []).length;
    }
    grid.forEach((row, y) => {
      line(row);
      line(grid.map(r => r[y]));
      row.forEach((bit, x) => {
        dark += bit;
        if (x && y && bit === row[x-1] && bit === grid[y-1][x] && bit === grid[y-1][x-1]) score += 3;
      });
    });
    return score + 10 * Math.floor(Math.abs(20 * dark / (n*n) - 10));
  }

  function renderQRCode(container, text) {
    const bytes = new TextEncoder().encode(text);
    const version = 1 + [17,32,53,78,106,134].findIndex(max => bytes.length <= max);
    if (!version) throw new RangeError('QR capacity is 134 UTF-8 bytes');
    const words = codewords(bytes, version);
    const n = 17 + 4 * version;
    const base = Array.from({length:n}, () => Array(n).fill(null));
    for (let i = 0; i < n; i++) base[i][6] = base[6][i] = 1 - i % 2;
    function target(cx, cy, radius) {
      for (let y = -radius; y <= radius; y++) {
        for (let x = -radius; x <= radius; x++) {
          const d = Math.max(Math.abs(x), Math.abs(y));
          if (base[cy+y] && cx+x >= 0 && cx+x < n)
            base[cy+y][cx+x] = +(radius === 4 ? d !== 4 && d !== 2 : d !== 1);
        }
      }
    }
    target(3,3,4);
    target(n-4,3,4);
    target(3,n-4,4);
    if (version > 1) target(n-7,n-7,2);

    let best, minimum = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const grid = base.map(row => row.slice());
      const format = 8 | mask;
      let rem = format;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (rem & 512 ? 0x537 : 0);
      const bits = ((format << 10) | rem) ^ 0x5412;
      for (let i = 0; i < 15; i++) {
        const b = (bits >> i) & 1;
        if (i < 8) grid[i < 6 ? i : i+1][8] = grid[8][n-1-i] = b;
        else grid[8][i === 8 ? 7 : 14-i] = grid[n-15+i][8] = b;
      }
      grid[n-8][8] = 1;
      let k = 0, up = true;
      for (let right = n-1; right > 0; right -= 2, up = !up) {
        if (right === 6) right--;
        for (let j = 0; j < n; j++) {
          const y = up ? n-1-j : j;
          for (let x = right; x >= right-1; x--) {
            if (grid[y][x] !== null) continue;
            const p = x*y, s = x+y;
            const test = [s%2,y%2,x%3,s%3,((y>>1)+Math.floor(x/3))%2,
              p%2+p%3,(p%2+p%3)%2,(s%2+p%3)%2][mask];
            grid[y][x] = (((words[k>>3] || 0) >> (7-k%8)) & 1) ^ +(test === 0);
            k++;
          }
        }
      }
      const cost = penalty(grid);
      if (cost < minimum) { minimum = cost; best = grid; }
    }
    let path = '';
    best.forEach((row,y) => row.forEach((b,x) => {
      if (b) path += `M${x+4} ${y+4}h1v1h-1z`;
    }));
    container.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scan to join"
      viewBox="0 0 ${n+8} ${n+8}" width="100%" style="display:block" shape-rendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${path}"/></svg>`;
  }

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomId = length => Array.from(crypto.getRandomValues(new Uint8Array(length)),
    n => alphabet[n % alphabet.length]).join('');
  const roomId = code => 'splash-blasters-room-' + code;
  const clamp = (n, low = -1, high = 1) => Math.max(low, Math.min(high, Number(n) || 0));
  function channel(code) {
    try { return new BroadcastChannel(roomId(code)); }
    catch { return null; }
  }
  function isControllerMode() {
    for (const source of [location.search, location.hash.slice(1)]) {
      const params = new URLSearchParams(source);
      if (params.has('controller'))
        return {active:true, roomCode:params.get('controller').trim().toUpperCase()};
    }
    return {active:false, roomCode:''};
  }

  function createHost({onPlayersChange, onInput} = {}) {
    const roomCode = randomId(4);
    const local = channel(roomCode);
    const links = new Map();
    let peer, retry, destroyed = false, delay = 1000;
    const host = {
      roomCode, joinUrl:location.origin + location.pathname + '?controller=' + roomCode,
      status:'connecting', players:[],
      getInput(slot) {
        const p = host.players.find(p => p.slot === slot);
        if (!p) return null;
        const {steer, throttle, boost, shoot, connected} = p;
        return {steer, throttle, boost, shoot, connected};
      },
      sendHud(slot, hud) {
        const p = host.players.find(p => p.slot === slot);
        if (p) links.get(p.peerId)?.send({type:'hud', hud});
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        clearInterval(timer);
        clearTimeout(retry);
        for (const link of links.values()) leave(link);
        local?.close();
        peer?.destroy();
      }
    };
    function notify(status = host.status) {
      if (destroyed) return;
      host.status = status;
      onPlayersChange?.(host.players, status);
    }
    function leave(link) {
      if (links.get(link.id) !== link) return;
      links.delete(link.id);
      link.player.connected = false;
      host.players = host.players.filter(p => p !== link.player);
      link.send({type:'bye'});
      link.conn?.close();
      notify();
    }
    function join(id, conn) {
      if (destroyed) return;
      const existing = links.get(id);
      if (existing && existing.conn === conn) {
        existing.send({type:'welcome',slot:existing.player.slot});
        return;
      }
      if (existing) leave(existing);
      const send = msg => {
        if (!conn) local.postMessage({...msg,to:id});
        else if (conn.open) conn.send(msg);
      };
      const slot = [0,1,2,3].find(i => !host.players.some(p => p.slot === i));
      if (slot === undefined) {
        send({type:'full'});
        if (conn) setTimeout(() => conn.close(), 500);
        return;
      }
      const player = {slot, peerId:id, name:'Player ' + (slot+1), connected:true,
        steer:0, throttle:0, boost:false, shoot:false, tiltActive:false};
      const link = {id, conn, send, player, last:Date.now()};
      links.set(id, link);
      host.players = [...host.players, player].sort((a,b) => a.slot-b.slot);
      if (conn) {
        conn.on('data', msg => receive(link, msg));
        conn.on('close', () => leave(link));
        conn.on('error', () => leave(link));
      }
      send({type:'welcome',slot});
      notify();
    }
    function receive(link, msg) {
      if (!link || links.get(link.id) !== link) return;
      if (msg?.type === 'bye') return leave(link);
      if (msg?.type !== 'input') return;
      link.last = Date.now();
      const p = link.player;
      Object.assign(p, {steer:clamp(msg.steer), throttle:clamp(msg.throttle,0),
        boost:!!msg.boost, shoot:!!msg.shoot, tiltActive:!!msg.tiltActive});
      onInput?.(p.slot, host.getInput(p.slot));
    }
    if (local) local.onmessage = ({data}) => {
      if (!data?.from) return;
      if (data.type === 'join') join(data.from);
      else receive(links.get(data.from), data);
    };
    const timer = setInterval(() => {
      for (const link of links.values()) {
        const age = Date.now() - link.last;
        if (age > 6000) { leave(link); continue; }
        if (age > 1200) Object.assign(link.player,{steer:0, throttle:0, boost:false, shoot:false});
        link.send({type:'pulse'});
      }
    }, 800);

    function recover(status = 'error') {
      if (destroyed || retry) return;
      retry = setTimeout(() => {
        retry = null;
        if (peer?.disconnected && !peer.destroyed) {
          try { peer.reconnect(); } catch { recover(); }
        } else start();
      }, delay);
      delay = Math.min(15000, delay * 2);
      notify(status);
    }
    function start() {
      if (destroyed) return;
      if (!window.Peer) return notify(local ? 'ready' : 'error');
      const previous = peer;
      peer = null;
      previous?.destroy();
      try { peer = new window.Peer(roomId(roomCode)); }
      catch { return recover(); }
      const current = peer;
      peer.on('open', () => {
        if (current !== peer || destroyed) return;
        clearTimeout(retry);
        retry = null;
        delay = 1000;
        notify('ready');
      });
      peer.on('connection', conn => {
        conn.on('open', () => {
          if (current === peer && !destroyed) join(conn.peer, conn);
          else conn.close();
        });
      });
      peer.on('disconnected', () => { if (current === peer) recover('connecting'); });
      peer.on('close', () => { if (current === peer) recover(); });
      peer.on('error', err => {
        if (current === peer && (!current.open || current.disconnected || err.type === 'network')) recover();
      });
    }
    queueMicrotask(start);
    return host;
  }

  // Probe the same origin first. Only one transport can accept a slot per attempt.
  function connect(code, receive, failed) {
    let local = channel(code), peer, conn, closed = false, last = Date.now();
    const id = 'local-' + randomId(16);
    const watchdog = setInterval(() => {
      if (Date.now() - last > 8000) fail();
    }, 1000);
    const remote = setTimeout(() => {
      // Release any late local assignment before trying the network.
      local?.postMessage({from:id,type:'bye'});
      local?.close();
      local = null;
      if (!window.Peer) return fail();
      try { peer = new window.Peer(); } catch { return fail(); }
      peer.on('open', () => {
        if (closed || conn) return;
        conn = peer.connect(roomId(code), {reliable:true});
        if (!conn) return fail();
        conn.on('data', message);
        conn.on('error', fail);
        conn.on('close', fail);
      });
      peer.on('error', () => { if (!conn?.open) fail(); });
      peer.on('close', fail);
    }, local ? 350 : 0);
    if (local) {
      local.onmessage = ({data}) => {
        if (local && data?.to === id) message(data);
      };
      local.postMessage({from:id,type:'join'});
    }
    function message(msg) {
      if (closed || !msg) return;
      clearTimeout(remote);
      last = Date.now();
      if (msg.type === 'bye' || msg.type === 'full') fail(msg.type);
      else receive(msg);
    }
    function send(msg) {
      if (closed) return;
      if (local) local.postMessage({...msg,from:id});
      else if (conn?.open) conn.send(msg);
    }
    function close() {
      if (closed) return;
      send({type:'bye'});
      closed = true;
      clearInterval(watchdog);
      clearTimeout(remote);
      local?.close();
      peer?.destroy();
    }
    function fail(reason) {
      if (closed) return;
      close();
      failed(reason);
    }
    return {send,close};
  }

  const panel = `
    <form class="sb-join">
      <strong>SPLASH <em>BLASTERS</em></strong>
      <label>Room code<input maxlength="4" placeholder="ABCD" autocapitalize="characters"
        autocomplete="off" spellcheck="false" enterkeyhint="go"></label>
      <button>Join</button>
      <span role="status">Enter the code on the TV</span>
    </form>
    <div class="sb-race" hidden>
      <div class="sb-hud">
        <div class="sb-badge" title="Connected"><i></i><b></b></div>
        <div>Rank<b data-stat="rank">–</b></div>
        <div>Lap<b data-stat="lap">–</b></div>
        <div>Score<b data-stat="score">0</b></div>
        <div>🍉<b data-stat="watermelons" aria-label="Watermelons">0</b></div>
        <div>Coins<b data-stat="coins">0</b></div>
      </div>
      <div class="sb-energy">Boost<div><i></i></div><b>0%</b></div>
      <div class="sb-wheel">
        <svg viewBox="0 0 300 142" aria-label="Steering gauge">
          <path d="M38 79 Q150 -36 262 79" fill="none" stroke="#022044" stroke-width="19"/>
          <path d="M38 79 Q150 -36 262 79" fill="none" stroke="#61dbff" stroke-dasharray="3 7" stroke-width="10"/>
          <path d="M150 9v23" stroke="white" stroke-width="5"/>
          <g class="sb-bars" stroke-linejoin="round">
            <path d="M39 68H92L120 93H180L208 68H261" fill="none" stroke="#022044" stroke-width="22"/>
            <path d="M39 66H92L120 91H180L208 66H261" fill="none" stroke="#b9e5ff" stroke-width="11"/>
            <path d="M12 55h64v27H12zM224 55h64v27h-64z" stroke="#051535" stroke-width="6" fill="currentColor"/>
            <path d="M21 60h48M231 60h48" stroke="#07244d" stroke-width="15" stroke-dasharray="4 4"/>
            <path d="M150 35l44 48-16 39h-56l-16-39z" stroke="#051535" stroke-width="8" fill="currentColor"/>
            <circle cx="150" cy="87" r="26" fill="#052252" stroke="white" stroke-width="3"/>
            <path d="M130 91q10-11 20-4t20-4M133 99q8-10 17-4t17-4" fill="none" stroke="currentColor" stroke-width="5"/>
          </g>
        </svg>
      </div>
      <div class="sb-options">
        <button class="sb-tilt" aria-pressed="false" aria-label="Enable tilt steering">Enable tilt</button>
        <button class="sb-center">Recenter</button>
        <button class="sb-auto" aria-pressed="true">Auto-gas ON</button>
        <button data-key="gas" hidden>Gas</button>
      </div>
      <div class="sb-steer">
        <button data-key="left">◀ Left</button><button data-key="right">Right ▶</button>
      </div>
      <div class="sb-actions">
        <button data-key="shoot">
          <svg viewBox="0 0 64 54" aria-hidden="true">
            <path fill="currentColor" d="M6 15h31l6 6h6v14H28l-6 15H10l5-15H6zM12 4h23v8H12zM52 20h5v16h-5z"/>
            <path stroke="white" stroke-width="4" d="M13 25h20M60 22l4-4m-4 10h4m-4 6 4 4"/>
          </svg>Shoot
        </button>
        <button data-key="boost">
          <svg viewBox="0 0 54 54" aria-hidden="true">
            <path fill="currentColor" d="M28 1C31 18 13 18 17 31Q9 26 11 19C-7 49 30 62 44 45Q56 31 40 17L39 26Q38 9 28 1"/>
            <path fill="#fff6b4" d="M29 24C30 33 17 35 23 47C30 55 45 42 29 24"/>
          </svg>Boost
        </button>
      </div>
    </div>`;

  let unmount;
  function mountController(root, initialRoomCode = '') {
    unmount?.();
    const el = document.createElement('div');
    el.className = 'sb-pad';
    el.innerHTML = panel;
    root.textContent = '';
    root.appendChild(el);
    const find = selector => el.querySelector(selector);
    const form = find('form'), race = find('.sb-race'), input = find('input');
    const status = find('[role=status]'), tilt = find('.sb-tilt'), auto = find('.sb-auto');
    const gas = find('[data-key=gas]'), bars = find('.sb-bars');
    const held = new Map();
    let link, retry, online = false, autoGas = true, disposed = false;
    let active = false, raw = 0, neutral = 0, axis, steer = 0, target = 0, sensorTimer;

    function transmit() {
      if (!online) return;
      const keys = new Set(held.values());
      const touch = Number(keys.has('right')) - Number(keys.has('left'));
      const value = touch || (active ? steer : 0);
      bars.style.transform = 'rotate(' + value*27 + 'deg)';
      link.send({type:'input', steer:value, throttle:+(autoGas || keys.has('gas')),
        boost:keys.has('boost'), shoot:keys.has('shoot'), tiltActive:active});
    }
    const ticker = setInterval(() => {
      steer += (target - steer) * 0.38;
      if (Math.abs(target - steer) < 0.002) steer = target;
      transmit();
    }, 1000/30);
    function releaseAll() {
      held.clear();
      el.querySelectorAll('.pressed').forEach(b => b.classList.remove('pressed'));
      transmit();
    }
    el.oncontextmenu = e => e.preventDefault();
    for (const button of el.querySelectorAll('[data-key]')) {
      button.onpointerdown = e => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        held.set(e.pointerId, button.dataset.key);
        button.classList.add('pressed');
        transmit();
      };
      button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
        if (!held.delete(e.pointerId)) return;
        if (![...held.values()].includes(button.dataset.key)) button.classList.remove('pressed');
        transmit();
      };
    }
    auto.onclick = () => {
      autoGas = !autoGas;
      auto.textContent = 'Auto-gas ' + (autoGas ? 'ON' : 'OFF');
      auto.setAttribute('aria-pressed', String(autoGas));
      gas.hidden = autoGas;
      transmit();
    };
    function orient(event) {
      const angle = (screen.orientation?.angle ?? window.orientation ??
        (innerWidth > innerHeight ? 90 : 0)) % 360;
      const reading = angle % 180 ? event.beta : event.gamma;
      if (!Number.isFinite(reading)) return;
      clearTimeout(sensorTimer);
      raw = (angle === 270 || angle === -90 || Math.abs(angle) === 180) ? -reading : reading;
      if (axis !== angle) {
        axis = angle;
        neutral = steer = 0;
      }
      if (!active) {
        active = true;
        tilt.textContent = 'Tilt ON';
        tilt.setAttribute('aria-pressed', 'true');
      }
      const delta = raw - neutral;
      target = Math.sign(delta) * clamp((Math.abs(delta)-3)/27, 0);
    }
    function stopTilt(label) {
      clearTimeout(sensorTimer);
      window.removeEventListener('deviceorientation', orient);
      active = false;
      target = steer = 0;
      tilt.textContent = label;
      tilt.setAttribute('aria-pressed','false');
      transmit();
    }
    tilt.onclick = async () => {
      if (active) return stopTilt('Enable tilt');
      const sensor = window.DeviceOrientationEvent;
      if (!sensor) return stopTilt('No sensor');
      try {
        if (sensor.requestPermission && await sensor.requestPermission() !== 'granted')
          return stopTilt('Tilt denied');
        if (disposed) return;
        tilt.textContent = 'Tilt…';
        window.addEventListener('deviceorientation', orient);
        clearTimeout(sensorTimer);
        sensorTimer = setTimeout(() => stopTilt('Retry tilt'), 3000);
      } catch { stopTilt('Retry tilt'); }
    };
    find('.sb-center').onclick = () => {
      neutral = raw;
      target = steer = 0;
      transmit();
    };

    function hud(data) {
      for (const field of el.querySelectorAll('[data-stat]')) {
        const key = field.dataset.stat;
        if (data[key] != null) field.textContent = key === 'lap' && data.totalLaps ?
          data.lap + '/' + data.totalLaps : data[key];
      }
      if (data.boostPct != null) {
        const pct = Math.round(clamp(data.boostPct,0,100)) + '%';
        find('.sb-energy i').style.width = pct;
        find('.sb-energy b').textContent = pct;
      }
    }
    function receive(msg) {
      if (msg.type === 'welcome') {
        online = true;
        form.hidden = true;
        race.hidden = false;
        find('.sb-badge b').textContent = 'P' + (msg.slot+1);
        el.style.setProperty('--rider', ['#49faff','#ff627c','#ffdd45','#86ff64'][msg.slot]);
        transmit();
      } else if (msg.type === 'hud' && msg.hud) hud(msg.hud);
    }
    function reset() {
      clearTimeout(retry);
      online = false;
      link?.close();
      releaseAll();
      form.hidden = false;
      race.hidden = true;
    }
    function join() {
      reset();
      const code = input.value.toUpperCase().trim();
      if (code.length !== 4 || [...code].some(c => !alphabet.includes(c))) {
        status.textContent = 'Check the four characters on the TV';
        return;
      }
      input.blur();
      status.textContent = 'Connecting to ' + code + '…';
      link = connect(code, receive, reason => {
        reset();
        if (reason === 'full') status.textContent = 'Room full · Try another code';
        else {
          status.textContent = 'TV unavailable · Retrying…';
          retry = setTimeout(join, 3000);
        }
      });
    }
    input.oninput = () => {
      reset();
      input.value = input.value.toUpperCase().replace(/[^A-Z2-9]/g,'');
      status.textContent = 'Enter the code on the TV';
    };
    form.onsubmit = event => { event.preventDefault(); join(); };
    input.value = initialRoomCode || '';
    if (input.value) join();
    function resume(event) { if (event.persisted && input.value) join(); }
    window.addEventListener('blur', releaseAll);
    window.addEventListener('pagehide', reset);
    window.addEventListener('pageshow', resume);
    unmount = () => {
      disposed = true;
      reset();
      stopTilt('Enable tilt');
      clearInterval(ticker);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('pagehide', reset);
      window.removeEventListener('pageshow', resume);
      el.remove();
    };
    return unmount;
  }
  window.PhoneBridge = {createHost, renderQRCode, isControllerMode, mountController};
})();
