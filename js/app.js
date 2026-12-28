const STORAGE_KEY = "anime-calendar:v1";

const WEEKDAYS = [
  { value: 1, label: "周一", short: "一" },
  { value: 2, label: "周二", short: "二" },
  { value: 3, label: "周三", short: "三" },
  { value: 4, label: "周四", short: "四" },
  { value: 5, label: "周五", short: "五" },
  { value: 6, label: "周六", short: "六" },
  { value: 0, label: "周日", short: "日" },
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
  fieldTotal: document.getElementById("field-total"),
  formError: document.getElementById("form-error"),
  btnAdd: document.getElementById("btn-add"),
  btnEmptyAdd: document.getElementById("btn-empty-add"),
  btnClose: document.getElementById("btn-close"),
  btnCancel: document.getElementById("btn-cancel"),
  btnDelete: document.getElementById("btn-delete"),
  btnSave: document.getElementById("btn-save"),
  toast: document.getElementById("toast"),
};

const state = {
  items: [],
  weekdayFilter: String(todayWeekday()),
  statusFilter: "all",
  editingId: null,
};

let toastTimer = 0;

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `a-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayWeekday() {
  return new Date().getDay();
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
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED));
      return structuredClone(SEED);
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return structuredClone(SEED);
    return parsed.map(normalizeItem).filter(Boolean);
  } catch {
    return structuredClone(SEED);
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function normalizeItem(item) {
  if (!item || typeof item !== "object") return null;
  const name = String(item.name ?? "").trim();
  if (!name) return null;

  const weekday = Number(item.weekday);
  const currentEpisode = Math.max(0, Number(item.currentEpisode) || 0);
  const totalEpisodes = Math.max(1, Number(item.totalEpisodes) || 1);
  const status = STATUSES.some((s) => s.value === item.status) ? item.status : "airing";

  return {
    id: String(item.id || uid()),
    name,
    weekday: Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 ? weekday : 1,
    currentEpisode: Math.min(currentEpisode, 9999),
    totalEpisodes: Math.min(totalEpisodes, 9999),
    status,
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
    { value: "all", label: "全部" },
    ...WEEKDAYS.map((d) => ({ value: String(d.value), label: d.label })),
  ];

  els.weekdayFilters.innerHTML = weekdayChips
    .map(
      (chip) => `
      <button
        type="button"
        class="chip"
        role="tab"
        data-weekday="${chip.value}"
        aria-selected="${state.weekdayFilter === chip.value}"
      >${chip.label}</button>`
    )
    .join("");

  const statusChips = [
    { value: "all", label: "全部状态" },
    ...STATUSES.map((s) => ({ value: s.value, label: s.label })),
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

function progressPercent(item) {
  return Math.min(100, Math.round((item.currentEpisode / item.totalEpisodes) * 100));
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
            const percent = progressPercent(item);
            return `
              <button type="button" class="anime-item" data-id="${item.id}" aria-label="编辑 ${escapeHtml(item.name)}">
                <div class="anime-top">
                  <div class="anime-name">${escapeHtml(item.name)}</div>
                  <span class="badge ${status.badge}">${status.label}</span>
                </div>
                <div class="anime-meta">
                  <span>每周${day.short}</span>
                  <span>第 ${item.currentEpisode} / ${item.totalEpisodes} 集</span>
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
  els.fieldCurrent.value = String(item.currentEpisode);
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

  return {
    item: {
      id: state.editingId || uid(),
      name,
      weekday,
      status,
      currentEpisode,
      totalEpisodes,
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

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && els.dialog.open) closeDialog();
  });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register("./sw.js", {
      scope: "./",
    });
    registration.update?.();
  } catch (error) {
    console.warn("Service worker registration failed:", error);
  }
}

function init() {
  fillSelects();
  state.items = loadItems();
  bindEvents();
  renderFilters();
  renderBoard();
  registerServiceWorker();
}

init();
