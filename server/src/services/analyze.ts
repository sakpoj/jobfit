import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { prisma } from "../db";
import { hashPosting } from "./applications";

// Bump this whenever the prompt or schema changes, so old cached answers get redone.
const PROMPT_VERSION = 5;

// How many uncached AI analyses one user can run in 24 hours.
const DAILY_AI_LIMIT = Number(process.env.DAILY_AI_LIMIT ?? 20);

// A list where you only need some of the skills, e.g. "AWS, GCP, or Azure" (need 1).
const skillGroupSchema = z.object({
  skills: z.array(z.string()),
  need: z.number(),
  required: z.boolean(),
});

// The "form" the AI must fill out. null means "the posting doesn't say."
export const analysisSchema = z.object({
  title: z.string(),
  company: z.string().nullable(),
  requiredSkills: z.array(z.string()),
  preferredSkills: z.array(z.string()),
  skillGroups: z.array(skillGroupSchema),
  minYearsExperience: z.number().nullable(),
  minGpa: z.number().nullable(),
  clearanceRequired: z.boolean(),
  citizenshipRequired: z.boolean(),
  location: z.string().nullable(),
  salaryMin: z.number().nullable(),
  salaryMax: z.number().nullable(),
});

export type Analysis = z.infer<typeof analysisSchema>;

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

function buildPrompt(postingText: string): string {
  return `You extract facts from job postings.
Read the posting below and fill in every field.
Rules:
- Only use what the posting actually says. Never guess.
- If something isn't mentioned, use null (or false for clearance/citizenship, [] for lists).
- Skills must be technical: languages, frameworks, databases, tools, platforms. Never include soft skills like communication, teamwork, or problem-solving.
- Split combined items: "Node.js/Express" -> "Node.js" and "Express".
- Use the common name: "ReactJS" -> "React", "Golang" -> "Go".
- An acronym and its full name are one skill: write "RAG", not both "retrieval-augmented generation" and "RAG".
- Never list the same skill twice anywhere in the answer.
- requiredSkills are must-haves. preferredSkills are "nice to have" / "bonus" / "a plus".
- Some lists are alternatives where you don't need every skill. Put each one in skillGroups instead of requiredSkills/preferredSkills:
  - "several of the following: A, B, C, D" -> { "skills": ["A","B","C","D"], "need": 3 }
  - "AWS, GCP, or Azure" -> { "skills": ["AWS","GCP","Azure"], "need": 1 }
  - Examples after "e.g.", "for example", "such as", or in parentheses -> include the general skill plus the examples, need 1. "Calling LLM APIs (OpenAI, Anthropic, etc.)" -> { "skills": ["LLM APIs","OpenAI","Anthropic"], "need": 1 }
  - Set "required": true if the list is under required/minimum qualifications, false if under preferred/nice to have.
  - A skill inside a group must not also appear in requiredSkills or preferredSkills.
  - Lists joined by "and", or a plain comma list with no "or", "any of", or "several of", are NOT groups. Every skill in them is listed separately.
- minYearsExperience: the smallest number of years required, e.g. "2+ years" -> 2, "6 months" -> 0.5.
- Salary as plain yearly numbers, e.g. 95000.

JOB POSTING:
"""
${postingText}
"""`;
}

// Ask the AI once. Return the checked answer, or null if it was bad.
async function askModel(postingText: string): Promise<Analysis | null> {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: buildPrompt(postingText),
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(analysisSchema),
    },
  });

  try {
    const data = JSON.parse(response.text ?? "");
    const result = analysisSchema.safeParse(data);
    return result.success ? result.data : null;
  } catch {
    return null; // the text wasn't even valid JSON
  }
}

// Count this user's AI calls in the last 24 hours.
async function aiCallsInLastDay(userId: number): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return prisma.aiCall.count({ where: { userId, createdAt: { gte: since } } });
}

export async function analyzePosting(postingText: string, userId: number) {
  const hash = hashPosting(postingText);
  const used = await aiCallsInLastDay(userId);

  // 1. Cache: reuse the saved answer if it came from the current prompt version. Free, no limit.
  const existing = await prisma.job.findUnique({ where: { postingHash: hash } });
  const savedVersion = (existing?.analysis as { promptVersion?: number } | null)?.promptVersion;
  if (existing?.analysis && savedVersion === PROMPT_VERSION) {
    return { job: existing, cached: true, remainingToday: Math.max(0, DAILY_AI_LIMIT - used) };
  }

  // 2. Daily limit check, then log the call BEFORE asking the AI,
  //    so failed calls count too (otherwise failures would be a free loophole).
  if (used >= DAILY_AI_LIMIT) throw new Error("RATE_LIMITED");
  await prisma.aiCall.create({ data: { userId } });

  // 3. Ask the AI. If the answer fails the check, ask one more time.
  let analysis = await askModel(postingText);
  if (!analysis) analysis = await askModel(postingText);
  if (!analysis) throw new Error("AI_FAILED");

  // 4. Save it with the version stamp.
  const saved = { ...analysis, promptVersion: PROMPT_VERSION };
  const job = await prisma.job.upsert({
    where: { postingHash: hash },
    update: { analysis: saved },
    create: { postingHash: hash, postingText: postingText.trim(), analysis: saved },
  });

  return { job, cached: false, remainingToday: Math.max(0, DAILY_AI_LIMIT - used - 1) };
}

// Load a saved job's analysis and double-check it still fits the schema.
export async function getJobAnalysis(jobId: number): Promise<Analysis | null> {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job?.analysis) return null;
  const result = analysisSchema.safeParse(job.analysis);
  return result.success ? result.data : null;
}