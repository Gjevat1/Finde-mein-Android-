const STORAGE_KEY = "finde-mein-android-v001-devices"; // Schlüssel bleibt gleich, damit vorhandene Einträge erhalten bleiben
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = document.getElementById("deviceList");
const dialog = document.getElementById("deviceDialog");
const form = document.getElementById("deviceForm");
const toolMessage = document.getElementById("toolMessage");
const idInput = document.getElementById("deviceId");
const idError = document.getElementById("idError");
const noteInput = document.getElementById("deviceNote");
const dialogTitle = document.getElementById("dialogTitle");
const saveButton = document.getElementById("saveButton");
const THEME_KEY = "finde-mein-android-theme";
const PIN_KEY = "finde-mein-android-pin";
let editingId = null;

function loadDevices() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveDevices(devices) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
    return true;
  } catch {
    showMessage("Speichern nicht möglich (Browser-Speicher gesperrt oder voll).");
    return false;
  }
}

function showMessage(text) {
  toolMessage.textContent = text;
}

function newId() {
  return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
}

const SERVER_URL = "https://gentle-base-8028.gjevat.workers.dev";
const TOKEN_KEY = "finde-mein-android-session";
const SKIP_KEY = "finde-mein-android-skip-auth";
const ONLINE_MS = 35 * 60 * 1000;
let serverDevices = [];
let serverNow = Date.now();
let serverState = "none"; // none | ok | auth | error
let accountEmail = "";

function getToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}
function setToken(token, remember) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    if (remember) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}
function clearToken() {
  try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch {}
  accountEmail = "";
}

async function api(method, path, body, opts = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(SERVER_URL + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error(data.error || ("Fehler " + res.status));
    err.status = res.status;
    if (res.status === 401 && !opts.noAuthRedirect) {
      clearToken();
      serverState = "auth";
      serverDevices = [];
      renderDevices();
      showAuth("Bitte melde dich an.");
    }
    throw err;
  }
  return data;
}

async function refreshServer() {
  if (!getToken()) {
    serverState = "none";
    serverDevices = [];
  } else {
    try {
      const data = await api("GET", "/api/devices");
      serverDevices = data.devices || [];
      serverNow = data.now || Date.now();
      accountEmail = data.email || accountEmail;
      serverState = "ok";
    } catch (err) {
      if (err.status !== 401) serverState = "error";
    }
  }
  renderDevices();
}

function ageText(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return min + " Min.";
  const h = Math.round(min / 60);
  if (h < 24) return h + " Std.";
  return Math.round(h / 24) + " Tg.";
}

function statusOf(server) {
  if (!server) return { text: "Nicht verbunden", online: false };
  if (!server.last_seen) return { text: "Noch nie gesehen", online: false };
  const age = serverNow - server.last_seen;
  if (age < ONLINE_MS) return { text: "Verbunden", online: true };
  return { text: "Zuletzt gesehen vor " + ageText(age), online: false };
}

function mergedList() {
  const local = loadDevices();
  const used = new Set();
  const out = [];
  local.forEach((d) => {
    const server = d.deviceId ? serverDevices.find(s => s.id === d.deviceId) : null;
    if (server) used.add(server.id);
    out.push({ local: d, server: server || null });
  });
  serverDevices.forEach((s) => {
    if (!used.has(s.id)) out.push({ local: null, server: s });
  });
  return out;
}

async function removeItem(item) {
  const text = item.server ? "Gerät entfernen und die Kopplung am Server lösen?" : "Diesen lokalen Geräteeintrag entfernen?";
  if (!confirm(text)) return;
  if (item.server) {
    try { await api("DELETE", "/api/devices/" + encodeURIComponent(item.server.id)); }
    catch (err) { showMessage("Server: " + err.message); return; }
  }
  if (item.local) saveDevices(loadDevices().filter(x => x.id !== item.local.id));
  await refreshServer();
}

