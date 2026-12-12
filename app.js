// Der bisherige Schlüssel bleibt absichtlich unverändert, damit vorhandene Einträge erhalten bleiben.
const STORAGE_KEY = "finde-mein-android-v001-devices";
const list = document.getElementById("deviceList");
const dialog = document.getElementById("deviceDialog");
const form = document.getElementById("deviceForm");

function loadDevices() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveDevices(devices) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
}

function renderDevices() {
  const devices = loadDevices();
  document.getElementById("deviceCount").textContent = String(devices.length);
  // Es gibt noch keine echte Verbindung; deshalb bleibt dieser Wert bei 0.
  document.getElementById("onlineCount").textContent = "0";

  if (!devices.length) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">▣</div><strong>Noch keine Geräte vorhanden</strong><p>Füge dein erstes eigenes Android-Gerät hinzu. Die echte Kopplung folgt in einem späteren Schritt.</p><button class="text-button" id="emptyAdd" type="button">Erstes Gerät hinzufügen <span>→</span></button></div>';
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
    name.textContent = device.name || "Android-Gerät";
    const model = document.createElement("small");
    model.textContent = device.model || "Android-Gerät · Noch nicht gekoppelt";
    info.append(name, model);
    const status = document.createElement("span");
    status.className = "device-status";
    status.textContent = "Nicht verbunden";
    const remove = document.createElement("button");
    remove.className = "remove-device";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", (device.name || "Gerät") + " entfernen");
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
  if (!name) return;
  const devices = loadDevices();
  devices.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name,
    model,
    createdAt: new Date().toISOString()
  });
  saveDevices(devices);
  dialog.close();
  renderDevices();
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
renderDevices();
