const STORAGE_KEY = "anime-calendar:v1";
const THEME_KEY = "anime-calendar:theme";

const THEMES = [
  { id: "haitang", name: "海棠红", color: "#db5a6b" },
  { id: "jiangzi", name: "绛紫", color: "#8c4356" },
  { id: "qingcong", name: "青葱", color: "#0aa344" },
  { id: "feicui", name: "翡翠色", color: "#3de1ad" },
  { id: "dianlan", name: "靛蓝", color: "#065279" },
  { id: "dianqing", name: "靛青", color: "#177cb0" },
  { id: "weilan", name: "蔚蓝", color: "#70f3ff" },
  { id: "bise", name: "碧色", color: "#1bd1a5" },
];

const WEEKDAYS = [
  { value: 1, label: "一", short: "一" },
  { value: 2, label: "二", short: "二" },
  { value: 3, label: "三", short: "三" },
  { value: 4, label: "四", short: "四" },
  { value: 5, label: "五", short: "五" },
  { value: 6, label: "六", short: "六" },
  { value: 0, label: "日", short: "日" },
];

const STATUSES = [
  { value: "airing", label: "更新中", badge: "badge-airing" },
  { value: "finished", label: "已完结", badge: "badge-finished" },
  { value: "hiatus", label: "暂停更新", badge: "badge-hiatus" },
];

const SEED = [
  {
    id: "seed-1",
    name: "葬送的芙莉莲",
    weekday: 5,
    currentEpisode: 20,
    totalEpisodes: 28,
    status: "airing",
  },
  {
    id: "seed-2",
    name: "药屋少女的呢喃",
    weekday: 6,
    currentEpisode: 12,
    totalEpisodes: 24,
    status: "airing",
  },
  {
    id: "seed-3",
    name: "孤独摇滚！",
    weekday: 4,
    currentEpisode: 12,
    totalEpisodes: 12,
    status: "finished",
  },
];

const els = {
  weekBoard: document.getElementById("week-board"),
  weekdayFilters: document.getElementById("weekday-filters"),
  statusFilters: document.getElementById("status-filters"),
  summary: document.getElementById("summary"),
  emptyState: document.getElementById("empty-state"),
  dialog: document.getElementById("anime-dialog"),
  form: document.getElementById("anime-form"),
  dialogTitle: document.getElementById("dialog-title"),
  fieldId: document.getElementById("field-id"),
  fieldName: document.getElementById("field-name"),
  fieldWeekday: document.getElementById("field-weekday"),
  fieldStatus: document.getElementById("field-status"),
  fieldCurrent: document.getElementById("field-current"),
  fieldCurrentDate: document.getElementById("field-current-date"),
  fieldEpisodeDate: document.getElementById("field-episode-date"),
  fieldEpisodeDateNote: document.getElementById("field-episode-date-note"),
  fieldEpisodeDateWarn: document.getElementById("field-episode-date-warn"),
  fieldTotal: document.getElementById("field-total"),
  formError: document.getElementById("form-error"),
  btnAdd: document.getElementById("btn-add"),
  btnEmptyAdd: document.getElementById("btn-empty-add"),
  btnClose: document.getElementById("btn-close"),
  btnCancel: document.getElementById("btn-cancel"),
  btnDelete: document.getElementById("btn-delete"),
  btnSave: document.getElementById("btn-save"),
  toast: document.getElementById("toast"),
  updateBanner: document.getElementById("update-banner"),
  btnUpdate: document.getElementById("btn-update"),
  btnTheme: document.getElementById("btn-theme"),
  themeWrap: document.getElementById("theme-wrap"),
  themeRail: document.getElementById("theme-rail"),
  themeColorMeta: document.querySelector('meta[name="theme-color"]'),
};

const state = {
  items: [],
  weekdayFilter: String(todayWeekday()),
  statusFilter: "all",
  editingId: null,
  theme: "dianqing",
  themeOpen: false,
};

