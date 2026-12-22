import { expect, it } from "vitest";
import { normalizeSearch } from "./search";

it("ignores the spelling differences people skip when typing", () => {
  expect(normalizeSearch("الإمارات")).toBe(normalizeSearch("الامارات"));
  expect(normalizeSearch("أَلمانيا ")).toBe(normalizeSearch("المانيا"));
  expect(normalizeSearch("القاهرة")).toBe(normalizeSearch("القاهره"));
  expect(normalizeSearch("São Paulo")).toBe("sao paulo");
});
