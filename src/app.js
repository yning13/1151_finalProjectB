import {
  calculateItem, calculateMeal, getDailySummary, getDateInTimezone, getRemaining,
  formatDateLabel, makeCatalogItem, makeId, shiftLocalDate, sortByOccurredAt,
} from "./domain.js";
import {
  DEFAULT_TIMEZONE, buildRecordTimeFields, resolveRecordTime, utcToZonedParts,
} from "./time.js";
import { FOOD_CATALOG, getFoodById, getFoodUnitOptions, searchFoods } from "./food-catalog.js";
import {
  deleteMeal, deleteWorkout, loadUserState, observeAuthState,
  saveMeal, saveProfile, saveWorkout, signInWithGoogle, signOutUser,
} from "./data-service.js";
import { isFirebaseConfigured } from "./firebase-config.js";
import { recognizeMealImage } from "./gemini-ai-service.js";
import { compressImage } from "./image-service.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const loginView = $("#login-view");
const appView = $("#app-view");
const mealDialog = $("#meal-dialog");
const workoutDialog = $("#workout-dialog");
const confirmDialog = $("#confirm-dialog");
const mealDialogContent = $("#meal-dialog-content");
const workoutDialogContent = $("#workout-dialog-content");
const confirmDialogContent = $("#confirm-dialog-content");

let session = null;
let userState = null;
let selectedDate = null;
let mealDraft = null;
let mealTab = "photo";
let mealSearchQuery = "";
let currentImageFile = null;
let currentImageUrl = null;
let pendingConfirm = null;
let toastTimer = null;

const MEAL_TYPES = ["早餐", "午餐", "晚餐", "點心"];
const MEAL_ICONS = { 早餐: "◒", 午餐: "◉", 晚餐: "◍", 點心: "✳" };
const WORKOUT_TYPES = ["戶外健走", "跑步", "瑜伽", "伸展放鬆", "重訓", "騎自行車", "游泳", "其他活動"];
const MANUAL_UNIT_OPTIONS = ["g", "ml", "份", "顆", "碗", "杯", "片"];
const WORKOUT_ICONS = { 戶外健走: "⌁", 跑步: "↗", 瑜伽: "✳", 伸展放鬆: "⌒", 重訓: "▤", 騎自行車: "⌁", 游泳: "≈", 其他活動: "＋" };
const MACRO_COLORS = [
  { key: "protein", color: "#7c9a82" },
  { key: "carbs", color: "#d89a68" },
  { key: "fat", color: "#9887ad" },
];
const NUTRIENTS = [
  { key: "protein", label: "蛋白質", color: "green" },
  { key: "carbs", label: "碳水化合物", color: "orange" },
  { key: "fat", label: "脂肪", color: "purple" },
];

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function activeTimezone() { return userState?.profile?.timezone || DEFAULT_TIMEZONE; }
function todayInUserTimezone() { return getDateInTimezone(new Date(), activeTimezone()); }
function timeInTimezone(timezone = activeTimezone()) { return utcToZonedParts(new Date(), timezone).time; }

async function setScreen(firebaseUser) {
  if (!firebaseUser) {
    session = null;
    userState = null;
    loginView.hidden = false;
    appView.hidden = true;
    return;
  }
  session = {
    uid: firebaseUser.uid,
    displayName: firebaseUser.displayName || "日常使用者",
    email: firebaseUser.email || "",
    photoURL: firebaseUser.photoURL || "",
  };
  userState = await loadUserState(session.uid);
  selectedDate = getDateInTimezone(new Date(), userState.profile?.timezone || DEFAULT_TIMEZONE);
  loginView.hidden = true;
  appView.hidden = false;
  if (!userState.profile) switchPage("settings");
  render();
}

function switchPage(page) {
  $$('[data-page-content]').forEach((element) => { element.hidden = element.dataset.pageContent !== page; });
  $$('[data-page]').forEach((button) => button.classList.toggle("active", button.dataset.page === page));
  const pageName = page === "settings" ? "個人設定" : "今日總覽";
  $("#page-label").textContent = pageName;
  if (page === "settings") fillProfileForm();
  $("#sidebar").classList.remove("sidebar-open");
}

function render() {
  if (!session || !userState) return;
  renderIdentity();
  renderProfileForm();
  renderDashboard();
}

function renderIdentity() {
  const name = userState.profile?.displayName || session.displayName || "日常使用者";
  const initial = [...name][0] || "日";
  $("#sidebar-name").textContent = name;
  $("#avatar").textContent = initial;
  $("#top-avatar").textContent = initial;
  $("#settings-avatar").textContent = initial;
  $("#settings-email").textContent = session.email;
  const hour = Number(timeInTimezone().slice(0, 2));
  $("#greeting").textContent = `${hour < 11 ? "早安" : hour < 17 ? "午安" : "晚安"}，${name}。`;
}

function fillProfileForm() {
  const profile = userState?.profile;
  $("#profile-name").value = profile?.displayName || session?.displayName || "";
  $("#profile-timezone").value = profile?.timezone || DEFAULT_TIMEZONE;
  $("#target-calories").value = profile?.dailyTargets?.calories ?? "";
  $("#target-protein").value = profile?.dailyTargets?.protein ?? "";
  $("#target-carbs").value = profile?.dailyTargets?.carbs ?? "";
  $("#target-fat").value = profile?.dailyTargets?.fat ?? "";
}

function renderProfileForm() {
  if (document.activeElement?.form?.id !== "profile-form") fillProfileForm();
}

