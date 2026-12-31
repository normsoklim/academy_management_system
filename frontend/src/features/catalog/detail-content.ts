// shortcut: detail content lives here until GET /api/courses/:code is ready (T3.3, wired in T3.8).
// Fake content only; English only, like data.ts. A course without an entry hides those sections.
export type Detail = {
  objectives?: { title: string; text: string }[];
  /** Proposed for the API (D61): short names of what people can do afterwards. */
  skills?: string[];
  /** Proposed for the API (D61): the parts of the course, in order. Webinars have an agenda. */
  outline?: { title: string; text: string; topics: string[] }[];
  agenda?: { time: string; title: string; text: string }[];
};

const AI_PRODUCTIVITY: Detail = {
  objectives: [
    {
      title: "More effective prompting",
      text: "Write prompts that return usable first drafts, and fix weak answers with follow-up instructions.",
    },
    {
      title: "Research synthesis with AI",
      text: "Load your own documents and get summaries, comparisons and cited answers from them.",
    },
    {
      title: "The document-to-deck pipeline",
      text: "Turn reports and notes into a structured slide deck in minutes instead of hours.",
    },
    {
      title: "Feedback loop: forms and data",
      text: "Collect responses with forms and let AI sort, summarise and report on them.",
    },
  ],
  skills: [
    "Prompt writing",
    "AI-assisted research",
    "Summarising documents",
    "Slide outlines",
    "Survey analysis",
    "Checking AI answers",
  ],
  outline: [
    {
      title: "More effective prompting",
      text: "Start with the way you ask. You rewrite your own everyday requests and compare the results.",
      topics: [
        "Role, task, context and format",
        "Fixing a weak answer with follow-ups",
        "What not to paste into an AI tool",
      ],
    },
    {
      title: "Research with AI summaries",
      text: "Work from your own documents instead of the open web, and check every claim.",
      topics: [
        "Loading reports and policies",
        "Comparing two sources",
        "Checking an answer against the original",
      ],
    },
    {
      title: "From document to deck",
      text: "Turn a long report into a short, clear presentation.",
      topics: [
        "Pulling out an outline",
        "Drafting slides and speaker notes",
        "Reviewing before you send",
      ],
    },
    {
      title: "Feedback with forms and data",
      text: "Close the loop with a small survey and a one-page report.",
      topics: [
        "Writing questions people answer",
        "Sorting open answers into themes",
        "Reporting the result",
      ],
    },
  ],
};

