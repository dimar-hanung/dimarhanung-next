// English copy for the home page (/). The Indonesian twin is ./id.ts and must
// keep the same shape.

import type { HomeThemeId } from "~/data/home-themes";

// Inquiry form budget options and the starting price under "How I can help".
const budgets = ["$20-60", "$60-300", "$300-600", "$600+", "Not sure yet"];
const startingPrice = "Projects start from about $20.";

export type NeedKey = "web" | "ai" | "frontend" | "video" | "other";

// Name and one line per theme in the theme picker (data/home-themes.ts).
interface ThemeCopy {
  name: string;
  description: string;
}

export interface WhatsAppFields {
  name: string;
  email: string;
  need: string;
  budget: string;
  message: string;
}

const en = {
  seo: {
    title: "Dimar Hanung | Freelance Software Engineer",
    description:
      "I build apps fast with AI, and they stay secure and stable in production. 6+ years of experience, from first idea to a stable release.",
    ogLocale: "en_US",
  },
  nav: {
    home: "Dimar Hanung, home",
    work: "Work",
    services: "Services",
    process: "How I work",
    blog: "Blog",
    contact: "Contact",
    language: "Language",
    english: "English",
    indonesian: "Bahasa Indonesia",
  },
  hero: {
    intro: "Dimar Hanung · Software Engineer, 6+ years",
    role: "Software Engineer, 6+ years",
    titleStart: "I ship apps fast with AI,",
    titleAccent: "and they stay secure and stable in production.",
    lead: "Strong fundamentals and a safe way of working with AI: I pick up whatever stack your product needs and take it from first idea to a stable release.",
    discuss: "Discuss your project",
    seeWork: "See my work",
    downloadCv: "Download CV",
    location: "Tangerang Selatan · WIB (UTC+7)",
    remote: "Remote, worldwide",
    caption:
      "Software Engineer at Universitas Terbuka. Based in Tangerang Selatan, working remote.",
    photoToggle: "Show my real photo",
    proof: [
      { value: "6+ yrs", label: "shipping production software" },
      { value: "7", label: "systems built for Universitas Terbuka" },
      { value: "15+", label: "work & personal projects" },
      { value: "3 kyu", label: "Codewars rank" },
    ],
  },
  themes: {
    title: "Change the look of this page",
    sub: (count: number) => `Choose from ${count} designs for this page. I researched and built each one with AI, then checked and edited it by hand. Your pick is saved for your next visit.`,
    listLabel: "Themes",
    current: (name: string, description: string) => `Now showing ${name}. ${description}`,
    items: {
      modern: { name: "Modern", description: "Clean sans-serif, soft rounded panels and one rose accent. The default." },
      brutalist: { name: "Brutalist", description: "Raw structure: mono type, heavy black borders, no polish." },
      cartoon: {
        name: "Cartoon",
        description: "Thick outlines, flat bright fills and bouncy shapes, like a Sunday-morning cartoon.",
      },
      ancient: { name: "Illuminated", description: "An illuminated manuscript: vellum, gilded initials, blackletter." },
      terminal: { name: "Terminal", description: "Green phosphor on a CRT, everything in monospace." },
      swiss: {
        name: "Swiss",
        description: "International Typographic Style: a strict grid, grotesk type, red and black.",
      },
      newspaper: { name: "Broadsheet", description: "A broadsheet front page: serif headlines, columns and rules." },
      "retro-os": {
        name: "Retro desktop",
        description: "A late-90s desktop: bevelled grey windows, title bars, teal wallpaper.",
      },
      pixel: { name: "Pixel", description: "8-bit arcade: pixel type, chunky blocks, a small palette." },
      lab: {
        name: "Future Gadget Lab",
        description: "The lab from Steins;Gate: nixie tubes, worn notebooks, divergence readouts.",
      },
      swarm: {
        name: "Mouse Swarm",
        description: "A shared design canvas where ten cursors, some of them bots, build the page while you watch.",
      },
      alloy: { name: "Alloy", description: "A polished metal sculpture turns in the light, rendered in 3D with Three.js." },
      selat: { name: "Selat", description: "A coastal panorama unfolds in layers, from distant peaks to the water’s edge." },
      filmstrip: { name: "Filmstrip", description: "Browse my projects one frame at a time on a strip of film." },
      squeeze: { name: "Squeeze", description: "A poster with elastic lettering. Move across my name to stretch the letters." },
    } satisfies Record<HomeThemeId, ThemeCopy>,
    // Copy for a theme's slot components (pages/(home)/components/themes/<id>/).
    // Each theme owns its block; add the same keys to id.ts.
    extras: {
      // ---- theme: modern ----
      modern: {},

      // ---- theme: brutalist ----
      brutalist: {},

      // ---- theme: cartoon ----
      cartoon: {},

      // ---- theme: ancient ----
      ancient: {},

      // ---- theme: terminal ----
      terminal: {},

      // ---- theme: swiss ----
      swiss: {},

      // ---- theme: newspaper ----
      newspaper: {
        // Nameplate ears and folio line (components/themes/newspaper/hero-start.vue).
        // "Vol. VI": six years of shipping, as a newspaper counts its years.
        edition: "Freelance edition",
        motto: "All the work that's fit to ship",
        volume: "Vol. VI",
        place: "Tangerang Selatan, Indonesia",
        dateLocale: "en-GB",
      },

      // ---- theme: retro-os ----
      "retro-os": {
        // Title bar of the hero window (pages/(home)/components/themes/retro-os/hero-start.vue).
        heroTitle: "Welcome",
      },

      // ---- theme: pixel ----
      pixel: {},

      // ---- theme: lab ----
      // The sign-off under the footer (themes/lab/page-end.vue). A line from
      // the show, so it stays the same in both languages.
      lab: { signoff: "El Psy Kongroo." },

      // ---- theme: swarm ----
      swarm: {
        // Name tags of the cursors that build the page (themes/swarm/page-start.vue),
        // in the order they join; phones get the first six. Bots get a robot mark.
        crew: [
          { name: "Designer", bot: false },
          { name: "Layout bot", bot: true },
          { name: "Writer", bot: false },
          { name: "Developer", bot: false },
          { name: "Copy bot", bot: true },
          { name: "Editor", bot: false },
          { name: "Image bot", bot: true },
          { name: "Art director", bot: false },
          { name: "QA bot", bot: true },
          { name: "Reviewer", bot: false },
        ],
        // The build button in the nav (themes/swarm/nav-actions.vue). The
        // label is the button's full name; it starts with the visible word.
        replay: "Replay",
        replayLabel: "Replay the build",
        skip: "Skip",
        skipLabel: "Skip the build",
      },
      alloy: {},
      selat: {},
      filmstrip: {
        previous: "Previous frame",
        next: "Next frame",
        gallery: "Project gallery",
      },
      squeeze: {},
    },
  },
  work: {
    title: "Selected work",
    sub: "Systems I designed and built end to end, now running for thousands of students and staff.",
    filters: {
      all: "All",
      fullstack: "Full-stack",
      frontend: "Front-end",
      backend: "Back-end",
      ai: "AI",
    },
    filterLabel: "Filter projects",
    caseStudy: "Case study",
    screenshotAlt: (title: string) => `${title} screenshot`,
    seeAll: "See all 15+ projects",
  },
  services: {
    title: "How I can help",
    sub: "Not sure which service fits? Tell me what you have in mind and I'll suggest one.",
    startingPrice,
    timelineLabel: "Typical timeline",
    ask: "Ask about this",
    items: [
      {
        need: "web" as NeedKey,
        title: "New web app, end to end",
        body: "From idea to a deployed product: frontend, backend, database and the admin side.",
        points: [
          "Frontend, backend and database, in the stack that fits your team",
          "Login, roles, payments, file uploads",
          "Deployed, monitored and documented",
        ],
        timeline: "4–8 weeks",
      },
      {
        need: "ai" as NeedKey,
        title: "AI prototype → real product",
        body: "You have a vibe-coded MVP that works on a good day. I make it survive real users.",
        points: [
          "Clean structure you can keep building on",
          "Tests, error handling and security basics",
          "AI features that stay fast and affordable",
        ],
        timeline: "2–4 weeks",
      },
      {
        need: "frontend" as NeedKey,
        title: "Frontend that feels right",
        body: "Redesign or speed up an existing interface, down to the small details users notice.",
        points: [
          "Faster pages and smoother interactions",
          "Accessible, responsive, consistent UI",
          "A component library your team can reuse",
        ],
        timeline: "1–3 weeks",
      },
      {
        need: "video" as NeedKey,
        title: "Promotional and short-form videos",
        body: "I make videos to introduce your product or service. For short clips, I can adapt a trending TikTok format to your message.",
        samplesLabel: "My work on TikTok",
        timeline: "Varies by project",
      },
    ],
  },
  process: {
    title: "How we'd build your app",
    steps: [
      {
        title: "30-minute intro call",
        body: "Free. We talk about the problem and the deadline, not the tech.",
      },
      {
        title: "Written plan & estimate",
        body: "Scope, price and milestones in writing within two days.",
      },
      {
        title: "A demo every week",
        body: "A link you can click, not a status report. AI speed, reviewed by me.",
      },
      {
        title: "Handover, no lock-in",
        body: "Code, docs and a walkthrough, so your team can carry it on.",
      },
    ],
  },
  contact: {
    title: "Have a project in mind?",
    lead: `Tell me about your project. I reply within one working day with questions or a first plan, and the first call is free.`,
    emailLabel: "Email",
    copyEmail: "Copy email",
    copied: "Copied",
    localTime: (time: string) => `It's ${time} in Tangerang Selatan (WIB)`,
    localTimeFallback: "Tangerang Selatan, Indonesia (WIB)",
    introCall: "Free 30-minute intro call",
    nda: "NDA on request",
  },
  form: {
    title: "Send a project inquiry",
    subtitle: "Takes about a minute.",
    name: "Your name",
    namePlaceholder: "Jane Doe",
    nameError: "Please add your name.",
    email: "Email",
    emailPlaceholder: "jane@company.com",
    emailError: "That email doesn't look right.",
    need: "What do you need?",
    needs: {
      web: "New web app",
      ai: "AI prototype → product",
      frontend: "Frontend polish",
      video: "Video creation",
      other: "Something else",
    } as Record<NeedKey, string>,
    needError: "Pick one so I know where to start.",
    budget: "Budget",
    optional: "(optional)",
    budgets,
    message: "About the project",
    messagePlaceholder: "What are you building, and what does done look like?",
    videoPlaceholder: "Who is the video for, and what should it say? Share a link to an example if you have one.",
    messageError: "A sentence or two helps me reply with something useful.",
    submit: "Send via WhatsApp",
    note: "Opens WhatsApp with your message filled in.",
    thanks: (name: string) => `Thanks, ${name}!`,
    sent: "WhatsApp has your message ready. Press send there, and I'll reply within one working day.",
    summaryNeed: "Need",
    summaryBudget: "Budget",
    summaryReply: "Reply to",
    summaryNone: "Not given",
    openAgain: "WhatsApp didn't open? Open it again",
    again: "Send another",
    whatsappMessage: (f: WhatsAppFields) =>
      `Hi Dimar, I'm ${f.name} (${f.email}).\n\nNeed: ${f.need}\nBudget: ${f.budget}\n\n${f.message}`,
  },
  more: {
    title: "Beyond client work",
    items: [
      { source: "Codewars · SoloLearn", title: "Challenges", count: "3 kyu", to: "/challenges" },
      { source: "Achievements", title: "Certificates", count: "12+", to: "/certificates/gallery" },
      { source: "Frontend Mentor", title: "UI challenges", count: "10+", to: "/challenges/ui-general" },
      // No /fun-stuff index page yet, so this one is not a link.
      { source: "Experiments", title: "Fun stuff", count: "10+", to: "" },
    ],
  },
  footer: {
    siteLabel: "On this site",
    socialLabel: "Elsewhere",
    site: {
      projects: "Projects",
      blog: "Blog",
      tools: "Tools",
      certificates: "Certificates",
      challenges: "Challenges",
    },
    builtWith: "Built with Nuxt and Tailwind CSS.",
    source: "Source on GitHub",
    backToTop: "Back to top",
  },
  mobileBar: {
    note: "Replies within a day",
    cta: "Discuss your project",
  },
};

export type HomeMessages = typeof en;

export default en;