function renderDevices() {
  const items = mergedList();
  const online = items.filter(i => statusOf(i.server).online).length;
  document.getElementById("deviceCount").textContent = String(items.length);
  document.getElementById("onlineCount").textContent = String(online);

  if (!items.length) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">▣</div><strong>Noch keine Geräte vorhanden</strong><p>Koppel dein erstes Android-Gerät mit einem Code oder lege einen Eintrag von Hand an.</p><button class="text-button" id="emptyAdd" type="button">Gerät koppeln →</button></div>';
    document.getElementById("emptyAdd").addEventListener("click", openPair);
    return;
  }

  list.replaceChildren();
  items.forEach((item) => {
    const device = item.local;
    const server = item.server;
    const row = document.createElement("article");
    row.className = "device-row";
    const symbol = document.createElement("div");
    symbol.className = "device-symbol";
    symbol.textContent = "▣";
    const info = document.createElement("div");
    info.className = "device-info";
    const name = document.createElement("strong");
    name.textContent = (device && device.name) || server.name;
    const model = document.createElement("small");
    model.textContent = (device && device.model) || (server && server.model) || (server ? "Android-Gerät · gekoppelt" : "Android-Gerät · Noch nicht gekoppelt");
    info.append(name, model);
    if (device && device.note) {
      const note = document.createElement("small");
      note.className = "device-note";
      note.textContent = device.note;
      info.append(note);
    }
    const idValue = (device && device.deviceId) || (server && server.id);
    if (idValue) {
      const did = document.createElement("small");
      did.className = "device-id";
      did.textContent = "Kennung: " + idValue;
      info.append(did);
    }
    const st = statusOf(server);
    const status = document.createElement("span");
    status.className = "device-status" + (st.online ? " online" : "");
    status.textContent = st.text;
    row.append(symbol, info, status);
    if (device) {
      const edit = document.createElement("button");
      edit.className = "edit-device";
      edit.type = "button";
      edit.textContent = "✎";
      edit.setAttribute("aria-label", device.name + " bearbeiten");
      edit.addEventListener("click", () => openDialog(device));
      row.append(edit);
    }
    const remove = document.createElement("button");
    remove.className = "remove-device";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", name.textContent + " entfernen");
    remove.addEventListener("click", () => removeItem(item));
    row.append(remove);
    list.append(row);
  });
}

function openDialog(device) {
  const editing = device && device.id;
  form.reset();
  editingId = editing ? device.id : null;
  dialogTitle.textContent = editing ? "Gerät bearbeiten" : "Gerät hinzufügen";
  saveButton.textContent = editing ? "Änderungen speichern" : "Gerät speichern";
  if (editing) {
    document.getElementById("deviceName").value = device.name || "";
    document.getElementById("deviceModel").value = device.model || "";
    noteInput.value = device.note || "";
    idInput.value = device.deviceId || "";
  }
  idInput.classList.remove("invalid");
  idError.textContent = "Die Kennung muss wie eine UUID aussehen (8-4-4-4-12 Zeichen).";
  idError.hidden = true;
  dialog.showModal();
  document.getElementById("deviceName").focus();
}

document.getElementById("addDevice").addEventListener("click", () => openDialog());
document.getElementById("closeDialog").addEventListener("click", () => dialog.close());
document.getElementById("cancelDialog").addEventListener("click", () => dialog.close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("deviceName").value.trim();
  const model = document.getElementById("deviceModel").value.trim();
  const deviceId = idInput.value.trim().toLowerCase();
  if (!name) return;
  if (deviceId && !UUID_RE.test(deviceId)) {
    idInput.classList.add("invalid");
    idError.hidden = false;
    idInput.focus();
    return;
  }
  const note = noteInput.value.trim();
  const devices = loadDevices();
  if (deviceId && devices.some(d => d.deviceId === deviceId && d.id !== editingId)) {
    idInput.classList.add("invalid");
    idError.textContent = "Diese Gerätekennung ist schon gespeichert.";
    idError.hidden = false;
    return;
  }
  if (editingId) {
    const target = devices.find(d => d.id === editingId);
    if (!target) { dialog.close(); renderDevices(); return; }
    Object.assign(target, { name, model, note, deviceId: deviceId || "" });
  } else {
    devices.push({ id: newId(), name, model, note, deviceId: deviceId || "", createdAt: new Date().toISOString() });
  }
  if (!saveDevices(devices)) return;
  dialog.close();
  showMessage("");
  renderDevices();
});

