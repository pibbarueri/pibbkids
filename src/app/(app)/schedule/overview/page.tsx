import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewSemesterOverview } from "@/lib/permissions";
import { sortClasses } from "@/lib/classes";
import { OverviewClient } from "./overview-client";
import { sundaysBetween } from "@/lib/dates";
import { planningSemester, semesterLabel, semesterRange } from "@/lib/semester";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";

export default async function ScheduleOverviewPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const role = session.user.role;
  if (!canViewSemesterOverview(role)) redirect("/dashboard");

  const semester = planningSemester();
  const { start, end } = semesterRange(semester);
  const sundays = sundaysBetween(start, end);

  const [slots, classes] = await Promise.all([
    prisma.scheduleSlot.findMany({
      where: { date: { gte: start, lte: end } },
      include: {
        user: { select: { name: true, username: true } },
        classGroup: { select: { id: true, name: true } },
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
        slots={slots.map((s) => ({ ...s, date: s.date.toISOString() }))}
        classes={sortClasses(classes)}
        sundays={sundays.map((d) => d.toISOString())}
      />
      <ExportPdfButton fileName="Escala semestral" />
    </div>
  );
}
