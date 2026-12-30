import { Google_Sans_Code, Google_Sans_Flex, Kantumruy_Pro } from "next/font/google";

const googleSansFlex = Google_Sans_Flex({
  variable: "--font-google-sans-flex",
  subsets: ["latin", "latin-ext"],
  // next/font has no fallback metrics for this family yet; skip the adjusted fallback.
  adjustFontFallback: false,
});

const kantumruyPro = Kantumruy_Pro({
  variable: "--font-kantumruy-pro",
  subsets: ["khmer"],
});

// Course codes, IDs and references (AI2602-101, STU-2026-00001).
const googleSansCode = Google_Sans_Code({
  variable: "--font-google-sans-code",
  subsets: ["latin"],
  adjustFontFallback: false,
});

// Shared by every root layout ([locale], dev, and admin later).
export const fontVariables = `${googleSansFlex.variable} ${kantumruyPro.variable} ${googleSansCode.variable}`;
