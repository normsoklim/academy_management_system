// Temporary trainer data until GET /api/trainers and GET /api/trainers/:id are ready (T2.1).
// Fake people only (CLAUDE.md "Data rules"); the shape is a proposal sent to backend in docs/progress.md.
// Content is English only: it comes from the database later, not from the messages files.
export type TrainerCategory = "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";

export type Trainer = {
  id: string;
  name: string;
  category: TrainerCategory;
  headline: string;
  role: string;
  expertise: string;
  bio: string;
  credentials: string[];
  courses: { code: string; title: string }[];
};

export const trainers: Trainer[] = [
  {
    id: "TRN-2026-00001",
    name: "Dr. KEO Dara",
    category: "AI",
    headline: "Founder of Example AI Lab",
    role: "Expert Trainer (AI & Technology)",
    expertise:
      "Applying AI to everyday business work: practical training that helps teams streamline workflows and save time.",
    bio: "Dr. KEO Dara helps small and medium businesses put AI tools to work. Dara has designed workplace AI programs for teams in finance, retail and public services, with a focus on simple habits people keep after the course ends.",
    credentials: [
      "PhD in Computer Science, Example University",
      "10+ years leading data and automation projects",
      "Certified trainer, Example AI Institute",
    ],
    courses: [{ code: "AI2602-101", title: "Double Your Productivity With AI - Cohort 3" }],
  },
  {
    id: "TRN-2026-00002",
    name: "Mr. CHAN Rithy",
    category: "LAW",
    headline: "Partner, Example Law Office",
    role: "Expert Trainer (Corporate & Banking Law)",
    expertise: "15+ years in corporate, banking and finance law.",
    bio: "Mr. CHAN Rithy advises companies and banks on contracts, licensing and compliance. Rithy turns legal requirements into clear checklists that managers can use the next day.",
    credentials: [
      "Master of Laws (LL.M.), Example Law School",
      "Member, Example Bar Association",
      "Former in-house counsel at an example commercial bank",
    ],
    courses: [],
  },
  {
    id: "TRN-2026-00003",
    name: "Ms. LIM Sopheap",
    category: "HR",
    headline: "Head of People, Example Hotel Group",
    role: "Expert Trainer (People & Culture Development)",
    expertise: "Human resources, labor compliance and team development.",
    bio: "Ms. LIM Sopheap has built HR teams and policies for organizations of 50 to 1,000 staff. Sopheap coaches managers on hiring, performance reviews and building a healthy workplace culture.",
    credentials: [
      "Master of Human Resource Management, Example University",
      "12+ years in HR leadership",
      "Certified HR Professional (example certification)",
    ],
    courses: [],
  },
  {
    id: "TRN-2026-00004",
    name: "Mr. SOK Vannak",
    category: "IT",
    headline: "IT leader in digital platforms, infrastructure and security",
    role: "IT Business Consultant",
    expertise: "15+ years in banking IT, business analysis and digital transformation.",
    bio: "Mr. SOK Vannak has led IT teams that build and secure digital platforms. Vannak trains business and technical staff to plan IT projects together and to protect company data.",
    credentials: [
      "Bachelor of Computer Science, Example Institute of Technology",
      "Certified information security manager (example certification)",
      "Former head of IT at an example bank",
    ],
    courses: [],
  },
  {
    id: "TRN-2026-00005",
    name: "Ms. PHAN Sreyleak",
    category: "TAX",
    headline: "Tax Director, Example Accounting Firm",
    role: "Expert Trainer (Tax & Compliance)",
    expertise: "Monthly and annual tax filing, tax planning and compliance for growing businesses.",
    bio: "Ms. PHAN Sreyleak helps small and medium businesses file on time and plan ahead. Sreyleak teaches with sample forms and real filing calendars, so teams leave with a routine they can follow.",
    credentials: [
      "Master of Accounting, Example University",
      "12+ years in tax advisory",
      "Certified tax agent (example certification)",
    ],
    courses: [],
  },
  {
    id: "TRN-2026-00006",
    name: "Mr. NHEM Samnang",
    category: "BUS",
    headline: "Managing Partner, Example Business Advisory",
    role: "Expert Trainer (Business Management)",
    expertise: "Business planning, cash flow and marketing for owners and managers.",
    bio: "Mr. NHEM Samnang has helped owners start, run and grow small companies. Samnang uses simple planning tools that managers can apply to their own business during the course.",
    credentials: [
      "Master of Business Administration, Example Business School",
      "15+ years in business management and consulting",
      "Former operations director at an example retail company",
    ],
    courses: [],
  },
];

export function getTrainer(id: string) {
  return trainers.find((t) => t.id === id);
}