// ---- Export / Import ----
document.getElementById("exportDevices").addEventListener("click", () => {
  const devices = loadDevices();
  if (!devices.length) { showMessage("Es gibt noch nichts zu exportieren."); return; }
  const blob = new Blob([JSON.stringify({ app: "finde-mein-android", version: 5, devices }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "finde-mein-android-geraete.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showMessage(devices.length + " Gerät(e) exportiert.");
});

const importFile = document.getElementById("importFile");
document.getElementById("importDevices").addEventListener("click", () => importFile.click());
importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  importFile.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const incoming = Array.isArray(data) ? data : data.devices;
    if (!Array.isArray(incoming)) throw new Error("format");
    const devices = loadDevices();
    let added = 0;
    incoming.forEach((d) => {
      if (!d || typeof d.name !== "string" || !d.name.trim()) return;
      const deviceId = typeof d.deviceId === "string" && UUID_RE.test(d.deviceId) ? d.deviceId.toLowerCase() : "";
      if (deviceId && devices.some(x => x.deviceId === deviceId)) return;
      devices.push({
        id: newId(),
        name: d.name.trim().slice(0, 40),
        model: typeof d.model === "string" ? d.model.trim().slice(0, 60) : "",
        note: typeof d.note === "string" ? d.note.trim().slice(0, 300) : "",
        deviceId,
        createdAt: typeof d.createdAt === "string" ? d.createdAt : new Date().toISOString()
      });
      added++;
    });
    if (saveDevices(devices)) showMessage(added + " Gerät(e) importiert.");
    renderDevices();
  } catch {
    showMessage("Import fehlgeschlagen: Die Datei ist keine gültige Geräteliste.");
  }
});

// ---- Darstellung ----
const themeSelect = document.getElementById("themeSelect");
function applyTheme(mode) {
  const dark = mode === "dark" || (mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
function currentTheme() {
  try { return localStorage.getItem(THEME_KEY) || "auto"; } catch { return "auto"; }
}
themeSelect.addEventListener("change", () => {
  try { localStorage.setItem(THEME_KEY, themeSelect.value); } catch {}
  applyTheme(themeSelect.value);
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme(currentTheme()));

// ---- PIN-Sperre (lokal, nur Sichtschutz) ----
const lockScreen = document.getElementById("lockScreen");
const lockForm = document.getElementById("lockForm");
const lockPin = document.getElementById("lockPin");
const lockError = document.getElementById("lockError");
const settingsDialog = document.getElementById("settingsDialog");
const pinStatus = document.getElementById("pinStatus");
const enc = new TextEncoder();
let failed = 0;
let blockedUntil = 0;

function hex(buf) { return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join(""); }
async function hashPin(pin, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, key, 256));
}
function loadPin() {
  try { return JSON.parse(localStorage.getItem(PIN_KEY) || "null"); } catch { return null; }
}
function pinValid(p) { return /^[0-9]{4,8}$/.test(p); }
function lock() {
  if (!loadPin()) return;
  lockScreen.hidden = false;
  lockPin.value = "";
  lockError.textContent = "";
  setTimeout(() => lockPin.focus(), 50);
}
lockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const stored = loadPin();
  if (!stored) { lockScreen.hidden = true; return; }
  const wait = Math.ceil((blockedUntil - Date.now()) / 1000);
  if (wait > 0) { lockError.textContent = "Bitte " + wait + " Sekunden warten."; return; }
  const ok = (await hashPin(lockPin.value, stored.salt)) === stored.hash;
  if (ok) {
    failed = 0;
    lockScreen.hidden = true;
    try { sessionStorage.setItem("finde-mein-android-unlocked", "1"); } catch {}
  } else {
    failed++;
    lockPin.value = "";
    if (failed >= 5) { blockedUntil = Date.now() + 30000; failed = 0; lockError.textContent = "Zu viele Versuche. Bitte 30 Sekunden warten."; }
    else lockError.textContent = "Falsche PIN.";
  }
});
document.getElementById("openSettings").addEventListener("click", () => {
  themeSelect.value = currentTheme();
  document.getElementById("newPin").value = "";
  document.getElementById("newPin2").value = "";
  pinStatus.textContent = loadPin() ? "PIN-Sperre ist aktiv." : "Keine PIN gesetzt.";
  settingsDialog.showModal();
});
document.getElementById("closeSettings").addEventListener("click", () => settingsDialog.close());
document.getElementById("savePin").addEventListener("click", async () => {
  const p1 = document.getElementById("newPin").value;
  const p2 = document.getElementById("newPin2").value;
  if (!pinValid(p1)) { pinStatus.textContent = "Die PIN muss aus 4 bis 8 Ziffern bestehen."; return; }
  if (p1 !== p2) { pinStatus.textContent = "Die beiden PINs stimmen nicht überein."; return; }
  if (!(window.crypto && crypto.subtle)) { pinStatus.textContent = "PIN ist nur über HTTPS verfügbar."; return; }
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash: await hashPin(p1, salt) }));
    sessionStorage.setItem("finde-mein-android-unlocked", "1");
    pinStatus.textContent = "PIN gespeichert. Beim nächsten Öffnen wird sie abgefragt.";
  } catch { pinStatus.textContent = "Speichern nicht möglich."; }
  document.getElementById("newPin").value = "";
  document.getElementById("newPin2").value = "";
});
document.getElementById("removePin").addEventListener("click", () => {
  if (!loadPin()) { pinStatus.textContent = "Es ist keine PIN gesetzt."; return; }
  if (!confirm("PIN-Sperre wirklich entfernen?")) return;
  try { localStorage.removeItem(PIN_KEY); } catch {}
  pinStatus.textContent = "PIN entfernt.";
});

