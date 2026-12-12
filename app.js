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

function renderDevices() {
  const devices = loadDevices();
  document.getElementById("deviceCount").textContent = String(devices.length);
  document.getElementById("onlineCount").textContent = "0";

  if (!devices.length) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">▣</div><strong>Noch keine Geräte vorhanden</strong><p>Füge dein erstes eigenes Android-Gerät hinzu. Die echte Kopplung folgt in einem späteren Schritt.</p><button class="text-button" id="emptyAdd" type="button">Erstes Gerät hinzufügen →</button></div>';
    document.getElementById("emptyAdd").addEventListener("click", () => openDialog());
    return;
  }

  list.replaceChildren();
  devices.forEach((device) => {
    const row = document.createElement("article");
    row.className = "device-row";
    const symbol = document.createElement("div");
    symbol.className = "device-symbol";
    symbol.textContent = "▣";
    const info = document.createElement("div");
    info.className = "device-info";
    const name = document.createElement("strong");
    name.textContent = device.name;
    const model = document.createElement("small");
    model.textContent = device.model || "Android-Gerät · Noch nicht gekoppelt";
    info.append(name, model);
    if (device.note) {
      const note = document.createElement("small");
      note.className = "device-note";
      note.textContent = device.note;
      info.append(note);
    }
    if (device.deviceId) {
      const did = document.createElement("small");
      did.className = "device-id";
      did.textContent = "Kennung: " + device.deviceId;
      info.append(did);
    }
    const status = document.createElement("span");
    status.className = "device-status";
    status.textContent = "Nicht verbunden";
    const edit = document.createElement("button");
    edit.className = "edit-device";
    edit.type = "button";
    edit.textContent = "✎";
    edit.setAttribute("aria-label", device.name + " bearbeiten");
    edit.addEventListener("click", () => openDialog(device));
    const remove = document.createElement("button");
    remove.className = "remove-device";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", device.name + " entfernen");
    remove.addEventListener("click", () => {
      if (!confirm("Diesen lokalen Geräteeintrag entfernen?")) return;
      saveDevices(loadDevices().filter(item => item.id !== device.id));
      renderDevices();
    });
    row.append(symbol, info, status, edit, remove);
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

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
renderDevices();
