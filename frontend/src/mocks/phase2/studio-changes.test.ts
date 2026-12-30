import { expect, it } from "vitest";

import { changesBetween } from "./studio-changes";
import { originals } from "./studio-seed";

const live = originals.find((c) => c.code === "LAW2601-201")!;
const changed = (edit: (draft: typeof live) => void) => {
  const draft = structuredClone(live);
  edit(draft);
  return changesBetween(live, draft);
};
const quizId = "quiz-contract-basics";
const quiz = live.modules[0]!.steps.find((s) => s.id === quizId)!.title;

it("finds nothing in the same version", () => {
  expect(changed(() => {})).toEqual([]);
  expect(changed((d) => d.quizzes[quizId]![0]!.right.reverse())).toEqual([]);
});

it("names what was added, removed and renamed", () => {
  const [first, second] = live.modules[0]!.steps;
  const changes = changed((d) => {
    const steps = d.modules[0]!.steps;
    steps[0]!.title = "New name";
    steps.splice(1, 1, { ...second!, id: "x", title: "Extra" });
    d.modules.push({ id: "m", title: "More", steps: [] });
  });
  expect(changes).toEqual([
    { kind: "removed", what: "lesson", title: second!.title },
    { kind: "renamed", what: "lesson", from: first!.title, title: "New name" },
    { kind: "added", what: "lesson", title: "Extra" },
    { kind: "added", what: "module", title: "More" },
  ]);
});

it("sees a new order, also of a step that went to another module", () => {
  expect(changed((d) => d.modules[0]!.steps.reverse())).toEqual([{ kind: "order" }]);
  expect(changed((d) => d.modules[1]!.steps.unshift(d.modules[0]!.steps.pop()!))).toEqual([
    { kind: "order" },
  ]);
  const intoNew = changed((d) =>
    d.modules.push({ id: "m", title: "More", steps: [d.modules.at(-1)!.steps.pop()!] }),
  );
  expect(intoNew).toEqual([{ kind: "added", what: "module", title: "More" }, { kind: "order" }]);
});

it("names each question, and a new order next to another change", () => {
  const [, second] = live.quizzes[quizId]!;
  const changes = changed((d) => {
    const [a, , ...rest] = d.quizzes[quizId]!;
    a!.text = "Edited?";
    d.quizzes[quizId] = [a!, ...rest, { ...a!, id: "x", text: "New?" }];
  });
  expect(changes).toEqual([
    { kind: "question", change: "removed", quiz, text: second!.text },
    { kind: "question", change: "changed", quiz, text: "Edited?" },
    { kind: "question", change: "added", quiz, text: "New?" },
  ]);
  expect(changed((d) => d.quizzes[quizId]!.reverse())).toEqual([{ kind: "question_order", quiz }]);
  const both = changed((d) => {
    d.quizzes[quizId]!.reverse()[0]!.text = "Edited?";
  });
  expect(both.map((c) => c.kind)).toEqual(["question", "question_order"]);
});

it("shows every rule that changed", () => {
  const changes = changed((d) => {
    d.rules = { ...d.rules, triesPerDay: null, approveCertificates: false };
  });
  expect(changes).toEqual([
    { kind: "rule", rule: "triesPerDay", from: 3, to: null },
    { kind: "rule", rule: "approveCertificates", from: true, to: false },
  ]);
});

it("shows a right answer that changed, also when two options swap their texts", () => {
  const question = live.quizzes[quizId]!.find((q) => q.kind === "single")!;
  const right = question.options.find((o) => question.right.includes(o.id))!;
  const wrong = question.options.find((o) => !question.right.includes(o.id))!;
  const change = {
    kind: "right_answer",
    quiz,
    text: question.text,
    from: [right.text],
    to: [wrong.text],
  };
  const edit = (d: typeof live) => d.quizzes[quizId]!.find((q) => q.id === question.id)!;
  expect(changed((d) => (edit(d).right = [wrong.id]))).toEqual([change]);
  const swapped = changed((d) => {
    const { options } = edit(d);
    options.find((o) => o.id === right.id)!.text = wrong.text;
    options.find((o) => o.id === wrong.id)!.text = right.text;
  });
  expect(swapped).toContainEqual(change);
});

it("says which captions learners would miss", () => {
  const { title } = live.modules[0]!.steps[0]!;
  expect(changed((d) => (d.modules[0]!.steps[0]!.missingCaptions = ["en"]))).toEqual([
    { kind: "captions_missing", title, languages: ["en"] },
  ]);
});

it("names a time limit that a version saved without the rule never had", () => {
  const old = structuredClone(live);
  delete (old.rules as Partial<typeof old.rules>).quizMinutes;
  expect(changesBetween(old, live)).toEqual([]);
  expect(changesBetween(old, { ...live, rules: { ...live.rules, quizMinutes: 20 } })).toEqual([
    { kind: "rule", rule: "quizMinutes", from: null, to: 20 },
  ]);
});