let unlocked = false;
try { unlocked = sessionStorage.getItem("finde-mein-android-unlocked") === "1"; } catch {}
if (!unlocked) lock();

// ---- Konto (Anmelden / Registrieren) ----
const authScreen = document.getElementById("authScreen");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authPassword2 = document.getElementById("authPassword2");
const authInvite = document.getElementById("authInvite");
const authRemember = document.getElementById("authRemember");
const authConsent = document.getElementById("authConsent");
const authConsentRow = document.getElementById("authConsentRow");
const authError = document.getElementById("authError");
const authSubmit = document.getElementById("authSubmit");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
let authMode = "login";

function setAuthMode(mode) {
  authMode = mode;
  const reg = mode === "register";
  tabLogin.classList.toggle("active", !reg);
  tabRegister.classList.toggle("active", reg);
  authPassword2.hidden = !reg;
  authInvite.hidden = !reg;
  authConsentRow.hidden = !reg;
  authPassword.autocomplete = reg ? "new-password" : "current-password";
  authSubmit.textContent = reg ? "Konto erstellen" : "Anmelden";
  authError.textContent = "";
}
function showAuth(message) {
  authScreen.hidden = false;
  authError.textContent = message || "";
  setTimeout(() => authEmail.focus(), 50);
}
tabLogin.addEventListener("click", () => setAuthMode("login"));
tabRegister.addEventListener("click", () => setAuthMode("register"));
document.getElementById("authSkip").addEventListener("click", () => {
  try { sessionStorage.setItem(SKIP_KEY, "1"); } catch {}
  authScreen.hidden = true;
});
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (authMode === "register") {
    if (password.length < 10) { authError.textContent = "Das Passwort braucht mindestens 10 Zeichen."; return; }
    if (password !== authPassword2.value) { authError.textContent = "Die beiden Passwörter stimmen nicht überein."; return; }
    if (!authConsent.checked) { authError.textContent = "Bitte bestätige die Datenschutzhinweise."; return; }
  }
  authSubmit.disabled = true;
  authError.textContent = "";
  try {
    const body = { email, password };
    if (authMode === "register") body.inviteCode = authInvite.value.trim();
    const res = await api("POST", authMode === "register" ? "/api/register" : "/api/login", body, { noAuthRedirect: true });
    setToken(res.token, authRemember.checked);
    accountEmail = res.email || email;
    authPassword.value = authPassword2.value = "";
    authScreen.hidden = true;
    await refreshServer();
  } catch (err) {
    authError.textContent = err.status ? err.message : "Server nicht erreichbar. Bitte später erneut versuchen.";
  } finally {
    authSubmit.disabled = false;
  }
});

function describeServer() {
  if (serverState === "ok") return "Mit dem Server verbunden. " + serverDevices.length + " gekoppelte(s) Gerät(e).";
  if (serverState === "error") return "Server nicht erreichbar.";
  return "Nicht angemeldet.";
}
function updateAccountInfo() {
  const info = document.getElementById("accountInfo");
  info.textContent = getToken() ? "Angemeldet als " + (accountEmail || "…") + ". " + describeServer() : "Nicht angemeldet.";
  document.getElementById("logoutBtn").hidden = !getToken();
  document.getElementById("loginBtn").hidden = !!getToken();
}
document.getElementById("openSettings").addEventListener("click", updateAccountInfo);
document.getElementById("loginBtn").addEventListener("click", () => { settingsDialog.close(); setAuthMode("login"); showAuth(); });
document.getElementById("logoutBtn").addEventListener("click", async () => {
  try { await api("POST", "/api/logout", null, { noAuthRedirect: true }); } catch {}
  clearToken();
  serverDevices = [];
  serverState = "none";
  renderDevices();
  settingsDialog.close();
  setAuthMode("login");
  showAuth();
});
document.getElementById("deleteAccount").addEventListener("click", async () => {
  const pw = document.getElementById("deletePw").value;
  const info = document.getElementById("accountInfo");
  if (!pw) { info.textContent = "Bitte das Passwort zur Bestätigung eintragen."; return; }
  if (!confirm("Konto und alle gekoppelten Geräte wirklich endgültig löschen?")) return;
  try {
    await api("POST", "/api/account/delete", { password: pw }, { noAuthRedirect: true });
    clearToken();
    serverDevices = [];
    serverState = "none";
    document.getElementById("deletePw").value = "";
    renderDevices();
    info.textContent = "Konto gelöscht.";
  } catch (err) {
    info.textContent = err.message;
  }
});

