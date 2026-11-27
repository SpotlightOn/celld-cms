/**
 * Generates scripts/seed-posts.sql with 12 dummy posts.
 * Run: node scripts/seed-posts.mjs [authorId]
 * The author id makes the posts visible in the admin for that user; admins see them anyway.
 * Then apply the SQL to your own database (e.g. wrangler d1 execute DB --local --file=scripts/seed-posts.sql).
 */

import { writeFileSync } from "node:fs";
import path from "node:path";

const authorId = process.argv[2] ?? null;

let counter = 0;
const id = (prefix) => `${prefix}-${++counter}`;
const hero = (title, description, backgroundColor = "light") => ({
  type: "Hero",
  props: { id: id("hero"), title, description, align: "center", backgroundColor, backgroundImage: "" },
});
const heading = (text, level = "2") => ({ type: "Heading", props: { id: id("heading"), text, level: String(level) } });
const text = (value) => ({ type: "Text", props: { id: id("text"), text: value } });
const card = (title, description, variant = "light") => ({
  type: "Card",
  props: { id: id("card"), title, description, variant },
});
const features = (title, items) => ({
  type: "FeatureGrid",
  props: {
    id: id("features"),
    title,
    items: items.map(([itemTitle, itemText]) => ({ title: itemTitle, description: itemText })),
  },
});
const split = (title, description) => ({
  type: "FeatureSplit",
  props: { id: id("split"), title, description, image: "" },
});
const stats = (items) => ({
  type: "Stats",
  props: { id: id("stats"), items: items.map(([value, label]) => ({ value, label })) },
});
const cta = (title, description, buttonLabel) => ({
  type: "CTA",
  props: { id: id("cta"), title, description, buttonLabel, buttonHref: "/contact" },
});

