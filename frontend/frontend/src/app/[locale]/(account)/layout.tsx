import type { ReactNode } from "react";

import { AccountShell } from "@/features/account/components/AccountShell";

// T4.8: shared frame for the student account pages (profile, enrollments, linking).
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
