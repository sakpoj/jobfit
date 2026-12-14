import { prisma } from "../db";

export async function saveProfile(userId: number, resumeText?: string, gpa?: number) {
  if (resumeText) {
    await prisma.resume.create({ data: { text: resumeText, userId } });
  }
  if (gpa !== undefined) {
    await prisma.user.update({ where: { id: userId }, data: { gpa } });
  }
}

export async function getProfile(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { resumes: { orderBy: { createdAt: "desc" }, take: 1 } }, // newest resume only
  });
  return {
    gpa: user?.gpa ?? null,
    resumeText: user?.resumes[0]?.text ?? null,
  };
}