let toastTimer = 0;
let serviceWorkerRegistration = null;
let waitingUpdateWorker = null;
let updateReloadInProgress = false;
let hadServiceWorkerController = false;

function showUpdatePrompt(worker) {
  waitingUpdateWorker = worker;
  if (els.updateBanner) els.updateBanner.hidden = false;
}

function applyUpdate() {
  const worker = waitingUpdateWorker ?? serviceWorkerRegistration?.waiting;
  if (worker) {
    worker.postMessage({ type: "SKIP_WAITING" });
    return;
  }
  updateReloadInProgress = true;
  window.location.reload();
}

function watchInstallingWorker(worker) {
  if (!worker) return;
  const onStateChange = () => {
    if (worker.state !== "installed") return;
    worker.removeEventListener("statechange", onStateChange);
    if (navigator.serviceWorker.controller) {
      showUpdatePrompt(worker);
    } else {
      worker.postMessage({ type: "SKIP_WAITING" });
    }
  };
  worker.addEventListener("statechange", onStateChange);
  if (worker.state === "installed") onStateChange();
}

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `a-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayWeekday() {
  return new Date().getDay();
}

function todayDateString() {
  return formatDate(new Date());
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== Number(match[1]) ||
    date.getMonth() !== Number(match[2]) - 1 ||
    date.getDate() !== Number(match[3])
  ) {
    return null;
  }
  return date;
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function firstUpdateDate(anchorDate, weekday) {
  const anchor = parseDate(anchorDate);
  if (!anchor) return null;

  let delta = (Number(weekday) - anchor.getDay() + 7) % 7;
  if (delta === 0) delta = 7;
  return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta);
}

function countUpdatesSince(anchorDate, weekday, today = startOfToday()) {
  const first = firstUpdateDate(anchorDate, weekday);
  if (!first || first > today) return 0;

  const days = Math.round((today - first) / 86400000);
  return Math.floor(days / 7) + 1;
}

function episodeBaselineDate(item) {
  return parseDate(item.episodeUpdatedAt) ? item.episodeUpdatedAt : item.anchorDate;
}

function effectiveEpisode(item, today = startOfToday()) {
  if (item.status !== "airing") return item.currentEpisode;
  const increments = countUpdatesSince(episodeBaselineDate(item), item.weekday, today);
  return Math.min(item.totalEpisodes, item.currentEpisode + increments);
}

function updateDateAfter(first, increments) {
  const date = new Date(
    first.getFullYear(),
    first.getMonth(),
    first.getDate() + (increments - 1) * 7
  );
  return formatDate(date);
}

function episodeAiringDate(item, today = startOfToday()) {
  const episode = effectiveEpisode(item, today);
  const airedIncrements = episode - item.currentEpisode;
  const episodeDate = parseDate(item.episodeUpdatedAt) ? item.episodeUpdatedAt : null;

  if (episodeDate) {
    if (airedIncrements <= 0) return episodeDate;
    const first = firstUpdateDate(episodeDate, item.weekday);
    return first ? updateDateAfter(first, airedIncrements) : null;
  }

  if (item.status !== "airing" || airedIncrements <= 0) return null;
  const first = firstUpdateDate(item.anchorDate, item.weekday);
  return first ? updateDateAfter(first, airedIncrements) : null;
}

function weekdayMeta(value) {
  return WEEKDAYS.find((d) => d.value === Number(value)) ?? WEEKDAYS[0];
}

function statusMeta(value) {
  return STATUSES.find((s) => s.value === value) ?? STATUSES[0];
}

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : structuredClone(SEED);
    const items = (Array.isArray(parsed) ? parsed : structuredClone(SEED))
      .map(normalizeItem)
      .filter(Boolean);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return items;
  } catch {
    const items = structuredClone(SEED).map(normalizeItem).filter(Boolean);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return items;
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function loadTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (THEMES.some((t) => t.id === saved)) return saved;
  return "dianqing";
}

function applyTheme(themeId) {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES.find((t) => t.id === "dianqing");
  state.theme = theme.id;
  document.documentElement.dataset.theme = theme.id;
  localStorage.setItem(THEME_KEY, theme.id);
  if (els.themeColorMeta) els.themeColorMeta.content = theme.color;
  renderThemePanel();
}

function setThemePanelOpen(open) {
  state.themeOpen = open;
  els.themeWrap.classList.toggle("is-open", open);
  els.themeRail.setAttribute("aria-hidden", String(!open));
  els.btnTheme.setAttribute("aria-expanded", String(open));
}

function renderThemePanel() {
  els.themeRail.innerHTML = THEMES.map(
    (theme, index) => `
    <button
      type="button"
      class="theme-swatch${state.theme === theme.id ? " is-active" : ""}"
      role="menuitemradio"
      aria-checked="${state.theme === theme.id}"
      data-theme="${theme.id}"
      title="${theme.name}"
      aria-label="${theme.name}"
      style="--swatch: ${theme.color}; --i: ${index}"
    ></button>`
  ).join("");
}

function normalizeItem(item) {
  if (!item || typeof item !== "object") return null;
  const name = String(item.name ?? "").trim();
  if (!name) return null;

  const weekday = Number(item.weekday);
  const currentEpisode = Math.max(0, Number(item.currentEpisode) || 0);
  const totalEpisodes = Math.max(1, Number(item.totalEpisodes) || 1);
  const status = STATUSES.some((s) => s.value === item.status) ? item.status : "airing";
  const anchorDate = parseDate(item.anchorDate) ? item.anchorDate : todayDateString();
  const parsedEpisodeDate = parseDate(item.episodeUpdatedAt);
  const episodeUpdatedAt =
    parsedEpisodeDate && parsedEpisodeDate <= startOfToday() ? item.episodeUpdatedAt : null;

  return {
    id: String(item.id || uid()),
    name,
    weekday: Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 ? weekday : 1,
    currentEpisode: Math.min(currentEpisode, 9999),
    totalEpisodes: Math.min(totalEpisodes, 9999),
    status,
    anchorDate,
    ...(episodeUpdatedAt ? { episodeUpdatedAt } : {}),
  };
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 2200);
}

function fillSelects() {
  els.fieldWeekday.innerHTML = WEEKDAYS.map(
    (d) => `<option value="${d.value}">每周${d.short}</option>`
  ).join("");

  els.fieldStatus.innerHTML = STATUSES.map(
    (s) => `<option value="${s.value}">${s.label}</option>`
  ).join("");
}

function renderFilters() {
  const weekdayChips = [
    { value: "all", label: "全" },
    ...WEEKDAYS.map((d) => ({ value: String(d.value), label: d.label })),
  ];

  const today = String(todayWeekday());

  els.weekdayFilters.innerHTML = weekdayChips
    .map((chip) => {
      const isToday = chip.value === today;
      return `
      <button
        type="button"
        class="chip${isToday ? " is-today" : ""}"
        role="tab"
        data-weekday="${chip.value}"
        aria-selected="${state.weekdayFilter === chip.value}"
        ${isToday ? 'title="今天"' : ""}
      >${chip.label}</button>`;
    })
    .join("");

  const statusChips = [
    { value: "all", label: "全部" },
    { value: "airing", label: "更新" },
    { value: "finished", label: "完结" },
    { value: "hiatus", label: "暂停" },
  ];

  els.statusFilters.innerHTML = statusChips
    .map(
      (chip) => `
      <button
        type="button"
        class="chip ${state.statusFilter === chip.value ? "is-active" : ""}"
        data-status="${chip.value}"
      >${chip.label}</button>`
    )
    .join("");
}

function filteredItems() {
  return state.items.filter((item) => {
    const weekdayOk =
      state.weekdayFilter === "all"
        ? true
        : item.weekday === Number(state.weekdayFilter);

    const statusOk =
      state.statusFilter === "all" ? true : item.status === state.statusFilter;

    return weekdayOk && statusOk;
  });
}

function renderSummary(items) {
  const airing = state.items.filter((i) => i.status === "airing").length;
  const today = state.items.filter((i) => i.weekday === todayWeekday()).length;
  els.summary.innerHTML = `
    <span>共 <strong>${state.items.length}</strong> 部</span>
    <span>更新中 <strong>${airing}</strong></span>
    <span>今日更新 <strong>${today}</strong></span>
    <span>当前显示 <strong>${items.length}</strong></span>
  `;
}

function progressPercent(item, episode) {
  return Math.min(100, Math.round((episode / item.totalEpisodes) * 100));
}

function renderBoard() {
  const items = filteredItems();
  renderSummary(items);

  const hasAny = state.items.length > 0;
  els.emptyState.hidden = hasAny;
  els.weekBoard.hidden = !hasAny;

  if (!hasAny) {
    els.weekBoard.innerHTML = "";
    return;
  }

  const today = todayWeekday();
  const grouped = Object.fromEntries(WEEKDAYS.map((d) => [d.value, []]));
  for (const item of items) grouped[item.weekday].push(item);

  for (const day of WEEKDAYS) {
    grouped[day.value].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }

  const showOnly =
    state.weekdayFilter === "all" ? null : Number(state.weekdayFilter);

  els.weekBoard.innerHTML = WEEKDAYS.map((day) => {
    const list = grouped[day.value];
    const hidden = showOnly !== null && day.value !== showOnly;
    const cards = list.length
      ? list
          .map((item) => {
            const status = statusMeta(item.status);
            const episode = effectiveEpisode(item);
            const airingDate = episodeAiringDate(item);
            const percent = progressPercent(item, episode);
            return `
              <button type="button" class="anime-item" data-id="${item.id}" aria-label="编辑 ${escapeHtml(item.name)}">
                <div class="anime-top">
                  <div class="anime-name">${escapeHtml(item.name)}</div>
                  <span class="badge ${status.badge}">${status.label}</span>
                </div>
                <div class="anime-meta">
                  <span>每周${day.short}</span>
                  <span>第 ${episode} / ${item.totalEpisodes} 集</span>
                  ${airingDate ? `<span>更新于 ${airingDate}</span>` : ""}
                </div>
                <div class="progress" aria-hidden="true">
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${percent}%"></div>
                  </div>
                </div>
              </button>`;
          })
          .join("")
      : `<p class="day-empty">暂无安排</p>`;

    return `
      <article class="day-column ${day.value === today ? "is-today" : ""} ${hidden ? "is-hidden" : ""}" data-day="${day.value}">
        <header class="day-head">
          <h2>${day.label}${day.value === today ? " · 今天" : ""}</h2>
          <span class="day-count">${list.length} 部</span>
        </header>
        <div class="anime-list">${cards}</div>
      </article>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function refreshEpisodeDateWarning() {
  const date = parseDate(els.fieldEpisodeDate.value);
  const weekday = Number(els.fieldWeekday.value);
  const mismatch = date && date.getDay() !== weekday;
  els.fieldEpisodeDateWarn.hidden = !mismatch;
  els.fieldEpisodeDateWarn.textContent = mismatch
    ? `该日期是周${weekdayMeta(date.getDay()).short}，与更新日周${weekdayMeta(weekday).short}不一致`
    : "";
}

