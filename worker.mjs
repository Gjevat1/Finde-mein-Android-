// Finde mein Android · Server V007 (Benutzerkonten, Kopplung, Lebenszeichen)
// Bindings: DB (D1). Optionales Secret: REGISTER_CODE (Einladungscode für neue Konten)
const ALLOWED_ORIGIN = "https://gjevat1.github.io";
const CODE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Cloudflare Workers erlaubt höchstens 100000. Im kostenlosen Tarif (10 ms CPU) sind 50000 sicherer machbar.
// Mit Workers Paid kann man das Secret/die Variable PBKDF2_ITERATIONS auf 100000 setzen (gilt für neue Passwörter).
const DEFAULT_ITERATIONS = 50000;
const MIN_PASSWORD = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const enc = new TextEncoder();

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders() }
  });
}

function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
  return new Uint8Array(hex.match(/../g).map(h => parseInt(h, 16)));
}
async function sha256(text) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
function iterationsFor(env) {
  const n = parseInt(env.PBKDF2_ITERATIONS, 10);
  return Number.isFinite(n) ? Math.min(100000, Math.max(10000, n)) : DEFAULT_ITERATIONS;
}
async function pbkdf2Hex(password, saltHex, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return toHex(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations, hash: "SHA-256" }, key, 256));
}
// Gespeichertes Format: pbkdf2-sha256$<Durchläufe>$<Hash>
async function makePasswordRecord(password, saltHex, iterations) {
  return "pbkdf2-sha256$" + iterations + "$" + await pbkdf2Hex(password, saltHex, iterations);
}
async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}
function randomHex(bytes) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}
function randomCode() {
  const max = 4294000000 - (4294000000 % 1000000);
  const arr = new Uint32Array(1);
  do { crypto.getRandomValues(arr); } while (arr[0] >= max);
  return String(arr[0] % 1000000).padStart(6, "0");
}
function bearer(request) {
  const header = request.headers.get("Authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}
async function readBody(request) {
  try { return await request.json(); } catch { return null; }
}

// Begrenzung: höchstens `limit` Zählungen je Schlüssel pro Zeitfenster
async function isLimited(env, key, limit, windowMs) {
  const row = await env.DB.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").bind(key).first();
  return !!row && Date.now() - row.window_start <= windowMs && row.count >= limit;
}
async function countHit(env, key, windowMs) {
  const now = Date.now();
  const row = await env.DB.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").bind(key).first();
  if (!row || now - row.window_start > windowMs) {
    await env.DB.prepare("INSERT OR REPLACE INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)").bind(key, now).run();
  } else {
    await env.DB.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
  }
}

async function createSession(env, userId) {
  const token = randomHex(32);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, now + SESSION_TTL_MS)
  ]);
  return token;
}

async function authUser(env, request) {
  const token = bearer(request);
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await env.DB.prepare(
    "SELECT users.id AS id, users.email AS email, sessions.expires_at AS expires_at FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ?"
  ).bind(await sha256(token)).first();
  if (!row || row.expires_at < Date.now()) return null;
  return { id: row.id, email: row.email, tokenHash: await sha256(token) };
}