function renderDashboard() {
  if (!selectedDate) selectedDate = todayInUserTimezone();
  const isToday = selectedDate === todayInUserTimezone();
  $("#selected-date").value = selectedDate;
  $("#date-kicker").textContent = isToday ? "YOUR DAILY JOURNAL" : formatDateLabel(selectedDate, { year: "numeric", month: "long", day: "numeric" }).toLocaleUpperCase("zh-TW");
  const summary = getDailySummary(userState, selectedDate);
  const targets = userState.profile?.dailyTargets || {};
  const calories = summary.nutrients.calories;
  const calorieTarget = Number(targets.calories) || 0;
  $("#calories-consumed").textContent = Math.round(calories).toLocaleString("zh-TW");
  $("#calories-goal").textContent = calorieTarget ? `${Math.round(calorieTarget).toLocaleString("zh-TW")} kcal` : "尚未設定";
  const remaining = getRemaining(calorieTarget, calories);
  $("#calorie-remaining").textContent = calorieTarget ? (remaining.isOver ? `已超過 ${Math.round(remaining.value)} kcal` : `還有 ${Math.round(remaining.value)} kcal 可以享用`) : "設定目標後查看進度";
  const percent = calorieTarget ? Math.round((calories / calorieTarget) * 100) : 0;
  $("#calorie-percent").textContent = calorieTarget ? `${percent}%` : "—";
  $("#calorie-track-fill").style.width = `${Math.min(percent, 100)}%`;
  $("#calorie-track-fill").setAttribute("aria-label", calorieTarget ? `已完成 ${percent}%` : "尚未設定每日目標");
  renderMacros(summary.nutrients, targets);
  renderCalorieTrend(selectedDate, Number(targets.calories) || 0);
  renderMeals(summary.meals);
  renderWorkouts(summary.workouts);
}

function renderCalorieTrend(endDate, calorieTarget) {
  const host = $("#calorie-trend-chart");
  const mealsByDate = new Map();
  const macrosByDate = new Map();

  // Match the dashboard's confirmed-meal rule and group strictly by the stored localDate.
  for (const meal of userState.meals || []) {
    if (meal.confirmed !== true || !/^\d{4}-\d{2}-\d{2}$/.test(meal.localDate || "")) continue;
    const total = calculateMeal(meal);
    mealsByDate.set(meal.localDate, (mealsByDate.get(meal.localDate) || 0) + total.calories);
    const macros = macrosByDate.get(meal.localDate) || { protein: 0, carbs: 0, fat: 0 };
    macros.protein += Number(total.protein) || 0;
    macros.carbs += Number(total.carbs) || 0;
    macros.fat += Number(total.fat) || 0;
    macrosByDate.set(meal.localDate, macros);
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const localDate = shiftLocalDate(endDate, index - 6);
    return {
      localDate,
      calories: mealsByDate.get(localDate) || 0,
      hasRecords: mealsByDate.has(localDate),
      macros: macrosByDate.get(localDate) || { protein: 0, carbs: 0, fat: 0 },
      label: String(Number(localDate.slice(8))),
    };
  });

  const maxCalories = Math.max(500, calorieTarget, ...days.map((day) => day.calories));
  const axisMax = Math.ceil(maxCalories / 500) * 500;
  const width = Math.max(300, Math.min(720, Math.floor(host.clientWidth || 310)));
  const wide = width > 420;
  const chart = { width, height: wide ? 250 : 218, left: 44, right: width - 8, top: 22, bottom: wide ? 200 : 166 };
  const plotHeight = chart.bottom - chart.top;
  const plotWidth = chart.right - chart.left;
  const yFor = (value) => chart.bottom - (value / axisMax) * plotHeight;
  const slotWidth = plotWidth / days.length;
  const barWidth = Math.min(21, slotWidth * 0.58);
  const ticks = [0, axisMax / 2, axisMax];

  const grid = ticks.map((value) => {
    const y = yFor(value);
    return `<g><line x1="${chart.left}" y1="${y}" x2="${chart.right}" y2="${y}" stroke="#e3e8e0" stroke-width="1" /><text x="${chart.left - 7}" y="${y + 5}" text-anchor="end" fill="#536158" font-size="14">${Math.round(value).toLocaleString("zh-TW")}</text></g>`;
  }).join("");

  const bars = days.map((day, index) => {
    const center = chart.left + slotWidth * (index + 0.5);
    const barX = center - barWidth / 2;
    const valueY = yFor(day.calories);
    const barHeight = Math.max(0, chart.bottom - valueY);
    const emptyColumn = `<rect x="${barX}" y="${chart.top}" width="${barWidth}" height="${plotHeight}" rx="4" fill="#f1f3ee" stroke="#cbd5cb" stroke-width="1" />`;
    // 三大營養素以 4/4/9 kcal/g 換算熱量占比，再按當日總熱量等比例分配柱高。
    const macroKcal = { protein: day.macros.protein * 4, carbs: day.macros.carbs * 4, fat: day.macros.fat * 9 };
    const macroSum = macroKcal.protein + macroKcal.carbs + macroKcal.fat;
    let valueBar = "";
    if (day.hasRecords && barHeight > 0) {
      if (macroSum > 0) {
        const clipId = `trend-clip-${index}`;
        let cursor = chart.bottom;
        const segments = MACRO_COLORS.map(({ key, color }) => {
          const segmentHeight = barHeight * (macroKcal[key] / macroSum);
          cursor -= segmentHeight;
          return segmentHeight > 0 ? `<rect x="${barX}" y="${cursor}" width="${barWidth}" height="${segmentHeight}" fill="${color}" />` : "";
        }).join("");
        valueBar = `<clipPath id="${clipId}"><rect x="${barX}" y="${valueY}" width="${barWidth}" height="${barHeight}" rx="4" /></clipPath><g clip-path="url(#${clipId})">${segments}</g>`;
      } else {
        valueBar = `<rect x="${barX}" y="${valueY}" width="${barWidth}" height="${barHeight}" rx="4" fill="#34594c" />`;
      }
    }
    const valueLabel = day.hasRecords
      ? `<text x="${center}" y="${Math.max(chart.top + 13, valueY - 7)}" text-anchor="middle" fill="#263f35" font-size="14" font-weight="700">${Math.round(day.calories).toLocaleString("zh-TW")}</text>`
      : "";
    const dateLabel = `<text x="${center}" y="${chart.bottom + 23}" text-anchor="middle" fill="#536158" font-size="14" font-weight="600">${esc(day.label)}</text>`;
    const title = `<title>${esc(day.localDate)}：${day.hasRecords ? `${Math.round(day.calories).toLocaleString("zh-TW")} kcal（蛋白質 ${day.macros.protein.toFixed(0)} g、碳水 ${day.macros.carbs.toFixed(0)} g、脂肪 ${day.macros.fat.toFixed(0)} g）` : "沒有餐點紀錄"}</title>`;
    return `<g>${title}${emptyColumn}${valueBar}${valueLabel}${dateLabel}</g>`;
  }).join("");

  const goalLine = calorieTarget > 0
    ? `<g><line x1="${chart.left}" y1="${yFor(calorieTarget)}" x2="${chart.right}" y2="${yFor(calorieTarget)}" stroke="#b45f45" stroke-width="2" stroke-dasharray="6 4" /><text x="${chart.left + 4}" y="${Math.max(chart.top + 13, yFor(calorieTarget) - 6)}" text-anchor="start" fill="#934b36" font-size="14" font-weight="700" paint-order="stroke" stroke="#fffefa" stroke-width="4" stroke-linejoin="round">目標 ${Math.round(calorieTarget).toLocaleString("zh-TW")}</text></g>`
    : "";

  host.innerHTML = `<svg style="display:block; width:100%; max-width:${width}px; height:auto; margin:0 auto; overflow:visible; font-family:inherit;" viewBox="0 0 ${chart.width} ${chart.height}" role="img" aria-labelledby="trend-svg-title trend-svg-desc" xmlns="http://www.w3.org/2000/svg"><title id="trend-svg-title">近 7 天熱量趨勢</title><desc id="trend-svg-desc">${days.map((day) => `${day.localDate} ${day.hasRecords ? `${Math.round(day.calories)} 大卡` : "無紀錄"}`).join("；")}${calorieTarget > 0 ? `；每日目標 ${Math.round(calorieTarget)} 大卡` : "；尚未設定每日目標"}</desc>${grid}${bars}${goalLine}</svg>`;
  $("#calorie-trend-period").textContent = `${formatDateLabel(days[0].localDate, { month: "numeric", day: "numeric" })} – ${formatDateLabel(days[6].localDate, { month: "numeric", day: "numeric" })}`;
}

