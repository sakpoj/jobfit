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
  "llm apis": ["llm", "llms", "gemini", "openai", "claude", "gpt"],
  llm: ["llms", "gemini", "openai", "claude", "gpt"],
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

type Part = { earned: number; total: number };

export function scoreMatch(analysis: Analysis, resumeText: string, userGpa: number | null): MatchResult {
  const matchedSkills: string[] = [];
  const missingRequired: string[] = [];
  const missingPreferred: string[] = [];
  const req: Part = { earned: 0, total: 0 };
  const pref: Part = { earned: 0, total: 0 };

  for (const skill of analysis.requiredSkills) {
    req.total++;
    if (resumeHasSkill(resumeText, skill)) {
      req.earned++;
      matchedSkills.push(skill);
    } else {
      missingRequired.push(skill);
    }
  }

  for (const skill of analysis.preferredSkills) {
    pref.total++;
    if (resumeHasSkill(resumeText, skill)) {
      pref.earned++;
      matchedSkills.push(skill);
    } else {
      missingPreferred.push(skill);
    }
  }

  // Each group counts as ONE item. Full credit once you have "need" of its skills.
  for (const group of analysis.skillGroups) {
    if (group.skills.length === 0) continue;
    const part = group.required ? req : pref;
    const missingList = group.required ? missingRequired : missingPreferred;
    const need = Math.max(1, Math.min(group.need, group.skills.length));

    const have = group.skills.filter((s) => resumeHasSkill(resumeText, s));
    const lacking = group.skills.filter((s) => !have.includes(s));
    matchedSkills.push(...have);

    part.total++;
    part.earned += Math.min(1, have.length / need);

    // Only show what's missing if the group isn't satisfied yet.
    if (have.length < need) {
      missingList.push(
        need === 1
          ? `one of: ${lacking.join(" / ")}`
          : `${need - have.length} more of: ${lacking.join(" / ")}`
      );
    }
  }

  // Requirements are 70% of the score, bonus skills are 30%.
  // If a posting only has one kind, that kind is the whole score.
  const reqRatio = req.total === 0 ? null : req.earned / req.total;
  const prefRatio = pref.total === 0 ? null : pref.earned / pref.total;

  let ratio = 1;
  if (reqRatio !== null && prefRatio !== null) ratio = 0.7 * reqRatio + 0.3 * prefRatio;
  else if (reqRatio !== null) ratio = reqRatio;
  else if (prefRatio !== null) ratio = prefRatio;

  // Remove duplicates, in case the AI put the same skill in two places.
  const unique = (list: string[]) => [...new Set(list)];

  return {
    score: Math.round(100 * ratio),
    matchedSkills: unique(matchedSkills),
    missingRequired: unique(missingRequired),
    missingPreferred: unique(missingPreferred),
    flags: buildFlags(analysis, userGpa),
  };
}