async function checkPassword(user, password) {
  const parts = String(user.pw_hash).split("$");
  if (parts.length !== 3 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = parseInt(parts[1], 10);
  if (!(iterations >= 10000 && iterations <= 100000)) return false;
  return (await pbkdf2Hex(password, user.pw_salt, iterations)) === parts[2];
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders() });
    if (!env.DB) return json({ error: "Server nicht fertig eingerichtet." }, 500);

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const ip = request.headers.get("CF-Connecting-IP") || "unbekannt";
    const HOUR = 60 * 60 * 1000;
    const TEN_MIN = 10 * 60 * 1000;

    try {
      if (request.method === "GET" && path === "/api/health") return json({ ok: true, version: 7 });

      // ---------- Konto: Registrieren ----------
      if (request.method === "POST" && path === "/api/register") {
        if (await isLimited(env, "reg:" + ip, 5, HOUR)) return json({ error: "Zu viele Versuche. Bitte später erneut." }, 429);
        await countHit(env, "reg:" + ip, HOUR);
        const body = await readBody(request);
        const email = String(body?.email || "").trim().toLowerCase();
        const password = String(body?.password || "");
        if (!EMAIL_RE.test(email)) return json({ error: "Bitte eine gültige E-Mail-Adresse eingeben." }, 400);
        if (password.length < MIN_PASSWORD || password.length > 200) return json({ error: "Das Passwort braucht mindestens " + MIN_PASSWORD + " Zeichen." }, 400);
        if (env.REGISTER_CODE && !(await safeEqual(String(body?.inviteCode || ""), env.REGISTER_CODE))) {
          return json({ error: "Einladungscode falsch." }, 403);
        }
        const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
        if (exists) return json({ error: "Diese E-Mail-Adresse ist schon registriert." }, 409);
        const id = crypto.randomUUID();
        const salt = randomHex(16);
        await env.DB.prepare("INSERT INTO users (id, email, pw_salt, pw_hash, created_at) VALUES (?, ?, ?, ?, ?)")
          .bind(id, email, salt, await makePasswordRecord(password, salt, iterationsFor(env)), Date.now()).run();
        return json({ ok: true, token: await createSession(env, id), email });
      }

      // ---------- Konto: Anmelden ----------
      if (request.method === "POST" && path === "/api/login") {
        const body = await readBody(request);
        const email = String(body?.email || "").trim().toLowerCase().slice(0, 254);
        const password = String(body?.password || "").slice(0, 200);
        const keyA = "login:" + ip;
        const keyB = "login:" + ip + ":" + email;
        if (await isLimited(env, keyA, 30, 15 * 60 * 1000) || await isLimited(env, keyB, 8, 15 * 60 * 1000)) {
          return json({ error: "Zu viele Versuche. Bitte in 15 Minuten erneut." }, 429);
        }
        const user = await env.DB.prepare("SELECT id, pw_salt, pw_hash FROM users WHERE email = ?").bind(email).first();
        // Auch bei unbekannter E-Mail rechnen, damit die Antwortzeit nichts verrät
        const ok = user ? await checkPassword(user, password) : (await pbkdf2Hex(password, "00".repeat(16), iterationsFor(env)), false);
        if (!ok) {
          await countHit(env, keyA, 15 * 60 * 1000);
          await countHit(env, keyB, 15 * 60 * 1000);
          return json({ error: "E-Mail oder Passwort falsch." }, 401);
        }
        return json({ ok: true, token: await createSession(env, user.id), email });
      }

      // ---------- Gerät: Kopplung abschließen ----------
      if (request.method === "POST" && path === "/api/pair/complete") {
        if (await isLimited(env, "pair:" + ip, 10, TEN_MIN) || await isLimited(env, "pair:global", 300, TEN_MIN)) {
          return json({ error: "Zu viele Versuche. Bitte später erneut." }, 429);
        }
        const body = await readBody(request);
        const code = String(body?.code || "").trim();
        const deviceId = String(body?.deviceId || "").trim().toLowerCase();
        const model = String(body?.model || "").trim().slice(0, 60);
        if (!/^[0-9]{6}$/.test(code) || !UUID_RE.test(deviceId)) return json({ error: "Ungültige Angaben." }, 400);

        const codeHash = await sha256(code);
        const row = await env.DB.prepare("SELECT name, user_id, expires_at FROM pairing_codes WHERE code_hash = ?").bind(codeHash).first();
        if (!row || row.expires_at < Date.now() || !row.user_id) {
          await countHit(env, "pair:" + ip, TEN_MIN);
          await countHit(env, "pair:global", TEN_MIN);
          return json({ error: "Code falsch oder abgelaufen." }, 400);
        }
        const existing = await env.DB.prepare("SELECT user_id FROM devices WHERE id = ?").bind(deviceId).first();
        if (existing && existing.user_id !== row.user_id) {
          return json({ error: "Dieses Gerät gehört schon zu einem anderen Konto." }, 409);
        }
        const token = randomHex(32);
        const now = Date.now();
        await env.DB.batch([
          env.DB.prepare("DELETE FROM pairing_codes WHERE code_hash = ?").bind(codeHash),
          env.DB.prepare("INSERT OR REPLACE INTO devices (id, name, model, token_hash, created_at, last_seen, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(deviceId, row.name, model, await sha256(token), now, now, row.user_id)
        ]);
        return json({ ok: true, token, name: row.name });
      }

      // ---------- Gerät: Lebenszeichen ----------
      if (request.method === "POST" && path === "/api/heartbeat") {
        const token = bearer(request);
        if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "Nicht erlaubt." }, 401);
        const res = await env.DB.prepare("UPDATE devices SET last_seen = ? WHERE token_hash = ?").bind(Date.now(), await sha256(token)).run();
        if (!res.meta.changes) return json({ error: "Nicht erlaubt." }, 401);
        return json({ ok: true, now: Date.now() });
      }

      // ---------- Ab hier: angemeldeter Benutzer ----------
      const isUserRoute = path === "/api/devices" || path === "/api/pair/start" || path === "/api/logout" ||
        path === "/api/account/delete" || path === "/api/me" || path.startsWith("/api/devices/");
      if (isUserRoute) {
        const user = await authUser(env, request);
        if (!user) return json({ error: "Bitte anmelden." }, 401);

        if (request.method === "GET" && path === "/api/me") return json({ ok: true, email: user.email });

        if (request.method === "POST" && path === "/api/logout") {
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(user.tokenHash).run();
          return json({ ok: true });
        }

        if (request.method === "GET" && path === "/api/devices") {
          const { results } = await env.DB.prepare(
            "SELECT id, name, model, created_at, last_seen FROM devices WHERE user_id = ? ORDER BY created_at").bind(user.id).all();
          return json({ ok: true, now: Date.now(), email: user.email, devices: results });
        }

        if (request.method === "POST" && path === "/api/pair/start") {
          const body = await readBody(request);
          const name = String(body?.name || "").trim().slice(0, 40);
          if (!name) return json({ error: "Name fehlt." }, 400);
          await env.DB.prepare("DELETE FROM pairing_codes WHERE expires_at < ? OR user_id = ?").bind(Date.now(), user.id).run();
          for (let attempt = 0; attempt < 5; attempt++) {
            const code = randomCode();
            try {
              await env.DB.prepare("INSERT INTO pairing_codes (code_hash, name, expires_at, user_id) VALUES (?, ?, ?, ?)")
                .bind(await sha256(code), name, Date.now() + CODE_TTL_MS, user.id).run();
              return json({ ok: true, code, expiresInSeconds: CODE_TTL_MS / 1000 });
            } catch { /* Code schon vergeben: neuen versuchen */ }
          }
          return json({ error: "Bitte noch einmal versuchen." }, 503);
        }

        if (request.method === "DELETE" && path.startsWith("/api/devices/")) {
          const id = decodeURIComponent(path.slice("/api/devices/".length)).toLowerCase();
          if (!UUID_RE.test(id)) return json({ error: "Ungültige Kennung." }, 400);
          await env.DB.prepare("DELETE FROM devices WHERE id = ? AND user_id = ?").bind(id, user.id).run();
          return json({ ok: true });
        }

        if (request.method === "POST" && path === "/api/account/delete") {
          if (await isLimited(env, "del:" + user.id, 5, HOUR)) return json({ error: "Zu viele Versuche." }, 429);
          const body = await readBody(request);
          const record = await env.DB.prepare("SELECT pw_salt, pw_hash FROM users WHERE id = ?").bind(user.id).first();
          if (!record || !(await checkPassword(record, String(body?.password || "").slice(0, 200)))) {
            await countHit(env, "del:" + user.id, HOUR);
            return json({ error: "Passwort falsch." }, 403);
          }
          await env.DB.batch([
            env.DB.prepare("DELETE FROM devices WHERE user_id = ?").bind(user.id),
            env.DB.prepare("DELETE FROM pairing_codes WHERE user_id = ?").bind(user.id),
            env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
            env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id)
          ]);
          return json({ ok: true });
        }
      }

      return json({ error: "Nicht gefunden." }, 404);
    } catch (err) {
      return json({ error: "Serverfehler." }, 500);
    }
  }
};
