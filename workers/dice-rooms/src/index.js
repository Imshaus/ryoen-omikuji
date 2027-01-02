import { DurableObject } from "cloudflare:workers";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DICE_PER_PLAYER = 6;
const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity expiry

function isAllowedOrigin(origin) {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    if (u.hostname === "ryoen-games.pages.dev" || u.hostname.endsWith(".ryoen-games.pages.dev")) return true;
    if (u.hostname === "ryoenlove-games.pages.dev" || u.hostname.endsWith(".ryoenlove-games.pages.dev")) return true;
    if (u.hostname === "127.0.0.1" || u.hostname === "localhost") return true;
  } catch (_) {}
  return false;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const h = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (isAllowedOrigin(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
  }
  return h;
}

function jsonResponse(data, status, request) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
    },
  });
}

function randomCode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function sanitizeName(raw) {
  const s = String(raw || "").trim().replace(/[\r\n\t]+/g, " ").slice(0, 16);
  return s || "Player";
}

function sanitizeToken(raw) {
  const s = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return s || crypto.randomUUID().replace(/-/g, "");
}

function rollSixDice() {
  const arr = [];
  const buf = new Uint8Array(12);
  crypto.getRandomValues(buf);
  let idx = 0;
  while (arr.length < DICE_PER_PLAYER) {
    if (idx >= buf.length) {
      crypto.getRandomValues(buf);
      idx = 0;
    }
    const v = buf[idx++];
    if (v < 252) arr.push((v % 6) + 1);
  }
  arr.sort((a, b) => a - b);
  return arr;
}

function isBidStrictlyHigher(qty, face, cur, totalDice) {
  if (!Number.isInteger(qty) || !Number.isInteger(face)) return false;
  if (face < 1 || face > 6 || qty > totalDice) return false;
  if (!cur) return qty >= 2;
  if (qty > cur.qty) return true;
  if (qty === cur.qty && face > cur.face) return true;
  return false;
}

function countMatching(dice, face, wildActive) {
  let c = 0;
  for (let i = 0; i < dice.length; i++) {
    if (dice[i] === face || (wildActive && face !== 1 && dice[i] === 1)) c++;
  }
  return c;
}