export const details: Record<string, Detail> = {
  "AI2601-101": AI_PRODUCTIVITY,
  "AI2602-101": AI_PRODUCTIVITY,
  "AI2701-201": {
    objectives: [
      {
        title: "Spot work worth automating",
        text: "Map a routine process and pick the steps that save the most time.",
      },
      {
        title: "Connect your tools",
        text: "Pass data between forms, spreadsheets and email without copying and pasting.",
      },
      {
        title: "Add AI where it helps",
        text: "Use AI to sort, label and draft, with a person approving what goes out.",
      },
      {
        title: "Keep it running",
        text: "Test your workflow, handle errors and hand it over to a colleague.",
      },
    ],
    skills: [
      "Process mapping",
      "Workflow automation",
      "Spreadsheet structure",
      "AI classification",
      "Error handling",
      "Documentation",
    ],
    outline: [
      {
        title: "Map the work first",
        text: "Choose one process from your own office and draw it step by step.",
        topics: [
          "Finding repeated steps",
          "Triggers, actions and conditions",
          "Choosing a first workflow",
        ],
      },
      {
        title: "Forms, sheets and email",
        text: "Build a working flow from a form submission to a reply.",
        topics: [
          "Clean data in, clean data out",
          "Notifications to the right person",
          "Templates for replies",
        ],
      },
      {
        title: "Add an AI step",
        text: "Let AI read and sort incoming requests, and keep a person in control.",
        topics: [
          "Sorting and labelling messages",
          "Drafting replies for approval",
          "Data you should keep out",
        ],
      },
      {
        title: "Test and hand over",
        text: "Break your workflow on purpose, fix it and write it down.",
        topics: [
          "Test cases and error alerts",
          "Cost and usage limits",
          "A one-page handover note",
        ],
      },
    ],
  },
  "LAW2701-101": {
    objectives: [
      {
        title: "Choose a company type",
        text: "Compare the common ways to set up a business and what each means for the owners.",
      },
      {
        title: "Follow the registration steps",
        text: "Know the documents, the order of the steps and who is responsible for each.",
      },
      {
        title: "Understand directors' duties",
        text: "See what directors must do, and which decisions need the shareholders.",
      },
      {
        title: "Stay compliant each year",
        text: "Build a calendar of filings, meetings and records for your company.",
      },
    ],
    skills: [
      "Company structures",
      "Registration documents",
      "Corporate governance",
      "Record keeping",
      "Compliance planning",
    ],
    outline: [
      {
        title: "Setting up a company",
        text: "What a company is in law, and how owners choose a structure.",
        topics: [
          "Company types compared",
          "Owners, shares and capital",
          "Articles in plain language",
        ],
      },
      {
        title: "Registration step by step",
        text: "Walk through a sample registration file from start to finish.",
        topics: ["Documents to prepare", "Common reasons for delay", "Changes after registration"],
      },
      {
        title: "Directors and shareholders",
        text: "Who decides what, and how to record it properly.",
        topics: [
          "Duties and conflicts of interest",
          "Meetings and resolutions",
          "Signing for the company",
        ],
      },
      {
        title: "The compliance year",
        text: "Turn the obligations into a calendar that your team can follow.",
        topics: ["Annual filings", "Registers and records", "Your own compliance checklist"],
      },
    ],
  },
  "LAW2702-301": {
    objectives: [
      {
        title: "Read a facility agreement",
        text: "Find the terms that decide cost, control and default in a loan document.",
      },
      {
        title: "Compare security options",
        text: "Explain what each kind of security covers and what it needs to be effective.",
      },
      {
        title: "Assess a guarantee",
        text: "See what a guarantor really promises, and where the limits can be set.",
      },
      {
        title: "Negotiate with confidence",
        text: "Prepare a short issues list and explain your position to the other side.",
      },
    ],
    skills: [
      "Loan agreements",
      "Security documents",
      "Guarantees",
      "Clause drafting",
      "Negotiation",
      "Risk review",
    ],
    outline: [
      {
        title: "The loan agreement",
        text: "Work through a sample facility agreement, clause by clause.",
        topics: [
          "Conditions before the money moves",
          "Promises and financial tests",
          "Events of default",
        ],
      },
      {
        title: "Security over assets",
        text: "Match the asset to the right document and the right formalities.",
        topics: ["Land, movables and accounts", "Registration and priority", "Release at the end"],
      },
      {
        title: "Guarantees and negotiation",
        text: "Review a guarantee, then negotiate the full package in pairs.",
        topics: [
          "All-money and limited guarantees",
          "Building an issues list",
          "Negotiation exercise",
        ],
      },
    ],
  },
  "TAX2701-101": {
    objectives: [
      {
        title: "Know what applies to you",
        text: "See which registrations and taxes usually concern a small business.",
      },
      {
        title: "Plan the monthly filing",
        text: "Prepare the return in good time, with the right papers in hand.",
      },
      {
        title: "Keep records that hold up",
        text: "Set up invoices, receipts and payroll files that are easy to check.",
      },
      {
        title: "Avoid common mistakes",
        text: "Recognise the errors that lead to questions, and correct them early.",
      },
    ],
    skills: [
      "Tax registration",
      "Monthly returns",
      "Invoice checks",
      "Record keeping",
      "Filing calendar",
    ],
    outline: [
      {
        title: "Your tax obligations",
        text: "An overview of what a small business deals with in a normal year.",
        topics: [
          "Registration and updates",
          "Monthly and annual duties",
          "Who does what in your team",
        ],
      },
      {
        title: "The monthly return",
        text: "Prepare a sample return from a set of invoices.",
        topics: [
          "Sales and purchase records",
          "Withholding and payroll basics",
          "Checking before you submit",
        ],
      },
      {
        title: "Records and mistakes",
        text: "Build a filing system, then find the errors in a sample file.",
        topics: [
          "What to keep, and how",
          "The most common filing errors",
          "When to ask an adviser",
        ],
      },
    ],
  },
  "TAX2702-201": {
    objectives: [
      {
        title: "Forecast your tax cash",
        text: "Set money aside each month so that no due date is a surprise.",
      },
      {
        title: "Support your deductions",
        text: "Know which costs need which proof, and keep it from day one.",
      },
      {
        title: "Plan for growth",
        text: "See how new staff, branches or investors change your obligations.",
      },
      {
        title: "Work well with advisers",
        text: "Ask better questions, and bring the numbers they need.",
      },
    ],
    skills: [
      "Tax forecasting",
      "Cash planning",
      "Deduction records",
      "Scenario planning",
      "Adviser briefings",
    ],
    outline: [
      {
        title: "Tax and your cash plan",
        text: "Add tax to a simple twelve-month cash forecast.",
        topics: [
          "Due dates in the forecast",
          "Setting money aside",
          "Costs and the proof they need",
        ],
      },
      {
        title: "Planning for growth",
        text: "Use a sample business to test three growth scenarios.",
        topics: [
          "Hiring and payroll",
          "New branches and new investors",
          "A question list for your adviser",
        ],
      },
    ],
  },
  "HR2701-101": {
    objectives: [
      { title: "Define clear roles", text: "Write job descriptions that people can work from." },
      {
        title: "Set fair basic policies",
        text: "Cover working hours, leave and conduct in words that everyone understands.",
      },
      {
        title: "Give useful feedback",
        text: "Hold short, regular talks that improve the work without damaging trust.",
      },
      {
        title: "Shape a healthy culture",
        text: "Pick a few habits that keep a small team open and reliable.",
      },
    ],
    skills: [
      "Job descriptions",
      "HR policies",
      "Feedback",
      "Difficult conversations",
      "Team culture",
    ],
    outline: [
      {
        title: "Roles and responsibilities",
        text: "Clear roles prevent most day-to-day friction.",
        topics: [
          "Writing a one-page job description",
          "Who decides what",
          "Setting goals together",
        ],
      },
      {
        title: "Policies people follow",
        text: "Start with the few rules that every team needs.",
        topics: [
          "Hours, leave and conduct",
          "Writing in plain language",
          "Introducing a new policy",
        ],
      },
      {
        title: "Feedback and culture",
        text: "Practise the talks that managers often put off.",
        topics: [
          "A simple feedback structure",
          "Role play: a difficult talk",
          "Habits for a healthy team",
        ],
      },
    ],
  },
  "HR2702-201": {
    objectives: [
      {
        title: "Write job ads that work",
        text: "Describe the job honestly, and attract people who fit it.",
      },
      {
        title: "Interview fairly",
        text: "Ask every candidate the same useful questions, and score the answers.",
      },
      {
        title: "Choose with evidence",
        text: "Compare candidates on what the job needs, not on a first impression.",
      },
      {
        title: "Plan the first month",
        text: "Give new people the tools, contacts and goals to settle in.",
      },
    ],
    skills: [
      "Job ads",
      "Structured interviews",
      "Candidate scoring",
      "Reference checks",
      "Onboarding plans",
    ],
    outline: [
      {
        title: "Finding the right person",
        text: "Go from a job description to a shortlist and a fair interview.",
        topics: [
          "The job ad, line by line",
          "Questions and a score sheet",
          "Interview practice in pairs",
        ],
      },
      {
        title: "The first month",
        text: "Plan everything a new person needs before the first morning.",
        topics: [
          "Offer and paperwork",
          "Week one, hour by hour",
          "Check-ins after 7, 14 and 30 days",
        ],
      },
    ],
  },
  "IT2701-101": {
    objectives: [
      {
        title: "Protect your accounts",
        text: "Use strong passwords, a password manager and two-step sign-in.",
      },
      {
        title: "Recognise phishing",
        text: "Spot the signs in email, chat and phone calls before you click.",
      },
      {
        title: "Handle data safely",
        text: "Share, store and delete company files in the right way.",
      },
      {
        title: "React calmly",
        text: "Know the first three things to do when something looks wrong.",
      },
    ],
    skills: [
      "Password safety",
      "Two-step sign-in",
      "Phishing awareness",
      "Safe file sharing",
      "Device security",
    ],
    outline: [
      {
        title: "Accounts and passwords",
        text: "Fix the most common weak point first, on your own phone and laptop.",
        topics: ["Password managers", "Two-step sign-in", "Shared accounts at work"],
      },
      {
        title: "Phishing and fraud",
        text: "Sort real messages from fake ones in a hands-on exercise.",
        topics: ["Warning signs", "Calls and chat messages", "Checking before you pay"],
      },
      {
        title: "Devices, data and incidents",
        text: "Good habits for the office, for home and for the café.",
        topics: ["Updates, locks and Wi-Fi", "Sharing files safely", "Reporting a problem fast"],
      },
    ],
  },
  "IT2702-201": {
    objectives: [
      {
        title: "Find your weak points",
        text: "List your systems and data, and rank what needs protection first.",
      },
      {
        title: "Control access",
        text: "Give people the access they need, and remove it when they leave.",
      },
      {
        title: "Back up and restore",
        text: "Set up backups that you have tested, not only scheduled.",
      },
      {
        title: "Prepare for an incident",
        text: "Write a one-page plan with names, numbers and first steps.",
      },
    ],
    skills: [
      "Risk review",
      "Access control",
      "Backup planning",
      "Network basics",
      "Incident response",
    ],
    outline: [
      {
        title: "Know what you have",
        text: "You cannot protect what is not on the list.",
        topics: ["Systems, data and owners", "Ranking the risks", "Quick wins for a small network"],
      },
      {
        title: "Access and backups",
        text: "Set up the two controls that prevent most damage.",
        topics: [
          "Accounts, roles and leavers",
          "Backup copies in separate places",
          "A restore test",
        ],
      },
      {
        title: "When something goes wrong",
        text: "Run a tabletop exercise with your own checklist.",
        topics: ["First hour, first day", "Who to tell, and when", "Lessons after the incident"],
      },
    ],
  },
  "BUS2701-101": {
    objectives: [
      {
        title: "Set a clear plan",
        text: "Turn a big ambition into three goals and a plan for the quarter.",
      },
      {
        title: "Organise daily work",
        text: "Write simple routines so that the work does not depend on you.",
      },
      {
        title: "Lead through others",
        text: "Delegate with a clear result, a deadline and the right support.",
      },
      {
        title: "Read your numbers",
        text: "Follow a few figures each week, and act on them early.",
      },
    ],
    skills: ["Goal setting", "Planning", "Delegation", "Process design", "Management reporting"],
    outline: [
      {
        title: "From founder to manager",
        text: "Look at where your time goes, and what only you can do.",
        topics: ["Your week on one page", "Three goals for the quarter", "Saying no"],
      },
      {
        title: "Running the operation",
        text: "Document one routine that causes trouble today.",
        topics: ["Simple written procedures", "Roles and handovers", "Quality checks"],
      },
      {
        title: "Leading people",
        text: "Practise handing over a real task.",
        topics: ["Delegating a result", "Team meetings that end on time", "Following up"],
      },
      {
        title: "Numbers that matter",
        text: "Build a weekly report that fits on one page.",
        topics: ["Sales, cash and capacity", "Reading a trend", "Your 90-day action plan"],
      },
    ],
  },
  "BUS2702-101": {
    objectives: [
      {
        title: "Know your customer",
        text: "Describe who you want to reach, and what they need to hear.",
      },
      {
        title: "Build a page that sells",
        text: "Set up a business page with a clear offer and an easy way to reply.",
      },
      { title: "Plan your posts", text: "Prepare a month of content in one afternoon." },
      { title: "Run a small ad", text: "Set a budget, start an ad and read the result." },
    ],
    skills: [
      "Customer profiles",
      "Business pages",
      "Content planning",
      "Copywriting",
      "Paid ads",
      "Campaign reports",
    ],
    outline: [
      {
        title: "Customer and message",
        text: "Start with people, not with platforms.",
        topics: [
          "One customer profile",
          "Your offer in one sentence",
          "Choosing the right channel",
        ],
      },
      {
        title: "Your business page",
        text: "Improve your own page during the session.",
        topics: ["Photos, contact and opening hours", "Reviews and replies", "A clear next step"],
      },
      {
        title: "A month of content",
        text: "Leave with four weeks of posts, ready to publish.",
        topics: ["Five kinds of posts", "Writing short copy", "Photos with your phone"],
      },
      {
        title: "Your first ad",
        text: "Set up a small test and learn to read it.",
        topics: ["Audience and budget", "Two versions of one ad", "What the results tell you"],
      },
    ],
  },
  "AI2702-101": {
    skills: ["Clear prompts", "Writing with AI", "Summaries", "Work planning"],
    agenda: [
      { time: "19:00", title: "Welcome", text: "How the session runs and how to ask questions." },
      {
        time: "19:10",
        title: "What makes a clear prompt",
        text: "Role, task, context and format, with office examples.",
      },
      {
        time: "19:50",
        title: "Prompts for writing, summaries and planning",
        text: "Live demos you can repeat the same day.",
      },
      { time: "20:15", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "LAW2703-101": {
    skills: ["Contract review", "Payment terms", "Liability limits", "Red flags"],
    agenda: [
      {
        time: "12:00",
        title: "Welcome and how to ask questions",
        text: "Use the Q&A at any time. Questions are answered in the last part.",
      },
      {
        time: "12:05",
        title: "The clauses that carry the risk",
        text: "Payment terms, termination, liability limits and dispute resolution, with SME examples.",
      },
      {
        time: "12:35",
        title: "Red flags in supplier, lease and service agreements",
        text: "What to push back on, and when to get legal advice before signing.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "TAX2703-101": {
    skills: ["Monthly returns", "Invoice checks", "Filing calendar"],
    agenda: [
      { time: "12:00", title: "Welcome", text: "What you need on your desk to follow along." },
      {
        time: "12:05",
        title: "Collecting the month's papers",
        text: "Sales, purchases and payroll in one simple checklist.",
      },
      {
        time: "12:20",
        title: "Preparing the return on screen",
        text: "A sample return, from the first figure to the final check.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "HR2703-101": {
    skills: ["HR policies", "Plain writing", "Employee onboarding"],
    agenda: [
      { time: "12:00", title: "Welcome", text: "How the session runs and how to ask questions." },
      {
        time: "12:05",
        title: "What belongs in a first handbook",
        text: "The sections a small company needs, and what can wait.",
      },
      {
        time: "12:30",
        title: "Writing rules that people read",
        text: "Before and after examples on leave, hours and conduct.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "IT2703-101": {
    skills: ["Phishing awareness", "Payment checks", "Fraud reporting"],
    agenda: [
      { time: "12:00", title: "Welcome", text: "How the session runs and how to ask questions." },
      {
        time: "12:05",
        title: "Five messages, two of them real",
        text: "A live quiz with fake invoices and spoofed senders.",
      },
      {
        time: "12:30",
        title: "A payment check that takes two minutes",
        text: "Who confirms what before money leaves the account.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "BUS2703-101": {
    skills: ["Cash flow", "Forecasting", "Collecting payments"],
    agenda: [
      { time: "12:00", title: "Welcome", text: "How the session runs and how to ask questions." },
      {
        time: "12:05",
        title: "Profit is not cash",
        text: "Why a busy month can still end with an empty account.",
      },
      {
        time: "12:20",
        title: "A 13-week forecast",
        text: "Fill in a simple sheet with sample numbers.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
};
