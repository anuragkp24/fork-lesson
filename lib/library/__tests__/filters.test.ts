import { describe, expect, it } from "vitest";
import { applyFilters, facetOptions, libraryHref, toggled, type FilterableLesson } from "../filters";

const l = (owner: string, title: string, subject: string | null, grade: string | null, topic: string | null): FilterableLesson => ({
  owner_id: owner,
  title,
  description: null,
  topic_name: topic,
  source_updated_at: null,
  teacher: { name: owner.toUpperCase(), email: `${owner}@x.org` },
  course: { name: "Class", section: "A", subject, grade },
});

const lessons = [
  l("a", "Unit rates", "math", "7", "Ratios"),
  l("a", "Percents", "math", "7", "Percents"),
  l("b", "Angles", "math", "8", "Angles"),
  l("c", "Poetry", "ela", "7", "Poetry"),
  l("c", "Old quiz", null, null, null),
];

describe("library filters", () => {
  it("filters by subject and grade together", () => {
    expect(applyFilters(lessons, { subject: "math", grade: "7" }).map((x) => x.title)).toEqual(["Unit rates", "Percents"]);
  });

  it("keeps lessons with no subject when nothing is chosen", () => {
    expect(applyFilters(lessons, {})).toHaveLength(5);
  });

  it("counts a facet using the other filters but not its own", () => {
    const subjects = facetOptions(lessons, { subject: "ela", grade: "7" }, "subject");
    expect(subjects.map((o) => [o.value, o.count])).toEqual([["math", 2], ["ela", 1]]);
    expect(subjects.find((o) => o.value === "ela")?.selected).toBe(true);
  });

  it("orders grades numerically and skips lessons without a value", () => {
    expect(facetOptions(lessons, {}, "grade").map((o) => o.value)).toEqual(["7", "8"]);
  });

  it("searches text on top of filters", () => {
    expect(applyFilters(lessons, { subject: "math", q: "angle" }).map((x) => x.title)).toEqual(["Angles"]);
  });

  it("toggles a choice and builds the address", () => {
    const on = toggled({ q: "x" }, "grade", "7");
    expect(libraryHref(on)).toBe("/library?grade=7&q=x");
    expect(libraryHref(toggled(on, "grade", "7"))).toBe("/library?q=x");
    expect(libraryHref({})).toBe("/library");
  });
});