function openCreate() {
  state.editingId = null;
  els.dialogTitle.textContent = "添加动漫";
  els.btnDelete.hidden = true;
  els.btnSave.textContent = "添加";
  els.form.reset();
  els.fieldId.value = "";
  els.fieldWeekday.value = String(todayWeekday());
  els.fieldStatus.value = "airing";
  els.fieldCurrent.value = "1";
  els.fieldCurrentDate.hidden = true;
  els.fieldCurrentDate.textContent = "";
  els.fieldEpisodeDate.max = todayDateString();
  els.fieldEpisodeDate.value = todayDateString();
  els.fieldEpisodeDateNote.hidden = true;
  els.fieldEpisodeDateNote.textContent = "";
  refreshEpisodeDateWarning();
  els.fieldTotal.value = "12";
  els.formError.hidden = true;
  els.dialog.showModal();
  requestAnimationFrame(() => els.fieldName.focus());
}

function openEdit(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;

  state.editingId = id;
  els.dialogTitle.textContent = "编辑动漫";
  els.btnDelete.hidden = false;
  els.btnSave.textContent = "保存";
  els.fieldId.value = item.id;
  els.fieldName.value = item.name;
  els.fieldWeekday.value = String(item.weekday);
  els.fieldStatus.value = item.status;
  els.fieldCurrent.value = String(effectiveEpisode(item));
  const airingDate = episodeAiringDate(item);
  els.fieldCurrentDate.hidden = !airingDate;
  els.fieldCurrentDate.textContent = airingDate ? `更新于 ${airingDate}` : "";
  const hasEpisodeDate = Boolean(item.episodeUpdatedAt);
  els.fieldEpisodeDate.max = todayDateString();
  els.fieldEpisodeDate.value = hasEpisodeDate && airingDate ? airingDate : todayDateString();
  els.fieldEpisodeDateNote.hidden = hasEpisodeDate;
  els.fieldEpisodeDateNote.textContent = hasEpisodeDate
    ? ""
    : "旧条目未记录更新日期，已默认今天作为基线日期，请按实际播出日调整";
  refreshEpisodeDateWarning();
  els.fieldTotal.value = String(item.totalEpisodes);
  els.formError.hidden = true;
  els.dialog.showModal();
  requestAnimationFrame(() => els.fieldName.focus());
}

