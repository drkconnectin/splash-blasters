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
  const colors = ['#ff3b5c', '#ffc91f', '#9b5cff', '#35d66b', '#ff7a1f', '#22d3ee'];
  const tops = ['mohawk', 'bunny', 'duck', 'leaf'];
  const sensitivity = {Gentle:16, Normal:26, Strong:42};
  const peerOptions = {config:{iceServers:[
    {urls:'stun:stun.l.google.com:19302'},
    {urls:'stun:stun1.l.google.com:19302'},
    {urls:'stun:stun.cloudflare.com:3478'}
  ]}};
  function cleanProfile(data) {
    return {
      name:typeof data?.name === 'string' ? data.name.trim().slice(0,14) : '',
      color:colors.includes(data?.color) ? data.color : '',
      top:tops.includes(data?.top) ? data.top : tops[0]
    };
  }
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


  // Minimal MQTT 3.1.1 over WSS relay fallback for strict/cellular NATs when WebRTC ICE stalls.
  function openRelay(subTopic, onMsg, onOpen) {
    let ws, ping, closed = false;
    const enc = new TextEncoder(), dec = new TextDecoder();
    const u16 = n => [(n >> 8) & 255, n & 255];
    const strBytes = s => { const b = enc.encode(s); return [...u16(b.length), ...b]; };
    function pack(type, payload) {
      let n = payload.length, rem = [];
      do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; rem.push(d); } while (n > 0);
      return new Uint8Array([type, ...rem, ...payload]);
    }
    let buf = new Uint8Array(0);
    function parse(chunk) {
      const next = new Uint8Array(buf.length + chunk.length);
      next.set(buf); next.set(chunk, buf.length); buf = next;
      while (buf.length >= 2) {
        let mul = 1, val = 0, idx = 1, byte;
        do {
          if (idx >= buf.length) return;
          byte = buf[idx++]; val += (byte & 127) * mul; mul *= 128;
        } while (byte & 128);
        if (buf.length < idx + val) return;
        const head = buf[0], body = buf.subarray(idx, idx + val);
        buf = buf.subarray(idx + val);
        const ptype = head >> 4;
        if (ptype === 2) {
          ws.send(pack(0x82, [0, 1, ...strBytes(subTopic), 0]));
          onOpen?.();
        } else if (ptype === 3) {
          const tlen = (body[0] << 8) | body[1];
          const off = 2 + tlen + ((head & 6) ? 2 : 0);
          try { onMsg(JSON.parse(dec.decode(body.subarray(off)))); } catch {}
        }
      }
    }
    try {
      ws = new WebSocket('wss://broker.emqx.io:8084/mqtt', ['mqtt']);
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        if (closed) return ws.close();
        const cid = 'sb-' + randomId(12);
        ws.send(pack(0x10, [...strBytes('MQTT'), 4, 2, 0, 30, ...strBytes(cid)]));
        ping = setInterval(() => { if (ws?.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 20000);
      };
      ws.onmessage = e => { if (!closed) parse(new Uint8Array(e.data)); };
    } catch { return null; }
    return {
      pub(topic, obj) {
        if (closed || !ws || ws.readyState !== 1) return false;
        const payload = enc.encode(JSON.stringify(obj));
        ws.send(pack(0x30, [...strBytes(topic), ...payload]));
        return true;
      },
      close() {
        closed = true; clearInterval(ping);
        try { ws?.close(); } catch {}
      }
    };
  }

  function createHost({onPlayersChange, onInput} = {}) {
    const roomCode = randomId(4);
    const local = channel(roomCode);
    const links = new Map();
    const relayIn = 'sb/v1/' + roomCode + '/in';
    const relayOut = id => 'sb/v1/' + roomCode + '/out/' + id;
    const relay = openRelay(relayIn, data => {
      if (destroyed || !data?.from) return;
      if (data.type === 'join' || (data.type === 'hello' && !links.has(data.from))) join(data.from, 'relay', data.profile);
      else receive(links.get(data.from), data);
    }, () => { if (host.status === 'connecting') notify('ready'); });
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
        relay?.close();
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
      if (link.conn && link.conn !== 'relay') link.conn.close();
      notify();
    }
    function join(id, conn, profile) {
      if (destroyed) return;
      const existing = links.get(id);
      if (existing && existing.conn === conn) {
        existing.send({type:'welcome',slot:existing.player.slot});
        return;
      }
      if (existing) leave(existing);
      const isPeer = conn && conn !== 'relay';
      const send = msg => {
        if (!conn) local.postMessage({...msg,to:id});
        else if (conn === 'relay') relay?.pub(relayOut(id), msg);
        else if (conn.open) conn.send(msg);
      };
      const slot = [0,1,2,3,4,5].find(i => !host.players.some(p => p.slot === i));
      if (slot === undefined) {
        send({type:'full'});
        if (isPeer) setTimeout(() => conn.close(), 500);
        return;
      }
      const player = {slot, peerId:id, connected:true,
        steer:0, throttle:0, boost:false, shoot:false, tiltActive:false};
      applyProfile(player, profile);
      const link = {id, conn, send, player, last:Date.now()};
      links.set(id, link);
      host.players = [...host.players, player].sort((a,b) => a.slot-b.slot);
      if (isPeer) {
        conn.on('data', msg => receive(link, msg));
        conn.on('close', () => leave(link));
        conn.on('error', () => leave(link));
      }
      send({type:'welcome',slot});
      notify();
    }
    function applyProfile(player, data) {
      const profile = cleanProfile(data);
      player.name = profile.name || 'Player ' + (player.slot+1);
      player.color = profile.color || colors[player.slot];
      player.top = profile.top;
    }
    function receive(link, msg) {
      if (!link || links.get(link.id) !== link) return;
      if (msg?.type === 'bye') return leave(link);
      if (msg?.type === 'hello' || msg?.type === 'profile') {
        link.last = Date.now();
        const hello = msg.type === 'hello';
        applyProfile(link.player, hello ? msg.profile : msg);
        if (hello) link.send({type:'welcome',slot:link.player.slot});
        notify();
        return;
      }
      if (msg?.type !== 'input') return;
      link.last = Date.now();
      const p = link.player;
      Object.assign(p, {steer:clamp(msg.steer), throttle:clamp(msg.throttle,0),
        boost:!!msg.boost, shoot:!!msg.shoot, tiltActive:!!msg.tiltActive});
      onInput?.(p.slot, host.getInput(p.slot));
    }
    if (local) local.onmessage = ({data}) => {
      if (!data?.from) return;
      if (data.type === 'join') join(data.from, undefined, data.profile);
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
      try { peer = new window.Peer(roomId(roomCode), peerOptions); }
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
        const accept = () => {
          if (current === peer && !destroyed) join(conn.peer, conn);
          else conn.close();
        };
        if (conn.open) accept();
        else conn.on('open', accept);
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
  function connect(code, profile, receive, failed) {
    let local = channel(code), peer, conn, relay, relayActive = false, closed = false, last = Date.now();
    const id = 'local-' + randomId(16);
    const relayIn = 'sb/v1/' + code + '/in';
    const relayOut = 'sb/v1/' + code + '/out/' + id;
    let helloTimer, relayTimer, welcomed = false;
    function startRelay() {
      if (closed || welcomed || relay) return;
      relay = openRelay(relayOut, msg => {
        if (closed) return;
        if (!welcomed) {
          relayActive = true;
          try { peer?.destroy(); } catch {}
          peer = null; conn = null;
        }
        message(msg);
      }, () => {
        if (closed || welcomed) return;
        const sendHello = () => { if (!closed && !welcomed) relay?.pub(relayIn, {type:'hello', from:id, profile}); };
        clearInterval(helloTimer);
        helloTimer = setInterval(sendHello, 600);
        sendHello();
      });
    }
    const watchdog = setInterval(() => {
      if (Date.now() - last >= 15000) fail();
    }, 500);
    const remote = setTimeout(() => {
      // Release any late local assignment before trying the network.
      local?.postMessage({from:id,type:'bye'});
      local?.close();
      local = null;
      relayTimer = setTimeout(startRelay, 1600);
      if (!window.Peer) return startRelay();
      try { peer = new window.Peer(undefined, peerOptions); } catch { return startRelay(); }
      peer.on('open', () => {
        if (closed || conn) return;
        conn = peer.connect(roomId(code), {reliable:true, serialization:'json'});
        if (!conn) return fail();
        conn.on('data', message);
        conn.on('error', fail);
        conn.on('close', fail);
        const hello = () => send({type:'hello', profile});
        function begin() {
          if (closed || welcomed || helloTimer) return;
          helloTimer = setInterval(hello, 600);
          hello();
        }
        if (conn.open) begin();
        else conn.on('open', begin);
      });
      peer.on('error', () => { if (!conn?.open && !relayActive) startRelay(); });
      peer.on('close', () => { if (!relayActive && !welcomed) startRelay(); });
    }, local ? 350 : 0);
    if (local) {
      local.onmessage = ({data}) => {
        if (local && data?.to === id) message(data);
      };
      local.postMessage({from:id,type:'join',profile});
    }
    function message(msg) {
      if (closed || !msg) return;
      if (msg.type === 'bye' || msg.type === 'full') return fail(msg.type);
      if (msg.type === 'welcome') {
        if (welcomed) return;
        welcomed = true;
        clearInterval(helloTimer);
        clearTimeout(remote);
      }
      // Pulses and HUD traffic cannot confirm a slot or extend the join deadline.
      if (!welcomed) return;
      last = Date.now();
      receive(msg);
    }
    function send(msg) {
      if (closed) return;
      if (local) local.postMessage({...msg,from:id});
      else if (relayActive && relay) relay.pub(relayIn, {...msg,from:id});
      else if (conn?.open) conn.send(msg);
    }
    function close() {
      if (closed) return;
      send({type:'bye'});
      closed = true;
      clearInterval(watchdog);
      clearInterval(helloTimer);
      clearTimeout(remote);
      clearTimeout(relayTimer);
      local?.close();
      relay?.close();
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
      <div class="sb-profile">
        <label>Name<input maxlength="14" placeholder="Player" autocomplete="off" enterkeyhint="done"></label>
        <button type="button" class="sb-color">Color <i></i></button>
        <button type="button" class="sb-top">Hat <b></b></button>
      </div>
      <button type="submit">Join</button>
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
        <button class="sb-edit" aria-expanded="false">Edit</button>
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
      <div class="sb-meter"><span>Tilt</span><div><i></i></div><b>0%</b></div>
      <div class="sb-presets" role="group" aria-label="Tilt sensitivity">
        ${Object.keys(sensitivity).map(label => `<button>${label}</button>`).join('')}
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
    const meter = find('.sb-meter i'), percent = find('.sb-meter b');
    const editor = find('.sb-profile'), edit = find('.sb-edit'), name = find('.sb-profile input');
    const presets = el.querySelectorAll('.sb-presets button');
    const held = new Map();
    let link, retry, online = false, autoGas = true, disposed = false;
    let active = false, raw = 0, neutral = 0, axis, steer = 0, target = 0, sensorTimer;

    let settings;
    try { settings = JSON.parse(localStorage.getItem('sb_controller')); } catch {}
    const profile = cleanProfile(settings);
    let preset = Object.keys(sensitivity).includes(settings?.preset) ? settings.preset : 'Normal';
    let slot = 0;
    function save() {
      try { localStorage.setItem('sb_controller', JSON.stringify({...profile, preset})); } catch {}
    }
    function renderProfile() {
      const color = profile.color || colors[slot];
      el.style.setProperty('--rider', color);
      find('.sb-color').setAttribute('aria-label', 'Color: ' +
        ['Red','Yellow','Purple','Green','Orange','Cyan'][colors.indexOf(color)]);
      find('.sb-top b').textContent = profile.top[0].toUpperCase() + profile.top.slice(1);
    }
    function syncProfile() {
      renderProfile();
      if (online) link.send({type:'profile', ...profile, color:profile.color || colors[slot]});
    }
    function updateProfile() {
      save();
      syncProfile();
    }
    name.value = profile.name;
    name.oninput = () => {
      profile.name = name.value.trim();
      updateProfile();
    };
    find('.sb-color').onclick = () => {
      profile.color = colors[(colors.indexOf(profile.color || colors[slot])+1) % colors.length];
      updateProfile();
    };
    find('.sb-top').onclick = () => {
      profile.top = tops[(tops.indexOf(profile.top)+1) % tops.length];
      updateProfile();
    };
    edit.onclick = () => {
      editor.hidden = !editor.hidden;
      edit.textContent = editor.hidden ? 'Edit' : 'Done';
      edit.setAttribute('aria-expanded', String(!editor.hidden));
    };
    renderProfile();
    function renderSensitivity() {
      for (const button of presets)
        button.setAttribute('aria-pressed', String(button.textContent === preset));
    }
    for (const button of presets) button.onclick = () => {
      preset = button.textContent;
      renderSensitivity();
      save();
      if (active) updateTarget();
    };
    renderSensitivity();

    function transmit() {
      if (!online) return;
      const keys = new Set(held.values());
      const touch = Number(keys.has('right')) - Number(keys.has('left'));
      const value = touch || (active ? steer : 0);
      bars.style.transform = 'rotate(' + value*27 + 'deg)';
      const pct = Math.round(value * 100);
      meter.style.width = Math.abs(pct)/2 + '%';
      meter.style.left = 50 + Math.min(0,pct)/2 + '%';
      const label = (pct < 0 ? '◀ ' : '') + Math.abs(pct) + '%' + (pct > 0 ? ' ▶' : '');
      if (percent.textContent !== label) percent.textContent = label;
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
      updateTarget();
    }
    function updateTarget() {
      const delta = raw - neutral;
      target = Math.sign(delta) * clamp((Math.abs(delta)-3)/(sensitivity[preset]-3), 0);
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
        slot = msg.slot;
        editor.hidden = true;
        race.appendChild(editor);
        syncProfile();
        transmit();
      } else if (msg.type === 'hud' && msg.hud) hud(msg.hud);
    }
    function reset() {
      clearTimeout(retry);
      online = false;
      link?.close();
      releaseAll();
      if (editor.parentNode === race) {
        form.insertBefore(editor, find('[type=submit]'));
        editor.hidden = false;
        edit.textContent = 'Edit';
        edit.setAttribute('aria-expanded', 'false');
      }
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
      link = connect(code, profile, receive, reason => {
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
