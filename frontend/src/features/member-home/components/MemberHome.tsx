"use client";

import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  loadUpdates,
  type LiveCourse,
  type Updates,
} from "@/features/catalog/components/CoursePrice";
import { courses } from "@/features/catalog/data";
import { getMembershipPlan, type Membership } from "@/features/membership/api";
import { looksLikeMember } from "@/features/membership/remembered";
import { useActiveMembership } from "@/features/membership/useMembership";
import {
  getFeaturedCourses,
  getMyEnrollments,
  getProfile,
  type StudentEnrollment,
} from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import { pickCourses, splitEnrollments } from "../data";

type Load<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

type MemberHomeData = {
  /** Undefined until the API has said who this is; the sections show placeholders meanwhile. */
  member: { name: string; membership: Membership } | undefined;
  studentId: Load<string>;
  percent: Load<number | undefined>;
  enrollments: Load<{ upcoming: StudentEnrollment[]; completed: number }>;
  /** The first one is the recommendation, the rest are the cards further down. */
  picks: Load<{ courses: LiveCourse[]; updates: Updates }>;
  retry: () => void;
  /** Which Home to show. "unknown" renders both, and the browser's note picks one by CSS. */
  show: "unknown" | "member" | "public";
};

const MemberHomeContext = createContext<MemberHomeData | null>(null);

export function useMemberHome() {
  const data = use(MemberHomeContext);
  if (!data) throw new Error("Member sections belong inside <MemberHome>");
  return data;
}

// These run on every retry; `load` must be stable, so they live outside the component.
const loadEnrollments = async () => {
  const { enrollments } = await getMyEnrollments();
  return {
    ...splitEnrollments(enrollments, Date.now()),
    codes: enrollments.filter((e) => e.status !== "cancelled").map((e) => e.courseCode),
  };
};
const loadCourses = async () => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });
  const [updates, featured] = await Promise.all([
    // The first page is enough: the next nine open courses, and Home shows four.
    loadUpdates(`/courses?avail=open&avail=few&from=${today}`, false),
    // Only puts one course first, so the page does without it.
    getFeaturedCourses().catch(() => ({ courses: [] })),
  ]);
  return { updates, featuredCode: featured.courses[0]?.code, now: Date.now() };
};
const loadPlan = async () => (await getMembershipPlan()).plan?.discountPercent;
const loadStudentId = async () => (await getProfile()).profile.studentId;

const noSubscription = () => () => {};

function useLoad<T>(load: () => Promise<T>, on: boolean, attempt: number): Load<T> {
  const [state, setState] = useState<Load<T> & { attempt?: number }>({ status: "loading" });
  useEffect(() => {
    if (!on) return;
    let active = true;
    load().then(
      (data) => active && setState({ status: "ready", data }),
      () => active && setState({ status: "error", attempt }),
    );
    return () => {
      active = false;
    };
  }, [load, on, attempt]);
  // "Try again" shows the placeholders while it asks; what did load stays.
  return state.status === "error" && state.attempt !== attempt ? { status: "loading" } : state;
}

/** Loads the member's own data for Home. For everyone else it asks for nothing. */
export function MemberHome({ children }: { children: ReactNode }) {
  const { status, user } = useSession();
  const membership = useActiveMembership();
  const [attempt, setAttempt] = useState(0);
  // A remembered member's data does not wait for the two answers that say who this is.
  const remembered = useSyncExternalStore(noSubscription, looksLikeMember, () => false);
  const on =
    Boolean(membership) || (remembered && (membership === undefined || status === "loading"));
  const enrollments = useLoad(loadEnrollments, on, attempt);
  const catalog = useLoad(loadCourses, on, attempt);
  const plan = useLoad(loadPlan, on, attempt);
  const studentId = useLoad(loadStudentId, on, attempt);

  const picks = useMemo((): MemberHomeData["picks"] => {
    if (catalog.status !== "ready") return catalog;
    // Wait, so a course the member is already in does not show and then vanish.
    if (enrollments.status === "loading") return enrollments;
    const { updates, featuredCode, now } = catalog.data;
    const enrolled = enrollments.status === "ready" ? enrollments.data.codes : [];
    return {
      status: "ready",
      data: { courses: pickCourses(courses, updates, enrolled, featuredCode, now), updates },
    };
  }, [catalog, enrollments]);

  return (
    <MemberHomeContext
      value={{
        member: membership && user ? { name: user.name, membership } : undefined,
        studentId,
        percent: plan,
        enrollments,
        picks,
        retry: () => setAttempt((n) => n + 1),
        show: membership
          ? "member"
          : features.membership && (status === "loading" || membership === undefined)
            ? "unknown"
            : "public",
      }}
    >
      {children}
    </MemberHomeContext>
  );
}

/** Shows `member` to an active member and `children` to everyone else. */
export function MemberSwitch({ member, children }: { member?: ReactNode; children?: ReactNode }) {
  const { show } = useMemberHome();
  const both = show === "unknown";
  return (
    <>
      {children && show !== "member" ? (
        <div className={both ? "in-data-member:hidden" : undefined}>{children}</div>
      ) : null}
      {member && show !== "public" ? (
        <div className={both ? "hidden in-data-member:block" : undefined}>{member}</div>
      ) : null}
    </>
  );
}
