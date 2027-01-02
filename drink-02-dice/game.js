/* 良緣大話骰 PS1 Edition — 1P vs COM + Online Multiplayer Rooms */
(function () {
  "use strict";

  var CFG = window.RYOEN_DICE_CONFIG;
  var LOCALES = window.RYOEN_DICE_LOCALES;
  var LANG_ORDER = ["zh", "en", "ja", "ko"];
  var STORAGE_LANG = "ryoen_dice_ps1_lang";
  var STORAGE_SOUND = "ryoen_dice_ps1_sound";
  var STORAGE_TOKEN = "ryoen_dice_ps1_token";
  var STORAGE_NICK = "ryoen_dice_ps1_nick";
  var STORAGE_LAST_ROOM = "ryoen_dice_ps1_last_room";

  var $ = function (id) { return document.getElementById(id); };

  var el = {
    app: $("app"),
    viewCover: $("view-cover"),
    viewTable: $("view-table"),
    btnHome: $("btn-home"),
    btnRules: $("btn-rules"),
    btnReset: $("btn-reset"),
    btnSound: $("btn-sound"),
    btnLang: $("btn-lang"),
    langChip: $("lang-chip"),
    btnMode1p: $("btn-mode-1p"),
    btnModeMp: $("btn-mode-mp"),
    wildBadge: $("wild-badge"),
    totalDiceBadge: $("total-dice-badge"),
    comPanel: $("com-panel"),
    comPortrait: $("com-portrait"),
    comSpeech: $("com-speech"),
    linaShake2: $("lina-shake-2"),
    linaRevealDice: $("lina-reveal-dice"),
    mpSeats: $("mp-seats"),
    bidBanner: $("bid-banner"),
    bidAnnounceWho: $("bid-announce-who"),
    bidAnnounceHero: $("bid-announce-hero"),
    playerSeat: $("player-seat"),
    playerSeatTag: $("player-seat-tag"),
    mpPanel: $("mp-panel"),
    mpRoomBadge: $("mp-room-badge"),
    mpRoundBadge: $("mp-round-badge"),
    mpPlayersStrip: $("mp-players-strip"),
    mpTurnMsg: $("mp-turn-msg"),
    currentBidText: $("current-bid-text"),
    cupStage: $("cup-stage"),
    cupWrap: $("cup-3d-wrap"),
    peekTray: $("peek-tray"),
    peekDiceRow: $("peek-dice-row"),
    peekSummary: $("peek-summary"),
    stageHint: $("stage-hint"),
    dockRoll: $("dock-roll"),
    dockBid: $("dock-bid"),
    dockReveal: $("dock-reveal"),
    btnRoll: $("btn-roll"),
    btnPeek: $("btn-peek"),
    btnQtyMinus: $("btn-qty-minus"),
    btnQtyPlus: $("btn-qty-plus"),
    qtyDisplay: $("qty-display"),
    faceGrid: $("face-grid"),
    btnBid: $("btn-bid"),
    btnBidLabel: $("btn-bid-label"),
    btnOpen: $("btn-open"),
    btnNextRound: $("btn-next-round"),
    revealOverlay: $("reveal-overlay"),
    revealCalledBy: $("reveal-called-by"),
    loserText: $("loser-text"),
    revealVerdict: $("reveal-verdict"),
    revealActual: $("reveal-actual"),
    revealCupsList: $("reveal-cups-list"),
    revealWaitHost: $("reveal-wait-host"),
    btnRevealNext: $("btn-reveal-next"),
    lobbyOverlay: $("lobby-overlay"),
    lobbyCount: $("lobby-count"),
    lobbyCode: $("lobby-code"),
    btnCopyLink: $("btn-copy-link"),
    lobbyPlayers: $("lobby-players"),
    lobbyStatus: $("lobby-status"),
    btnLobbyLeave: $("btn-lobby-leave"),
    btnLobbyStart: $("btn-lobby-start"),
    mpDialog: $("mp-dialog"),
    mpNickname: $("mp-nickname"),
    mpCreate: $("mp-create"),
    mpCodeInput: $("mp-code-input"),
    mpJoin: $("mp-join"),
    mpDialogError: $("mp-dialog-error"),
    mpCancel: $("mp-cancel"),
    rulesDialog: $("rules-dialog"),
    rulesCards: $("rules-cards"),
    resetConfirm: $("reset-confirm"),
    resetNo: $("reset-no"),
    resetYes: $("reset-yes"),
    toast: $("toast"),
  };

  // --- Sound Manager (Real CC0 Shake Audio + WebAudio Fallback & PS1 UI SFX) ---
  var AudioMgr = (function () {
    var enabled = true;
    try {
      var saved = localStorage.getItem(STORAGE_SOUND);
      if (saved === "0") enabled = false;
    } catch (_) {}

    var ctx = null;
    var shakeAudio = null;

    function ensureCtx() {
      if (!enabled) return null;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function initShakeAudio() {
      if (shakeAudio) return shakeAudio;
      try {
        var a = document.createElement("audio");
        a.preload = "auto";
        var s1 = document.createElement("source");
        s1.src = CFG.assets.audio.shakeM4a;
        s1.type = "audio/mp4";
        var s2 = document.createElement("source");
        s2.src = CFG.assets.audio.shakeMp3;
        s2.type = "audio/mpeg";
        a.appendChild(s1);
        a.appendChild(s2);
        shakeAudio = a;
      } catch (_) {}
      return shakeAudio;
    }

    function synthDiceRattle() {
      var c = ensureCtx();
      if (!c) return;
      var now = c.currentTime;
      for (var i = 0; i < 11; i++) {
        var t = now + i * 0.085 + Math.random() * 0.02;
        var bufLen = Math.floor(c.sampleRate * 0.045);
        var buf = c.createBuffer(1, bufLen, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var j = 0; j < bufLen; j++) {
          data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.25));
        }
        var src = c.createBufferSource();
        src.buffer = buf;
        var bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1100 + Math.random() * 1400, t);
        bp.Q.setValueAtTime(3.2, t);
        var gain = c.createGain();
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(c.destination);
        src.start(t);
      }
    }

    function playTone(freq, dur, type, vol, delay) {
      var c = ensureCtx();
      if (!c) return;
      var t = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    return {
      isEnabled: function () { return enabled; },
      toggle: function () {
        enabled = !enabled;
        try { localStorage.setItem(STORAGE_SOUND, enabled ? "1" : "0"); } catch (_) {}
        return enabled;
      },
      playShake: function () {
        if (!enabled) return;
        var a = initShakeAudio();
        if (a) {
          try {
            a.currentTime = 0;
            var p = a.play();
            if (p && typeof p.catch === "function") {
              p.catch(function () { synthDiceRattle(); });
            }
            return;
          } catch (_) {}
        }
        synthDiceRattle();
      },
      playClick: function () {
        if (!enabled) return;
        playTone(540, 0.055, "square", 0.055, 0);
      },
      playBid: function () {
        if (!enabled) return;
        playTone(440, 0.07, "triangle", 0.1, 0);
        playTone(660, 0.09, "triangle", 0.1, 0.06);
      },
      playOpen: function () {
        if (!enabled) return;
        playTone(320, 0.11, "sawtooth", 0.09, 0);
        playTone(480, 0.14, "sawtooth", 0.09, 0.09);
        playTone(720, 0.22, "triangle", 0.12, 0.18);
      },
      playWin: function () {
        if (!enabled) return;
        playTone(523.25, 0.12, "triangle", 0.11, 0);
        playTone(659.25, 0.12, "triangle", 0.11, 0.11);
        playTone(783.99, 0.24, "triangle", 0.12, 0.22);
      },
      playLose: function () {
        if (!enabled) return;
        playTone(360, 0.16, "sawtooth", 0.09, 0);
        playTone(260, 0.28, "sawtooth", 0.09, 0.14);
      },
    };
  })();

  // --- Device Token & Nickname ---
  function getDeviceToken() {
    try {
      var t = localStorage.getItem(STORAGE_TOKEN);
      if (t && t.length >= 8) return t;
    } catch (_) {}
    var arr = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    var hex = "";
    for (var j = 0; j < arr.length; j++) hex += arr[j].toString(16).padStart(2, "0");
    try { localStorage.setItem(STORAGE_TOKEN, hex); } catch (_) {}
    return hex;
  }

  function getSavedNick() {
    try { return (localStorage.getItem(STORAGE_NICK) || "").trim(); } catch (_) { return ""; }
  }

  function saveNick(n) {
    try { localStorage.setItem(STORAGE_NICK, n); } catch (_) {}
  }

  // --- Game State ---
  var state = {
    lang: "zh",
    view: "cover",       // cover | table
    mode: "1p",          // 1p | online
    phase: "idle",       // idle | roll | bid | com_think | lobby | reveal
    players: [],         // [{ idx, token, name, isCom, connected, isHost, isTurn, dice }]
    turnIdx: 0,
    currentBid: null,    // { bidderIdx, qty, face }
    onesBroken: false,
    pickerQty: 2,
    pickerFace: 2,
    isPeeking: false,
    isShaking: false,
    comMood: "neutral",
    comAction: "idle",
    comActionTimer: null,
    comLine: "",
    lastBidAnimKey: "",
    openCallBanner: null,
    openDelayTimer: null,
    openLiftTimer: null,
    revealCupsOpen: false,
    sweepTimers: [],
    lastReveal: null,
    comTimer: null,
    toastTimer: null,
    // Online room state
    deviceToken: getDeviceToken(),
    onlineCode: null,
    onlineNick: getSavedNick(),
    onlineRoom: null,
    onlineMyDice: [],
    ws: null,
    pingTimer: null,
    reconnectTimer: null,
    reconnectAttempts: 0,
    intentionalLeave: false,
  };

  function detectInitialLang() {
    try {
      var saved = localStorage.getItem(STORAGE_LANG);
      if (saved && LOCALES[saved]) return saved;
    } catch (_) {}
    var nav = (navigator.language || "zh").toLowerCase();
    if (nav.indexOf("ja") === 0) return "ja";
    if (nav.indexOf("ko") === 0) return "ko";
    if (nav.indexOf("zh") === 0) return "zh";
    return "en";
  }

  function L() {
    return LOCALES[state.lang] || LOCALES.zh;
  }

  function playerName(p) {
    if (!p) return "";
    if (state.mode === "online") return p.name || "Player";
    if (p.isCom) return L().comName;
    if (state.mode === "1p") return L().you;
    return L().playerN(p.idx + 1);
  }

  // --- Dice & Rules Logic (Always 6 Dice Per Player) ---
  function rollSixDice() {
    var arr = [];
    for (var i = 0; i < CFG.dicePerPlayer; i++) {
      arr.push(1 + Math.floor(Math.random() * 6));
    }
    arr.sort(function (a, b) { return a - b; });
    return arr;
  }

  function totalDiceCount() {
    return state.players.length * CFG.dicePerPlayer;
  }

  function isBidStrictlyHigher(qty, face, cur) {
    if (!cur) return qty >= 2 && qty <= totalDiceCount() && face >= 1 && face <= 6;
    if (qty > totalDiceCount() || face < 1 || face > 6) return false;
    if (qty > cur.qty) return true;
    if (qty === cur.qty && face > cur.face) return true;
    return false;
  }

  function nextMinValidBid(cur) {
    if (!cur) return { qty: Math.max(2, state.players.length), face: 2 };
    if (cur.face < 6) return { qty: cur.qty, face: cur.face + 1 };
    return { qty: Math.min(totalDiceCount(), cur.qty + 1), face: 1 };
  }

  function countMatching(dice, face, wildActive) {
    var c = 0;
    for (var i = 0; i < dice.length; i++) {
      if (dice[i] === face || (wildActive && face !== 1 && dice[i] === 1)) c++;
    }
    return c;
  }

  function countAllMatching(face, wildActive) {
    var total = 0;
    for (var i = 0; i < state.players.length; i++) {
      total += countMatching(state.players[i].dice, face, wildActive);
    }
    return total;
  }

  function binomAtLeast(n, k, p) {
    if (k <= 0) return 1;
    if (k > n) return 0;
    var sum = 0;
    var comb = 1;
    for (var i = 0; i <= n; i++) {
      if (i > 0) comb = comb * (n - i + 1) / i;
      if (i >= k) {
        sum += comb * Math.pow(p, i) * Math.pow(1 - p, n - i);
      }
    }
    return sum;
  }

  function computeComDecision() {
    var com = state.players[1];
    var cur = state.currentBid;
    var total = totalDiceCount();
    var unknown = total - CFG.dicePerPlayer;

    var wildNow = !state.onesBroken;
    var pSingle = (wildNow && cur.face !== 1) ? (2 / 6) : (1 / 6);
    var comHasCur = countMatching(com.dice, cur.face, wildNow);
    var neededFromPlayer = cur.qty - comHasCur;
    var probTrue = binomAtLeast(unknown, neededFromPlayer, pSingle);

    if (cur.qty >= total || probTrue < 0.24 || (probTrue < 0.34 && Math.random() < 0.45)) {
      return { action: "open" };
    }

    var best = null;
    var bestScore = -1;
    var minB = nextMinValidBid(cur);
    for (var q = minB.qty; q <= Math.min(total, cur.qty + 2); q++) {
      for (var f = 1; f <= 6; f++) {
        if (!isBidStrictlyHigher(q, f, cur)) continue;
        var wNext = wildNow && f !== 1;
        var pNext = (wNext && f !== 1) ? (2 / 6) : (1 / 6);
        var own = countMatching(com.dice, f, wNext);
        var prob = binomAtLeast(unknown, q - own, pNext);
        var score = prob - (q - cur.qty) * 0.08 + (own >= 2 ? 0.06 : 0) + Math.random() * 0.06;
        if (score > bestScore) {
          bestScore = score;
          best = { action: "bid", qty: q, face: f, bluff: prob < 0.38 };
        }
      }
    }
    if (!best || bestScore < 0.14) {
      return { action: "open" };
    }
    return best;
  }

  // --- UI Helpers ---
  function showToast(msg) {
    clearTimeout(state.toastTimer);
    el.toast.textContent = msg;
    el.toast.hidden = false;
    state.toastTimer = setTimeout(function () {
      el.toast.hidden = true;
    }, 2400);
  }

  function showMpError(msg) {
    if (!msg) {
      el.mpDialogError.hidden = true;
      el.mpDialogError.textContent = "";
      return;
    }
    el.mpDialogError.textContent = msg;
    el.mpDialogError.hidden = false;
  }

  function getMyDice() {
    if (state.mode === "online") return state.onlineMyDice || [];
    var p = state.players[0];
    return p ? p.dice : [];
  }

  function setPeeking(on) {
    var dice = getMyDice();
    if (on && (!dice || dice.length !== CFG.dicePerPlayer)) return;
    var next = Boolean(on);
    var changed = state.isPeeking !== next;
    state.isPeeking = next;
    el.cupStage.setAttribute("data-peeking", state.isPeeking ? "true" : "false");
    el.cupStage.classList.toggle("is-peeking", state.isPeeking);
    el.viewTable.classList.toggle("is-peeking", state.isPeeking);
    el.viewTable.classList.toggle("is-reveal-open", !!state.revealCupsOpen);
    if (state.revealCupsOpen) {
      renderRevealPlayerDice();
      renderLinaRevealDice();
    } else if (el.linaRevealDice) {
      el.linaRevealDice.innerHTML = "";
    }
    el.btnPeek.classList.toggle("peeking", state.isPeeking);
    layoutTable();
    if (state.isPeeking) {
      renderPeekTray();
    }
    var txt = state.isPeeking ? L().btnPeeking : L().btnPeek;
    var s1 = el.btnPeek.querySelector("span");
    if (s1) s1.textContent = txt;
    if (changed && state.mode === "online" && state.onlineRoom && state.onlineRoom.phase === "playing") {
      sendOnline({ type: "peek", peeking: state.isPeeking });
    }
  }

  function stopSweepAnim() {
    if (state.sweepTimers && state.sweepTimers.length) {
      for (var i = 0; i < state.sweepTimers.length; i++) clearTimeout(state.sweepTimers[i]);
      state.sweepTimers = [];
    }
    if (el.comPanel) el.comPanel.removeAttribute("data-sweep");
    if (el.cupWrap) el.cupWrap.removeAttribute("data-sweep");
  }

  function startSweepAnim(onDone) {
    stopSweepAnim();
    // Lina keeps the approved tabletop sweep timing.
    var linaSteps = [
      { l: "1", ms: 85 }, { l: "2", ms: 65 }, { l: "3", ms: 95 },
      { l: "4", ms: 70 }, { l: "1", ms: 85 }, { l: "2", ms: 70 },
      { l: "3", ms: 95 }, { l: "4", ms: 85 }, { l: "5", ms: 120 },
      { l: "6", ms: 140 }
    ];
    // Discrete, fully opaque player poses; brake and settle flat in the center.
    var playerSteps = [
      { p: "ml", ms: 65 }, { p: "l", ms: 90 },
      { p: "ml", ms: 55 }, { p: "mc", ms: 55 }, { p: "mr", ms: 55 },
      { p: "r", ms: 90 },
      { p: "mr", ms: 55 }, { p: "mc", ms: 55 }, { p: "ml", ms: 55 },
      { p: "l", ms: 90 },
      { p: "ml", ms: 75 }, { p: "mc", ms: 100 }, { p: "c", ms: 140 }
    ];

    function run(steps, target, key) {
      var elapsed = 0;
      steps.forEach(function (st, i) {
        function apply() {
          if (target) target.setAttribute("data-sweep", st[key]);
        }
        if (i === 0) apply();
        else state.sweepTimers.push(setTimeout(apply, elapsed));
        elapsed += st.ms;
      });
      return elapsed;
    }
    var linaTime = run(linaSteps, state.mode === "1p" ? el.comPanel : null, "l");
    var playerTime = run(playerSteps, el.cupWrap, "p");
    state.sweepTimers.push(setTimeout(function () {
      stopSweepAnim();
      if (onDone) onDone();
    }, Math.max(linaTime, playerTime)));
  }

  // Decode animation sprites before the first roll to avoid blank frames.
  Array.prototype.forEach.call(
    document.querySelectorAll(".hand-layer, .lina-sweep, .lina-frame-open"),
    function (img) {
      if (img.decode) img.decode().catch(function () {});
    }
  );

  function renderLinaRevealDice() {
    if (!el.linaRevealDice) return;
    el.linaRevealDice.innerHTML = "";
    if (!state.revealCupsOpen || state.mode !== "1p" || !state.players[1] || !state.players[1].dice.length) return;
    var dice = state.players[1].dice;
    var rev = state.lastReveal;
    for (var i = 0; i < dice.length; i++) {
      var d = dice[i];
      var img = document.createElement("img");
      img.src = "assets/ps1/die-cube-v8-" + d + ".png?v=20270103d";
      img.alt = String(d);
      img.className = "pixel-art";
      if (rev && (d === rev.face || (rev.wildActive && d === 1))) {
        img.classList.add("is-match");
      }
      var die = document.createElement("span");
      die.className = "lina-reveal-die";
      die.appendChild(img);
      el.linaRevealDice.appendChild(die);
    }
  }

  function renderRevealPlayerDice() {
    renderPeekTray();
    var rev = state.lastReveal;
    if (!rev || !el.peekDiceRow) return;
    var imgs = el.peekDiceRow.querySelectorAll("img");
    var myDice = getMyDice();
    for (var i = 0; i < imgs.length && i < myDice.length; i++) {
      var d = myDice[i];
      imgs[i].classList.toggle("is-match", d === rev.face || (rev.wildActive && d === 1));
    }
  }

  function setLinaAction(action) {
    state.comAction = action || "idle";
    if (el.comPanel) el.comPanel.setAttribute("data-action", state.comAction);
    var lina = CFG.assets.lina || {};
    var src = lina.idle || CFG.assets.com.neutral;
    if (state.comAction === "shake") src = lina.shake1 || src;
    else if (state.comAction === "peek") src = lina.peek || src;
    else if (state.comAction === "smirk") src = lina.smirk || src;
    else if (state.comAction === "shock") src = lina.shock || src;
    el.comPortrait.src = src;
    if (el.linaShake2 && lina.shake2) el.linaShake2.src = lina.shake2;
  }

  function renderPeekTray() {
    var dice = getMyDice();
    if (!dice || !dice.length) return;
    el.peekDiceRow.innerHTML = "";
    var counts = [0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < dice.length; i++) {
      var val = dice[i];
      counts[val]++;
      var img = document.createElement("img");
      img.src = "assets/ps1/die-cube-v8-" + val + ".png?v=20270103d";
      img.alt = String(val);
      img.className = "pixel-art peek-die-spot";
      img.style.setProperty("--spot", String(i));
      el.peekDiceRow.appendChild(img);
    }
    var parts = [];
    for (var f = 1; f <= 6; f++) {
      if (counts[f] > 0) parts.push(f + "×" + counts[f]);
    }
    var label = state.mode === "online" ? (state.onlineNick || L().you) : L().you;
    el.peekSummary.textContent = label + " · " + parts.join(" · ");
    if (typeof scheduleTableLayout === "function") scheduleTableLayout();
  }

  function setComReaction(mood, line, explicitAction) {
    state.comMood = mood;
    state.comLine = line;
    var act = explicitAction || (mood === "smirk" ? "smirk" : mood === "shock" ? "shock" : "idle");
    setLinaAction(act);
    el.comSpeech.textContent = line;
    if (typeof scheduleTableLayout === "function") scheduleTableLayout();
  }

  function makeGoldSpan(text, extraClass) {
    var sp = document.createElement("span");
    sp.className = "gold-stroke-text " + (extraClass || "");
    var st = document.createElement("span");
    st.className = "gst-stroke";
    st.setAttribute("aria-hidden", "true");
    st.textContent = text;
    var fl = document.createElement("span");
    fl.className = "gst-fill";
    fl.textContent = text;
    sp.appendChild(st);
    sp.appendChild(fl);
    return sp;
  }

  function renderBidButtonLabel(t) {
    var label = el.btnBidLabel;
    if (!label) return;
    var q = String(state.pickerQty);
    var f = String(state.pickerFace);
    var lang = state.lang;
    var parts;
    if (lang === "ja") parts = [[t.btnBid + " ", 0], [f, 1], ["の目が ", 0], [q, 1], ["個", 0]];
    else if (lang === "ko") parts = [[t.btnBid + " ", 0], [f, 1], [" 눈 ", 0], [q, 1], ["개", 0]];
    else if (lang === "en") parts = [[t.btnBid + " ", 0], [q, 1], [" × ", 0], [f, 1], ["s", 0]];
    else parts = [[t.btnBid + " ", 0], [q, 1], [" 個 ", 0], [f, 1], [" 點", 0]];
    label.textContent = "";
    label.setAttribute("aria-label", t.btnBid + " " + t.bidFormat(state.pickerQty, state.pickerFace));
    for (var i = 0; i < parts.length; i++) {
      var sp = document.createElement("span");
      sp.className = parts[i][1] ? "bid-btn-num" : "bid-btn-txt";
      sp.textContent = parts[i][0];
      label.appendChild(sp);
    }
  }

  function renderBidAnnounce() {
    var t = L();
    var banner = el.bidBanner;
    if (!banner) return;
    if (state.openCallBanner) {
      banner.setAttribute("data-state", "open");
      el.bidAnnounceWho.textContent = t.openAnnounceBy(state.openCallBanner.callerName);
      el.currentBidText.textContent = t.openAnnounceBy(state.openCallBanner.callerName);
      var openKey = "open:" + state.openCallBanner.id;
      if (state.lastBidAnimKey !== openKey) {
        state.lastBidAnimKey = openKey;
        el.bidAnnounceHero.innerHTML = "";
        el.bidAnnounceHero.appendChild(makeGoldSpan(t.openAnnounceWord, "bid-open-word"));
        banner.classList.remove("is-pop");
        void banner.offsetWidth;
        banner.classList.add("is-pop");
      }
      return;
    }

    if (state.currentBid) {
      var who = playerName(state.players[state.currentBid.bidderIdx]);
      var qty = state.currentBid.qty;
      var face = state.currentBid.face;
      banner.setAttribute("data-state", "bid");
      el.bidAnnounceWho.textContent = t.bidAnnounceBy(who);
      el.currentBidText.textContent = t.bidByFormat(who, qty, face);
      var bidKey = "bid:" + state.currentBid.bidderIdx + ":" + qty + ":" + face + ":" + state.lang;
      if (state.lastBidAnimKey !== bidKey) {
        var pop = !state.lastBidAnimKey.startsWith("bid:" + state.currentBid.bidderIdx + ":" + qty + ":" + face + ":");
        state.lastBidAnimKey = bidKey;
        el.bidAnnounceHero.innerHTML = "";
        var dieImg = document.createElement("img");
        dieImg.src = CFG.assets.dice[face - 1];
        dieImg.alt = String(face);
        dieImg.className = "bid-die-icon pixel-art";
        if (state.lang === "ja" || state.lang === "ko") {
          el.bidAnnounceHero.appendChild(dieImg);
          el.bidAnnounceHero.appendChild(makeGoldSpan(String(face) + t.bidUnitFace, "bid-face-num"));
          el.bidAnnounceHero.appendChild(makeGoldSpan(String(qty), "bid-qty-num"));
          el.bidAnnounceHero.appendChild(makeGoldSpan(t.bidUnitQty, "bid-unit-txt"));
        } else {
          el.bidAnnounceHero.appendChild(makeGoldSpan(String(qty), "bid-qty-num"));
          el.bidAnnounceHero.appendChild(makeGoldSpan(t.bidUnitQty, "bid-unit-txt"));
          el.bidAnnounceHero.appendChild(dieImg);
          el.bidAnnounceHero.appendChild(makeGoldSpan(String(face) + t.bidUnitFace, "bid-face-num"));
        }
        if (pop) {
          banner.classList.remove("is-pop");
          void banner.offsetWidth;
          banner.classList.add("is-pop");
        }
      }
      return;
    }

    banner.setAttribute("data-state", "empty");
    el.bidAnnounceWho.textContent = t.currentBidLabel;
    el.bidAnnounceHero.innerHTML = "";
    el.currentBidText.textContent = t.noBidYet;
    state.lastBidAnimKey = "";
  }

  function renderMpSeats() {
    var t = L();
    if (state.mode !== "online" || !state.onlineRoom || !state.players.length) {
      el.mpSeats.hidden = true;
      el.mpSeats.innerHTML = "";
      el.playerSeatTag.hidden = true;
      return;
    }
    var n = state.players.length;
    var myIdx = state.onlineRoom.myIdx;
    if (myIdx < 0 || myIdx >= n) myIdx = 0;

    // Update foreground player tag (you are always nearest yourself)
    var me = state.players[myIdx];
    el.playerSeatTag.hidden = false;
    el.playerSeatTag.textContent = (me.isHost ? "★ " : "") + playerName(me) + (t.seatYouSuffix || "");
    el.playerSeatTag.classList.toggle("is-turn", Boolean(me.isTurn));

    // Arrange other N-1 players around the far & side edges of the table
    el.mpSeats.hidden = false;
    el.mpSeats.setAttribute("data-count", String(Math.min(6, Math.max(2, n))));
    el.mpSeats.innerHTML = "";
    var slot = 0;
    for (var offset = 1; offset < n; offset++) {
      var idx = (myIdx + offset) % n;
      var p = state.players[idx];
      var seat = document.createElement("div");
      seat.className = "mp-seat" +
        (p.isTurn ? " is-turn" : "") +
        (p.peeking ? " is-peeking" : "") +
        (p.connected === false ? " is-offline" : "");
      seat.setAttribute("data-slot", String(slot));
      seat.setAttribute("data-testid", "mp-seat-" + slot);
      seat.setAttribute("data-player-name", playerName(p));

      if (p.peeking) {
        var pill = document.createElement("span");
        pill.className = "mp-seat-peek-pill";
        pill.setAttribute("data-testid", "mp-peek-indicator");
        var peekLabels = { "zh": "看骰子中…", "en": "Peeking…", "ja": "確認中…", "ko": "확인 중…" };
        pill.textContent = peekLabels[state.lang] || t.playerPeeking(playerName(p));
        pill.title = t.playerPeeking(playerName(p));
        pill.setAttribute("aria-label", pill.title);
        seat.appendChild(pill);
      }

      var cupWrap = document.createElement("div");
      cupWrap.className = "mp-seat-cup-wrap";
      var glow = document.createElement("span");
      glow.className = "mp-seat-dice-peek-glow";
      cupWrap.appendChild(glow);
      var cupImg = document.createElement("img");
      cupImg.src = "assets/ps1/mp-cup-v8.webp?v=20270103d";
      cupImg.alt = "";
      cupImg.className = "mp-seat-cup pixel-art";
      cupWrap.appendChild(cupImg);
      seat.appendChild(cupWrap);

      var nameEl = document.createElement("span");
      nameEl.className = "mp-seat-name";
      nameEl.textContent = (p.isHost ? "★ " : "") + playerName(p);
      seat.appendChild(nameEl);

      el.mpSeats.appendChild(seat);
      slot++;
    }
  }

  function renderRules() {
    var t = L();
    el.rulesCards.innerHTML = "";
    for (var i = 0; i < t.rulesSteps.length; i++) {
      var st = t.rulesSteps[i];
      var li = document.createElement("li");
      li.className = "rule-card";
      li.innerHTML =
        '<span class="rule-num">' + (i + 1) + "</span>" +
        '<div class="rule-body"><h3></h3><p></p></div>';
      li.querySelector("h3").textContent = st.t;
      li.querySelector("p").textContent = st.d;
      el.rulesCards.appendChild(li);
    }
  }

  function applyLocale() {
    var t = L();
    document.title = t.docTitle;
    document.documentElement.lang = ({ zh: "zh-Hant-TW", en: "en", ja: "ja", ko: "ko" })[state.lang] || "zh-Hant-TW";
    el.langChip.textContent = t.langLabel;
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute("data-i18n");
      if (typeof t[k] === "string") nodes[i].textContent = t[k];
    }
    var ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    for (var j = 0; j < ariaNodes.length; j++) {
      var ak = ariaNodes[j].getAttribute("data-i18n-aria");
      if (typeof t[ak] === "string") {
        ariaNodes[j].setAttribute("aria-label", t[ak]);
        ariaNodes[j].setAttribute("title", t[ak]);
      }
    }
    if (el.mpNickname && t.mpNickPlaceholder) {
      el.mpNickname.placeholder = t.mpNickPlaceholder;
    }
    renderRules();
    var coverSub = $("cover-localized-sub");
    if (coverSub) {
      coverSub.hidden = state.lang === "zh";
      coverSub.textContent = t.coverTitle;
    }
    var coverLogo = $("cover-logo");
    if (coverLogo) {
      coverLogo.setAttribute("aria-label", state.lang === "zh" ? "良緣大話骰 — RYOEN LIAR'S DICE" : "良緣大話骰 — " + t.coverTitle + " — RYOEN LIAR'S DICE");
    }
    renderGameUI();
  }

  function renderMpStrip() {
    var t = L();
    el.mpPlayersStrip.innerHTML = "";
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var span = document.createElement("span");
      var cls = "mp-chip";
      if (i === state.turnIdx && state.phase === "bid") cls += " active";
      if (state.mode === "online" && !p.connected) cls += " offline";
      span.className = cls;
      var suffix = "";
      if (state.mode === "online" && p.token === state.deviceToken) suffix += " (" + t.lobbyYouTag + ")";
      span.textContent = (p.isHost ? "★ " : "") + playerName(p) + suffix;
      el.mpPlayersStrip.appendChild(span);
    }
  }

  function renderLobby() {
    var room = state.onlineRoom;
    if (!room || room.phase !== "lobby") {
      el.lobbyOverlay.hidden = true;
      return;
    }
    var t = L();
    el.lobbyOverlay.hidden = false;
    el.lobbyCode.textContent = room.code || "----";
    el.lobbyCount.textContent = t.lobbyPlayersCount(room.players.length, CFG.maxPlayers);
    el.lobbyPlayers.innerHTML = "";
    for (var i = 0; i < room.players.length; i++) {
      var p = room.players[i];
      var li = document.createElement("li");
      li.className = "lobby-player-row" + (p.connected ? "" : " offline");
      var nameSpan = document.createElement("span");
      nameSpan.textContent = p.name;
      var tags = document.createElement("span");
      tags.className = "lobby-player-tags";
      if (p.isHost) {
        var h = document.createElement("span");
        h.className = "lobby-tag host";
        h.textContent = t.lobbyHostTag;
        tags.appendChild(h);
      }
      if (p.token === room.myToken) {
        var y = document.createElement("span");
        y.className = "lobby-tag you";
        y.textContent = t.lobbyYouTag;
        tags.appendChild(y);
      }
      if (!p.connected) {
        var o = document.createElement("span");
        o.className = "lobby-tag offline";
        o.textContent = t.lobbyOfflineTag;
        tags.appendChild(o);
      }
      li.appendChild(nameSpan);
      li.appendChild(tags);
      el.lobbyPlayers.appendChild(li);
    }

    var canStart = room.isHost && room.players.length >= CFG.minPlayers;
    el.btnLobbyStart.hidden = !room.isHost;
    el.btnLobbyStart.disabled = !canStart;
    if (room.players.length < CFG.minPlayers) {
      el.lobbyStatus.textContent = t.lobbyNeedTwo;
    } else if (room.isHost) {
      el.lobbyStatus.textContent = t.lobbyReadyStart;
    } else {
      el.lobbyStatus.textContent = t.lobbyWaitHost;
    }
  }

  function isMyTurnNow() {
    if (state.mode === "1p") return state.phase === "bid" && state.turnIdx === 0;
    if (state.mode === "online" && state.onlineRoom) {
      return state.onlineRoom.phase === "playing" && state.onlineRoom.turnIdx === state.onlineRoom.myIdx;
    }
    return false;
  }

  function syncPickerToMinValid() {
    var minB = nextMinValidBid(state.currentBid);
    if (!isBidStrictlyHigher(state.pickerQty, state.pickerFace, state.currentBid)) {
      state.pickerQty = minB.qty;
      state.pickerFace = minB.face;
    }
  }

  function renderPickerUI() {
    var t = L();
    var myTurn = isMyTurnNow();
    el.qtyDisplay.textContent = String(state.pickerQty);
    var faces = el.faceGrid.querySelectorAll(".face-btn");
    for (var i = 0; i < faces.length; i++) {
      var f = Number(faces[i].getAttribute("data-face"));
      faces[i].classList.toggle("active", f === state.pickerFace);
      faces[i].disabled = !myTurn;
    }
    var valid = isBidStrictlyHigher(state.pickerQty, state.pickerFace, state.currentBid);
    renderBidButtonLabel(t);
    el.btnQtyMinus.disabled = !myTurn;
    el.btnQtyPlus.disabled = !myTurn;
    el.btnBid.disabled = !valid || !myTurn;
    el.btnOpen.disabled = !state.currentBid || !myTurn;
    el.btnPeek.disabled = state.isShaking || state.phase === "com_think" || getMyDice().length !== CFG.dicePerPlayer;
  }


  // --- Responsive table zones (v5): unified continuous table + centered player ---
  var layoutPending = false;
  function layoutTable() {
    if (state.view !== "table" || el.viewTable.hidden) return;
    var stage = el.cupStage;
    var rect = stage.getBoundingClientRect();
    var view = el.viewTable.getBoundingClientRect();
    var H = rect.height;
    var W = view.width;
    if (H < 50 || W < 50) return;

    function set(name, value) {
      stage.style.setProperty(name, (Math.round(value * 100) / 100) + "px");
    }
    function setView(name, value) {
      el.viewTable.style.setProperty(name, (Math.round(value * 100) / 100) + "px");
    }

    var tableBg = el.viewTable.querySelector(":scope > .bg-img");
    if (tableBg) {
      var bgSrc = state.mode === "online"
        ? "assets/ps1/bg-table-online-v5.webp?v=20270103b"
        : "assets/ps1/bg-table-1p-v5.webp?v=20270103b";
      if (tableBg.getAttribute("src") !== bgSrc) tableBg.setAttribute("src", bgSrc);
    }

    var compact = H < 500 || window.innerHeight <= 700;
    stage.classList.toggle("is-compact", compact);
    var gap = compact ? 3 : 5;
    var hintH = compact ? 25 : 28;
    var hasHeroBid = !!(state.currentBid || state.openCallBanner);
    var bidH = hasHeroBid ? (compact ? 58 : 80) : (compact ? 36 : 44);
    var topEnd = 0;

    if (state.mode === "1p") {
      var statusRect = el.viewTable.querySelector(".status-strip").getBoundingClientRect();
      var sceneTop = statusRect.bottom - rect.top + 4;
      var bgTop = statusRect.bottom - view.top + 4;
      var fullH = W * 2 / 3;
      var maxScene = compact ? Math.max(162, (H - sceneTop) * 0.40) : Math.max(216, (H - sceneTop) * 0.42);
      var sceneH = Math.min(fullH, maxScene);
      var sceneW = sceneH * 1.5;
      el.comPanel.classList.toggle("is-inset", sceneW < W - 1);
      set("--scene-top", sceneTop);
      set("--scene-h", sceneH);
      set("--scene-w", sceneW);
      setView("--bg-top", bgTop);
      setView("--scene-w", sceneW);
      setView("--scene-h", sceneH);

      var speech = el.comPanel.querySelector(".lina-speech-bubble");
      var speechTop = sceneTop + sceneH * 0.91 + (compact ? 2 : 3);
      set("--speech-top", sceneH * 0.91 + (compact ? 2 : 3));
      speechTop = Math.max(0, speechTop);
      var speechH = speech ? speech.offsetHeight : 38;
      var reservedSpeech = Math.max(speechH, compact ? 30 : 35);
      topEnd = speechTop + reservedSpeech;
    } else {
      var count = Math.max(1, el.mpSeats.children.length);
      stage.style.setProperty("--mp-cols", String(count));
      var cupH = compact ? 52 : 78;
      if (count >= 4) cupH = compact ? 48 : 68;
// Keep opponents on the far table surface, below the existing background's rim.
      var mpBg = tableBg;
      var mpBox = el.mpSeats.getBoundingClientRect();
      var mpWidth = el.mpSeats.clientWidth || rect.width;
      var bgRect = mpBg ? mpBg.getBoundingClientRect() : view;
      var nw = (mpBg && mpBg.naturalWidth) || 1024;
      var nh = (mpBg && mpBg.naturalHeight) || 1536;
      var cover = Math.max(bgRect.width / nw, bgRect.height / nh);
      var drawnW = nw * cover, drawnH = nh * cover;
      var drawnX = bgRect.left + (bgRect.width - drawnW) / 2;
      var drawnY = bgRect.top;
      function onlineRim(screenX) {
        var fx = (screenX - drawnX) / drawnW;
        var t = (fx - 0.5) / 0.5;
        return drawnY + drawnH * (0.250 + 0.024 * t * t);
      }
      var seatLayouts = {
        1: [0.50],
        2: [0.28, 0.72],
        3: [0.17, 0.50, 0.83],
        4: [0.125, 0.375, 0.625, 0.875],
        5: [0.10, 0.30, 0.50, 0.70, 0.90],
        6: [0.085, 0.25, 0.415, 0.585, 0.75, 0.915]
      };
      var positions = seatLayouts[Math.min(6, count)] || seatLayouts[6];
      var seatW = Math.min(112, mpWidth / count - 2);
      cupH = compact ? 32 : (H >= 700 ? 52 : 40);
      if (count >= 4) cupH -= compact ? 2 : 4;
      cupH = Math.round(cupH);
      set("--mp-cup-h", cupH);
      var nameH = compact ? 17 : 19;
      var peekH = compact ? 14 : 16;
      var seatHeight = cupH + 3 + nameH + 2 + peekH;
      var lowestSeat = 0;
      Array.prototype.forEach.call(el.mpSeats.children, function (seat, i) {
        var fx = positions[i] === undefined ? (i + 0.5) / count : positions[i];
        var center = fx * mpWidth;
        var side = Math.abs(fx - 0.5) * 2;
        var cupW = cupH * 373 / 394;
        var screenCupCenter = mpBox.left + center;
        var rim = Math.max(onlineRim(screenCupCenter - cupW / 2), onlineRim(screenCupCenter + cupW / 2));
        var seatTop = Math.max(2, rim - mpBox.top + (compact ? 4 : 7) + side * (compact ? 3 : 6));
        seat.style.setProperty("--seat-x", Math.round((center - seatW / 2) * 100) / 100 + "px");
        seat.style.setProperty("--seat-y", Math.round(seatTop * 100) / 100 + "px");
        seat.style.setProperty("--seat-w", Math.round(seatW * 100) / 100 + "px");
        seat.style.setProperty("--seat-cup-h", Math.round(cupH * (1 + side * 0.04) * 100) / 100 + "px");
        lowestSeat = Math.max(lowestSeat, seatTop + seatHeight + 2);
      });
      var mpTop = lowestSeat || (onlineRim(mpBox.left + mpWidth / 2) - rect.top + seatHeight);
      var mpH = mpTop;
      set("--mp-h", mpH);
      topEnd = mpH;
    }

    var bidTop = topEnd + gap;
    set("--bid-top", bidTop);
    set("--bid-h", bidH);
    set("--hint-h", hintH);

    // Player art zone spans from just below bid banner down to the top edge of #action-dock (bottom: 0)
    var playerTop = bidTop + bidH + (compact ? 2 : 4);
    set("--player-top", playerTop);
    var totalZoneH = Math.max(80, H - playerTop);
    var availForCup = Math.max(70, totalZoneH - hintH - 4);

    // Visible cup+tray vertical span in normalized [0..1] artwork:
    // lifted cup top = 0.19, tray shadow bottom = 0.81 -> span = 0.62 of S!
    // Scale S so 0.62 * S fits cleanly in availForCup, while keeping realistic foreground scale (~320-360px on 390w).
    var maxSByHeight = availForCup / 0.63;
    var maxSByWidth = compact ? Math.min(W * 0.94, 340) : Math.min(W * 0.96, 376);
    var size = Math.min(maxSByHeight, maxSByWidth);
    // Ensure extended forearm (1.137 * S) always reaches bottom of clip zone (totalZoneH) without floating stub!
    var topMinForLift = 4 - size * 0.19;
    var topMaxForTray = (totalZoneH - hintH - 4) - size * 0.81;
    // Tight vertical rhythm: bias slightly closer to bid banner (40% of spare space above, 60% below)
    var spare = Math.max(0, topMaxForTray - topMinForLift);
    var top = topMinForLift + spare * (compact ? 0.28 : 0.16);
    // Make sure arm bottom (top + 1.137 * size) >= totalZoneH - 1
    if (top + size * 1.137 < totalZoneH) {
      top = Math.min(topMaxForTray, totalZoneH - size * 1.137);
    }
    size = Math.max(120, Math.floor(size));
    // Dead-center the tray (tray cx = 0.5015 of S)
    var left = Math.round((W - size) / 2);

    // v8: enlarge the whole player group, including its dice, in both game modes.
    var zoneBanner = el.bidBanner.getBoundingClientRect();
    var zoneUpper = Math.max(0, zoneBanner.bottom - rect.top - playerTop + (compact ? 3 : 5));
    var zoneLower = totalZoneH - hintH - (compact ? 1 : 2);
    [el.stageHint, el.peekSummary].forEach(function (node) {
      if (!node) return;
      var nr = node.getBoundingClientRect();
      if (nr.height > 0) zoneLower = Math.min(zoneLower, nr.top - rect.top - playerTop - (compact ? 3 : 5));
    });
    var zoneSpace = Math.max(60, zoneLower - zoneUpper);
    var liftedNow = !!(state.isPeeking || state.revealCupsOpen);
    var closedArtTop = 0.338;
    var liftArtTop = 0.267;
    var artBottom = 0.801;
    var desiredSize = size * 1.50;
    // Allow a small leftward adjustment of the lifted hand on narrow phones.
    var widthLimit = Math.min((W - 16) / 0.68, (W / 2 + W * 0.035 - 4) / (0.870 - 0.5015));
    el.viewTable.classList.toggle("player-labels-left", W < 440);
    var closedFit = zoneSpace / (artBottom - closedArtTop);
    var closedSize = Math.min(desiredSize, closedFit, widthLimit);
    size = Math.floor(closedSize);
    // Center the closed cup + tray in the same zone marked by the boss.
    top = (zoneUpper + zoneLower) / 2 - size * (closedArtTop + artBottom) / 2;
    if (liftedNow) {
      size = Math.floor(Math.min(size, zoneSpace / (artBottom - liftArtTop)));
      top = (zoneUpper + zoneLower) / 2 - size * (closedArtTop + artBottom) / 2;
      if (top + size * liftArtTop < zoneUpper) top = zoneUpper - size * liftArtTop;
      if (top + size * artBottom > zoneLower) top = zoneLower - size * artBottom;
    }
    left = Math.round(W / 2 - size * 0.5015);
    if (liftedNow && left + size * 0.870 > W - 4) {
      left = Math.floor(W - 4 - size * 0.870);
    }

    set("--hand-size", size);
    set("--hand-left", left);
    set("--hand-top", top);

    // Center the peek spotlight radial gradient right on the player's tray!
    var trayScreenX = rect.left - view.left + left + size * 0.5015;
    var trayScreenY = rect.top - view.top + playerTop + top + size * 0.645;
    setView("--peek-spot-x", trayScreenX);
    setView("--peek-spot-y", trayScreenY);

    var rows = [el.stageHint, el.peekSummary];
    rows.forEach(function (node) {
      if (!node) return;
      node.style.fontSize = "";
      var fs = parseFloat(window.getComputedStyle(node).fontSize) || 11;
      var limit = W - 20;
      while (fs > 8 && (node.scrollWidth > node.clientWidth + 1 || node.getBoundingClientRect().width > limit + 1)) {
        fs -= 0.5;
        node.style.fontSize = fs + "px";
      }
    });
  }
  function scheduleTableLayout() {
    if (layoutPending) return;
    layoutPending = true;
    window.requestAnimationFrame(function () {
      layoutPending = false;
      layoutTable();
    });
  }

  function onlineRoundNumber(value) {
    var n = typeof value === "number" || (typeof value === "string" && value.trim() !== "") ? Number(value) : NaN;
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
  }

  function renderGameUI() {
    var t = L();
    el.app.setAttribute("data-view", state.view);
    el.app.setAttribute("data-phase", state.phase);
    el.viewCover.hidden = state.view !== "cover";
    el.viewTable.hidden = state.view !== "table";
    el.btnSound.setAttribute("aria-pressed", AudioMgr.isEnabled() ? "true" : "false");

    if (state.view !== "table") return;

    // Status badges
    el.wildBadge.textContent = state.onesBroken ? t.wildBroken : t.wildActive;
    el.wildBadge.classList.toggle("broken", state.onesBroken);
    el.totalDiceBadge.textContent = t.totalDiceInfo(totalDiceCount());

    // Panels by mode
    el.viewTable.setAttribute("data-mode", state.mode);
    el.comPanel.hidden = state.mode !== "1p";
    el.mpPanel.hidden = state.mode !== "online";
    if (state.mode === "online" && state.onlineRoom) {
      el.mpRoomBadge.textContent = t.onlineRoomBadge(state.onlineRoom.code);
      el.mpRoundBadge.textContent = t.onlineRoundLabel(onlineRoundNumber(state.onlineRoom.round));
      renderMpStrip();
      if (state.onlineRoom.phase === "playing") {
        var curP = state.players[state.turnIdx];
        var peekingOthers = state.players.filter(function (p) { return p.peeking && p.token !== state.onlineRoom.myToken; });
        if (peekingOthers.length) {
          el.mpTurnMsg.textContent = t.playerPeeking(playerName(peekingOthers[0]));
        } else {
          el.mpTurnMsg.textContent = isMyTurnNow()
            ? ""
            : t.onlineWaitTurn(playerName(curP));
        }
      } else {
        el.mpTurnMsg.textContent = "";
      }
    }
    renderMpSeats();
    renderBidAnnounce();

    // Stage hint
    if (state.isShaking) {
      el.stageHint.textContent = t.shaking;
    } else if (state.phase === "roll") {
      el.stageHint.textContent = t.cupCoveredHint;
    } else if (state.phase === "com_think") {
      el.stageHint.textContent = t.comThinking;
    } else if (state.phase === "bid") {
      if (state.mode === "1p") {
        el.stageHint.textContent = t.yourTurn;
      } else {
        el.stageHint.textContent = isMyTurnNow() ? t.onlineYourTurn : t.cupRolledHint;
      }
    } else if (state.phase === "reveal") {
      el.stageHint.textContent = "";
    } else {
      el.stageHint.textContent = t.cupRolledHint;
    }

    // Dock panels
    el.dockRoll.hidden = state.phase !== "roll";
    el.dockBid.hidden = state.phase !== "bid" && state.phase !== "com_think";
    el.dockReveal.hidden = state.phase !== "reveal";
    el.viewTable.classList.toggle("is-reveal-open", !!state.revealCupsOpen);
    if (state.revealCupsOpen) {
      renderRevealPlayerDice();
      renderLinaRevealDice();
    } else if (el.linaRevealDice) {
      el.linaRevealDice.innerHTML = "";
    }

    el.btnRoll.disabled = state.isShaking;
    syncPickerToMinValid();
    renderPickerUI();

    if (state.mode === "online") {
      renderLobby();
    } else {
      el.lobbyOverlay.hidden = true;
    }

    if (state.phase === "reveal" && state.lastReveal && !state.openCallBanner) {
      renderRevealOverlay(state.lastReveal);
      el.revealOverlay.hidden = false;
    } else {
      el.revealOverlay.hidden = true;
    }
    layoutTable();
  }

  // --- 1P Round Lifecycle ---
  function start1pMode() {
    leaveOnlineRoom(true);
    clearTimeout(state.comTimer);
    state.mode = "1p";
    state.view = "table";
    state.players = [
      { idx: 0, isCom: false, dice: [] },
      { idx: 1, isCom: true, dice: [] },
    ];
    startFresh1pRound();
  }

  function startFresh1pRound() {
    clearTimeout(state.comTimer);
    clearTimeout(state.comActionTimer);
    clearTimeout(state.openDelayTimer);
    clearTimeout(state.openLiftTimer);
    stopSweepAnim();
    state.revealCupsOpen = false;
    state.openCallBanner = null;
    state.lastBidAnimKey = "";
    setPeeking(false);
    state.phase = "roll";
    state.turnIdx = 0;
    state.currentBid = null;
    state.onesBroken = false;
    state.pickerQty = 2;
    state.pickerFace = 2;
    state.isShaking = false;
    state.lastReveal = null;
    el.revealOverlay.hidden = true;
    el.lobbyOverlay.hidden = true;
    for (var i = 0; i < state.players.length; i++) {
      state.players[i].dice = [];
    }
    setComReaction("neutral", L().comIntro);
    renderGameUI();
  }

  function handleRoll1p() {
    if (state.mode !== "1p" || state.isShaking || state.phase !== "roll") return;
    clearTimeout(state.comActionTimer);
    setPeeking(false);
    state.isShaking = true;
    el.cupWrap.classList.add("is-shaking");
    setLinaAction("shake");
    AudioMgr.playShake();
    renderGameUI();

    startSweepAnim(function () {
      state.isShaking = false;
      el.cupWrap.classList.remove("is-shaking");
      state.players[0].dice = rollSixDice();
      state.players[1].dice = rollSixDice();
      state.phase = "bid";
      state.turnIdx = 0;
      // 麗娜 lifts her cup edge toward herself to peek at her dice!
      setComReaction("neutral", L().comAfterRoll, "peek");
      renderGameUI();
      state.comActionTimer = setTimeout(function () {
        if (state.mode === "1p" && state.phase === "bid" && state.comAction === "peek") {
          setLinaAction("smirk");
        }
      }, 1150);
    });
  }

  function submitBid1p(qty, face) {
    if (!isBidStrictlyHigher(qty, face, state.currentBid)) {
      showToast(L().toastInvalidBid);
      return;
    }
    setPeeking(false);
    if (face === 1) state.onesBroken = true;
    state.currentBid = { bidderIdx: state.turnIdx, qty: qty, face: face };
    AudioMgr.playBid();

    if (state.turnIdx === 0) {
      state.turnIdx = 1;
      state.phase = "com_think";
      setComReaction("neutral", L().comThinking, "peek");
      renderGameUI();

      state.comTimer = setTimeout(function () {
        var dec = computeComDecision();
        if (dec.action === "open") {
          setComReaction("smirk", L().comCallLine);
          resolveOpen1p(1);
        } else {
          if (dec.face === 1) state.onesBroken = true;
          state.currentBid = { bidderIdx: 1, qty: dec.qty, face: dec.face };
          AudioMgr.playBid();
          var lines = dec.bluff ? L().comBluffLines : L().comBidLines;
          var lineFn = lines[Math.floor(Math.random() * lines.length)];
          setComReaction(dec.bluff ? "smirk" : "neutral", lineFn(dec.qty, dec.face));
          state.turnIdx = 0;
          state.phase = "bid";
          renderGameUI();
        }
      }, 900);
    }
  }

  function resolveOpen1p(callerIdx) {
    if (!state.currentBid) return;
    setPeeking(false);
    AudioMgr.playOpen();

    var bid = state.currentBid;
    var wildActive = !state.onesBroken && bid.face !== 1;
    var actual = countAllMatching(bid.face, wildActive);
    var bidHeld = actual >= bid.qty;
    var loserIdx = bidHeld ? callerIdx : bid.bidderIdx;

    state.phase = "reveal";
    state.lastReveal = {
      callerIdx: callerIdx,
      bidderIdx: bid.bidderIdx,
      loserIdx: loserIdx,
      qty: bid.qty,
      face: bid.face,
      actual: actual,
      wildActive: wildActive,
      bidHeld: bidHeld,
    };

    clearTimeout(state.openDelayTimer);
    clearTimeout(state.openLiftTimer);
    state.revealCupsOpen = false;
    // Beat 1: Call 開! — cups still closed, suspenseful line (no premature win/lose spoiler)
    setComReaction("neutral", L().openVerifying || "開盅！來看看誰在說謊…", "idle");
    state.openCallBanner = { id: Date.now(), callerName: playerName(state.players[callerIdx]) };
    renderGameUI();

    // Beat 2: Lift BOTH cups on the table so player can verify both 6-dice hands
    state.openLiftTimer = setTimeout(function () {
      state.revealCupsOpen = true;
      if (loserIdx === 1) {
        setComReaction("shock", L().comLoseLine, "open");
      } else {
        setComReaction("smirk", L().comWinLine, "open");
      }
      renderGameUI();
    }, 360);

    // Beat 3: Show result summary card (both cups remain open underneath)
    state.openDelayTimer = setTimeout(function () {
      state.openCallBanner = null;
      if (loserIdx === 1) AudioMgr.playWin();
      else AudioMgr.playLose();
      renderGameUI();
    }, 1500);
  }

  // --- Online Multiplayer Rooms (Cloudflare Worker + Durable Object) ---
  function updateRoomUrl(code) {
    try {
      var u = new URL(window.location.href);
      if (code) u.searchParams.set("room", code);
      else u.searchParams.delete("room");
      window.history.replaceState(null, "", u.pathname + u.search);
    } catch (_) {}
  }

  function wsBaseUrl() {
    return CFG.roomsApiBase.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
  }

  function stopSocketTimers() {
    clearInterval(state.pingTimer);
    clearTimeout(state.reconnectTimer);
    state.pingTimer = null;
    state.reconnectTimer = null;
  }

  function leaveOnlineRoom(silent) {
    state.intentionalLeave = true;
    stopSocketTimers();
    if (state.ws) {
      try {
        if (state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ type: "leave_room" }));
        }
        state.ws.close(1000, "Leave");
      } catch (_) {}
      state.ws = null;
    }
    state.onlineCode = null;
    state.onlineRoom = null;
    state.onlineMyDice = [];
    try { localStorage.removeItem(STORAGE_LAST_ROOM); } catch (_) {}
    updateRoomUrl(null);
    if (!silent) {
      setPeeking(false);
      state.view = "cover";
      state.phase = "idle";
      el.lobbyOverlay.hidden = true;
      el.revealOverlay.hidden = true;
      renderGameUI();
    }
  }

  function connectRoomSocket(code, nick) {
    stopSocketTimers();
    if (state.ws) {
      try { state.ws.close(1000, "Reconnect"); } catch (_) {}
      state.ws = null;
    }
    state.intentionalLeave = false;
    state.onlineCode = code;
    state.onlineNick = nick;
    state.mode = "online";
    state.view = "table";
    try { localStorage.setItem(STORAGE_LAST_ROOM, code); } catch (_) {}
    updateRoomUrl(code);

    var url = wsBaseUrl() + "/ws/" + encodeURIComponent(code) +
      "?token=" + encodeURIComponent(state.deviceToken) +
      "&name=" + encodeURIComponent(nick);

    var ws = new WebSocket(url);
    state.ws = ws;

    ws.addEventListener("open", function () {
      if (state.reconnectAttempts > 0) {
        showToast(L().onlineReconnected);
      }
      state.reconnectAttempts = 0;
      clearInterval(state.pingTimer);
      state.pingTimer = setInterval(function () {
        if (ws.readyState === WebSocket.OPEN) {
          try { ws.send(JSON.stringify({ type: "ping" })); } catch (_) {}
        }
      }, 25000);
    });

    ws.addEventListener("message", function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      handleOnlineMessage(msg);
    });

    ws.addEventListener("close", function () {
      clearInterval(state.pingTimer);
      state.pingTimer = null;
      if (state.intentionalLeave || state.mode !== "online" || !state.onlineCode) return;
      if (state.reconnectAttempts >= 6) {
        showToast(L().onlineConnError);
        return;
      }
      state.reconnectAttempts++;
      showToast(L().onlineReconnecting);
      var delay = Math.min(4000, 800 * Math.pow(1.6, state.reconnectAttempts - 1));
      state.reconnectTimer = setTimeout(function () {
        if (!state.intentionalLeave && state.mode === "online" && state.onlineCode) {
          connectRoomSocket(state.onlineCode, state.onlineNick);
        }
      }, delay);
    });
  }

  function sendOnline(payload) {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      showToast(L().onlineReconnecting);
      return;
    }
    state.ws.send(JSON.stringify(payload));
  }

  function triggerOnlineShake() {
    setPeeking(false);
    state.isShaking = true;
    el.cupWrap.classList.add("is-shaking");
    AudioMgr.playShake();
    renderGameUI();
    startSweepAnim(function () {
      state.isShaking = false;
      el.cupWrap.classList.remove("is-shaking");
      renderGameUI();
    });
  }

  function handleOnlineMessage(msg) {
    var t = L();
    if (msg.type === "pong") return;

    if (msg.type === "room_closed") {
      showToast(t.onlineRoomExpired);
      leaveOnlineRoom(false);
      return;
    }

    if (msg.type === "error") {
      var map = {
        invalid_bid: t.toastInvalidBid,
        room_full: t.onlineRoomFull,
        room_not_found: t.onlineRoomNotFound,
        room_in_progress: t.onlineRoomInProgress,
      };
      showToast(map[msg.code] || msg.message || t.onlineConnError);
      return;
    }

    if (msg.type === "state" && msg.room) {
      var room = msg.room;
      room.round = onlineRoundNumber(room.round);
      state.onlineRoom = room;
      state.onlineMyDice = Array.isArray(room.myDice) ? room.myDice : [];
      state.onesBroken = !room.wildActive;
      state.turnIdx = room.turnIdx || 0;

      var cupsByToken = {};
      if (room.phase === "reveal" && room.lastReveal && Array.isArray(room.lastReveal.cups)) {
        for (var c = 0; c < room.lastReveal.cups.length; c++) {
          cupsByToken[room.lastReveal.cups[c].token] = room.lastReveal.cups[c].dice;
        }
      }

      state.players = room.players.map(function (p, idx) {
        return {
          idx: idx,
          token: p.token,
          name: p.name,
          isCom: false,
          connected: p.connected,
          isHost: p.isHost,
          isTurn: p.isTurn,
          peeking: Boolean(p.peeking),
          dice: cupsByToken[p.token] || (p.token === room.myToken ? state.onlineMyDice : []),
        };
      });

      if (room.currentBid) {
        state.currentBid = {
          bidderIdx: room.currentBid.byIdx,
          qty: room.currentBid.qty,
          face: room.currentBid.face,
        };
      } else {
        state.currentBid = null;
      }

      if (room.phase === "lobby") {
        clearTimeout(state.openDelayTimer);
        state.openCallBanner = null;
        state.phase = "lobby";
        state.lastReveal = null;
      } else if (room.phase === "playing") {
        state.phase = "bid";
        state.lastReveal = null;
        if (msg.event === "round_started") {
          clearTimeout(state.openDelayTimer);
          state.openCallBanner = null;
          state.lastBidAnimKey = "";
          triggerOnlineShake();
        } else if (msg.event === "bid_placed") {
          AudioMgr.playBid();
        }
      } else if (room.phase === "reveal" && room.lastReveal) {
        var r = room.lastReveal;
        var callerIdx = state.players.findIndex(function (p) { return p.token === r.callerToken; });
        var bidderIdx = state.players.findIndex(function (p) { return p.token === r.bidderToken; });
        state.phase = "reveal";
        state.lastReveal = {
          callerIdx: callerIdx >= 0 ? callerIdx : 0,
          bidderIdx: bidderIdx >= 0 ? bidderIdx : 0,
          loserIdx: r.loserIdx,
          qty: r.bid.qty,
          face: r.bid.face,
          actual: r.actual,
          wildActive: r.wildActive && r.bid.face !== 1,
          bidHeld: r.bidderWins,
        };
        if (msg.event === "opened") {
          setPeeking(false);
          AudioMgr.playOpen();
          clearTimeout(state.openDelayTimer);
          state.openCallBanner = { id: Date.now(), callerName: r.callerName || playerName(state.players[state.lastReveal.callerIdx]) };
          state.openDelayTimer = setTimeout(function () {
            state.openCallBanner = null;
            if (r.loserToken === room.myToken) AudioMgr.playLose();
            else AudioMgr.playWin();
            renderGameUI();
          }, 650);
        }
      }

      renderGameUI();
    }
  }

  function createOnlineRoom() {
    var t = L();
    var nick = (el.mpNickname.value || "").trim();
    if (!nick) {
      showMpError(t.onlineNickRequired);
      el.mpNickname.focus();
      return;
    }
    showMpError("");
    saveNick(nick);
    el.mpCreate.disabled = true;
    el.mpJoin.disabled = true;

    fetch(CFG.roomsApiBase + "/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: state.deviceToken, name: nick }),
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data || !res.data.ok || !res.data.code) {
          throw new Error("create_failed");
        }
        if (el.mpDialog.open) el.mpDialog.close();
        connectRoomSocket(res.data.code, nick);
      })
      .catch(function () {
        showMpError(t.onlineConnError);
      })
      .finally(function () {
        el.mpCreate.disabled = false;
        el.mpJoin.disabled = false;
      });
  }

  function joinOnlineRoom(explicitCode, explicitNick) {
    var t = L();
    var nick = (explicitNick != null ? explicitNick : (el.mpNickname.value || "")).trim();
    var code = (explicitCode != null ? explicitCode : (el.mpCodeInput.value || "")).trim().toUpperCase();
    if (!nick) {
      showMpError(t.onlineNickRequired);
      el.mpNickname.focus();
      return;
    }
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      showMpError(t.onlineCodeInvalid);
      el.mpCodeInput.focus();
      return;
    }
    showMpError("");
    saveNick(nick);
    el.mpCreate.disabled = true;
    el.mpJoin.disabled = true;

    fetch(CFG.roomsApiBase + "/api/rooms/" + encodeURIComponent(code))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.exists) {
          showMpError(t.onlineRoomNotFound);
          return;
        }
        // Note: if player is rejoining with existing token, allow even if full or in progress
        var isRejoin = false;
        try { isRejoin = localStorage.getItem(STORAGE_LAST_ROOM) === code; } catch (_) {}
        if (!isRejoin) {
          if (data.phase !== "lobby") {
            showMpError(t.onlineRoomInProgress);
            return;
          }
          if (data.playerCount >= data.maxPlayers) {
            showMpError(t.onlineRoomFull);
            return;
          }
        }
        if (el.mpDialog.open) el.mpDialog.close();
        connectRoomSocket(code, nick);
      })
      .catch(function () {
        showMpError(t.onlineConnError);
      })
      .finally(function () {
        el.mpCreate.disabled = false;
        el.mpJoin.disabled = false;
      });
  }

  function openMpDialog(prefillCode) {
    showMpError("");
    el.mpNickname.value = state.onlineNick || getSavedNick() || "";
    if (prefillCode) el.mpCodeInput.value = prefillCode.toUpperCase();
    if (!el.mpDialog.open) el.mpDialog.showModal();
  }

  function renderRevealOverlay(rev) {
    var t = L();
    var callerName = playerName(state.players[rev.callerIdx]);
    var loserName = playerName(state.players[rev.loserIdx]);
    el.revealCalledBy.textContent = t.calledBy(callerName, rev.qty, rev.face);
    el.loserText.textContent = t.loserBanner(loserName);
    el.revealVerdict.textContent = rev.bidHeld ? t.verdictTruth : t.verdictLiar;
    var wNote = rev.wildActive ? t.wildIncludedNote : t.wildNotIncludedNote;
    el.revealActual.textContent = t.actualCount(rev.actual, rev.face, wNote);

    el.revealCupsList.innerHTML = "";
    var denseResult = state.players.length >= 4;
    el.revealCupsList.classList.toggle("is-dense", denseResult);
    el.revealCupsList.closest(".reveal-card").classList.toggle("is-dense", denseResult);

    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var pMatch = countMatching(p.dice, rev.face, rev.wildActive);
      var row = document.createElement("div");
      row.className = "reveal-cup-row" + (i === rev.loserIdx ? " is-loser" : "");
      var head = document.createElement("div");
      head.className = "reveal-cup-head";
      head.innerHTML = "<span></span><span></span>";
      head.children[0].textContent = playerName(p) + (i === rev.loserIdx ? " 🍺" : "");
      head.children[1].textContent = "+" + pMatch;
      row.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "reveal-dice-grid";
      for (var d = 0; d < p.dice.length; d++) {
        var val = p.dice[d];
        var hit = val === rev.face || (rev.wildActive && val === 1);
        var cell = document.createElement("div");
        cell.className = "reveal-die-cell " + (hit ? "matched" : "dimmed");
        var img = document.createElement("img");
        img.src = CFG.assets.dice[val - 1];
        img.alt = String(val);
        img.className = "pixel-art";
        cell.appendChild(img);
        grid.appendChild(cell);
      }
      row.appendChild(grid);
      el.revealCupsList.appendChild(row);
    }

    var canNext = state.mode === "1p" || (state.onlineRoom && state.onlineRoom.isHost);
    el.btnRevealNext.hidden = !canNext;
    el.btnNextRound.hidden = !canNext;
    el.revealWaitHost.hidden = canNext;
  }

  // --- Wire Events ---
  function bindPeekButton(btn) {
    var startPeek = function (e) {
      if (btn.disabled || state.isShaking || state.phase === "com_think") return;
      if (e && e.preventDefault) e.preventDefault();
      try {
        if (e && e.pointerId != null && btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
      } catch (_) {}
      setPeeking(true);
    };
    var endPeek = function (e) {
      try {
        if (e && e.pointerId != null && btn.releasePointerCapture) btn.releasePointerCapture(e.pointerId);
      } catch (_) {}
      if (state.isPeeking) setPeeking(false);
    };
    btn.addEventListener("pointerdown", startPeek);
    btn.addEventListener("pointerup", endPeek);
    btn.addEventListener("pointercancel", endPeek);
    btn.addEventListener("lostpointercapture", endPeek);
    btn.addEventListener("blur", endPeek);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    window.addEventListener("blur", endPeek);
    btn.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPeeking(true); }
    });
    btn.addEventListener("keyup", function (e) {
      if (e.key === " " || e.key === "Enter") setPeeking(false);
    });
  }

  bindPeekButton(el.btnPeek);

  el.btnHome.addEventListener("click", function () {
    AudioMgr.playClick();
    clearTimeout(state.comTimer);
    if (state.mode === "online") {
      leaveOnlineRoom(false);
      return;
    }
    setPeeking(false);
    state.view = "cover";
    state.phase = "idle";
    el.revealOverlay.hidden = true;
    renderGameUI();
  });

  el.btnRules.addEventListener("click", function () {
    AudioMgr.playClick();
    if (!el.rulesDialog.open) el.rulesDialog.showModal();
  });

  el.btnReset.addEventListener("click", function () {
    AudioMgr.playClick();
    if (state.view === "cover") {
      showToast(L().toastReset);
      return;
    }
    if (state.mode === "online") {
      if (state.onlineRoom && state.onlineRoom.isHost && state.onlineRoom.phase === "reveal") {
        sendOnline({ type: "next_round" });
      } else {
        showToast(L().onlineHostOnlyReset);
      }
      return;
    }
    if (!el.resetConfirm.open) el.resetConfirm.showModal();
  });

  el.resetNo.addEventListener("click", function () {
    AudioMgr.playClick();
    el.resetConfirm.close();
  });

  el.resetYes.addEventListener("click", function () {
    AudioMgr.playClick();
    el.resetConfirm.close();
    startFresh1pRound();
    showToast(L().toastReset);
  });

  el.btnSound.addEventListener("click", function () {
    var on = AudioMgr.toggle();
    el.btnSound.setAttribute("aria-pressed", on ? "true" : "false");
    showToast(on ? L().toastSoundOn : L().toastSoundOff);
    if (on) AudioMgr.playClick();
  });

  el.btnLang.addEventListener("click", function () {
    AudioMgr.playClick();
    var idx = LANG_ORDER.indexOf(state.lang);
    state.lang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
    try { localStorage.setItem(STORAGE_LANG, state.lang); } catch (_) {}
    applyLocale();
  });

  // Cover mode buttons
  el.btnMode1p.addEventListener("click", function () {
    AudioMgr.playClick();
    start1pMode();
  });

  el.btnModeMp.addEventListener("click", function () {
    AudioMgr.playClick();
    openMpDialog("");
  });

  // Online Room Dialog buttons
  el.mpCreate.addEventListener("click", function () {
    AudioMgr.playClick();
    createOnlineRoom();
  });

  el.mpJoin.addEventListener("click", function () {
    AudioMgr.playClick();
    joinOnlineRoom();
  });

  el.mpCodeInput.addEventListener("input", function () {
    el.mpCodeInput.value = el.mpCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  });

  el.mpCancel.addEventListener("click", function () {
    AudioMgr.playClick();
    el.mpDialog.close();
  });

  // Lobby buttons
  el.btnCopyLink.addEventListener("click", function () {
    AudioMgr.playClick();
    if (!state.onlineCode) return;
    var u = new URL(window.location.href);
    u.searchParams.set("room", state.onlineCode);
    var shareUrl = u.toString();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(function () {
        showToast(L().lobbyLinkCopied);
      }).catch(function () {
        showToast(shareUrl);
      });
    } else {
      showToast(shareUrl);
    }
  });

  el.btnLobbyLeave.addEventListener("click", function () {
    AudioMgr.playClick();
    leaveOnlineRoom(false);
  });

  el.btnLobbyStart.addEventListener("click", function () {
    AudioMgr.playClick();
    sendOnline({ type: "start_game" });
  });

  // Gameplay buttons
  el.btnRoll.addEventListener("click", handleRoll1p);

  el.btnQtyMinus.addEventListener("click", function () {
    if (!isMyTurnNow()) return;
    AudioMgr.playClick();
    var minQ = state.currentBid ? state.currentBid.qty : 2;
    state.pickerQty = Math.max(minQ, state.pickerQty - 1);
    renderPickerUI();
  });

  el.btnQtyPlus.addEventListener("click", function () {
    if (!isMyTurnNow()) return;
    AudioMgr.playClick();
    state.pickerQty = Math.min(totalDiceCount(), state.pickerQty + 1);
    renderPickerUI();
  });

  el.faceGrid.addEventListener("click", function (e) {
    if (!isMyTurnNow()) return;
    var btn = e.target.closest(".face-btn");
    if (!btn) return;
    AudioMgr.playClick();
    state.pickerFace = Number(btn.getAttribute("data-face")) || 2;
    renderPickerUI();
  });

  el.btnBid.addEventListener("click", function () {
    if (!isMyTurnNow()) return;
    if (state.mode === "1p") {
      submitBid1p(state.pickerQty, state.pickerFace);
    } else {
      setPeeking(false);
      sendOnline({ type: "bid", qty: state.pickerQty, face: state.pickerFace });
    }
  });

  el.btnOpen.addEventListener("click", function () {
    if (!isMyTurnNow() || !state.currentBid) return;
    if (state.mode === "1p") {
      resolveOpen1p(state.turnIdx);
    } else {
      setPeeking(false);
      sendOnline({ type: "call_open" });
    }
  });

  function handleNextRoundClick() {
    AudioMgr.playClick();
    if (state.mode === "1p") {
      startFresh1pRound();
    } else if (state.onlineRoom && state.onlineRoom.isHost) {
      sendOnline({ type: "next_round" });
    }
  }

  el.btnNextRound.addEventListener("click", handleNextRoundClick);
  el.btnRevealNext.addEventListener("click", handleNextRoundClick);

  window.addEventListener("resize", scheduleTableLayout);
  var layoutBackground = el.viewTable.querySelector(":scope > .bg-img");
  if (layoutBackground) layoutBackground.addEventListener("load", scheduleTableLayout);
  if (window.ResizeObserver) {
    var tableResizeObserver = new ResizeObserver(scheduleTableLayout);
    tableResizeObserver.observe(el.cupStage);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleTableLayout);
  }

  // Initialize & handle ?room=CODE deep link
  state.lang = detectInitialLang();
  applyLocale();

  try {
    var params = new URLSearchParams(window.location.search);
    var roomParam = (params.get("room") || "").trim().toUpperCase();
    if (/^[A-Z0-9]{4}$/.test(roomParam)) {
      var savedRoom = localStorage.getItem(STORAGE_LAST_ROOM);
      var savedNick = getSavedNick();
      if (savedRoom === roomParam && savedNick) {
        joinOnlineRoom(roomParam, savedNick);
      } else {
        openMpDialog(roomParam);
      }
    }
  } catch (_) {}
})();
