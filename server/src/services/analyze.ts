import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { prisma } from "../db";
import { hashPosting } from "./applications";

// The "form" the AI must fill out. null means "the posting doesn't say."
export const analysisSchema = z.object({
  title: z.string(),
  company: z.string().nullable(),
  requiredSkills: z.array(z.string()),
  preferredSkills: z.array(z.string()),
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
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

function buildPrompt(postingText: string): string {
  return `You extract facts from job postings.
Read the posting below and fill in every field.
Rules:
- Only use what the posting actually says. Never guess.
- If something isn't mentioned, use null (or false for clearance/citizenship).
- minYearsExperience: the smallest number of years required, e.g. "2+ years" -> 2.
- requiredSkills are must-haves. preferredSkills are "nice to have" / "bonus".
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

export async function analyzePosting(postingText: string) {
  const hash = hashPosting(postingText);

  // 1. Cache: already analyzed this exact posting? Reuse it. Free and instant.
  const existing = await prisma.job.findUnique({ where: { postingHash: hash } });
  if (existing?.analysis) {
    return { job: existing, cached: true };
  }

  // 2. Ask the AI. If the answer fails the check, ask one more time.
  let analysis = await askModel(postingText);
  if (!analysis) analysis = await askModel(postingText);
  if (!analysis) throw new Error("AI_FAILED");

  // 3. Save it on the Job row (create the row if it doesn't exist yet).
  const job = await prisma.job.upsert({
    where: { postingHash: hash },
    update: { analysis },
    create: { postingHash: hash, postingText: postingText.trim(), analysis },
  });
  return { job, cached: false };
}

// Load a saved job's analysis and double-check it still fits the schema.
export async function getJobAnalysis(jobId: number): Promise<Analysis | null> {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job?.analysis) return null;
  const result = analysisSchema.safeParse(job.analysis);
  return result.success ? result.data : null;
}