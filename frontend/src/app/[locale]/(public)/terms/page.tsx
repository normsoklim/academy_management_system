import { PolicyPage, policyMetadata } from "@/features/policies/components/PolicyPage";

export const generateMetadata = () => policyMetadata("terms");

export default function TermsPage() {
  return <PolicyPage policy="terms" />;
}
