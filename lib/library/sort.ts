// How the Library orders its cards. Newest is the default; the other two use
// numbers already on the cards, so the order is easy to explain.

export const SORTS = ["newest", "forked", "liked"] as const;
export type Sort = (typeof SORTS)[number];

export const SORT_LABEL: Record<Sort, string> = {
  newest: "Newest",
  forked: "Most forked",
  liked: "Most liked",
};

export function parseSort(value: string | undefined): Sort {
  return (SORTS as readonly string[]).includes(value ?? "") ? (value as Sort) : "newest";
}

type Sortable = { id: string; source_updated_at: string | null };

// Ties (and the Newest sort) go newest first.
export function sortLessons<T extends Sortable>(
  lessons: T[],
  sort: Sort,
  counts: { forks: Map<string, number>; likes: Map<string, number> }
): T[] {
  const score = (l: T) => (sort === "forked" ? counts.forks.get(l.id) ?? 0 : sort === "liked" ? counts.likes.get(l.id) ?? 0 : 0);
  return [...lessons].sort(
    (a, b) => score(b) - score(a) || (b.source_updated_at ?? "").localeCompare(a.source_updated_at ?? "")
  );
}
