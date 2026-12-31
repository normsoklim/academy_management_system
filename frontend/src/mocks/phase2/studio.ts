import { http, HttpResponse, type RequestHandler } from "msw";
import { z } from "zod";

import type {
  CourseResults,
  CourseSale,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";
import {
  formatOf,
  MAX_FILE_BYTES,
  MAX_FILES,
  newCourseSchema,
  saleSchema,
} from "@/features/admin/online-courses/editor/schema";
import { nextCourseCode, parseCourseCode } from "@/features/admin/courses/code";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { CatalogCourse } from "@/features/learning/data";
import { can } from "@/lib/auth/permissions";

import { readTrainers } from "../trainers-store";
import {
  addCourse,
  allCourses,
  availabilityOf,
  courseOf,
  defaultRules,
  freeIdOf,
  publish,
  publishedVersion,
  reservedCodes,
  saleOf,
  setSale,
  setUnpublished,
} from "./published";
import { sampleFile } from "./sample-file";
import {
  fieldErrors,
  mockStore,
  problem,
  recordAudit,
  requirePermission,
  textError,
} from "./store";
import { changesBetween } from "./studio-changes";
import {
  daysToFinish,
  numbers,
  originals,
  seedStudio,
  type StoredCourse,
  type StoredStep,
} from "./studio-seed";

// Course studio (Phase 3 draft). A draft changes nothing for learners until it is approved.
// shortcut: the results are sample numbers for the steps of the catalog, not of an approved draft.
const studioStore = mockStore("studio", seedStudio);

let queue: Promise<unknown> = Promise.resolve();
/** One write at a time, so two quick requests cannot both pass the version check. */
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

const PROCESSING_MS = 20_000;
const MAX_VIDEO_BYTES = 4 * 1024 ** 3;

/** A new video is ready 20 seconds after it was added. The seeded one has no time and stays. */
function liveStep({ addedAt, ...step }: StoredStep) {
  if (!addedAt) return step;
  const elapsed = Date.now() - Date.parse(addedAt);
  return elapsed < PROCESSING_MS
    ? {
        ...step,
        video: {
          status: "processing" as const,
          percent: Math.floor((elapsed / PROCESSING_MS) * 100),
        },
      }
    : { ...step, durationSeconds: 480, video: { status: "ready" as const, percent: 100 } };
}

type Me = Exclude<Awaited<ReturnType<typeof requirePermission>>, Response>;
type Cookies = Parameters<typeof requirePermission>[0];

/** A draft stored before quizzes had a time limit has none. */
const withRules = <T extends { rules: StoredCourse["rules"] }>(course: T): T => ({
  ...course,
  rules: { ...course.rules, quizMinutes: course.rules.quizMinutes ?? null },
});

/** A trainer account is linked to its TRN- profile by name, as in trainer.ts. */
export async function visibleTo(me: Me) {
  const all = (await studioStore.read()).map(withRules);
  if (me.role !== "trainer") return { all, mine: all };
  const id = (await readTrainers()).find((t) => t.name === me.name)?.id;
  const own = (await allCourses()).filter((c) => id && c.trainer.id === id).map((c) => c.code);
  return { all, mine: all.filter((c) => own.includes(c.code)) };
}

async function summary(me: Me, stored: StoredCourse) {
  const { code, title, category, trainer } = (await courseOf(stored.code))!;
  const availability = await availabilityOf(code);
  const { state, submitted, sentBack, version } = stored;
  return {
    code,
    title,
    category,
    trainer,
    state,
    availability,
    ...(numbers[code] ?? nobody),
    averageQuizPercent: averageOf((await results(stored)).quizzes),
    submitted,
    sentBack,
    version,
    canEdit: state !== "in_review",
    canReview: state === "in_review" && can(me.role, "online.review"),
    canPublish: availability !== "new" && can(me.role, "online.review"),
  };
}

/** The free lesson of the draft: the one chosen in it, else the published one. */
const draftFreeId = async (stored: StoredCourse) => stored.freeId ?? (await freeIdOf(stored.code));

async function detail(me: Me, stored: StoredCourse): Promise<StudioCourseDetail> {
  const course = (await courseOf(stored.code))!;
  const freeId = await draftFreeId(stored);
  return {
    ...(await summary(me, stored)),
    modules: stored.modules.map((m) => ({
      ...m,
      steps: m.steps.map((s) => ({ ...liveStep(s), free: s.id === freeId })),
    })),
    quizzes: stored.quizzes,
    rules: stored.rules,
    captions: course.captions,
    sale: await saleOf(stored.code),
    canEditSale: can(me.role, "online.sale"),
  };
}

const periodText = ({ count, unit }: CourseSale["accessPeriod"]) =>
  `${count} ${unit}${count === 1 ? "" : "s"}`;

/** Finds the course for this person, or returns the error. */
export async function found(
  cookies: Cookies,
  code: unknown,
  permission: "online.edit" | "online.review" | "online.sale",
) {
  const me = await requirePermission(cookies, permission);
  if (me instanceof Response) return me;
  const { all, mine } = await visibleTo(me);
  const course = mine.find((c) => c.code === code);
  return course ? { me, all, course } : problem(404, "course_not_found");
}

async function save(me: Me, all: StoredCourse[], next: StoredCourse, status = 200) {
  await studioStore.write(all.map((c) => (c.code === next.code ? next : c)));
  return HttpResponse.json({ course: await detail(me, next) }, { status });
}

/** The 409 for a change to a course that is in review or was saved by someone else since. */
const locked = (course: StoredCourse, version: unknown) =>
  course.state === "in_review"
    ? problem(409, "in_review")
    : course.version !== version
      ? problem(409, "version_conflict")
      : null;

const id = z.string().min(1);
const draftBody = z.object({
  version: z.number(),
  modules: z.array(
    z.object({
      id,
      title: z.string(),
      steps: z.array(z.object({ id, title: z.string(), files: z.array(z.object({ id })) })),
    }),
  ),
  quizzes: z.record(
    id,
    z.array(
      z.object({
        id,
        kind: z.enum(["single", "multiple"]),
        text: z.string(),
        options: z.array(z.object({ id, text: z.string() })),
        right: z.array(id),
        lookAgain: z.string().max(500).nullable(),
      }),
    ),
  ),
  rules: z.object({
    watchedPercent: z.union([z.literal(80), z.literal(90), z.literal(100)]),
    passPercent: z.union([z.literal(60), z.literal(70), z.literal(80)]),
    triesPerDay: z.union([z.literal(1), z.literal(3), z.null()]),
    quizMinutes: z.union([z.literal(10), z.literal(20), z.literal(30), z.null()]),
    approveCertificates: z.boolean(),
  }),
  freeLessonId: id.nullable(),
});

const textKey = (value: string, max: number, field: "title" | "text" | "option") =>
  !value.trim() ? `${field}Required` : value.trim().length > max ? `${field}TooLong` : null;
const unique = (values: string[]) => new Set(values).size === values.length;

function draftErrors(
  course: StoredCourse,
  draft: z.infer<typeof draftBody>,
  /** The free lesson before this save. */
  freeId: string | null,
) {
  const errors: Record<string, string> = {};
  const add = (field: string, key: string | null) => {
    if (key) errors[field] ??= key;
  };
  const steps = course.modules.flatMap((m) => m.steps);
  const kept = draft.modules.flatMap((m) => m.steps);
  const sent = kept.map((s) => s.id);
  const isNew = (step: string) => step.startsWith("new-");
  const ids = draft.modules.map((m) => m.id);
  const known = new Set(course.modules.map((m) => m.id));
  if (!unique(ids) || ids.some((i) => !i.startsWith("new-") && !known.has(i)))
    add("modules", "modulesInvalid");
  // Lessons and quizzes may be left out, which removes them, but not the final quiz.
  const must = steps.filter((s) => s.final);
  if (
    !unique(sent) ||
    sent.some((s) => !isNew(s) && !steps.some((old) => old.id === s)) ||
    must.some((s) => !sent.includes(s.id))
  )
    add("modules", "stepsInvalid");
  else if (sent.at(-1) !== steps.find((s) => s.final)?.id) add("modules", "finalNotLast");
  // The free lesson stays in the course, and once there is one there always is.
  const free = steps.find((s) => s.id === draft.freeLessonId);
  if (draft.freeLessonId ? free?.kind !== "lesson" || !sent.includes(free.id) : freeId)
    add("freeLessonId", "freeInvalid");
  draft.modules.forEach((m, i) => add(`modules.${i}.title`, textKey(m.title, 120, "title")));
  draft.modules.forEach((m, i) =>
    m.steps.forEach((s, j) => {
      add(`modules.${i}.steps.${j}.title`, textKey(s.title, 120, "title"));
      const files = steps.find((old) => old.id === s.id)?.files ?? [];
      const sentFiles = s.files.map((f) => f.id);
      if (!unique(sentFiles) || sentFiles.some((f) => !files.some((old) => old.id === f)))
        add(`modules.${i}.steps.${j}.files`, "filesInvalid");
    }),
  );

  // A new step without a video is a quiz.
  const quizIds = sent.filter(
    (s) => isNew(s) || steps.some((old) => old.id === s && old.kind === "quiz"),
  );
  const sentQuizzes = Object.keys(draft.quizzes);
  // A quiz left out would lose its questions.
  if (sentQuizzes.length !== quizIds.length || quizIds.some((q) => !draft.quizzes[q]))
    add("quizzes", "quizzesInvalid");
  for (const [quiz, questions] of Object.entries(draft.quizzes)) {
    if (!unique(questions.map((q) => q.id))) add("quizzes", "quizzesInvalid");
    questions.forEach((q, i) => {
      const at = `quizzes.${quiz}.${i}`;
      const options = q.options.map((o) => o.id);
      add(`${at}.text`, textKey(q.text, 500, "text"));
      if (options.length < 2 || options.length > 6 || !unique(options))
        add(`${at}.options`, "optionsCount");
      q.options.forEach((o) => add(`${at}.options`, textKey(o.text, 200, "option")));
      if (!q.right.length || !unique(q.right) || q.right.some((r) => !options.includes(r)))
        add(`${at}.right`, "rightRequired");
      else if (q.kind === "single" && q.right.length !== 1) add(`${at}.right`, "rightOne");
    });
  }
  return errors;
}

/** Mean over every try of these quizzes. Null without tries. */
function averageOf(quizzes: CourseResults["quizzes"]) {
  const attempts = quizzes.reduce((sum, q) => sum + q.attempts, 0);
  const points = quizzes.reduce((sum, q) => sum + q.attempts * (q.averagePercent ?? 0), 0);
  return attempts ? Math.round(points / attempts) : null;
}

// shortcut: a course without design numbers counts nobody, also once someone has it; the API counts.
const nobody = { learners: 0, finished: 0 };

async function results(stored: StoredCourse): Promise<CourseResults> {
  const { code } = stored;
  const { title, syllabus } = (await courseOf(code))!;
  // A course made here has its lessons only in the studio.
  const modules: {
    title: string;
    steps: Pick<StoredStep, "id" | "kind" | "title" | "durationSeconds">[];
  }[] = syllabus.length ? syllabus : stored.modules;
  const course = { title, syllabus: modules };
  const { learners, finished } = numbers[code] ?? nobody;
  const ai = code === "AI2601-201" ? aiResults : null;
  const all = course.syllabus.flatMap((m) => m.steps);
  // One number for each step, falling evenly to the people who finished the course.
  const done =
    ai?.done ??
    all.map((_, i) => Math.round(learners - ((learners - finished) * (i + 1)) / all.length));
  const count = new Map(all.map((s, i) => [s.id, done[i]!]));

  const quizzes = all.flatMap((step, i) => {
    if (step.kind !== "quiz") return [];
    const n = all.slice(0, i).filter((s) => s.kind === "quiz").length;
    const took = ai?.took[n] ?? done[i - 1] ?? learners;
    const passedFirstTry = ai?.passedFirstTry[n] ?? Math.round(done[i]! * 0.8);
    return [
      {
        id: step.id,
        title: step.title,
        took,
        // Sample: whoever did not pass at once tried one more time.
        attempts: took + (took - passedFirstTry),
        averagePercent: took ? Math.round(62 + (30 * passedFirstTry) / took) : null,
        passedFirstTry,
        passed: done[i]!,
        mostMissed: ai?.mostMissed[n] ?? seedQuestion(code, step.id),
      },
    ];
  });
  const took = quizzes.reduce((sum, q) => sum + q.took, 0);

  let biggestDrop: CourseResults["biggestDrop"] = null;
  for (let i = 1; i < all.length; i++) {
    const [before, after] = [done[i - 1]!, done[i]!];
    if (before - after > (biggestDrop ? biggestDrop.before - biggestDrop.after : 0))
      biggestDrop = { stepId: all[i]!.id, before, after };
  }

  return {
    code,
    title: course.title,
    learners,
    finished,
    asOf: "2026-12-25T09:00:00+07:00",
    activeLast30Days: ai ? 38 : Math.round(learners * 0.6),
    lessonsFinished: all.reduce((sum, s, i) => sum + (s.kind === "lesson" ? done[i]! : 0), 0),
    quizPassPercent: took
      ? Math.round((quizzes.reduce((sum, q) => sum + q.passed, 0) / took) * 100)
      : null,
    averageDaysToFinish: finished ? daysToFinish[code]! : null,
    modules: course.syllabus.map((m) => ({
      title: m.title,
      steps: m.steps.map(({ id, kind, title, durationSeconds }) => ({
        id,
        kind,
        title,
        durationSeconds,
        finished: count.get(id)!,
      })),
    })),
    biggestDrop,
    quizzes,
  };
}

const seedQuestion = (code: string, quiz: string) =>
  originals.find((c) => c.code === code)?.quizzes[quiz]?.[0]?.text ?? null;

// The numbers of the design, in course order.
const aiResults = {
  done: [61, 58, 55, 52, 50, 48, 46, 43, 41, 33, 31, 28, 26, 24, 22, 17],
  took: [55, 46, 31, 22],
  passedFirstTry: [46, 37, 19, 14],
  mostMissed: [
    "Which prompt gives enough context?",
    "How do you check a quoted source?",
    "Which headline is the most useful?",
    "When should you share raw responses?",
  ],
};

type VideoBody = {
  version?: number;
  moduleId?: string;
  title?: string;
  fileName?: string;
  contentType?: string;
  size?: number;
};
const json = async (request: Request) =>
  ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;

/** What a new course starts with: one module that holds the final quiz, still without questions. */
const firstDraft = (code: string): StoredCourse => ({
  code,
  state: "editing",
  submitted: null,
  sentBack: null,
  version: 1,
  modules: [
    {
      id: `mod-${crypto.randomUUID()}`,
      title: "Module 1",
      steps: [
        {
          id: "final-quiz",
          kind: "quiz",
          title: "Final quiz",
          durationSeconds: 0,
          final: true,
          video: null,
          missingCaptions: [],
          files: [],
        },
      ],
    },
  ],
  quizzes: { "final-quiz": [] },
  rules: defaultRules,
});

const change = (action: "publish" | "unpublish") =>
  http.post(`/api/v1/online-courses/:code/${action}`, ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.review");
      if (ctx instanceof Response) return ctx;
      const { me, course } = ctx;
      const { reason } = await json(request);
      const error = textError(reason, "reason");
      if (error) return fieldErrors({ reason: error });
      const [from, to] =
        action === "publish" ? ["unpublished", "published"] : ["published", "unpublished"];
      if ((await availabilityOf(course.code)) !== from) return problem(409, "invalid_status");
      await setUnpublished(course.code, action === "unpublish");
      await recordAudit(me, {
        action: `online_course.${to}`,
        objectType: "course",
        objectId: course.code,
        changes: [{ field: "availability", from, to }],
        reason: String(reason).trim(),
      });
      return HttpResponse.json({ course: await detail(me, course) });
    }),
  );

