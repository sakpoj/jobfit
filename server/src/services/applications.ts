import { createHash } from "node:crypto";
import { prisma } from "../db";

export function hashPosting(text: string): string {
  return createHash("sha256").update(text.trim()).digest("hex");
}

export async function createApplication(userId: number, postingText: string, status?: string) {
  const postingHash = hashPosting(postingText);

  const job = await prisma.job.upsert({
    where: { postingHash },
    update: {},
    create: { postingHash, postingText },
  });

  return prisma.application.create({
    data: { userId, jobId: job.id, status },
    include: { job: true },
  });
}

export function listApplications(userId: number) {
  return prisma.application.findMany({
    where: { userId },
    include: { job: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateApplication(
  id: number,
  userId: number,
  changes: { status?: string; notes?: string; appliedAt?: Date; followUpAt?: Date }
) {
  const existing = await prisma.application.findFirst({ where: { id, userId } });
  if (!existing) return null;

  return prisma.application.update({
    where: { id },
    data: changes,
    include: { job: true },
  });
}

export async function deleteApplication(id: number, userId: number) {
  const existing = await prisma.application.findFirst({ where: { id, userId } });
  if (!existing) return false;

  await prisma.application.delete({ where: { id } });
  return true;
}