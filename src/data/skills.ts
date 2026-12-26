// Shared skills utilities and certifications data
// Skills content now lives in src/content/skills/*.mdx (Velite collection)
// Used by: /skills, /about

async function getVeliteSkills() {
  const velite = await import("#site/content");
  return velite.skills;
}

export const proficiencyLevels = [
  "expert",
  "advanced",
  "intermediate",
  "basic",
] as const;
export type Proficiency = (typeof proficiencyLevels)[number];

export type Certification = {
  name: string;
  issuer: string;
  abbreviation: string;
};

export const certifications: Certification[] = [
  {
    name: "Six Sigma Black Belt",
    abbreviation: "SSBB",
    issuer: "American Society for Quality (ASQ)",
  },
  {
    name: "Certified in Planning and Inventory Management",
    abbreviation: "CPIM",
    issuer: "Association for Supply Chain Management (ASCM/APICS)",
  },
  {
    name: "Certified Professional",
    abbreviation: "CP",
    issuer: "Association of Clinical Research Professionals (ACRP)",
  },
];

// Curated skills summary for the about page
// This is an intentionally small subset showcasing key skills
const skillsSummary: Record<string, string[]> = {
  "Languages & Tools": ["Python", "SQL", "TypeScript", "React", "FastAPI"],
  "Data & ML": [
    "Machine Learning",
    "Statistical Modeling",
    "Data Engineering",
    "ETL Pipelines",
  ],
  Platforms: ["PostgreSQL", "Docker", "AWS", "Railway"],
  Leadership: [
    "Team Management",
    "Strategy Development",
    "Stakeholder Communication",
    "Mentorship",
  ],
};

// Development-time validation: ensure summary skills exist in the Velite collection
if (process.env.NODE_ENV !== "production") {
  (async () => {
    try {
      const veliteSkills = await getVeliteSkills();
      const allSkillNames = veliteSkills.map((s) => s.name);
      const summarySkills = Object.values(skillsSummary).flat();

      for (const skill of summarySkills) {
        if (!allSkillNames.includes(skill)) {
          console.warn(
            `[Skills Data Inconsistency] The skill '${skill}' from the 'about' page summary does not exist in the Velite skills collection.`
          );
        }
      }
    } catch {
      // Velite content not available - validation skipped
    }
  })();
}

export function getSkillsSummary(): Record<string, string[]> {
  return skillsSummary;
}

export async function getSkills() {
  return getVeliteSkills();
}

export async function getCertifications(): Promise<Certification[]> {
  return certifications;
}
