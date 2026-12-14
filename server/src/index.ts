import applicationsRouter from "./routes/applications";
import express from "express";
import { prisma } from "./db";
const app = express();
app.use(express.json());
app.use("/applications", applicationsRouter);
const PORT = 3000;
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