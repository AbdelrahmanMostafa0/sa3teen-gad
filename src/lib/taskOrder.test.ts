import { expect, it } from "vitest";
import { toDottedPaths } from "./validators/settings/settings.validator";
import { orderBetween } from "./taskOrder";

it("keeps a dropped task between its neighbours", () => {
  expect(orderBetween(30000, 20000)).toBe(25000);
  expect(orderBetween(null, 30000)).toBeGreaterThan(30000);
  const last = orderBetween(10000, null);
  expect(last).toBeLessThan(10000);
  expect(last).toBeGreaterThan(0);
  expect(orderBetween(null, null)).toBe(10000);
});
it("flattens settings so siblings survive a partial update", () => {
  expect(
    toDottedPaths({ timers: { focusDurationTime: 30 }, prayerReminder: { perPrayer: { Fajr: { pre: false } } } }),
  ).toEqual({ "timers.focusDurationTime": 30, "prayerReminder.perPrayer.Fajr.pre": false });
});
