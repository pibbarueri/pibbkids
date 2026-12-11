// Kept apart from lib/child-report.ts, which pulls in Prisma, so client components can use it.
export function semesterLabel(semester: string) {
  const [year, half] = semester.split("-");
  return `${half}º semestre ${year}`;
}
