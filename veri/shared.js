const STORAGE_KEY = "aof_2026_study_v1";
const SYNC_CFG_KEY = "aof_cloud_sync_cfg_v1";

function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeStore(parsed) {
  const s = parsed || {};
  return {
    answers: s.answers || {},
    favorites: s.favorites || {},
    readUnits: s.readUnits || {},
    dailyLogs: s.dailyLogs || {},
    examHistory: s.examHistory || [],
    theme: s.theme || "dark",
    updatedAt: s.updatedAt || 0
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeStore({});
    return normalizeStore(JSON.parse(raw));
  } catch (e) {
    return normalizeStore({});
  }
}

function saveStore(store, skipCloudPush = false) {
  store.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  if (!skipCloudPush) {
    scheduleCloudPush();
  }
}

function recordAnswerInStore(store, qid, letter, isCorrect) {
  const prev = store.answers[qid] || { attempts: 0, streak: 0, box: 1 };
  const attempts = (prev.attempts || 0) + 1;
  const streak = isCorrect ? (prev.streak || 0) + 1 : 0;
  const box = isCorrect ? Math.min(4, streak + 1) : 1;
  store.answers[qid] = {
    selected: letter,
    correct: isCorrect,
    ts: Date.now(),
    attempts,
    streak,
    box
  };
  const today = getTodayStr();
  if (!store.dailyLogs[today]) {
    store.dailyLogs[today] = { solved: 0, correct: 0, unitsRead: 0, karmaDone: false, ts: Date.now() };
  }
  store.dailyLogs[today].solved = (store.dailyLogs[today].solved || 0) + 1;
  if (isCorrect) store.dailyLogs[today].correct = (store.dailyLogs[today].correct || 0) + 1;
  store.dailyLogs[today].ts = Date.now();
}

