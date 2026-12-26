import Link from "next/link";
import { Section } from "@/components/layout";
import { Badge } from "@/components/ui";
import {
  proficiencyLevels,
  getSkills,
  getCertifications,
  type Proficiency,
} from "@/data/skills";
import { headingId, pageMetadata } from "@/lib/utils";

export const metadata = pageMetadata(
  "Skills & Certifications",
  "Technical expertise and professional certifications across data, engineering, and leadership."
);

// Category display configuration (typed as literal tuple for compile-time safety)
const categoryOrder = [
  "Languages",
  "Frameworks & Libraries",
  "Data Science & Analytics",
  "Platforms & Infrastructure",
  "Tools",
  "Leadership & Operations",
] as const;

type CategoryName = (typeof categoryOrder)[number];

interface SkillItem {
  name: string;
  category: string;
  proficiency: string;
  order: number;
}

function groupAndSortSkills(skills: SkillItem[]) {
  // Group skills by category
  const skillsByCategory: Record<string, SkillItem[]> = {};
  for (const skill of skills) {
    const cat = skill.category;
    if (!skillsByCategory[cat]) {
      skillsByCategory[cat] = [];
    }
    skillsByCategory[cat]!.push(skill);
  }

  // Sort skills within each category by order
  for (const categorySkills of Object.values(skillsByCategory)) {
    categorySkills.sort((a, b) => a.order - b.order);
  }

  // Detect unknown categories
  const unknownCategories = Object.keys(skillsByCategory).filter(
    (cat) => !categoryOrder.includes(cat as CategoryName)
  );

  // Development-time warning for unknown categories
  if (process.env.NODE_ENV !== "production" && unknownCategories.length > 0) {
    console.warn(
      `[Skills Data Inconsistency] Unknown skill categories found: ${unknownCategories.join(", ")}. ` +
        `Add these to categoryOrder in skills/page.tsx or fix the category names in the MDX files.`
    );
  }

  // Create ordered categories array
  const orderedCategories = categoryOrder
    .filter((cat) => cat in skillsByCategory)
    .map((cat) => ({
      name: cat,
      skills: skillsByCategory[cat]!,
    }));

  return [
    ...orderedCategories,
    ...unknownCategories.map((cat) => ({
      name: cat,
      skills: skillsByCategory[cat]!,
    })),
  ];
}

// Lead skills. Every proof line restates the Experience page or the public resume.
const leadGroups = [
  {
    title: "Analytics",
    items: [
      {
        skills: "Machine Learning",
        proof:
          "Found 20+ product associations that guided where items are stored",
        source: "Becton, Dickinson, 2020 to 2023",
      },
      {
        skills: "Operations Research",
        proof:
          "Built a 3D bin-packing model that saved about $300,000 a year in line\u2011haul shipping at a pilot distribution center",
        source: "Becton, Dickinson, 2020 to 2023",
      },
      {
        skills: "R Shiny and PostgreSQL",
        proof: "Built interactive dashboards and simulation tools",
        source: "Becton, Dickinson, 2020 to 2023",
      },
      {
        skills: "Python, SQL, and R",
        proof: "Expert level in all three",
        source: "Skills section of my resume",
      },
    ],
  },
  {
    title: "Process improvement",
    items: [
      {
        skills: "Six Sigma",
        proof:
          "Led 10+ Black Belts and project managers through 32 projects worth $50.2 million",
        source: "UnitedHealth Group, 2018 to 2019",
      },
      {
        skills: "Lean",
        proof: "Led a Lean project that saved $1.4 million a year",
        source: "Saint Clare\u2019s Health System, 2013 to 2015",
      },
      {
        skills: "Kaizen",
        proof: "Led four Kaizen events at a specialty distribution center",
        source: "Becton, Dickinson, 2019 to 2020",
      },
      {
        skills: "Project Management",
        proof: "Built the process that took projects from intake to completion",
        source: "UnitedHealth Group, 2018 to 2019",
      },
    ],
  },
  {
    title: "Team leadership",
    items: [
      {
        skills: "Team Management",
        proof: "Lead a team of six Associate Directors",
        source: "Merck, 2024 to present",
      },
      {
        skills: "Mentorship",
        proof:
          "Coached three project leaders who delivered more than $4.1 million in savings",
        source: "Becton, Dickinson, 2019 to 2020",
      },
      {
        skills: "Cross-functional Collaboration",
        proof: "Remove blockers and coordinate dependencies across functions",
        source: "Merck, 2024 to present",
      },
    ],
  },
];

const textLink =
  "text-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline";

export default async function SkillsPage() {
  const skills = await getSkills();
  const certifications = await getCertifications();
  const sortedCategories = groupAndSortSkills(skills);

  return (
    <Section className="pt-12 md:pt-20">
      <h1 className="text-4xl font-bold tracking-tight">
        Skills & Certifications
      </h1>
      <p className="text-muted-foreground mt-4 text-lg">
        Analytics, process improvement, and team leadership.
      </p>

      <h2
        id="certifications"
        className="mt-10 text-2xl font-semibold tracking-tight"
      >
        Certifications
      </h2>
      <ul className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-3">
        {certifications.map((cert) => (
          <li key={cert.abbreviation}>
            <p className="font-medium">
              {cert.name} ({cert.abbreviation})
            </p>
            <p className="text-muted-foreground mt-1 text-sm">{cert.issuer}</p>
          </li>
        ))}
      </ul>

      <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
        {leadGroups.map((group) => (
          <section key={group.title}>
            <h2
              id={headingId(group.title)}
              className="text-2xl font-semibold tracking-tight"
            >
              {group.title}
            </h2>
            <ul className="divide-border border-border mt-4 divide-y border-y">
              {group.items.map((item) => (
                <li key={item.skills} className="py-3">
                  <p className="font-semibold">{item.skills}</p>
                  <p className="mt-1 text-sm text-pretty">{item.proof}</p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {item.source}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-x-6">
        <Link href="/experience" className={textLink}>
          See my full experience
        </Link>
        <a
          href="/static/dan-haight-resume.pdf"
          download="Dan Haight - Resume.pdf"
          className={textLink}
        >
          Download resume
        </a>
      </div>

      {/* The same styles as sr-only: search skips text that has that class */}
      <h2
        id="all-skills"
        className="absolute -m-px size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]"
      >
        All skills
      </h2>
      <details className="border-border mt-10 border-t pt-4">
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">
          Show all {skills.length} skills
        </summary>
        <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span>Proficiency:</span>
          {proficiencyLevels.map((level) => (
            <Badge key={level} variant={level}>
              {level.charAt(0).toUpperCase() + level.slice(1)}
            </Badge>
          ))}
        </div>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          {sortedCategories.map((category) => (
            <div key={category.name}>
              <h3 className="text-lg font-semibold">{category.name}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {category.skills.map((skill) => (
                  <Badge
                    key={skill.name}
                    variant={skill.proficiency as Proficiency}
                  >
                    {skill.name}
                    <span className="sr-only">
                      {" "}
                      ({skill.proficiency} proficiency)
                    </span>
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </details>
    </Section>
  );
}