export class DiceRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS room_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)"
    );
  }

  loadState() {
    const row = this.ctx.storage.sql
      .exec("SELECT v FROM room_kv WHERE k = 'state'")
      .toArray()[0];
    if (!row) return null;
    try {
      return JSON.parse(row.v);
    } catch (_) {
      return null;
    }
  }

  saveState(st) {
    st.updatedAt = Date.now();
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_kv (k, v) VALUES ('state', ?)",
      JSON.stringify(st)
    );
    this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  clearState() {
    this.ctx.storage.sql.exec("DELETE FROM room_kv WHERE k = 'state'");
  }

  async alarm() {
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      try {
        ws.send(JSON.stringify({ type: "room_closed", reason: "expired" }));
        ws.close(1000, "Room expired");
      } catch (_) {}
    }
    this.clearState();
  }

  ensureHost(st) {
    if (!st.players.length) {
      st.hostToken = null;
      return;
    }
    const current = st.players.find((p) => p.token === st.hostToken);
    if (current && current.connected) return;
    const nextConnected = st.players.find((p) => p.connected);
    if (nextConnected) {
      st.hostToken = nextConnected.token;
    } else if (!current) {
      st.hostToken = st.players[0].token;
    }
  }

  buildPayloadFor(st, token, extra) {
    const meIdx = st.players.findIndex((p) => p.token === token);
    const me = meIdx >= 0 ? st.players[meIdx] : null;
    const room = {
      code: st.code,
      phase: st.phase,
      round: st.round,
      hostToken: st.hostToken,
      turnIdx: st.turnIdx,
      wildActive: st.wildActive,
      currentBid: st.currentBid,
      lastReveal: st.phase === "reveal" ? st.lastReveal : null,
      myToken: token,
      myIdx: meIdx,
      isHost: Boolean(token && st.hostToken === token),
      myDice: me && (st.phase === "playing" || st.phase === "reveal") ? me.dice : [],
      players: st.players.map((p, idx) => ({
        token: p.token,
        name: p.name,
        connected: Boolean(p.connected),
        isHost: p.token === st.hostToken,
        isTurn: st.phase === "playing" && idx === st.turnIdx,
        peeking: Boolean(p.peeking),
        diceCount: DICE_PER_PLAYER,
      })),
    };
    return JSON.stringify({ type: "state", room, ...(extra || {}) });
  }

  broadcastState(st, extra) {
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      try {
        const att = ws.deserializeAttachment() || {};
        ws.send(this.buildPayloadFor(st, att.token || "", extra));
      } catch (_) {}
    }
  }

  sendError(ws, code, message) {
    try {
      ws.send(JSON.stringify({ type: "error", code, message }));
    } catch (_) {}
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/init" && request.method === "POST") {
      const existing = this.loadState();
      if (existing && existing.players && existing.players.length > 0 && Date.now() - existing.updatedAt < ROOM_TTL_MS) {
        return new Response(JSON.stringify({ ok: false, error: "room_exists" }), { status: 409 });
      }
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || "").toUpperCase();
      const token = sanitizeToken(body.token);
      const name = sanitizeName(body.name);
      const st = {
        code,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        phase: "lobby",
        round: 0,
        hostToken: token,
        starterIdx: 0,
        turnIdx: 0,
        wildActive: true,
        currentBid: null,
        lastReveal: null,
        players: [{ token, name, connected: false, dice: [] }],
      };
      this.saveState(st);
      return new Response(JSON.stringify({ ok: true, code, token }), { status: 201 });
    }

    if (url.pathname === "/status" && request.method === "GET") {
      const st = this.loadState();
      if (!st || !st.players || st.players.length === 0) {
        return new Response(JSON.stringify({ ok: true, exists: false }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          exists: true,
          code: st.code,
          phase: st.phase,
          playerCount: st.players.length,
          maxPlayers: MAX_PLAYERS,
        }),
        { status: 200 }
      );
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket upgrade", { status: 426 });
      }
      const code = String(url.searchParams.get("code") || "").toUpperCase();
      const token = sanitizeToken(url.searchParams.get("token"));
      const name = sanitizeName(url.searchParams.get("name"));

      const st = this.loadState();
      if (!st || !st.players || st.players.length === 0) {
        return new Response(JSON.stringify({ ok: false, error: "room_not_found" }), { status: 404 });
      }

      let player = st.players.find((p) => p.token === token);
      if (player) {
        player.connected = true;
        if (st.phase === "lobby" && url.searchParams.get("name")) {
          player.name = name;
        }
      } else {
        if (st.phase !== "lobby") {
          return new Response(JSON.stringify({ ok: false, error: "room_in_progress" }), { status: 409 });
        }
        if (st.players.length >= MAX_PLAYERS) {
          return new Response(JSON.stringify({ ok: false, error: "room_full" }), { status: 409 });
        }
        player = { token, name, connected: true, dice: [] };
        st.players.push(player);
      }

      this.ensureHost(st);

      // Close any stale socket for the same token before accepting the new one
      for (const oldWs of this.ctx.getWebSockets(token)) {
        try {
          oldWs.close(1000, "Replaced by new connection");
        } catch (_) {}
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server, [token]);
      server.serializeAttachment({ token, code: st.code || code });

      this.saveState(st);
      this.broadcastState(st);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment() || {};
    const token = att.token;
    if (!token) return;

    let msg;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch (_) {
      return;
    }

    if (msg.type === "ping") {
      try { ws.send(JSON.stringify({ type: "pong" })); } catch (_) {}
      return;
    }

    const st = this.loadState();
    if (!st) {
      this.sendError(ws, "room_not_found", "Room not found");
      return;
    }

    const pIdx = st.players.findIndex((p) => p.token === token);
    if (pIdx < 0) {
      this.sendError(ws, "not_in_room", "Not in room");
      return;
    }

    if (msg.type === "set_name" && st.phase === "lobby") {
      st.players[pIdx].name = sanitizeName(msg.name);
      this.saveState(st);
      this.broadcastState(st);
      return;
    }

    if (msg.type === "start_game") {
      if (st.hostToken !== token) {
        this.sendError(ws, "not_host", "Only host can start");
        return;
      }
      if (st.phase !== "lobby") return;
      if (st.players.length < MIN_PLAYERS) {
        this.sendError(ws, "need_more_players", "Need at least 2 players");
        return;
      }
      for (const p of st.players) {
        p.dice = rollSixDice();
        p.peeking = false;
      }
      st.phase = "playing";
      st.round = 1;
      st.wildActive = true;
      st.currentBid = null;
      st.lastReveal = null;
      st.starterIdx = 0;
      st.turnIdx = 0;
      this.saveState(st);
      this.broadcastState(st, { event: "round_started" });
      return;
    }

    if (msg.type === "peek") {
      if (st.phase !== "playing") return;
      const nextPeek = Boolean(msg.peeking);
      const p = st.players[pIdx];
      if (Boolean(p.peeking) === nextPeek) return;
      p.peeking = nextPeek;
      this.saveState(st);
      this.broadcastState(st, { event: "peek_changed" });
      return;
    }

    if (msg.type === "bid") {
      if (st.phase !== "playing") return;
      if (st.turnIdx !== pIdx) {
        this.sendError(ws, "not_your_turn", "Not your turn");
        return;
      }
      const qty = Number(msg.qty);
      const face = Number(msg.face);
      const totalDice = st.players.length * DICE_PER_PLAYER;
      if (!isBidStrictlyHigher(qty, face, st.currentBid, totalDice)) {
        this.sendError(ws, "invalid_bid", "Bid must be strictly higher");
        return;
      }
      if (face === 1) st.wildActive = false;
      const p = st.players[pIdx];
      p.peeking = false;
      st.currentBid = {
        qty,
        face,
        byToken: p.token,
        byName: p.name,
        byIdx: pIdx,
      };
      st.turnIdx = (st.turnIdx + 1) % st.players.length;
      this.saveState(st);
      this.broadcastState(st, { event: "bid_placed" });
      return;
    }

    if (msg.type === "call_open") {
      if (st.phase !== "playing" || !st.currentBid) return;
      if (st.turnIdx !== pIdx) {
        this.sendError(ws, "not_your_turn", "Not your turn");
        return;
      }
      const bid = st.currentBid;
      let actual = 0;
      for (const p of st.players) {
        p.peeking = false;
        actual += countMatching(p.dice, bid.face, st.wildActive);
      }
      const bidderWins = actual >= bid.qty;
      const loserIdx = bidderWins ? pIdx : bid.byIdx;
      const caller = st.players[pIdx];
      const loser = st.players[loserIdx];

      st.phase = "reveal";
      st.starterIdx = loserIdx;
      st.lastReveal = {
        callerToken: caller.token,
        callerName: caller.name,
        bidderToken: bid.byToken,
        bidderName: bid.byName,
        bid: { qty: bid.qty, face: bid.face },
        actual,
        wildActive: st.wildActive,
        bidderWins,
        loserToken: loser.token,
        loserName: loser.name,
        loserIdx,
        cups: st.players.map((p) => ({
          token: p.token,
          name: p.name,
          dice: p.dice,
        })),
      };
      this.saveState(st);
      this.broadcastState(st, { event: "opened" });
      return;
    }

    if (msg.type === "next_round") {
      if (st.hostToken !== token) {
        this.sendError(ws, "not_host", "Only host can start next round");
        return;
      }
      if (st.phase !== "reveal") return;
      if (st.players.length < MIN_PLAYERS) {
        this.sendError(ws, "need_more_players", "Need at least 2 players");
        return;
      }
      for (const p of st.players) {
        p.dice = rollSixDice();
        p.peeking = false;
      }
      st.phase = "playing";
      st.round += 1;
      st.wildActive = true;
      st.currentBid = null;
      st.lastReveal = null;
      st.turnIdx = st.starterIdx % st.players.length;
      this.saveState(st);
      this.broadcastState(st, { event: "round_started" });
      return;
    }

    if (msg.type === "leave_room") {
      if (st.phase === "lobby") {
        st.players.splice(pIdx, 1);
      } else {
        st.players[pIdx].connected = false;
        st.players[pIdx].peeking = false;
      }
      if (st.players.length === 0) {
        this.clearState();
      } else {
        this.ensureHost(st);
        this.saveState(st);
        this.broadcastState(st);
      }
      try { ws.close(1000, "Left room"); } catch (_) {}
      return;
    }
  }

  async webSocketClose(ws) {
    this.handleDisconnect(ws);
  }

  async webSocketError(ws) {
    this.handleDisconnect(ws);
  }

  handleDisconnect(ws) {
    const att = ws.deserializeAttachment() || {};
    const token = att.token;
    if (!token) return;
    // Check if another active socket for the same token is still open
    const remaining = this.ctx.getWebSockets(token).filter((s) => s !== ws);
    if (remaining.length > 0) return;

    const st = this.loadState();
    if (!st) return;
    const player = st.players.find((p) => p.token === token);
    if (!player) return;
    player.connected = false;
    player.peeking = false;
    this.ensureHost(st);
    this.saveState(st);
    this.broadcastState(st);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);

    if (url.pathname === "/health" || url.pathname === "/") {
      return jsonResponse({ ok: true, service: "ryoen-dice-rooms" }, 200, request);
    }

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const token = sanitizeToken(body.token);
      const name = sanitizeName(body.name);

      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode();
        const stub = env.DICE_ROOM.get(env.DICE_ROOM.idFromName(code));
        const initRes = await stub.fetch("https://do/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, token, name }),
        });
        if (initRes.status === 201) {
          return jsonResponse({ ok: true, code, token }, 201, request);
        }
      }
      return jsonResponse({ ok: false, error: "code_generation_failed" }, 503, request);
    }

    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4})$/);
    if (roomMatch && request.method === "GET") {
      const code = roomMatch[1].toUpperCase();
      const stub = env.DICE_ROOM.get(env.DICE_ROOM.idFromName(code));
      const stRes = await stub.fetch("https://do/status");
      const data = await stRes.json();
      return jsonResponse(data, 200, request);
    }

    const wsMatch = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4})$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      const stub = env.DICE_ROOM.get(env.DICE_ROOM.idFromName(code));
      const doUrl = new URL("https://do/ws");
      doUrl.searchParams.set("code", code);
      if (url.searchParams.get("token")) doUrl.searchParams.set("token", url.searchParams.get("token"));
      if (url.searchParams.get("name")) doUrl.searchParams.set("name", url.searchParams.get("name"));
      return stub.fetch(new Request(doUrl.toString(), request));
    }

    return jsonResponse({ ok: false, error: "not_found" }, 404, request);
  },
};