function renderMacros(consumed, targets) {
  $("#macro-list").innerHTML = NUTRIENTS.map(({ key, label, color }) => {
    const value = Number(consumed[key]) || 0;
    const target = Number(targets[key]) || 0;
    const remaining = getRemaining(target, value);
    const percent = target ? Math.round((value / target) * 100) : 0;
    const targetCopy = target ? `${Math.round(target)} g` : "尚未設定";
    const detail = target ? (remaining.isOver ? `已超過 ${remaining.value.toFixed(1)} g` : `還有 ${remaining.value.toFixed(1)} g`) : "設定目標後查看進度";
    return `<div class="macro-item"><div class="macro-top"><span class="macro-label"><i class="macro-dot ${color}"></i>${label}</span><strong>${value.toFixed(1)} / ${targetCopy}</strong></div><div class="mini-track"><span style="width:${Math.min(percent, 100)}%"></span></div><span class="macro-sub">${detail}</span></div>`;
  }).join("");
}

function renderMeals(meals) {
  $("#meal-count").textContent = meals.length;
  const host = $("#meal-list");
  if (!meals.length) {
    host.innerHTML = `<div class="empty-state"><span class="empty-icon">◌</span><strong>這一天還沒有餐點紀錄</strong><p>記下今天吃了什麼，慢慢了解自己的日常。</p><button class="text-button" data-action="add-meal">新增第一筆餐點 ↗</button></div>`;
    return;
  }
  const displayTimezone = activeTimezone();
  const sorted = sortByOccurredAt(meals, displayTimezone);
  host.innerHTML = MEAL_TYPES.filter((type) => sorted.some((meal) => meal.mealType === type)).map((type) => {
    const group = sorted.filter((meal) => meal.mealType === type);
    return `<div class="meal-group"><div class="meal-group-title">${type}<span>${group.length} 份紀錄</span></div>${group.map((meal) => {
      const total = calculateMeal(meal);
      const labels = meal.items.map((item) => item.name).join("、");
      const source = meal.items.some((item) => item.source === "ai") ? "AI 影像估算 · 已確認" : meal.items.some((item) => item.source === "manual") ? "手動輸入" : "食物目錄";
      const display = resolveRecordTime(meal, displayTimezone);
      return `<article class="meal-row"><div class="meal-symbol">${MEAL_ICONS[type] || "◌"}</div><div class="meal-copy"><div class="meal-name">${esc(labels || "未命名餐點")}</div><div class="meal-meta">${esc(display.time || "時間未記錄")} · ${source}</div></div><div class="meal-kcal">${Math.round(total.calories)} <small>kcal</small></div><div class="meal-actions"><button data-action="edit-meal" data-id="${esc(meal.id)}" type="button" title="編輯餐點" aria-label="編輯餐點">✎</button><button data-action="delete-meal" data-id="${esc(meal.id)}" type="button" title="刪除餐點" aria-label="刪除餐點">×</button></div></article>`;
    }).join("")}</div>`;
  }).join("");
}

function renderWorkouts(workouts) {
  $("#workout-count").textContent = workouts.length;
  const host = $("#workout-list");
  if (!workouts.length) {
    host.innerHTML = `<div class="empty-state workout-empty"><span class="empty-icon">⌁</span><strong>今天還沒有活動紀錄</strong><p>任何一點活動，都是照顧自己的累積。</p><button class="text-button" data-action="add-workout">記錄一項活動 ↗</button></div>`;
    return;
  }
  const displayTimezone = activeTimezone();
  const sorted = sortByOccurredAt(workouts, displayTimezone);
  host.innerHTML = sorted.map((workout) => {
    const display = resolveRecordTime(workout, displayTimezone);
    return `<article class="workout-row"><div class="workout-symbol">${WORKOUT_ICONS[workout.activityType] || "⌁"}</div><div><div class="workout-name">${esc(workout.activityType)}</div><div class="workout-meta">${esc(display.time || "時間未記錄")} · ${esc({ low: "輕度", medium: "中等", high: "較高" }[workout.intensity] || workout.intensity)}</div></div><div class="workout-duration">${Number(workout.durationMinutes)} 分鐘</div><div class="workout-actions"><button data-action="edit-workout" data-id="${esc(workout.id)}" type="button" title="編輯活動" aria-label="編輯活動">✎</button><button data-action="delete-workout" data-id="${esc(workout.id)}" type="button" title="刪除活動" aria-label="刪除活動">×</button></div></article>`;
  }).join("");
}