// ---- Gerät koppeln ----
const pairDialog = document.getElementById("pairDialog");
const pairName = document.getElementById("pairName");
const pairCodeBox = document.getElementById("pairCodeBox");
const pairCode = document.getElementById("pairCode");
const pairTimerEl = document.getElementById("pairTimer");
const pairStatus = document.getElementById("pairStatus");
let pairClock = null;
let pairPoll = null;
let pairKnown = new Set();
let pairExpires = 0;

function stopPair() {
  clearInterval(pairClock);
  clearInterval(pairPoll);
  pairClock = pairPoll = null;
}
function openPair() {
  stopPair();
  pairName.value = "";
  pairCodeBox.hidden = true;
  pairStatus.textContent = "Öffne die Android-App und gib dort den Code ein, den du hier erzeugst.";
  document.getElementById("startPair").disabled = false;
  pairDialog.showModal();
  pairName.focus();
}
document.getElementById("pairDevice").addEventListener("click", openPair);

// Link zur Android-App (z. B. .apk als GitHub-Release). Hier eintragen, dann erscheint der Button im Kopplungsfenster.
const APP_URL = "https://github.com/Gjevat1/Finde-mein-Android-App/releases/latest/download/Finde-mein-Android.apk";
const appLink = document.getElementById("appLink");
if (APP_URL) { appLink.href = APP_URL; appLink.hidden = false; }
document.getElementById("closePair").addEventListener("click", () => { stopPair(); pairDialog.close(); });
document.getElementById("cancelPair").addEventListener("click", () => { stopPair(); pairDialog.close(); });
pairDialog.addEventListener("close", stopPair);

document.getElementById("startPair").addEventListener("click", async () => {
  const name = pairName.value.trim();
  if (!name) { pairStatus.textContent = "Bitte einen Namen eintragen."; return; }
  if (!getToken()) { stopPair(); pairDialog.close(); setAuthMode("login"); showAuth("Bitte zuerst anmelden."); return; }
  pairStatus.textContent = "Erzeuge Code …";
  try {
    await refreshServer();
    if (serverState !== "ok") { pairStatus.textContent = describeServer(); return; }
    pairKnown = new Set(serverDevices.map(s => s.id));
    const res = await api("POST", "/api/pair/start", { name });
    pairCode.textContent = res.code.slice(0, 3) + " " + res.code.slice(3);
    pairCodeBox.hidden = false;
    pairExpires = Date.now() + res.expiresInSeconds * 1000;
    pairStatus.textContent = "Warte auf das Gerät … Gib den Code in der Android-App ein.";
    stopPair();
    pairClock = setInterval(() => {
      const left = Math.max(0, Math.round((pairExpires - Date.now()) / 1000));
      pairTimerEl.textContent = left > 0 ? "Der Code gilt noch " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " Minuten." : "Der Code ist abgelaufen. Erzeuge einen neuen.";
      if (left === 0) stopPair();
    }, 1000);
    pairPoll = setInterval(async () => {
      await refreshServer();
      const fresh = serverDevices.find(s => !pairKnown.has(s.id));
      if (fresh) {
        stopPair();
        pairCodeBox.hidden = true;
        pairStatus.textContent = "Gekoppelt: " + fresh.name + " ✓";
      }
    }, 4000);
  } catch (err) {
    if (err.status !== 401) pairStatus.textContent = "Fehler: " + err.message;
  }
});

let skipped = false;
try { skipped = sessionStorage.getItem(SKIP_KEY) === "1"; } catch {}
if (!getToken() && !skipped) showAuth();
refreshServer();
setInterval(() => { if (!document.hidden) refreshServer(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshServer(); });

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
renderDevices();
