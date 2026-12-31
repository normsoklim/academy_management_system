"use client";

import { LogOutIcon, StarIcon, UserIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetClose } from "@/components/ui/sheet";
import { useMemberLook } from "@/features/membership/useMembership";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { AvatarPhoto } from "./AvatarPhoto";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

function Avatar({
  name,
  photoUrl,
  small,
  member,
}: {
  name: string;
  photoUrl?: string | null;
  small?: boolean;
  member?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full font-bold",
        small ? "size-7 text-[0.65rem]" : "size-9 text-xs",
        member ? "bg-linear-to-br from-gold-light to-gold text-ink" : "bg-brand-deep text-white",
      )}
    >
      {initials(name)}
      <AvatarPhoto url={photoUrl} />
      {member ? (
        <span className="absolute -right-1.5 -bottom-1 grid size-4 place-items-center rounded-full bg-white ring-1 ring-gold">
          <StarIcon className="size-2.5 fill-gold text-gold" />
        </span>
      ) : null}
    </span>
  );
}

const MEMBER_LOOK =
  "border-gold bg-linear-to-br from-white to-gold-light/35 shadow-[0_10px_24px_-14px_rgb(125_90_18/0.6)] hover:to-gold-light/60";

function LoginButton({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  return (
    <Button asChild size="lg" className={className}>
      <Link href="/login">
        <UserIcon data-icon="inline-start" />
        {t("login")}
      </Link>
    </Button>
  );
}

/** The API did not answer, so we do not know who this is. "Login" would look signed out. */
function UnknownAccountButton({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  return (
    <Button asChild size="lg" variant="outline" className={className}>
      <Link href="/account">
        <UserIcon data-icon="inline-start" />
        {t("myAccount")}
      </Link>
    </Button>
  );
}

// T4.4: Login for visitors; a menu with the account pages and Log out once signed in.
export function AccountMenu() {
  const t = useTranslations("Nav");
  const { status, user, logout } = useSession();
  const member = useMemberLook();

  // Same width as the Login button while /auth/me answers, so the header does not jump.
  if (status === "loading") return <div aria-hidden className="hidden h-12 w-[7.5rem] md:block" />;
  if (status === "error") return <UnknownAccountButton className="hidden md:inline-flex" />;
  if (status !== "signed-in") return <LoginButton className="hidden md:inline-flex" />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "hover-motion hidden items-center gap-3 rounded-full border p-1.5 pr-4 outline-none focus-visible:ring-3 focus-visible:ring-ring md:flex",
          member ? MEMBER_LOOK : "border-border hover:bg-foreground/5",
        )}
      >
        <Avatar name={user.name} photoUrl={user.photoUrl} member={member} />
        <span className="flex flex-col text-left leading-tight">
          <span className="max-w-40 truncate text-sm font-bold">{user.name}</span>
          <span
            className={cn(
              "text-xs",
              member ? "font-semibold text-gold-deep" : "text-muted-foreground",
            )}
          >
            {t(member ? "member" : user.role === "student" ? "myAccount" : "adminPortal")}
          </span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52 rounded-xl p-1.5">
        {user.role === "student" ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/account">{t("myAccount")}</Link>
            </DropdownMenuItem>
            {features.lms ? (
              <DropdownMenuItem asChild>
                <Link href="/learn">{t("myLearning")}</Link>
              </DropdownMenuItem>
            ) : null}
          </>
        ) : (
          <DropdownMenuItem asChild>
            <NextLink href="/admin">{t("adminPortal")}</NextLink>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOutIcon />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Bottom of the mobile menu: Login, or My account and Log out. */
export function MobileAccount() {
  const t = useTranslations("Nav");
  const { status, user, logout } = useSession();
  const member = useMemberLook();

  if (status !== "signed-in") {
    return (
      <SheetClose asChild>
        {status === "error" ? <UnknownAccountButton /> : <LoginButton />}
      </SheetClose>
    );
  }
  return (
    <>
      <SheetClose asChild>
        <Button asChild size="lg" variant="secondary" className={member ? MEMBER_LOOK : undefined}>
          {user.role === "student" ? (
            <Link href="/account">
              <Avatar name={user.name} photoUrl={user.photoUrl} small member={member} />
              {t(member ? "member" : "myAccount")} · {user.name}
            </Link>
          ) : (
            <NextLink href="/admin">
              <Avatar name={user.name} small />
              {t("adminPortal")} · {user.name}
            </NextLink>
          )}
        </Button>
      </SheetClose>
      {/* Closes the menu, so a failed logout shows its message. */}
      <SheetClose asChild>
        <Button size="lg" variant="outline" onClick={() => void logout()}>
          <LogOutIcon data-icon="inline-start" />
          {t("logout")}
        </Button>
      </SheetClose>
    </>
  );
}