function notify(message, kind = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${kind === "error" ? "error" : ""}`;
  toast.textContent = message;
  $("#toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 3000);
}

function mealTypeOptions(selected) {
  return MEAL_TYPES.map((type) => `<option value="${type}" ${type === selected ? "selected" : ""}>${type}</option>`).join("");
}

function openMealDialog(meal = null) {
  if (meal) {
    const resolved = resolveRecordTime(meal, activeTimezone());
    mealDraft = {
      ...structuredClone(meal),
      timezone: resolved.timezone,
      localDate: resolved.localDate,
      time: resolved.time,
    };
  } else {
    const timezone = activeTimezone();
    mealDraft = {
      id: makeId("meal"),
      mealType: "午餐",
      localDate: selectedDate || todayInUserTimezone(),
      time: timeInTimezone(timezone),
      timezone,
      items: [],
      source: "manual",
      confirmed: false,
    };
  }
  mealTab = meal ? "search" : "photo";
  mealSearchQuery = "";
  currentImageFile = null;
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
  currentImageUrl = null;
  renderMealDialog();
  if (!mealDialog.open) mealDialog.showModal();
}

function renderMealDialog() {
  if (!mealDraft) return;
  const isEdit = userState.meals.some((meal) => meal.id === mealDraft.id);
  const tabs = [ ["photo", "照片辨識"], ["search", "搜尋食物"], ["manual", "手動輸入"] ];
  let panel = "";
  if (mealTab === "photo") {
    panel = `<div class="photo-drop" id="photo-drop"><input id="meal-photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="選擇餐點照片" />${currentImageUrl ? `<img class="image-preview" src="${currentImageUrl}" alt="所選餐點照片預覽" />` : `<span class="upload-symbol">⌁</span><strong>選一張照片，開始整理這餐</strong><span>JPG、PNG 或 WebP · 單張小於 5 MB</span>`}<button class="button button-outline button-small" data-action="choose-photo" type="button">${currentImageUrl ? "更換照片" : "選擇照片"}</button></div><p class="photo-note">照片會傳送至 Google Gemini 進行辨識。辨識結果為估算候選，請依實際餐點調整。</p><div id="ai-status" aria-live="polite"></div><div class="ai-action-row"><p class="muted">辨識結果不會自動加入紀錄。</p><button id="run-recognition" class="button button-dark button-small" type="button" ${currentImageFile ? "" : "disabled"}>✳ AI 影像辨識</button></div>`;
  } else if (mealTab === "search") {
    panel = `<label class="search-box"><span>⌕</span><input id="food-search" type="search" value="${esc(mealSearchQuery)}" placeholder="搜尋常見食物，例如：雞蛋、地瓜" autocomplete="off" /></label><div id="food-results" class="food-results">${renderFoodResults(searchFoods(mealSearchQuery))}</div><p class="photo-note">標示「食藥署資料庫」的食物，數值取自衛福部食藥署食品營養成分資料庫（資料集更新日 2026-10-05），多為生重或乾重；標示「示範資料」的項目尚未核實。</p>`;
  } else {
    panel = `<form id="manual-food-form"><div class="manual-grid"><label class="field"><span>食物名稱</span><input name="name" maxlength="60" required placeholder="例如：家常燉蔬菜" /></label><label class="field"><span>份量</span><div class="input-unit"><input class="amount-unit-value" name="amount" type="number" min="0.1" max="10000" step="0.1" value="1" required /><select class="unit-select" name="unit" aria-label="手動食物份量單位">${MANUAL_UNIT_OPTIONS.map((unit) => `<option value="${unit}" ${unit === "份" ? "selected" : ""}>${unit}</option>`).join("")}</select></div></label><label class="field"><span>熱量</span><div class="input-unit"><input name="calories" type="number" min="0" max="10000" step="0.1" value="0" required /><span>kcal</span></div></label><label class="field"><span>蛋白質</span><div class="input-unit"><input name="protein" type="number" min="0" max="1000" step="0.1" value="0" required /><span>g</span></div></label><label class="field"><span>碳水化合物</span><div class="input-unit"><input name="carbs" type="number" min="0" max="1500" step="0.1" value="0" required /><span>g</span></div></label><label class="field"><span>脂肪</span><div class="input-unit"><input name="fat" type="number" min="0" max="500" step="0.1" value="0" required /><span>g</span></div></label></div><div class="form-actions"><button class="button button-outline button-small" type="submit">加入手動食物 <span>＋</span></button><span class="muted">營養值以所選單位與份量為基準，不會自動換算。</span></div></form>`;
  }
  mealDialogContent.innerHTML = `<div class="dialog-title-row"><div><span class="eyebrow">${isEdit ? "EDIT YOUR MEAL" : "ADD A MEAL"}</span><h2 id="meal-dialog-title">${isEdit ? "編輯餐點" : "記下一餐"}</h2><p>先整理餐點內容，確認後才會加入每日紀錄。</p></div><span class="demo-service-tag">Gemini 影像辨識</span></div><div class="meal-meta-form"><label class="field compact"><span>餐別</span><select id="draft-meal-type">${mealTypeOptions(mealDraft.mealType)}</select></label><label class="field compact"><span>用餐日期</span><input id="draft-meal-date" type="date" value="${esc(mealDraft.localDate)}" required /></label><label class="field compact"><span>時間</span><input id="draft-meal-time" type="time" value="${esc(mealDraft.time)}" required /></label></div><section class="draft-section"><div class="draft-header"><strong>這餐的食物 <span class="count-badge">${mealDraft.items.length}</span></strong><span>修改份量會同步更新營養值</span></div><div class="draft-list">${renderDraftRows()}</div>${mealDraft.items.length ? `<div class="draft-totals"><span>熱量 <strong>${Math.round(calculateMeal(mealDraft).calories)} kcal</strong></span><span>蛋白質 <strong>${calculateMeal(mealDraft).protein.toFixed(1)} g</strong></span><span>碳水 <strong>${calculateMeal(mealDraft).carbs.toFixed(1)} g</strong></span><span>脂肪 <strong>${calculateMeal(mealDraft).fat.toFixed(1)} g</strong></span></div>` : ""}</section><div class="meal-tabs" role="tablist" aria-label="新增食物方式">${tabs.map(([key, label]) => `<button class="meal-tab ${mealTab === key ? "active" : ""}" role="tab" aria-selected="${mealTab === key}" data-meal-tab="${key}" type="button">${label}</button>`).join("")}</div><div class="meal-tab-panel">${panel}</div><div class="dialog-actions"><button class="button button-quiet button-small" data-action="cancel-meal" type="button">取消</button><div class="dialog-actions-right">${isEdit ? `<button class="button button-danger button-small" data-action="delete-meal-from-dialog" type="button">刪除餐點</button>` : ""}<button class="button button-dark button-small" data-action="save-meal" type="button" ${mealDraft.items.length ? "" : "disabled"}>${isEdit ? "儲存變更" : "確認並加入"} <span>↗</span></button></div></div>`;
}

