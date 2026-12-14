import express, { type Request, type Response, type NextFunction } from "express";
import { prisma } from "./db";
import authRouter from "./routes/auth";
import applicationsRouter from "./routes/applications";
import jobsRouter from "./routes/jobs";
import profileRouter from "./routes/profile";

const app = express();
const PORT = 3000;

app.use(express.json());

// Health checks
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/health/db", async (req, res) => {
  const userCount = await prisma.user.count();
  res.json({ database: "connected", users: userCount });
});

// Feature routes
app.use("/auth", authRouter);
app.use("/applications", applicationsRouter);
app.use("/jobs", jobsRouter);
app.use("/profile", profileRouter);

// Error catcher: runs whenever any route throws an error nobody handled.
// Full details go to YOUR terminal. The user only sees a plain message.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our end. Try again." });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});