import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { z } from "zod";
import { signup, login } from "../services/auth";

const router = Router();

// 10 login/signup attempts per 15 minutes from the same address.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Try again in 15 minutes." },
});
router.use(authLimiter);

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

router.post("/signup", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const user = await signup(parsed.data.email, parsed.data.password);
  if (!user) {
    res.status(409).json({ error: "An account with that email already exists" });
    return;
  }
  res.status(201).json(user);
});

router.post("/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const token = await login(parsed.data.email, parsed.data.password);
  if (!token) {
    res.status(401).json({ error: "Wrong email or password" });
    return;
  }
  res.json({ token });
});

export default router;