function renderFoodResults(foods) {
  if (!foods.length) return `<div class="draft-empty">找不到相符項目。你可以改用手動輸入。</div>`;
  return foods.map((food) => `<button class="food-result" data-action="add-catalog-food" data-food-id="${esc(food.id)}" type="button"><span><strong>${esc(food.name)}</strong><small>${esc(food.category)} · 每 ${food.baseAmount} ${esc(food.unit)} · ${food.verified ? "食藥署資料庫" : "示範資料（未核實）"}</small></span><span class="food-energy">${food.calories} kcal</span></button>`).join("");
}

function renderDraftRows() {
  if (!mealDraft.items.length) return `<div class="draft-empty">尚未加入食物。可搜尋目錄、手動輸入，或使用照片辨識。</div>`;
  return mealDraft.items.map((item, index) => {
    const linkedFood = getFoodById(item.foodId);
    const totals = calculateItem(item);
    const unitOptions = linkedFood ? getFoodUnitOptions(linkedFood) : MANUAL_UNIT_OPTIONS.map((label) => ({ label, baseUnitsPerUnit: 1 }));
    const canChangeUnit = !linkedFood || unitOptions.length > 1;
    const unitControl = canChangeUnit
      ? `<select data-item-unit aria-label="食物份量單位">${unitOptions.map((option) => `<option value="${esc(option.label)}" ${item.unit === option.label ? "selected" : ""}>${esc(option.label)}</option>`).join("")}</select>`
      : `<span class="draft-unit-static">${esc(item.unit)}</span>`;
    const reviewWarning = item.requiresNutrientReview
      ? `<p class="unit-review-warning" data-unit-review-warning>單位已變更，請依目前 ${Number(item.amount)} ${esc(item.unit)} 重新輸入熱量與三大營養素。完成前份量不可調整。</p>`
      : "";
    return `<article class="draft-row ${linkedFood ? "" : "draft-row-custom"}" data-draft-index="${index}"><label><span>食物名稱</span><input data-item-name value="${esc(item.name)}" maxlength="60" aria-label="食物名稱" /></label><label><span>份量</span><div class="draft-amount-control"><input data-item-amount type="number" min="0.1" max="10000" step="0.1" value="${Number(item.amount)}" ${item.requiresNutrientReview ? "disabled" : ""} aria-label="食物份量（${esc(item.unit)}）" />${unitControl}</div></label><label class="draft-food-select-wrap"><span>營養來源</span><select data-item-food aria-label="選擇食物營養資料"><option value="">手動</option>${FOOD_CATALOG.map((food) => `<option value="${esc(food.id)}" ${item.foodId === food.id ? "selected" : ""}>${esc(food.name)}</option>`).join("")}</select></label><div class="draft-kcal">${Math.round(totals.calories)} kcal</div><button class="remove-draft" data-action="remove-draft-item" data-index="${index}" type="button" aria-label="移除此食物">×</button>${!linkedFood ? `<div class="custom-nutrients">${reviewWarning}<label>熱量 <input data-item-nutrient="calories" type="number" min="0" step="0.1" value="${item.requiresNutrientReview && !item.nutrientReviewKeys?.includes("calories") ? "" : Number(item.nutrientsPerBase.calories).toFixed(1)}" /></label><label>蛋白質 <input data-item-nutrient="protein" type="number" min="0" step="0.1" value="${item.requiresNutrientReview && !item.nutrientReviewKeys?.includes("protein") ? "" : Number(item.nutrientsPerBase.protein).toFixed(1)}" /></label><label>碳水 <input data-item-nutrient="carbs" type="number" min="0" step="0.1" value="${item.requiresNutrientReview && !item.nutrientReviewKeys?.includes("carbs") ? "" : Number(item.nutrientsPerBase.carbs).toFixed(1)}" /></label><label>脂肪 <input data-item-nutrient="fat" type="number" min="0" step="0.1" value="${item.requiresNutrientReview && !item.nutrientReviewKeys?.includes("fat") ? "" : Number(item.nutrientsPerBase.fat).toFixed(1)}" /></label></div>` : ""}</article>`;
  }).join("");
}

function addCatalogFood(foodId, source = "search") {
  const food = getFoodById(foodId);
  if (!food) return;
  mealDraft.items.push(makeCatalogItem(food, food.baseAmount, source));
  if (source === "search") mealDraft.source = "search";
  renderMealDialog();
}

function syncDraftFromDialog() {
  if (!mealDraft) return false;
  mealDraft.mealType = $("#draft-meal-type")?.value || mealDraft.mealType;
  mealDraft.localDate = $("#draft-meal-date")?.value || mealDraft.localDate;
  mealDraft.time = $("#draft-meal-time")?.value || mealDraft.time;
  for (const row of $$(".draft-row", mealDialogContent)) {
    const index = Number(row.dataset.draftIndex);
    const item = mealDraft.items[index];
    if (!item) continue;
    item.name = $("[data-item-name]", row).value.trim();
    item.amount = Number($("[data-item-amount]", row).value);
    if (!item.name || !(item.amount > 0)) return false;
    for (const input of $$('[data-item-nutrient]', row)) item.nutrientsPerBase[input.dataset.itemNutrient] = Number(input.value) || 0;
  }
  return Boolean(mealDraft.localDate && mealDraft.time);
}

