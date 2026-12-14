import { Router } from "express";
import { z } from "zod";
import {
  createApplication,
  listApplications,
  updateApplication,
  deleteApplication,
} from "../services/applications";

const router = Router();

const STATUSES = ["To apply", "Applied", "Interviewing", "Rejected", "Offer", "Ghosted"] as const;

const createSchema = z.object({
  userId: z.number().int().positive(),
  postingText: z.string().min(20),
  status: z.enum(STATUSES).optional(),
});

const updateSchema = z.object({
  userId: z.number().int().positive(),
  status: z.enum(STATUSES).optional(),
  notes: z.string().max(2000).optional(),
  appliedAt: z.coerce.date().optional(),
  followUpAt: z.coerce.date().optional(),
});

router.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const { userId, postingText, status } = parsed.data;
  const application = await createApplication(userId, postingText, status);
  res.status(201).json(application);
});

router.get("/", async (req, res) => {
  const userId = Number(req.query.userId);
  if (!Number.isInteger(userId) || userId <= 0) {
    res.status(400).json({ error: "userId query parameter is required" });
    return;
  }
  res.json(await listApplications(userId));
});

router.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const { userId, ...changes } = parsed.data;
  const updated = await updateApplication(id, userId, changes);
  if (!updated) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const userId = Number(req.query.userId);
  const deleted = await deleteApplication(id, userId);
  if (!deleted) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  res.status(204).send();
});

export default router;