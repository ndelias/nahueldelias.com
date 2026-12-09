// The words on the homepage (Works) and About, as data: his line, how he
// thinks about product, about him, his experience, the work list and the
// ways to reach him. The pages change only how it's shown, never what it
// says.
import { SECTION_LABELS, entryHref, entryNumber, entryYears, homepageEntries } from './entries';

// The line under his name, on the homepage and on About (his, 2026-11-25).
export const LINE = "I work closely with users and clients. I start with the people I'm building for, and use today's tools to get them something better, faster.";

// How he thinks about product: each step and its description, drafted from
// what he said about his work (2026-11-25).
export const STEPS = [
  { title: 'Be curious', line: "Have conversations with the people you're building for, and listen more than you pitch. Consider every potential customer's perspective, not only the loudest one." },
  { title: 'Understand the problem', line: 'Fall in love with the problem, not the solution. Know who has it, how often, and what it costs them, and back that up with data before deciding what to build.' },
  { title: 'Map the journey', line: 'Map out the product journey for each user, from the first time they hear about it to the day they rely on it. The gaps usually show up in the handoffs.' },
  { title: 'Know what the build needs', line: 'Understand every requirement before writing code. Work end to end, and know when to pull others in.' },
  { title: 'Mindless when it works', line: 'When it works, people move through the product without thinking about it. They remember what they got done, not how they did it.' },
];

// About me, in his words (2026-11-25).
export const STATEMENT =
  "I'm a founding product engineer at vers1ons, where I've built everything from licensing to payouts to the mobile app. Before that I interned at Techstars, working with startups in their accelerator program, and did client strategy for EY wavespace through USC. From all of it, I've realized that coding is the easy part now. The products that win stay closest to the people using them, and understand and sell the problem better than anyone else.";

export const EXPERIENCE: { when: string; role: string; where: string; line: string; href?: string }[] = [
  { when: '2025 – now', role: 'Founding Product Engineer', where: 'vers1ons', line: 'Product, design and code for music licensing and distribution.', href: '/work/vers1ons/' },
  { when: '2025', role: 'Software Engineering Intern', where: 'vers1ons', line: 'Built the landing page and messaging UI, then moved into backend and API work.' },
  { when: '2025', role: 'Design Strategist', where: 'EY', line: 'Client experience strategy for EY wavespace, a contract through USC Iovine and Young.' },
  { when: '2025', role: 'Product Designer and UX Researcher', where: 'Techstars / VideoDraft', line: 'A Techstars intern, placed with VideoDraft. Designed the flow and agent experience for its AI text-to-video app.' },
  { when: '2024', role: 'AI/LLM Evaluation', where: 'Outlier AI', line: 'Contract work refining prompts and flagging hallucinations.' },
];

export const EDUCATION = { role: 'M.S. Integrated Design, Business, and Computer Science', where: 'USC Iovine and Young Academy' };
export const LEADERSHIP = {
  when: '2024 – now',
  role: 'Founder and Mentor',
  where: 'Ignite',
  line: 'A mentorship program that has helped 50+ high school students apply to college and careers.',
};

// My work: every listed project, in the order /work shows them.
export const work = () =>
  homepageEntries().map((entry) => ({
    entry,
    href: entryHref(entry),
    kicker: [entryNumber(entry), SECTION_LABELS[entry.collection], entryYears(entry)].join(' · '),
  }));

// The Works cards (2026-12-08): under each title, what the project is and
// what Nahuel did on it, as he set them. Disciplines use the site's own set
// (DISCIPLINES in lib/model.ts).
export const WORK_META: Record<string, { category: string; did: string[] }> = {
  vers1ons: { category: 'Music licensing marketplace', did: ['Product', 'Design', 'Frontend', 'Backend'] },
  vera: { category: 'Developer tool', did: ['Product', 'Design', 'Frontend', 'Backend'] },
  cadence: { category: 'Daily game', did: ['Product', 'Design', 'Frontend'] },
  bespoke: { category: 'Artisan marketplace', did: ['Product', 'Design'] },
};

// About's "Start with": two projects and why, in his words (2026-12-08).
export const START = [
  { id: 'vers1ons', why: 'Where I lead product, design, and code for music licensing and distribution.' },
  { id: 'vera', why: 'A review agent for AI-written code, built alone from the research to the release.' },
];

export const RESUME = '/nahuel-delias-resume.pdf';
export const LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/nahuel-d-elias' },
  { label: 'Email', href: 'mailto:njdelias@gmail.com' },
  { label: 'GitHub', href: 'https://github.com/ndelias' },
];