async function saveCurrentMeal() {
  if (!syncDraftFromDialog()) {
    notify("請填寫有效的食物名稱、份量、日期與時間。", "error");
    return;
  }
  if (!mealDraft.items.length) {
    notify("請先新增至少一項食物。", "error");
    return;
  }
  if (mealDraft.items.some((item) => item.requiresNutrientReview)) {
    notify("更改單位後，請依新單位重新輸入該食物的熱量與三大營養素。", "error");
    return;
  }
  const timeFields = buildRecordTimeFields(
    mealDraft.localDate,
    mealDraft.time,
    mealDraft.timezone || activeTimezone(),
  );
  mealDraft.items = mealDraft.items.map((item) => ({ ...item, name: item.name.trim(), amount: Number(item.amount) }));
  mealDraft.source = mealDraft.items.some((item) => item.source === "ai") ? "ai" : mealDraft.items.some((item) => item.source === "manual") ? "manual" : "search";
  Object.assign(mealDraft, timeFields);
  mealDraft.eatenAt = `${timeFields.localDate}T${timeFields.time}:00`;
  await saveMeal(session.uid, mealDraft);
  userState = await loadUserState(session.uid);
  selectedDate = mealDraft.localDate;
  closeMealDialog();
  render();
  notify("餐點已加入這一天的紀錄。");
}

function closeMealDialog() {
  if (mealDialog.open) mealDialog.close();
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
  currentImageUrl = null;
  currentImageFile = null;
  mealDraft = null;
  mealSearchQuery = "";
}

function setMealTab(tab) {
  if (!syncDraftFromDialog()) return notify("請先修正名稱或份量欄位。", "error");
  mealTab = tab;
  renderMealDialog();
}

async function runRecognition(button) {
  if (!currentImageFile || !syncDraftFromDialog()) return notify("請先選擇照片並確認餐點時間。", "error");
  const status = $("#ai-status");
  button.disabled = true;
  status.innerHTML = `<div class="ai-loading"><i class="spinner"></i><span>正在透過 Google Gemini 辨識照片中的餐點…</span></div>`;
  try {
    const preparedImage = await compressImage(currentImageFile);
    const result = await recognizeMealImage(preparedImage);
    mealDraft.items = result.items;
    mealDraft.source = "ai";
    renderMealDialog();
    $("#ai-status").innerHTML = `<p class="photo-note">${esc(result.note)}</p>`;
  } catch (error) {
    status.innerHTML = `<p class="form-error">${esc(error.message || "影像辨識失敗")} 你仍可搜尋或手動輸入。</p>`;
    button.disabled = false;
  }
}

function openWorkoutDialog(workout = null) {
  const editing = Boolean(workout);
  let record;
  if (workout) {
    const resolved = resolveRecordTime(workout, activeTimezone());
    record = {
      ...workout,
      timezone: resolved.timezone,
      localDate: resolved.localDate,
      time: resolved.time,
    };
  } else {
    const timezone = activeTimezone();
    record = {
      id: makeId("workout"),
      activityType: "戶外健走",
      localDate: selectedDate || todayInUserTimezone(),
      time: timeInTimezone(timezone),
      timezone,
      durationMinutes: "",
      intensity: "medium",
      note: "",
    };
  }
  workoutDialogContent.innerHTML = `<span class="eyebrow">${editing ? "EDIT ACTIVITY" : "A MOMENT OF MOVEMENT"}</span><h2 class="workout-dialog-title" id="workout-dialog-title">${editing ? "編輯活動紀錄" : "記錄一項活動"}</h2><p class="workout-subtitle">記下活動本身，不計算運動消耗熱量。</p><form id="workout-form" class="workout-form" data-id="${esc(record.id)}" data-timezone="${esc(record.timezone)}"><label class="field"><span>活動類型</span><select name="activityType" required>${WORKOUT_TYPES.map((type) => `<option value="${type}" ${record.activityType === type ? "selected" : ""}>${type}</option>`).join("")}</select></label><label class="field"><span>日期</span><input name="localDate" type="date" value="${esc(record.localDate)}" required /></label><label class="field"><span>開始時間</span><input name="time" type="time" value="${esc(record.time || "")}" required /></label><label class="field"><span>持續時間</span><div class="input-unit"><input name="durationMinutes" type="number" min="1" max="1440" step="1" value="${esc(record.durationMinutes)}" required placeholder="例如 30" /><span>分鐘</span></div></label><label class="field"><span>活動強度</span><select name="intensity" required><option value="low" ${record.intensity === "low" ? "selected" : ""}>輕度</option><option value="medium" ${record.intensity === "medium" ? "selected" : ""}>中等</option><option value="high" ${record.intensity === "high" ? "selected" : ""}>較高</option></select></label><label class="field"><span>備註（選填）</span><input name="note" maxlength="120" value="${esc(record.note || "")}" placeholder="例如：河濱步道" /></label><div class="workout-form-actions"><button class="button button-dark button-small" type="submit">${editing ? "儲存變更" : "儲存活動"} ↗</button></div></form>`;
  if (!workoutDialog.open) workoutDialog.showModal();
}

function askConfirm({ title, copy, confirmText = "確認刪除", danger = true, action }) {
  pendingConfirm = action;
  confirmDialogContent.innerHTML = `<h2 class="confirm-title">${esc(title)}</h2><p class="confirm-copy">${esc(copy)}</p><div class="confirm-actions"><button class="button button-outline button-small" data-action="cancel-confirm" type="button">取消</button><button class="button ${danger ? "button-danger" : "button-dark"} button-small" data-action="accept-confirm" type="button">${esc(confirmText)}</button></div>`;
  if (!confirmDialog.open) confirmDialog.showModal();
}

async function deleteMealById(mealId) {
  const meal = userState.meals.find((item) => item.id === mealId);
  if (!meal) return;
  askConfirm({ title: "刪除這筆餐點？", copy: "刪除後會從這一天的營養統計中移除。", action: async () => {
    await deleteMeal(session.uid, mealId);
    userState = await loadUserState(session.uid);
    render();
    notify("餐點紀錄已刪除。");
  } });
}

function deleteWorkoutById(workoutId) {
  askConfirm({ title: "刪除這項活動？", copy: "這項活動會從所屬日期的活動紀錄中移除。", action: async () => {
    await deleteWorkout(session.uid, workoutId);
    userState = await loadUserState(session.uid);
    render();
    notify("活動紀錄已刪除。");
  } });
}

