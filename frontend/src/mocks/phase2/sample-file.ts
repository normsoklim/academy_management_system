import { HttpResponse } from "msw";

import type { LessonFile } from "@/features/learning/api";

import { pdf } from "./certificate-pdf";

/** Every sample is a one-page PDF, whatever format the list shows. */
export const sampleFile = (file: LessonFile, course: string) =>
  new HttpResponse(pdf(["SAMPLE FILE (mock data)", file.title, course]), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