function closeDialog() {
  if (els.dialog.open) els.dialog.close();
}

function readForm() {
  const name = els.fieldName.value.trim();
  const weekday = Number(els.fieldWeekday.value);
  const status = els.fieldStatus.value;
  const currentEpisode = Number(els.fieldCurrent.value);
  const totalEpisodes = Number(els.fieldTotal.value);
  const episodeUpdatedAt = els.fieldEpisodeDate.value;

  if (!name) return { error: "请填写动漫名称" };
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    return { error: "请选择更新时间" };
  }
  if (!STATUSES.some((s) => s.value === status)) {
    return { error: "请选择更新状态" };
  }
  if (!Number.isFinite(currentEpisode) || currentEpisode < 0) {
    return { error: "当前集数无效" };
  }
  if (!Number.isFinite(totalEpisodes) || totalEpisodes < 1) {
    return { error: "总集数至少为 1" };
  }
  if (currentEpisode > totalEpisodes) {
    return { error: "当前集数不能大于总集数" };
  }
  const episodeDate = parseDate(episodeUpdatedAt);
  if (!episodeDate) {
    return { error: "请选择当前集数更新日期" };
  }
  if (episodeDate > startOfToday()) {
    return { error: "当前集数更新日期不能晚于今天" };
  }

  const existing = state.editingId
    ? state.items.find((i) => i.id === state.editingId)
    : null;

  return {
    item: {
      id: state.editingId || uid(),
      name,
      weekday,
      status,
      currentEpisode,
      totalEpisodes,
      anchorDate: existing?.anchorDate ?? todayDateString(),
      episodeUpdatedAt,
    },
  };
}

