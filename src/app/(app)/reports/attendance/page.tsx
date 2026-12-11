import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewAttendanceOverview, canViewChildReport } from "@/lib/permissions";
import { semesterOptionsSince } from "@/lib/child-report";
import { reportableChildren } from "@/lib/report-children";
import { GenerateReportsDialog } from "./generate-reports-dialog";
import { sortClasses } from "@/lib/classes";
import { AttendanceReportTabs } from "./attendance-report-tabs";
import { dayKey } from "@/lib/dates";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";

function sundaysInRange(start: Date, end: Date): Date[] {
  const sundays: Date[] = [];
  const date = new Date(start);
  while (date.getDay() !== 0) date.setDate(date.getDate() + 1);
  while (date <= end) {
    sundays.push(new Date(date));
    date.setDate(date.getDate() + 7);
  }
  return sundays;
}

export default async function AttendanceReportPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (!canViewAttendanceOverview(session.user.role)) redirect("/dashboard");

  const now = new Date();
  const year = now.getFullYear();
  const semester = now.getMonth() < 6 ? 1 : 2;
  // January and July are vacation months with no lessons, so the tables start in February and August.
  const start = semester === 1 ? new Date(year, 1, 1) : new Date(year, 7, 1);
  const end = semester === 1 ? new Date(year, 5, 30) : new Date(year, 11, 31);
  const sundays = sundaysInRange(start, end);

  const canExportChildren = canViewChildReport(session.user.role);
  const [attendance, classes, visitors, childList, firstAttendance] = await Promise.all([
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end }, present: true },
      select: { date: true, type: true, child: { select: { classGroupId: true } } },
    }),
    prisma.classGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.visitor.findMany({
      where: { createdAt: { gte: start, lt: new Date(end.getTime() + 86_400_000) } },
      select: { createdAt: true, type: true, classGroupId: true },
    }),
    canExportChildren ? reportableChildren(session.user) : [],
    prisma.attendance.findFirst({ where: { present: true }, orderBy: { date: "asc" }, select: { date: true } }),
  ]);

  return (
    <div className="p-4 print-portrait space-y-4">
      {canExportChildren && (
        <Link href="/reports/attendance/ranking" className={cn(buttonVariants({ variant: "outline" }), "w-full h-11 no-print")}>
          <Trophy className="h-4 w-4" />
          Ranking de Presença
        </Link>
      )}
      {canExportChildren && (
        <GenerateReportsDialog
          childList={childList.map((c) => ({ id: c.id, name: c.name, classGroupId: c.classGroupId, className: c.className }))}
          classes={sortClasses(classes).filter((c) => childList.some((child) => child.classGroupId === c.id))}
          semesters={semesterOptionsSince(firstAttendance?.date ?? new Date())}
        />
      )}
      <AttendanceReportTabs
        attendance={attendance.map((a) => ({ date: a.date.toISOString(), type: a.type, classGroupId: a.child.classGroupId }))}
        visitors={visitors.map((v) => ({ day: dayKey(v.createdAt), type: v.type, classGroupId: v.classGroupId }))}
        classes={sortClasses(classes)}
        sundays={sundays.map((d) => d.toISOString())}
        semesterLabel={`${semester}º semestre ${year}`}
      />
      <ExportPdfButton fileName="Presença" />
    </div>
  );
}
