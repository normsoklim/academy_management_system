import { PolicyPage, policyMetadata } from "@/features/policies/components/PolicyPage";

export const generateMetadata = () => policyMetadata("refunds");

export default function RefundsPage() {
  return <PolicyPage policy="refunds" />;
}
