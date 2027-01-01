/* 良緣大話骰 PS1 Edition — Full Liar's Dice Engine (1P vs COM + Multiplayer 2–6P) */
(function () {
  "use strict";

  var CFG = window.RYOEN_DICE_CONFIG;
  var LOCALES = window.RYOEN_DICE_LOCALES;
  var LANG_ORDER = ["zh", "en", "ja", "ko"];
  var STORAGE_LANG = "ryoen_dice_ps1_lang";
  var STORAGE_SOUND = "ryoen_dice_ps1_sound";

  // DOM helpers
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
    mpPanel: $("mp-panel"),
    mpPlayersStrip: $("mp-players-strip"),
    mpTurnMsg: $("mp-turn-msg"),
    currentBidText: $("current-bid-text"),
    cupStage: $("cup-stage"),
    cupWrap: $("cup-3d-wrap"),
    peekDiceRow: $("peek-dice-row"),
    peekSummary: $("peek-summary"),
    stageHint: $("stage-hint"),
    dockRoll: $("dock-roll"),
    dockMpPeek: $("dock-mp-peek"),
    dockBid: $("dock-bid"),
    dockReveal: $("dock-reveal"),
    btnRoll: $("btn-roll"),
    btnMpPeek: $("btn-mp-peek"),
    btnMpNext: $("btn-mp-next"),
    btnQtyMinus: $("btn-qty-minus"),
    btnQtyPlus: $("btn-qty-plus"),
    qtyDisplay: $("qty-display"),
    faceGrid: $("face-grid"),
    btnPeek: $("btn-peek"),
    btnBid: $("btn-bid"),
    btnBidLabel: $("btn-bid-label"),
    btnOpen: $("btn-open"),
    btnNextRound: $("btn-next-round"),
    revealOverlay: $("reveal-overlay"),
    revealCalledBy: $("reveal-called-by"),
    loserBanner: $("loser-banner"),
    loserText: $("loser-text"),
    revealVerdict: $("reveal-verdict"),
    revealActual: $("reveal-actual"),
    revealCupsList: $("reveal-cups-list"),
    btnRevealNext: $("btn-reveal-next"),
    handoffOverlay: $("handoff-overlay"),
    handoffTitle: $("handoff-title"),
    handoffSub: $("handoff-sub"),
    btnHandoffReady: $("btn-handoff-ready"),
    mpDialog: $("mp-dialog"),
    mpCountGrid: $("mp-count-grid"),
    mpCancel: $("mp-cancel"),
    mpStart: $("mp-start"),
    rulesDialog: $("rules-dialog"),
    rulesCards: $("rules-cards"),
    resetConfirm: $("reset-confirm"),
    resetYes: $("reset-yes"),
    resetNo: $("reset-no"),
    toast: $("toast"),
  };

  // --- Audio Manager (CC0 Real Dice-in-Cup Audio + WebAudio Fallback & Retro SFX) ---
  var AudioMgr = (function () {
    var ctx = null;
    var shakeAudio = null;
    var enabled = true;
    try {
      var saved = localStorage.getItem(STORAGE_SOUND);
      if (saved === "0") enabled = false;
    } catch (_) {}

    function ensureCtx() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function initShakeAudio() {
      if (shakeAudio) return shakeAudio;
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
      return a;
    }

    function synthDiceRattle() {
      var c = ensureCtx();
      if (!c) return;
      var now = c.currentTime;
      for (var i = 0; i < 14; i++) {
        var t = now + i * 0.072 + Math.random() * 0.025;
        var dur = 0.032 + Math.random() * 0.018;
        var buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
        var ch = buf.getChannelData(0);
        for (var j = 0; j < ch.length; j++) {
          ch[j] = (Math.random() * 2 - 1) * Math.exp(-j / (ch.length * 0.28));
        }
        var src = c.createBufferSource();
        src.buffer = buf;
        var bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1100 + Math.random() * 1400;
        bp.Q.value = 2.4;
        var gain = c.createGain();
        gain.gain.setValueAtTime(0.28, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(c.destination);
        src.start(t);
      }
    }

    function playTone(freq, dur, type, vol, delay) {
      if (!enabled) return;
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
      osc.stop(t + dur + 0.01);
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
        try {
          a.currentTime = 0;
          var p = a.play();
          if (p && typeof p.catch === "function") {
            p.catch(function () { synthDiceRattle(); });
          }
        } catch (_) {
          synthDiceRattle();
        }
      },
      playClick: function () { playTone(520, 0.06, "square", 0.06, 0); },
      playBid: function () {
        playTone(440, 0.08, "triangle", 0.1, 0);
        playTone(660, 0.1, "triangle", 0.1, 0.07);
      },
      playOpen: function () {
        playTone(330, 0.09, "sawtooth", 0.09, 0);
        playTone(495, 0.09, "sawtooth", 0.09, 0.08);
        playTone(660, 0.18, "triangle", 0.11, 0.16);
      },
      playLoser: function () {
        playTone(392, 0.14, "sawtooth", 0.09, 0);
        playTone(349, 0.14, "sawtooth", 0.09, 0.13);
        playTone(294, 0.28, "sawtooth", 0.1, 0.26);
      },
      playWin: function () {
        playTone(523, 0.1, "triangle", 0.1, 0);
        playTone(659, 0.1, "triangle", 0.1, 0.09);
        playTone(784, 0.22, "triangle", 0.12, 0.18);
      },
    };
  })();

  // --- Game State ---
  var state = {
    lang: "zh",
    view: "cover", // cover | table
    mode: "1p",    // 1p | mp
    mpCount: 2,
    phase: "idle", // roll | mp_peek | bid | com_think | reveal
    players: [],   // [{ id, nameKey, idx, isCom, dice: [1..6] }]
    turnIdx: 0,
    currentBid: null, // { qty, face, bidderIdx }
    onesBroken: false,
    pickerQty: 2,
    pickerFace: 2,
    isShaking: false,
    isPeeking: false,
    comTimer: null,
    toastTimer: null,
    handoffCallback: null,
    comMood: "neutral",
    comLine: "",
    lastReveal: null,
  };

  function detectInitialLang() {
    try {
      var saved = localStorage.getItem(STORAGE_LANG);
      if (saved && LOCALES[saved]) return saved;
    } catch (_) {}
    var nav = (navigator.language || "zh").toLowerCase();
    if (nav.indexOf("ja") === 0) return "ja";
    if (nav.indexOf("ko") === 0) return "ko";
    if (nav.indexOf("en") === 0) return "en";
    return "zh";
  }

  function L() {
    return LOCALES[state.lang] || LOCALES.zh;
  }

  function playerName(p) {
    var t = L();
    if (p.isCom) return t.comName;
    if (state.mode === "1p") return t.you;
    return t.playerN(p.idx + 1);
  }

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

  // Exact binomial P(X >= k) for n unknown dice with single-die probability p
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

  // --- COM AI (Probability + Bluffing) ---
  function computeComDecision() {
    var com = state.players[1];
    var cur = state.currentBid;
    var wildActive = !state.onesBroken;
    var total = totalDiceCount();
    var unknown = CFG.dicePerPlayer;

    // Evaluate current bid probability from COM's perspective
    var singleP = (wildActive && cur.face !== 1) ? (2 / 6) : (1 / 6);
    var comOwn = countMatching(com.dice, cur.face, wildActive);
    var neededFromPlayer = cur.qty - comOwn;
    var probHolds = binomAtLeast(unknown, neededFromPlayer, singleP);

    // Call OPEN if player's bid looks unlikely (with small human jitter)
    var callThreshold = 0.27 + (Math.random() * 0.08 - 0.04);
    if (cur.qty >= total || probHolds < callThreshold) {
      return { action: "open" };
    }

    // Otherwise find best legal raise (or occasional bluff)
    var minNext = nextMinValidBid(cur);
    var candidates = [];
    for (var q = minNext.qty; q <= Math.min(total, cur.qty + 2); q++) {
      for (var f = 1; f <= 6; f++) {
        if (!isBidStrictlyHigher(q, f, cur)) continue;
        var wIfBid = wildActive && f !== 1;
        var sp = wIfBid ? (2 / 6) : (1 / 6);
        var own = countMatching(com.dice, f, wIfBid);
        var prob = binomAtLeast(unknown, q - own, sp);
        candidates.push({ qty: q, face: f, prob: prob, own: own });
      }
    }

    if (candidates.length === 0) return { action: "open" };
    candidates.sort(function (a, b) { return b.prob - a.prob; });

    // ~22% chance to bluff slightly higher if top candidate is modest
    var bluff = Math.random() < 0.22;
    var pick = candidates[0];
    if (bluff && candidates.length > 1) {
      var bluffPool = candidates.filter(function (c) { return c.prob >= 0.22 && c.prob <= 0.58; });
      if (bluffPool.length > 0) {
        pick = bluffPool[Math.floor(Math.random() * bluffPool.length)];
      }
    } else if (pick.prob < 0.16 && Math.random() < 0.72) {
      return { action: "open" };
    }

    return { action: "bid", qty: pick.qty, face: pick.face, bluff: bluff };
  }

  // --- UI Helpers ---
  function showToast(msg) {
    clearTimeout(state.toastTimer);
    el.toast.textContent = msg;
    el.toast.hidden = false;
    state.toastTimer = setTimeout(function () {
      el.toast.hidden = true;
    }, 1800);
  }

  function setPeeking(on) {
    state.isPeeking = !!on;
    el.cupStage.setAttribute("data-peeking", state.isPeeking ? "true" : "false");
    el.btnPeek.classList.toggle("peeking", state.isPeeking);
    el.btnMpPeek.classList.toggle("peeking", state.isPeeking);
    var t = L();
    var txt = state.isPeeking ? t.btnPeeking : t.btnPeek;
    el.btnPeek.querySelector("span").textContent = txt;
    el.btnMpPeek.querySelector("span").textContent = txt;
    if (state.isPeeking) renderPeekTray();
  }

  function renderPeekTray() {
    var p = state.players[state.turnIdx];
    if (!p || p.isCom) return;
    el.peekDiceRow.innerHTML = "";
    var counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (var i = 0; i < p.dice.length; i++) {
      var v = p.dice[i];
      counts[v]++;
      var img = document.createElement("img");
      img.src = CFG.assets.dice[v - 1];
      img.alt = String(v);
      img.className = "peek-die pixel-art";
      el.peekDiceRow.appendChild(img);
    }
    var parts = [];
    for (var f = 1; f <= 6; f++) {
      if (counts[f] > 0) parts.push(f + "×" + counts[f]);
    }
    el.peekSummary.textContent = playerName(p) + " · " + parts.join("  ");
  }

  function setComReaction(mood, line) {
    state.comMood = mood;
    state.comLine = line;
    el.comPortrait.src = CFG.assets.com[mood] || CFG.assets.com.neutral;
    el.comSpeech.textContent = line;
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
    document.documentElement.lang = ({ zh: "zh-Hant-TW", en: "en", ja: "ja", jp: "ja", ko: "ko", kr: "ko" })[state.lang] || document.documentElement.lang;
    el.langChip.textContent = t.langLabel;
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute("data-i18n");
      if (typeof t[k] === "string") nodes[i].textContent = t[k];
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
    el.mpPlayersStrip.innerHTML = "";
    for (var i = 0; i < state.players.length; i++) {
      var span = document.createElement("span");
      span.className = "mp-chip" + (i === state.turnIdx ? " active" : "");
      span.textContent = playerName(state.players[i]);
      el.mpPlayersStrip.appendChild(span);
    }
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
    el.qtyDisplay.textContent = String(state.pickerQty);
    var btns = el.faceGrid.querySelectorAll(".face-btn");
    for (var i = 0; i < btns.length; i++) {
      var f = Number(btns[i].getAttribute("data-face"));
      btns[i].classList.toggle("selected", f === state.pickerFace);
      btns[i].setAttribute("aria-checked", f === state.pickerFace ? "true" : "false");
    }
    var valid = isBidStrictlyHigher(state.pickerQty, state.pickerFace, state.currentBid);
    el.btnBid.disabled = !valid || state.phase !== "bid";
    el.btnBidLabel.textContent = t.btnBid + " " + t.bidFormat(state.pickerQty, state.pickerFace);
    el.btnOpen.disabled = !state.currentBid || state.phase !== "bid";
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
    el.comPanel.hidden = state.mode !== "1p";
    el.mpPanel.hidden = state.mode !== "mp";
    if (state.mode === "mp") {
      renderMpStrip();
      var curP = state.players[state.turnIdx];
      el.mpTurnMsg.textContent =
        state.phase === "roll"
          ? playerName(curP) + " — " + t.cupCoveredHint
          : state.phase === "mp_peek"
            ? playerName(curP) + " — " + t.cupRolledHint
            : t.playerTurnBid(playerName(curP));
    }

    // Current bid banner
    if (state.currentBid) {
      var who = playerName(state.players[state.currentBid.bidderIdx]);
      el.currentBidText.textContent = t.bidByFormat(who, state.currentBid.qty, state.currentBid.face);
    } else {
      el.currentBidText.textContent = t.noBidYet;
    }

    // Stage hint
    if (state.isShaking) {
      el.stageHint.textContent = t.shaking;
    } else if (state.phase === "roll") {
      el.stageHint.textContent = t.cupCoveredHint;
    } else if (state.phase === "com_think") {
      el.stageHint.textContent = t.comThinking;
    } else if (state.phase === "bid") {
      el.stageHint.textContent = state.mode === "1p" ? t.yourTurn : t.cupRolledHint;
    } else {
      el.stageHint.textContent = t.cupRolledHint;
    }

    // Dock panels
    el.dockRoll.hidden = state.phase !== "roll";
    el.dockMpPeek.hidden = state.phase !== "mp_peek";
    el.dockBid.hidden = state.phase !== "bid" && state.phase !== "com_think";
    el.dockReveal.hidden = state.phase !== "reveal";

    if (state.phase === "mp_peek") {
      var isLast = state.turnIdx === state.players.length - 1;
      el.btnMpNext.querySelector("span").textContent = isLast ? t.btnStartBid : t.btnPassNext;
    }

    el.btnRoll.disabled = state.isShaking;
    syncPickerToMinValid();
    renderPickerUI();

    if (state.phase === "reveal" && state.lastReveal) {
      renderRevealOverlay(state.lastReveal);
    }
  }

  // --- Round Lifecycle ---
  function startMode(mode, mpCount) {
    clearTimeout(state.comTimer);
    state.mode = mode;
    if (mpCount) state.mpCount = mpCount;
    state.view = "table";
    state.players = [];

    if (mode === "1p") {
      state.players.push({ idx: 0, isCom: false, dice: [] });
      state.players.push({ idx: 1, isCom: true, dice: [] });
    } else {
      for (var i = 0; i < state.mpCount; i++) {
        state.players.push({ idx: i, isCom: false, dice: [] });
      }
    }
    startFreshRound();
  }

  function startFreshRound() {
    clearTimeout(state.comTimer);
    setPeeking(false);
    state.phase = "roll";
    state.turnIdx = 0;
    state.currentBid = null;
    state.onesBroken = false;
    state.pickerQty = Math.max(2, state.players.length);
    state.pickerFace = 2;
    state.isShaking = false;
    state.lastReveal = null;
    el.revealOverlay.hidden = true;
    el.handoffOverlay.hidden = true;

    for (var i = 0; i < state.players.length; i++) {
      state.players[i].dice = [];
    }

    if (state.mode === "1p") {
      setComReaction("neutral", L().comIntro);
      renderGameUI();
    } else {
      renderGameUI();
      showHandoff(0, "roll");
    }
  }

  function showHandoff(targetIdx, purpose) {
    setPeeking(false);
    state.turnIdx = targetIdx;
    var t = L();
    var who = playerName(state.players[targetIdx]);
    el.handoffTitle.textContent = t.handoffTitle(who);
    el.handoffSub.textContent = purpose === "roll" ? t.handoffRollSub : t.handoffBidSub;
    el.handoffOverlay.hidden = false;
    state.handoffCallback = function () {
      el.handoffOverlay.hidden = true;
      renderGameUI();
    };
    renderGameUI();
  }

  function handleRoll() {
    if (state.isShaking || state.phase !== "roll") return;
    setPeeking(false);
    state.isShaking = true;
    el.cupWrap.classList.add("is-shaking");
    AudioMgr.playShake();
    renderGameUI();

    setTimeout(function () {
      el.cupWrap.classList.remove("is-shaking");
      state.isShaking = false;

      if (state.mode === "1p") {
        state.players[0].dice = rollSixDice();
        state.players[1].dice = rollSixDice();
        state.phase = "bid";
        state.turnIdx = 0;
        setComReaction("neutral", L().comAfterRoll);
      } else {
        state.players[state.turnIdx].dice = rollSixDice();
        state.phase = "mp_peek";
      }
      renderGameUI();
    }, CFG.shakeDurationMs);
  }

  function handleMpNextAfterRoll() {
    AudioMgr.playClick();
    setPeeking(false);
    if (state.turnIdx < state.players.length - 1) {
      state.phase = "roll";
      showHandoff(state.turnIdx + 1, "roll");
    } else {
      state.phase = "bid";
      showHandoff(0, "bid");
    }
  }

  function submitBid(qty, face) {
    if (!isBidStrictlyHigher(qty, face, state.currentBid)) {
      showToast(L().toastInvalidBid);
      return;
    }
    setPeeking(false);
    AudioMgr.playBid();
    if (face === 1) state.onesBroken = true;
    state.currentBid = { qty: qty, face: face, bidderIdx: state.turnIdx };

    if (state.mode === "1p") {
      state.phase = "com_think";
      state.turnIdx = 1;
      setComReaction("neutral", L().comThinking);
      renderGameUI();

      state.comTimer = setTimeout(function () {
        var decision = computeComDecision();
        if (decision.action === "open") {
          setComReaction("smirk", L().comCallLine);
          resolveOpen(1);
        } else {
          AudioMgr.playBid();
          if (decision.face === 1) state.onesBroken = true;
          state.currentBid = { qty: decision.qty, face: decision.face, bidderIdx: 1 };
          var lines = decision.bluff ? L().comBluffLines : L().comBidLines;
          var fn = lines[Math.floor(Math.random() * lines.length)];
          setComReaction(decision.bluff ? "smirk" : "neutral", fn(decision.qty, decision.face));
          state.phase = "bid";
          state.turnIdx = 0;
          syncPickerToMinValid();
          renderGameUI();
        }
      }, 780);
    } else {
      var nextIdx = (state.turnIdx + 1) % state.players.length;
      syncPickerToMinValid();
      showHandoff(nextIdx, "bid");
    }
  }

  function resolveOpen(callerIdx) {
    if (!state.currentBid) return;
    clearTimeout(state.comTimer);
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
      qty: bid.qty,
      face: bid.face,
      wildActive: wildActive,
      actual: actual,
      bidHeld: bidHeld,
      loserIdx: loserIdx,
    };

    if (state.mode === "1p") {
      if (loserIdx === 1) {
        setComReaction("shock", L().comLoseLine);
        AudioMgr.playWin();
      } else {
        setComReaction("smirk", L().comWinLine);
        AudioMgr.playLoser();
      }
    } else {
      AudioMgr.playLoser();
    }

    renderGameUI();
    renderRevealOverlay(state.lastReveal);
    el.revealOverlay.hidden = false;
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
  }

  // --- Wire Events ---
  function bindPeekButton(btn) {
    var startPeek = function (e) {
      if (state.isShaking || state.phase === "com_think") return;
      e.preventDefault();
      setPeeking(true);
    };
    var endPeek = function () {
      if (state.isPeeking) setPeeking(false);
    };
    btn.addEventListener("pointerdown", startPeek);
    btn.addEventListener("pointerup", endPeek);
    btn.addEventListener("pointerleave", endPeek);
    btn.addEventListener("pointercancel", endPeek);
    btn.addEventListener("blur", endPeek);
    btn.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPeeking(true); }
    });
    btn.addEventListener("keyup", function (e) {
      if (e.key === " " || e.key === "Enter") setPeeking(false);
    });
  }

  bindPeekButton(el.btnPeek);
  bindPeekButton(el.btnMpPeek);

  el.btnHome.addEventListener("click", function () {
    AudioMgr.playClick();
    clearTimeout(state.comTimer);
    setPeeking(false);
    state.view = "cover";
    state.phase = "idle";
    el.revealOverlay.hidden = true;
    el.handoffOverlay.hidden = true;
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
    if (!el.resetConfirm.open) el.resetConfirm.showModal();
  });

  el.resetNo.addEventListener("click", function () {
    AudioMgr.playClick();
    el.resetConfirm.close();
  });

  el.resetYes.addEventListener("click", function () {
    AudioMgr.playClick();
    el.resetConfirm.close();
    startFreshRound();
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
    startMode("1p");
  });

  el.btnModeMp.addEventListener("click", function () {
    AudioMgr.playClick();
    if (!el.mpDialog.open) el.mpDialog.showModal();
  });

  el.mpCountGrid.addEventListener("click", function (e) {
    var btn = e.target.closest(".mp-num-btn");
    if (!btn) return;
    AudioMgr.playClick();
    state.mpCount = Number(btn.getAttribute("data-count")) || 2;
    var all = el.mpCountGrid.querySelectorAll(".mp-num-btn");
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle("active", Number(all[i].getAttribute("data-count")) === state.mpCount);
    }
  });

  el.mpCancel.addEventListener("click", function () {
    AudioMgr.playClick();
    el.mpDialog.close();
  });

  el.mpStart.addEventListener("click", function () {
    AudioMgr.playClick();
    el.mpDialog.close();
    startMode("mp", state.mpCount);
  });

  // Gameplay buttons
  el.btnRoll.addEventListener("click", handleRoll);
  el.btnMpNext.addEventListener("click", handleMpNextAfterRoll);

  el.btnQtyMinus.addEventListener("click", function () {
    AudioMgr.playClick();
    var minQ = state.currentBid ? state.currentBid.qty : 2;
    state.pickerQty = Math.max(minQ, state.pickerQty - 1);
    renderPickerUI();
  });

  el.btnQtyPlus.addEventListener("click", function () {
    AudioMgr.playClick();
    state.pickerQty = Math.min(totalDiceCount(), state.pickerQty + 1);
    renderPickerUI();
  });

  el.faceGrid.addEventListener("click", function (e) {
    var btn = e.target.closest(".face-btn");
    if (!btn) return;
    AudioMgr.playClick();
    state.pickerFace = Number(btn.getAttribute("data-face")) || 2;
    renderPickerUI();
  });

  el.btnBid.addEventListener("click", function () {
    if (state.phase !== "bid") return;
    submitBid(state.pickerQty, state.pickerFace);
  });

  el.btnOpen.addEventListener("click", function () {
    if (state.phase !== "bid" || !state.currentBid) return;
    resolveOpen(state.turnIdx);
  });

  el.btnNextRound.addEventListener("click", function () {
    AudioMgr.playClick();
    startFreshRound();
  });

  el.btnRevealNext.addEventListener("click", function () {
    AudioMgr.playClick();
    startFreshRound();
  });

  el.btnHandoffReady.addEventListener("click", function () {
    AudioMgr.playClick();
    if (typeof state.handoffCallback === "function") {
      var fn = state.handoffCallback;
      state.handoffCallback = null;
      fn();
    }
  });

  // Initialize
  state.lang = detectInitialLang();
  applyLocale();
})();
