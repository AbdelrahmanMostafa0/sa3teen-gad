import { describe, expect, it } from "vitest";
import {
  ORDER_GAP,
  buildTaskQuery,
  calculateOrderBetween,
  calculateTaskStats,
  parseTaskQueryParams,
} from "./tasks.utils";

describe("calculateOrderBetween", () => {
  it("returns the midpoint between two neighbours", () => {
    expect(calculateOrderBetween(30000, 20000)).toBe(25000);
  });

  it("goes above the only neighbour below", () => {
    expect(calculateOrderBetween(null, 20000)).toBe(20000 + ORDER_GAP);
  });

  it("goes below the only neighbour above and stays positive", () => {
    const order = calculateOrderBetween(10000, null);
    expect(order).toBe(5000);
    expect(order).toBeGreaterThan(0);
  });

  it("uses the base gap for an empty list", () => {
    expect(calculateOrderBetween(null, null)).toBe(ORDER_GAP);
  });

  it("keeps strict ordering across many inserts into the same gap", () => {
    // Repeatedly dropping a task right under the top one halves the gap
    // each time; ~50 inserts is well beyond realistic use before rebalance.
    const top = 20000;
    let below = 10000;
    for (let i = 0; i < 50; i++) {
      const next = calculateOrderBetween(top, below);
      expect(next).toBeGreaterThan(below);
      expect(next).toBeLessThan(top);
      below = next;
    }
  });
});

describe("calculateTaskStats", () => {
  it("maps the completed aggregation buckets", () => {
    expect(
      calculateTaskStats([
        { _id: false, count: 3 },
        { _id: true, count: 2 },
      ]),
    ).toEqual({ active: 3, completed: 2, all: 5 });
  });

  it("defaults missing buckets to zero", () => {
    expect(calculateTaskStats([])).toEqual({ active: 0, completed: 0, all: 0 });
  });
});

describe("parseTaskQueryParams", () => {
  it("clamps page and limit", () => {
    const q = parseTaskQueryParams(
      "http://x/api/tasks?page=-3&limit=9999&filter=active",
    );
    expect(q.page).toBe(1);
    expect(q.limit).toBe(200);
    expect(q.skip).toBe(0);
    expect(q.filter).toBe("active");
  });

  it("computes skip from page and limit", () => {
    const q = parseTaskQueryParams("http://x/api/tasks?page=3&limit=20");
    expect(q.skip).toBe(40);
  });
});

describe("buildTaskQuery", () => {
  it("returns undefined for all_time", () => {
    expect(buildTaskQuery("all_time", null, null)).toBeUndefined();
  });

  it("prefers explicit from/to over the range", () => {
    const q = buildTaskQuery("today", "2026-01-01", "2026-01-31");
    expect(q?.$gte).toEqual(new Date("2026-01-01"));
    expect(q?.$lte).toEqual(new Date("2026-01-31"));
  });

  it("starts today at local midnight", () => {
    const q = buildTaskQuery("today", null, null);
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    expect(q?.$gte).toEqual(midnight);
  });
});
