import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { courses } from "@/features/catalog/data";
import { getCourse } from "@/features/catalog/detail";
import { CourseDetailView, WebinarDetailView } from "@/features/catalog/components/CourseDetail";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return courses.map((c) => ({ code: c.code }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses/[code]">): Promise<Metadata> {
  const { code } = await params;
  const course = getCourse(code);
  return course ? pageMetadata(`${course.title} (${course.code})`, course.summary) : {};
}

// A webinar is a course with delivery mode online_live (D3); it gets its own layout.
export default async function CoursePage({ params }: PageProps<"/[locale]/courses/[code]">) {
  const { code } = await params;
  const course = getCourse(code);
  if (!course) notFound();

  return course.mode === "online_live" ? (
    <WebinarDetailView course={course} />
  ) : (
    <CourseDetailView course={course} />
  );
}

// Every course is prerendered (generateStaticParams), so blocking on params costs nothing
// and keeps a real 404 for unknown codes; Suspense would stream a 200 first.
export const instant = false;
