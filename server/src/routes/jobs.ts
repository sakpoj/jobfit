import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { analyzePosting } from "../services/analyze";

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
    const { job, cached } = await analyzePosting(parsed.data.postingText);
    res.json({ jobId: job.id, cached, analysis: job.analysis });
  } catch (err) {
    if (err instanceof Error && err.message === "AI_FAILED") {
      return res.status(502).json({ error: "The AI gave an unusable answer twice. Try again." });
    }
    throw err;
  }
});

export default router;