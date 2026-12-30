import { useEffect, useState } from "react";

import { errorStatus } from "@/features/auth/components/FormParts";
import { usePathname } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import { getMyMembership, type Membership } from "./api";
import { dropMemberLook, looksLikeMember, rememberMember } from "./remembered";

/**
 * The signed-in student's membership while its benefits are active. Null for a normal account,
 * undefined until the API answers. A failed request keeps a member already shown, else it is null:
 * it only changes the design.
 */
export function useActiveMembership(): Membership | null | undefined {
  const { status, user } = useSession();
  // Asks again on each page, so a payment or an expiry shows without a reload.
  const pathname = usePathname();
  const student = status === "signed-in" && user.role === "student" && features.membership;
  const [membership, setMembership] = useState<Membership | null>();

  useEffect(() => {
    // Signed out, or staff: forget the last member. When we do not know who it is, keep the note.
    if (status === "signed-out" || (status === "signed-in" && !student)) rememberMember(false);
    if (status === "error") dropMemberLook();
    if (!student) return;
    let active = true;
    const settle = (m: Membership | null) => {
      if (!active) return;
      rememberMember(Boolean(m));
      setMembership(m);
    };
    getMyMembership().then(
      (r) => settle(r.membership?.benefitActive ? r.membership : null),
      // Logged out elsewhere: stop showing this member's details.
      (e: unknown) => {
        if (errorStatus(e) === 401) settle(null);
        else if (active) {
          // No answer: the public look, unless this page already knows the member.
          dropMemberLook();
          setMembership((known) => known ?? null);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [status, student, pathname]);

  return student ? membership : null;
}

/** After a login. Never fails, and never holds the visitor up for long. */
export function noteMembership() {
  const answer = getMyMembership().then(
    (r) => rememberMember(Boolean(r.membership?.benefitActive)),
    () => undefined,
  );
  return Promise.race([answer, new Promise<void>((done) => setTimeout(done, 1500))]);
}

/** For the look only: the answer once there is one, until then what this browser remembers. */
export function useMemberLook() {
  const { status } = useSession();
  const membership = useActiveMembership();
  return membership === undefined ? status === "signed-in" && looksLikeMember() : !!membership;
}
