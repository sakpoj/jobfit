import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { analyzePosting, getJobAnalysis } from "../services/analyze";
import { getProfile } from "../services/profile";
import { scoreMatch } from "../services/match";

const router = Router();
router.use(requireAuth);

const analyzeSchema = z.object({
  postingText: z.string().min(20).max(20000),
});

router.post("/analyze", async (req, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }

  try {
    const { job, cached, remainingToday } = await analyzePosting(parsed.data.postingText, res.locals.userId);
    res.json({ jobId: job.id, cached, remainingToday, analysis: job.analysis });
  } catch (err) {
    if (err instanceof Error && err.message === "RATE_LIMITED") {
      return res.status(429).json({
        error: "You've used all your AI analyses for today. Postings you've already analyzed still work.",
      });
    }
    if (err instanceof Error && err.message === "AI_FAILED") {
      return res.status(502).json({ error: "The AI gave an unusable answer twice. Try again." });
    }
    throw err;
  }
});

router.post("/:id/match", async (req, res) => {
  const jobId = Number(req.params.id);
  if (!Number.isInteger(jobId)) {
    return res.status(400).json({ error: "Job id must be a number" });
  }

  const analysis = await getJobAnalysis(jobId);
  if (!analysis) {
    return res.status(404).json({ error: "Job not found or not analyzed yet" });
  }

  const profile = await getProfile(res.locals.userId);
  if (!profile.resumeText) {
    return res.status(400).json({ error: "Upload your resume first with PUT /profile" });
  }

  res.json(scoreMatch(analysis, profile.resumeText, profile.gpa));
});

export default router;