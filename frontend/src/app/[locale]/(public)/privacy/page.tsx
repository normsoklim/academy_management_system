import { PolicyPage, policyMetadata } from "@/features/policies/components/PolicyPage";

export const generateMetadata = () => policyMetadata("privacy");

export default function PrivacyPage() {
  return <PolicyPage policy="privacy" />;
}