function computeStreakDays(store) {
  const logs = store.dailyLogs || {};
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 60; i++) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const key = `${y}-${m}-${day}`;
    const entry = logs[key];
    if (entry && (entry.solved > 0 || entry.unitsRead > 0)) {
      streak++;
    } else if (i > 0) {
      break;
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/* =========================================================================
   EV <-> OFİS <-> TELEFON BULUT SENKRONİZASYON MOTORU (GitHub Secret Gist)
   ========================================================================= */
function loadSyncConfig() {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveSyncConfig(cfg) {
  if (!cfg) localStorage.removeItem(SYNC_CFG_KEY);
  else localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
  updateSyncBadges();
}

function mergeStores(localS, remoteS) {
  const L = normalizeStore(localS);
  const R = normalizeStore(remoteS);
  const M = normalizeStore({});
  M.theme = L.theme || R.theme || "dark";

  // 1. Merge answers by newest timestamp
  const allQids = new Set([...Object.keys(L.answers), ...Object.keys(R.answers)]);
  allQids.forEach(qid => {
    const a = L.answers[qid];
    const b = R.answers[qid];
    if (a && !b) M.answers[qid] = a;
    else if (!a && b) M.answers[qid] = b;
    else M.answers[qid] = (a.ts || 0) >= (b.ts || 0) ? a : b;
  });

  // 2. Merge readUnits (union; false/deleted only if timestamped, otherwise union of truthy)
  const allUnits = new Set([...Object.keys(L.readUnits), ...Object.keys(R.readUnits)]);
  allUnits.forEach(uk => {
    if (L.readUnits[uk] || R.readUnits[uk]) M.readUnits[uk] = true;
  });

  // 3. Merge favorites
  const allFavs = new Set([...Object.keys(L.favorites), ...Object.keys(R.favorites)]);
  allFavs.forEach(fk => {
    if (L.favorites[fk] || R.favorites[fk]) M.favorites[fk] = true;
  });

  // 4. Merge dailyLogs (max per day)
  const allDays = new Set([...Object.keys(L.dailyLogs), ...Object.keys(R.dailyLogs)]);
  allDays.forEach(day => {
    const dl = L.dailyLogs[day];
    const dr = R.dailyLogs[day];
    if (dl && !dr) M.dailyLogs[day] = dl;
    else if (!dl && dr) M.dailyLogs[day] = dr;
    else {
      M.dailyLogs[day] = {
        solved: Math.max(dl.solved || 0, dr.solved || 0),
        correct: Math.max(dl.correct || 0, dr.correct || 0),
        unitsRead: Math.max(dl.unitsRead || 0, dr.unitsRead || 0),
        karmaDone: !!(dl.karmaDone || dr.karmaDone),
        ts: Math.max(dl.ts || 0, dr.ts || 0)
      };
    }
  });

  // 5. Merge examHistory deduplicated by ts
  const histMap = new Map();
  [...(L.examHistory || []), ...(R.examHistory || [])].forEach(h => {
    if (h && h.ts) histMap.set(h.ts, h);
  });
  M.examHistory = Array.from(histMap.values()).sort((a, b) => b.ts - a.ts).slice(0, 120);
  M.updatedAt = Math.max(L.updatedAt || 0, R.updatedAt || 0, Date.now());
  return M;
}

let syncTimer = null;
let syncInFlight = false;
let lastPullTime = 0;

function setSyncStatusText(state, detail) {
  document.querySelectorAll("[data-sync-badge]").forEach(el => {
    if (state === "off") {
      el.textContent = "☁️ Ev/Ofis Eşitle";
      el.style.borderColor = "var(--border)";
      el.style.color = "var(--text-muted)";
    } else if (state === "syncing") {
      el.textContent = "🔄 Eşitleniyor...";
      el.style.borderColor = "var(--warning)";
      el.style.color = "var(--warning)";
    } else if (state === "ok") {
      el.textContent = "🟢 Ev/Ofis Eşitlendi";
      el.style.borderColor = "rgba(16, 185, 129, 0.45)";
      el.style.color = "var(--success)";
    } else if (state === "err") {
      el.textContent = "⚠️ Eşitleme Hatası";
      el.style.borderColor = "var(--danger)";
      el.style.color = "var(--danger)";
    }
    if (detail) el.title = detail;
  });
}

function updateSyncBadges() {
  const cfg = loadSyncConfig();
  if (!cfg || !cfg.token || !cfg.gistId) setSyncStatusText("off", "Ev ve Ofis bilgisayarlarını eşitlemek için tıklayın");
  else setSyncStatusText("ok", "Bulut senkronizasyonu aktif (GitHub Gist)");
}

async function pullAndMergeFromCloud(forceRenderCallback) {
  const cfg = loadSyncConfig();
  if (!cfg || !cfg.token || !cfg.gistId || syncInFlight) return false;
  syncInFlight = true;
  setSyncStatusText("syncing");
  try {
    const resp = await fetch(`https://api.github.com/gists/${cfg.gistId}?t=${Date.now()}`, {
      headers: {
        "Authorization": `Bearer ${cfg.token}`,
        "Accept": "application/vnd.github+json"
      }
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const gist = await resp.json();
    const fileObj = gist.files && gist.files["aof_hazirlik_sync.json"];
    if (fileObj && fileObj.content) {
      const remoteStore = JSON.parse(fileObj.content);
      const localStore = loadStore();
      const merged = mergeStores(localStore, remoteStore);
      saveStore(merged, true);
    }
    lastPullTime = Date.now();
    setSyncStatusText("ok", "Son eşitleme: " + new Date().toLocaleTimeString("tr-TR"));
    syncInFlight = false;
    if (typeof forceRenderCallback === "function") forceRenderCallback();
    window.dispatchEvent(new CustomEvent("aof-store-synced"));
    return true;
  } catch (err) {
    console.warn("Cloud pull failed:", err);
    setSyncStatusText("err", "Bağlantı hatası: " + err.message);
    syncInFlight = false;
    return false;
  }
}

async function pushToCloudNow() {
  const cfg = loadSyncConfig();
  if (!cfg || !cfg.token || !cfg.gistId) return false;
  if (syncInFlight) {
    scheduleCloudPush();
    return false;
  }
  syncInFlight = true;
  setSyncStatusText("syncing");
  try {
    // Pull first to never overwrite concurrent edits from another device
    const getResp = await fetch(`https://api.github.com/gists/${cfg.gistId}?t=${Date.now()}`, {
      headers: {
        "Authorization": `Bearer ${cfg.token}`,
        "Accept": "application/vnd.github+json"
      }
    });
    let toSave = loadStore();
    if (getResp.ok) {
      const gist = await getResp.json();
      const fileObj = gist.files && gist.files["aof_hazirlik_sync.json"];
      if (fileObj && fileObj.content) {
        const remoteStore = JSON.parse(fileObj.content);
        toSave = mergeStores(toSave, remoteStore);
        saveStore(toSave, true);
      }
    }

    const patchResp = await fetch(`https://api.github.com/gists/${cfg.gistId}`, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${cfg.token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        description: "AÖF 2026-2027 Dönem Sonu Çalışma İlerlemesi (Ev <-> Ofis Otomatik Senkronizasyon)",
        files: {
          "aof_hazirlik_sync.json": {
            content: JSON.stringify(toSave)
          }
        }
      })
    });
    if (!patchResp.ok) throw new Error(`HTTP ${patchResp.status}`);
    lastPullTime = Date.now();
    setSyncStatusText("ok", "Buluta kaydedildi: " + new Date().toLocaleTimeString("tr-TR"));
    syncInFlight = false;
    return true;
  } catch (err) {
    console.warn("Cloud push failed:", err);
    setSyncStatusText("err", "Kaydetme hatası: " + err.message);
    syncInFlight = false;
    return false;
  }
}

function scheduleCloudPush() {
  const cfg = loadSyncConfig();
  if (!cfg || !cfg.token || !cfg.gistId) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushToCloudNow();
  }, 1400);
}