export const studioHandlers: RequestHandler[] = [
  http.post("/api/v1/online-courses", ({ cookies, request }) =>
    oneAtATime(async () => {
      const me = await requirePermission(cookies, "online.sale");
      if (me instanceof Response) return me;
      const parsed = newCourseSchema.safeParse(await json(request));
      if (!parsed.success)
        return fieldErrors(
          Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])),
        );
      const { trainerId, ...input } = parsed.data;
      const trainer = trainerId
        ? (await readTrainers()).find((t) => t.id === trainerId && !t.deleted)
        : { id: null, name: "Academy team" };
      if (!trainer) return fieldErrors({ trainerId: "trainerInvalid" });
      const code = nextCourseCode({
        existingCodes: await reservedCodes(),
        category: input.category,
        level: input.level,
        year: Number(cambodiaDay(new Date().toISOString()).slice(0, 4)),
      });
      // After batch 99 the code has no valid form, and the same one would be given again.
      if (!parseCourseCode(code)) return problem(409, "codes_used_up");
      const course: CatalogCourse = {
        ...input,
        code,
        trainer: { id: trainer.id, name: trainer.name },
        captions: [],
        materials: null,
        syllabus: [],
        createdAt: cambodiaDay(new Date().toISOString()),
      };
      await addCourse(course);
      const stored = firstDraft(code);
      await studioStore.write([...(await studioStore.read()), stored]);
      await recordAudit(me, {
        action: "online_course.created",
        objectType: "course",
        objectId: code,
        changes: [
          { field: "title", from: null, to: input.title },
          { field: "priceCents", from: null, to: input.priceCents },
        ],
      });
      return HttpResponse.json({ course: await detail(me, stored) }, { status: 201 });
    }),
  ),
  change("publish"),
  change("unpublish"),

  http.get("/api/v1/online-courses", async ({ cookies }) => {
    const me = await requirePermission(cookies, "online.edit");
    if (me instanceof Response) return me;
    const { mine } = await visibleTo(me);
    const courses = mine.map(async (c) => {
      const listed = await summary(me, c);
      if (!listed.canReview) return { ...listed, changes: [] };
      const live = (await publishedVersion(c.code)) ??
        // A new course: everything in it is added.
        originals.find((o) => o.code === c.code) ?? { ...c, modules: [], quizzes: {} };
      const lessons = c.modules.flatMap((m) => m.steps).filter((s) => s.kind === "lesson");
      return {
        ...listed,
        changes: changesBetween(
          { ...withRules(live), freeId: await freeIdOf(c.code) },
          // As `publish` does: without a choice a new course opens its first lesson.
          { ...c, freeId: (await draftFreeId(c)) ?? lessons[0]?.id },
        ),
      };
    });
    return HttpResponse.json({ courses: await Promise.all(courses) });
  }),

  http.get("/api/v1/online-courses/:code", async ({ cookies, params }) => {
    const ctx = await found(cookies, params.code, "online.edit");
    if (ctx instanceof Response) return ctx;
    return HttpResponse.json({ course: await detail(ctx.me, ctx.course) });
  }),

  http.get("/api/v1/online-courses/:code/results", async ({ cookies, params }) => {
    const ctx = await found(cookies, params.code, "online.edit");
    if (ctx instanceof Response) return ctx;
    return HttpResponse.json({ results: await results(ctx.course) });
  }),

  http.put("/api/v1/online-courses/:code/draft", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.edit");
      if (ctx instanceof Response) return ctx;
      const { me, all, course } = ctx;
      const body = await json(request);
      const conflict = locked(course, body.version);
      if (conflict) return conflict;
      const parsed = draftBody.safeParse(body);
      if (!parsed.success)
        return fieldErrors({ [String(parsed.error.issues[0]!.path[0] ?? "body")]: "invalid" });
      const errors = draftErrors(course, parsed.data, await draftFreeId(course));
      if (Object.keys(errors).length) return fieldErrors(errors);

      const steps = new Map(course.modules.flatMap((m) => m.steps).map((s) => [s.id, s]));
      const { modules, quizzes, rules, freeLessonId } = parsed.data;
      const ids = new Map(
        Object.keys(quizzes).map((q) => [
          q,
          q.startsWith("new-") ? `quiz-${crypto.randomUUID()}` : q,
        ]),
      );
      const newQuiz = {
        kind: "quiz" as const,
        durationSeconds: 0,
        final: false,
        video: null,
        missingCaptions: [],
        files: [],
      };
      return save(me, all, {
        ...course,
        state: "editing",
        version: course.version + 1,
        modules: modules.map((m) => ({
          id: m.id.startsWith("new-") ? `mod-${crypto.randomUUID()}` : m.id,
          title: m.title.trim(),
          steps: m.steps.map((s) => {
            const step = steps.get(s.id) ?? { ...newQuiz, id: ids.get(s.id)! };
            return {
              ...step,
              title: s.title.trim(),
              files: step.files.filter((f) => s.files.some((kept) => kept.id === f.id)),
            };
          }),
        })),
        quizzes: Object.fromEntries(
          Object.entries(quizzes).map(([q, questions]) => [ids.get(q)!, questions]),
        ),
        rules,
        freeId: freeLessonId ?? undefined,
      });
    }),
  ),

  // Not part of the draft, so it also works during a review and leaves `version` alone.
  http.put("/api/v1/online-courses/:code/sale", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.sale");
      if (ctx instanceof Response) return ctx;
      const { me, course } = ctx;
      const parsed = saleSchema.safeParse(await json(request));
      if (!parsed.success)
        return fieldErrors(
          Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])),
        );
      const before = await saleOf(course.code);
      const after = parsed.data;
      const changes = [
        { field: "priceCents", from: before.priceCents, to: after.priceCents },
        {
          field: "accessPeriod",
          from: periodText(before.accessPeriod),
          to: periodText(after.accessPeriod),
        },
        { field: "passEligible", from: before.passEligible, to: after.passEligible },
      ].filter((c) => c.from !== c.to);
      if (changes.length) {
        await setSale(course.code, after);
        await recordAudit(me, {
          action: "online_course.sale_changed",
          objectType: "course",
          objectId: course.code,
          changes,
        });
      }
      return HttpResponse.json({ course: await detail(me, course) });
    }),
  ),

  http.post("/api/v1/online-courses/:code/videos", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.edit");
      if (ctx instanceof Response) return ctx;
      const { me, all, course } = ctx;
      const body = (await json(request)) as VideoBody;
      const conflict = locked(course, body.version);
      if (conflict) return conflict;

      const errors: Record<string, string> = {};
      const titleError = textKey(String(body.title ?? ""), 120, "title");
      if (titleError) errors.title = titleError;
      const size = Number(body.size);
      if (!["video/mp4", "video/quicktime"].includes(body.contentType ?? ""))
        errors.file = "videoType";
      else if (!(size > 0 && size <= MAX_VIDEO_BYTES)) errors.file = "videoSize";
      if (Object.keys(errors).length) return fieldErrors(errors);

      const modules = structuredClone(course.modules);
      const target = modules.find((m) => m.id === body.moduleId);
      if (!target) return fieldErrors({ moduleId: "invalid" });
      const step: StoredStep = {
        id: `video-${crypto.randomUUID()}`,
        kind: "lesson",
        title: body.title!.trim(),
        durationSeconds: 0,
        final: false,
        video: { status: "processing", percent: 0 },
        missingCaptions: [...(await courseOf(course.code))!.captions],
        files: [],
        addedAt: new Date().toISOString(),
      };
      // The final quiz stays last, also when the video goes into a module after it.
      const holder = modules.find((m) => m.steps.some((s) => s.final))!;
      const at = holder.steps.findIndex((s) => s.final);
      if (holder === target) target.steps.splice(at, 0, step);
      else if (modules.indexOf(target) < modules.indexOf(holder)) target.steps.push(step);
      else target.steps.push(step, ...holder.steps.splice(at, 1));

      const next: StoredCourse = {
        ...course,
        state: "editing",
        version: course.version + 1,
        modules,
      };
      await studioStore.write(all.map((c) => (c.code === next.code ? next : c)));
      return HttpResponse.json(
        { course: await detail(me, next), uploadUrl: `https://upload.example.com/${step.id}` },
        { status: 201 },
      );
    }),
  ),

  http.post("/api/v1/online-courses/:code/files", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.edit");
      if (ctx instanceof Response) return ctx;
      const { me, all, course } = ctx;
      const body = await json(request);
      const conflict = locked(course, body.version);
      if (conflict) return conflict;
      const lesson = course.modules
        .flatMap((m) => m.steps)
        .find((s) => s.kind === "lesson" && s.id === body.lessonId);
      if (!lesson) return problem(404, "lesson_not_found");
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const format = formatOf(String(body.fileName ?? ""));
      const size = Number(body.size);
      const errors: Record<string, string> = {};
      const titleError = textKey(title, 120, "title");
      if (titleError) errors.title = titleError;
      if (!format) errors.file = "fileType";
      else if (!(size > 0 && size <= MAX_FILE_BYTES)) errors.file = "fileSize";
      else if (lesson.files.length >= MAX_FILES) errors.file = "fileLimit";
      if (Object.keys(errors).length) return fieldErrors(errors);

      const file = { id: `file-${crypto.randomUUID()}`, title, format: format!, sizeBytes: size };
      const next: StoredCourse = {
        ...course,
        state: "editing",
        version: course.version + 1,
        modules: course.modules.map((m) => ({
          ...m,
          steps: m.steps.map((s) => (s === lesson ? { ...s, files: [...s.files, file] } : s)),
        })),
      };
      await studioStore.write(all.map((c) => (c.code === next.code ? next : c)));
      return HttpResponse.json(
        { course: await detail(me, next), uploadUrl: `https://upload.example.com/${file.id}` },
        { status: 201 },
      );
    }),
  ),

  http.get("/api/v1/online-courses/:code/files/:fileId", async ({ cookies, params }) => {
    const ctx = await found(cookies, params.code, "online.edit");
    if (ctx instanceof Response) return ctx;
    const file = ctx.course.modules
      .flatMap((m) => m.steps.flatMap((s) => s.files))
      .find((f) => f.id === params.fileId);
    return file
      ? sampleFile(file, (await courseOf(ctx.course.code))!.title)
      : problem(404, "file_not_found");
  }),

  http.post("/api/v1/online-courses/:code/submit", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.edit");
      if (ctx instanceof Response) return ctx;
      const { me, all, course } = ctx;
      const body = await json(request);
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (!note || note.length > 500)
        return fieldErrors({ note: note ? "noteTooLong" : "noteRequired" });
      if (course.version !== body.version) return problem(409, "version_conflict");
      if (course.state !== "editing") return problem(409, "nothing_to_review");
      const notReady = course.modules.some(
        (m) =>
          !m.steps.length ||
          m.steps.map(liveStep).some((s) => s.video && s.video.status !== "ready"),
      );
      const noQuestions = Object.values(course.quizzes).some((questions) => !questions.length);
      const noLesson = !course.modules.some((m) => m.steps.some((s) => s.kind === "lesson"));
      if (notReady || noQuestions || noLesson) return problem(409, "not_ready");
      return save(me, all, {
        ...course,
        state: "in_review",
        submitted: { at: new Date().toISOString(), by: me.name, note },
        sentBack: null,
      });
    }),
  ),

  http.post("/api/v1/online-courses/:code/review", ({ cookies, params, request }) =>
    oneAtATime(async () => {
      const ctx = await found(cookies, params.code, "online.review");
      if (ctx instanceof Response) return ctx;
      const { me, all, course } = ctx;
      const body = await json(request);
      const comment = typeof body.comment === "string" ? body.comment.trim() : "";
      const approve = body.decision === "approve";
      if (!approve && body.decision !== "send_back") return fieldErrors({ decision: "invalid" });
      if (!approve && (!comment || comment.length > 500))
        return fieldErrors({ comment: comment ? "commentTooLong" : "commentRequired" });
      if (course.state !== "in_review") return problem(409, "invalid_status");
      // Sent back and handed in again since the reviewer read it.
      if (course.version !== body.version) return problem(409, "version_conflict");
      const state = approve ? "live" : "editing";
      if (approve)
        await publish(course.code, {
          modules: (await detail(me, course)).modules,
          quizzes: course.quizzes,
          rules: course.rules,
          freeId: course.freeId,
        });
      const response = await save(me, all, {
        ...course,
        state,
        submitted: null,
        sentBack: approve ? null : { at: new Date().toISOString(), by: me.name, comment },
      });
      await recordAudit(me, {
        action: approve ? "online_course.approved" : "online_course.sent_back",
        objectType: "course",
        objectId: course.code,
        changes: [{ field: "state", from: course.state, to: state }],
        ...(approve ? {} : { reason: comment }),
      });
      return response;
    }),
  ),
];
