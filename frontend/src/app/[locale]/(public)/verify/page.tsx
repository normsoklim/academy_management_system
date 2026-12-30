import { notFound } from "next/navigation";
import { Suspense } from "react";

import { VerifyHero } from "@/features/certificates/components/VerifyHero";
import { VerifyScreen } from "@/features/certificates/components/VerifyScreen";
import { verifyMetadata } from "@/features/certificates/metadata";
import { features } from "@/lib/features";

export const generateMetadata = verifyMetadata;

// P2.5-10: check a certificate by number or code.
export default function VerifyPage() {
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
