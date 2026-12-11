export const DEFAULT_TIMEZONE = "Asia/Taipei";
export const SUPPORTED_TIMEZONES = [
  "Asia/Taipei",
  "Asia/Tokyo",
  "America/Los_Angeles",
  "UTC",
];

function getZonedDateTimeParts(date, timezone = DEFAULT_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = values.hour === "24" ? "00" : values.hour;
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(hour),
    minute: Number(values.minute),
    second: Number(values.second),
    localDate: `${values.year}-${values.month}-${values.day}`,
    time: `${hour}:${values.minute}`,
  };
}

function getTimezoneOffsetMs(utcMs, timezone) {
  const parts = getZonedDateTimeParts(new Date(utcMs), timezone);
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtcMs - utcMs;
}

function matchesWallClock(utcMs, timezone, target) {
  const parts = getZonedDateTimeParts(new Date(utcMs), timezone);
  return (
    parts.year === target.year
    && parts.month === target.month
    && parts.day === target.day
    && parts.hour === target.hour
    && parts.minute === target.minute
  );
}

/**
 * 將 Firestore Timestamp、Date、{ seconds, nanoseconds } 或 ISO 字串統一轉為 JS Date。
 */
export function toUtcDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  if (typeof value.toDate === "function") {
    const converted = value.toDate();
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  if (typeof value === "object" && typeof value.seconds === "number") {
    const ms = value.seconds * 1000 + Math.floor((Number(value.nanoseconds) || 0) / 1e6);
    const converted = new Date(ms);
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  if (typeof value === "string" || typeof value === "number") {
    const converted = new Date(value);
    return Number.isNaN(converted.getTime()) ? null : converted;
  }
  return null;
}

/**
 * 將 UTC Date 依指定 IANA 時區轉為 { localDate: "YYYY-MM-DD", time: "HH:MM" }。
 * 所有寫入與顯示的當地日期／時間皆由此單一函式產生。
 */
export function utcToZonedParts(date, timezone = DEFAULT_TIMEZONE) {
  const utcDate = toUtcDate(date);
  if (!utcDate) {
    throw new Error("無效的日期物件，無法轉換為當地時間。");
  }
  const { localDate, time } = getZonedDateTimeParts(utcDate, timezone);
  return { localDate, time };
}

/**
 * 將使用者輸入的當地日期（YYYY-MM-DD）與時間（HH:MM）依 IANA 時區轉為 UTC Date。
 *
 * 夏令時間（DST）處理規則（比照 TC39 Temporal 的 "compatible" 策略）：
 * 1. 春季跳時（不存在的當地時間，例如 America/Los_Angeles 2026-03-08 02:30）：
 *    採用「切換前的時區偏移量」換算，效果等同往後順延跳過的時長（02:30 -> 03:30 PDT，即 10:30Z）。
 * 2. 秋季重複時間（出現兩次的當地時間，例如 America/Los_Angeles 2026-11-01 01:30）：
 *    採用「第一次出現的時刻（夏令時間，較早的 UTC 時刻）」（01:30 PDT，即 08:30Z）。
 */
export function zonedLocalToUtc(localDate, time, timezone = DEFAULT_TIMEZONE) {
  if (typeof localDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
    throw new Error(`無效的 localDate 格式：${localDate}`);
  }
  if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error(`無效的 time 格式：${time}`);
  }

  const [year, month, day] = localDate.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = { year, month, day, hour, minute };
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  const approxUtcMs = targetUtcMs - getTimezoneOffsetMs(targetUtcMs, timezone);
  const offsetBefore = getTimezoneOffsetMs(approxUtcMs - 3 * 3600_000, timezone);
  const offsetAfter = getTimezoneOffsetMs(approxUtcMs + 3 * 3600_000, timezone);

  const candBefore = targetUtcMs - offsetBefore;
  const candAfter = targetUtcMs - offsetAfter;

  const beforeMatches = matchesWallClock(candBefore, timezone, target);
  const afterMatches = matchesWallClock(candAfter, timezone, target);

  if (beforeMatches && afterMatches) {
    // 秋季重複時間：取較早出現的 UTC 時刻（DST 第一次出現）
    return new Date(Math.min(candBefore, candAfter));
  }
  if (beforeMatches) return new Date(candBefore);
  if (afterMatches) return new Date(candAfter);

  // 春季跳時：以切換前偏移量換算，順延跳過的時長
  return new Date(candBefore);
}

/**
 * 寫入餐點／活動時使用的單一共用函式：
 * 由輸入的 localDate、time、timezone 計算 occurredAt，
 * 再由 occurredAt + timezone 反向產出標準化的 localDate 與 time（例如春季跳時會自動對齊實際時刻）。
 */
export function buildRecordTimeFields(localDate, time, timezone = DEFAULT_TIMEZONE) {
  const effectiveTimezone = timezone || DEFAULT_TIMEZONE;
  const occurredAt = zonedLocalToUtc(localDate, time, effectiveTimezone);
  const parts = utcToZonedParts(occurredAt, effectiveTimezone);
  return {
    occurredAt,
    timezone: effectiveTimezone,
    localDate: parts.localDate,
    time: parts.time,
  };
}

/**
 * 讀取餐點／活動時相容新舊資料：
 * - 新資料：直接使用 occurredAt 與記錄自身的 timezone。
 * - 舊資料（無 occurredAt）：以 localDate + time + fallbackTimezone 換算 occurredAt。
 */
export function resolveRecordTime(record, fallbackTimezone = DEFAULT_TIMEZONE) {
  const effectiveTimezone = record?.timezone || fallbackTimezone || DEFAULT_TIMEZONE;
  const existingUtc = toUtcDate(record?.occurredAt);
  if (existingUtc) {
    const parts = utcToZonedParts(existingUtc, effectiveTimezone);
    return {
      occurredAt: existingUtc,
      timezone: effectiveTimezone,
      localDate: record.localDate || parts.localDate,
      time: parts.time,
    };
  }
  const safeDate = record?.localDate || utcToZonedParts(new Date(), effectiveTimezone).localDate;
  const safeTime = record?.time || "00:00";
  const occurredAt = zonedLocalToUtc(safeDate, safeTime, effectiveTimezone);
  return {
    occurredAt,
    timezone: effectiveTimezone,
    localDate: safeDate,
    time: safeTime,
  };
}

/**
 * 將紀錄（新或舊）轉為使用者目前時區的顯示用 { occurredAt, localDate, time }。
 */
export function formatRecordInTimezone(record, displayTimezone, fallbackTimezone = DEFAULT_TIMEZONE) {
  const resolved = resolveRecordTime(record, fallbackTimezone);
  const displayParts = utcToZonedParts(resolved.occurredAt, displayTimezone || DEFAULT_TIMEZONE);
  return {
    occurredAt: resolved.occurredAt,
    localDate: displayParts.localDate,
    time: displayParts.time,
  };
}

