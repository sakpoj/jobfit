import express from "express";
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

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});