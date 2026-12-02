import { AppHeader } from "@/components/app-header";
import { LIBRARY_LESSON_SELECT, LibraryCard, type LibraryLesson } from "@/components/lesson-card";
import { topTags } from "@/lib/hub/tags";
import { hasForkableAttachment } from "@/lib/library/qualifies";
import { FILTER_KEYS, applyFilters, facetOptions, libraryHref, toggled, without, type FilterKey, type Selected } from "@/lib/library/filters";
import Link from "next/link";
import { districtName } from "@/lib/district";
import { input } from "@/lib/ui";
import { SORTS, SORT_LABEL, parseSort, sortLessons } from "@/lib/library/sort";
import { logQueryError } from "@/lib/supabase/log";
import { requireOnboarded } from "@/lib/onboarding/require";
import { createClient } from "@/lib/supabase/server";

const FILTER_TITLES: Record<FilterKey, string> = { subject: "Subject", grade: "Grade", teacher: "Teacher" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const q = params.q ?? "";
  const sort = parseSort(params.sort);
  const scope = params.scope === "school" ? "school" : "district";
  const selected: Selected = { q, ...(sort !== "newest" ? { sort } : {}), ...(scope === "school" ? { scope } : {}) };
  for (const key of FILTER_KEYS) if (params[key]) selected[key] = params[key];
  const user = await requireOnboarded();
  // Row level security limits this to shared, unhidden lessons in my domain.
  // My own lessons live in My lessons, so they are left out here.
  const supabase = await createClient();
  const { data: mySchool } = user.school_id
    ? await supabase.from("schools").select("name").eq("id", user.school_id).maybeSingle()
    : { data: null };
  const schoolName = mySchool?.name ?? "My school";

  const { data, error } = await supabase
    .from("lessons")
    .select(LIBRARY_LESSON_SELECT)
    .eq("kind", "original")
    .eq("hidden", false)
    .neq("owner_id", user.id)
    .order("source_updated_at", { ascending: false, nullsFirst: false })
    .limit(300)
    .returns<LibraryLesson[]>();

  logQueryError("library lessons", error);
  // Only lessons with something to fork: a Drive file, a YouTube video or a
  // link. Text-only lessons and Forms/add-ons-only lessons stay in My lessons.
  const all = (data ?? []).filter((l) => hasForkableAttachment(l.attachments));

  // "Forked N times" per original lesson. If this lookup fails the cards just
  // show no count.
  const { data: counts, error: countsError } = await supabase.rpc("lesson_fork_counts", { ids: all.map((l) => l.id) });
  logQueryError("library fork counts", countsError);
  const forkCount = new Map<string, number>(
    ((counts ?? []) as { lesson_id: string; forks: number }[]).map((c) => [c.lesson_id, c.forks])
  );

  // "What teachers like" for every card in one call (anonymous counts), and the
  // lessons I've saved (my own rows only). If either fails the cards just
  // show no chips or an unsaved Save button.
  const [{ data: tagRows, error: tagError }, { data: savedRows, error: savedError }] = await Promise.all([
    supabase.rpc("lesson_tag_counts", { ids: all.map((l) => l.id) }),
    supabase.from("saved_lessons").select("lesson_id"),
  ]);
  logQueryError("library tag counts", tagError);
  logQueryError("library saved", savedError);
  const tagCounts = (tagRows ?? []) as { lesson_id: string; tag: string; n: number }[];
  const saved = new Set((savedRows ?? []).map((r: { lesson_id: string }) => r.lesson_id));
  const likes = new Map<string, number>();
  for (const row of tagCounts) likes.set(row.lesson_id, (likes.get(row.lesson_id) ?? 0) + row.n);
  const inScope = scope === "school" ? all.filter((l) => l.teacher?.school_id === user.school_id) : all;
  const lessons = sortLessons(applyFilters(inScope, selected), sort, { forks: forkCount, likes });
  const facets = FILTER_KEYS.map((key) => ({ key, options: facetOptions(inScope, selected, key) })).filter((f) => f.options.length > 0);
  const filtered = FILTER_KEYS.some((k) => selected[k]);
  const noun = lessons.length === 1 ? "lesson" : "lessons";

  return (
    <>
      <AppHeader current="library" profile={user} />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-5 py-10">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold">Library</h1>
          <p className="text-muted">Lessons shared by teachers in your district. Fork one into your own class.</p>
        </div>

        <div className="flex flex-col gap-8 md:flex-row md:items-start">
          <aside aria-label="Filters" className="flex w-full shrink-0 flex-col gap-6 md:sticky md:top-20 md:max-h-[calc(100vh-6rem)] md:w-56 md:overflow-y-auto">
            {facets.map(({ key, options }) => (
              <nav key={key} aria-label={FILTER_TITLES[key]} className="flex flex-col gap-1.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted">{FILTER_TITLES[key]}</h2>
                <ul className={`flex flex-col gap-0.5 ${key === "teacher" ? "max-h-56 overflow-y-auto" : ""}`}>
                  <li>
                    <Link
                      href={libraryHref(without(selected, key))}
                      aria-current={selected[key] ? undefined : "true"}
                      className={`flex items-center rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                        selected[key] ? "hover:bg-brand-light" : "bg-brand-light font-semibold text-brand"
                      }`}
                    >
                      All
                    </Link>
                  </li>
                  {options.map((o) => (
                    <li key={o.value}>
                      <Link
                        href={libraryHref(toggled(selected, key, o.value))}
                        aria-current={o.selected ? "true" : undefined}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                          o.selected ? "bg-brand-light font-semibold text-brand" : "hover:bg-brand-light"
                        }`}
                      >
                        <span className="truncate">{o.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            {filtered && (
              <Link href={libraryHref({ q, sort: selected.sort, scope: selected.scope })} className="text-sm font-semibold text-brand hover:underline">
                Clear filters
              </Link>
            )}
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <div className="sticky top-[53px] z-20 flex flex-col gap-3 bg-page py-3">
            <form action="/library" role="search" className="relative">
              {selected.sort && <input type="hidden" name="sort" value={selected.sort} />}
              {FILTER_KEYS.map((key) => (selected[key] ? <input key={key} type="hidden" name={key} value={selected[key]} /> : null))}
              <svg
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                name="q"
                defaultValue={q}
                aria-label="Search the library"
                placeholder="Search lessons, teachers or topics"
                className={`${input} rounded-full pl-12 pr-24`}
              />
              {q && (
                <Link
                  href={libraryHref({ ...selected, q: undefined })}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-brand hover:underline"
                >
                  Clear
                </Link>
              )}
              <button type="submit" className="sr-only">
                Search
              </button>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <nav aria-label="Where to look" className="flex rounded-full border border-line bg-white p-0.5 text-sm">
                {(
                  [
                    ["school", schoolName],
                    ["district", districtName(user.domain)],
                  ] as const
                ).map(([value, label]) => (
                  <Link
                    key={value}
                    href={libraryHref({ ...selected, scope: value === "school" ? "school" : undefined })}
                    aria-current={scope === value ? "true" : undefined}
                    className={`max-w-56 truncate rounded-full px-3.5 py-1.5 transition-colors ${
                      scope === value ? "bg-brand font-semibold text-white" : "text-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              <p className="text-sm text-muted">
                {q || filtered ? `${lessons.length} ${noun} match` : `${lessons.length} ${noun}`}
                {q ? ` “${q}”` : ""}
              </p>
            </div>
            <nav aria-label="Sort" className="flex items-center gap-1 text-sm">
              <span className="mr-1 text-muted">Sort</span>
              {SORTS.map((s) => (
                <Link
                  key={s}
                  href={libraryHref({ ...selected, sort: s === "newest" ? undefined : s })}
                  aria-current={sort === s ? "true" : undefined}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    sort === s ? "bg-brand-light font-semibold text-brand" : "text-muted hover:bg-brand-light"
                  }`}
                >
                  {SORT_LABEL[s]}
                </Link>
              ))}
            </nav>
            </div>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <LibraryCard
                    lesson={lesson}
                    mine={lesson.owner_id === user.id}
                    saved={saved.has(lesson.id)}
                    forkCount={forkCount.get(lesson.id) ?? 0}
                    tags={topTags(tagCounts, lesson.id, 2)}
                  />
                </li>
              ))}
            </ul>

            {lessons.length === 0 && (
              <p className="text-sm text-muted">
                {scope === "school" && !q && !filtered ? `No shared lessons at ${schoolName} yet. Try ${districtName(user.domain)}.` : q || filtered ? "Nothing matches. Try fewer words or clear a filter." : "No shared lessons yet. Teachers' lessons appear here after they sync."}
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
