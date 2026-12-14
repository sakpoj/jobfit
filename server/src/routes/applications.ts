import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import {
  createApplication,
  listApplications,
  updateApplication,
  deleteApplication,
} from "../services/applications";

const router = Router();
router.use(requireAuth);

const STATUSES = ["To apply", "Applied", "Interviewing", "Rejected", "Offer", "Ghosted"] as const;

const createSchema = z.object({
  postingText: z.string().min(20),
  status: z.enum(STATUSES).optional(),
});

const updateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  notes: z.string().max(2000).optional(),
  appliedAt: z.coerce.date().optional(),
  followUpAt: z.coerce.date().optional(),
});

router.post("/", async (req, res) => {
  const userId: number = res.locals.userId;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const application = await createApplication(userId, parsed.data.postingText, parsed.data.status);
  res.status(201).json(application);
});

router.get("/", async (req, res) => {
  const userId: number = res.locals.userId;
  res.json(await listApplications(userId));
});

router.patch("/:id", async (req, res) => {
  const userId: number = res.locals.userId;
  const id = Number(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const updated = await updateApplication(id, userId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const userId: number = res.locals.userId;
  const id = Number(req.params.id);
  const deleted = await deleteApplication(id, userId);
  if (!deleted) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  res.status(204).send();
});

export default router;