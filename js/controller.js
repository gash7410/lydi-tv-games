// Κινητό-χειριστήριο: σύνδεση στην τηλεόραση και ρίψη με σύρσιμο
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  // ?p=… ξεχωρίζει πολλά χειριστήρια στον ίδιο browser (σελίδα δοκιμής demo.html)
  const cidKey = 'tvp_cid' + (params.get('p') || '').replace(/\W/g, '').slice(0, 4);
  let cid = localStorage.getItem(cidKey);
  if (!cid) { cid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(cidKey, cid); }

  $('#inCode').value = params.get('r') || localStorage.getItem('tvp_code') || '';
  $('#inName').value = localStorage.getItem('tvp_name') || '';

  let peer = null, conn = null, code = '', name = '', joined = false, st = null, retry = 0;
  let stage = 'server', hintT = null; // server: δεν απαντά ο server PeerJS · tv: δεν ανοίγει το κανάλι προς την τηλεόραση
  const hintText = () => stage === 'server'
    ? 'Ακόμα συνδέεται… Έλεγξε ότι το κινητό έχει internet.'
    : 'Ακόμα συνδέεται… Βάλε το κινητό στο ίδιο Wi‑Fi με την τηλεόραση (όχι δεδομένα κινητής ή Wi‑Fi επισκεπτών).';

  function show(id) { ['#scrJoin', '#scrWait', '#scrPad', '#scrBlow', '#scrTap', '#scrRun', '#scrPlat', '#scrChoice', '#scrCards', '#scrMic', '#scrDrive', '#scrBoard', '#scrLj', '#scrQuiz'].forEach((s) => ($(s).hidden = s !== id)); }
  const sendMsg = (m) => { if (conn && conn.open) try { conn.send(m); } catch (e) {} };
  function setConn(ok, t) { const c = $('#conn'); c.textContent = t; c.classList.toggle('ok', !!ok); }

  $('#joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    code = $('#inCode').value.replace(/\D/g, '').slice(0, 4);
    name = $('#inName').value.trim().slice(0, 12);
    if (code.length !== 4 || !name) { $('#joinErr').textContent = 'Γράψε τον 4ψήφιο κωδικό και το όνομά σου.'; return; }
    localStorage.setItem('tvp_code', code); localStorage.setItem('tvp_name', name);
    $('#joinErr').textContent = '';
    if (!window.Peer || !window.RTCPeerConnection) {
      $('#joinErr').textContent = 'Αυτός ο browser δεν υποστηρίζει τη σύνδεση. Άνοιξε τη σελίδα σε Chrome ή Safari (όχι μέσα από την εφαρμογή σάρωσης QR).';
      return;
    }
    $('#btnJoin').disabled = true; $('#btnJoin').textContent = 'Σύνδεση…';
    joined = true; retry = 0; stage = 'server';
    clearTimeout(hintT);
    hintT = setTimeout(() => { if (joined && !st) $('#joinErr').textContent = hintText(); }, 12000);
    connect();
    wakeLock();
  });

  function connect() {
    setConn(false, 'σύνδεση…');
    if (!peer || peer.destroyed) {
      try { peer = new Peer(TVP.peerOptions); } catch (e) { return fail('Δεν ήταν δυνατή η σύνδεση σε αυτόν τον browser. Δοκίμασε σε Chrome ή Safari.'); }
      peer.on('open', openConn);
      peer.on('error', (e) => {
        if (e.type === 'peer-unavailable') return fail('Δεν βρέθηκε τηλεόραση με κωδικό ' + code + '. Έλεγξε τον κωδικό.');
        scheduleRetry();
      });
      peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    } else if (peer.open) return openConn();
    // αν ο server δεν απαντήσει, ξαναφτιάξε το peer αντί να περιμένεις για πάντα
    const myPeer = peer;
    setTimeout(() => {
      if (joined && myPeer === peer && !myPeer.open) { try { myPeer.destroy(); } catch (e) {} peer = null; scheduleRetry(); }
    }, 10000);
  }

  function openConn() {
    if (!joined) return;
    stage = 'tv';
    if (conn) try { conn.close(); } catch (e) {}
    conn = peer.connect(TVP.PREFIX + code, { reliable: true, serialization: 'json' });
    const myConn = conn;
    const to = setTimeout(() => { if (!myConn.open) scheduleRetry(); }, 9000);
    conn.on('open', () => {
      clearTimeout(to); retry = 0; clearTimeout(hintT);
      $('#joinErr').textContent = '';
      setConn(true, 'συνδεδεμένο');
      conn.send({ type: 'join', cid, name });
    });
    conn.on('data', onData);
    conn.on('close', () => { if (myConn === conn) { setConn(false, 'αποσύνδεση'); scheduleRetry(); } });
    conn.on('error', () => scheduleRetry());
  }

  let retryT = null;
  function scheduleRetry() {
    if (!joined || retryT) return;
    retry++;
    if (retry > 3 && !st) {
      return fail(stage === 'server'
        ? 'Δεν ήταν δυνατή η σύνδεση στον server. Έλεγξε ότι το κινητό έχει internet και δοκίμασε ξανά.'
        : 'Το κινητό δεν μπόρεσε να φτάσει στην τηλεόραση. Σύνδεσέ το στο ίδιο Wi‑Fi με την τηλεόραση (όχι δεδομένα κινητής ή Wi‑Fi επισκεπτών) και δοκίμασε ξανά.');
    }
    setConn(false, 'επανασύνδεση…');
    retryT = setTimeout(() => { retryT = null; connect(); }, Math.min(1000 * retry, 4000));
  }

  function fail(msg) {
    joined = false; retry = 0; clearTimeout(hintT);
    micStop();
    if (retryT) { clearTimeout(retryT); retryT = null; }
    if (conn) { const c = conn; conn = null; try { c.close(); } catch (e) {} }
    show('#scrJoin');
    $('#joinErr').textContent = msg;
    $('#btnJoin').disabled = false; $('#btnJoin').textContent = 'Μπες στο παιχνίδι';
    setConn(false, 'εκτός σύνδεσης');
    st = null; exitBtns(false); $('#exitDlg').hidden = true;
  }

  // ---------- έξοδος από το παιχνίδι ----------
  // Παίκτης 1 στη διάρκεια του παιχνιδιού: τελειώνει το παιχνίδι για όλους και γυρνάνε στο μενού.
  // Οι υπόλοιποι (ή οποιοσδήποτε εκτός παιχνιδιού): βγαίνουν από το δωμάτιο.
  const exitEnds = () => st && st.host && (st.phase === 'play' || st.phase === 'over');
  function exitBtns(on) { document.querySelectorAll('.exit-btn').forEach((b) => (b.hidden = !on)); }
  document.querySelectorAll('.exit-btn').forEach((b) => b.addEventListener('click', () => {
    if (!st) return;
    const ends = exitEnds();
    $('#exitTitle').textContent = ends ? 'Τέλος παιχνιδιού;' : 'Φεύγεις;';
    $('#exitText').textContent = ends
      ? 'Το παιχνίδι σταματά για όλους και γυρνάτε στο μενού με τα παιχνίδια.'
      : st.phase === 'play' ? 'Θα βγεις από το παιχνίδι. Οι άλλοι συνεχίζουν χωρίς εσένα.' : 'Θα βγεις από το δωμάτιο της τηλεόρασης.';
    $('#exitYes').textContent = ends ? 'Ναι, στο μενού' : 'Ναι, φεύγω';
    $('#exitDlg').hidden = false;
    vibrate(15);
  }));
  $('#exitNo').addEventListener('click', () => ($('#exitDlg').hidden = true));
  $('#exitDlg').addEventListener('click', (e) => { if (e.target.id === 'exitDlg') $('#exitDlg').hidden = true; });
  $('#exitYes').addEventListener('click', () => {
    $('#exitDlg').hidden = true;
    if (exitEnds()) return sendMsg({ type: 'quit' });
    sendMsg({ type: 'leave' });
    setTimeout(() => { fail(''); setConn(false, 'εκτός σύνδεσης'); }, 150);
  });

  function onData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.type === 'ping') return sendMsg({ type: 'pong', t: d.t });
    if (d.type === 'fx') {
      if (d.vib) vibrate(d.vib);
      if (d.flash) flash();
      return d.text ? showFx(d.text) : undefined;
    }
    if (d.type === 'hoop') return hoopMove(d.x, d.l);
    if (d.type === 'shot') return shotEnd(d);
    if (d.type === 'reject') { try { conn.close(); } catch (e) {} return fail(d.reason); }
    if (d.type === 'blow') return blowRes(d.r);
    if (d.type === 'bub') return gunReady(!!d.ready);
    if (d.type === 'result') {
      if (cups) cupsEnd(d);
      if (d.made) { vibrate([60, 40, 120]); flash(); }
      else vibrate(25);
      return;
    }
    if (d.type === 'state') { st = d; render(); }
  }

  // δοκιμές στον browser: controller.html?dev → window.__ctl (ψεύτικη σύνδεση + κατάσταση)
  if (params.has('dev')) window.__ctl = { onData: (d) => onData(d), fake: (c) => { conn = c; } };

  function render() {
    const s = st;
    exitBtns(true);
    if (!(s.phase === 'play' && s.ctrl && s.ctrl.mode === 'mic')) micStop();
    document.body.style.setProperty('--c', s.me.color.hex);
    $('#myName').textContent = s.me.name;
    $('#myAv').textContent = s.me.name.slice(0, 1).toUpperCase();
    const gm = TVP.GAMES.find((g) => g.id === s.game) || TVP.GAMES[0];
    document.querySelectorAll('.pName').forEach((e) => (e.textContent = s.me.name));
    document.querySelectorAll('.pScore').forEach((e) => (e.textContent = s.score ? `Πόντοι: ${s.score.v}${s.score.of ? '/' + s.score.of : ''}` : ''));
    $('#gameNow').innerHTML = '';
    $('#gameNow').append('Παιχνίδι: ', Object.assign(document.createElement('b'), { textContent: gm.title }));
    const canPick = s.host && (s.phase === 'lobby' || s.phase === 'over');
    $('#picker').hidden = !canPick;
    if (canPick) {
      $('#picker').replaceChildren(...TVP.GAMES.map((g) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'pick' + (g.id === s.game ? ' sel' : '');
        b.innerHTML = '<span class="th"></span><span class="nm"></span>';
        b.querySelector('.th').style.backgroundImage = `url(img/covers/${g.id}.jpg)`;
        b.querySelector('.nm').textContent = g.title.replace(/\u00AD/g, '');
        b.addEventListener('click', () => sendMsg({ type: 'pick', game: g.id }));
        return b;
      }));
    }
    $('#myColor').textContent = `Παίκτης ${s.me.index + 1} · ${s.me.color.name}`;
    $('#padName').textContent = s.me.name;
    $('#padLeft').textContent = `Ποτηράκια: ${s.left}/${s.total}`;
    $('#btnStart').hidden = !(s.host && (s.phase === 'lobby' || s.phase === 'over'));
    $('#btnLobby').hidden = !(s.host && s.phase === 'over');
    $('#btnStart').textContent = s.phase === 'over' ? 'Ξανά' : 'Έναρξη παιχνιδιού';

    const tossMode = s.phase === 'play' && s.ctrl && s.ctrl.mode === 'throw';
    const skin = tossMode ? s.ctrl.skin || 'tomato' : '';
    $('#scrPad').classList.toggle('tomato', skin === 'tomato');
    $('#scrPad').classList.toggle('hoops', skin === 'hoops');
    $('#scrPad').classList.toggle('bear', skin === 'bear');
    const cupsMode = s.phase === 'play' && s.ctrl && s.ctrl.mode === 'cups';
    cupsUi(cupsMode && s.ctrl.mine ? s.ctrl : null);
    $('#ball').dataset.food = skin === 'bear' ? s.ctrl.food || '' : '';
    if (tossMode) {
      if ($('#scrPad').hidden) { show('#scrPad'); resetBall(); vibrate(40); }
      $('#padName').textContent = s.me.name;
      $('#padLeft').textContent = s.ctrl.scoreText || (s.score ? `Πετυχημένες: ${s.score.v}/${s.score.of}` : '');
      $('#padHint').innerHTML = s.ctrl.active ? s.ctrl.hint || 'Σύρε τη ντομάτα προς τα πάνω<br><small>όσο πιο ψηλά, τόσο πιο ψηλά στον Μητσοτάκη · λοξά για στόχευση</small>' : s.ctrl.label;
      $('#pad').classList.toggle('off', !s.ctrl.active);
      hoopsUi(s.ctrl);
      return;
    }
    $('#pad').classList.remove('off');
    hoopsUi(null);
    $('#padHint').innerHTML = 'Σύρε το μπαλάκι προς τα πάνω<br><small>όσο πιο ψηλά, τόσο πιο δυνατά · λοξά για στόχευση</small>';
    if (cupsMode && !s.ctrl.mine) return blowUi(s);
    if (cupsMode) {
      if ($('#scrPad').hidden) { show('#scrPad'); cupsPlace(); resetBall(); vibrate(40); }
      $('#padHint').innerHTML = s.ctrl.run ? `Ξαναρίχνεις! <small>(${s.ctrl.run + 1}η από ${s.ctrl.max})</small>` : 'Σύρε προς το ποτηράκι που θέλεις<br><small>όσο πιο ψηλά, τόσο πιο μακριά πάει</small>';
      if (!drag && !thrown) { const off = !s.yourTurn; if (!off && ball.classList.contains('away')) { resetBall(); ball.classList.add('pop'); } $('#padHint').style.opacity = off ? 0 : 1; }
      return;
    }
    if (s.phase === 'play' && s.yourTurn) {
      if ($('#scrPad').hidden) { show('#scrPad'); resetBall(); vibrate(40); }
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'tap') {
      show('#scrTap');
      $('#tapLabel').textContent = s.ctrl.label;
      $('#tapSub').textContent = s.ctrl.sub || '';
      $('#tapBtn').classList.toggle('off', !s.ctrl.active);
      starPad(s.ctrl);
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'joy') {
      // οριζόντιο gamepad: αναλογικός μοχλός + ένα κουμπί (Διάστημα, Φούσκες, Σπρωξίματα)
      // με ctrl.strip (Φούσκες): λωρίδα αντί για μοχλό
      const strip = !!s.ctrl.strip;
      gpSetMode(strip ? 'strip' : 'joy');
      if ($('#scrPlat').hidden) { show('#scrPlat'); vibrate(30); }
      $('#platScore').textContent = s.ctrl.scoreText || (s.score ? `Πόντοι: ${s.score.v}${s.score.of ? '/' + s.score.of : ''}` : '');
      $('#platMsg').textContent = s.ctrl.active ? '' : (s.ctrl.label || '');
      $('#platSub').textContent = s.ctrl.active ? '' : (s.ctrl.sub || '');
      if (strip) return stripUi(s.ctrl);
      $('#platShoot').textContent = s.ctrl.btn || 'ΩΘΗΣΗ';
      $('#platShoot').classList.remove('dim');
      dashCd = s.ctrl.cdMs || 1400;
      dashReady = Math.min(dashReady, performance.now() + dashCd);
      dashHold = s.ctrl.hold || 0;
      $('#platShoot').classList.toggle('water', !!s.ctrl.water);
      if (s.ctrl.active) $('#platSub').textContent = s.ctrl.hint || '';
      $('#scrPlat').classList.toggle('off', !s.ctrl.active);
      if (!s.ctrl.active) stickEnd();
      if (!s.ctrl.active || !dashHold) dashDrop();
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.kind === 'lj') {
      if ($('#scrLj').hidden) { show('#scrLj'); vibrate(30); }
      return ljUi(s.ctrl);
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'run') {
      if ($('#scrRun').hidden) { show('#scrRun'); vibrate(30); }
      $('#runMsg').textContent = s.ctrl.active ? '' : (s.ctrl.label || '');
      $('#runSub').textContent = s.ctrl.sub || '';
      $('#scrRun').classList.toggle('off', !s.ctrl.active);
      $('#runBtn small').textContent = s.ctrl.runHint || 'πάτα γρήγορα';
      $('#jumpBtn small').textContent = s.ctrl.jumpHint || 'πριν το εμπόδιο';
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'plat') {
      gpSetMode('plat');
      if ($('#scrPlat').hidden) { show('#scrPlat'); vibrate(30); }
      $('#platScore').textContent = s.ctrl.scoreText || '';
      $('#platMsg').textContent = s.ctrl.label || '';
      $('#platSub').textContent = s.ctrl.sub || '';
      $('#platShoot').textContent = s.ctrl.shoot || 'ΦΟΥΣΚΑ';
      $('#platShoot').classList.toggle('dim', !!s.ctrl.shootOff);
      $('#platJump').textContent = s.ctrl.jump || 'ΠΗΔΑ';
      $('#platExtra').textContent = s.ctrl.extra || '';
      $('#platExtra').hidden = !s.ctrl.extra;
      $('#scrPlat').classList.toggle('off', !s.ctrl.active);
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'drive') {
      if ($('#scrDrive').hidden) { show('#scrDrive'); vibrate(30); }
      return driveUi(s.ctrl);
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'board') {
      if ($('#scrBoard').hidden) { show('#scrBoard'); vibrate(30); }
      return boardUi(s.ctrl);
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'cards') {
      if ($('#scrCards').hidden) { show('#scrCards'); vibrate(30); }
      renderCards(s.ctrl);
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'mic') {
      if ($('#scrMic').hidden) { show('#scrMic'); vibrate(30); }
      renderMic(s.ctrl);
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'choice') {
      if ($('#scrChoice').hidden) { show('#scrChoice'); vibrate(30); }
      renderChoice(s.ctrl);
      return;
    }
    if (s.phase === 'play' && s.ctrl && s.ctrl.mode === 'quiz') {
      if ($('#scrQuiz').hidden) { show('#scrQuiz'); vibrate(30); }
      renderQuiz(s.ctrl);
      return;
    }
    show('#scrWait');
    if (s.phase === 'lobby') {
      $('#waitMsg').textContent = 'Είσαι μέσα!';
      $('#waitSub').textContent = s.host
        ? `Παίκτες: ${s.count}/4. Όταν μπουν όλοι, πάτα «Έναρξη».`
        : `Παίκτες: ${s.count}/4. Περιμένουμε να ξεκινήσει ο παίκτης 1.`;
    } else if (s.phase === 'play') {
      $('#waitMsg').textContent = s.current ? `Ρίχνει: ${s.current.name}` : 'Περιμένουμε…';
      $('#gameNow').textContent = '';
      $('#waitSub').textContent = `Σου απομένουν ${s.left} από ${s.total} ποτηράκια. Κοίτα την τηλεόραση!`;
    } else if (s.phase === 'over') {
      $('#waitMsg').textContent = s.winner && s.winner.me ? '🏆 Κέρδισες!' : `Νίκησε: ${s.winner ? s.winner.name : ''}`;
      $('#waitSub').textContent = s.host ? 'Πάτα «Ξανά» για νέο γύρο.' : 'Περιμένουμε τον παίκτη 1 για νέο γύρο.';
    }
  }

  // ---------- πίστα στο κινητό (Κρυφή Φάλαγγα) ----------
  const BD_T = [['Αρχηγός', 8, 'Ο ισχυρότερος. Χάνει μόνο αν του επιτεθεί η Μάντισσα.'], ['Επίλεκτος', 7, 'Χάνει μόνο από τον αρχηγό.'], ['Ιππέας', 6, 'Έως 2 τετράγωνα σε ευθεία.'], ['Οπλίτης', 5, 'Η ραχοκοκαλιά του στρατού.'], ['Μηχανικός', 4, 'Εξουδετερώνει παγίδες.'], ['Τοξότης', 3, 'Χτυπά στα 2 τετράγωνα όποιον έχει έως 4.'], ['Δρομέας', 2, 'Τρέχει όσο θέλει σε ευθεία.'], ['Μάντισσα', 1, 'Αποκαλύπτει εχθρό στα 2 τετράγωνα.'], ['Παγίδα', 0, 'Δεν κινείται. Παίρνει μαζί της όποιον την πατήσει.'], ['Λάβαρο', 0, 'Δεν κινείται. Αν το χάσεις, χάνεις.']];
  const bdGrid = $('#bdGrid'), bdCells = [], bdSend = (act, v) => sendMsg({ type: 'card', act, v });
  let bdKey = [], bdPh = '', bdMe = 0;
  for (let i = 0; i < 81; i++) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bd-c'; b.innerHTML = '<i class="bdp" hidden></i><b hidden></b>'; b.dataset.i = i;
    bdGrid.append(b); bdCells.push(b);
  }
  bdGrid.addEventListener('click', (e) => { const b = e.target.closest('.bd-c'); if (!b) return; vibrate(10); bdSend('cell', +b.dataset.i); });
  $('#bdRoster').innerHTML = BD_T.map((t, i) => `<li><i class="bdp" style="--x:${i};--y:var(--army)"></i><b>${t[1] || '✕'}</b><span><strong>${t[0]}</strong> ${t[2]}</span></li>`).join('');
  $('#bdSparta').addEventListener('click', () => { vibrate(20); bdSend('army', 0); });
  $('#bdAthens').addEventListener('click', () => { vibrate(20); bdSend('army', 1); });
  $('#bdCont').addEventListener('click', () => { vibrate(20); bdSend('cont'); });
  $('#bdMix').addEventListener('click', () => { vibrate(15); bdSend('mix'); });
  $('#bdGo').addEventListener('click', () => { vibrate(30); bdSend('go'); });
  $('#bdSkip').addEventListener('click', () => bdSend('skip'));
  document.querySelectorAll('.bd-seg button').forEach((b) => b.addEventListener('click', () => { vibrate(10); bdSend('level', +b.dataset.lv); }));
  const bdRules = (on) => { $('#bdRules').hidden = !on; $('#bdHelp').setAttribute('aria-expanded', on); if (on) $('#bdClose').focus({ preventScroll: true }); };
  $('#bdHelp').addEventListener('click', () => bdRules($('#bdRules').hidden));
  $('#bdClose').addEventListener('click', () => bdRules(false));
  // γράμμα τετραγώνου -> [είδος 0-9 ή 10 (μανδύας), δικό μου, φανερό, έχει κινηθεί]
  function bdPiece(ch) {
    if (ch === '.' || !ch) return null;
    if (ch === '?' || ch === '!') return { t: 10, mine: false, moved: ch === '!' };
    const c = ch.charCodeAt(0);
    return c >= 107 ? { t: c - 107, mine: false } : c >= 97 ? { t: c - 97, mine: true } : { t: c - 65, mine: true, seen: true };
  }
  function boardUi(c) {
    const title = c.ph === 'title', game = !!c.b && c.ph !== 'title';
    if (c.ph !== bdPh) { if (c.ph === 'title' || c.ph === 'setup') bdRules(false); bdPh = c.ph; }
    if (c.me != null) bdMe = c.me;
    $('#scrBoard').style.setProperty('--army', bdMe); $('#scrBoard').classList.toggle('my', !!c.my || c.ph === 'setup');
    $('#bdTitle').hidden = !title; $('#bdPlay').hidden = !game; $('#bdHelp').hidden = !game;
    const foe = ['η Αθήνα', 'η Σπάρτη'][bdMe];
    $('#bdTurn').textContent = c.label || (title ? '' : c.ph === 'setup' ? 'Στήσιμο' : c.ph === 'duel' ? 'Μονομαχία!' : c.ph === 'end' ? 'Τέλος μάχης' : c.ph === 'play' ? (c.my ? 'Σειρά σου' : `Παίζει ${foe}`) : c.ph === 'err' ? 'Δεν φορτώθηκε. Δες την τηλεόραση' : c.sub ? '' : 'Φορτώνει…');
    if (title) {
      document.querySelectorAll('.bd-seg button').forEach((b) => { const on = +b.dataset.lv === c.lv; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('#bdCont').hidden = !c.cont;
    }
    $('#bdWait').hidden = title || game;
    if (!game) { // περιμένει ή φορτώνει
      const w = c.ph === 'watch', er = c.ph === 'err';
      $('#bdWaitT').textContent = w ? c.label : er ? 'Η μάχη δεν φορτώθηκε' : 'Οι στρατοί παρατάσσονται…';
      $('#bdWaitS').textContent = w ? `${c.sub}. Δες τη μάχη στην τηλεόραση.` : 'Κοίτα την τηλεόραση.';
      if (!title) $('#bdTurn').textContent = '';
      return;
    }
    const mv = Object.fromEntries((c.mv || []).map((m) => [m[0], m[1]])), can = new Set(c.can || []), last = c.last || [];
    bdCells.forEach((b, i) => {
      const p = bdPiece(c.b[i]), k = [c.b[i], mv[i] || '', c.sel === i, can.has(i), last.includes(i), bdMe].join();
      if (k === bdKey[i]) return; bdKey[i] = k;
      const pic = b.firstChild, n = b.lastChild;
      b.className = 'bd-c' + (mv[i] ? ' m-' + mv[i] : '') + (c.sel === i ? ' sel' : '') + (can.has(i) ? ' can' : '') + (last.includes(i) ? ' last' : '') + (p && p.seen ? ' seen' : '');
      pic.hidden = !p; n.hidden = !p || p.t > 7;
      if (p) { pic.style.setProperty('--x', p.t); pic.style.setProperty('--y', p.mine ? bdMe : 1 - bdMe); if (p.t < 8) n.textContent = BD_T[p.t][1]; }
      const act = { m: 'πήγαινε εδώ', a: 'επίθεση', s: 'βέλος', r: 'αποκάλυψη' }[mv[i]];
      b.setAttribute('aria-label', `Σειρά ${9 - Math.floor(i / 9)}, στήλη ${(i % 9) + 1}: ${!p ? 'άδειο' : p.t === 10 ? 'άγνωστος εχθρός' : (p.mine ? '' : 'εχθρός ') + BD_T[p.t][0]}${act ? ', ' + act : ''}`);
    });
    const nt = c.note || ['', ''], sp = c.sel >= 0 ? bdPiece(c.b[c.sel]) : null;
    $('#bdName').textContent = nt[0]; $('#bdTxt').textContent = nt[1] || (nt[0] ? '' : c.ph === 'play' ? (c.my ? 'Διάλεξε ένα πιόνι με φωτεινό πλαίσιο.' : 'Κοίτα την τηλεόραση.') : c.ph === 'duel' ? 'Κοίτα την τηλεόραση!' : '');
    $('#bdPic').hidden = !sp; if (sp) { $('#bdPic').style.setProperty('--x', sp.t); $('#bdPic').style.setProperty('--y', bdMe); }
    $('#bdSetup').hidden = c.ph !== 'setup'; $('#bdSkip').hidden = c.ph !== 'duel';
  }

  // ---------- μεγάλο κουμπί (Αστεράκι, Μπαλόνια) ----------
  const tapBtn = $('#tapBtn');
  tapBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sendMsg({ type: 'tap' });
    tapBtn.classList.remove('hit'); void tapBtn.offsetWidth; tapBtn.classList.add('hit');
    vibrate(12);
  });
  tapBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  // Αστεράκι: ίδιο κουμπί με νυχτερινό θόλο, αποτέλεσμα γύρου και στοίχημα ×2.
  // Παλιά τηλεόραση δεν στέλνει ctrl.kind, οπότε μένει το απλό κουμπί.
  let starSt = '';
  function starPad(c) {
    const on = c.kind === 'star', scr = $('#scrTap');
    scr.classList.toggle('star', on); $('#starBar').hidden = !on;
    if (!on) { $('#tapPts').hidden = true; starSt = ''; return; }
    const r = c.res, pts = r && r.pts;
    scr.dataset.st = c.st === 'res' ? (r && r.place === 1 ? 'win' : r && r.place ? 'ok' : 'none') : c.st;
    scr.classList.toggle('gold', !!c.gold);
    $('#tapPts').hidden = !pts;
    $('#tapPts').textContent = pts ? `${pts > 0 ? '+' : '−'}${Math.abs(pts)} ${Math.abs(pts) === 1 ? 'πόντος' : 'πόντοι'}` : '';
    const b = c.bet, bt = $('#starBet');
    bt.setAttribute('aria-pressed', String(b.on)); bt.disabled = !b.can || (!b.on && !b.left);
    $('#starBetTxt').textContent = b.on ? 'Διπλασιάζεις αυτόν τον γύρο' : b.left ? `Διπλασίασε τον γύρο (${b.left} ${b.left === 1 ? 'φορά' : 'φορές'} ακόμα)` : 'Δεν έχεις άλλα διπλά';
    $('#starBest').textContent = `${c.pts} από ${c.goal} πόντους${c.best != null ? `, ρεκόρ ${c.best} ms` : ''}`;
    if (c.st !== starSt && c.st === 'go') vibrate(25); // άρχισε ο γύρος (όχι το χρυσό)
    starSt = c.st;
  }
  $('#starBet').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.currentTarget.disabled) return; sendMsg({ type: 'extra', on: true }); vibrate(18); });

  // ---------- τρέξιμο + άλμα (Δασόδρομος) ----------
  // το «ΤΡΕΞΕ» στέλνει tap και πριν τη σφυρίχτρα, ώστε να μετράει η άκυρη εκκίνηση
  [['#runBtn', 'tap', 10], ['#jumpBtn', 'jump', 25]].forEach(([sel, type, vib]) => {
    const b = $(sel);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sendMsg({ type });
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      vibrate(vib);
    });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });


  // ---------- Άλμα εις μήκος: δύο πόδια εναλλάξ, κράτα και άφησε για τη γωνία, πόδια μπροστά στον αέρα ----------
  let ljC = {}, ljNext = 0, ljT0 = 0, ljId = null, ljRaf = 0, ljSent = false;
  const ljAngle = (ms) => 10 + 60 * Math.min(1, ms / (ljC.hold || 800));
  function ljFoot() { ['#ljL', '#ljR'].forEach((q, i) => $(q).classList.toggle('next', ljC.st === 'run' && !ljT0 && ljNext === i)); }
  function ljDraw(a) { $('#ljNeedle').style.transform = `rotate(${-a}deg)`; $('#ljJump').classList.toggle('sweet', a >= 40 && a <= 50); }
  function ljUi(c) {
    const was = ljC.st; ljC = c;
    if (c.st !== was) {
      ljSent = false;
      if (c.st === 'run') { ljNext = 0; vibrate(40); }
      if (c.st !== 'run' && c.st !== 'plant') { ljT0 = 0; ljId = null; ljDraw(10); }
    }
    const el = $('#scrLj'), air = c.st === 'air';
    el.dataset.st = c.st; el.classList.toggle('near', !!c.near && c.st === 'run');
    $('#ljFeet').hidden = !air; if (!air) $('#ljFeet').classList.remove('used');
    ['#ljJump', '#ljL', '#ljR'].forEach((q) => ($(q).hidden = air));
    $('#ljPlace').textContent = c.best != null ? `${c.place ? c.place + 'ος, ' : ''}${c.best.toFixed(2).replace('.', ',')} μ.` : '';
    $('#ljMsg').textContent = c.st === 'run' ? (c.near ? 'Πάτα στη λευκή σανίδα' : 'Αριστερό, δεξί, γρήγορα') : c.label || '';
    $('#ljMsg').classList.toggle('bad', c.st === 'done' && !!c.foul);
    $('#ljSub').textContent = c.st === 'run' ? '' : c.st === 'count' ? `Άνεμος ${c.wind} μ/δ` : c.sub || '';
    $('#ljHint').textContent = ljT0 || c.st === 'plant' ? 'Άφησε στο πράσινο' : c.st === 'run' && !c.near ? 'Ανοίγει κοντά στη σανίδα' : 'Κράτα και άφησε στο πράσινο';
    $('#ljTries').innerHTML = Array.from({ length: c.of || 3 }, (_, i) => { const d = (c.tries || [])[i]; return `<li class="${d === undefined ? (i + 1 === c.round ? 'now' : '') : d === null ? 'bad' : d === c.best ? 'best' : ''}">${d === undefined ? i + 1 : d === null ? 'Άκυρο' : d.toFixed(2).replace('.', ',')}</li>`; }).join('');
    ljFoot();
  }
  ['#ljL', '#ljR'].forEach((q, i) => $(q).addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const b = e.currentTarget;
    if (ljC.st !== 'run' || ljT0) return;
    sendMsg({ type: 'tap', f: i });
    const good = ljNext === i; ljNext = 1 - i; ljFoot();
    b.classList.remove('hit', 'wrong'); void b.offsetWidth; b.classList.add(good ? 'hit' : 'wrong'); vibrate(good ? 9 : 30);
  }));
  function ljLoop() {
    if (!ljT0) return;
    const ms = performance.now() - ljT0;
    ljDraw(ljAngle(ms));
    if (ms >= (ljC.hold || 800)) return ljUp();
    ljRaf = requestAnimationFrame(ljLoop);
  }
  function ljUp(e) {
    if (!ljT0 || (e && e.pointerId !== ljId)) return;
    const ms = Math.round(performance.now() - ljT0);
    ljT0 = 0; ljId = null; ljSent = true; cancelAnimationFrame(ljRaf);
    ljDraw(ljAngle(ms)); sendMsg({ type: 'jump', h: 0, ms }); vibrate(35);
    $('#ljJump').classList.remove('held');
  }
  $('#ljJump').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (ljC.st !== 'run' || !ljC.near || ljT0 || ljSent) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    ljT0 = performance.now(); ljId = e.pointerId; sendMsg({ type: 'jump', h: 1 }); vibrate(25);
    $('#ljJump').classList.add('held'); $('#ljHint').textContent = 'Άφησε στο πράσινο'; ljFoot(); ljLoop();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => $('#ljJump').addEventListener(n, ljUp));
  $('#ljFeet').addEventListener('pointerdown', (e) => { e.preventDefault(); if (ljC.st !== 'air' || e.currentTarget.classList.contains('used')) return; e.currentTarget.classList.add('used'); sendMsg({ type: 'extra', on: true }); vibrate(20); });
  ['#ljL', '#ljR', '#ljJump', '#ljFeet'].forEach((q) => $(q).addEventListener('contextmenu', (e) => e.preventDefault()));

  // ---------- οριζόντιο gamepad: μοχλός + 3 κουμπιά (Ζούγκλα, Φουσκοπάντα) ----------
  // ο μοχλός στέλνει την κατεύθυνση όταν αλλάζει (και ξανά κάθε 400ms, μήπως χαθεί μήνυμα)
  const stick = $('#gpStick'), gpKnob = $('#gpKnob');
  const portrait = matchMedia('(orientation: portrait)');
  let platDir = 0, platV = 0, platTimer = null, stickId = null;
  // gpMode: 'plat' (κατευθύνσεις + 3 κουμπιά) ή 'joy' (αναλογικός μοχλός + 1 κουμπί)
  let gpMode = 'plat', gpModeCb = null;
  function gpSetMode(m) {
    if (m === gpMode) return;
    stickEnd(); stripId = null; strip.classList.remove('held'); gpMode = m;
    const one = m !== 'plat', shoot = $('#platShoot');
    $('#scrPlat').classList.toggle('one', one);
    $('#scrPlat').classList.toggle('strip', m === 'strip');
    $('#platJump').hidden = one;
    if (one) $('#platExtra').hidden = true;
    stick.hidden = m === 'strip'; strip.hidden = m !== 'strip';
    dashDrop(); dashHold = 0; shoot.classList.remove('wait', 'mash', 'cool', 'water'); gunKey = '';
    if (gpModeCb) gpModeCb(m);
  }
  // ---------- λωρίδα (Φούσκες): το σημείο της λωρίδας είναι το σημείο της αρένας όπου θα τρέξει ο παίκτης ----------
  const strip = $('#gpStrip'), puck = $('#gpPuck');
  let stripId = null, stripV = 0.5, stripOff = 0, stripZone = 0, stripLv = 0, stripMoves = false;
  function stripAt(e) { // 0..1 κατά μήκος της λωρίδας, και σε όρθιο κινητό (γυρισμένο χειριστήριο)
    const r = strip.getBoundingClientRect(), up = portrait.matches, L = up ? r.height : r.width, half = (L * puck.offsetWidth) / strip.offsetWidth / 2;
    return ((up ? e.clientY - r.top : e.clientX - r.left) - half) / (L - half * 2);
  }
  function stripPut(v) {
    stripV = v;
    puck.style.transform = `translateX(${v * (strip.clientWidth - puck.offsetWidth)}px)`;
  }
  function stripMove(e) {
    const k = stripAt(e);
    stripOff = Math.min(1 - k, Math.max(-k, stripOff)); // στην άκρη το δάχτυλο «ξαναπιάνει» τη λωρίδα
    stripPut(k + stripOff);
    const z = stripV < 0.01 ? -1 : stripV > 0.99 ? 1 : 0; // μικρή δόνηση στις άκρες, για να μη χρειάζεται να κοιτάς
    if (z !== stripZone) { stripZone = z; if (z) vibrate(12); }
    gjSend();
  }
  strip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (stripId !== null || !stripMoves) return;
    stripId = e.pointerId; strip.classList.add('held');
    try { strip.setPointerCapture(e.pointerId); } catch (er) {}
    const k = stripAt(e);
    stripOff = Math.abs(k - stripV) < 0.15 ? stripV - k : 0; // κοντά στη λαβή δεν τινάζεται, μακριά πάει κατευθείαν εκεί
    stripMove(e);
  });
  strip.addEventListener('pointermove', (e) => { if (e.pointerId === stripId) stripMove(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => strip.addEventListener(t, (e) => {
    if (e.pointerId !== stripId) return;
    stripId = null; strip.classList.remove('held'); gjSend(true);
  }));
  strip.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', () => { if (gpMode === 'strip') stripPut(stripV); });

  // κουμπί όπλου: εικονίδιο + αν είναι έτοιμο, στον αέρα, ή αν πρέπει να πατάς γρήγορα
  const ARROW = (x) => `<path class="f" d="M${x} 4l8 14h-5v26h-6V18h-5z"/>`;
  const GUNS = {
    arrow: ['Βέλος', ARROW(24)],
    double: ['Διπλό βέλος', ARROW(14) + ARROW(34)],
    chain: ['Αλυσίδα', '<path class="f" d="M24 2l8 12H16z"/><path class="l" d="M24 15a5 6 0 1 0 .01 0M24 25v8M24 31a5 6 0 1 0 .01 0"/>'],
  };
  let gunKey = '', gunOk = true, gunMash = false;
  function gunReady(ok) {
    gunOk = ok;
    if (gpMode !== 'strip' || gunMash) return;
    $('#platShoot').classList.toggle('wait', !ok);
    const t = $('#platShoot .gun-t'); if (t) t.textContent = ok ? 'ΡΙΞΕ' : 'Στον αέρα';
  }
  function stripUi(c) {
    const b = $('#platShoot'), g = GUNS[c.w] || GUNS.arrow, live = c.active || !!c.mash, key = c.mash ? 'mash' : c.w;
    stripMoves = c.move !== false; gunMash = !!c.mash;
    $('#scrPlat').classList.toggle('off', !live);
    strip.classList.toggle('off', !stripMoves);
    if (key !== gunKey) {
      gunKey = key;
      b.innerHTML = c.mash ? '<span class="gun-t">ΠΑΤΑ<br>ΓΡΗΓΟΡΑ!</span>' : `<svg viewBox="0 0 48 48" aria-hidden="true">${g[1]}</svg><span class="gun-t"></span>`;
      b.classList.toggle('mash', !!c.mash); b.classList.remove('wait');
    }
    if (!live) gunOk = true;
    gunReady(gunOk);
    dashCd = c.mash ? 40 : 120;
    if (c.mul > 1) $('#platScore').textContent += ` · σερί ×${c.mul}`;
    if (c.active) $('#platSub').textContent = [c.w !== 'arrow' && g[0], c.sh && 'Ασπίδα'].filter(Boolean).join(' + ');
    // νέο επίπεδο: η λαβή πάει εκεί που ξεκινά ο παίκτης, εκτός αν την κρατάς ήδη
    if (c.sp && c.sp[0] !== stripLv) { stripLv = c.sp[0]; if (stripId === null) stripPut(c.sp[1]); else gjSend(true); }
    else if (stripId === null) stripPut(stripV);
    if (!stripMoves) { stripId = null; strip.classList.remove('held'); }
  }
  // ---------- τιμόνι (Πάντα Γκάζι!): πιάνεις οπουδήποτε αριστερά και σέρνεις· από εκεί που πάτησες μετράει η στροφή ----------
  const drZone = $('#drZone'), drWheel = $('#drWheel');
  let drId = null, dr0 = 0, drX = 0, drB = 0, drOn = false, drAir = false, drLast = 0, drTimer = null, drT = 0;
  const drAt = (e) => (portrait.matches ? e.clientY : e.clientX), drR = () => (portrait.matches ? innerWidth : innerHeight) * 0.24;
  function drSend(force) {
    const now = performance.now();
    if (!force && now - drLast < 33) { if (!drTimer) drTimer = setTimeout(() => { drTimer = null; drSend(true); }, 34); return; }
    drLast = now; sendMsg({ type: 'joy', x: +(Math.sign(drX) * Math.abs(drX) ** 1.25).toFixed(3), y: 0, b: drB });
  }
  function drPut(x) { drX = x; drWheel.style.transform = `rotate(${x * 105}deg)`; $('#drBar').style.transform = `scaleX(${x})`; }
  function drEnd(e) { if (drId === null || (e && e.pointerId !== drId)) return; drId = null; drZone.classList.remove('held'); drPut(0); drSend(true); }
  drZone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (drId !== null) return;
    drId = e.pointerId; dr0 = drAt(e); drZone.classList.add('held'); try { drZone.setPointerCapture(e.pointerId); } catch (er) {}
  });
  drZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drId) return;
    const R = drR(), p = drAt(e); dr0 = Math.min(p + R, Math.max(p - R, dr0)); // στο τέρμα το κέντρο ακολουθεί το δάχτυλο
    const x = (p - dr0) / R; if (Math.abs(x) > 0.98 && Math.abs(drX) <= 0.98) vibrate(8); drPut(x); drSend();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => drZone.addEventListener(t, drEnd));
  drZone.addEventListener('contextmenu', (e) => e.preventDefault());
  [['#drDrift', 1], ['#drBrake', 2], ['#drTurbo', 0]].forEach(([sel, bit]) => {
    const b = $(sel); let id = null;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch (er) {}
      b.classList.add('down'); if (!drOn) return;
      if (!bit) { sendMsg({ type: 'dash' }); vibrate(drT ? 30 : 10); return; }
      drB |= bit; drSend(true); if (bit === 1) { sendMsg({ type: 'jump' }); vibrate(drAir ? 25 : 12); }
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); if (bit) { drB &= ~bit; drSend(true); } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => b.addEventListener(t, up));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  setInterval(() => { if (drOn && !$('#scrDrive').hidden) drSend(true); }, 250); // η τηλεόραση ξέρει ότι το κινητό είναι ακόμα εκεί
  function driveUi(c) {
    drOn = !!c.active; drAir = !!c.air; drT = c.turbo | 0;
    $('#scrDrive').classList.toggle('off', !drOn);
    $('#drMsg').textContent = c.label || ''; $('#drSub').textContent = c.sub || ''; $('#drScore').textContent = c.scoreText || '';
    const d = $('#drDrift'), t = $('#drTurbo'), w = drAir ? 'ΤΟΥΜΠΑ' : 'ΝΤΡΙΦΤ';
    if (d.textContent !== w) d.textContent = w; d.classList.toggle('air', drAir);
    t.classList.toggle('empty', drOn && c.st === 'race' && !drT); t.classList.toggle('now', c.st === 'count');
    [...t.querySelectorAll('.dr-dots i')].forEach((n, i) => n.classList.toggle('on', i < drT));
  }
  function arrows(d, v) {
    stick.classList.toggle('l', d < 0); stick.classList.toggle('r', d > 0);
    stick.classList.toggle('u', v < 0); stick.classList.toggle('d', v > 0);
  }
  function platSend(d, v) {
    if (d === platDir && v === platV) return;
    if (d !== platDir && d) vibrate(8);
    platDir = d; platV = v; sendMsg({ type: 'move', d, v });
    clearInterval(platTimer);
    if (d || v) platTimer = setInterval(() => sendMsg({ type: 'move', d: platDir, v: platV }), 400);
    arrows(d, v);
  }
  // αναλογικό: στέλνει x,y (-1..1) το πολύ κάθε 40ms
  let gjv = { x: 0, y: 0 }, gjLast = 0, gjTimer = null;
  function gjSend(force) {
    const now = performance.now();
    if (!force && now - gjLast < 40) {
      if (!gjTimer) gjTimer = setTimeout(() => { gjTimer = null; gjSend(true); }, 40);
      return;
    }
    gjLast = now;
    sendMsg(gpMode === 'strip' ? { type: 'joy', x: 0, y: 0, tx: +stripV.toFixed(3) } : { type: 'joy', x: +gjv.x.toFixed(3), y: +gjv.y.toFixed(3) });
  }
  function stickMove(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let sx = e.clientX - (r.left + R), sy = e.clientY - (r.top + R);
    // όταν το κινητό είναι όρθιο το χειριστήριο είναι γυρισμένο 90°: μετατροπή σε συντεταγμένες του χειριστηρίου
    let dx = portrait.matches ? sy : sx, dy = portrait.matches ? -sx : sy;
    const l = Math.hypot(dx, dy), m = R * 0.52;
    if (l > m) { dx = (dx / l) * m; dy = (dy / l) * m; }
    gpKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / m, ny = dy / m;
    if (gpMode === 'joy') {
      gjv = { x: nx, y: ny }; gjSend();
      arrows(nx > 0.4 ? 1 : nx < -0.4 ? -1 : 0, ny > 0.4 ? 1 : ny < -0.4 ? -1 : 0);
      return;
    }
    platSend(nx > 0.35 ? 1 : nx < -0.35 ? -1 : 0, ny > 0.55 ? 1 : ny < -0.55 ? -1 : 0);
  }
  function stickEnd(e) {
    if (e && e.pointerId !== stickId) return;
    stickId = null; stick.classList.remove('held'); gpKnob.style.transform = '';
    if (gpMode !== 'plat') { arrows(0, 0); if (gjv.x || gjv.y) { gjv = { x: 0, y: 0 }; if (gpMode === 'joy') gjSend(true); } } else platSend(0, 0);
  }
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (stickId !== null || (gpMode === 'joy' && $('#scrPlat').classList.contains('off'))) return;
    stickId = e.pointerId; stick.classList.add('held');
    try { stick.setPointerCapture(e.pointerId); } catch (er) {}
    stickMove(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => stick.addEventListener(t, stickEnd));
  stick.addEventListener('contextmenu', (e) => e.preventDefault());
  let dashReady = 0, dashCd = 1400;
  // Σπρωξίματα: το κουμπί κρατιέται για δύναμη και ορμά όταν το αφήσεις (h:1 στο πάτημα, h:0 στο άφημα)
  let dashHold = 0, dashId = null, dashTimers = [];
  const dashCool = (ms) => { const b = $('#platShoot'); b.classList.add('cool'); clearTimeout(dashCool.t); dashCool.t = setTimeout(() => b.classList.remove('cool'), ms); };
  function dashDrop() { // τέλος κρατήματος χωρίς να σταλεί κάτι
    if (dashId === null) return false;
    dashId = null; dashTimers.forEach(clearTimeout); dashTimers = [];
    $('#platShoot').classList.remove('charge', 'full', 'down');
    return true;
  }
  function dashDown(e) {
    const b = $('#platShoot'), wait = Math.max(0, dashReady - performance.now());
    dashDrop(); dashId = e.pointerId;
    try { b.setPointerCapture(e.pointerId); } catch (er) {}
    b.style.setProperty('--hold', dashHold + 'ms'); b.classList.add('down');
    sendMsg({ type: 'dash', h: 1 }); vibrate(12);
    dashTimers = [ // αν δεν έχει επανέλθει ακόμα, η δύναμη αρχίζει να μαζεύεται μόλις επανέλθει
      setTimeout(() => { b.classList.remove('cool'); b.classList.add('charge'); }, wait),
      setTimeout(() => { b.classList.add('full'); vibrate([30, 30, 30]); }, wait + dashHold),
      setTimeout(() => { if (dashDrop()) { dashReady = performance.now() + dashCd; dashCool(dashCd); vibrate(40); } }, wait + 1700), // η τηλεόραση ορμά μόνη της
    ];
  }
  function dashUp(e) {
    if (e.pointerId !== dashId) return;
    const went = $('#platShoot').classList.contains('charge');
    dashDrop(); sendMsg({ type: 'dash', h: 0 });
    if (went) { dashReady = performance.now() + dashCd; dashCool(dashCd); vibrate(35); }
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => $('#platShoot').addEventListener(t, dashUp));
  [['#platJump', 'jump', 15], ['#platShoot', 'dash', 25]].forEach(([sel, type, vib]) => {
    const b = $(sel);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (gpMode !== 'plat') { // ένα κουμπί με χρόνο επαναφόρτισης (ΩΘΗΣΗ, ΒΟΜΒΑ, ΒΕΛΟΣ)
        if ($('#scrPlat').classList.contains('off')) return;
        if (gpMode === 'joy' && dashHold) return dashDown(e);
        if (performance.now() < dashReady) return;
        dashReady = performance.now() + dashCd;
        if (gpMode === 'joy') dashCool(dashCd);
      }
      sendMsg({ type });
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      vibrate(vib);
    });
    b.addEventListener('animationend', () => b.classList.remove('hit'));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  // τρίτο κουμπί: κρατιέται πατημένο (π.χ. «ΤΡΕΞΕ» στη Ζούγκλα) → extra on/off
  {
    const b = $('#platExtra'), ids = new Set();
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (er) {}
      if (!ids.size) { sendMsg({ type: 'extra', on: true }); vibrate(12); }
      ids.add(e.pointerId); b.classList.add('down');
    });
    const up = (e) => {
      if (!ids.delete(e.pointerId) || ids.size) return;
      b.classList.remove('down'); sendMsg({ type: 'extra', on: false });
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => b.addEventListener(t, up));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- γρανάζι: ο παίκτης στήνει μόνος του το χειριστήριο ----------
  // κάθε στοιχείο έχει μετατόπιση (x,y ως κλάσμα πλάτους/ύψους του χειριστηριού) και μέγεθος s· σώζονται στο κινητό
  {
    const scr = $('#scrPlat'), gpIn = scr.querySelector('.gp-in');
    const items = { stick: stick, strip: strip, extra: $('#platExtra'), jump: $('#platJump'), shoot: $('#platShoot') };
    // ξεχωριστή διάταξη για 3 κουμπιά και για 1 κουμπί
    let LKEY = 'tvp_gp_layout', lay = {}, sel = 'stick';
    function load() {
      LKEY = { joy: 'tvp_gp_layout_joy', strip: 'tvp_gp_layout_strip' }[gpMode] || 'tvp_gp_layout';
      sel = gpMode === 'strip' ? 'strip' : 'stick';
      try { lay = JSON.parse(localStorage.getItem(LKEY)) || {}; } catch (er) { lay = {}; }
      Object.keys(items).forEach(apply);
    }
    gpModeCb = () => { if (editing) setEdit(false); load(); };
    const get = (k) => lay[k] || (lay[k] = { x: 0, y: 0, s: 1 });
    function apply(k) {
      const el = items[k], o = lay[k];
      el.style.translate = o && (o.x || o.y) ? `calc(var(--W) * ${o.x.toFixed(4)}) calc(var(--H) * ${o.y.toFixed(4)})` : '';
      el.style.scale = o && o.s !== 1 ? String(o.s) : '';
    }
    const save = () => { try { localStorage.setItem(LKEY, JSON.stringify(lay)); } catch (er) {} };

    // φυσική θέση του στοιχείου μέσα στο χειριστήριο (χωρίς τη μετατόπιση) — για να μη βγαίνει έξω
    function natural(el) {
      let x = 0, y = 0, n = el;
      while (n && n !== gpIn) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    }
    function clamp(k) {
      const el = items[k], o = get(k), W = gpIn.offsetWidth, H = gpIn.offsetHeight, top = scr.querySelector('.gp-top');
      const n = natural(el), hw = (n.w * o.s) / 2, hh = (n.h * o.s) / 2;
      const cx = n.x + n.w / 2 + o.x * W, cy = n.y + n.h / 2 + o.y * H;
      const minY = top.offsetTop + top.offsetHeight * 0.6;
      const ncx = Math.min(Math.max(cx, hw), W - hw), ncy = Math.min(Math.max(cy, minY + hh), H - hh);
      o.x = (ncx - n.x - n.w / 2) / W; o.y = (ncy - n.y - n.h / 2) / H;
    }

    let editing = false, drag = null;
    function select(k) {
      sel = k;
      Object.entries(items).forEach(([kk, el]) => el.classList.toggle('gp-sel', editing && kk === k));
    }
    function setEdit(on) {
      editing = on; scr.classList.toggle('edit', on); $('#gpEdit').hidden = !on;
      if (on) { stickEnd(); platSend(0, 0); } else save();
      select(sel);
    }
    $('#gpGear').addEventListener('click', () => { vibrate(10); setEdit(true); });
    $('#gpDone').addEventListener('click', () => { vibrate(10); setEdit(false); });
    $('#gpReset').addEventListener('click', () => { lay = {}; Object.keys(items).forEach(apply); save(); vibrate(20); });
    const resize = (f) => {
      const o = get(sel); o.s = Math.round(Math.min(1.5, Math.max(0.6, o.s * f)) * 100) / 100;
      clamp(sel); apply(sel); save(); vibrate(8);
    };
    $('#gpSmall').addEventListener('click', () => resize(1 / 1.1));
    $('#gpBig').addEventListener('click', () => resize(1.1));

    // στη ρύθμιση τα αγγίγματα πιάνονται εδώ (capture) και δεν φτάνουν στο παιχνίδι
    scr.addEventListener('pointerdown', (e) => {
      if (!editing) return;
      const el = e.target.closest('.gp-stick, .gp-strip, .gp-btn');
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      const k = Object.keys(items).find((kk) => items[kk] === el);
      const o = get(k);
      select(k);
      drag = { k, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: o.x, y: o.y };
      el.classList.add('gp-drag');
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      vibrate(8);
    }, true);
    scr.addEventListener('pointermove', (e) => {
      if (!editing) return;
      e.stopPropagation();
      if (!drag || e.pointerId !== drag.id) return;
      const sx = e.clientX - drag.sx, sy = e.clientY - drag.sy;
      const dx = portrait.matches ? sy : sx, dy = portrait.matches ? -sx : sy; // γυρισμένο χειριστήριο
      const o = get(drag.k);
      o.x = drag.x + dx / gpIn.offsetWidth; o.y = drag.y + dy / gpIn.offsetHeight;
      clamp(drag.k); apply(drag.k);
    }, true);
    const end = (e) => {
      if (!editing) return;
      e.stopPropagation();
      if (!drag || e.pointerId !== drag.id) return;
      items[drag.k].classList.remove('gp-drag'); drag = null; save();
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => scr.addEventListener(t, end, true));
    load();
    window.addEventListener('resize', () => { if (editing) Object.keys(lay).forEach((k) => { clamp(k); apply(k); }); });
  }

  // ---------- 4 απαντήσεις («Ποιος είναι;») ----------
  let choiceQ = null, choiceSent = null;
  // ---------- Ξερή: τα φύλλα του παίκτη ----------
  const rankOf = (c) => c.slice(0, -1), suitOf = (c) => c.slice(-1);
  let cc = null, cardSel = null, cardHandKey = '', cardSent = -1;
  // η ίδια ζωγραφική με την τηλεόραση (js/xeri-cards.js), σε καμβά μέσα στο φύλλο
  function xcDraw(cv) {
    const im = XeriCards.sprite(cv.dataset.k, 448);
    cv.width = im.width; cv.height = im.height;
    cv.getContext('2d').drawImage(im, 0, 0);
  }
  let xcArt = false;
  function paintCard(el, c, col) {
    if (isChroma()) return paintChroma(el, c, col);
    if (!xcArt) { xcArt = true; XeriCards.load(() => document.querySelectorAll('.pc.xc canvas').forEach(xcDraw)); }
    el.classList.remove('ck'); el.classList.add('xc');
    el.classList.toggle('empty', !c);
    el.replaceChildren(); el.removeAttribute('aria-label');
    if (!c) return;
    if (el.id === 'cardsTop') el.setAttribute('role', 'img');
    el.setAttribute('aria-label', XeriCards.label(c));
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true'); cv.dataset.k = c;
    xcDraw(cv); el.append(cv);
  }
  // ---------- Χρωμοφύλλα: χρωματιστά φύλλα (ίδια οθόνη με την Ξερή) ----------
  const CK = { R: '#ec3b43', Y: '#ffc21a', G: '#22b35e', B: '#2d7ff0' };
  const CKN = { R: 'Κόκκινο', Y: 'Κίτρινο', G: 'Πράσινο', B: 'Μπλε' };
  const isChroma = () => !!(cc && cc.kind === 'chroma');
  const ckBase = (c) => String(c).split('.')[0];
  const ckCol = (c) => { const b = ckBase(c); return CK[b[0]] ? b[0] : null; };
  const ckVal = (c) => { const b = ckBase(c); return CK[b[0]] ? b.slice(1) : b; };
  const CKV = { S: 'χάνει σειρά', V: 'αλλαγή φοράς', D: 'συν 2', W: 'Διαλέγεις χρώμα', F: 'Συν 4 και διαλέγεις χρώμα' };
  const ckName = (c) => { const k = ckCol(c), v = ckVal(c); return k ? `${CKN[k]} ${CKV[v] || v}` : CKV[v]; };
  const ckIco = (d) => `<i><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg></i>`;
  const CKI = {
    play: ckIco('<rect x="6.5" y="9.5" width="11" height="12" rx="2"/><path d="M12 15.5V2.5M8 6l4-3.8L16 6"/>'),
    draw: ckIco('<rect x="6.5" y="2.5" width="11" height="12" rx="2"/><path d="M12 8.5v13M8 18l4 3.8 4-3.8"/>'),
    pass: ckIco('<path d="M4 5v14l8-7zM13 5v14l8-7z"/>'),
  };
  // η ίδια ζωγραφική με την τηλεόραση (js/chroma-cards.js), σε καμβά μέσα στο φύλλο
  function ckDraw(cv) {
    const im = ChromaCards.sprite(cv.dataset.k, 432, true, cv.dataset.col || null);
    cv.width = im.width; cv.height = im.height;
    cv.getContext('2d').drawImage(im, 0, 0);
  }
  let ckArt = false;
  function paintChroma(el, c, chosen) {
    if (!ckArt) { ckArt = true; ChromaCards.load(() => document.querySelectorAll('.pc.ck canvas').forEach(ckDraw)); }
    el.classList.remove('xc');
    el.classList.add('ck');
    el.classList.toggle('empty', !c);
    el.replaceChildren(); el.removeAttribute('aria-label');
    if (!c) return;
    if (el.id === 'cardsTop') el.setAttribute('role', 'img');
    el.setAttribute('aria-label', ckName(c));
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true'); cv.dataset.k = c;
    if (!ckCol(c) && chosen) cv.dataset.col = chosen;
    ckDraw(cv); el.append(cv);
  }
  function ckOk(c) {
    if (!c || !cc) return false;
    if (cc.drew && c !== cc.drew) return false;
    if (!ckCol(c)) return true;
    return ckCol(c) === cc.col || (!!cc.top && !!ckCol(cc.top) && ckVal(c) === ckVal(cc.top));
  }
  let ckPending = null, ckLastSent = false;
  function ckPick(col) {
    $('#ckPick').hidden = true;
    if (!ckPending || !cardsCanPlay()) { ckPending = null; return; }
    ckSend(ckPending, col);
    ckPending = null;
  }
  function ckSend(code, col) {
    sendMsg({ type: 'card', act: 'play', c: code, col: col || null, last: ckLastSent });
    cardSent = cc.tid; vibrate(25);
    const el = [...$('#hand').children].find((b) => b.dataset.c === code);
    if (el) { ckFly(el, code, col); el.classList.add('gone'); }
    cardSel = null; cardsUi();
  }

  // ---------- χειρονομίες (Ξερή και Χρωμοφύλλα) ----------
  // Δεξιά-αριστερά ξεφυλλίζεις, προς τα πάνω πετάς το φύλλο· στα Χρωμοφύλλα σέρνεις και από την τράπουλα για να τραβήξεις. Τα κουμπιά κάνουν τα ίδια.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const xrIn = $('#scrCards .xr-in'), handEl = $('#hand'), deckEl = $('#scrCards .xr-deck'), pileEl = $('#scrCards .xr-pile');
  const uPx = () => xrIn.clientHeight / 100;
  // σημείο της οθόνης → σημείο μέσα στο χειριστήριο (που είναι γυρισμένο 90° όταν το κινητό είναι όρθιο)
  function ckPt(cx, cy) {
    const r = xrIn.getBoundingClientRect();
    return portrait.matches ? { x: cy - r.top, y: r.right - cx } : { x: cx - r.left, y: cy - r.top };
  }
  function ckMid(el) { const r = el.getBoundingClientRect(); return ckPt((r.left + r.right) / 2, (r.top + r.bottom) / 2); }
  // αντίγραφο φύλλου που πετάει πάνω από όλα (το χέρι ξαναχτίζεται μόλις απαντήσει η τηλεόραση)
  function ckGhost(code, w, col) {
    const g = document.createElement('div');
    g.className = 'pc ck-fly' + (code ? '' : ' back'); g.style.width = w + 'px'; g.setAttribute('aria-hidden', 'true');
    if (code) { paintCard(g, code, col); g.removeAttribute('aria-label'); }
    xrIn.append(g);
    return g;
  }
  const ckAt = (p, rot, k) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${rot}deg) scale(${k})`;
  function ckFly(el, code, col) {
    if (calm.matches) return;
    const a = ckMid(el), b = ckMid(pileEl), w = el.offsetWidth, g = ckGhost(code, w, col);
    const m = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - uPx() * 9 };
    g.animate([{ transform: ckAt(a, 0, 1.08) }, { transform: ckAt(m, -190, 0.9), offset: 0.55 }, { transform: ckAt(b, -360, pileEl.offsetWidth / w) }],
      { duration: 340, easing: 'cubic-bezier(.3,.5,.5,1)' }).onfinish = () => g.remove();
  }
  const ckTurnMsg = () => (cc && cc.turn && !cc.active ? `Παίζει: ${cc.turn.name}` : 'Περίμενε…');
  let ck1 = null, ckGestT = 0;   // ck1: η χειρονομία που τρέχει
  const ckLift = () => uPx() * 17;
  function ckScrub(x) {
    let c = null;
    for (const b of handEl.children) if (!c || x >= b.offsetLeft) c = b;
    if (c && c.dataset.c !== cardSel) { cardSel = c.dataset.c; vibrate(8); cardsUi(); }
  }
  function ckGestEnd() {
    if (!ck1) return null;
    const g = ck1; ck1 = null;
    if (g.mode) ckGestT = performance.now();
    if (g.el) { g.el.classList.remove('drag'); g.el.style.transform = ''; }
    if (g.ghost) g.ghost.remove();
    pileEl.classList.remove('dragok', 'dragno'); handEl.classList.remove('drop');
    return g;
  }
  handEl.addEventListener('pointerdown', (e) => {
    if (!cc || ck1) return;
    const b = e.target.closest('.pc');
    ck1 = { id: e.pointerId, p0: ckPt(e.clientX, e.clientY), t0: performance.now(), el: null, b, mode: '' };
  });
  deckEl.addEventListener('pointerdown', (e) => {
    if (!isChroma() || ck1 || !cardsCanPlay() || cc.drew) return;
    ck1 = { id: e.pointerId, p0: ckPt(e.clientX, e.clientY), t0: performance.now(), deck: true, mode: '' };
  });
  function ckMove(e) {
    const g = ck1;
    if (!g || e.pointerId !== g.id) return;
    const p = ckPt(e.clientX, e.clientY), dx = p.x - g.p0.x, dy = p.y - g.p0.y, u = uPx();
    if (!g.mode) {
      if (Math.hypot(dx, dy) < Math.max(8, u * 2.4)) return;
      g.mode = g.deck ? 'deck' : -dy > Math.abs(dx) ? 'lift' : 'scrub';
      try { (g.deck ? deckEl : handEl).setPointerCapture(e.pointerId); } catch (err) {}
      if (g.deck) { g.ghost = ckGhost(null, deckEl.offsetWidth); handEl.classList.add('drop'); vibrate(10); }
      else if (g.mode === 'lift') { if (!g.b) { g.mode = 'scrub'; ckScrub(p.x); } else ckGrab(g, g.b, p); }
    }
    if (g.mode === 'scrub') {
      ckScrub(p.x);
      if (g.y1 === undefined || p.y > g.y1) g.y1 = p.y;       // το πιο χαμηλό σημείο: από εκεί μετράει το σήκωμα
      if (g.y1 - p.y > u * 9) {
        const b = [...handEl.children].find((k) => k.dataset.c === cardSel);
        if (b) { g.mode = 'lift'; ckGrab(g, b, { x: p.x, y: g.y1 }); }
      }
    }
    if (g.mode === 'lift') {
      if (!g.el.isConnected) return void ckGestEnd();
      const on = cardsCanPlay(), k = on ? 1 : 0.3, ly = Math.min(0, p.y - g.from.y), far = -ly > ckLift();
      g.el.style.transform = `translate(${(p.x - g.from.x) * k}px, ${ly * k}px) scale(1.12)`;
      if (on && far !== g.far) { g.far = far; if (far) vibrate(12); const ok = !isChroma() || ckOk(g.el.dataset.c); pileEl.classList.toggle('dragok', far && ok); pileEl.classList.toggle('dragno', far && !ok); }
    }
    if (g.mode === 'deck') {
      g.ghost.style.transform = ckAt(p, 6, 1.15);
      const far = dx > u * 16; if (far !== g.far) { g.far = far; if (far) vibrate(12); }
    }
  }
  function ckGrab(g, b, from) {
    g.el = b; g.from = from; b.classList.add('drag');
    if (cardSel !== b.dataset.c) { cardSel = b.dataset.c; cardsUi(); }
    vibrate(10);
  }
  function ckUp(e) {
    if (!ck1 || e.pointerId !== ck1.id) return;
    const live = ck1, p = ckPt(e.clientX, e.clientY);
    if (e.type !== 'pointerup') return void ckGestEnd();
    if (live.mode === 'lift' && live.el.isConnected) {
      const up = live.from.y - p.y, quick = up > uPx() * 9 && performance.now() - live.t0 < 260;
      if (up > ckLift() || quick) {
        // το φύλλο φεύγει από εκεί που το άφησε το δάχτυλο: πρώτα παίζεται, μετά καθαρίζει η χειρονομία
        if (cardsCanPlay()) { cardSel = live.el.dataset.c; cardAct('throw'); } else { vibrate(30); cardHint(ckTurnMsg()); }
      }
    } else if (live.mode === 'deck' && live.far) ckAct('take');
    ckGestEnd();
  }
  [handEl, deckEl].forEach((el) => { el.addEventListener('pointermove', ckMove); el.addEventListener('pointerup', ckUp); el.addEventListener('pointercancel', ckUp); el.addEventListener('contextmenu', (e) => e.preventDefault()); });
  const ckGest = () => performance.now() - ckGestT < 350;   // το κλικ που ακολουθεί μια χειρονομία δεν μετράει

  // τα νέα φύλλα έρχονται από την τράπουλα
  function ckDeal(kids, old) {
    if (calm.matches || !deckEl.offsetWidth) return;
    const d = ckMid(deckEl); let n = 0;
    kids.forEach((b) => {
      if (old.includes(b.dataset.c)) return;
      const m = { x: b.offsetLeft + b.offsetWidth / 2, y: b.offsetTop + b.offsetHeight / 2 };
      b.animate([{ transform: `translate(${d.x - m.x}px, ${d.y - m.y}px) rotate(-30deg) scale(.45)`, opacity: 0.4 }, { opacity: 1, offset: 0.4 }, {}],
        { duration: 380, delay: 60 * n++, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
    });
  }

  // ατάκες όσο περιμένεις, και «ΠΙΑΣ' ΤΟΝ!» όταν κάποιος ξέχασε το «ΤΕΛΕΥΤΑΙΟ!»
  let sayKey = '', sayT = 0, swapT = 0;
  function ckSocial(c, ck) {
    const say = c.say && c.say.length ? c.say : null, box = $('#ckSay');
    if (box.hidden !== !say) { swapT = performance.now(); box.hidden = !say; $('#btnThrow').hidden = $('#btnTake').hidden = !!say; }
    const key = say ? say.join('|') : sayKey;
    if (key !== sayKey) {
      sayKey = key;
      box.replaceChildren(...say.map((t, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = t;
        b.addEventListener('click', () => {
          const now = performance.now();
          if (now - swapT < 450 || now - sayT < 1550) return;   // μόλις άλλαξαν τα κουμπιά ή μόλις έστειλες
          sayT = now; vibrate(15);
          sendMsg({ type: 'card', act: 'say', i });
          box.classList.add('wait'); b.classList.add('sent');
          setTimeout(() => { box.classList.remove('wait'); b.classList.remove('sent'); }, 1550);
        });
        return b;
      }));
    }
    const k = $('#btnCatch'), q = ck ? c.catch : null;
    if (q) { k.dataset.i = q.i; k.querySelector('small').textContent = `${q.name}: ξέχασε το «Τελευταίο»`; }
    k.hidden = !q;
  }
  $('#btnCatch').addEventListener('click', (e) => {
    if (!cc || !cc.catch) return;
    sendMsg({ type: 'card', act: 'catch', i: +e.currentTarget.dataset.i }); vibrate([30, 20, 50]);
    e.currentTarget.hidden = true;
  });

  function ckAct(act) {
    if (!cardsCanPlay()) return cardHint(cc && cc.turn ? `Παίζει: ${cc.turn.name}` : 'Περίμενε…');
    if (act === 'take') {
      if (cc.drew) sendMsg({ type: 'card', act: 'pass' }); else sendMsg({ type: 'card', act: 'draw' });
      cardSent = cc.tid; vibrate(20); cardSel = null; cardsUi(); return;
    }
    if (!cardSel) { vibrate(30); return cardHint(cc.drew ? 'Διάλεξε το φύλλο που τράβηξες ή πάτα «ΠΑΣΟ»' : 'Διάλεξε πρώτα ένα φύλλο'); }
    if (!ckOk(cardSel)) {
      vibrate([30, 40, 30]);
      if (cc.drew) return cardHint('Μπορείς να παίξεις μόνο το φύλλο που τράβηξες');
      return cardHint(`Δεν κάνει! Θέλει ${CKN[cc.col] || ''} ή ίδιο σύμβολο. Αλλιώς «ΤΡΑΒΑ»`);
    }
    if (!ckCol(cardSel)) { ckPending = cardSel; $('#ckPick').hidden = false; vibrate(15); return; }
    ckSend(cardSel);
  }
  document.querySelectorAll('#ckPick [data-col]').forEach((b) => b.addEventListener('click', () => ckPick(b.dataset.col)));
  $('#ckPickNo').addEventListener('click', () => { ckPending = null; $('#ckPick').hidden = true; });
  window.addEventListener('resize', () => { if (cc && !$('#scrCards').hidden) setTimeout(() => renderCards(cc), 60); });
  $('#scrCards .xr-deck').addEventListener('click', () => { if (isChroma() && !cc.drew && !ckGest()) ckAct('take'); });
  $('#btnLast').addEventListener('click', () => {
    if (!cc || !cc.last || ckLastSent) return;
    ckLastSent = true; vibrate([40, 30, 40]);
    sendMsg({ type: 'card', act: 'last' });
    $('#btnLast').hidden = true;
  });

  let cHintT = 0;
  function cardHint(t) {
    const h = $('#cardsHint');
    h.textContent = t || ''; h.classList.remove('on'); void h.offsetWidth; h.classList.add('on');
    clearTimeout(cHintT); cHintT = setTimeout(() => h.classList.remove('on'), 1800);
  }
  const cardTakes = (c) => !!(cc && cc.top && c && (rankOf(c) === 'J' || rankOf(c) === rankOf(cc.top)));
  function cardsCanPlay() { return cc && cc.active && cardSent !== cc.tid; }
  function renderCards(c) {
    const wasCk = isChroma();
    cc = c;
    const ck = isChroma();
    if (wasCk !== ck) { cardHandKey = ''; $('#cardsTop').dataset.c = '-'; }
    $('#btnThrow').hidden = $('#btnTake').hidden = !$('#ckSay').hidden;
    $('#scrCards').classList.toggle('ck', ck); $('#scrCards').classList.toggle('xe', !ck);
    $('#btnThrow').innerHTML = ck ? CKI.play + 'ΠΑΙΞΕ' : CKI.play + 'ΠΕΤΑ';
    $('#btnTake').innerHTML = ck ? (c.drew ? CKI.pass + 'ΠΑΣΟ' : CKI.draw + 'ΤΡΑΒΑ') : CKI.draw + 'ΠΑΡΕ ΤΑ';
    $('#btnTake').classList.toggle('pass', ck && !!c.drew);
    if (!c.last || c.called) ckLastSent = !!c.called;
    $('#btnLast').hidden = !(ck && c.last && !ckLastSent);
    if (!ck || !c.active) { $('#ckPick').hidden = true; ckPending = null; }
    if (ck) {
      const ring = $('#scrCards .xr-pile');
      ring.style.setProperty('--kc', CK[c.col] || 'transparent');
      $('#cardsPileN').textContent = c.col ? CKN[c.col] : '';
    }
    ckSocial(c, ck);
    const key = c.hand.join(','), oldHand = cardHandKey ? cardHandKey.split(',') : []; let dealt = false;
    if (!c.hand.includes(cardSel)) cardSel = null;
    if (key !== cardHandKey) {
      cardHandKey = key; dealt = true; ckGestEnd();
      $('#hand').replaceChildren(...c.hand.map((code) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'pc'; b.dataset.c = code;
        paintCard(b, code);
        b.addEventListener('click', () => {
          if (ckGest()) return;
          cardSel = cardSel === code ? null : code; vibrate(10); cardsUi();
        });
        return b;
      }));
    }
    $('#hand').dataset.n = c.hand.length;
    const kids = [...$('#hand').children], mid = (kids.length - 1) / 2;
    const step = Math.min(5, 36 / Math.max(1, kids.length)), yk = Math.min(1.6, 30 / Math.max(1, kids.length * kids.length));
    let ov = '';
    if (kids.length > 1) {
      const hw = $('#hand').clientWidth, cw = kids[0].offsetWidth || 1;
      ov = Math.min(-cw * 0.32, (hw * 0.8 - cw) / (kids.length - 1) - cw) + 'px';
    }
    kids.forEach((b, i) => { const d = i - mid; b.style.setProperty('--a', (d * step) + 'deg'); b.style.setProperty('--y', (d * d * yk) + '%'); b.style.zIndex = i + 1; b.style.marginLeft = i && ov ? ov : ''; b.classList.toggle('ok', !!c.active && (ck ? ckOk(b.dataset.c) : cardTakes(b.dataset.c))); });
    if (dealt) ckDeal(kids, oldHand);
    const topEl = $('#cardsTop');
    if (topEl.dataset.c !== (c.top || '')) {
      topEl.dataset.c = c.top || ''; paintCard(topEl, c.top, c.col);
      topEl.style.animation = 'none'; void topEl.offsetWidth; topEl.style.animation = '';
    }
    if (!ck) $('#cardsPileN').textContent = c.pileN ? `${c.pileN} ${c.pileN === 1 ? 'φύλλο' : 'φύλλα'}` : 'άδειο';
    $('#scrCards').dataset.pile = Math.min(c.pileN || 0, 3);
    $('#scrCards').dataset.deck = c.deckN > 12 ? 3 : c.deckN > 0 ? (c.deckN > 6 ? 2 : 1) : 0;
    $('#cardsDeckN').textContent = c.deckN ? `${c.deckN} φύλλα` : 'τελείωσε';
    $('#cardsScore').textContent = c.pts === undefined ? c.scoreText || '' : `${c.pts} ${c.pts === 1 ? 'πόντος' : 'πόντοι'} · ${c.won} ${c.won === 1 ? 'φύλλο' : 'φύλλα'}`;
    xeriWon(c); cardClock(c);
    $('#cardsMsg').textContent = c.label || '';
    $('#cardsMsg').style.color = c.active ? '#ffe27a' : c.turn ? c.turn.color : '';
    $('#cardsSub').textContent = c.sub || '';
    cardsUi();
  }
  function cardsUi() {
    const on = cardsCanPlay();
    $('#scrCards').classList.toggle('mine', !!on);
    [...$('#hand').children].forEach((b) => { const on = b.dataset.c === cardSel; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
    if (isChroma()) {
      const any = cc.hand.some(ckOk);
      $('#btnThrow').classList.toggle('ready', !!(on && cardSel && ckOk(cardSel)));
      $('#btnTake').classList.toggle('ready', !!(on && (cc.drew ? !cardSel : !any)));
    } else {
      // Ξερή: ένα κουμπί τη φορά, αυτό που ταιριάζει στο φύλλο που διάλεξες
      const t = cardTakes(cardSel), say = !$('#ckSay').hidden;
      $('#btnThrow').hidden = say || t; $('#btnTake').hidden = say || !t;
      $('#btnThrow').classList.toggle('ready', !!(on && cardSel)); $('#btnTake').classList.toggle('ready', !!on);
    }
    $('#btnThrow').classList.toggle('off', !on);
    $('#btnTake').classList.toggle('off', !on);
  }
  function cardAct(act) {
    if (isChroma()) return ckAct(act);
    if (!cardsCanPlay()) return cardHint(cc && cc.turn ? `Παίζει: ${cc.turn.name}` : 'Περίμενε…');
    if (!cardSel) { vibrate(30); return cardHint('Διάλεξε πρώτα ένα φύλλο'); }
    const code = cardSel, t = cardTakes(code);
    sendMsg({ type: 'card', c: code, act: t ? 'take' : 'throw' });
    cardSent = cc.tid; vibrate(t ? [40, 30, 60] : 25);
    const el = [...$('#hand').children].find((b) => b.dataset.c === code);
    if (el) { ckFly(el, code); el.classList.add('gone'); }
    cardSel = null; cardsUi();
  }

  // Ξερή: τα φύλλα που μάζεψες πετούν στο σκορ σου· κάθε ξερή γεμίζει την οθόνη
  let xWon = -1, xXeri = 0;   // -1: μόλις άνοιξε η σελίδα, δεν γιορτάζουμε παλιά
  function xeriWon(c) {
    const won = c.won || 0, more = xWon < 0 ? 0 : won - xWon, x = xWon >= 0 && (c.xeri || 0) > xXeri;
    xWon = won; xXeri = c.xeri || 0;
    if (x) {
      const b = $('#xrBoom'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
      setTimeout(() => b.classList.remove('on'), 2000);
    }
    if (more <= 0 || c.pts === undefined || calm.matches) return;
    const a = ckMid(pileEl), d = ckMid($('#cardsScore')), n = Math.min(more, 7), w = pileEl.offsetWidth;
    for (let i = 0; i < n; i++) {
      const g = ckGhost(null, w);
      g.animate([{ transform: ckAt(a, i * 9 - 20, 1), opacity: 1 }, { transform: ckAt({ x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 + uPx() * 12 }, 120, 0.8), offset: 0.55 }, { transform: ckAt(d, 330, 0.2), opacity: 0.6 }],
        { duration: 520, delay: i * 55, easing: 'cubic-bezier(.4,.1,.5,1)', fill: 'both' }).onfinish = () => g.remove();
    }
    $('#cardsScore').animate([{}, { transform: 'scale(1.22)', background: '#8a5a12' }, {}], { duration: 420, delay: 420 + n * 55 });
  }
  // χρόνος που μένει στη σειρά σου
  let clockTid = -1;
  function cardClock(c) {
    const k = $('#cardsTime'), on = !!(c.active && c.left && c.limit);
    k.hidden = !on;
    if (!on) { clockTid = -1; return; }
    if (clockTid === c.tid) return;
    clockTid = c.tid;
    k.firstElementChild.getAnimations().forEach((q) => q.cancel());
    k.firstElementChild.animate([{ transform: `scaleX(${c.left / c.limit})` }, { transform: 'scaleX(0)' }], { duration: c.left * 1000, fill: 'forwards' });
  }
  const swapped = () => performance.now() - swapT < 450;  // μόλις πήραν τη θέση που είχαν οι ατάκες
  $('#btnThrow').addEventListener('click', () => swapped() || cardAct('throw'));
  $('#btnTake').addEventListener('click', () => swapped() || cardAct('take'));

  function renderChoice(c) {
    const box = $('#choices');
    if (choiceQ !== c.q) {
      choiceQ = c.q; choiceSent = null;
      box.replaceChildren(...c.opts.map((o, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'choice';
        b.style.setProperty('--oc', c.colors[i]);
        b.innerHTML = '<i></i><span></span>';
        b.querySelector('i').textContent = c.letters[i];
        b.querySelector('span').textContent = o;
        b.addEventListener('click', () => {
          if (box.classList.contains('off') || choiceSent === choiceQ) return;
          choiceSent = choiceQ;
          sendMsg({ type: 'ans', i });
          b.classList.add('picked'); box.classList.add('off');
          vibrate(20);
        });
        return b;
      }));
    }
    const picked = c.picked != null ? c.picked : null;
    box.classList.toggle('off', !c.active || choiceSent === choiceQ);
    [...box.children].forEach((b, i) => {
      b.classList.toggle('picked', picked === i);
      b.classList.toggle('good', c.correct === i);
      b.classList.toggle('bad', c.correct != null && picked === i && c.correct !== i);
    });
    $('#choiceMsg').textContent = c.label || '';
    $('#choiceSub').textContent = c.sub || '';
  }

  // ---------- Πάντα ξέρω!: κόκκινο κουμπί, 4 απαντήσεις, λίστα στόχων ----------
  const QZ_SHAPES = ['<circle cx="10" cy="10" r="9"/>', '<path d="M10 1.5 19.5 18.5H.5z"/>', '<rect x="2" y="2" width="16" height="16"/>', '<path d="M10 0 20 10 10 20 0 10z"/>'];
  let qz = null, qzSent = '', qzList = '';
  const qzStep = (c) => [c.q, c.view, c.label].join('|'); // κάθε βήμα δέχεται ένα πάτημα
  $('#qzBtn').addEventListener('pointerdown', () => {
    if (!qz || $('#qzBtn').disabled) return;
    if (qz.multi) { vibrate(12); return sendMsg({ type: 'tap' }); } // συνεχόμενα πατήματα (κλέβουμε μπαμπού)
    $('#qzBtn').disabled = true; vibrate(25); sendMsg({ type: 'tap' });
  });
  $('#qzBtn').addEventListener('click', (e) => { // πληκτρολόγιο ή αναγνώστης οθόνης
    if (!qz || $('#qzBtn').disabled) return;
    if (qz.multi) { if (!e.detail) sendMsg({ type: 'tap' }); return; } // με δάχτυλο το έστειλε ήδη το pointerdown
    $('#qzBtn').disabled = true; sendMsg({ type: 'tap' });
  });
  $('#qzBig').addEventListener('click', () => { // η φάτσα σου φωνάζει στην τηλεόραση
    const b = $('#qzBig'); vibrate(15); sendMsg({ type: 'extra' });
    b.classList.remove('yell'); void b.offsetWidth; b.classList.add('yell');
  });
  // «Στο περίπου»: αριθμός με μπάρα και κουμπιά −/+ (κρατημένα τρέχουν όλο και πιο γρήγορα)
  const qzN = { key: '', v: 0, t: null };
  function qzShow(v) {
    const c = qz, n = Math.round((v - c.lo) / c.step);
    qzN.v = Math.min(c.hi, Math.max(c.lo, c.lo + n * c.step));
    $('#qzRange').value = qzN.v;
    $('#qzVal').textContent = (c.unit ? String(qzN.v).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : qzN.v) + (c.unit ? ' ' + c.unit : '');
  }
  $('#qzRange').addEventListener('input', () => qz && qzShow(+$('#qzRange').value));
  [['#qzMinus', -1], ['#qzPlus', 1]].forEach(([id, d]) => {
    const stop = () => { clearTimeout(qzN.t); qzN.t = null; };
    $(id).addEventListener('pointerdown', () => {
      stop(); let k = 0;
      const run = () => { if (!qz || qz.view !== 'num') return stop(); qzShow(qzN.v + d * qz.step * (k > 30 ? 10 : k > 14 ? 3 : 1)); k++; qzN.t = setTimeout(run, k === 1 ? 380 : 75); };
      vibrate(10); run();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => $(id).addEventListener(e, stop));
    $(id).addEventListener('click', (e) => { if (!e.detail && qz) qzShow(qzN.v + d * qz.step); });
    $(id).addEventListener('contextmenu', (e) => e.preventDefault());
  });
  $('#qzLock').addEventListener('click', () => {
    if (!qz || qz.view !== 'num' || $('#qzLock').disabled) return;
    $('#qzLock').disabled = true; vibrate(25); sendMsg({ type: 'ans', i: 0, v: qzN.v, q: qz.q });
  });
  function qzAnswer(i, b) {
    if (!qz || !qz.active || qzSent === qzStep(qz)) return;
    qzSent = qzStep(qz);
    b.classList.add('picked'); b.parentElement.classList.add('off');
    vibrate(20); sendMsg({ type: 'ans', i, q: qz.q });
  }
  QZ_SHAPES.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'k' + i;
    b.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">${s}</svg><span></span>`;
    b.addEventListener('click', () => b.disabled || qzAnswer(i, b));
    $('#qzKeys').append(b);
  });
  function renderQuiz(c) {
    qz = c;
    const sent = qzSent === qzStep(c), keys = c.view === 'keys';
    $('#qzFace').style.backgroundImage = $('#qzBig').style.backgroundImage = `url(img/quiz/face-${c.seat}.jpg)`;
    $('#qzPts').textContent = c.pts;
    $('#qzMsg').textContent = c.label || '';
    $('#qzSub').textContent = c.sub || ''; $('#qzSub').hidden = !c.sub;
    $('#scrQuiz').dataset.view = c.view;
    $('#qzDome').hidden = !c.dome;
    $('#qzBtn').textContent = c.dome || '';
    $('#qzBtn').disabled = !(keys ? c.domeOn : c.active);
    $('#qzBig').disabled = !c.shout;
    $('#qzNum').hidden = c.view !== 'num';
    if (c.view === 'num' && qzN.key !== c.q + '') { // νέα ερώτηση: ξεκινά από τυχαίο σημείο, για να μη δίνει στοιχείο
      qzN.key = c.q + ''; $('#qzLock').disabled = false;
      const r = $('#qzRange'); r.min = c.lo; r.max = c.hi; r.step = c.step;
      qzShow(c.lo + (c.hi - c.lo) * (0.2 + Math.random() * 0.6));
    }
    if (c.view !== 'num') qzN.key = '';
    const box = $('#qzKeys');
    box.hidden = !keys;
    if (keys) {
      box.classList.toggle('off', !c.active || sent);
      [...box.children].forEach((b, i) => {
        const dead = c.dead.includes(i);
        b.hidden = i >= c.opts.length;
        b.querySelector('span').textContent = c.opts[i] || '';
        b.disabled = !c.active || dead;
        b.classList.toggle('dead', dead);
        b.classList.toggle('picked', c.picked === i || (sent && c.picked == null && b.classList.contains('picked')));
        b.classList.toggle('good', c.correct === i);
        b.classList.toggle('bad', c.correct != null && c.picked === i && c.correct !== i);
      });
    }
    const pick = $('#qzPick');
    pick.hidden = c.view !== 'pick';
    if (c.view !== 'pick') { qzList = ''; return; }
    const sig = JSON.stringify([c.q, c.items]);
    if (sig === qzList) return;
    qzList = sig; pick.classList.remove('off');
    pick.replaceChildren(...c.items.map((o, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = o.seat == null ? 'lvl' : 's' + o.seat;
      if (c.on === i) b.classList.add('on');
      b.innerHTML = (o.seat == null ? '' : `<i class="qz-face" style="background-image:url(img/quiz/face-${o.seat}.jpg)"></i>`) + '<span><b></b><small></small></span>';
      b.querySelector('b').textContent = o.name; b.querySelector('small').textContent = o.sub;
      b.addEventListener('click', () => qzAnswer(i, b));
      return b;
    }));
  }

  // ---------- Καραόκε: το κινητό γίνεται μικρόφωνο ----------
  // Το μικρόφωνο «καλεί» την τηλεόραση (PeerJS media call) και στέλνει τη φωνή ζωντανά.
  const M = { want: false, stream: null, call: null, ac: null, an: null, buf: null, raf: 0, lvlT: 0, muted: false, vol: 6, fx: true, live: false, retryT: null };
  const micOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext !== false);

  async function micStart() {
    $('#micErr').textContent = '';
    if (!micOk()) { $('#micErr').textContent = 'Αυτός ο browser δεν δίνει πρόσβαση στο μικρόφωνο. Άνοιξε τη σελίδα σε Chrome ή Safari.'; return; }
    M.want = true; micUi();
    try {
      M.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, latency: 0 },
        video: false,
      });
    } catch (e) {
      M.want = false; micUi();
      const n = e && e.name;
      $('#micErr').textContent = n === 'NotAllowedError' || n === 'SecurityError'
        ? 'Δεν δόθηκε άδεια για το μικρόφωνο. Πάτα το εικονίδιο 🔒 δίπλα στη διεύθυνση και επίτρεψε το «Μικρόφωνο».'
        : n === 'NotFoundError' ? 'Δεν βρέθηκε μικρόφωνο σε αυτή τη συσκευή.' : 'Το μικρόφωνο δεν άνοιξε (' + (n || e) + ').';
      return;
    }
    if (!M.want) return micStop();
    M.stream.getAudioTracks().forEach((t) => (t.enabled = !M.muted));
    micMeter();
    sendMsg({ type: 'mic', a: 'on', v: true });
    sendMsg({ type: 'mic', a: 'vol', v: M.vol });
    sendMsg({ type: 'mic', a: 'fx', v: M.fx });
    sendMsg({ type: 'mic', a: 'mute', v: M.muted });
    micCall();
    if (navigator.vibrate) vibrate([30, 30, 60]);
  }

  function micCall() {
    clearTimeout(M.retryT); M.retryT = null;
    if (!M.want || !M.stream) return;
    if (!peer || !peer.open) { M.retryT = setTimeout(micCall, 1500); return; }
    if (M.call) { const c = M.call; M.call = null; try { c.close(); } catch (e) {} }
    let call;
    try { call = peer.call(TVP.PREFIX + code, M.stream, { metadata: { cid } }); } catch (e) { call = null; }
    if (!call) { M.retryT = setTimeout(micCall, 2000); return; }
    M.call = call; M.callT = Date.now();
    const again = () => { if (M.call === call) { M.call = null; if (M.want) M.retryT = setTimeout(micCall, 1500); } };
    call.on('close', again);
    call.on('error', again);
  }

  function micMeter() {
    try {
      if (!M.ac) M.ac = new (window.AudioContext || window.webkitAudioContext)();
      if (M.ac.state === 'suspended') M.ac.resume();
      const src = M.ac.createMediaStreamSource(M.stream);
      M.an = M.ac.createAnalyser(); M.an.fftSize = 512; M.buf = new Float32Array(M.an.fftSize);
      src.connect(M.an); M.src = src;
    } catch (e) { M.an = null; }
    cancelAnimationFrame(M.raf);
    let sm = 0;
    const loop = (t) => {
      if (!M.stream) return;
      M.raf = requestAnimationFrame(loop);
      let v = 0;
      if (M.an && !M.muted) {
        M.an.getFloatTimeDomainData(M.buf);
        let s = 0; for (let i = 0; i < M.buf.length; i++) s += M.buf[i] * M.buf[i];
        v = Math.min(1, Math.sqrt(s / M.buf.length) * 4.5);
      }
      sm += (v - sm) * (v > sm ? 0.5 : 0.15);
      $('#micBtn').style.setProperty('--lv', sm.toFixed(3));
      if (t - M.lvlT > 120) { M.lvlT = t; sendMsg({ type: 'mic', a: 'lvl', v: +sm.toFixed(2) }); }
    };
    M.raf = requestAnimationFrame(loop);
  }

  function micStop() {
    const had = M.want || M.stream;
    M.want = false; M.live = false;
    clearTimeout(M.retryT); M.retryT = null;
    cancelAnimationFrame(M.raf);
    if (M.call) { const c = M.call; M.call = null; try { c.close(); } catch (e) {} }
    if (M.src) { try { M.src.disconnect(); } catch (e) {} M.src = null; }
    if (M.stream) { M.stream.getTracks().forEach((t) => t.stop()); M.stream = null; }
    $('#micBtn').style.setProperty('--lv', 0);
    if (had && st && st.ctrl && st.ctrl.mode === 'mic') sendMsg({ type: 'mic', a: 'on', v: false });
    micUi();
  }

  function micUi() {
    const on = !!M.stream, b = $('#micBtn');
    b.classList.toggle('on', on && M.live);
    b.classList.toggle('wait', M.want && !(on && M.live));
    b.classList.toggle('muted', on && M.muted);
    $('#micState').textContent = !M.want ? 'ΑΝΟΙΞΕ' : !on ? 'ΑΔΕΙΑ…' : !M.live ? 'ΣΥΝΔΕΣΗ…' : M.muted ? 'ΣΙΓΑΣΗ' : 'ΖΩΝΤΑΝΑ';
    $('#micCtl').classList.toggle('off', !on);
    $('#micMute').classList.toggle('sel', M.muted);
    $('#micMute').textContent = M.muted ? '🎤 Ήχος' : '🔇 Σίγαση';
    $('#micFx').classList.toggle('sel', M.fx);
    $('#micVol').textContent = M.vol;
  }

  function renderMic(c) {
    M.live = !!c.live;
    if (typeof c.vol === 'number' && !M.stream) M.vol = c.vol;
    if (!M.stream && typeof c.fx === 'boolean') M.fx = c.fx;
    // η τηλεόραση έχασε τον ήχο ενώ το μικρόφωνο είναι ανοιχτό: ξανακάλεσέ την
    if (M.stream && M.want && !c.live && !M.retryT && Date.now() - (M.callT || 0) > 7000) M.retryT = setTimeout(() => { M.retryT = null; if (!M.live) micCall(); }, 500);
    $('#micMsg').textContent = M.stream ? c.label || '' : 'Δοκιμή μικροφώνου';
    $('#micSub').textContent = M.stream ? c.sub || '' : 'Πάτα το μικρόφωνο και δώσε άδεια. Η φωνή σου θα ακούγεται από την τηλεόραση.';
    $('#micLat').textContent = c.live && c.lat ? `καθυστέρηση ≈ ${c.lat} ms` : '';
    micUi();
  }

  $('#micBtn').addEventListener('click', () => {
    if (!M.want) return micStart();
    if (M.stream) { micStop(); vibrate(20); }
  });
  $('#micMute').addEventListener('click', () => {
    M.muted = !M.muted;
    if (M.stream) M.stream.getAudioTracks().forEach((t) => (t.enabled = !M.muted));
    sendMsg({ type: 'mic', a: 'mute', v: M.muted }); vibrate(15); micUi();
  });
  const micVol = (d) => { M.vol = Math.max(0, Math.min(10, M.vol + d)); sendMsg({ type: 'mic', a: 'vol', v: M.vol }); vibrate(10); micUi(); };
  $('#micDn').addEventListener('click', () => micVol(-1));
  $('#micUp').addEventListener('click', () => micVol(1));
  $('#micFx').addEventListener('click', () => { M.fx = !M.fx; sendMsg({ type: 'mic', a: 'fx', v: M.fx }); vibrate(15); micUi(); });
  addEventListener('pagehide', () => micStop());

  let fxT = null;
  function showFx(t) {
    const f = $('#fxMsg');
    f.textContent = t || ''; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    clearTimeout(fxT); fxT = setTimeout(() => f.classList.remove('on'), 1600);
  }

  $('#btnStart').addEventListener('click', () => conn && conn.open && conn.send({ type: 'start' }));
  $('#btnLobby').addEventListener('click', () => conn && conn.open && conn.send({ type: 'lobby' }));

  // ---------- ρίψη ----------
  const pad = $('#pad'), ball = $('#ball'), fill = $('#meterFill');
  let drag = null, lastAim = 0, thrown = false;

  function calc(e) {
    const up = drag.y0 - e.clientY, dx = e.clientX - drag.x0;
    const H = pad.clientHeight;
    const p = Math.max(0, Math.min(1, up / (H * 0.62)));
    const ax = cups ? cupsAim(up, dx, p) : up > 12 ? Math.max(-1, Math.min(1, dx / up / 0.55)) : 0;
    return { up, dx, p, ax, o: hoop ? hoopAim(up, dx) : undefined };
  }

  // ---------- Ποτηράκια: τα βλέπει και στο κινητό, σημαδεύει πάνω τους, και το μπαλάκι πετά προς τα εκεί ----------
  // cups: ό,τι έστειλε η τηλεόραση (rack, map). Η προοπτική είναι ίδια με της τηλεόρασης, με μονάδα το ύψος του #pad
  const view = $('#cupsView'), lastMark = $('#meterLast');
  let cups = null, cupsKey = '', cupEls = [], cupBall = null, lastP = null;
  const CUP_SVG = '<svg viewBox="0 0 100 124"><path class="b" d="M3 24 17 108a33 12 0 0 0 66 0L97 24z"/><path fill="url(#cpS)" d="M3 24 17 108a33 12 0 0 0 66 0L97 24z"/><path d="M8 54q42 26 84 0M10 66q40 26 80 0" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/><ellipse class="rim" cx="50" cy="25" rx="48" ry="23"/><ellipse cx="50" cy="26" rx="42" ry="18.5" fill="#a79ea8"/><ellipse cx="50" cy="31" rx="38" ry="14.5" fill="#ff9a1f"/><ellipse cx="38" cy="30" rx="13" ry="3" fill="#fff" fill-opacity=".45"/></svg>';
  const STAR = '<svg class="st" viewBox="0 0 24 24"><path d="M12 2.2l3 6.3 6.8.9-5 4.8 1.3 6.8L12 17.6 5.9 21l1.3-6.8-5-4.8 6.8-.9z" fill="#ffc21f" stroke="#5a2c00" stroke-width="2" stroke-linejoin="round"/></svg>';
  const cupsProj = (x, y, z) => {
    const m = cups.map, H = pad.clientHeight, c = Math.cos(m.cam[2]), s = Math.sin(m.cam[2]), dy = y - m.cam[0], dz = z - m.cam[1], k = (m.f * H) / (dz * c - dy * s);
    return { x: pad.clientWidth / 2 + x * k, y: m.cy * H - (dy * c + dz * s) * k, k };
  };
  const ballY = () => ball.offsetTop + ball.offsetHeight / 2;
  // η ευθεία του δαχτύλου περνά πάνω από το ποτηράκι που δείχνει· η δύναμη λέει σε ποια σειρά φτάνει
  function cupsAim(up, dx, p) {
    if (up <= 12) return 0;
    const m = cups.map, q = cupsProj(0, m.cup[1], m.z0 + p * m.dz);
    return Math.max(-1, Math.min(1, (dx / up) * Math.max(0, ballY() - q.y) / q.k / m.kx));
  }
  function cupsUi(c) {
    if (!c || !c.map || !c.map.cam) {
      if (!cups) return;
      cups = null; cupsKey = ''; cupEls = []; view.hidden = true; view.replaceChildren(); lastMark.hidden = true; lastP = null;
      if (cupBall) { cupBall.remove(); cupBall = null; }
      shotMsg.classList.remove('on'); $('#scrPad').classList.remove('cups');
      return;
    }
    const old = cups; cups = c;
    $('#scrPad').classList.add('cups'); view.hidden = false;
    // νέα τριάδα ή νέο μέγεθος: ξαναστήσιμο· αλλιώς φεύγουν μόνο όσα πέτυχε
    const key = c.rack.map((r) => r[0] + ',' + r[1]).join() + (c.rack.some((r, i) => r[2] && old && old.rack[i] && !old.rack[i][2]) ? Math.random() : '');
    if (key !== cupsKey) {
      cupsKey = key;
      view.innerHTML = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="cpS"><stop offset="0" stop-opacity=".4"/><stop offset=".2" stop-opacity=".05"/><stop offset=".28" stop-color="#fff" stop-opacity=".5"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient></defs></svg>';
      cupEls = c.rack.map((r) => { const d = document.createElement('div'); d.className = 'cp'; d.innerHTML = CUP_SVG + STAR; d.hidden = !r[2]; return d; });
      cupEls.map((d, i) => [d, c.rack[i][1]]).sort((a, b) => b[1] - a[1]).forEach((a) => view.append(a[0]));
      cupsPlace();
    }
    let hit = null;
    c.rack.forEach((r, i) => {
      const d = cupEls[i], was = old && old.rack[i] && old.rack[i][2];
      d.classList.toggle('gold', !!r[3] || (!r[2] && was && d.classList.contains('gold')));
      if (r[2] || !was || d.hidden) return;
      if (!hit || old.rack[i][3]) hit = i;
      d.classList.add('pop'); setTimeout(() => (d.hidden = true), 620);
    });
    if (hit !== null && cupBall) {
      const q = cupsProj(c.rack[hit][0], c.map.cup[1], c.rack[hit][1]);
      cupBallTo([{ x: q.x, y: q.y - 0.5 * q.k, k: q.k, at: 0.4 }, { x: q.x, y: q.y + 0.05 * q.k, k: q.k * 0.9, o: 0.2 }], 260);
    }
  }
  function cupsPlace() {
    if (!cups) return;
    const [r, h] = cups.map.cup;
    cups.rack.forEach((c, i) => {
      const q = cupsProj(c[0], h, c[1]), w = 2 * r * q.k * 1.04, d = cupEls[i];
      d.style.width = w + 'px'; d.style.left = q.x - w / 2 + 'px'; d.style.top = q.y - w * 0.25 + 'px';
    });
    cupsLast();
  }
  if (window.ResizeObserver) new ResizeObserver(cupsPlace).observe(pad); else addEventListener('resize', cupsPlace);
  function cupsLast() { lastMark.hidden = lastP === null; if (lastP !== null) lastMark.style.bottom = `calc(${lastP * 100}% - 2px)`; }
  // κουκκίδες προς τα εκεί που δείχνει το δάχτυλο (μόνο η κατεύθυνση, όχι πού θα πέσει)
  function cupsRay(v) {
    if (!v || v.up <= 12) { pad.style.removeProperty('--ray'); pad.classList.remove('aiming'); return; }
    pad.classList.add('aiming');
    pad.style.setProperty('--ray', (Math.atan2(v.dx, v.up) * 180) / Math.PI + 'deg');
  }
  const cbAt = (p) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${(p.k * cups.map.cup[2] * 2) / 60})`;
  function cupBallTo(pts, ms) {
    const el = cupBall; cupBall = null;
    const from = getComputedStyle(el).transform; el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ transform: from, opacity: 1 }, ...pts.map((p) => ({ transform: cbAt(p), opacity: p.o === undefined ? 1 : p.o, ...(p.at ? { offset: p.at } : {}) }))], { duration: calm.matches ? 1 : ms, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
  }
  function cupsFly(v) {
    const m = cups.map, x1 = v.ax * m.kx, z1 = m.z0 + v.p * m.dz, el = document.createElement('div');
    if (cupBall) cupBall.remove();
    el.className = 'cup-ball'; pad.insertBefore(el, ball); cupBall = el;
    const a = { x: pad.clientWidth / 2 + v.dx * 0.8, y: ballY() - Math.max(0, Math.min(v.up, pad.clientHeight * 0.72)) }, b = cupsProj(x1, m.cup[1] + m.cup[2], z1);
    const k0 = 60 / (m.cup[2] * 2), top = Math.min(a.y, b.y) - pad.clientHeight * 0.1, cy = 2 * top - (a.y + b.y) / 2, fr = [], n = calm.matches ? 1 : 14;
    for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t; fr.push({ transform: cbAt({ x: a.x + (b.x - a.x) * t, y: q * q * a.y + 2 * q * t * cy + t * t * b.y, k: k0 + (b.k - k0) * Math.pow(t, 0.7) }) }); }
    el.style.transform = fr[n].transform;
    el.animate(fr, { duration: m.t * 1000 });
    lastP = v.p;
    setTimeout(() => { if (cupBall === el) cupsOut(); }, m.t * 1000 + 800);  // στην τηλεόραση ακόμα αναπηδά
  }
  // αστοχία: το μπαλάκι αναπηδά και φεύγει
  function cupsOut() {
    if (!cupBall || !cups) return;
    const m = new DOMMatrix(getComputedStyle(cupBall).transform), x = m.e + 30, y = m.f + 30, s = x < pad.clientWidth / 2 ? -1 : 1, k = 60 / (cups.map.cup[2] * 2) * m.a;
    cupBallTo([{ x: x + s * 40, y: y - 34, k: k * 1.1, at: 0.4 }, { x: x + s * 110, y: y + 130, k: k * 1.3, o: 0 }], 520);
  }
  const CUP_MISS = { rim: 'Στο χείλος!', more: 'Λίγο πιο δυνατά', less: 'Λίγο πιο σιγά', right: 'Πιο δεξιά', left: 'Πιο αριστερά', out: 'Έξω!' };
  function cupsEnd(d) {
    let t;
    if (d.made) t = d.two ? 'Χρυσό! Δύο μαζί!' : d.gold ? 'Χρυσό!' : 'Μπήκε!';
    else {
      t = d.by ? `Σε φύσηξε: ${d.by}` : CUP_MISS[d.how] || 'Έξω!';
      if (d.far && !d.by) t = { more: 'Πιο δυνατά', less: 'Πιο σιγά', right: 'Πολύ πιο δεξιά', left: 'Πολύ πιο αριστερά' }[d.how] || t;
      cupsOut();
    }
    shotMsg.textContent = t; shotMsg.style.left = '50%'; shotMsg.style.top = '50%';
    shotMsg.dataset.ok = d.made ? '1' : '';
    shotMsg.classList.remove('on'); void shotMsg.offsetWidth; shotMsg.classList.add('on');
    cupsLast();
  }

  // ---------- «ΦΥΣΑ!» όσο ρίχνει ο άλλος ----------
  const blowB = [$('#blowL'), $('#blowR')];
  let blowNote = '', blowNoteT = null, wasLive = false;
  function blowUi(s) {
    const c = s.ctrl;
    if ($('#scrBlow').hidden) { show('#scrBlow'); blowNote = ''; }
    const go = c.live && c.blow;
    if (go && !wasLive) vibrate(35);
    wasLive = go;
    $('#blowLeft').textContent = `Σου μένουν ${s.left} από ${s.total}`;
    $('#blowMsg').textContent = blowNote || (go ? 'Φύσα ΤΩΡΑ!' : s.current ? `Ρίχνει: ${s.current.name}` : 'Περιμένουμε…');
    $('#blowSub').textContent = !c.blow ? 'Φύσηξες. Θα ξαναγεμίσει στη σειρά σου.' : 'Μόλις πετάξει το μπαλάκι, σπρώξε το με ένα φύσημα. Έχεις ένα μέχρι τη σειρά σου.';
    $('#scrBlow').classList.toggle('go', !!go); $('#scrBlow').classList.toggle('used', !c.blow);
    blowB.forEach((b) => b.setAttribute('aria-disabled', String(!go)));
  }
  function blowRes(r) {
    blowNote = { ok: 'Το έσπρωξες!', early: 'Νωρίς! Περίμενε να ρίξει', late: 'Άργησες!', taken: 'Σε πρόλαβε άλλος!' }[r] || '';
    vibrate(r === 'ok' ? [30, 30, 60] : 15);
    clearTimeout(blowNoteT);
    blowNoteT = setTimeout(() => { blowNote = ''; reBlow(); }, 1200);
    reBlow();
  }
  const reBlow = () => { if (st && st.phase === 'play' && st.ctrl && st.ctrl.mode === 'cups' && !st.ctrl.mine) blowUi(st); };
  blowB.forEach((b, i) => {
    const hit = () => {
      if (!st || !st.ctrl || !st.ctrl.blow) return;
      sendMsg({ type: 'blow', d: i ? 1 : -1 });
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
    b.addEventListener('click', (e) => { if (e.detail === 0) hit(); });  // πληκτρολόγιο
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // ---------- Μπασκέτα: ζωντανή στόχευση, πτήση προς το καλάθι, χρυσή μπάλα ----------
  // hoop: { zone, sweet, x, q } μόνο όταν η τηλεόραση τα υποστηρίζει (αλλιώς η παλιά, απλή ρίψη)
  const target = $('#pad .target'), meter = $('#meter'), goldBtn = $('#goldBtn'), shotMsg = $('#shotMsg');
  let hoop = null, aimT = null, lastV = null, flying = [];
  const hoopSpan = () => Math.min(pad.clientWidth, pad.clientHeight) * 0.24;   // πόσο πάει δεξιά-αριστερά το καλάθι στο κινητό
  // μέση του στεφανιού και της μπάλας μέσα στο #pad
  function hoopGeo() {
    const h = target.offsetHeight;
    return { cx: pad.clientWidth / 2, rimY: target.offsetTop + h * 0.36, rim: h * 0.13, by: ball.offsetTop + ball.offsetHeight / 2 };
  }
  // προεκτείνω την κίνηση του δαχτύλου ως το ύψος του στεφανιού: εκεί που δείχνει, εκεί πάει και στην τηλεόραση
  function hoopAim(up, dx) {
    if (up <= 12) return 0;
    const g = hoopGeo(), o = (dx / up) * (g.by - g.rimY) / hoopSpan() * 0.2 + (hoop.l || 0);
    return Math.max(-0.36, Math.min(0.36, o));
  }
  function hoopMove(x, l) {
    if (!hoop || typeof x !== 'number') return;
    hoop.x = x; if (typeof l === 'number') hoop.l = l;
    target.style.transform = `translateX(calc(-50% + ${((x - 0.5) / 0.2 * hoopSpan()).toFixed(1)}px))`;
  }
  function hoopsUi(c) {
    const on = !!(c && c.zone);
    if (!on) {
      if (!hoop) return;
      hoop = null; clearInterval(aimT); target.style.transform = ''; delete meter.dataset.q;
      $('#meterZone').hidden = true; goldBtn.hidden = true; ball.removeAttribute('data-gold'); ball.removeAttribute('data-hot');
      flying.forEach((f) => f.el.remove()); flying = []; shotMsg.classList.remove('on');
      return;
    }
    if (!hoop) hoop = { q: '' };
    hoop.zone = c.zone; hoop.sweet = c.sweet || c.zone;
    const z = $('#meterZone'), pc = (v) => v * 100 + '%', len = c.zone[1] - c.zone[0];
    z.hidden = false; z.style.bottom = pc(c.zone[0]); z.style.height = pc(len);
    z.style.setProperty('--s0', pc((hoop.sweet[0] - c.zone[0]) / len)); z.style.setProperty('--s1', pc((hoop.sweet[1] - c.zone[0]) / len));
    if (typeof c.hx === 'number') hoopMove(c.hx);
    ball.toggleAttribute('data-gold', !!c.goldMine); ball.toggleAttribute('data-hot', !!c.hot && !c.goldMine);
    goldBtn.classList.toggle('left', !!c.gold && c.gold.side < 0);
    goldBtn.hidden = !c.gold;
  }
  // χρώμα της μπάρας: good = άφησέ την τώρα
  function hoopPower(p) {
    const q = p <= 0.04 ? '' : p >= hoop.sweet[0] && p <= hoop.sweet[1] ? 'good' : p > hoop.zone[1] ? 'over' : p >= hoop.zone[0] ? 'near' : 'low';
    if (q === hoop.q) return;
    hoop.q = q; meter.dataset.q = q;
    if (q === 'good') vibrate(14);
  }
  const sendAim = (v) => { lastAim = performance.now(); lastV = v; sendMsg({ type: 'aim', ax: v.ax, p: v.p, o: v.o }); };
  goldBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    sendMsg({ type: 'tap', a: 'gold' }); vibrate(20); goldBtn.hidden = true;
  });
  goldBtn.addEventListener('click', () => { if (!goldBtn.hidden) { sendMsg({ type: 'tap', a: 'gold' }); goldBtn.hidden = true; } });  // πληκτρολόγιο

  // η μπάλα φεύγει από το δάχτυλο ως το στεφάνι, μαζί με της τηλεόρασης (~0,86″)
  const FLY_MS = 860;
  const flyAt = (x, y, k, r) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k}) rotate(${r}deg)`;
  function shotFly(v) {
    const g = hoopGeo(), S = hoopSpan(), mid = (hoop.sweet[0] + hoop.sweet[1]) / 2;
    const up0 = Math.max(0, Math.min(v.up, pad.clientHeight * 0.72)), x0 = g.cx + v.dx * 0.8, y0 = g.by - up0;
    const x1 = g.cx + v.o / 0.2 * S, y1 = g.rimY - Math.max(-1, Math.min(1, (v.p - mid) / 0.3)) * g.rim * 2.4, k1 = Math.min(0.5, g.rim * 1.25 / ball.offsetWidth);
    const top = Math.min(y0, y1) - g.rim * 2, el = document.createElement('div');
    el.className = 'shot-ball'; el.style.width = el.style.height = ball.offsetWidth + 'px';
    if (ball.hasAttribute('data-gold')) el.setAttribute('data-gold', '');
    pad.insertBefore(el, ball);
    const frames = [], cy = 2 * top - (y0 + y1) / 2, n = calm.matches ? 1 : 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = 1 - t;
      frames.push({ transform: flyAt(x0 + (x1 - x0) * t, q * q * y0 + 2 * q * t * cy + t * t * y1, 1 + (k1 - 1) * Math.pow(t, 0.8), 300 * t) });
    }
    el.style.transform = frames[n].transform;
    el.animate(frames, { duration: FLY_MS });
    const f = { el, x: x1, y: y1, k: k1, g };
    flying.push(f);
    f.to = setTimeout(() => { flying = flying.filter((q) => q !== f); el.remove(); }, FLY_MS + 1300);  // αν δεν έρθει απάντηση
  }
  const MISS = { short: 'Πολύ σιγά', board: 'Πολύ δυνατά', boardout: 'Ταμπλό!', out: 'Στεφάνι!' };
  function shotEnd(d) {
    const f = flying.shift();
    if (!hoop) return;
    const g = hoopGeo(), hx = g.cx + (hoop.x - 0.5) / 0.2 * hoopSpan();
    if (f) {
      clearTimeout(f.to);
      const x = f.x, y = f.y, k = f.k, s = d.x < 0 ? -1 : 1;
      const a = d.pts
        ? f.el.animate([{ transform: flyAt(hx, g.rimY, k, 0) }, { transform: flyAt(hx, g.rimY + g.rim * 2.2, k * 0.95, 60), opacity: 1, offset: 0.55 }, { transform: flyAt(hx, g.rimY + g.rim * 4.6, k, 120), opacity: 0 }], { duration: 480, easing: 'ease-in' })
        : f.el.animate([{ transform: flyAt(x, y, k, 0) }, { transform: flyAt(x + s * g.rim * 1.6, y - g.rim * 1.3, k * 1.1, 140), opacity: 1, offset: 0.35 }, { transform: flyAt(x + s * g.rim * 3.6, y + g.rim * 5, k * 1.4, 420), opacity: 0 }], { duration: 620, easing: 'ease-out' });
      a.onfinish = () => f.el.remove();
    }
    if (d.pts) {
      target.classList.remove('in'); void target.offsetWidth; target.classList.add('in');
    } else {
      shotMsg.textContent = MISS[d.how] || (Math.abs(d.x || 0) > 0.3 ? (d.x > 0 ? 'Πιο αριστερά' : 'Πιο δεξιά') : 'Έξω!');
      const half = Math.min(90, pad.clientWidth / 3);
      shotMsg.style.left = Math.max(half, Math.min(pad.clientWidth - half, hx)) + 'px'; shotMsg.style.top = g.rimY + g.rim * 2.6 + 'px';
      shotMsg.classList.remove('on'); void shotMsg.offsetWidth; shotMsg.classList.add('on');
      vibrate(20);
    }
  }

  pad.addEventListener('pointerdown', (e) => {
    if (!st || !(st.yourTurn || canToss()) || thrown) return;
    drag = { x0: e.clientX, y0: e.clientY, id: e.pointerId };
    try { pad.setPointerCapture(e.pointerId); } catch (err) {}
    ball.className = '';
    $('#padHint').style.opacity = 0.35;
    clearInterval(aimT);
    // το δάχτυλο μένει ακίνητο: η στόχευση ξαναστέλνεται για να μη σβήσει στην τηλεόραση
    if (hoop) { lastV = null; aimT = setInterval(() => { if (!drag || !hoop) return clearInterval(aimT); if (lastV && performance.now() - lastAim > 280) sendAim(lastV); }, 150); }
  });
  pad.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = calc(e);
    const maxUp = pad.clientHeight * 0.72;
    ball.style.transform = `translate(${v.dx * 0.8}px, ${-Math.max(0, Math.min(v.up, maxUp))}px)`;
    fill.style.height = v.p * 100 + '%';
    const now = performance.now();
    if (hoop) { hoopPower(v.p); lastV = v; if (canToss() && now - lastAim > 55) sendAim(v); return; }
    if (cups) { cupsRay(v); lastV = v; }
    if (!canToss() && now - lastAim > 50 && conn && conn.open) { lastAim = now; conn.send({ type: 'aim', ax: v.ax, p: v.p }); }
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const v = calc(e);
    drag = null; clearInterval(aimT);
    if (v.p > 0.06 && e.type === 'pointerup') {
      thrown = true;
      const toss = canToss();
      conn && conn.open && conn.send({ type: toss ? 'toss' : 'throw', ax: v.ax, p: v.p, o: v.o });
      vibrate(30);
      if (cups) {
        cupsRay(null); cupsFly(v); ball.className = 'away';
        setTimeout(() => { thrown = false; resetBall(); if (st) render(); }, 650);
        return;
      }
      if (hoop && toss) {
        shotFly(v); ball.className = 'away';
        setTimeout(() => { thrown = false; resetBall(); ball.classList.add('pop'); if (st) render(); }, 460);
        return;
      }
      ball.className = 'fly';
      ball.style.transform = `translate(${v.ax * 120}px, ${-pad.clientHeight}px) scale(.3)`;
      setTimeout(() => { thrown = false; resetBall(); if (st) render(); }, toss ? 380 : 650);
    } else {
      conn && conn.open && conn.send({ type: 'aim', ax: 0, p: 0 });
      resetBall(true);
    }
  }
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);

  function canToss() { return !!(st && st.phase === 'play' && st.ctrl && st.ctrl.mode === 'throw' && st.ctrl.active); }

  function resetBall(anim) {
    ball.className = anim ? 'back' : '';
    ball.style.transform = 'translate(0,0)';
    fill.style.height = '0%';
    if (hoop) hoopPower(0);
    if (cups) { cupsRay(null); ball.classList.toggle('away', !(st && st.yourTurn)); }
    $('#padHint').style.opacity = 1;
  }

  function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
  function flash() { const f = $('#flash'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }

  let lock = null;
  async function wakeLock() { try { lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (joined) wakeLock();
      if (joined && (!conn || !conn.open)) connect();
    }
  });

  if (params.get('r') && $('#inName').value) $('#inName').focus();
  else if (params.get('r')) $('#inName').focus();
})();
