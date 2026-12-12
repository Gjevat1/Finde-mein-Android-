const STORAGE_KEY = "finde-mein-android-v001-devices"; // Schlüssel bleibt gleich, damit vorhandene Einträge erhalten bleiben
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = document.getElementById("deviceList");
const dialog = document.getElementById("deviceDialog");
const form = document.getElementById("deviceForm");
const toolMessage = document.getElementById("toolMessage");
const idInput = document.getElementById("deviceId");
const idError = document.getElementById("idError");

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
    document.getElementById("emptyAdd").addEventListener("click", openDialog);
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
    if (device.deviceId) {
      const did = document.createElement("small");
      did.className = "device-id";
      did.textContent = "Kennung: " + device.deviceId;
      info.append(did);
    }
    const status = document.createElement("span");
    status.className = "device-status";
    status.textContent = "Nicht verbunden";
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
    row.append(symbol, info, status, remove);
    list.append(row);
  });
}

function openDialog() {
  form.reset();
  idInput.classList.remove("invalid");
  idError.hidden = true;
  dialog.showModal();
  document.getElementById("deviceName").focus();
}

document.getElementById("addDevice").addEventListener("click", openDialog);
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
  const devices = loadDevices();
  if (deviceId && devices.some(d => d.deviceId === deviceId)) {
    idInput.classList.add("invalid");
    idError.textContent = "Diese Gerätekennung ist schon gespeichert.";
    idError.hidden = false;
    return;
  }
  devices.push({ id: newId(), name, model, deviceId: deviceId || "", createdAt: new Date().toISOString() });
  if (!saveDevices(devices)) return;
  dialog.close();
  showMessage("");
  renderDevices();
});

// ---- Export / Import ----
document.getElementById("exportDevices").addEventListener("click", () => {
  const devices = loadDevices();
  if (!devices.length) { showMessage("Es gibt noch nichts zu exportieren."); return; }
  const blob = new Blob([JSON.stringify({ app: "finde-mein-android", version: 4, devices }, null, 2)], { type: "application/json" });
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

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
renderDevices();
