import { expect, test } from "vitest";
import { dayKey, dayLabel } from "./when";

const unix = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime() / 1000;
const now = new Date(2027, 0, 1, 0, 30).getTime(); // half past midnight on New Year's Day

test("a day is named by the reader's calendar, across midnight and the new year", () => {
  expect(dayKey(unix(2026, 12, 21))).toBe("2026-12-21");
  expect(dayLabel(unix(2027, 1, 1, 0), now)).toBe("Today");
  expect(dayLabel(unix(2026, 12, 31, 23), now)).toBe("Yesterday");
  expect(dayLabel(unix(2026, 12, 21), now)).toMatch(/^Monday,? 21 December 2026$/);
  expect(dayLabel(unix(2027, 1, 4), new Date(2027, 0, 13).getTime())).toMatch(/^Monday,? 4 January$/);
});
