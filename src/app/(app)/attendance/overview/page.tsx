import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewAttendanceOverview } from "@/lib/permissions";
import { sortClasses } from "@/lib/classes";
import { sundaysBetween } from "@/lib/dates";
import { currentSemester, semesterLabel, semesterRange } from "@/lib/semester";
import { OverviewClient } from "./overview-client";

export default async function AttendanceOverviewPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const role = session.user.role;
  if (!canViewAttendanceOverview(role)) redirect("/dashboard");

  const semester = currentSemester();
  const { start, end } = semesterRange(semester);
  const sundays = sundaysBetween(start, end);

  const [attendance, classes] = await Promise.all([
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end }, present: true },
      select: { date: true, type: true, child: { select: { classGroupId: true } } },
    }),
    prisma.classGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="p-4 space-y-4">
      <p className="text-sm text-muted-foreground">{semesterLabel(semester)}</p>
      <OverviewClient
        attendance={attendance.map((a) => ({ date: a.date.toISOString(), type: a.type, classGroupId: a.child.classGroupId }))}
        classes={sortClasses(classes)}
        sundays={sundays.map((d) => d.toISOString())}
      />
    </div>
  );
}
