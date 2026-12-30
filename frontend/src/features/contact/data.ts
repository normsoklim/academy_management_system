import { siteConfig } from "@/lib/site-config";

type Division = {
  key: "academy";
  phone: string;
  email: string;
  mapUrl?: string;
};

// Contact details per division. Placeholder data until approved content arrives (T1.4).
export const officeMapUrl = "https://www.google.com/maps/search/?api=1&query=Phnom+Penh";

export const divisions: readonly Division[] = [
  { key: "academy", phone: siteConfig.contact.phone, email: siteConfig.contact.email },
];
