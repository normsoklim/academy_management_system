import { createTranslator } from "next-intl";
import { encode } from "uqr";

import messages from "@/messages/en.json";

import type { OnlineSnapshot } from "./lms-certificates";

const ascii = (text: string) =>
  text.replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, (char) => `\\${char}`);

/** One page with a ready content stream. Fonts: F1 regular, F2 bold, F3 fixed width. */
function onePage(stream: string, [width, height]: [number, number]) {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} >>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>`,
    font("Helvetica"),
    font("Helvetica-Bold"),
    font("Courier-Bold"),
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, "0");
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${offset} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return body;
}

/** A one-page PDF with a few lines of ASCII text. */
export const pdf = (lines: string[]) =>
  onePage(
    `BT /F1 18 Tf 28 TL 60 760 Td ${lines.map((line) => `(${ascii(line)}) Tj T*`).join(" ")} ET`,
    [595, 842],
  );

// The --lms-* category colors in globals.css, as PDF numbers.
const COLORS: Record<OnlineSnapshot["category"], string> = {
  AI: "0.357 0.247 0.851",
  LAW: "0.118 0.227 0.541",
  TAX: "0.639 0.325 0.039",
  HR: "0.059 0.463 0.431",
  IT: "0.012 0.412 0.631",
  BUS: "0.082 0.502 0.239",
};
const INK = "0.145 0.141 0.133";
const MUTED = "0.373 0.361 0.337";

const longDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "Asia/Phnom_Penh",
});

function wrap(text: string, max: number) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = `${lines.at(-1)} ${word}`.trim();
    if (line.length <= max) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}

/**
 * The online course certificate (P3.4-08), A4 landscape: the same parts as CertificatesPage.tsx.
 * shortcut: built-in fonts show "?" for Khmer; the backend's PDF embeds a Khmer font (P2.5-08).
 */
export function onlineCertificatePdf(certificate: {
  number: string;
  studentName: string;
  courseCode: string;
  courseTitle: string;
  completedAt: string;
  issuedAt: string;
  revoked: boolean;
  verificationUrl: string;
  online: OnlineSnapshot;
}) {
  const { online, studentName, revoked } = certificate;
  const t = createTranslator({ locale: "en", messages, namespace: "Learn.certificates" });
  const text = (x: number, y: number, size: number, line: string, font = "F1", color = INK) =>
    `BT ${color} rg /${font} ${size} Tf ${x} ${y} Td (${ascii(line)}) Tj ET`;
  const award = t.markup("award", {
    lessons: online.lessons,
    quizzes: online.quizzes,
    title: certificate.courseTitle,
    code: certificate.courseCode,
    trainer: online.trainerName,
    strong: (chunks) => chunks,
  });
  const date = (iso: string) => longDate.format(new Date(iso));
  const qr = encode(certificate.verificationUrl, { ecc: "M", border: 0 });
  const dot = 100 / qr.size;
  const bar = (i: number) => 450 - i * 52 - (i > 2 ? 10 : 0) - (i > 5 ? 10 : 0);

  return onePage(
    [
      `${COLORS[online.category]} rg 0 0 126 595 re f`,
      text(63 - online.category.length * 13, 520, 36, online.category, "F2", "1 1 1"),
      "1 1 1 rg",
      ...Array.from({ length: 8 }, (_, i) => `58 ${bar(i)} 10 46 re f`),
      text(172, 535, 18, messages.Footer.academyName, "F2"),
      text(172, 462, 16, t("completion"), "F1", MUTED),
      // Long names get smaller, so they stay on one line.
      text(172, 404, Math.min(56, Math.floor(920 / studentName.length)), studentName, "F2"),
      ...wrap(award, 68).map((line, i) => text(172, 362 - i * 25, 17, line)),
      text(172, 88, 13, t("finishedOn", { date: date(certificate.completedAt) })),
      text(172, 69, 13, t("issuedOn", { date: date(certificate.issuedAt) })),
      text(172, 48, 14, certificate.number, "F3"),
      `${MUTED} RG 1 w 440 70 m 630 70 l S`,
      text(440, 52, 13, t("signature"), "F1", MUTED),
      `${INK} rg`,
      // PDF counts upwards from the bottom, the code downwards from the top.
      ...qr.data.flatMap((row, y) =>
        row.flatMap((dark, x) =>
          dark
            ? `${(696 + x * dot).toFixed(3)} ${(142 - (y + 1) * dot).toFixed(3)} ${dot.toFixed(3)} ${dot.toFixed(3)} re`
            : [],
        ),
      ),
      "f",
      text(172, 18, 9, "Sample data. Not a real certificate.", "F1", MUTED),
      ...(revoked ? [text(560, 535, 40, "REVOKED", "F2", "0.722 0.078 0.106")] : []),
    ].join("\n"),
    [842, 595],
  );
}