async function setupCloudSyncWithCodeOrToken(rawInput) {
  const clean = (rawInput || "").trim();
  if (!clean) throw new Error("Lütfen eşitleme kodunu veya GitHub Token'ınızı girin.");

  let token = clean;
  let gistId = null;

  // Allow combined sync code "GIST_ID::TOKEN" or base64 encoded "AOF::GIST_ID::TOKEN"
  if (clean.startsWith("AOF1:")) {
    const decoded = atob(clean.slice(5));
    const parts = decoded.split("::");
    if (parts.length === 2) {
      gistId = parts[0];
      token = parts[1];
    }
  } else if (clean.includes("::")) {
    const parts = clean.split("::");
    gistId = parts[0].trim();
    token = parts[1].trim();
  }

  // If no gistId provided, search user's gists for aof_hazirlik_sync.json or create a new private Gist!
  if (!gistId) {
    const listResp = await fetch("https://api.github.com/gists?per_page=50", {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json"
      }
    });
    if (!listResp.ok) throw new Error("Token doğrulanamadı (HTTP " + listResp.status + "). 'gist' yetkili bir GitHub Token girin.");
    const gists = await listResp.json();
    const existing = gists.find(g => g.files && g.files["aof_hazirlik_sync.json"]);
    if (existing) {
      gistId = existing.id;
    } else {
      const createResp = await fetch("https://api.github.com/gists", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Accept": "application/vnd.github+json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          description: "AÖF 2026-2027 Dönem Sonu Çalışma İlerlemesi (Ev <-> Ofis Otomatik Senkronizasyon)",
          public: false,
          files: {
            "aof_hazirlik_sync.json": {
              content: JSON.stringify(loadStore())
            }
          }
        })
      });
      if (!createResp.ok) throw new Error("Gizli Gist oluşturulamadı (HTTP " + createResp.status + "). Token'da 'gist' izni olduğundan emin olun.");
      const created = await createResp.json();
      gistId = created.id;
    }
  }

  saveSyncConfig({ token, gistId });
  await pullAndMergeFromCloud();
  await pushToCloudNow();
  return "AOF1:" + btoa(`${gistId}::${token}`);
}

function getPortableSyncCode() {
  const cfg = loadSyncConfig();
  if (!cfg || !cfg.token || !cfg.gistId) return "";
  return "AOF1:" + btoa(`${cfg.gistId}::${cfg.token}`);
}

