import type {
  CourseChange,
  CourseRules,
  DraftQuestion,
  DraftStep,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";

type Version = {
  modules: {
    id: string;
    title: string;
    steps: Pick<DraftStep, "id" | "kind" | "title" | "missingCaptions" | "files">[];
  }[];
} & Pick<StudioCourseDetail, "quizzes" | "rules"> & { freeId?: string | null };
type Item = { id: string; title: string; what: "module" | "lesson" | "quiz"; module: string };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Without the right answers: those are compared by themselves. */
const content = (q: DraftQuestion) => [q.kind, q.text, q.options.map((o) => o.text), q.lookAgain];
/** By text: two options that swap their texts keep their ids, but another answer is right. */
const rightTexts = (q: DraftQuestion) =>
  q.options.filter((o) => q.right.includes(o.id)).map((o) => o.text);

/** What the reviewer is asked to approve: the draft against the version learners see. */
export function changesBetween(live: Version, draft: Version): CourseChange[] {
  const items = (v: Version): Item[] =>
    v.modules.flatMap((m) => [
      { id: m.id, title: m.title, what: "module" as const, module: "" },
      ...m.steps.map((s) => ({ id: s.id, title: s.title, what: s.kind, module: m.id })),
    ]);
  const before = items(live);
  const after = items(draft);
  const old = new Map(before.map((i) => [i.id, i]));
  const kept = new Set(after.map((i) => i.id));
  const changes: CourseChange[] = [];

  for (const { id, what, title } of before)
    if (!kept.has(id)) changes.push({ kind: "removed", what, title });
  for (const { id, what, title } of after) {
    const was = old.get(id);
    if (!was) changes.push({ kind: "added", what, title });
    else if (was.title !== title) changes.push({ kind: "renamed", what, from: was.title, title });
  }
  const order = (list: Item[]) =>
    list.filter((i) => old.has(i.id) && kept.has(i.id)).map((i) => [i.id, i.module]);
  if (!same(order(before), order(after))) changes.push({ kind: "order" });

  const free = draft.freeId && draft.freeId !== live.freeId ? kept.has(draft.freeId) : false;
  if (free)
    changes.push({
      kind: "free_lesson",
      from: before.find((i) => i.id === live.freeId)?.title ?? null,
      title: after.find((i) => i.id === draft.freeId)!.title,
    });

  const filesOf = (v: Version, id: string) =>
    v.modules.flatMap((m) => m.steps).find((s) => s.id === id)?.files ?? [];
  for (const { id, title: lesson } of after) {
    const [was, now] = [filesOf(live, id), filesOf(draft, id)];
    for (const { title } of was.filter((f) => !now.some((n) => n.id === f.id)))
      changes.push({ kind: "file", change: "removed", lesson, title });
    for (const { title } of now.filter((f) => !was.some((w) => w.id === f.id)))
      changes.push({ kind: "file", change: "added", lesson, title });
  }

  const gaps = (v: Version) =>
    new Map(v.modules.flatMap((m) => m.steps.map((s) => [s.id, s.missingCaptions] as const)));
  const gapsBefore = gaps(live);
  const gapsAfter = gaps(draft);
  for (const { id, title } of after) {
    const languages = (gapsAfter.get(id) ?? []).filter((l) => !gapsBefore.get(id)?.includes(l));
    if (languages.length) changes.push({ kind: "captions_missing", title, languages });
  }

  for (const { id, title: quiz } of after) {
    const was = live.quizzes[id];
    const now = draft.quizzes[id];
    // A new quiz is one change; its questions are in the editor.
    if (!was || !now) continue;
    const add = (change: "added" | "removed" | "changed", q: DraftQuestion) =>
      changes.push({ kind: "question", change, quiz, text: q.text });
    was.filter((q) => !now.some((n) => n.id === q.id)).forEach((q) => add("removed", q));
    for (const q of now) {
      const earlier = was.find((w) => w.id === q.id);
      if (!earlier) add("added", q);
      else {
        if (!same(content(earlier), content(q))) add("changed", q);
        const [from, to] = [rightTexts(earlier), rightTexts(q)];
        if (!same(from.toSorted(), to.toSorted()))
          changes.push({ kind: "right_answer", quiz, text: q.text, from, to });
      }
    }
    const shared = (list: DraftQuestion[], other: DraftQuestion[]) =>
      list.map((q) => q.id).filter((id) => other.some((o) => o.id === id));
    if (!same(shared(was, now), shared(now, was))) changes.push({ kind: "question_order", quiz });
  }

  // Both sides: a version saved before a rule existed lacks its key, which means no limit.
  const rules = new Set(Object.keys({ ...live.rules, ...draft.rules }) as (keyof CourseRules)[]);
  for (const rule of rules) {
    const [from, to] = [live.rules[rule] ?? null, draft.rules[rule] ?? null];
    if (from !== to) changes.push({ kind: "rule", rule, from, to } as CourseChange);
  }
  return changes;
}