const posts = [
  {
    slug: "designing-for-calm",
    title: "Designing for Calm",
    date: [2026, 10, 12],
    blocks: [
      hero("Designing for Calm", "Why a quieter interface can do more than a louder one.", "light"),
      text("A calm product does not compete for attention. It gives people a clear place to start, a gentle path forward, and enough space to think. The result feels less like software and more like a well-organized room."),
      heading("Less, but better"),
      text("Restraint is not the absence of ideas. It is the discipline to keep only what helps. Every extra control, badge, and animation asks something of the person using your product."),
      features("Three habits of calm interfaces", [
        ["One primary action", "Make the next step obvious and keep secondary choices out of the way."],
        ["Generous rhythm", "Whitespace is not empty. It is the pace at which information arrives."],
        ["Predictable motion", "Movement should explain a change, never decorate it."],
      ]),
      cta("Want to talk about design?", "We would love to hear what you are building.", "Get in touch"),
    ],
  },
  {
    slug: "the-quiet-power-of-typography",
    title: "The Quiet Power of Typography",
    date: [2026, 9, 28],
    blocks: [
      hero("The Quiet Power of Typography", "Good type is felt before it is read.", "dark"),
      text("Typography carries most of the personality of a page. Long before someone reads a sentence, the shape of the letters has already told them whether this place feels careful, hurried, playful, or serious."),
      heading("Start with reading"),
      text("A comfortable measure, enough leading, and a predictable hierarchy will take you further than a fashionable typeface. Choose for the longest paragraph on the page, not the shortest headline."),
      stats([["60–75", "characters per line"], ["1.5", "comfortable line height"], ["2", "weights are usually enough"]]),
      card("A small rule", "If a layout needs three font families to feel finished, the hierarchy is probably doing too little work.", "dark"),
    ],
  },
  {
    slug: "why-we-love-small-details",
    title: "Why We Love Small Details",
    date: [2026, 9, 9],
    blocks: [
      hero("Why We Love Small Details", "The little things are what make a product feel looked after.", "accent"),
      text("A button that responds instantly. A form that remembers where you were. An empty state that explains what to do next. None of these are features on a roadmap, and all of them are remembered."),
      split("Care is cumulative", "People rarely notice a single thoughtful detail. They notice the feeling that someone anticipated them — and that feeling is built one small decision at a time."),
      features("Where details matter most", [
        ["First run", "The first minute sets the tone for everything that follows."],
        ["Empty states", "They are the most-read copy in any product."],
        ["Failure", "A graceful error builds more trust than a perfect happy path."],
      ]),
      cta("Building something careful?", "Tell us about the details that matter to you.", "Say hello"),
    ],
  },
  {
    slug: "a-field-guide-to-better-meetings",
    title: "A Field Guide to Better Meetings",
    date: [2026, 8, 21],
    blocks: [
      hero("A Field Guide to Better Meetings", "Fewer, shorter, and with a reason to exist.", "light"),
      text("A meeting is a way to spend other people's attention. Like any budget, it deserves a little planning. The simplest improvement is to write down why you are gathering before you send the invite."),
      heading("Before you invite anyone"),
      text("If the outcome can be written in a document, write the document. If the decision needs a conversation, keep the group small and the agenda short."),
      features("A useful agenda", [
        ["Purpose", "One sentence: what will be different when this ends?"],
        ["Inputs", "What everyone should read beforehand."],
        ["Decision", "Who decides, and how will you know it was made?"],
      ]),
      stats([["25", "minutes is often enough"], ["5", "people keep a conversation sharp"], ["1", "decision per meeting"]]),
    ],
  },
  {
    slug: "building-products-that-last",
    title: "Building Products That Last",
    date: [2026, 8, 2],
    blocks: [
      hero("Building Products That Last", "Durability is a design decision, not an accident.", "dark"),
      text("Products age well when their underlying ideas stay simple. Trends come and go, but a clear model of what the product does — and what it refuses to do — remains useful for years."),
      heading("Boring foundations, remarkable results"),
      text("Invest in the unglamorous parts: predictable data, honest names, and patterns that can be reused without explanation. Speed comes from clarity, not from cleverness."),
      card("The test", "Imagine adding one more feature. If it makes the existing ones harder to explain, the model needs work first.", "dark"),
      cta("Have a long-lived product?", "We like problems that are measured in years.", "Start a conversation"),
    ],
  },
  {
    slug: "notes-on-slow-mornings",
    title: "Notes on Slow Mornings",
    date: [2026, 7, 14],
    blocks: [
      hero("Notes on Slow Mornings", "A small argument for beginning the day gently.", "light"),
      text("There is a particular kind of clarity that only arrives when nothing is asking for you yet. It is worth protecting. Not as a ritual for its own sake, but as the quiet part of good work."),
      split("Make room before the noise", "A page, a pen, and ten unhurried minutes can tell you more about the day ahead than any notification."),
      features("A gentle start", [
        ["No screens first", "Let your own thoughts arrive before everyone else's."],
        ["One priority", "Choose the thing that would make today feel successful."],
        ["A real break", "Step outside, even briefly. The light changes everything."],
      ]),
      card("Small and repeatable", "The best morning routine is the one you can keep on a difficult Tuesday."),
    ],
  },
  {
    slug: "the-case-for-fewer-tools",
    title: "The Case for Fewer Tools",
    date: [2026, 6, 26],
    blocks: [
      hero("The Case for Fewer Tools", "Every new tool promises focus and quietly asks for maintenance.", "accent"),
      text("A tool is only free until you count the switching, the syncing, and the second place where the same information now lives. Fewer tools mean fewer seams to manage."),
      heading("A simple test"),
      text("Before adding something new, ask what you would remove. If nothing comes to mind, you probably do not need the new thing yet."),
      stats([["3", "tools for most jobs"], ["1", "place for each decision"], ["0", "sync problems worth solving"]]),
      features("What good tools share", [
        ["They stay out of the way", "You notice them when they are missing, not while working."],
        ["They keep data portable", "You can leave without an export ceremony."],
        ["They are boring", "Novelty is a cost that shows up later."],
      ]),
    ],
  },
  {
    slug: "color-contrast-and-clarity",
    title: "Color, Contrast, and Clarity",
    date: [2026, 6, 5],
    blocks: [
      hero("Color, Contrast, and Clarity", "Beautiful color starts with readable color.", "dark"),
      text("Color is a powerful way to show structure, but it is a poor way to carry meaning alone. When contrast is low or color is the only signal, the design stops working for a surprising number of people."),
      heading("Build in layers"),
      text("Start with a neutral palette that works everywhere. Add one accent for action and one for feedback. If a third color is needed, it is often a sign that the hierarchy needs another look."),
      card("Check the quiet case", "Look at your interface in bright sunlight and in dark mode. What survives is usually the real design."),
      stats([["4.5:1", "minimum text contrast"], ["1", "accent is enough"], ["2", "themes cover most needs"]]),
    ],
  },
  {
    slug: "making-space-for-deep-work",
    title: "Making Space for Deep Work",
    date: [2026, 5, 17],
    blocks: [
      hero("Making Space for Deep Work", "Attention is a resource you can schedule.", "light"),
      text("The most valuable work rarely happens in the gaps between meetings. It needs a long, uninterrupted block and the permission to ignore everything else for a while."),
      split("Protect the block", "Treat focus time like an appointment with someone important — because it is one. Put it on the calendar and defend it."),
      features("A workable setup", [
        ["Close the loops", "Clear small obligations before the block starts."],
        ["One tab", "Keep only what the task needs in front of you."],
        ["A stopping point", "Write the next sentence down so tomorrow starts easily."],
      ]),
      cta("Want fewer interruptions?", "We write about focus, tools, and building well.", "Read more"),
    ],
  },
  {
    slug: "what-good-documentation-looks-like",
    title: "What Good Documentation Looks Like",
    date: [2026, 4, 29],
    blocks: [
      hero("What Good Documentation Looks Like", "Write for the person who arrives in a hurry.", "accent"),
      text("Documentation is part of the product. Good documentation answers the next question before it is asked, and it is organized around what someone is trying to do rather than how the system is built."),
      heading("Three kinds of pages"),
      text("A quick start gets someone to a first result. A guide explains a complete task. A reference answers precise questions. Mixing them makes all three harder to use."),
      features("The ingredients", [
        ["A real example", "Concrete values beat abstract descriptions."],
        ["Clear boundaries", "Say what something does not do."],
        ["A way out", "Always show how to undo or recover."],
      ]),
      cta("Documents that need work?", "We help teams make knowledge easy to find.", "Get in touch"),
    ],
  },
  {
    slug: "from-sketch-to-ship",
    title: "From Sketch to Ship",
    date: [2026, 4, 8],
    blocks: [
      hero("From Sketch to Ship", "A short story about closing the distance between an idea and a release.", "dark"),
      text("The gap between a sketch and a shipped feature is mostly a series of small decisions made early. The earlier they are made, the less expensive they are to change."),
      heading("Make the vague parts concrete"),
      text("A rough prototype surfaces more truth than a long discussion. Put something clickable in front of people while the idea is still cheap to throw away."),
      stats([["1", "question per prototype"], ["10", "minutes to test an assumption"], ["3", "screens tell most of the story"]]),
      card("Ship the smallest honest version", "It should be complete enough to learn from and small enough to replace."),
    ],
  },
  {
    slug: "the-shape-of-a-good-week",
    title: "The Shape of a Good Week",
    date: [2026, 3, 19],
    blocks: [
      hero("The Shape of a Good Week", "A little structure leaves room for the unexpected.", "light"),
      text("A good week is not a packed one. It has a clear center, a few protected blocks, and enough slack that a surprise does not ruin everything."),
      heading("Design the rhythm"),
      text("Decide when thinking happens, when talking happens, and when nothing is scheduled at all. The boundaries make the days feel longer."),
      features("A simple pattern", [
        ["Monday", "Choose the one thing that matters most."],
        ["Midweek", "Do the work that needs the most attention."],
        ["Friday", "Tidy, document, and leave a clear starting point."],
      ]),
      cta("Need a fresh start?", "Browse the rest of the journal for more ideas.", "See all posts"),
    ],
  },
];

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

