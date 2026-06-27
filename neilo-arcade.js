/* neilo-arcade.js — tiny canvas arcade engine with 12 distinct game mechanics.
   Usage: const handle = NeiloArcade.createGame(canvas, { type, colors:[hexA,hexB] });
          handle.stop();
   Controls: mouse / touch / arrow keys / space — handled per game. */
(function () {
  /* ---------- audio: WebAudio synth (no asset files) ---------- */
  var AC = null, master = null, musicStop = null;
  var muted = (function () { try { return localStorage.getItem('neilo_muted') === '1'; } catch (e) { return false; } })();
  var vol = (function () { try { var v = parseFloat(localStorage.getItem('neilo_vol')); return isNaN(v) ? 0.6 : v; } catch (e) { return 0.6; } })();
  function ensureAudio() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : vol; master.connect(AC.destination); } catch (e) { AC = null; } return AC; }
  function unlock() { ensureAudio(); if (AC && AC.state === 'suspended') AC.resume(); }
  function tone(freq, dur, type, delay, g) { if (!ensureAudio()) return; var t0 = AC.currentTime + (delay || 0); var o = AC.createOscillator(), ga = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); ga.gain.setValueAtTime(0.0001, t0); ga.gain.exponentialRampToValueAtTime(g || 0.3, t0 + 0.012); ga.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(ga); ga.connect(master); o.start(t0); o.stop(t0 + dur + 0.02); }
  function slide(f1, f2, dur, delay, type, g) { if (!ensureAudio()) return; var t0 = AC.currentTime + (delay || 0); var o = AC.createOscillator(), ga = AC.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur); ga.gain.setValueAtTime(0.0001, t0); ga.gain.exponentialRampToValueAtTime(g || 0.2, t0 + 0.02); ga.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(ga); ga.connect(master); o.start(t0); o.stop(t0 + dur + 0.03); }
  function noiseBurst(dur, g0, hp) { if (!ensureAudio()) return; var n = AC.createBufferSource(), buf = AC.createBuffer(1, Math.max(1, AC.sampleRate * dur), AC.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = buf; var g = AC.createGain(); g.gain.setValueAtTime(g0, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur); var f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 4000; n.connect(f); f.connect(g); g.connect(master); n.start(); n.stop(AC.currentTime + dur + 0.02); }
  function kick() { if (!ensureAudio()) return; var o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime; o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(48, t0 + 0.12); g.gain.setValueAtTime(0.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15); o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.17); }
  function hat() { noiseBurst(0.035, 0.06, 7000); }
  function snare() { noiseBurst(0.13, 0.10, 1800); }
  var NF = { 'C2':65.41,'D2':73.42,'E2':82.41,'F2':87.31,'G2':98,'A2':110,'B2':123.47,'C3':130.81,'D3':146.83,'E3':164.81,'F3':174.61,'G3':196,'A3':220,'Bb3':233.08,'B3':246.94,'C4':261.63,'D4':293.66,'Eb4':311.13,'E4':329.63,'F4':349.23,'G4':392,'A4':440,'Bb4':466.16,'B4':493.88,'C5':523.25,'D5':587.33,'Eb5':622.25,'E5':659.25,'F5':698.46,'G5':783.99,'A5':880,'Bb5':932.33,'B5':987.77,'C6':1046.5,'D6':1174.66,'E6':1318.51 };
  function seq(str) { return str.trim().split(/\s+/).map(function (t) { return t === '-' ? 0 : (NF[t] || 0); }); }
  function dr(str) { return str.trim().split(/\s+/); }
  function sfx(name) { if (muted) return; switch (name) {
    case 'score': tone(660, 0.12, 'triangle', 0, 0.22); tone(990, 0.12, 'triangle', 0.06, 0.18); break;
    case 'hit': tone(170, 0.18, 'sawtooth', 0, 0.22); break;
    case 'over': tone(330, 0.16, 'square', 0, 0.2); tone(247, 0.18, 'square', 0.14, 0.2); tone(196, 0.32, 'square', 0.30, 0.2); break;
    case 'jump': tone(520, 0.10, 'square', 0, 0.18); tone(760, 0.08, 'square', 0.06, 0.14); break;
    case 'launch': tone(200, 0.12, 'sawtooth', 0, 0.2); tone(440, 0.18, 'sawtooth', 0.05, 0.16); break;
    case 'pop': tone(880, 0.07, 'sine', 0, 0.2); break;
  } }
  var curType = 'catcher';
  var SONGS = {
    catcher:  { step:160, mw:'triangle', bw:'sine',     mel:seq('C5 E5 G5 E5 A4 C5 E5 C5 G4 B4 D5 B4 C5 E5 G5 -'),  bass:seq('C3 - G2 - A2 - E2 - F2 - C3 - G2 - - -'),   drum:dr('h - h h - h h - h - h h - h h -') },
    dodger:   { step:120, mw:'sawtooth', bw:'sawtooth', mel:seq('A4 - C5 - E5 D5 C5 - A4 - G4 A4 C5 - E5 -'),    bass:seq('A2 A2 - - E2 E2 - - F2 F2 - - G2 G2 - -'),  drum:dr('k - h - s - h - k - h - s - h k') },
    flappy:   { step:150, mw:'square',   bw:'triangle', mel:seq('G4 C5 E5 C5 G4 C5 E5 G5 F5 D5 B4 D5 C5 - - -'),  bass:seq('C3 - - C3 G2 - - G2 A2 - - A2 G2 - - -'),  drum:dr('- h - h - h - h - h - h - h - h') },
    breakout: { step:140, mw:'square',   bw:'square',   mel:seq('C5 E5 G5 C6 G5 E5 C5 E5 D5 F5 A5 F5 D5 B4 G4 -'), bass:seq('C3 - C3 - G2 - G2 - A2 - A2 - F2 - F2 -'), drum:dr('k - - k - - s - k - - k - - s -') },
    snake:    { step:225, mw:'triangle', bw:'sine',     mel:seq('C4 - - E4 - - G4 - - E4 - - A4 - G4 -'),       bass:seq('C2 - - - - - - - A2 - - - - - - -'),       drum:dr('- - - - h - - - - - - - h - - -') },
    whack:    { step:110, mw:'square',   bw:'square',   mel:seq('C5 - G5 - C5 - A5 - E5 - C5 - G5 - E5 -'),       bass:seq('C3 C3 - - G2 G2 - - A2 A2 - - F2 F2 - -'), drum:dr('- s - s - s - s - s - s - s - s') },
    runner:   { step:115, mw:'sawtooth', bw:'sawtooth', mel:seq('E5 G5 E5 B4 D5 B4 G4 B4 C5 E5 C5 G4 A4 C5 E5 -'), bass:seq('E2 E2 E2 E2 D2 D2 D2 D2 C3 C3 C3 C3 G2 G2 G2 G2'), drum:dr('k h s h k h s h k h s h k h s h') },
    shooter:  { step:150, mw:'square',   bw:'sawtooth', mel:seq('C5 G5 C6 G5 Eb5 Bb4 Eb5 G5 D5 A5 D6 A5 F5 C5 F5 A5'), bass:seq('C3 - - - Bb3 - - - F2 - - - G2 - - -'), drum:dr('- - s - - - s - - - s - - - s -') },
    pop:      { step:165, mw:'sine',     bw:'sine',     mel:seq('C6 E5 G5 C6 A5 E5 G5 C6 B5 G5 D6 B5 C6 - - -'),  bass:seq('C4 - E4 - G3 - E4 - F3 - A3 - G3 - - -'),  drum:dr('- - h - - - h - - - h - - - h -') },
    stacker:  { step:205, mw:'triangle', bw:'sine',     mel:seq('E4 G4 C5 G4 E4 A4 C5 A4 D4 F4 A4 F4 G4 B4 D5 -'), bass:seq('C3 - - - A2 - - - F2 - - - G2 - - -'),  drum:dr('- - - - - - - - - - - - - - - -') },
    jumper:   { step:150, mw:'triangle', bw:'sine',     mel:seq('C5 D5 E5 G5 E5 G5 A5 C6 G5 A5 B5 D6 C6 - - -'),  bass:seq('C3 - G2 - A2 - F2 - C3 - G2 - C3 - - -'),  drum:dr('h - - h - - h - h - - h - - h -') },
    pong:     { step:180, mw:'sine',     bw:'sine',     mel:seq('A4 - - E5 - - A4 - C5 - - E5 - - C5 -'),        bass:seq('A2 - - - E2 - - - F2 - - - E2 - - -'),     drum:dr('k - - - - - - - k - - - - - - -') },
    slingshot:{ step:150, mw:'triangle', bw:'sawtooth', mel:seq('G4 C5 E5 G5 E5 C5 G4 A4 F5 D5 B4 G4 C5 E5 G5 C6'), bass:seq('C3 - - G2 - - A2 - - F2 - - G2 - - -'),  drum:dr('k - h - s - h - k - h - s - h -') }
  };
  function startMusic(type) { stopMusic(); if (type) curType = type; if (muted) return; if (!ensureAudio()) return; var song = SONGS[curType] || SONGS.catcher, i = 0; var st = song.step; musicStop = setInterval(function () { if (muted) return; var L = song.mel.length, m = song.mel[i % L]; if (m) tone(m, st / 1000 * 1.5, song.mw, 0, 0.05); if (song.bass) { var b = song.bass[i % song.bass.length]; if (b) tone(b, st / 1000 * 1.7, song.bw, 0, 0.05); } if (song.drum) { var d = song.drum[i % song.drum.length]; if (d === 'k') kick(); else if (d === 'h') hat(); else if (d === 's') snare(); } i++; }, st); }
  function stopMusic() { if (musicStop) { clearInterval(musicStop); musicStop = null; } }
  function setMuted(m) { muted = !!m; try { localStorage.setItem('neilo_muted', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : vol; if (muted) stopMusic(); else startMusic(); }
  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); try { localStorage.setItem('neilo_vol', String(vol)); } catch (e) {} if (master && !muted) master.gain.value = vol; }
  function jingle() { if (muted) { return; } unlock(); tone(523, 0.12, 'square', 0.00, 0.2); tone(659, 0.12, 'square', 0.12, 0.2); tone(784, 0.12, 'square', 0.24, 0.2); slide(700, 1320, 0.16, 0.40, 'square', 0.22); slide(1320, 500, 0.20, 0.58, 'sawtooth', 0.2); tone(392, 0.1, 'triangle', 0.82, 0.18); tone(523, 0.1, 'triangle', 0.92, 0.18); kick(); tone(523, 0.6, 'triangle', 1.05, 0.16); tone(659, 0.6, 'triangle', 1.05, 0.16); tone(784, 0.7, 'triangle', 1.05, 0.18); tone(1047, 0.7, 'sine', 1.1, 0.14); }
  function fanfare() { if (muted) return; var n = [[523,0],[659,0.09],[784,0.18],[1047,0.27],[784,0.40],[1047,0.48],[1319,0.60],[1568,0.72]]; n.forEach(function (m) { tone(m[0], 0.2, 'square', m[1], 0.17); tone(m[0] * 0.5, 0.22, 'triangle', m[1], 0.08); }); kick(); snare(); setTimeout(function(){ snare(); }, 600); }
  function sting() { if (muted) return; slide(300, 900, 0.22, 0, 'sawtooth', 0.16); tone(880, 0.1, 'triangle', 0.2, 0.16); tone(1175, 0.16, 'triangle', 0.3, 0.16); hat(); }
  function giggle() { if (muted) return; unlock(); var b = [1046, 880, 1175, 988, 1318]; b.forEach(function (f, i) { slide(f, f * 1.14, 0.085, i * 0.085, 'sine', 0.16); }); }
  function sad() { if (muted) return; slide(440, 220, 0.32, 0, 'sawtooth', 0.18); slide(330, 165, 0.42, 0.28, 'sawtooth', 0.16); }
  var PRAISE = ['Nice!', 'Wow!', 'Yes!', 'Boom!', 'Great!', 'Woohoo!', 'Amazing!'];
  var CHEER_MSG = ['Keep going!', 'You got this!', 'Nice moves!', 'Go go go!'];
  var NEILO = ['#a855f7', '#ff5db4'];
  var FUNNY = ['happy', 'laugh', 'love', 'tongue', 'wink', 'cool', 'party'];

  function createGame(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var colors = opts.colors || ['#a855f7', '#38d6e0'];
    var type = opts.type || 'catcher';
    var W = 0, H = 0, DPR = 1;

    function resize() {
      var r = canvas.getBoundingClientRect();
      DPR = window.devicePixelRatio || 1;
      W = Math.max(80, r.width); H = Math.max(80, r.height);
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();

    var input = { x: W / 2, y: H / 2, down: false, justDown: false, justUp: false, left: false, right: false, up: false, down_: false, space: false, swipe: null };
    var touchStart = null;
    function pos(e) { var r = canvas.getBoundingClientRect(); var p = e.touches && e.touches[0] ? e.touches[0] : e; return { x: p.clientX - r.left, y: p.clientY - r.top }; }
    function rawXY(e) { var p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e; return { x: p.clientX, y: p.clientY }; }

    var score = 0, lives = 3, over = false, t = 0, mile = 0, celebrate = 0, celebrateText = '', react = null, game;

    var env = {
      get W() { return W; }, get H() { return H; }, ctx: ctx, colors: colors, input: input,
      rand: function (a, b) { return a + Math.random() * (b - a); }
    };
    var api = {
      get score() { return score; }, get lives() { return lives; },
      addScore: function (n) { score += (n || 1); sfx('score'); if (score >= mile + 25) { mile = Math.floor(score / 25) * 25; fanfare(); celebrate = 112; celebrateText = '🎉 ' + mile + '!'; showReact(randFunny(), PRAISE[(mile / 25) % PRAISE.length]); } },
      tick: function (n) { score += (n || 1); },
      loseLife: function (n) { lives -= (n || 1); if (lives <= 0) { lives = 0; endGame(); } else sfx('hit'); },
      addLife: function (n) { lives += (n || 1); },
      setLives: function (n) { lives = Math.max(0, n); },
      gameOver: function () { endGame(); },
      win: function (txt) { celebrate = 150; celebrateText = txt || '🏆 You win!'; fanfare(); showReact('love', txt || 'You did it!'); },
      sfx: function (n) { sfx(n); }
    };

    game = (registry[type] || registry.catcher)(env, api, gfx);
    unlock(); sting(); startMusic(type);

    function onMove(e) { var p = pos(e); input.x = p.x; input.y = p.y; if (e.touches) { if (e.cancelable) e.preventDefault(); } }
    function onDown(e) {
      unlock(); var p = pos(e), rw = rawXY(e); input.x = p.x; input.y = p.y; input.down = true;
      touchStart = { cx: rw.x, cy: rw.y };
      if (over) { over = false; score = 0; lives = 3; t = 0; if (game.reset) game.reset(); return; }
      input.justDown = true;
    }
    function onUp() { input.down = false; input.justUp = true; touchStart = null; }
    function onTouchEnd(e) {
      input.down = false; input.justUp = true;
      if (touchStart) {
        var rw = rawXY(e), dx = rw.x - touchStart.cx, dy = rw.y - touchStart.cy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) input.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
      }
      touchStart = null;
    }
    function onKey(e, v) {
      var k = e.key;
      if (k === 'ArrowLeft') input.left = v;
      else if (k === 'ArrowRight') input.right = v;
      else if (k === 'ArrowUp') input.up = v;
      else if (k === 'ArrowDown') input.down_ = v;
      else if (k === ' ' || k === 'Spacebar') { input.space = v; if (v) { if (over) { over = false; score = 0; lives = 3; t = 0; if (game.reset) game.reset(); } else input.justDown = true; } }
      else return;
      if (k.indexOf('Arrow') === 0 && e.cancelable) e.preventDefault();
    }
    var kd = function (e) { onKey(e, true); }, ku = function (e) { onKey(e, false); };

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('touchmove', onMove, { passive: false });
    canvas.addEventListener('mousedown', onDown);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('resize', resize);

    var raf, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(2.5, Math.max(0.2, (now - last) / 16.667)); last = now; t++;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0c0a1a'; ctx.fillRect(0, 0, W, H);
      drawDots();
      if (!over) game.update(dt, t);
      game.draw(ctx);
      drawHUD();
      if (t < 210 && game.hint && !over) drawHint(game.hint);
      if (celebrate > 0) { celebrate--; ctx.save(); ctx.globalAlpha = Math.min(1, celebrate / 36); ctx.textAlign = 'center'; ctx.font = "700 26px 'Fredoka', system-ui, sans-serif"; ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 14; ctx.fillText(celebrateText, W / 2, H * 0.3); ctx.restore(); }
      if (!over && !react && t % 680 === 240) showReact(randFunny(), CHEER_MSG[((t / 680) | 0) % CHEER_MSG.length]);
      if (react && !over) { react.t++; drawReact(); if (react.t > 150) react = null; }
      if (over) drawOver();
      input.justDown = false; input.justUp = false; input.swipe = null;
    }
    raf = requestAnimationFrame(frame);

    function drawDots() {
      ctx.save(); ctx.globalAlpha = 0.5;
      for (var i = 0; i < 26; i++) {
        var x = (i * 97.13 % W), y = ((i * 53.7 + t * 0.25) % H);
        ctx.fillStyle = i % 3 ? '#1c1838' : '#241f44';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.restore();
    }
    function drawHUD() {
      ctx.shadowBlur = 0; ctx.textBaseline = 'alphabetic';
      ctx.font = "700 18px 'Fredoka', system-ui, sans-serif"; ctx.textAlign = 'left';
      ctx.fillStyle = '#fff'; ctx.fillText('⭐ ' + score, 14, 28);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ff5d73';
      ctx.fillText(lives > 0 ? '♥'.repeat(lives) : '—', W - 14, 28);
    }
    function drawHint(txt) {
      ctx.save(); ctx.globalAlpha = Math.min(1, (210 - t) / 60);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = "600 14px 'Fredoka', system-ui, sans-serif"; ctx.fillStyle = '#cbd5ff';
      ctx.fillText(txt, W / 2, H - 16); ctx.restore();
    }
    function showReact(mood, text) { react = { t: 0, mood: mood, text: text }; }
    function randFunny() { return FUNNY[Math.floor(Math.random() * FUNNY.length)]; }
    function endGame() { if (!over) { over = true; sfx('over'); sad(); } }
    function bubble(cx, topY, text) {
      ctx.font = "700 13px 'Fredoka', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      var w = Math.max(52, ctx.measureText(text).width + 22), h = 26, x = cx - w / 2, y = topY - h;
      if (x < 6) x = 6; if (x + w > W - 6) x = W - 6 - w;
      gfx.rr(ctx, x, y, w, h, 9); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 6, y + h); ctx.lineTo(cx + 6, y + h); ctx.lineTo(cx, y + h + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241033'; ctx.fillText(text, x + w / 2, y + h / 2 + 5);
    }
    function drawMascot(ctx, x, y, r, c, mood, fr) {
      var sad = mood === 'sad', up = !sad, wv = Math.sin(fr * 0.4);
      ctx.save(); ctx.translate(x, y + (sad ? 2 : Math.sin(fr * 0.16) * 2)); ctx.lineCap = 'round';
      // ground shadow
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#2a1450'; ctx.beginPath(); ctx.ellipse(0, r * 1.08, r * 0.66, r * 0.15, 0, 0, 7); ctx.fill(); ctx.restore();
      // arms
      ctx.strokeStyle = '#7a3ed6'; ctx.lineWidth = Math.max(3, r * 0.17);
      if (up) { ctx.beginPath(); ctx.moveTo(-r * 0.82, 0); ctx.lineTo(-r * 1.16, -r * (0.62 + wv * 0.18)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.82, 0); ctx.lineTo(r * 1.16, -r * (0.62 - wv * 0.18)); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.18); ctx.lineTo(-r * 1.04, r * 0.56); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.8, r * 0.18); ctx.lineTo(r * 1.04, r * 0.56); ctx.stroke(); }
      // antenna stalk + glowing cyan tip
      var ag = ctx.createLinearGradient(0, -r * 1.5, 0, -r * 0.9); ag.addColorStop(0, '#7ef0ff'); ag.addColorStop(1, '#6a4fd0');
      ctx.strokeStyle = ag; ctx.lineWidth = r * 0.13; ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(0, -r * 1.32); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 1.46, r * 0.18, 0, 7); ctx.fillStyle = '#5fe6ff'; ctx.shadowColor = '#5fe6ff'; ctx.shadowBlur = 13; ctx.fill(); ctx.shadowBlur = 0;
      // glossy purple body
      var bg = ctx.createRadialGradient(-r * 0.32, -r * 0.42, r * 0.1, 0, r * 0.1, r * 1.2);
      bg.addColorStop(0, '#c79cf2'); bg.addColorStop(0.4, '#9a5cf0'); bg.addColorStop(0.78, '#7a3ed6'); bg.addColorStop(1, '#54268f');
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = bg; ctx.shadowColor = 'rgba(122,62,214,0.55)'; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
      var mg = ctx.createRadialGradient(r * 0.45, r * 0.5, r * 0.05, r * 0.45, r * 0.5, r); mg.addColorStop(0, 'rgba(216,82,200,0.55)'); mg.addColorStop(1, 'rgba(216,82,200,0)');
      ctx.fillStyle = mg; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#e9daff'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.46, r * 0.3, r * 0.17, -0.5, 0, 7); ctx.fill(); ctx.restore();
      // face
      var ex = r * 0.36, ey = -r * 0.05, er = r * 0.31;
      if (sad) {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex, ey, er, 0, 7); ctx.arc(ex, ey, er, 0, 7); ctx.fill();
        ctx.fillStyle = '#241a3a'; ctx.beginPath(); ctx.arc(-ex, ey + er * 0.4, er * 0.5, 0, 7); ctx.arc(ex, ey + er * 0.4, er * 0.5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3a1d6b'; ctx.lineWidth = Math.max(2.5, r * 0.09);
        ctx.beginPath(); ctx.moveTo(-ex - er * 0.7, ey - er * 0.7); ctx.lineTo(-ex + er * 0.5, ey - er * 1.05); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + er * 0.7, ey - er * 0.7); ctx.lineTo(ex - er * 0.5, ey - er * 1.05); ctx.stroke();
        ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.arc(-ex, ey + er * 1.25, r * 0.09, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3a1326'; ctx.lineWidth = Math.max(3, r * 0.1); ctx.beginPath(); ctx.arc(0, r * 0.64, r * 0.3, 1.18 * Math.PI, 1.82 * Math.PI); ctx.stroke();
      } else {
        var ms = up ? 0.48 : 0.42;
        var bigEyes = function () { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex, ey, er, 0, 7); ctx.arc(ex, ey, er, 0, 7); ctx.fill(); ctx.fillStyle = '#241a3a'; ctx.beginPath(); ctx.arc(-ex + er * 0.1, ey + er * 0.04, er * 0.56, 0, 7); ctx.arc(ex + er * 0.1, ey + er * 0.04, er * 0.56, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex - er * 0.06, ey - er * 0.2, er * 0.17, 0, 7); ctx.arc(ex - er * 0.06, ey - er * 0.2, er * 0.17, 0, 7); ctx.fill(); };
        var arc = function (cx2) { ctx.strokeStyle = '#241a3a'; ctx.lineWidth = Math.max(2.5, r * 0.1); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx2, ey + er * 0.34, er * 0.78, 1.12 * Math.PI, 1.88 * Math.PI); ctx.stroke(); };
        var grin = function (mm) { ctx.fillStyle = '#3a1326'; ctx.beginPath(); ctx.arc(0, r * 0.24, r * mm, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff4fa3'; ctx.beginPath(); ctx.arc(0, r * (0.24 + mm * 0.6), r * mm * 0.46, 0, Math.PI); ctx.fill(); };
        if (mood === 'laugh') { arc(-ex); arc(ex); grin(0.5); ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.ellipse(-ex - er * 0.95, ey + er * 0.25, er * 0.2, er * 0.34, 0.4, 0, 7); ctx.ellipse(ex + er * 0.95, ey + er * 0.25, er * 0.2, er * 0.34, -0.4, 0, 7); ctx.fill(); }
        else if (mood === 'love') { var hh = function (hx) { ctx.fillStyle = '#ff4f8b'; ctx.beginPath(); ctx.arc(hx - er * 0.32, ey - er * 0.18, er * 0.36, 0, 7); ctx.arc(hx + er * 0.32, ey - er * 0.18, er * 0.36, 0, 7); ctx.moveTo(hx - er * 0.66, ey); ctx.lineTo(hx, ey + er * 0.62); ctx.lineTo(hx + er * 0.66, ey); ctx.closePath(); ctx.fill(); }; hh(-ex); hh(ex); grin(0.46); }
        else if (mood === 'tongue') { bigEyes(); ctx.fillStyle = '#3a1326'; ctx.beginPath(); ctx.arc(0, r * 0.24, r * 0.4, 0.08 * Math.PI, 0.92 * Math.PI); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff4fa3'; ctx.beginPath(); ctx.ellipse(r * 0.12, r * 0.52, r * 0.15, r * 0.2, 0, 0, 7); ctx.fill(); }
        else if (mood === 'wink') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex, ey, er, 0, 7); ctx.fill(); ctx.fillStyle = '#241a3a'; ctx.beginPath(); ctx.arc(-ex + er * 0.1, ey + er * 0.04, er * 0.56, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex - er * 0.06, ey - er * 0.2, er * 0.17, 0, 7); ctx.fill(); arc(ex); grin(0.46); }
        else if (mood === 'cool') { ctx.fillStyle = '#15122a'; gfx.rr(ctx, -ex - er * 1.05, ey - er * 0.65, er * 1.5, er * 1.35, er * 0.45); ctx.fill(); gfx.rr(ctx, ex - er * 0.45, ey - er * 0.65, er * 1.5, er * 1.35, er * 0.45); ctx.fill(); ctx.fillRect(-er * 0.25, ey - er * 0.2, er * 0.5, er * 0.22); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-ex - er * 0.7, ey - er * 0.35); ctx.lineTo(-ex - er * 0.2, ey - er * 0.35); ctx.stroke(); grin(0.5); }
        else if (mood === 'party') { bigEyes(); grin(0.5); ctx.save(); ctx.fillStyle = '#ffcf3f'; ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.98); ctx.lineTo(-r * 0.72, -r * 0.5); ctx.lineTo(r * 0.05, -r * 0.55); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff4fa3'; ctx.beginPath(); ctx.arc(-r * 0.05, -r * 1.02, r * 0.08, 0, 7); ctx.fill(); ctx.restore(); }
        else { bigEyes(); grin(ms); }
      }
      // blush
      ctx.fillStyle = 'rgba(255,86,170,0.6)'; ctx.beginPath(); ctx.ellipse(-r * 0.62, r * 0.2, r * 0.14, r * 0.09, 0, 0, 7); ctx.ellipse(r * 0.62, r * 0.2, r * 0.14, r * 0.09, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    function drawReact() {
      var r = Math.max(30, Math.min(48, H * 0.12));
      var inX = W - r - 16, outX = W + r + 50, dur = 150, p;
      if (react.t < 16) p = react.t / 16; else if (react.t > dur - 18) p = (dur - react.t) / 18; else p = 1;
      p = Math.max(0, Math.min(1, p));
      var x = outX + (inX - outX) * p, y = H - r - 16;
      bubble(x, y - r - 6, react.text);
      drawMascot(ctx, x, y, r, NEILO, react.mood, react.t);
    }
    function drawOver() {
      ctx.fillStyle = 'rgba(10,9,26,0.86)'; ctx.fillRect(0, 0, W, H);
      var r = Math.max(32, Math.min(54, H * 0.13));
      drawMascot(ctx, W / 2, H * 0.34, r, NEILO, 'sad', t);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = "700 30px 'Fredoka', system-ui, sans-serif";
      ctx.fillText('Game Over', W / 2, H * 0.34 + r + 40);
      ctx.font = "600 17px 'Fredoka', system-ui, sans-serif"; ctx.fillStyle = '#c9b8ff';
      ctx.fillText('Score ' + score + ' · tap / click to play again', W / 2, H * 0.34 + r + 68);
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      stopMusic();
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('touchstart', onDown);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('resize', resize);
    }
    return { stop: stop, setMuted: setMuted, setVolume: setVolume, getMuted: function () { return muted; }, getVolume: function () { return vol; } };
  }

  /* ---------- shared graphics ---------- */
  var gfx = {
    rr: function (ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); },
    star: function (ctx, x, y, r) { ctx.save(); ctx.translate(x, y); ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = Math.PI / 5 * i - Math.PI / 2, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } ctx.closePath(); ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.restore(); },
    bomb: function (ctx, x, y, r) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.shadowColor = '#ff5d73'; ctx.shadowBlur = 10; ctx.fillStyle = '#241f3a'; ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#ff5d73'; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + r * 0.4, y - r * 0.7); ctx.lineTo(x + r * 0.9, y - r * 1.2); ctx.stroke(); ctx.restore(); },
    bar: function (ctx, cx, cy, w, h, c) { var x = cx - w / 2; var grad = ctx.createLinearGradient(x, 0, x + w, 0); grad.addColorStop(0, c[0]); grad.addColorStop(1, c[1]); ctx.save(); ctx.shadowColor = c[0]; ctx.shadowBlur = 14; ctx.fillStyle = grad; this.rr(ctx, x, cy, w, h, 8); ctx.fill(); ctx.restore(); },
    neo: function (ctx, x, y, r, c) { ctx.save(); ctx.translate(x, y); ctx.strokeStyle = c[1]; ctx.lineWidth = Math.max(2, r * 0.12); ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, -r * 1.25); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -r * 1.35, r * 0.18, 0, 7); ctx.fillStyle = c[1]; ctx.shadowColor = c[1]; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r * 0.33, -r * 0.12, r * 0.27, 0, 7); ctx.arc(r * 0.33, -r * 0.12, r * 0.27, 0, 7); ctx.fill(); ctx.fillStyle = '#241033'; ctx.beginPath(); ctx.arc(-r * 0.29, -r * 0.06, r * 0.12, 0, 7); ctx.arc(r * 0.37, -r * 0.06, r * 0.12, 0, 7); ctx.fill(); ctx.strokeStyle = '#241033'; ctx.lineWidth = Math.max(2, r * 0.09); ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.36, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); ctx.restore(); }
  };

  /* ---------- game registry ---------- */
  var registry = {};

  registry.catcher = function (env, api, gfx) {
    var b = { x: env.W / 2, w: 0 }, items = [], sp = 0;
    return {
      hint: 'Mouse / ← → to move — catch stars, dodge bombs',
      reset: function () { items = []; sp = 0; b.x = env.W / 2; },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; b.w = Math.max(70, W * 0.16);
        if (inp.left || inp.right) b.x += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 8 * dt; else b.x += (inp.x - b.x) * 0.25;
        b.x = Math.max(b.w / 2, Math.min(W - b.w / 2, b.x));
        sp -= dt; if (sp <= 0) { items.push({ x: env.rand(24, W - 24), y: -18, r: 14, vy: 2 + Math.random() * 1.6 + api.score * 0.02, bomb: Math.random() < 0.18 }); sp = Math.max(16, 46 - api.score * 0.3); }
        var by = H - 40;
        for (var i = 0; i < items.length; i++) { var it = items[i]; it.y += it.vy * dt; if (!it.dead && it.y + it.r >= by && it.y < by + 18 && Math.abs(it.x - b.x) < b.w / 2 + it.r * 0.6) { it.dead = true; if (it.bomb) api.loseLife(); else api.addScore(1); } else if (it.y - it.r > H) it.dead = true; }
        items = items.filter(function (it) { return !it.dead; });
      },
      draw: function (ctx) { var H = env.H; for (var i = 0; i < items.length; i++) { var it = items[i]; if (it.bomb) gfx.bomb(ctx, it.x, it.y, it.r); else gfx.star(ctx, it.x, it.y, it.r); } gfx.bar(ctx, b.x, H - 40, b.w, 18, env.colors); }
    };
  };

  registry.dodger = function (env, api, gfx) {
    var px = env.W / 2, obs = [], sp = 0, tick = 0;
    return {
      hint: 'Mouse / ← → to dodge the falling blocks',
      reset: function () { px = env.W / 2; obs = []; sp = 0; tick = 0; },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input;
        if (inp.left || inp.right) px += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 8 * dt; else px += (inp.x - px) * 0.25;
        px = Math.max(16, Math.min(W - 16, px));
        sp -= dt; if (sp <= 0) { var w = env.rand(26, 70); obs.push({ x: env.rand(0, W - w), y: -30, w: w, h: 22, vy: 3 + Math.random() * 2 + api.score * 0.03 }); sp = Math.max(11, 32 - api.score * 0.2); }
        var py = H - 34;
        for (var i = 0; i < obs.length; i++) { var o = obs[i]; o.y += o.vy * dt; if (!o.hit && o.y + o.h >= py && o.y <= py + 16 && px > o.x - 11 && px < o.x + o.w + 11) { o.hit = true; api.loseLife(); } }
        obs = obs.filter(function (o) { return o.y < H + 40 && !o.hit; });
        tick += dt; if (tick > 18) { tick = 0; api.tick(1); }
      },
      draw: function (ctx) { var H = env.H, c = env.colors; for (var i = 0; i < obs.length; i++) { var o = obs[i]; gfx.rr(ctx, o.x, o.y, o.w, o.h, 6); ctx.fillStyle = '#ff5d73'; ctx.fill(); } ctx.save(); ctx.translate(px, H - 34); ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(13, 12); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.restore(); },
      _timeScore: true
    };
  };

  registry.flappy = function (env, api, gfx) {
    var by = env.H / 2, vy = 0, pipes = [], sp = 0, gap = 0;
    return {
      hint: 'Click / tap / Space to flap',
      reset: function () { by = env.H / 2; vy = 0; pipes = []; sp = 0; },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; gap = Math.max(110, H * 0.32);
        if (inp.justDown) { vy = -6.4; api.sfx('jump'); }
        vy += 0.42 * dt; by += vy * dt;
        sp -= dt; if (sp <= 0) { var gy = env.rand(50, H - 50 - gap); pipes.push({ x: W + 24, gy: gy, passed: false }); sp = 92; }
        for (var i = 0; i < pipes.length; i++) { var p = pipes[i]; p.x -= 3 * dt; if (!p.passed && p.x < W * 0.3) { p.passed = true; api.addScore(1); } if (Math.abs(p.x - W * 0.3) < 38 && (by < p.gy || by > p.gy + gap)) { p.x = -999; by = H / 2; vy = 0; api.loseLife(); } }
        pipes = pipes.filter(function (p) { return p.x > -50; });
        if (by > H - 12 || by < 12) { by = H / 2; vy = 0; api.loseLife(); }
      },
      draw: function (ctx) { var W = env.W, H = env.H, c = env.colors; for (var i = 0; i < pipes.length; i++) { var p = pipes[i]; ctx.fillStyle = c[1]; ctx.shadowColor = c[1]; ctx.shadowBlur = 8; ctx.fillRect(p.x - 26, 0, 52, p.gy); ctx.fillRect(p.x - 26, p.gy + gap, 52, H - p.gy - gap); ctx.shadowBlur = 0; } ctx.save(); ctx.beginPath(); ctx.arc(W * 0.3, by, 13, 0, 7); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.restore(); }
    };
  };

  registry.breakout = function (env, api, gfx) {
    var pad = env.W / 2, pw = 0, bx, by, bvx, bvy, bricks = [], init = false;
    function build() { var W = env.W; pw = Math.max(80, W * 0.18); bx = W / 2; by = env.H * 0.6; bvx = 3 * (Math.random() < 0.5 ? 1 : -1); bvy = -3.2; bricks = []; var cols = Math.max(5, Math.floor(W / 64)), bw = W / cols; for (var r = 0; r < 4; r++) for (var i = 0; i < cols; i++) bricks.push({ x: i * bw + 3, y: 40 + r * 22, w: bw - 6, h: 16, r: r }); init = true; }
    return {
      hint: 'Mouse / ← → to move the paddle',
      reset: function () { build(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; if (!init) build();
        if (inp.left || inp.right) pad += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 9 * dt; else pad += (inp.x - pad) * 0.3;
        pad = Math.max(pw / 2, Math.min(W - pw / 2, pad));
        bx += bvx * dt; by += bvy * dt;
        if (bx < 8) { bx = 8; bvx = Math.abs(bvx); } if (bx > W - 8) { bx = W - 8; bvx = -Math.abs(bvx); } if (by < 8) { by = 8; bvy = Math.abs(bvy); }
        var py = H - 28; if (by > py - 8 && by < py + 6 && Math.abs(bx - pad) < pw / 2 && bvy > 0) { bvy = -Math.abs(bvy); bvx += (bx - pad) / pw * 3; }
        if (by > H) { by = env.H * 0.6; bx = W / 2; bvy = -3.2; bvx = 3 * (Math.random() < 0.5 ? 1 : -1); api.loseLife(); }
        for (var i = 0; i < bricks.length; i++) { var br = bricks[i]; if (br.dead) continue; if (bx > br.x && bx < br.x + br.w && by > br.y && by < br.y + br.h) { br.dead = true; bvy *= -1; api.addScore(1); } }
        bricks = bricks.filter(function (b) { return !b.dead; }); if (!bricks.length) build();
      },
      draw: function (ctx) { var H = env.H, c = env.colors, pal = [c[0], c[1], '#ffd34d', '#ff5d73']; for (var i = 0; i < bricks.length; i++) { var br = bricks[i]; gfx.rr(ctx, br.x, br.y, br.w, br.h, 4); ctx.fillStyle = pal[br.r % 4]; ctx.fill(); } gfx.bar(ctx, pad, H - 28, pw, 14, c); ctx.beginPath(); ctx.arc(bx, by, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0; }
    };
  };

  registry.snake = function (env, api, gfx) {
    var cell = Math.max(15, Math.round(env.W / 24)), cols, rows, snk, dir, nd, food, step, acc;
    function build() { cols = Math.floor(env.W / cell); rows = Math.floor(env.H / cell); snk = [{ x: cols >> 1, y: rows >> 1 }]; dir = { x: 1, y: 0 }; nd = dir; place(); step = 7; acc = 0; }
    function place() { food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) }; }
    return {
      hint: 'Arrow keys or swipe to steer',
      reset: function () { build(); },
      update: function (dt) {
        var inp = env.input; if (!snk) build();
        if (inp.left && dir.x === 0) nd = { x: -1, y: 0 }; else if (inp.right && dir.x === 0) nd = { x: 1, y: 0 }; else if (inp.up && dir.y === 0) nd = { x: 0, y: -1 }; else if (inp.down_ && dir.y === 0) nd = { x: 0, y: 1 };
        if (inp.swipe) { var s = inp.swipe; if (s === 'L' && dir.x === 0) nd = { x: -1, y: 0 }; if (s === 'R' && dir.x === 0) nd = { x: 1, y: 0 }; if (s === 'U' && dir.y === 0) nd = { x: 0, y: -1 }; if (s === 'D' && dir.y === 0) nd = { x: 0, y: 1 }; }
        acc += dt; if (acc < step) return; acc = 0; dir = nd;
        var h = { x: snk[0].x + dir.x, y: snk[0].y + dir.y };
        if (h.x < 0 || h.y < 0 || h.x >= cols || h.y >= rows || snk.some(function (s) { return s.x === h.x && s.y === h.y; })) { api.loseLife(); if (!api.lives) return; build(); return; }
        snk.unshift(h); if (h.x === food.x && h.y === food.y) { api.addScore(1); place(); } else snk.pop();
      },
      draw: function (ctx) { if (!snk) return; var c = env.colors; ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, cell / 2 - 2, 0, 7); ctx.fill(); ctx.shadowBlur = 0; for (var i = 0; i < snk.length; i++) { var s = snk[i]; ctx.fillStyle = i === 0 ? c[0] : c[1]; gfx.rr(ctx, s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2, 4); ctx.fill(); } }
    };
  };

  registry.whack = function (env, api, gfx) {
    var holes = [], sp = 0;
    function grid() { var W = env.W, H = env.H; holes = []; for (var r = 0; r < 3; r++) for (var i = 0; i < 3; i++) holes.push({ x: W * (i + 1) / 4, y: H * (r + 1) / 4, up: 0, bomb: false }); }
    return {
      hint: 'Tap the critters — avoid the bombs',
      reset: function () { grid(); sp = 0; },
      update: function (dt) {
        var inp = env.input; if (!holes.length) grid();
        sp -= dt; if (sp <= 0) { var h = holes[Math.floor(Math.random() * holes.length)]; if (h.up <= 0) { h.up = 38 + Math.random() * 34; h.bomb = Math.random() < 0.22; } sp = 16; }
        for (var i = 0; i < holes.length; i++) if (holes[i].up > 0) holes[i].up -= dt;
        if (inp.justDown) { var rr = env.W / 10; for (var j = 0; j < holes.length; j++) { var hh = holes[j]; if (hh.up > 0 && Math.hypot(inp.x - hh.x, inp.y - hh.y) < rr) { if (hh.bomb) api.loseLife(); else api.addScore(1); hh.up = 0; break; } } }
      },
      draw: function (ctx) { var c = env.colors, rr = env.W / 11; for (var i = 0; i < holes.length; i++) { var h = holes[i]; ctx.fillStyle = '#241f3a'; ctx.beginPath(); ctx.ellipse(h.x, h.y + rr * 0.6, rr, rr * 0.4, 0, 0, 7); ctx.fill(); if (h.up > 0) { if (h.bomb) gfx.bomb(ctx, h.x, h.y, rr * 0.7); else { ctx.beginPath(); ctx.arc(h.x, h.y, rr * 0.7, 0, 7); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(h.x - rr * 0.22, h.y - rr * 0.1, rr * 0.12, 0, 7); ctx.arc(h.x + rr * 0.22, h.y - rr * 0.1, rr * 0.12, 0, 7); ctx.fill(); } } } }
    };
  };

  registry.runner = function (env, api, gfx) {
    var py = null, vy = 0, onG = true, obs = [], sp = 0, tick = 0;
    function init() { py = env.H - 38; vy = 0; onG = true; obs = []; sp = 44; tick = 0; }
    return {
      hint: 'Click / tap / Space to jump',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input, gy = H - 38; if (py == null) init();
        if (inp.justDown && onG) { vy = -9.2; onG = false; api.sfx('jump'); }
        vy += 0.5 * dt; py += vy * dt; if (py >= gy) { py = gy; vy = 0; onG = true; }
        sp -= dt; if (sp <= 0) { obs.push({ x: W + 20, w: 16 + Math.random() * 16, h: 20 + Math.random() * 26 }); sp = Math.max(28, 68 - api.score * 0.4); }
        for (var i = 0; i < obs.length; i++) { var o = obs[i]; o.x -= (4 + api.score * 0.04) * dt; if (!o.hit && o.x < W * 0.2 + 14 && o.x + o.w > W * 0.2 - 14 && py > gy - o.h - 4) { o.hit = true; api.loseLife(); } }
        obs = obs.filter(function (o) { return o.x > -40 && !o.hit; });
        tick += dt; if (tick > 14) { tick = 0; api.tick(1); }
      },
      draw: function (ctx) { var W = env.W, H = env.H, c = env.colors, gy = H - 38; ctx.strokeStyle = '#2a2540'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, gy + 14); ctx.lineTo(W, gy + 14); ctx.stroke(); for (var i = 0; i < obs.length; i++) { var o = obs[i]; gfx.rr(ctx, o.x, gy - o.h + 14, o.w, o.h, 4); ctx.fillStyle = '#ff5d73'; ctx.fill(); } ctx.save(); ctx.beginPath(); ctx.arc(W * 0.2, py, 13, 0, 7); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.restore(); }
    };
  };

  registry.shooter = function (env, api, gfx) {
    var px = null, bul = [], en = [], sp = 0, cd = 0;
    function init() { px = env.W / 2; bul = []; en = []; sp = 0; cd = 0; }
    return {
      hint: 'Mouse / ← → to move — auto-fire',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; if (px == null) init();
        if (inp.left || inp.right) px += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 8 * dt; else px += (inp.x - px) * 0.3;
        px = Math.max(16, Math.min(W - 16, px));
        cd -= dt; if (cd <= 0) { bul.push({ x: px, y: H - 46 }); cd = 14; }
        for (var i = 0; i < bul.length; i++) bul[i].y -= 8 * dt;
        sp -= dt; if (sp <= 0) { en.push({ x: env.rand(18, W - 18), y: -18, r: 14, vy: 1.5 + Math.random() * 1.3 + api.score * 0.02 }); sp = Math.max(18, 46 - api.score * 0.3); }
        for (var j = 0; j < en.length; j++) { var e = en[j]; e.y += e.vy * dt; for (var k = 0; k < bul.length; k++) { var b = bul[k]; if (!e.dead && !b.dead && Math.hypot(b.x - e.x, b.y - e.y) < e.r + 4) { e.dead = true; b.dead = true; api.addScore(1); } } if (!e.dead && e.y > H - 28 && Math.abs(e.x - px) < 20) { e.dead = true; api.loseLife(); } else if (e.y > H + 20) e.dead = true; }
        en = en.filter(function (e) { return !e.dead; }); bul = bul.filter(function (b) { return !b.dead && b.y > -10; });
      },
      draw: function (ctx) { var H = env.H, c = env.colors; for (var i = 0; i < bul.length; i++) { ctx.fillStyle = '#ffd34d'; ctx.fillRect(bul[i].x - 2, bul[i].y - 8, 4, 11); } for (var j = 0; j < en.length; j++) { var e = en[j]; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fillStyle = c[1]; ctx.shadowColor = c[1]; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; } ctx.save(); ctx.translate(px, H - 28); ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(12, 12); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.restore(); }
    };
  };

  registry.pop = function (env, api, gfx) {
    var bub = [], sp = 0;
    return {
      hint: 'Tap the bubbles — avoid the bombs',
      reset: function () { bub = []; sp = 0; },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input;
        sp -= dt; if (sp <= 0) { bub.push({ x: env.rand(24, W - 24), y: H + 20, r: 14 + Math.random() * 12, vy: 1 + Math.random() * 1.6 + api.score * 0.02, bomb: Math.random() < 0.18, wob: Math.random() * 7 }); sp = Math.max(15, 38 - api.score * 0.25); }
        for (var i = 0; i < bub.length; i++) { var b = bub[i]; b.y -= b.vy * dt; b.x += Math.sin((b.y + b.wob) / 30) * 0.6; }
        if (inp.justDown) { for (var j = 0; j < bub.length; j++) { var bb = bub[j]; if (!bb.dead && Math.hypot(inp.x - bb.x, inp.y - bb.y) < bb.r + 6) { bb.dead = true; if (bb.bomb) api.loseLife(); else api.addScore(1); break; } } }
        bub = bub.filter(function (b) { return !b.dead && b.y > -30; });
      },
      draw: function (ctx) { var c = env.colors; for (var i = 0; i < bub.length; i++) { var b = bub[i]; if (b.bomb) gfx.bomb(ctx, b.x, b.y, b.r); else { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fillStyle = c[0] + 'cc'; ctx.strokeStyle = c[1]; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 0, 7); ctx.fill(); } } }
    };
  };

  registry.stacker = function (env, api, gfx) {
    var stack, cur, speed;
    function init() { var W = env.W; stack = [{ x: W / 2 - 60, w: 120 }]; cur = { x: 0, w: 120, dir: 1 }; speed = 3 + Math.random() * 1.5; }
    return {
      hint: 'Click / tap to drop the block',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, inp = env.input; if (!stack) init();
        cur.x += cur.dir * speed * dt; if (cur.x < 0) { cur.x = 0; cur.dir = 1; } if (cur.x + cur.w > W) { cur.x = W - cur.w; cur.dir = -1; }
        if (inp.justDown) { var top = stack[stack.length - 1], left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w), ov = right - left; if (ov <= 0) { api.loseLife(); cur.w = 120; cur.x = 0; cur.dir = 1; } else { stack.push({ x: left, w: ov }); api.addScore(1); cur = { x: 0, w: ov, dir: 1 }; speed += 0.15; } if (stack.length > 9) stack.shift(); }
      },
      draw: function (ctx) { var H = env.H, c = env.colors, bh = 22; for (var i = 0; i < stack.length; i++) { var s = stack[i], y = H - 30 - i * bh; gfx.rr(ctx, s.x, y, s.w, bh - 2, 4); ctx.fillStyle = i % 2 ? c[0] : c[1]; ctx.fill(); } var cy = H - 30 - stack.length * bh; gfx.rr(ctx, cur.x, cy, cur.w, bh - 2, 4); ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; }
    };
  };

  registry.jumper = function (env, api, gfx) {
    var px = null, py, vy, plats;
    function init() { var W = env.W, H = env.H; px = W / 2; py = H - 60; vy = -9; plats = []; for (var i = 0; i < 7; i++) plats.push({ x: env.rand(20, W - 80), y: H - 30 - i * (H / 7), w: 64 }); }
    return {
      hint: 'Mouse / ← → to move — bounce upward',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; if (px == null) init();
        if (inp.left || inp.right) px += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 7 * dt; else px += (inp.x - px) * 0.2;
        if (px < 0) px = W; if (px > W) px = 0;
        vy += 0.4 * dt; py += vy * dt;
        if (vy > 0) for (var i = 0; i < plats.length; i++) { var p = plats[i]; if (px > p.x && px < p.x + p.w && py > p.y && py < p.y + 16 && py - vy * dt <= p.y + 2) vy = -9; }
        if (py < H * 0.4) { var d = H * 0.4 - py; py = H * 0.4; for (var j = 0; j < plats.length; j++) plats[j].y += d; api.tick(Math.round(d)); }
        for (var k = 0; k < plats.length; k++) if (plats[k].y > H) { plats[k].y = 0; plats[k].x = env.rand(20, W - 80); }
        if (py > H + 20) { py = H - 60; vy = -9; api.loseLife(); }
      },
      draw: function (ctx) { var c = env.colors; for (var i = 0; i < plats.length; i++) { var p = plats[i]; gfx.rr(ctx, p.x, p.y, p.w, 10, 5); ctx.fillStyle = c[1]; ctx.fill(); } ctx.save(); ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.fillStyle = c[0]; ctx.shadowColor = c[0]; ctx.shadowBlur = 12; ctx.fill(); ctx.restore(); }
    };
  };

  registry.pong = function (env, api, gfx) {
    var pad = null, aiy, bx, by, bvx, bvy, ph;
    function init() { var H = env.H, W = env.W; ph = Math.max(60, H * 0.22); pad = H / 2; aiy = H / 2; bx = W / 2; by = H / 2; bvx = -4; bvy = 2; }
    return {
      hint: 'Mouse / ↑ ↓ to move your paddle',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input; if (pad == null) init();
        if (inp.up) pad -= 7 * dt; else if (inp.down_) pad += 7 * dt; else pad += (inp.y - pad) * 0.2;
        pad = Math.max(ph / 2, Math.min(H - ph / 2, pad));
        aiy += Math.max(-4, Math.min(4, (by - aiy) * 0.08)) * dt;
        bx += bvx * dt; by += bvy * dt;
        if (by < 8) { by = 8; bvy = Math.abs(bvy); } if (by > H - 8) { by = H - 8; bvy = -Math.abs(bvy); }
        if (bx < 26 && Math.abs(by - pad) < ph / 2 && bvx < 0) { bvx = Math.abs(bvx) + 0.3; bvy += (by - pad) / ph * 4; api.addScore(1); }
        if (bx > W - 26 && Math.abs(by - aiy) < ph / 2 && bvx > 0) { bvx = -Math.abs(bvx); bvy += (by - aiy) / ph * 4; }
        if (bx < 0) { bx = W / 2; by = H / 2; bvx = 4; bvy = 2; api.loseLife(); }
        if (bx > W) { bx = W / 2; by = H / 2; bvx = -4; bvy = 2; }
      },
      draw: function (ctx) { var W = env.W, H = env.H, c = env.colors; ctx.setLineDash([6, 8]); ctx.strokeStyle = '#2a2540'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = c[0]; gfx.rr(ctx, 8, pad - ph / 2, 12, ph, 6); ctx.fill(); ctx.fillStyle = c[1]; gfx.rr(ctx, W - 20, aiy - ph / 2, 12, ph, 6); ctx.fill(); ctx.beginPath(); ctx.arc(bx, by, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0; }
    };
  };

  function slingLevel(W, H, which) {
    var bx = W * 0.56, gy = H - 42, sz = 34, g = 40, bl = [];
    function B(c, r, pig) { bl.push({ x: bx + c * g, y: gy - r * 36, w: sz, h: sz, pig: !!pig, dead: false }); }
    switch (which) {
      case 0: for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++) B(c, r, r === 2 && c === 1); break;
      case 1: for (var r1 = 0; r1 < 3; r1++) for (var c1 = r1; c1 < 4 - r1; c1++) B(c1, r1, r1 === 2); break;
      case 2: for (var r2 = 0; r2 < 4; r2++) { B(0, r2, r2 === 3); B(3, r2, r2 === 3); } B(1, 0); B(2, 0); break;
      case 3: for (var r3 = 0; r3 < 3; r3++) for (var c3 = 0; c3 < 4; c3++) B(c3, r3, (c3 === 1 || c3 === 2) && r3 === 2); break;
      case 4: for (var c4 = 0; c4 < 4; c4++) for (var r4 = 0; r4 <= c4; r4++) B(c4, r4, r4 === c4); break;
      case 5: for (var c5 = 0; c5 < 5; c5++) B(c5, 0); for (var r5 = 1; r5 < 3; r5++) { B(0, r5); B(4, r5); } B(2, 1, true); B(2, 2, true); B(1, 1); B(3, 1); break;
    }
    return bl;
  }

  registry.slingshot = function (env, api, gfx) {
    var anchor, ball, aiming, blocks, level, shots, squash;
    function build() { blocks = slingLevel(env.W, env.H, level); }
    function resetBall() { ball = { x: anchor.x, y: anchor.y - 6, vx: 0, vy: 0, flying: false }; squash = 0; }
    function settle() { if (shots <= 0) api.gameOver(); else resetBall(); }
    function init() { anchor = { x: env.W * 0.14, y: env.H - 62 }; level = 0; shots = 5; api.setLives(shots); aiming = false; build(); resetBall(); }
    return {
      hint: 'Drag neilo back & release — clear all 6 levels!',
      reset: function () { init(); },
      update: function (dt) {
        var W = env.W, H = env.H, inp = env.input, gy = H - 22; if (!anchor) init();
        if (squash > 0) squash -= dt;
        if (!ball.flying) {
          if (inp.down) { aiming = true; var dx = inp.x - anchor.x, dy = inp.y - anchor.y, d = Math.hypot(dx, dy) || 1, max = 92; if (d > max) { dx = dx / d * max; dy = dy / d * max; } ball.x = anchor.x + dx; ball.y = anchor.y + dy; }
          if (aiming && inp.justUp) { ball.vx = (anchor.x - ball.x) * 0.23; ball.vy = (anchor.y - ball.y) * 0.23; ball.flying = true; aiming = false; shots--; api.setLives(shots); api.sfx('launch'); }
        } else {
          ball.vy += 0.4 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (ball.y > gy) { ball.y = gy; ball.vy *= -0.45; ball.vx *= 0.7; squash = 6; if (Math.abs(ball.vy) < 1.2) settle(); }
          if (ball.x > W + 40 || ball.x < -40) settle();
          for (var i = 0; i < blocks.length; i++) { var b = blocks[i]; if (b.dead) continue; if (ball.x > b.x - 14 && ball.x < b.x + b.w + 14 && ball.y > b.y - 14 && ball.y < b.y + b.h + 14) { b.dead = true; squash = 6; api.addScore(b.pig ? 3 : 1); ball.vx *= 0.55; ball.vy *= -0.5; } }
          if (blocks.every(function (b) { return b.dead; })) { var done = level === 5; level = (level + 1) % 6; shots += 3; api.setLives(shots); build(); resetBall(); if (done) api.win('🏆 All 6 levels cleared!'); else api.sfx('score'); }
        }
      },
      draw: function (ctx) {
        var H = env.H, W = env.W, c = env.colors;
        ctx.fillStyle = '#2a2540'; ctx.fillRect(0, H - 20, W, 20);
        ctx.fillStyle = '#cbd5ff'; ctx.font = "700 14px 'Fredoka', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.fillText('Level ' + (level + 1) + ' / 6', W / 2, 26); ctx.textAlign = 'left';
        ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(anchor.x - 10, H - 20); ctx.lineTo(anchor.x - 6, anchor.y); ctx.moveTo(anchor.x + 10, H - 20); ctx.lineTo(anchor.x + 6, anchor.y); ctx.stroke();
        for (var i = 0; i < blocks.length; i++) { var b = blocks[i]; if (b.dead) continue; if (b.pig) { ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7); ctx.fillStyle = '#7ed957'; ctx.shadowColor = '#7ed957'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#0c3a12'; ctx.beginPath(); ctx.arc(b.x + b.w * 0.36, b.y + b.h * 0.42, 2.4, 0, 7); ctx.arc(b.x + b.w * 0.64, b.y + b.h * 0.42, 2.4, 0, 7); ctx.fill(); } else { gfx.rr(ctx, b.x, b.y, b.w, b.h, 5); ctx.fillStyle = c[1]; ctx.fill(); } }
        if (aiming) { ctx.strokeStyle = c[0]; ctx.setLineDash([4, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(ball.x, ball.y); ctx.lineTo(anchor.x + (anchor.x - ball.x) * 2.2, anchor.y + (anchor.y - ball.y) * 2.2); ctx.stroke(); ctx.setLineDash([]); }
        var nr = 15 + (squash > 0 ? 3 : 0);
        gfx.neo(ctx, ball.x, ball.y, nr, c);
      }
    };
  };

  window.NeiloArcade = { createGame: createGame, types: Object.keys(registry), setMuted: setMuted, setVolume: setVolume, getMuted: function () { return muted; }, getVolume: function () { return vol; }, unlock: unlock, jingle: jingle, fanfare: fanfare, sting: sting, giggle: giggle };
})();
