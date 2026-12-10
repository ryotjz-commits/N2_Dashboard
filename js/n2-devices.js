/* N2 HOME — Multi-device dashboard manager V1 */
(() => {
  "use strict";
  const API_URL = "https://novia-home-api.ryo-tjz.workers.dev";
  const SESSION_KEY = "novia-home-session-token";
  const ACTIVE_KEY = "n2-home-active-device";
  const $ = id => document.getElementById(id);
  let devices = [];
  let currentDevice = null;
  let editingId = null;

  function token() { try { return localStorage.getItem(SESSION_KEY); } catch (_) { return null; } }
  function activeId() { try { return localStorage.getItem(ACTIVE_KEY); } catch (_) { return null; } }
  function setActiveId(id) { try { localStorage.setItem(ACTIVE_KEY, id); } catch (_) {} }
  function body() { return currentDevice ? { device_id: currentDevice.id } : {}; }
  function query() { return currentDevice ? `?device_id=${encodeURIComponent(currentDevice.id)}` : ""; }

  // Automatically scope all existing dashboard API calls to the selected device.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    try {
      const url = new URL(typeof input === "string" ? input : input.url, location.href);
      if (url.origin === new URL(API_URL).origin && currentDevice && !url.pathname.startsWith("/api/devices") && !url.pathname.startsWith("/api/auth")) {
        const method = String(init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        if (method === "GET" && ["/api/status", "/api/timers", "/api/schedules"].includes(url.pathname)) {
          url.searchParams.set("device_id", currentDevice.id);
          input = url.toString();
        } else if (method === "POST" && ["/api/control", "/api/timer", "/api/schedule"].includes(url.pathname)) {
          const headers = new Headers(init.headers || (input instanceof Request ? input.headers : {}));
          const rawBody = init.body;
          if (typeof rawBody === "string") {
            try { init = { ...init, headers, body: JSON.stringify({ ...JSON.parse(rawBody), device_id: currentDevice.id }) }; } catch (_) {}
          }
          input = url.toString();
        }
      }
    } catch (_) {}
    return nativeFetch(input, init);
  };

  async function api(path, options = {}) {
    const session = token();
    if (!session) throw new Error("Sesi login tidak tersedia.");
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${session}`);
    if (options.body) headers.set("Content-Type", "application/json");
    const response = await nativeFetch(API_URL + path, { ...options, headers, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  }

  function ensureModal() {
    if ($("n2DeviceModal")) return;
    const style = document.createElement("style");
    style.textContent = `
      .n2-device-toolbar{display:flex;align-items:center;gap:8px;margin-left:auto;padding:0 8px;min-width:0}.n2-device-toolbar[hidden]{display:none}.n2-device-select-label{font-size:9px;letter-spacing:1px;color:var(--muted,#8b9aaa);font-weight:800}.n2-device-toolbar select{max-width:150px;min-width:90px;padding:9px 10px;border:1px solid var(--border,rgba(120,150,170,.25));border-radius:10px;background:var(--surface,#fff);color:var(--text,#17212b);font:inherit;font-size:12px}.n2-manage-devices{border:1px solid var(--border,rgba(120,150,170,.25));border-radius:10px;padding:9px 11px;background:transparent;color:var(--text,inherit);font:inherit;font-size:12px;font-weight:700;white-space:nowrap}
      #n2DeviceModal{position:fixed;inset:0;z-index:99990;background:rgba(4,12,20,.68);backdrop-filter:blur(9px);display:flex;align-items:center;justify-content:center;padding:16px}#n2DeviceModal[hidden]{display:none}.n2-device-dialog{width:min(100%,560px);max-height:min(88vh,780px);overflow:auto;background:var(--surface,#fff);color:var(--text,#17212b);border:1px solid var(--border,rgba(120,150,170,.2));border-radius:20px;padding:20px;box-shadow:0 24px 80px rgba(0,0,0,.28)}.n2-device-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.n2-device-dialog h2{font-size:20px;margin:0}.n2-device-close{border:0;background:transparent;color:inherit;font-size:25px;padding:3px 8px}.n2-device-list{display:grid;gap:8px;margin:12px 0 18px}.n2-device-row{display:flex;align-items:center;gap:8px;justify-content:space-between;padding:11px;border:1px solid var(--border,rgba(120,150,170,.2));border-radius:12px}.n2-device-row strong{display:block;font-size:13px}.n2-device-row small{color:var(--muted,#82909c)}.n2-device-actions{display:flex;gap:6px}.n2-device-actions button,.n2-device-submit{border:1px solid var(--border,rgba(120,150,170,.2));border-radius:9px;padding:8px 10px;background:transparent;color:inherit;font:inherit;font-size:12px}.n2-device-form{display:grid;grid-template-columns:1fr 1fr;gap:10px}.n2-device-form label{display:grid;gap:5px;font-size:12px;color:var(--muted,#82909c)}.n2-device-form input,.n2-device-form select{width:100%;box-sizing:border-box;padding:11px;border:1px solid var(--border,rgba(120,150,170,.25));border-radius:10px;background:var(--bg,#f5f7f8);color:var(--text,#17212b);font:inherit}.n2-device-form .wide{grid-column:1/-1}.n2-device-form .n2-device-submit{grid-column:1/-1;background:var(--accent,#168bb1);color:white;border:0;padding:12px;font-weight:800}.n2-device-hint{font-size:11px;line-height:1.5;color:var(--muted,#82909c);margin:10px 0}.n2-device-error{min-height:18px;color:#d65b62;font-size:12px}.n2-device-toolbar{order:3}@media(max-width:680px){.n2-device-toolbar{gap:5px;padding:0 4px}.n2-device-select-label{display:none}.n2-device-toolbar select{max-width:112px;padding:8px 6px}.n2-manage-devices{padding:8px}.n2-device-form{grid-template-columns:1fr}.n2-device-form .wide,.n2-device-form .n2-device-submit{grid-column:auto}}
    `;
    document.head.appendChild(style);
    const modal = document.createElement("section");
    modal.id = "n2DeviceModal"; modal.hidden = true;
    modal.innerHTML = `
      <div class="n2-device-dialog" role="dialog" aria-modal="true" aria-labelledby="n2DeviceTitle">
        <div class="n2-device-dialog-head"><div><p class="eyebrow">N2 HOME · MULTI-DEVICE</p><h2 id="n2DeviceTitle">Manajemen perangkat</h2></div><button type="button" class="n2-device-close" id="n2DeviceClose" aria-label="Tutup">×</button></div>
        <div id="n2DeviceList" class="n2-device-list"></div>
        <div class="n2-device-dialog-head"><h2 id="n2DeviceFormTitle">Tambah perangkat</h2></div>
        <form id="n2DeviceForm" class="n2-device-form">
          <label>Nama perangkat<input id="n2DeviceName" maxlength="60" required placeholder="Contoh: ESP32 Ruang Tamu"></label>
          <label>Jenis board<select id="n2DeviceType"><option>ESP32</option><option>ESP8266</option></select></label>
          <label class="wide">Blynk Auth Token<input id="n2DeviceToken" type="password" autocomplete="off" maxlength="256" placeholder="Token disimpan terenkripsi di Worker"></label>
          <label>Virtual Pin CH1<input id="n2Pin0" value="V0" pattern="V[0-9]+" required></label>
          <label>Nama CH1<input id="n2Name0" value="Lampu Depan" maxlength="60" required></label>
          <label>Virtual Pin CH2<input id="n2Pin1" value="V1" pattern="V[0-9]+" required></label>
          <label>Nama CH2<input id="n2Name1" value="Lampu Tengah" maxlength="60" required></label>
          <label>Virtual Pin CH3<input id="n2Pin2" value="V2" pattern="V[0-9]+" required></label>
          <label>Nama CH3<input id="n2Name2" value="Lampu Kamar" maxlength="60" required></label>
          <label>Virtual Pin CH4<input id="n2Pin3" value="V3" pattern="V[0-9]+" required></label>
          <label>Nama CH4<input id="n2Name3" value="Kipas Angin" maxlength="60" required></label>
          <p class="n2-device-hint wide">Untuk versi dashboard ini tersedia empat channel. Token Blynk tidak pernah ditampilkan kembali dari server. Saat mengedit, kosongkan token jika tidak ingin menggantinya.</p>
          <div id="n2DeviceError" class="n2-device-error wide" role="status"></div>
          <button class="n2-device-submit" id="n2DeviceSave" type="submit">SIMPAN PERANGKAT</button>
        </form>
      </div>`;
    document.body.appendChild(modal);
    $("n2DeviceClose").addEventListener("click", closeModal);
    modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
    $("n2DeviceForm").addEventListener("submit", saveDevice);
  }

  function closeModal() { const m = $("n2DeviceModal"); if (m) m.hidden = true; }
  function fillForm(device = null) {
    editingId = device ? device.id : null;
    $("n2DeviceFormTitle").textContent = device ? "Edit perangkat" : "Tambah perangkat";
    $("n2DeviceSave").textContent = device ? "SIMPAN PERUBAHAN" : "TAMBAH PERANGKAT";
    $("n2DeviceName").value = device?.name || "";
    $("n2DeviceType").value = device?.type || "ESP32";
    $("n2DeviceToken").value = "";
    for (let i=0;i<4;i++) {
      $("n2Pin"+i).value = device?.pins?.[i] || `V${i}`;
      $("n2Name"+i).value = device?.channel_names?.[i] || ["Lampu Depan","Lampu Tengah","Lampu Kamar","Kipas Angin"][i];
    }
    $("n2DeviceError").textContent = "";
  }
  function renderDeviceList() {
    const host = $("n2DeviceList"); if (!host) return;
    host.replaceChildren();
    devices.forEach(device => {
      const row = document.createElement("div"); row.className = "n2-device-row";
      const info = document.createElement("div");
      const name = document.createElement("strong"); name.textContent = device.name;
      const meta = document.createElement("small"); meta.textContent = `${device.type} · ${device.pins.length} channel · ${device.enabled ? "Aktif" : "Nonaktif"}`;
      info.append(name,meta);
      const actions = document.createElement("div"); actions.className = "n2-device-actions";
      const edit = document.createElement("button"); edit.type="button"; edit.textContent="Edit"; edit.addEventListener("click",()=>fillForm(device));
      const disable = document.createElement("button"); disable.type="button"; disable.textContent="Nonaktifkan"; disable.disabled=!device.enabled;
      disable.addEventListener("click",async()=>{if(!confirm(`Nonaktifkan ${device.name}? Data otomasi tetap disimpan.`))return;try{await api(`/api/devices/${encodeURIComponent(device.id)}`,{method:"DELETE"});window.location.reload();}catch(e){$("n2DeviceError").textContent=e.message;}});
      actions.append(edit,disable); row.append(info,actions); host.append(row);
    });
  }
  async function saveDevice(event) {
    event.preventDefault();
    const name = $("n2DeviceName").value.trim();
    const type = $("n2DeviceType").value;
    const blynk_token = $("n2DeviceToken").value.trim();
    const pins = [], channel_names = [];
    for (let i=0;i<4;i++) { pins.push($("n2Pin"+i).value.trim().toUpperCase()); channel_names.push($("n2Name"+i).value.trim()); }
    if (!name || pins.some(pin=>!/^V\d+$/.test(pin)) || new Set(pins).size!==pins.length || channel_names.some(x=>!x)) { $("n2DeviceError").textContent="Periksa nama, virtual pin unik, dan nama setiap channel."; return; }
    if (!editingId && !blynk_token) { $("n2DeviceError").textContent="Blynk Auth Token wajib diisi untuk perangkat baru."; return; }
    const payload = { name, type, pins, channel_names, ...(blynk_token ? {blynk_token} : {}) };
    const button = $("n2DeviceSave"); button.disabled=true; button.textContent="MENYIMPAN...";
    try {
      const result = editingId
        ? await api(`/api/devices/${encodeURIComponent(editingId)}`,{method:"PUT",body:JSON.stringify(payload)})
        : await api("/api/devices",{method:"POST",body:JSON.stringify({...payload,base_url:"https://blynk.cloud"})});
      if (result.device?.id) setActiveId(result.device.id);
      window.location.reload();
    } catch (error) { $("n2DeviceError").textContent=error.message; }
    finally { button.disabled=false; button.textContent=editingId?"SIMPAN PERUBAHAN":"TAMBAH PERANGKAT"; }
  }

  async function loadDevices() {
    if (!token()) return [];
    const result = await api("/api/devices");
    devices = (result.devices || []).filter(device=>device.enabled);
    if (!devices.length) throw new Error("Belum ada perangkat aktif di database.");
    let selected = devices.find(device=>device.id===activeId());
    if (!selected) { selected = devices[0]; setActiveId(selected.id); }
    currentDevice = selected;
    const toolbar = $("n2DeviceToolbar"), select = $("n2DeviceSelect");
    if (toolbar && select) {
      select.replaceChildren();
      devices.forEach(device=>{const option=document.createElement("option");option.value=device.id;option.textContent=device.name;select.append(option);});
      select.value=currentDevice.id; toolbar.hidden=false;
      select.onchange=()=>{setActiveId(select.value);window.location.reload();};
      $("n2ManageDevices")?.addEventListener("click",()=>{ensureModal();renderDeviceList();fillForm(null);$("n2DeviceModal").hidden=false;});
    }
    if ($("n2DeviceList")) renderDeviceList();
    return devices;
  }

  window.N2Devices = {
    get currentDevice(){ return currentDevice; },
    get devices(){ return devices.slice(); },
    query, body,
    getChannelName(index){return currentDevice?.channel_names?.[index] || `Relay ${index+1}`;},
    ready: Promise.resolve()
  };
  window.N2Devices.ready = loadDevices().catch(error=>{console.warn("N2 HOME device list:",error.message);return [];});
  document.addEventListener("DOMContentLoaded",ensureModal,{once:true});
})();
