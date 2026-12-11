import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRecordTimeFields,
  formatRecordInTimezone,
  resolveRecordTime,
  utcToZonedParts,
  zonedLocalToUtc,
} from "../src/time.js";

test("Taipei 00:30 crosses UTC date boundary correctly", () => {
  const utc = zonedLocalToUtc("2026-12-04", "00:30", "Asia/Taipei");
  assert.equal(utc.toISOString(), "2026-12-03T16:30:00.000Z");
  assert.deepEqual(utcToZonedParts(utc, "Asia/Taipei"), {
    localDate: "2026-12-04",
    time: "00:30",
  });
});

test("displays the same UTC instant across UTC, Asia/Tokyo, and America/Los_Angeles", () => {
  const utc = new Date("2026-12-03T16:30:00.000Z");
  assert.deepEqual(utcToZonedParts(utc, "UTC"), {
    localDate: "2026-12-03",
    time: "16:30",
  });
  assert.deepEqual(utcToZonedParts(utc, "Asia/Tokyo"), {
    localDate: "2026-12-04",
    time: "01:30",
  });
  assert.deepEqual(utcToZonedParts(utc, "America/Los_Angeles"), {
    localDate: "2026-12-03",
    time: "08:30",
  });
});

test("America/Los_Angeles spring-forward gap shifts forward by gap duration (02:30 -> 03:30 PDT)", () => {
  const fields = buildRecordTimeFields("2026-03-08", "02:30", "America/Los_Angeles");
  assert.equal(fields.occurredAt.toISOString(), "2026-03-08T10:30:00.000Z");
  assert.equal(fields.localDate, "2026-03-08");
  assert.equal(fields.time, "03:30");
});

test("America/Los_Angeles fall-back overlap selects the earlier occurrence (PDT)", () => {
  const utc = zonedLocalToUtc("2026-11-01", "01:30", "America/Los_Angeles");
  assert.equal(utc.toISOString(), "2026-11-01T08:30:00.000Z");
  assert.deepEqual(utcToZonedParts(utc, "America/Los_Angeles"), {
    localDate: "2026-11-01",
    time: "01:30",
  });
});

test("editing an existing record preserves its own timezone even after user switches profile timezone", () => {
  const original = buildRecordTimeFields("2026-12-04", "08:00", "Asia/Taipei");
  // 使用者之後把個人時區改成 America/Los_Angeles，開啟編輯時仍應沿用紀錄自己的 Asia/Taipei
  const resolvedForEdit = resolveRecordTime(original, "America/Los_Angeles");
  assert.equal(resolvedForEdit.timezone, "Asia/Taipei");
  assert.equal(resolvedForEdit.localDate, "2026-12-04");
  assert.equal(resolvedForEdit.time, "08:00");

  // 儲存時沿用 resolvedForEdit.timezone，UTC 時刻完全不變
  const saved = buildRecordTimeFields(
    resolvedForEdit.localDate,
    resolvedForEdit.time,
    resolvedForEdit.timezone,
  );
  assert.equal(saved.occurredAt.toISOString(), original.occurredAt.toISOString());

  // 畫面顯示時則依使用者目前的 America/Los_Angeles 顯示
  const displayed = formatRecordInTimezone(saved, "America/Los_Angeles", "America/Los_Angeles");
  assert.equal(displayed.localDate, "2026-12-03");
  assert.equal(displayed.time, "16:00");
});

test("converts legacy record without occurredAt using fallback profile timezone", () => {
  const legacyMeal = { id: "m1", localDate: "2026-12-04", time: "00:30" };
  const resolved = resolveRecordTime(legacyMeal, "Asia/Taipei");
  assert.equal(resolved.occurredAt.toISOString(), "2026-12-03T16:30:00.000Z");
  assert.equal(resolved.timezone, "Asia/Taipei");
});