async function handleClick(event) {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.matches("[data-page]")) return switchPage(target.dataset.page);
  if (target.matches("[data-go-settings], #top-avatar")) return switchPage("settings");
  if (target.id === "google-login") {
    if (!isFirebaseConfigured) return notify("Firebase 尚未設定，請先依 README 填入專案的 Web App 設定。", "error");
    target.disabled = true;
    try {
      await signInWithGoogle();
    } finally {
      target.disabled = false;
    }
    return;
  }
  if (target.id === "sign-out" || target.id === "settings-sign-out" || target.id === "topbar-sign-out") {
    await signOutUser(); return;
  }
  if (target.id === "add-meal" || target.dataset.action === "add-meal") return openMealDialog();
  if (target.id === "add-workout" || target.dataset.action === "add-workout") return openWorkoutDialog();
  if (target.id === "prev-day" || target.id === "next-day") {
    selectedDate = shiftLocalDate(selectedDate, target.id === "prev-day" ? -1 : 1);
    return renderDashboard();
  }
  if (target.id === "mobile-menu") {
    $("#sidebar").classList.toggle("sidebar-open");
    return;
  }
  if (target.matches("[data-meal-tab]")) return setMealTab(target.dataset.mealTab);
  if (target.dataset.action === "choose-photo") return $("#meal-photo")?.click();
  if (target.id === "run-recognition") return runRecognition(target);
  if (target.dataset.action === "add-catalog-food") {
    const valid = syncDraftFromDialog();
    if (!valid) return notify("請先修正餐點日期與時間。", "error");
    return addCatalogFood(target.dataset.foodId, "search");
  }
  if (target.dataset.action === "remove-draft-item") {
    syncDraftFromDialog();
    mealDraft.items.splice(Number(target.dataset.index), 1);
    return renderMealDialog();
  }
  if (target.dataset.action === "save-meal") return saveCurrentMeal();
  if (target.dataset.action === "cancel-meal") return closeMealDialog();
  if (target.dataset.action === "edit-meal") {
    const meal = userState.meals.find((item) => item.id === target.dataset.id);
    if (meal) openMealDialog(meal);
    return;
  }
  if (target.dataset.action === "delete-meal") return deleteMealById(target.dataset.id);
  if (target.dataset.action === "delete-meal-from-dialog") {
    const id = mealDraft.id;
    closeMealDialog();
    return deleteMealById(id);
  }
  if (target.dataset.action === "edit-workout") {
    const workout = userState.workouts.find((item) => item.id === target.dataset.id);
    if (workout) openWorkoutDialog(workout);
    return;
  }
  if (target.dataset.action === "delete-workout") return deleteWorkoutById(target.dataset.id);
  if (target.dataset.action === "cancel-confirm") { pendingConfirm = null; return confirmDialog.close(); }
  if (target.dataset.action === "accept-confirm") {
    const action = pendingConfirm; pendingConfirm = null; confirmDialog.close(); await action?.(); return;
  }
}

function handleChange(event) {
  if (event.target.id === "selected-date") {
    selectedDate = event.target.value || todayInUserTimezone();
    return renderDashboard();
  }
  if (event.target.id === "meal-photo") {
    const file = event.target.files?.[0];
    if (!file) return;
    currentImageFile = file;
    if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
    currentImageUrl = URL.createObjectURL(file);
    renderMealDialog();
    return;
  }
  if (event.target.matches("[data-item-food]")) {
    const row = event.target.closest(".draft-row");
    const item = mealDraft.items[Number(row.dataset.draftIndex)];
    const food = getFoodById(event.target.value);
    if (food) {
      const next = makeCatalogItem(food, food.baseAmount, item.source === "ai" ? "ai" : "search");
      next.id = item.id;
      mealDraft.items[Number(row.dataset.draftIndex)] = next;
    } else {
      if (!item.foodId) return;
      const existingTotals = calculateItem(item);
      const amount = Number($("[data-item-amount]", row).value) || item.baseAmount || 1;
      const linkedFood = getFoodById(item.foodId);
      const baseAmount = amount * (Number(item.unitConversionFactor) || 1);
      mealDraft.items[Number(row.dataset.draftIndex)] = { ...item, foodId: null, source: "manual", baseAmount, amount: baseAmount, unit: linkedFood?.unit || item.unit, unitConversionFactor: 1, nutrientsPerBase: existingTotals, aiEstimate: null, requiresNutrientReview: false };
    }
    return renderMealDialog();
  }
  if (event.target.matches("[data-item-unit]")) {
    const row = event.target.closest(".draft-row");
    const index = Number(row.dataset.draftIndex);
    const item = mealDraft.items[index];
    const nextUnit = event.target.value;
    if (item.foodId) {
      const food = getFoodById(item.foodId);
      const selected = getFoodUnitOptions(food).find((option) => option.label === nextUnit);
      if (!selected) return;
      const previousFactor = Number(item.unitConversionFactor) || 1;
      const nextFactor = Number(selected.baseUnitsPerUnit) || 1;
      const baseQuantity = Number(item.amount) * previousFactor;
      item.unit = selected.label;
      item.unitConversionFactor = nextFactor;
      item.amount = baseQuantity / nextFactor;
    } else if (item.unit !== nextUnit) {
      item.unit = nextUnit;
      item.unitConversionFactor = 1;
      item.baseAmount = Number(item.amount);
      item.nutrientsPerBase = { calories: 0, protein: 0, carbs: 0, fat: 0 };
      item.requiresNutrientReview = true;
      item.nutrientReviewKeys = [];
    }
    renderMealDialog();
    if (item.requiresNutrientReview) notify("請依新單位重新輸入熱量與三大營養素。", "error");
    return;
  }
}

