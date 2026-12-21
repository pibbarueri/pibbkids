import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewSemesterOverview } from "@/lib/permissions";
import { sortClasses } from "@/lib/classes";
import { sundaysBetween } from "@/lib/dates";
import { planningSemester, semesterLabel, semesterRange } from "@/lib/semester";
import { OverviewClient } from "./overview-client";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";

export default async function OverviewPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const role = session.user.role;
  if (!canViewSemesterOverview(role)) redirect("/dashboard");

  const semester = planningSemester();
  const { start, end } = semesterRange(semester);
  const sundays = sundaysBetween(start, end);

  const [plans, classes] = await Promise.all([
    prisma.sundayPlan.findMany({
      where: { date: { gte: start, lte: end } },
      include: {
        classGroup: { select: { id: true, name: true } },
        journal: { select: { id: true, title: true, edition: true } },
      },
    }),
    prisma.classGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="p-4 space-y-4 print-landscape">
      <OverviewClient
        subtitle={semesterLabel(semester)}
        plans={plans as any}
        classes={sortClasses(classes)}
        sundays={sundays.map((d) => d.toISOString())}
      />
      <ExportPdfButton fileName="Aulas semestral" />
    </div>
  );
}
