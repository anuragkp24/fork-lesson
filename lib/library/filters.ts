import { GRADES, SUBJECTS, gradeLabel, isGrade, isSubject, subjectLabel } from "@/lib/onboarding/labels";
import { matchesQuery } from "@/lib/library/search";
import { classLabel, teacherName, type GroupableLesson } from "@/lib/library/group";

// The Library's left-hand filters. One choice per filter; choosing the same one
// again clears it. Counts next to each choice are "how many lessons you'd see",
// so they ignore that filter's own current choice but respect the others.

export type FilterKey = "subject" | "grade" | "teacher";
export const FILTER_KEYS: FilterKey[] = ["subject", "grade", "teacher"];
export type Selected = Partial<Record<FilterKey, string>> & { q?: string; sort?: string; scope?: string };

export type FilterableLesson = GroupableLesson & {
  title: string;
  description: string | null;
  topic_name: string | null;
  course: { name: string; section: string | null; subject?: string | null; grade?: string | null } | null;
};

export type FacetOption = { value: string; label: string; count: number; selected: boolean };

function valueOf(lesson: FilterableLesson, key: FilterKey): string | null {
  switch (key) {
    case "subject":
      return lesson.course?.subject && lesson.course.subject !== "none" ? lesson.course.subject : null;
    case "grade":
      return lesson.course?.grade ?? null;
    case "teacher":
      return lesson.owner_id;
  }
}

function matches(lesson: FilterableLesson, selected: Selected, skip?: FilterKey): boolean {
  for (const key of FILTER_KEYS) {
    if (key === skip) continue;
    const want = selected[key];
    if (want && valueOf(lesson, key)?.toLowerCase() !== want.toLowerCase()) return false;
  }
  return matchesQuery(
    [lesson.title, lesson.description, lesson.topic_name, lesson.teacher?.name, lesson.teacher?.email, classLabel(lesson)],
    selected.q ?? ""
  );
}

export function applyFilters<T extends FilterableLesson>(lessons: T[], selected: Selected): T[] {
  return lessons.filter((l) => matches(l, selected));
}

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });

export function facetOptions(lessons: FilterableLesson[], selected: Selected, key: FilterKey): FacetOption[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const lesson of lessons) {
    if (!matches(lesson, selected, key)) continue;
    const value = valueOf(lesson, key);
    if (!value) continue;
    const label =
      key === "subject" ? (isSubject(value) ? subjectLabel(value) : value)
      : key === "grade" ? (isGrade(value) ? gradeLabel(value) : value)
      : teacherName(lesson);
    const slot = counts.get(value) ?? { label, count: 0 };
    slot.count += 1;
    counts.set(value, slot);
  }
  const chosen = selected[key]?.toLowerCase();
  const options = [...counts.entries()].map(([value, { label, count }]) => ({
    value,
    label,
    count,
    selected: value.toLowerCase() === chosen,
  }));
  if (key === "subject") return options.sort((a, b) => SUBJECTS.indexOf(a.value as never) - SUBJECTS.indexOf(b.value as never));
  if (key === "grade") return options.sort((a, b) => GRADES.indexOf(a.value as never) - GRADES.indexOf(b.value as never));
  return options.sort((a, b) => b.count - a.count || byText(a.label, b.label));
}

// The Library address for a set of choices. Empty ones are left out.
export function libraryHref(selected: Selected): string {
  const params = new URLSearchParams();
  for (const key of [...FILTER_KEYS, "q", "sort", "scope"] as const) {
    const value = selected[key];
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/library?${qs}` : "/library";
}

// Click a choice: selects it, or clears it if it was already chosen.
export function toggled(selected: Selected, key: FilterKey, value: string): Selected {
  const next = { ...selected };
  if (next[key]?.toLowerCase() === value.toLowerCase()) delete next[key];
  else next[key] = value;
  return next;
}

// The same choices with one filter cleared (the "All" row).
export function without(selected: Selected, key: FilterKey): Selected {
  const next = { ...selected };
  delete next[key];
  return next;
}
