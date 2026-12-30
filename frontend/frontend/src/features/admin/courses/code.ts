// T5.4 / D1: course codes are CATEGORY + YY + BB + "-" + LPP, e.g. AI2601-101.
// YY is the offering start year, BB the batch number, LPP the level/part code.
export const COURSE_CATEGORIES = ["AI", "LAW", "TAX", "HR", "IT", "BUS"] as const;
export type CourseCategory = (typeof COURSE_CATEGORIES)[number];

export const COURSE_LEVELS = ["preliminary", "intermediate", "advanced", "expert"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const PRELIMINARY_PARTS = [1, 2, 3] as const;
export type PreliminaryPart = (typeof PRELIMINARY_PARTS)[number];

const LEVEL_CODE: Record<Exclude<CourseLevel, "preliminary">, number> = {
  intermediate: 201,
  advanced: 301,
  expert: 401,
};

/** 101 to 103 for preliminary parts 1 to 3; 201 / 301 / 401 for the other levels. */
export function levelPartCode(level: CourseLevel, part?: number | null) {
  if (level !== "preliminary") return LEVEL_CODE[level];
  return 100 + (part === 2 ? 2 : part === 3 ? 3 : 1);
}

export function formatCourseCode({
  category,
  level,
  part,
  year,
  batch,
}: {
  category: CourseCategory;
  level: CourseLevel;
  part?: number | null;
  /** Four-digit year, e.g. 2027. */
  year: number;
  /** Batch number, 1 to 99. */
  batch: number;
}) {
  const yy = String(year).padStart(4, "0").slice(-2);
  const bb = String(batch).padStart(2, "0");
  return `${category}${yy}${bb}-${levelPartCode(level, part)}`;
}

export type ParsedCourseCode = {
  category: CourseCategory;
  /** Two-digit year, e.g. 27 for 2027. */
  year: number;
  batch: number;
  lpp: number;
};

export function parseCourseCode(code: string): ParsedCourseCode | null {
  const match = /^([A-Z]{2,3})(\d{2})(\d{2})-(\d{3})$/.exec(code.trim());
  if (!match) return null;
  const category = match[1] as CourseCategory;
  if (!COURSE_CATEGORIES.includes(category)) return null;
  return {
    category,
    year: Number(match[2]),
    batch: Number(match[3]),
    lpp: Number(match[4]),
  };
}

/**
 * Next unused code for a category and start year. Batches count up across every course in the
 * same category and year (any level), and codes of archived or deleted courses stay reserved.
 */
export function nextCourseCode({
  existingCodes,
  category,
  level,
  part,
  year,
}: {
  existingCodes: Iterable<string>;
  category: CourseCategory;
  level: CourseLevel;
  part?: number | null;
  year: number;
}) {
  const yy = Math.abs(year) % 100;
  let maxBatch = 0;
  for (const code of existingCodes) {
    const parsed = parseCourseCode(code);
    if (parsed && parsed.category === category && parsed.year === yy) {
      maxBatch = Math.max(maxBatch, parsed.batch);
    }
  }
  return formatCourseCode({ category, level, part, year, batch: maxBatch + 1 });
}