function openSyncModal() {
  let modal = document.getElementById("aofSyncModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "aofSyncModal";
    modal.className = "modal-backdrop";
    document.body.appendChild(modal);
  }
  const cfg = loadSyncConfig();
  const portableCode = getPortableSyncCode();

  modal.innerHTML = `
    <div class="modal-box">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <h3 style="font-size:1.15rem;">☁️ Ev ↔ Ofis ↔ Telefon Bulut Eşitleme</h3>
        <button class="btn btn-sm" id="btnCloseSyncModal">✕</button>
      </div>
      <p style="font-size:0.88rem; color:var(--text-muted); margin-bottom:14px;">
        Çözdüğünüz sorular, yanlış havuzunuz, okuduğunuz üniteler ve günlük seriniz <strong>Gizli GitHub Gist</strong> üzerinden ofis ve ev bilgisayarınız arasında otomatik eşitlenir. Anahtarınız yalnızca bu tarayıcıda saklanır, asla dışarı sızmaz.
      </p>
      ${cfg ? `
        <div style="padding:12px 14px; border-radius:10px; background:var(--success-bg); border:1px solid var(--success); margin-bottom:14px; font-size:0.88rem;">
          <strong style="color:var(--success);">🟢 Bulut Eşitleme Aktif!</strong> (Gist ID: <code>${cfg.gistId.slice(0, 8)}...</code>)
        </div>
        <label style="font-size:0.82rem; font-weight:700; display:block; margin-bottom:6px;">Evdeki Bilgisayara / Telefona Gönderebileceğiniz Tek Tık Eşleştirme Kodu veya Linki:</label>
        <div style="display:flex; gap:8px; margin-bottom:10px;">
          <input id="portableSyncOut" type="password" readonly value="${portableCode}" style="flex:1; padding:9px 12px; border-radius:8px; border:1px solid var(--border); background:var(--bg); color:var(--text); font-size:0.85rem;">
          <button class="btn btn-sm" id="btnCopySyncCode">📋 Kodu Kopyala</button>
        </div>
        <div style="margin-bottom:16px;">
          <button class="btn btn-primary btn-sm" style="width:100%;" id="btnCopyPairUrl">🔗 Tek Tık Eşleştirme Linkini Kopyala (Evde / Telefonda Aç)</button>
        </div>
        <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-sm" id="btnForceSyncNow">🔄 Şimdi Eşitle</button>
          <button class="btn btn-danger btn-sm" id="btnDisconnectSync">Bağlantıyı Kaldır</button>
        </div>
      ` : `
        <label style="font-size:0.83rem; font-weight:700; display:block; margin-bottom:6px;">Eşleştirme Kodu (AOF1:...) veya GitHub Personal Access Token (gist yetkili):</label>
        <input id="syncTokenInput" type="password" placeholder="AOF1:... kodunu veya ghp_... token girin" style="width:100%; padding:10px 12px; border-radius:9px; border:1px solid var(--border); background:var(--bg); color:var(--text); margin-bottom:12px;">
        <div id="syncModalMsg" style="font-size:0.83rem; margin-bottom:10px;"></div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button class="btn btn-primary" id="btnConnectSync">☁️ Eşitlemeyi Başlat</button>
        </div>
      `}
    </div>
  `;
  modal.classList.remove("hidden");

  modal.querySelector("#btnCloseSyncModal").onclick = () => modal.classList.add("hidden");
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add("hidden"); };

  const btnCopy = modal.querySelector("#btnCopySyncCode");
  if (btnCopy) {
    btnCopy.onclick = () => {
      navigator.clipboard.writeText(portableCode);
      btnCopy.textContent = "✓ Kopyalandı!";
    };
  }
  const btnCopyUrl = modal.querySelector("#btnCopyPairUrl");
  if (btnCopyUrl) {
    btnCopyUrl.onclick = () => {
      const pairUrl = `https://hekizoglu.github.io/aof-hazirlik/#pair=${encodeURIComponent(portableCode)}`;
      navigator.clipboard.writeText(pairUrl);
      btnCopyUrl.textContent = "✓ Tek Tık Eşleştirme Linki Kopyalandı!";
    };
  }
  const btnForce = modal.querySelector("#btnForceSyncNow");
  if (btnForce) {
    btnForce.onclick = async () => {
      btnForce.textContent = "Eşitleniyor...";
      await pullAndMergeFromCloud();
      await pushToCloudNow();
      btnForce.textContent = "✓ Eşitlendi!";
    };
  }
  const btnDisc = modal.querySelector("#btnDisconnectSync");
  if (btnDisc) {
    btnDisc.onclick = () => {
      if (confirm("Bu tarayıcıdaki bulut eşitleme bağlantısını kaldırmak istiyor musunuz? (Yerel verileriniz silinmez)")) {
        saveSyncConfig(null);
        modal.classList.add("hidden");
      }
    };
  }
  const btnConn = modal.querySelector("#btnConnectSync");
  if (btnConn) {
    btnConn.onclick = async () => {
      const inp = modal.querySelector("#syncTokenInput").value;
      const msg = modal.querySelector("#syncModalMsg");
      btnConn.disabled = true;
      btnConn.textContent = "Bağlanıyor...";
      try {
        await setupCloudSyncWithCodeOrToken(inp);
        openSyncModal();
      } catch (err) {
        msg.style.color = "var(--danger)";
        msg.textContent = err.message;
        btnConn.disabled = false;
        btnConn.textContent = "☁️ Eşitlemeyi Başlat";
      }
    };
  }
}

function initTheme() {
  const store = loadStore();
  document.documentElement.setAttribute("data-theme", store.theme || "dark");
}

function toggleTheme() {
  const store = loadStore();
  store.theme = store.theme === "light" ? "dark" : "light";
  saveStore(store);
  document.documentElement.setAttribute("data-theme", store.theme);
}

function formatCountdown(isoStr) {
  const diff = new Date(isoStr).getTime() - Date.now();
  if (diff <= 0) return "Sınav Günü Geldi!";
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days} gün ${hours} sa kaldı`;
  return `${hours} saat ${mins} dk kaldı!`;
}

initTheme();

document.addEventListener("DOMContentLoaded", async () => {
  // Check one-time #pair=AOF1:... hash (never transmitted over network, erased immediately)
  if (window.location.hash && window.location.hash.startsWith("#pair=")) {
    const rawCode = decodeURIComponent(window.location.hash.slice(6));
    history.replaceState(null, "", window.location.pathname + window.location.search);
    try {
      await setupCloudSyncWithCodeOrToken(rawCode);
    } catch (e) {
      console.warn("Auto-pair failed:", e);
    }
  }
  updateSyncBadges();
  document.querySelectorAll("[data-sync-badge]").forEach(btn => {
    btn.addEventListener("click", openSyncModal);
  });
  pullAndMergeFromCloud();
});

window.addEventListener("focus", () => {
  if (Date.now() - lastPullTime > 15000) {
    pullAndMergeFromCloud();
  }
});
