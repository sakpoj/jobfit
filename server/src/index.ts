import express from "express";
import { prisma } from "./db";
import applicationsRouter from "./routes/applications";
import authRouter from "./routes/auth";

const app = express();
const PORT = 3000;

app.use(express.json());

app.use("/auth", authRouter);
app.use("/applications", applicationsRouter);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/health/db", async (req, res) => {
  const userCount = await prisma.user.count();
  res.json({ database: "connected", users: userCount });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});