const rows = posts.map((post) => {
  const puck = JSON.stringify({ content: post.blocks, zones: {}, root: { props: {} } });
  const data = JSON.stringify({ body: puck });
  const [year, month, day] = post.date;
  const timestamp = Date.UTC(year, month - 1, day, 9, 0, 0);
  return `INSERT INTO \`entry\` (\`type\`, \`slug\`, \`title\`, \`published\`, \`created_at\`, \`modified_at\`, \`author_id\`, \`thumbnail_id\`, \`data\`, \`parent_id\`, \`weight\`)
VALUES ('post', ${sqlString(post.slug)}, ${sqlString(post.title)}, 1, ${timestamp}, ${timestamp}, ${authorId ? sqlString(authorId) : "NULL"}, NULL, ${sqlString(data)}, NULL, 0);`;
});

for (const post of posts) {
  const puck = JSON.stringify({ content: post.blocks, zones: {}, root: { props: {} } });
  const parsed = JSON.parse(JSON.parse(JSON.stringify({ body: puck })).body);
  if (!Array.isArray(parsed.content) || parsed.content.length < 3) {
    throw new Error(`Invalid Puck content for ${post.slug}`);
  }
}

const out = `-- 12 dummy posts for the blog archive.
-- Generated by scripts/seed-posts.mjs — edit the generator, not this file.
-- Apply: wrangler d1 execute DB --local --file=scripts/seed-posts.sql
${rows.join("\n")}
`;

const target = path.join(import.meta.dirname, "..", "scripts", "seed-posts.sql");
writeFileSync(target, out);
console.log(`Wrote ${rows.length} posts to ${target}`);