function handleInput(event) {
  if (event.target.id === "food-search") {
    mealSearchQuery = event.target.value;
    const results = $("#food-results");
    if (results) results.innerHTML = renderFoodResults(searchFoods(event.target.value));
    return;
  }
  if (event.target.matches("[data-item-amount], [data-item-name], [data-item-nutrient]")) {
    const row = event.target.closest(".draft-row");
    if (!row) return;
    const item = mealDraft.items[Number(row.dataset.draftIndex)];
    if (event.target.matches("[data-item-amount]")) item.amount = Number(event.target.value) || 0;
    if (event.target.matches("[data-item-name]")) item.name = event.target.value;
    if (event.target.matches("[data-item-nutrient]")) {
      const nutrient = event.target.dataset.itemNutrient;
      item.nutrientsPerBase[nutrient] = Number(event.target.value) || 0;
      if (item.requiresNutrientReview) {
        item.nutrientReviewKeys = [...new Set([...(item.nutrientReviewKeys || []), nutrient])];
        if (["calories", "protein", "carbs", "fat"].every((key) => item.nutrientReviewKeys.includes(key))) {
          item.requiresNutrientReview = false;
          $(`[data-draft-index="${row.dataset.draftIndex}"] [data-unit-review-warning]`)?.remove();
          $(`[data-draft-index="${row.dataset.draftIndex}"] [data-item-amount]`)?.removeAttribute("disabled");
        }
      }
    }
    const kcal = $(".draft-kcal", row);
    if (kcal) kcal.textContent = `${Math.round(calculateItem(item).calories)} kcal`;
    const totals = calculateMeal(mealDraft);
    const totalContainer = $(".draft-totals", mealDialogContent);
    if (totalContainer) totalContainer.innerHTML = `<span>熱量 <strong>${Math.round(totals.calories)} kcal</strong></span><span>蛋白質 <strong>${totals.protein.toFixed(1)} g</strong></span><span>碳水 <strong>${totals.carbs.toFixed(1)} g</strong></span><span>脂肪 <strong>${totals.fat.toFixed(1)} g</strong></span>`;
    return;
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (form.classList.contains("dialog-dismiss")) {
    form.closest("dialog")?.close();
    return;
  }
  if (form.id === "profile-form") {
    const data = new FormData(form);
    const dailyTargets = Object.fromEntries(["calories", "protein", "carbs", "fat"].map((key) => [key, Number(data.get(key))]));
    if (Object.values(dailyTargets).some((value) => !Number.isFinite(value) || value <= 0)) return notify("請填入大於 0 的有效目標。", "error");
    const limits = { calories: 10000, protein: 1000, carbs: 1500, fat: 500 };
    if (Object.entries(dailyTargets).some(([key, value]) => value > limits[key])) return notify("有目標超過欄位允許上限，請檢查數值。", "error");
    const wasNew = !userState.profile;
    await saveProfile(session.uid, { displayName: String(data.get("displayName")).trim(), timezone: String(data.get("timezone")), dailyTargets });
    userState = await loadUserState(session.uid);
    selectedDate = getDateInTimezone(new Date(), activeTimezone());
    render();
    notify(wasNew ? "設定完成，開始記錄你的日常吧。" : "個人設定已更新。");
    return switchPage("today");
  }
  if (form.id === "manual-food-form") {
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    if (!(amount > 0)) return notify("份量需大於 0。", "error");
    const nutrientsPerBase = Object.fromEntries(["calories", "protein", "carbs", "fat"].map((key) => [key, Number(data.get(key)) || 0]));
    mealDraft.items.push({ id: makeId("food"), foodId: null, name: String(data.get("name")).trim(), amount, unit: String(data.get("unit")), unitConversionFactor: 1, baseAmount: amount, nutrientsPerBase, source: "manual", aiEstimate: null });
    mealDraft.source = "manual";
    mealTab = "search";
    renderMealDialog();
    return notify("已加入手動食物，請檢查餐點內容。");
  }
  if (form.id === "workout-form") {
    const data = new FormData(form);
    const durationMinutes = Number(data.get("durationMinutes"));
    if (!(durationMinutes > 0) || durationMinutes > 1440) return notify("活動時間需介於 1 至 1440 分鐘。", "error");
    const existing = userState.workouts.find((item) => item.id === form.dataset.id);
    const recordTimezone = form.dataset.timezone || existing?.timezone || activeTimezone();
    const timeFields = buildRecordTimeFields(
      String(data.get("localDate")),
      String(data.get("time")),
      recordTimezone,
    );
    const workout = {
      ...(existing?.createdAt ? { createdAt: existing.createdAt } : {}),
      id: form.dataset.id,
      activityType: String(data.get("activityType")),
      ...timeFields,
      durationMinutes,
      intensity: String(data.get("intensity")),
      note: String(data.get("note") || "").trim(),
    };
    await saveWorkout(session.uid, workout);
    userState = await loadUserState(session.uid);
    selectedDate = workout.localDate;
    workoutDialog.close();
    render();
    notify("活動紀錄已儲存。");
  }
}

function showAppError(error) {
  console.error(error);
  if (error?.code === "auth/unauthorized-domain") {
    return notify("此網站網域尚未加入 Firebase Authentication 的授權網域。", "error");
  }
  if (error?.code === "auth/popup-closed-by-user") return;
  notify(error?.message || "操作失敗，請稍後再試。", "error");
}

let trendResizeTimer = null;
window.addEventListener("resize", () => {
  window.clearTimeout(trendResizeTimer);
  trendResizeTimer = window.setTimeout(() => { if (session && userState) renderCalorieTrend(selectedDate, Number(userState.profile?.dailyTargets?.calories) || 0); }, 200);
});

document.addEventListener("click", (event) => { void handleClick(event).catch(showAppError); });
document.addEventListener("change", handleChange);
document.addEventListener("input", handleInput);
document.addEventListener("submit", (event) => { void handleSubmit(event).catch(showAppError); });
mealDialog.addEventListener("close", () => {
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
  currentImageUrl = null; currentImageFile = null; mealDraft = null;
});
mealDialog.addEventListener("dragover", (event) => { if (event.target.closest("#photo-drop")) { event.preventDefault(); $("#photo-drop")?.classList.add("dragover"); } });
mealDialog.addEventListener("dragleave", (event) => { if (event.target.closest("#photo-drop")) $("#photo-drop")?.classList.remove("dragover"); });
mealDialog.addEventListener("drop", (event) => {
  if (!event.target.closest("#photo-drop")) return;
  event.preventDefault();
  const file = event.dataTransfer.files?.[0];
  if (!file) return;
  currentImageFile = file;
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
  currentImageUrl = URL.createObjectURL(file);
  renderMealDialog();
});
$("#profile-form").addEventListener("input", () => { $("#profile-saved").textContent = "尚未儲存變更"; });

observeAuthState((firebaseUser) => {
  void setScreen(firebaseUser).catch(showAppError);
});

