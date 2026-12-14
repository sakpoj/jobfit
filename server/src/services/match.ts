import type { Analysis } from "./analyze";

export type Flag = {
  level: "blocker" | "warning" | "info";
  message: string;
};

export type MatchResult = {
  score: number;
  matchedSkills: string[];
  missingRequired: string[];
  missingPreferred: string[];
  flags: Flag[];
};

// Words that don't help with matching. "SQL databases" becomes just "sql".
const FILLER_WORDS = ["experience", "with", "knowledge", "of", "databases", "database", "framework", "frameworks", "skills"];

// Other ways people write the same skill.
const ALIASES: Record<string, string[]> = {
  sql: ["mysql", "postgresql", "postgres", "sqlite"],
  "rest apis": ["rest api", "restful"],
  rest: ["restful"],
  javascript: ["js"],
  typescript: ["ts"],
  aws: ["amazon web services"],
  "node.js": ["nodejs"],
  react: ["reactjs", "react.js"],
  reactjs: ["react", "react.js"],
  html5: ["html"],
  golang: ["go"],
};

// Lowercase everything, turn punctuation into spaces, and pad with spaces.
// Keeps + # . so "C++", "C#" and "Node.js" survive.
function normalize(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9+#.]/g, " ")
    .replace(/\.(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ` ${cleaned} `;
}

function cleanSkill(skill: string): string {
  const words = normalize(skill).trim().split(" ");
  const kept: string[] = [];
  for (const word of words) {
    if (!FILLER_WORDS.includes(word)) kept.push(word);
  }
  return kept.join(" ");
}

export function resumeHasSkill(resumeText: string, skill: string): boolean {
  const resume = normalize(resumeText);
  const cleaned = cleanSkill(skill);
  if (cleaned === "") return false;

  const options = [cleaned, ...(ALIASES[cleaned] ?? [])];
  if (cleaned.endsWith("s")) options.push(cleaned.slice(0, -1)); // "apis" -> "api"

  for (const option of options) {
    // The spaces on both sides mean "whole word only", so "java" won't match "javascript".
    if (resume.includes(` ${option} `)) return true;
  }
  return false;
}

export function buildFlags(analysis: Analysis, userGpa: number | null): Flag[] {
  const flags: Flag[] = [];
  const { minGpa, minYearsExperience } = analysis;

  if (minGpa !== null) {
    if (userGpa === null) {
      flags.push({ level: "warning", message: `Asks for a ${minGpa.toFixed(1)}+ GPA` });
    } else if (userGpa < minGpa) {
      flags.push({ level: "blocker", message: `GPA cutoff is ${minGpa.toFixed(1)}; yours is ${userGpa.toFixed(1)}` });
    }
  }

  if (minYearsExperience !== null) {
    if (minYearsExperience >= 3) {
      flags.push({ level: "warning", message: `Asks for ${minYearsExperience}+ years of experience` });
    } else if (minYearsExperience >= 1) {
      flags.push({ level: "info", message: `Asks for ${minYearsExperience}+ year(s); projects and internships often count` });
    }
  }

  if (analysis.clearanceRequired) {
    flags.push({ level: "warning", message: "Requires a security clearance" });
  }
  if (analysis.citizenshipRequired) {
    flags.push({ level: "info", message: "Requires US citizenship" });
  }

  return flags;
}

export function scoreMatch(analysis: Analysis, resumeText: string, userGpa: number | null): MatchResult {
  const matchedSkills: string[] = [];
  const missingRequired: string[] = [];
  const missingPreferred: string[] = [];

  for (const skill of analysis.requiredSkills) {
    if (resumeHasSkill(resumeText, skill)) matchedSkills.push(skill);
    else missingRequired.push(skill);
  }
  for (const skill of analysis.preferredSkills) {
    if (resumeHasSkill(resumeText, skill)) matchedSkills.push(skill);
    else missingPreferred.push(skill);
  }

    // "Several of the following": having 3 of them (or all, if the list is shorter) is full credit.
  let anyOfMatched = 0;
  for (const skill of analysis.anyOfSkills) {
    if (resumeHasSkill(resumeText, skill)) {
      matchedSkills.push(skill);
      anyOfMatched++;
    } else {
      missingPreferred.push(skill);
    }
  }

  // Required skills are worth 2 points, preferred are worth 1.
  // Required skills are worth 2 points, preferred are worth 1.
  // The whole "pick some" list counts like one required skill (2 points).
  const required = analysis.requiredSkills.length;
  const preferred = analysis.preferredSkills.length;
  const hasAnyOf = analysis.anyOfSkills.length > 0;
  const anyOfNeeded = Math.min(3, analysis.anyOfSkills.length);

  const total = required * 2 + preferred + (hasAnyOf ? 2 : 0);
  const earned =
    (required - missingRequired.length) * 2 +
    (preferred - missingPreferred.length + (analysis.anyOfSkills.length - anyOfMatched)) +
    (hasAnyOf ? 2 * Math.min(1, anyOfMatched / anyOfNeeded) : 0);
  const score = total === 0 ? 100 : Math.round((100 * earned) / total);

  return { score, matchedSkills, missingRequired, missingPreferred, flags: buildFlags(analysis, userGpa) };
}