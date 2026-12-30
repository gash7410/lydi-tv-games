// Τηλεόραση: δωμάτιο PeerJS, lobby, σειρές, βαθμολογία
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);

  // ---------- ήχοι (συνθετικοί, χωρίς αρχεία) ----------
  let ac = null;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type = 'sine', vol = 0.2, f2 = null, delay = 0) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, f1, f2, vol, delay = 0) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + delay, n = Math.round(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4) + (dur > 1 ? dur / 2 : 0)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  }
  const SFX = {
    throw: () => tone(500, 0.18, 'triangle', 0.12, 1400),
    bounce: () => tone(950, 0.06, 'sine', 0.25),
    tick: () => tone(1500, 0.05, 'square', 0.06),
    rim: () => tone(1300, 0.12, 'triangle', 0.18, 900),
    sink: () => { tone(700, 0.25, 'sine', 0.3, 140); [880, 1108, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, null, 0.15 + i * 0.08)); },
    miss: () => tone(220, 0.3, 'sine', 0.1, 140),
    join: () => { tone(660, 0.1, 'triangle', 0.15); tone(990, 0.12, 'triangle', 0.15, null, 0.09); },
    win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.13)),
    count: () => tone(660, 0.14, 'square', 0.08),
    go: () => { tone(990, 0.3, 'square', 0.1); tone(1320, 0.3, 'triangle', 0.12, null, 0.05); },
    blip: () => tone(420, 0.09, 'triangle', 0.12),
    star: () => { tone(1200, 0.12, 'triangle', 0.2); tone(1800, 0.2, 'triangle', 0.16, null, 0.06); },
    buzz: () => tone(130, 0.35, 'sawtooth', 0.12, 90),
    point: () => [784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, null, i * 0.07)),
    pump: () => tone(300 + Math.random() * 60, 0.07, 'triangle', 0.1, 520),
    pop: () => { tone(160, 0.25, 'sawtooth', 0.3, 40); tone(2400, 0.08, 'square', 0.15, 600); },
    deflate: () => tone(900, 0.9, 'sawtooth', 0.05, 160),
    dash: () => tone(260, 0.18, 'triangle', 0.14, 700),
    bump: () => tone(180, 0.12, 'square', 0.14, 90),
    splat: () => { tone(260, 0.16, 'sawtooth', 0.16, 70); tone(900, 0.07, 'square', 0.05, 200, 0.02); },
    gun: () => { tone(120, 0.35, 'sawtooth', 0.35, 40); tone(2000, 0.06, 'square', 0.2, 300); },
    step: () => tone(170 + Math.random() * 40, 0.05, 'triangle', 0.12, 90),
    finish: () => [659, 880, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.08)),
    zap: () => tone(1700, 0.05, 'square', 0.025, 500),
    boom: () => { tone(200, 0.28, 'sawtooth', 0.16, 40); tone(90, 0.35, 'square', 0.08, 30, 0.02); },
    pwr: () => [523, 784, 1046, 1568].forEach((f, i) => tone(f, 0.09, 'square', 0.07, null, i * 0.05)),
    hurt: () => { tone(600, 0.5, 'square', 0.12, 60); tone(140, 0.5, 'sawtooth', 0.14, 40, 0.05); },
    blow: () => { // ριπή αέρα
      const a = audio(); if (!a) return;
      const n = Math.round(a.sampleRate * 0.5), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(500, a.currentTime); f.frequency.exponentialRampToValueAtTime(2200, a.currentTime + 0.4);
      g.gain.value = 0.35; s.connect(f).connect(g).connect(a.destination); s.start();
    },
    // σκάσιμο φούσκας, από μικρή (1) σε μεγάλη (3)
    bub1: () => { tone(1100, 0.1, 'sine', 0.26, 2400); tone(2600, 0.05, 'triangle', 0.1, 900, 0.03); },
    bub2: () => { tone(620, 0.13, 'sine', 0.3, 1700); tone(1900, 0.06, 'triangle', 0.1, 600, 0.04); },
    bub3: () => { tone(300, 0.18, 'sine', 0.36, 1000); tone(1300, 0.08, 'triangle', 0.12, 380, 0.05); },
    // Σπρωξίματα: θόρυβος με φίλτρο (πηλός, νερό, κύμα)
    thud: () => { noise(0.22, 420, 90, 0.7); tone(110, 0.2, 'sine', 0.35, 45); },
    crack: () => { noise(0.07, 2600, 900, 0.3); noise(0.12, 1500, 400, 0.25, 0.09); },
    slip: () => tone(420, 0.45, 'sine', 0.16, 1500),
    charge: () => tone(140, 0.8, 'triangle', 0.07, 420),
    spray: () => noise(0.35, 1400, 3200, 0.22),
    wave: () => noise(1.7, 260, 1100, 0.4),
    // Πάντα ξέρω!: ροχαλητό, ρέψιμο, παντόφλα, περιστέρι, φανφάρα και οι φωνές των ζώων
    snore: () => { tone(70, 0.75, 'sawtooth', 0.09, 125); tone(1500, 0.55, 'sine', 0.03, 700, 0.95); },
    snort: () => { tone(120, 0.16, 'sawtooth', 0.16, 240); tone(210, 0.2, 'sawtooth', 0.14, 90, 0.17); },
    burp: () => { tone(105, 0.5, 'sawtooth', 0.2, 58); tone(74, 0.42, 'square', 0.08, 46, 0.1); },
    slap: () => { noise(0.09, 2200, 500, 0.8); tone(1500, 0.5, 'sine', 0.08, 900, 0.1); },
    coo: () => [0, 0.32, 0.64].forEach((t) => tone(330, 0.24, 'sine', 0.2, 260, t)),
    glitch: () => [900, 210, 1500, 130, 700].forEach((f, i) => tone(f, 0.07, 'square', 0.08, f / 2, i * 0.08)),
    fanfare: () => [523, 523, 523, 698, 880].forEach((f, i) => tone(f, i > 2 ? 0.3 : 0.1, 'square', 0.07, null, i * 0.11)),
    jingle: () => [659, 784, 1046, 784, 880, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.17, null, i * 0.15)),
    cry0: () => { tone(700, 0.09, 'square', 0.08, 1300); tone(700, 0.11, 'square', 0.08, 1400, 0.15); },
    cry1: () => { tone(230, 0.16, 'sawtooth', 0.16, 340); tone(230, 0.2, 'sawtooth', 0.16, 330, 0.24); },
    cry2: () => { tone(430, 0.18, 'sine', 0.24, 400); tone(430, 0.5, 'sine', 0.24, 330, 0.26); },
    cry3: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone(i % 2 ? 390 : 460, 0.1, 'sawtooth', 0.12, i % 2 ? 450 : 390, i * 0.08)),
    splash: () => { tone(500, 0.4, 'sine', 0.2, 80); tone(1500, 0.25, 'triangle', 0.05, 300, 0.05); },
  };
  addEventListener('keydown', audio, { once: true });
  addEventListener('pointerdown', audio, { once: true });

  // ---------- κατάσταση ----------
  const S = { phase: 'lobby', game: localStorage.getItem('tvp_game') || 'cups', players: [], turn: 0, cupsPerRack: 10, winner: null };
  if (!TVP.GAMES.some((g) => g.id === S.game)) S.game = 'cups';
  const meta = (id) => TVP.GAMES.find((g) => g.id === (id || S.game));
  const MAX_RUN = 3; // πόσες φορές ρίχνει κάποιος στη σειρά όσο βάζει
  const byConn = new Map();
  let peer = null, roomCode = '';

  const game = new CupsGame($('#stage'), {
    sfx: (n) => SFX[n] && SFX[n](),
    onSink: (i) => {
      const p = S.players[S.turn];
      banner(i.extra ? 'ΧΡΥΣΟ! Δύο μαζί!' : i.gold ? 'ΧΡΥΣΟ!' : 'ΜΠΗΚΕ!', i.gold ? '#ffc93d' : p && p.color.hex);
      if (p) send(p, { type: 'result', made: true, gold: i.gold, two: i.extra });
      renderPlayers(); broadcast();
    },
    onMiss: (i) => {
      const p = S.players[S.turn], by = game.blown && game.blown.name;
      if (p) send(p, { type: 'result', made: false, how: i.how, far: i.far, by });
      broadcast();
    },
    onThrowDone,
  });
  game.setDemo(true);

  // ---------- μικρά παιχνίδια (κοινός καμβάς #stage2) ----------
  const minis = {};
  let mini = null, parts = [];
  const miniHooks = {
    sfx: (n) => SFX[n] && SFX[n](),
    banner: (t, c, sticky) => banner(t, c, sticky),
    send: (p, m) => send(p, m),
    update: () => broadcast(),
    onOver: (res) => miniOver(res),
    audio: () => audio(),
  };
  for (const id of Object.keys(Mini.games)) minis[id] = new Mini.games[id]($('#stage2'), miniHooks);
  const partOf = (p) => parts.find((x) => x.p === p);

  // ---------- δίκτυο ----------
  let reuseTries = 0;
  function startPeer() {
    const saved = localStorage.getItem('tvp_room');
    roomCode = saved && reuseTries < 4 ? saved : String(1000 + Math.floor(Math.random() * 9000));
    localStorage.setItem('tvp_room', roomCode);
    setNet('Σύνδεση στον server…');
    peer = new Peer(TVP.PREFIX + roomCode, TVP.peerOptions);
    peer.on('open', () => { showRoom(); setNet(''); });
    peer.on('connection', (conn) => {
      conn.on('data', (d) => onMsg(conn, d));
      conn.on('close', () => onClose(conn));
      conn.on('error', () => onClose(conn));
    });
    // ήχος από κινητό (Καραόκε): το κινητό «καλεί» την τηλεόραση με το μικρόφωνό του
    peer.on('call', (call) => {
      const cid = String((call.metadata && call.metadata.cid) || '');
      const p = S.players.find((x) => x.cid === cid);
      if (p && mini && mini.onCall && S.phase === 'play') mini.onCall(partOf(p), call);
      else try { call.close(); } catch (e) {}
    });
    peer.on('disconnected', () => { setNet('Επανασύνδεση…'); setTimeout(() => peer && !peer.destroyed && peer.reconnect(), 1500); });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // ο ίδιος κωδικός μπορεί να μένει «πιασμένος» λίγα δευτερόλεπτα μετά από ανανέωση
        peer.destroy(); reuseTries++;
        return setTimeout(startPeer, reuseTries < 4 ? 2500 : 0);
      }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        setNet('Πρόβλημα σύνδεσης — νέα προσπάθεια…');
        setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 3000);
      }
    });
  }

  function controllerURL() {
    const u = new URL('controller.html', TVP.isApp ? TVP.WEB_URL : location.href);
    u.search = '?r=' + roomCode;
    return u.href;
  }

  function showRoom() {
    const url = controllerURL();
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const img = new Image(); img.alt = 'QR για σύνδεση κινητού'; img.src = qr.createDataURL(8, 2);
    $('#qr').replaceChildren(img);
    $('#code').textContent = roomCode;
    $('#hudCode').textContent = roomCode;
  }

  function setNet(t) { $('#netStatus').textContent = t; }

  function send(p, msg) { if (p && p.conn && p.conn.open) try { p.conn.send(msg); } catch (e) {} }

  function onMsg(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.type === 'dbg') return window.TVDBG && TVDBG.handle(conn, d);
    const p = byConn.get(conn);
    if (p) { p.seen = performance.now(); if (p.away) comeBack(p); }
    switch (d.type) {
      case 'join': return join(conn, d);
      case 'start': if (p && isHost(p) && (S.phase === 'lobby' || S.phase === 'over')) startGame(); return;
      case 'lobby': if (p && isHost(p) && S.phase === 'over') toLobby(); return;
      case 'quit': if (p && isHost(p) && (S.phase === 'play' || S.phase === 'over')) { toLobby(); banner(`Το παιχνίδι σταμάτησε (${p.name})`); } return;
      case 'leave': try { conn.close(); } catch (e) {} onClose(conn); return;
      case 'pick': if (p && isHost(p) && (S.phase === 'lobby' || S.phase === 'over')) pickGame(d.game); return;
      case 'pong': if (p && typeof d.t === 'number') { const r = performance.now() - d.t; if (r >= 0 && r < 3000) p.rtt = p.rtt == null ? r : p.rtt * 0.7 + r * 0.3; } return;
      case 'tap': case 'jump': case 'move': case 'joy': case 'dash': case 'ans': case 'toss': case 'card': case 'mic': case 'extra':
        if (p && mini && S.phase === 'play') mini.input(partOf(p), d, performance.now());
        return;
      case 'blow': if (p && S.phase === 'play' && !mini && !isTurn(p)) blow(p, d.d < 0 ? -1 : 1); return;
      case 'aim':
        if (p && mini && S.phase === 'play') mini.input(partOf(p), d, performance.now());
        else if (p && isTurn(p)) game.setAim(d.ax, d.p);
        return;
      case 'throw':
        if (p && isTurn(p) && game.throw(d.ax, d.p)) { hideBanner(); broadcast(); }
        return;
    }
  }

  function join(conn, d) {
    const cid = String(d.cid || '').slice(0, 40);
    const name = (String(d.name || '').trim() || 'Παίκτης').slice(0, 12);
    let p = S.players.find((x) => x.cid === cid);
    if (p) {
      if (p.conn && p.conn !== conn) { byConn.delete(p.conn); try { p.conn.close(); } catch (e) {} }
      p.conn = conn; p.connected = true; p.name = name; p.away = false; p.seen = 0;
    } else {
      if (S.phase !== 'lobby') return conn.send({ type: 'reject', reason: 'Το παιχνίδι έχει ήδη ξεκινήσει. Περίμενε τον επόμενο γύρο.' });
      if (S.players.length >= 4) return conn.send({ type: 'reject', reason: 'Το δωμάτιο είναι γεμάτο (4 παίκτες).' });
      const used = S.players.map((x) => x.color.hex);
      const color = TVP.COLORS.find((c) => !used.includes(c.hex));
      p = { cid, name, color, conn, connected: true, cups: [], throws: 0, made: 0, run: 0, blow: true };
      S.players.push(p);
      SFX.join();
    }
    byConn.set(conn, p);
    renderAll();
    broadcast();
    // αν ήταν η σειρά του και η κίνηση είχε σταματήσει, συνέχισε
    if (S.phase === 'play' && !mini && game.state === 'idle' && S.players[S.turn] === p) beginTurn();
  }

  function onClose(conn) {
    const p = byConn.get(conn);
    byConn.delete(conn);
    if (!p || p.conn !== conn) return;
    p.connected = false; p.conn = null;
    if (S.phase === 'lobby') S.players.splice(S.players.indexOf(p), 1);
    else if (S.phase === 'play' && mini) { const q = partOf(p); if (q) { q.jx = q.jy = 0; } }
    else if (S.phase === 'play' && S.players[S.turn] === p && game.state === 'aiming') nextTurn();
    renderAll(); broadcast();
  }

  // κινητό που κλείδωσε ή έχασε το Wi‑Fi: η σύνδεση φαίνεται ανοιχτή, αλλά δεν απαντά στα ping
  const AWAY_MS = 8000;
  const here = (p) => p.connected && !p.away;
  let lastTick = 0;
  function checkAway() {
    const now = performance.now(), slept = now - lastTick > 4000; // αν «κοιμήθηκε» η ίδια η TV, μη ρίξεις το φταίξιμο στα κινητά
    lastTick = now;
    if (slept) return S.players.forEach((p) => { if (p.seen) p.seen = now; });
    if (S.phase !== 'play') return;
    if (mini) { // τα παιχνίδια με σειρά παίζουν μόνα τους για όποιον χάθηκε, αντί να τον περιμένουν
      const lost = S.players.filter((q) => here(q) && q.seen && now - q.seen >= AWAY_MS);
      if (lost.length) { lost.forEach((q) => { q.away = true; }); renderAll(); broadcast(); }
      return;
    }
    const p = S.players[S.turn];
    if (!p || !here(p) || !p.seen || now - p.seen < AWAY_MS || game.state !== 'aiming') return;
    p.away = true; nextTurn(); renderAll();
  }
  function comeBack(p) {
    p.away = false; renderAll();
    if (S.phase === 'play' && !mini && game.state === 'idle') beginTurn();
    else broadcast();
  }

  const isHost = (p) => S.players.find((x) => x.connected) === p;
  const isTurn = (p) => S.phase === 'play' && !mini && S.players[S.turn] === p;
  const left = (p) => p.cups.filter((c) => c.alive).length;

  function stateFor(p) {
    const cur = S.players[S.turn];
    const q = mini ? partOf(p) : null;
    return {
      type: 'state', phase: S.phase, code: roomCode, game: S.game,
      ctrl: S.phase !== 'play' ? null : q ? mini.ctrl(q) : !mini && S.game === 'cups' ? cupsCtrl(p) : null,
      score: q ? { v: q.score, of: mini.WIN } : null,
      me: { name: p.name, color: p.color, index: S.players.indexOf(p) },
      host: isHost(p), count: S.players.length,
      yourTurn: isTurn(p) && game.state === 'aiming',
      current: cur && S.phase === 'play' && !mini ? { name: cur.name, color: cur.color } : null,
      left: p.cups.length ? left(p) : S.cupsPerRack, total: S.cupsPerRack,
      winner: S.winner ? { name: S.winner.name, color: S.winner.color, me: S.winner === p } : null,
    };
  }
  // ό,τι χρειάζεται το κινητό στα ποτηράκια (τα παλιά χειριστήρια το αγνοούν και παίζουν όπως πριν)
  function cupsCtrl(p) {
    return {
      mode: 'cups', rack: p.cups.map((c) => [+c.x.toFixed(2), +c.z.toFixed(2), c.alive ? 1 : 0, c.gold && c.alive ? 1 : 0]),
      run: p.run || 0, max: MAX_RUN, mine: S.players[S.turn] === p, aim: game.state === 'aiming', live: game.state === 'flying', blow: !!p.blow,
      map: CupsGame.MAP,
    };
  }
  // «ΦΥΣΑ!»: όποιος περιμένει σπρώχνει το μπαλάκι, μία φορά μέχρι να ξαναρίξει ο ίδιος
  function blow(p, dir) {
    const now = performance.now();
    if (!p.blow || now < (p.blowLock || 0)) return;
    const r = game.blow(dir, { name: p.name });
    if (r === 'ok') { p.blow = false; banner(`${p.name}: ΦΟΥΟΥ!`, p.color.hex); renderPlayers(); broadcast(); }
    else if (r === 'early') p.blowLock = now + 1200; // όποιος πατάει συνέχεια χάνει την ευκαιρία
    send(p, { type: 'blow', r });
  }
  function broadcast() { S.players.forEach((p) => send(p, stateFor(p))); }

  // ---------- ροή παιχνιδιού ----------
  function startGame() {
    if (!S.players.some((p) => p.connected)) return;
    audio();
    S.players = S.players.filter((p) => p.connected);
    if (mini) { mini.end(); mini = null; }
    if (S.game !== 'cups') return startMini();
    game.paused = false; $('#stage').hidden = false; $('#playersBar').hidden = false;
    S.players.forEach((p) => { p.cups = CupsGame.rack(S.cupsPerRack); p.throws = 0; p.made = 0; p.run = 0; p.blow = true; p.blowLock = 0; });
    S.phase = 'play'; S.turn = 0; S.winner = null;
    $('#lobby').hidden = true; $('#over').hidden = true; $('#hud').hidden = false; $('#hud').classList.add('cups'); $('#hud').dataset.game = S.game;
    beginTurn();
  }

  function beginTurn() {
    const p = S.players[S.turn];
    if (!p) return;
    if (!here(p)) {
      if (!S.players.some(here)) { game.freeze(); banner('Αναμονή για παίκτες…'); return; }
      return nextTurn();
    }
    if (!p.run) {
      p.blow = true;
      if (!p.cups.some((c) => c.gold && !c.alive)) CupsGame.moveGold(p.cups);
    }
    game.setTurn(p);
    banner(p.run ? 'Μπήκε! Ξαναρίξε' : S.players.length > 1 ? `Σειρά: ${p.name}` : `Ρίξε, ${p.name}!`, p.color.hex, true);
    renderPlayers(); broadcast();
  }

  function onThrowDone(made) {
    const p = S.players[S.turn];
    if (!p) return;
    p.throws++; if (made) p.made++;
    if (left(p) === 0) return win(p);
    if (made && here(p) && ++p.run < MAX_RUN) return beginTurn(); // μπήκε: ξαναρίχνει
    p.run = 0;
    nextTurn();
  }

  function nextTurn() {
    const n = S.players.length;
    if (S.players[S.turn]) S.players[S.turn].run = 0;
    for (let i = 1; i <= n; i++) {
      const j = (S.turn + i) % n;
      if (here(S.players[j])) { S.turn = j; return beginTurn(); }
    }
    beginTurn();
  }

  function startMini() {
    parts = S.players.map((p) => ({ name: p.name, color: p.color, p, bot: false }));
    if (parts.length === 1 && !(meta() || {}).solo) {
      // μόνος σου; παίζεις με ένα ρομπότ (εκτός αν το παιχνίδι παίζεται και ατομικά)
      const used = parts.map((q) => q.color.hex);
      parts.push({ name: 'Ρομπότ', color: TVP.COLORS.find((c) => !used.includes(c.hex)), p: null, bot: true });
    }
    S.phase = 'play'; S.winner = null;
    try { window.TVDBG && TVDBG.mark('ξεκινά παιχνίδι ' + S.game + ' με ' + parts.length + ' παίκτες'); } catch (e) {}
    mini = minis[S.game];
    game.freeze(); game.paused = true; $('#stage').hidden = true;
    $('#lobby').hidden = true; $('#over').hidden = true; $('#hud').hidden = false; $('#hud').classList.remove('cups'); $('#hud').dataset.game = S.game; $('#playersBar').hidden = true;
    mini.begin(parts);
    broadcast();
  }

  function miniOver(res) {
    S.phase = 'over'; S.winner = res.winner.p || res.winner;
    hideBanner();
    showOver(res.winner, res.stats, res.rank, res.title, res.icon);
    broadcast();
  }

  function showOver(w, stats, rank, title, icon) {
    $('.over-k').textContent = title || 'Νικητής';
    $('.trophy').textContent = icon || '🏆';
    $('#winName').textContent = w.name; $('#winName').style.color = w.color.hex;
    $('#winStats').textContent = stats;
    $('#rank').replaceChildren(...rank.map((q, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="dot"></span><b></b><span class="st"></span>`;
      li.querySelector('.dot').style.background = q.color.hex;
      li.querySelector('b').textContent = `${i + 1}. ${q.name}`;
      li.querySelector('.st').textContent = q.st;
      return li;
    }));
    setTimeout(() => { if (S.phase === 'over') { $('#over').hidden = false; $('#btnAgain').focus(); } }, 1200);
  }

  function win(p) {
    S.phase = 'over'; S.winner = p;
    game.freeze(); game.celebrate(p.color.hex); SFX.win();
    hideBanner();
    const rank = [...S.players].sort((a, b) => left(a) - left(b) || a.throws - b.throws);
    showOver(p, `Καθάρισε όλα τα ποτηράκια σε ${p.throws} ρίψεις`,
      rank.map((q) => ({ name: q.name, color: q.color, st: `${S.cupsPerRack - left(q)}/${S.cupsPerRack} ποτηράκια · ${q.throws} ρίψεις` })));
    renderPlayers(); broadcast();
  }

  function toLobby() {
    try { window.TVDBG && TVDBG.mark('επιστροφή στο μενού'); } catch (e) {}
    $('#quit').hidden = true;
    S.phase = 'lobby'; S.winner = null;
    S.players = S.players.filter((p) => p.connected);
    S.players.forEach((p) => (p.cups = []));
    if (mini) { mini.end(); mini = null; }
    game.paused = false; $('#stage').hidden = false;
    $('#over').hidden = true; $('#hud').hidden = true; $('#lobby').hidden = false;
    game.setDemo(true);
    renderAll(); broadcast();
    $('#btnStart').focus();
  }

  // ---------- UI ----------
  let bannerT = null;
  function banner(text, color, sticky) {
    const b = $('#banner');
    b.textContent = text; b.style.setProperty('--c', color || '#fff');
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerT);
    if (!sticky) bannerT = setTimeout(hideBanner, 1400);
  }
  function hideBanner() { $('#banner').classList.remove('show'); }

  function renderSlots() {
    const el = $('#slots'); el.replaceChildren();
    for (let i = 0; i < 4; i++) {
      const p = S.players[i], d = document.createElement('div');
      d.className = 'slot' + (p ? ' on' : '');
      const c = p ? p.color.hex : TVP.COLORS[i].hex;
      d.style.setProperty('--c', c);
      d.innerHTML = `<div class="av"></div><div class="nm"></div>`;
      d.querySelector('.av').textContent = p ? p.name.slice(0, 1).toUpperCase() : '+';
      d.querySelector('.nm').textContent = p ? p.name : 'Ελεύθερη θέση';
      el.appendChild(d);
    }
    $('#btnStart').disabled = !S.players.length;
    $('#startHint').textContent = S.players.length
      ? 'Πάτα «Έναρξη» με το τηλεχειριστήριο ή από το κινητό του παίκτη 1.'
      : 'Περιμένουμε τον πρώτο παίκτη…';
  }

  function renderPlayers() {
    const el = $('#playersBar'); el.replaceChildren();
    S.players.forEach((p, i) => {
      const d = document.createElement('div');
      d.className = 'pl' + (i === S.turn && S.phase === 'play' ? ' cur' : '') + (here(p) ? '' : ' off');
      d.style.setProperty('--c', p.color.hex);
      const cur = i === S.turn && S.phase === 'play';
      // μικρογραφία της τριάδας του, όπως είναι και στο τραπέζι
      const rows = new Map();
      p.cups.forEach((c) => rows.set(c.z, (rows.get(c.z) || '') + `<i class="${c.alive ? (c.gold ? 'gold' : '') : 'gone'}"></i>`));
      const dots = [...rows.entries()].sort((a, b) => b[0] - a[0]).map((r) => `<div>${r[1]}</div>`).join('');
      const run = cur && S.players.length > 1 ? `<div class="run">${[0, 1, 2].map((k) => `<i class="${k < p.run ? 'in' : k === p.run ? 'now' : ''}"></i>`).join('')}</div>` : '';
      d.innerHTML = `<div class="nm"></div><div class="dots">${dots}</div><div class="lf"></div>${run}${!cur && S.players.length > 1 ? `<div class="air${p.blow ? '' : ' used'}">${p.blow ? 'ΦΥΣΑ έτοιμο' : 'ΦΥΣΑ ✕'}</div>` : ''}`;
      d.querySelector('.nm').textContent = p.name + (here(p) ? '' : ' (εκτός)');
      d.querySelector('.lf').textContent = left(p) === 1 ? 'Μένει 1' : `Μένουν ${left(p)}`;
      el.appendChild(d);
    });
  }
  function renderAll() { renderSlots(); renderPlayers(); }

  $('#btnStart').addEventListener('click', startGame);
  $('#btnCups').addEventListener('click', () => {
    S.cupsPerRack = S.cupsPerRack === 10 ? 6 : S.cupsPerRack === 6 ? 3 : 10;
    $('#btnCups').textContent = `Ποτηράκια: ${S.cupsPerRack}`;
    broadcast();
  });
  if (TVP.isApp) $('#btnFull').hidden = true; // η εφαρμογή είναι ήδη σε πλήρη οθόνη
  $('#btnFull').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
  });
  $('#btnAgain').addEventListener('click', startGame);
  $('#btnLobby').addEventListener('click', toLobby);

  // πλοήγηση με τα βελάκια του τηλεχειριστηρίου Android TV (χωρική: πάει στο πιο κοντινό κουμπί προς τα εκεί)
  // ---------- έξοδος από το παιχνίδι (κουμπί στο πάνω μέρος ή «Πίσω» του τηλεχειριστηρίου) ----------
  function askQuit() {
    if (S.phase !== 'play') return;
    $('#quit').hidden = false; $('#btnQuitNo').focus();
  }
  function closeQuit() { $('#quit').hidden = true; $('#btnQuit').blur(); }
  $('#btnQuit').addEventListener('click', askQuit);
  $('#btnQuitYes').addEventListener('click', toLobby);
  $('#btnQuitNo').addEventListener('click', closeQuit);
  // «Πίσω» του τηλεχειριστηρίου (το καλεί το MainActivity). Επιστρέφει 'exit' ΜΟΝΟ όταν είμαστε ήσυχα στο μενού·
  // οτιδήποτε άλλο (true, σφάλμα, άγνωστη κατάσταση) σημαίνει ότι η εφαρμογή ΔΕΝ κλείνει.
  let lastGameBack = 0;
  const mark = (m) => { try { window.TVDBG && TVDBG.mark(m); } catch (e) {} };
  window.tvBack = function () {
    const where = `φάση ${S.phase}, παράθυρο ${$('#quit').hidden ? 'κλειστό' : 'ανοιχτό'}`;
    let r = true;
    if (!$('#quit').hidden) closeQuit();
    else if (S.phase === 'play') askQuit();
    else if (S.phase === 'over') toLobby();
    else if (S.phase === 'lobby' && !$('#lobby').hidden && Date.now() - lastGameBack > 2500) r = 'exit';
    if (r !== 'exit') lastGameBack = Date.now();
    mark(`«Πίσω» (${where}) → ${r === 'exit' ? 'κλείνει η εφαρμογή' : 'μένει'}`);
    return r;
  };
  addEventListener('keydown', (e) => {
    if (['Escape', 'Backspace', 'GoBack', 'BrowserBack'].includes(e.key) && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault(); window.tvBack();
      return;
    }
    // στο παιχνίδι, ΟΚ ή βελάκι στο τηλεχειριστήριο φέρνει το κουμπί «Έξοδος»
    if (S.phase === 'play' && $('#quit').hidden && ['Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      if (document.activeElement !== $('#btnQuit')) { e.preventDefault(); $('#btnQuit').focus(); }
      return;
    }
  });

  addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key];
    if (!dir) return;
    const btns = [...document.querySelectorAll('section:not([hidden]) .btn:not(:disabled):not([hidden])')];
    if (!btns.length) return;
    e.preventDefault();
    const cur = document.activeElement;
    if (!btns.includes(cur)) return btns[0].focus();
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const b of btns) {
      if (b === cur) continue;
      const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
      const ok = dir === 'r' ? dx > 4 : dir === 'l' ? dx < -4 : dir === 'd' ? dy > 4 : dy < -4;
      if (!ok) continue;
      const h = dir === 'l' || dir === 'r';
      const sc = (h ? Math.abs(dx) : Math.abs(dy)) + (h ? Math.abs(dy) : Math.abs(dx)) * 2.5;
      if (sc < bs) { bs = sc; best = b; }
    }
    if (best) best.focus();
  });

  // ---------- επιλογή παιχνιδιού ----------
  const ICONS = {
    pandagazi: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#ff8a2e"/><path d="M10 8v44" stroke="#1c1a2b" stroke-width="4" stroke-linecap="round"/><path d="M12 9h42v26H12z" fill="#fff" stroke="#1c1a2b" stroke-width="3" stroke-linejoin="round"/><path d="M13.500 10.500h10v8h-10zM33.500 10.500h10v8h-10zM23.500 18.500h10v8h-10zM43.500 18.500h9v8h-9zM13.500 26.500h10v7h-10zM33.500 26.500h10v7h-10z" fill="#1c1a2b"/></svg>',
    falagga: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#c8352b" stroke="#1c1a2b" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="#f0c25a" stroke-width="3"/><path d="M20 46l12-29 12 29" fill="none" stroke="#f0c25a" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    karaoke: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#2a0b4d"/><path d="M8 0l10 64H2zM56 0l6 64H46z" fill="#ff5ac8" opacity=".35"/><circle cx="32" cy="52" r="3" fill="#ffc93d"/><g stroke="#1c1a2b" stroke-width="3" stroke-linejoin="round"><rect x="23" y="8" width="18" height="28" rx="9" fill="#d9d2ff"/><path d="M27 36h10l-2 20h-6z" fill="#ff5ac8"/></g><g stroke="#1c1a2b" stroke-width="1.5" fill="none" opacity=".6"><path d="M24 16h16M24 21h16M24 26h16"/></g><path d="M47 14q4 6 0 12M51 10q7 10 0 20" fill="none" stroke="#ffc93d" stroke-width="3" stroke-linecap="round"/></svg>',
    cups: '<svg viewBox="0 0 64 64"><path d="M14 18h36l-6 38H20z" fill="#f0544f" stroke="#1c1a2b" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="18" rx="18" ry="5" fill="#fff" stroke="#1c1a2b" stroke-width="3"/><circle cx="46" cy="9" r="6" fill="#fff" stroke="#1c1a2b" stroke-width="3"/></svg>',
    star: '<svg viewBox="0 0 64 64"><path d="M32 5l7.6 16.6 18 2-13.4 12.3 3.7 17.8L32 44.6 16.1 53.7l3.7-17.8L6.4 23.6l18-2z" fill="#ffc93d" stroke="#1c1a2b" stroke-width="3" stroke-linejoin="round"/><ellipse cx="27" cy="32" rx="2" ry="3" fill="#1c1a2b"/><ellipse cx="37" cy="32" rx="2" ry="3" fill="#1c1a2b"/></svg>',
    balloon: '<svg viewBox="0 0 64 64"><path d="M32 46c-2 6 4 8 1 15" fill="none" stroke="#1c1a2b" stroke-width="2.5"/><ellipse cx="32" cy="25" rx="16" ry="20" fill="#3da9ff" stroke="#1c1a2b" stroke-width="3"/><path d="M29 45h6l-3 4z" fill="#2a7fc4" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="25" cy="17" rx="3" ry="6" fill="#fff" opacity=".6" transform="rotate(25 25 17)"/></svg>',
    who: '<svg viewBox="0 0 64 64"><rect x="10" y="6" width="44" height="52" rx="8" fill="#3a2580" stroke="#1c1a2b" stroke-width="3"/><circle cx="32" cy="27" r="9" fill="#9b5de5"/><path d="M16 52c2-10 9-14 16-14s14 4 16 14z" fill="#9b5de5"/><text x="32" y="32" text-anchor="middle" font-size="15" font-weight="800" fill="#ffc93d" font-family="sans-serif">?</text></svg>',
    quiz: '<svg viewBox="0 0 64 64"><circle cx="14" cy="16" r="9" fill="#1c1a2b"/><circle cx="50" cy="16" r="9" fill="#1c1a2b"/><circle cx="32" cy="32" r="24" fill="#fff" stroke="#1c1a2b" stroke-width="3"/><ellipse cx="22" cy="30" rx="6" ry="8" fill="#1c1a2b" transform="rotate(25 22 30)"/><ellipse cx="42" cy="30" rx="6" ry="8" fill="#1c1a2b" transform="rotate(-25 42 30)"/><circle cx="23" cy="29" r="2.4" fill="#fff"/><circle cx="41" cy="29" r="2.4" fill="#fff"/><path d="M26 43q6 6 12 0" fill="none" stroke="#1c1a2b" stroke-width="3" stroke-linecap="round"/><path d="M20 54l12 4 12-4v9l-12-3-12 3z" fill="#15a39a" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    bear: '<svg viewBox="0 0 64 64"><circle cx="16" cy="15" r="8" fill="#a8683a" stroke="#1c1a2b" stroke-width="3"/><circle cx="48" cy="15" r="8" fill="#a8683a" stroke="#1c1a2b" stroke-width="3"/><circle cx="16" cy="15" r="4" fill="#f2a7a0"/><circle cx="48" cy="15" r="4" fill="#f2a7a0"/><ellipse cx="32" cy="34" rx="22" ry="20" fill="#a8683a" stroke="#1c1a2b" stroke-width="3"/><ellipse cx="32" cy="42" rx="12" ry="10" fill="#f3d3a6"/><circle cx="24" cy="29" r="3" fill="#1a0f0a"/><circle cx="40" cy="29" r="3" fill="#1a0f0a"/><ellipse cx="32" cy="36" rx="4.5" ry="3" fill="#1a0f0a"/><ellipse cx="32" cy="45" rx="5" ry="4" fill="#5a1020" stroke="#1c1a2b" stroke-width="2"/><g transform="rotate(-35 54 50)"><path d="M40 50h28" stroke="#5a3a1a" stroke-width="3" stroke-linecap="round"/><rect x="44" y="45" width="6" height="10" rx="2" fill="#9a4f1f" stroke="#1c1a2b" stroke-width="1.5"/><rect x="52" y="45" width="6" height="10" rx="2" fill="#9a4f1f" stroke="#1c1a2b" stroke-width="1.5"/></g></svg>',
    tomato: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="36" rx="22" ry="20" fill="#e8302a" stroke="#1c1a2b" stroke-width="3"/><path d="M32 17l5-6 1 7 7-2-5 6-8 1-8-1-5-6 7 2 1-7z" fill="#3aa64a" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="23" cy="30" rx="3.5" ry="6" fill="#fff" opacity=".5" transform="rotate(30 23 30)"/></svg>',
    hoops: '<svg viewBox="0 0 64 64"><rect x="12" y="4" width="40" height="26" rx="3" fill="#eef4ff" stroke="#1c1a2b" stroke-width="3"/><rect x="24" y="12" width="16" height="12" fill="none" stroke="#e8482f" stroke-width="2.5"/><path d="M20 30l4 14h16l4-14" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 44l4-14M32 44V30M40 44l-4-14" stroke="#fff" stroke-width="2"/><ellipse cx="32" cy="30" rx="13" ry="3.5" fill="none" stroke="#f07a1f" stroke-width="3.5"/><circle cx="48" cy="48" r="11" fill="#f07a1f" stroke="#1c1a2b" stroke-width="3"/><path d="M37 48h22M48 37v22M41 40q5 8 0 16M55 40q-5 8 0 16" fill="none" stroke="#1c1a2b" stroke-width="2"/></svg>',
    bubpanda: '<svg viewBox="0 0 64 64"><rect x="4" y="50" width="56" height="8" rx="3" fill="#6fbf3f" stroke="#1c1a2b" stroke-width="2.5"/><circle cx="20" cy="40" r="9" fill="#fff" stroke="#1c1a2b" stroke-width="2.5"/><circle cx="13" cy="32" r="3.5" fill="#1f1d2a"/><circle cx="27" cy="32" r="3.5" fill="#1f1d2a"/><ellipse cx="17" cy="40" rx="2.6" ry="3.2" fill="#1f1d2a"/><ellipse cx="24" cy="40" rx="2.6" ry="3.2" fill="#1f1d2a"/><circle cx="44" cy="22" r="14" fill="rgba(120,220,255,.25)" stroke="#4fc3ff" stroke-width="3"/><ellipse cx="44" cy="24" rx="7" ry="6" fill="#9b6bff" stroke="#1c1a2b" stroke-width="2"/><circle cx="45" cy="22" r="2.6" fill="#fff"/><ellipse cx="38" cy="15" rx="3.5" ry="2" fill="#fff" opacity=".8"/></svg>',
    bubbles: '<svg viewBox="0 0 64 64"><path d="M30 60V26" stroke="#e9e4ff" stroke-width="3" stroke-dasharray="4 3"/><path d="M30 14l-6 10h12z" fill="#ffc93d" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/><circle cx="44" cy="20" r="14" fill="#ff5a6e" stroke="#1c1a2b" stroke-width="3"/><ellipse cx="39" cy="15" rx="4" ry="2.5" fill="#fff" opacity=".8"/><circle cx="14" cy="40" r="8" fill="#4fc3ff" stroke="#1c1a2b" stroke-width="3"/><circle cx="50" cy="48" r="6" fill="#3ee08f" stroke="#1c1a2b" stroke-width="3"/></svg>',
    race: '<svg viewBox="0 0 64 64"><rect x="4" y="40" width="56" height="16" rx="3" fill="#d65a3a" stroke="#1c1a2b" stroke-width="3"/><path d="M4 48h56" stroke="#fff" stroke-width="2"/><path d="M50 40v16" stroke="#fff" stroke-width="3" stroke-dasharray="3 3"/><path d="M26 30l-6 10M30 30l8 9" stroke="#1c1a2b" stroke-width="4" stroke-linecap="round"/><rect x="22" y="17" width="11" height="15" rx="4" fill="#ffc93d" stroke="#1c1a2b" stroke-width="3" transform="rotate(15 27 24)"/><circle cx="31" cy="11" r="6" fill="#ffd9b3" stroke="#1c1a2b" stroke-width="3"/><path d="M10 20h8M6 26h9M12 32h6" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
    trail: '<svg viewBox="0 0 64 64"><path d="M14 4L4 26h20z" fill="#3f8a4a" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 2l-9 20h18z" fill="#2f7a3f" stroke="#1c1a2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M2 58c10-6 50-6 60 0" fill="#c89a5e" stroke="#1c1a2b" stroke-width="3"/><rect x="34" y="44" width="24" height="10" rx="5" fill="#8b5a2b" stroke="#1c1a2b" stroke-width="3"/><ellipse cx="53" cy="49" rx="3" ry="4" fill="#e1b47a" stroke="#1c1a2b" stroke-width="2"/><path d="M18 34l-6 6M22 34l7 5" stroke="#1c1a2b" stroke-width="4" stroke-linecap="round"/><rect x="15" y="20" width="10" height="14" rx="4" fill="#ffc93d" stroke="#1c1a2b" stroke-width="3" transform="rotate(18 20 27)"/><circle cx="24" cy="15" r="5.5" fill="#ffd9b3" stroke="#1c1a2b" stroke-width="3"/><path d="M30 30q6-10 12 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3"/></svg>',
    panda: '<svg viewBox="0 0 64 64"><path d="M8 2q6 14 22 20" fill="none" stroke="#3e8a2a" stroke-width="3.5" stroke-linecap="round"/><circle cx="22" cy="24" r="6" fill="#1f1d2a"/><circle cx="44" cy="24" r="6" fill="#1f1d2a"/><circle cx="33" cy="37" r="16" fill="#fff" stroke="#1c1a2b" stroke-width="3"/><ellipse cx="26" cy="36" rx="4.5" ry="6" fill="#1f1d2a" transform="rotate(30 26 36)"/><ellipse cx="40" cy="36" rx="4.5" ry="6" fill="#1f1d2a" transform="rotate(-30 40 36)"/><circle cx="27" cy="35" r="1.6" fill="#fff"/><circle cx="41" cy="35" r="1.6" fill="#fff"/><ellipse cx="33" cy="44" rx="3" ry="2" fill="#1f1d2a"/><rect x="50" y="30" width="6" height="30" rx="2" fill="#7cc84a" stroke="#1c1a2b" stroke-width="2.5"/><path d="M50 40h6M50 50h6" stroke="#3d7a24" stroke-width="2"/><path d="M56 32q6-4 7 2" fill="#5fb83a"/></svg>',
    longjump: '<svg viewBox="0 0 64 64"><rect x="2" y="48" width="30" height="10" fill="#d65a3a" stroke="#1c1a2b" stroke-width="3"/><rect x="26" y="48" width="5" height="10" fill="#fff" stroke="#1c1a2b" stroke-width="2"/><rect x="31" y="48" width="31" height="10" fill="#f0d49b" stroke="#1c1a2b" stroke-width="3"/><path d="M10 40q20-34 44 4" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 4"/><path d="M33 26l9 5M35 30l4 9" stroke="#1c1a2b" stroke-width="4" stroke-linecap="round"/><rect x="25" y="13" width="10" height="14" rx="4" fill="#3da9ff" stroke="#1c1a2b" stroke-width="3" transform="rotate(-25 30 20)"/><circle cx="26" cy="9" r="5.5" fill="#ffd9b3" stroke="#1c1a2b" stroke-width="3"/></svg>',
    hedgehog: '<svg viewBox="0 0 64 64"><defs><linearGradient id="hgS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d9bff"/><stop offset="1" stop-color="#bfe8ff"/></linearGradient></defs><rect width="64" height="64" rx="8" fill="url(#hgS)"/><rect y="50" width="64" height="14" fill="#93613a"/><rect y="47" width="64" height="5" fill="#63cf3c"/><path d="M10 44q-2-14 10-20l-3-5 6 2 1-6 4 5 3-6 2 6 5-4v6l6-2-3 6 5 1-4 4q4 6 1 13z" fill="#5b3a22" stroke="#2a1a12" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="38" cy="38" rx="11" ry="9" fill="#f3d2a2" stroke="#2a1a12" stroke-width="1.6"/><ellipse cx="48" cy="40" rx="5" ry="3.6" fill="#f3d2a2" stroke="#2a1a12" stroke-width="1.4"/><circle cx="53" cy="39.5" r="2" fill="#2a1a12"/><ellipse cx="41" cy="34" rx="1.8" ry="2.4" fill="#2a1a12"/><circle cx="41.6" cy="33.2" r=".7" fill="#fff"/><ellipse cx="42" cy="40" rx="2" ry="1.2" fill="#ff8fa3"/><path d="M28 43q8 4 16 0" stroke="#f0544f" stroke-width="3" fill="none" stroke-linecap="round"/><g stroke="#fff" stroke-width=".8"><line x1="14" y1="10" x2="14" y2="22"/></g><ellipse cx="14" cy="8" rx="4" ry="5" fill="#ff4a5a"/><ellipse cx="9" cy="11" rx="3.4" ry="4.2" fill="#ffd23a"/><path d="M14 22 9 15" stroke="#fff" stroke-width=".8"/></svg>',
    jungle: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#5ec4ff"/><circle cx="12" cy="10" r="14" fill="#2eb534" stroke="#1d6b1c" stroke-width="2"/><circle cx="36" cy="4" r="14" fill="#2eb534" stroke="#1d6b1c" stroke-width="2"/><circle cx="60" cy="10" r="13" fill="#2eb534" stroke="#1d6b1c" stroke-width="2"/><rect x="42" y="16" width="9" height="34" fill="#e9b25e" stroke="#3a2212" stroke-width="2"/><rect x="0" y="48" width="64" height="16" fill="#eabf72"/><rect x="0" y="46" width="64" height="5" fill="#4fcf32" stroke="#1d6a14" stroke-width="1.5"/><circle cx="22" cy="24" r="7.5" fill="#ffd3a8" stroke="#3a2212" stroke-width="2"/><path d="M14.5 22q2-9 13-6l-1 4-3-2-1 3-3-3-2 3z" fill="#5b2d12" stroke="#3a2212" stroke-width="1.5"/><path d="M14.6 23q7-4 15-1v2q-8-2-15 1z" fill="#ff5a6e"/><circle cx="25" cy="25" r="1.8" fill="#1b1020"/><path d="M15 31h13l2 12H13z" fill="#ff5a6e" stroke="#3a2212" stroke-width="2" stroke-linejoin="round"/><path d="M50 40q6-3 8 2-3 3-8-2z" fill="#ffd92e" stroke="#3a2212" stroke-width="1.5"/></svg>',
    ball: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#5ec4ff"/><rect y="48" width="64" height="16" fill="#d8995a"/><rect y="46" width="64" height="5" fill="#5fd040" stroke="#2a7a24" stroke-width="1.5"/><g transform="translate(46 38)"><rect x="-8" y="-4" width="16" height="12" rx="2" fill="#9a5cff" stroke="#2a1830" stroke-width="1.8"/><rect x="-9.5" y="-8" width="19" height="5" rx="1.5" fill="#b48aff" stroke="#2a1830" stroke-width="1.8"/><rect x="-1.8" y="-8" width="3.6" height="16" fill="#7dff9a"/><path d="M0-8q-7-8-8 0zM0-8q7-8 8 0z" fill="#7dff9a" stroke="#2a1830" stroke-width="1.5"/></g><circle cx="22" cy="33" r="14" fill="#f0544f" stroke="#2a1830" stroke-width="2.5"/><ellipse cx="16" cy="26" rx="4" ry="2.4" fill="#fff" opacity=".75" transform="rotate(-35 16 26)"/><ellipse cx="18" cy="31" rx="3.2" ry="4.2" fill="#fff" stroke="#2a1830" stroke-width="1"/><ellipse cx="27" cy="31" rx="3.2" ry="4.2" fill="#fff" stroke="#2a1830" stroke-width="1"/><circle cx="18.6" cy="31.8" r="2.3" fill="#1a1030"/><circle cx="27.6" cy="31.8" r="2.3" fill="#1a1030"/><circle cx="17.8" cy="30.6" r=".9" fill="#fff"/><circle cx="26.8" cy="30.6" r=".9" fill="#fff"/><ellipse cx="14.5" cy="36.5" rx="2.2" ry="1.3" fill="#ff8aa8"/><ellipse cx="30.5" cy="36.5" rx="2.2" ry="1.3" fill="#ff8aa8"/><path d="M19.5 37.5q1.3 2 3 .3 1.7 1.7 3-.3" fill="none" stroke="#2a1830" stroke-width="1.4" stroke-linecap="round"/></svg>',
    space: '<svg viewBox="0 0 64 64" shape-rendering="crispEdges"><rect width="64" height="64" rx="8" fill="#07031a"/><g fill="#fff"><rect x="8" y="10" width="2" height="2"/><rect x="52" y="30" width="2" height="2"/><rect x="20" y="40" width="2" height="2"/></g><g fill="#5dff8a"><rect x="22" y="8" width="4" height="4"/><rect x="38" y="8" width="4" height="4"/><rect x="18" y="12" width="28" height="12"/><rect x="14" y="16" width="4" height="12"/><rect x="46" y="16" width="4" height="12"/></g><g fill="#120a26"><rect x="24" y="16" width="4" height="4"/><rect x="36" y="16" width="4" height="4"/></g><rect x="31" y="30" width="2" height="8" fill="#ffe36b"/><g fill="#3da9ff"><rect x="30" y="40" width="4" height="4"/><rect x="26" y="44" width="12" height="8"/><rect x="20" y="50" width="24" height="6"/></g><rect x="30" y="46" width="4" height="4" fill="#6ff3ff"/><g fill="#ff9a2e"><rect x="22" y="56" width="4" height="4"/><rect x="38" y="56" width="4" height="4"/></g></svg>',
    hunt: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#86c3ec"/><rect y="44" width="64" height="20" fill="#3d7f9a"/><path d="M0 46q8-6 16 0t16 0 16 0 16 0v18H0z" fill="#4c8f3e"/><g transform="translate(30 26)"><path d="M-2-2q-8-12-16-8 6 2 8 10z" fill="#5b4a3b" stroke="#1c1a2b" stroke-width="2"/><ellipse cx="0" cy="2" rx="12" ry="6" fill="#9a7b5e" stroke="#1c1a2b" stroke-width="2.5"/><circle cx="12" cy="-3" r="5" fill="#1f6e4a" stroke="#1c1a2b" stroke-width="2.5"/><path d="M16-4l6 1-6 3z" fill="#f2c94c" stroke="#1c1a2b" stroke-width="1.5"/></g><g fill="none" stroke="#f0544f" stroke-width="3"><circle cx="46" cy="40" r="9"/><path d="M46 26v8M46 46v8M32 40h8M52 40h8"/></g></svg>',
    chroma: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#2d1b63"/><g stroke="#fff" stroke-width="2.5"><rect x="8" y="14" width="26" height="38" rx="5" fill="#ec3b43" transform="rotate(-14 21 33)"/><rect x="30" y="12" width="26" height="38" rx="5" fill="#2d7ff0" transform="rotate(12 43 31)"/></g><circle cx="43" cy="31" r="8" fill="#fff" transform="rotate(12 43 31)"/><text x="43" y="36" text-anchor="middle" font-size="14" font-weight="900" fill="#2d7ff0" font-family="sans-serif" transform="rotate(12 43 31)">+2</text><circle cx="21" cy="33" r="7" fill="#fff"/></svg>',
    xeri: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#16703f"/><g stroke="#1c1a2b" stroke-width="2.5"><rect x="8" y="14" width="26" height="38" rx="4" fill="#fffdf6" transform="rotate(-14 21 33)"/><rect x="30" y="12" width="26" height="38" rx="4" fill="#fffdf6" transform="rotate(12 43 31)"/></g><text x="17" y="38" font-size="18" font-weight="800" fill="#1c1a2b" font-family="sans-serif" transform="rotate(-14 21 33)">J</text><text x="38" y="37" font-size="20" fill="#d42a35" font-family="sans-serif" transform="rotate(12 43 31)">♥</text></svg>',
    sumo: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="44" rx="28" ry="13" fill="#f2d39a" stroke="#1c1a2b" stroke-width="3"/><circle cx="22" cy="33" r="10" fill="#9b5de5" stroke="#1c1a2b" stroke-width="3"/><circle cx="43" cy="31" r="10" fill="#2ecc71" stroke="#1c1a2b" stroke-width="3"/><path d="M32 12l2 6 6-2-4 5 5 3-6 1 1 6-4-4-4 4 1-6-6-1 5-3-4-5 6 2z" fill="#ffc93d" stroke="#1c1a2b" stroke-width="2" stroke-linejoin="round"/></svg>',
  };
  function renderGames() {
    $('#gCount').textContent = `${TVP.GAMES.length} παιχνίδια`;
    $('#games').replaceChildren(...TVP.GAMES.map((g) => {
      const b = document.createElement('button');
      b.className = 'btn game' + (g.id === S.game ? ' sel' : '');
      b.innerHTML = '<span class="th"></span><span class="nm"></span>';
      b.querySelector('.th').style.backgroundImage = `url(img/covers/${g.id}.jpg)`;
      b.querySelector('.nm').textContent = g.title.replace(/\u00AD/g, '');
      b.addEventListener('click', () => pickGame(g.id));
      return b;
    }));
  }
  // αν η αριστερή στήλη του μενού δεν χωράει στην οθόνη (πολλά παιχνίδια / μεγάλη περιγραφή), μικραίνει λίγο
  function fitLobby() {
    const el = document.querySelector('.lobby-left');
    if (!el) return;
    el.style.zoom = ''; // τα πλακίδια κυλάνε πλέον, δεν χρειάζεται σμίκρυνση
  }
  addEventListener('resize', () => fitLobby());

  function pickGame(id) {
    if (!TVP.GAMES.some((g) => g.id === id)) return;
    const had = document.activeElement && document.activeElement.classList.contains('game');
    S.game = id; localStorage.setItem('tvp_game', id);
    const m = meta();
    $('#gTitle').innerHTML = '';
    $('#gTitle').append(m.title + ' ', Object.assign(document.createElement('span'), { textContent: m.sub }));
    $('#gTag').textContent = m.tag + (m.one ? '' : ' Από 1 έως 4 παίκτες' + (m.turns ? '.' : ' (αν είσαι μόνος, παίζεις με ρομπότ).'));
    $('#gHow').textContent = m.how;
    $('#btnCups').hidden = id !== 'cups';
    renderGames();
    fitLobby();
    if (had) $('#games .game.sel').focus();
    if (S.phase === 'over') $('#btnAgain').textContent = `Ξανά: ${m.title}`;
    broadcast();
  }

  // μέτρηση καθυστέρησης δικτύου για κάθε κινητό (χρειάζεται στο «Αστεράκι»)
  setInterval(() => { S.players.forEach((p) => send(p, { type: 'ping', t: performance.now() })); checkAway(); }, 1500);

  pickGame(S.game);
  renderAll();
  $('#btnStart').focus();
  startPeer();
  window.__tv = { S, game, startGame, controllerURL, minis, pickGame, get mini() { return mini; }, get parts() { return parts; } };
})();
