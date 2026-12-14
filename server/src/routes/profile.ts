import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { saveProfile } from "../services/profile";

const router = Router();
router.use(requireAuth);

const profileSchema = z.object({
  resumeText: z.string().min(50).max(30000).optional(),
  gpa: z.number().min(0).max(4).optional(),
});

router.put("/", async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }
  await saveProfile(res.locals.userId, parsed.data.resumeText, parsed.data.gpa);
  res.json({ saved: true });
});

export default router;