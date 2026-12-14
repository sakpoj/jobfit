import path from "node:path";
import express, { Router, type Request, type Response, type NextFunction } from "express";
import { prisma } from "./db";
import authRouter from "./routes/auth";
import applicationsRouter from "./routes/applications";
import jobsRouter from "./routes/jobs";
import profileRouter from "./routes/profile";

const app = express();

// Render picks the port. Locally it's 3000.
const PORT = Number(process.env.PORT ?? 3000);

// On Render, every request passes through Render's front door (a proxy) first.
// This tells Express to read the visitor's real address from the note the proxy adds.
// Without it, every visitor looks like the same address, and one person's
// failed logins would lock EVERYONE out.
app.set("trust proxy", 1);

app.use(express.json());

// All API routes live under /api
const api = Router();

api.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

api.get("/health/db", async (req, res) => {
  const userCount = await prisma.user.count();
  res.json({ database: "connected", users: userCount });
});

api.use("/auth", authRouter);
api.use("/applications", applicationsRouter);
api.use("/jobs", jobsRouter);
api.use("/profile", profileRouter);

app.use("/api", api);

// Everything that isn't /api: serve the built React website.
const webDist = path.resolve(process.cwd(), "../web/dist");
app.use(express.static(webDist));

// Error catcher: full details to YOUR terminal, a plain message to the user.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our end. Try again." });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});