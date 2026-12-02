import { describe, expect, it } from "vitest";
import { parseSort, sortLessons } from "../sort";

const lessons = [
  { id: "old-popular", source_updated_at: "2026-09-01" },
  { id: "new", source_updated_at: "2026-11-01" },
  { id: "mid", source_updated_at: "2026-10-01" },
];
const counts = {
  forks: new Map([["old-popular", 5], ["mid", 5]]),
  likes: new Map([["new", 3]]),
};

describe("library sort", () => {
  it("newest first by default", () => {
    expect(sortLessons(lessons, "newest", counts).map((l) => l.id)).toEqual(["new", "mid", "old-popular"]);
  });
  it("most forked, ties newest first", () => {
    expect(sortLessons(lessons, "forked", counts).map((l) => l.id)).toEqual(["mid", "old-popular", "new"]);
  });
  it("most liked uses tag counts", () => {
    expect(sortLessons(lessons, "liked", counts)[0].id).toBe("new");
  });
  it("ignores unknown sort values", () => {
    expect(parseSort("nope")).toBe("newest");
    expect(parseSort("forked")).toBe("forked");
  });
});
