import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { today } from "@/lib/dates";
import { canManage } from "@/lib/permissions";
import { getTeacherRoomIds } from "@/lib/class-journal";
import { canAccessChildReport, isSemester, semesterOf, semesterOptionsSince } from "@/lib/child-report";
import { loadChildReports } from "@/lib/child-report-data";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";
import { CHILD_REPORT_PAGE_CSS, ChildReport } from "@/components/reports/child-report";
import { SemesterSelect } from "./semester-select";

export default async function ChildReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ semester?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const { id } = await params;
  const child = await prisma.child.findUnique({
    where: { id },
    select: { id: true, name: true, classGroupId: true, frequency: true, createdAt: true, classGroup: { select: { name: true } } },
  });
  if (!child) notFound();
  if (!(await canAccessChildReport(session.user, child))) redirect("/children");

  // Prev/next arrows step through every active child, A to Z, like the Crianças list. A
  // teacher only steps through the children of rooms they've taught (the ones whose report
  // they can open).
  const roomIds = canManage(session.user.role) ? null : await getTeacherRoomIds(session.user.id);
  const classmates = await prisma.child.findMany({
    where: { active: true, classGroupId: roomIds ? { in: roomIds } : { not: null } },
    select: { id: true },
    orderBy: { name: "asc" },
  });
  const position = classmates.findIndex((c) => c.id === child.id);
  const prevId = position > 0 ? classmates[position - 1].id : null;
  const nextId = position >= 0 && position < classmates.length - 1 ? classmates[position + 1].id : null;

  const { semester: requested } = await searchParams;
  const semester = isSemester(requested) ? requested : semesterOf(today());

  // Semester picker goes back to the child's first attendance (or registration, if none).
  const firstAttendance = await prisma.attendance.findFirst({
    where: { childId: child.id, present: true },
    orderBy: { date: "asc" },
    select: { date: true },
  });
  const semesterOptions = semesterOptionsSince(firstAttendance?.date ?? child.createdAt);
  if (!semesterOptions.includes(semester)) semesterOptions.unshift(semester);

  const [data] = await loadChildReports(
    [{ id: child.id, name: child.name, classGroupId: child.classGroupId, className: child.classGroup?.name ?? null, frequency: child.frequency }],
    semester
  );

  return (
    <div className="p-4 pb-24 print:p-0">
      <style>{CHILD_REPORT_PAGE_CSS}</style>
      <ChildReport
        data={data}
        prev={
          <ReportNavLink id={prevId} semester={semester} label="Criança anterior">
            <ChevronLeft className="h-4 w-4" />
          </ReportNavLink>
        }
        next={
          <ReportNavLink id={nextId} semester={semester} label="Próxima criança">
            <ChevronRight className="h-4 w-4" />
          </ReportNavLink>
        }
        semesterSelect={<SemesterSelect value={semester} options={semesterOptions} />}
      />
      <ExportPdfButton fileName={`Relatório ${child.name}`} />
    </div>
  );
}

// Same look as the Sunday arrows on Aulas and Escala; disabled at either end of the list.
function ReportNavLink({ id, semester, label, children }: { id: string | null; semester: string; label: string; children: React.ReactNode }) {
  const className = cn(buttonVariants({ variant: "outline", size: "icon" }), "shrink-0 no-print");
  if (!id) {
    return (
      <span aria-disabled className={cn(className, "pointer-events-none opacity-50")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={`/children/${id}/report?semester=${semester}`} replace aria-label={label} className={className}>
      {children}
    </Link>
  );
}