function upsertItem(item) {
  const index = state.items.findIndex((i) => i.id === item.id);
  if (index >= 0) {
    state.items[index] = item;
    showToast("已保存修改");
  } else {
    state.items.unshift(item);
    showToast("已添加动漫");
  }
  saveItems();
  renderBoard();
}

function deleteItem(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  const ok = window.confirm(`确定删除「${item.name}」吗？`);
  if (!ok) return;
  state.items = state.items.filter((i) => i.id !== id);
  saveItems();
  closeDialog();
  renderBoard();
  showToast("已删除");
}

function bindEvents() {
  els.btnAdd.addEventListener("click", openCreate);
  els.btnEmptyAdd.addEventListener("click", openCreate);
  els.btnClose.addEventListener("click", closeDialog);
  els.btnCancel.addEventListener("click", closeDialog);
  els.btnUpdate?.addEventListener("click", applyUpdate);
  els.fieldEpisodeDate.addEventListener("input", refreshEpisodeDateWarning);
  els.fieldEpisodeDate.addEventListener("change", refreshEpisodeDateWarning);
  els.fieldWeekday.addEventListener("change", refreshEpisodeDateWarning);

  els.btnTheme.addEventListener("click", (event) => {
    event.stopPropagation();
    setThemePanelOpen(!state.themeOpen);
  });

  els.themeRail.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-theme]");
    if (!btn) return;
    applyTheme(btn.dataset.theme);
    setThemePanelOpen(false);
    showToast(`已切换为${THEMES.find((t) => t.id === btn.dataset.theme)?.name ?? "新皮肤"}`);
  });

  document.addEventListener("click", (event) => {
    if (!state.themeOpen) return;
    if (event.target.closest(".theme-wrap")) return;
    setThemePanelOpen(false);
  });

  els.weekdayFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-weekday]");
    if (!btn) return;
    state.weekdayFilter = btn.dataset.weekday;
    renderFilters();
    renderBoard();
  });

  els.statusFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-status]");
    if (!btn) return;
    state.statusFilter = btn.dataset.status;
    renderFilters();
    renderBoard();
  });

  els.weekBoard.addEventListener("click", (event) => {
    const card = event.target.closest("[data-id]");
    if (!card) return;
    openEdit(card.dataset.id);
  });

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = readForm();
    if (result.error) {
      els.formError.hidden = false;
      els.formError.textContent = result.error;
      return;
    }
    upsertItem(result.item);
    closeDialog();
  });

  els.btnDelete.addEventListener("click", () => {
    if (state.editingId) deleteItem(state.editingId);
  });

  els.dialog.addEventListener("click", (event) => {
    if (event.target === els.dialog) closeDialog();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      renderFilters();
      renderBoard();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.themeOpen) {
      setThemePanelOpen(false);
      return;
    }
    if (event.key === "Escape" && els.dialog.open) closeDialog();
  });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register("./sw.js", {
      scope: "./",
    });
    serviceWorkerRegistration = registration;
    hadServiceWorkerController = Boolean(navigator.serviceWorker.controller);

    registration.addEventListener("updatefound", () => {
      watchInstallingWorker(registration.installing);
    });

    if (registration.installing) watchInstallingWorker(registration.installing);
    if (registration.waiting) {
      if (hadServiceWorkerController) {
        showUpdatePrompt(registration.waiting);
      } else {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    }

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (updateReloadInProgress) return;
      if (!hadServiceWorkerController) {
        hadServiceWorkerController = true;
        return;
      }
      updateReloadInProgress = true;
      window.location.reload();
    });

    const checkForUpdate = () => {
      if (document.visibilityState !== "visible") return;
      registration.update().catch(() => {});
    };

    document.addEventListener("visibilitychange", checkForUpdate);
    window.setInterval(checkForUpdate, 30 * 60 * 1000);

    registration.update().catch((error) => {
      console.warn("Service worker update check failed:", error);
    });
  } catch (error) {
    console.warn("Service worker registration failed:", error);
  }
}

function init() {
  fillSelects();
  applyTheme(loadTheme());
  state.items = loadItems();
  bindEvents();
  renderFilters();
  renderBoard();
  registerServiceWorker();
}

init();
