const STORAGE_KEY = "aof_2026_study_v1";

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { answers: {}, favorites: {}, readUnits: {}, examHistory: [], theme: "dark" };
    const parsed = JSON.parse(raw);
    return {
      answers: parsed.answers || {},
      favorites: parsed.favorites || {},
      readUnits: parsed.readUnits || {},
      examHistory: parsed.examHistory || [],
      theme: parsed.theme || "dark"
    };
  } catch (e) {
    return { answers: {}, favorites: {}, readUnits: {}, examHistory: [], theme: "dark" };
  }
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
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
  if (diff <= 0) return "Sınav Zamanı Geldi / Tamamlandı";
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days} gün ${hours} sa ${mins} dk kaldı`;
  return `${hours} saat ${mins} dk kaldı!`;
}

initTheme();
