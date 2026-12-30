import { notFound } from "next/navigation";
import { Suspense } from "react";

import { VerifyHero } from "@/features/certificates/components/VerifyHero";
import { VerifyScreen } from "@/features/certificates/components/VerifyScreen";
import { verifyMetadata } from "@/features/certificates/metadata";
import { features } from "@/lib/features";

export const generateMetadata = verifyMetadata;

// Tokens are only known at request time, and the header reads the path, so there is no shell to prerender.
export const instant = false;

// P2.5-10: the QR target, which shows the result at once.
export default function VerifyTokenPage() {
  if (!features.certificates) notFound();
  return (
    <>
      <VerifyHero />
      <div className="container-site py-8 pb-20 md:pb-28">
        <Suspense>
          <VerifyScreen />
        </Suspense>
      </div>
    </>
  );
}
