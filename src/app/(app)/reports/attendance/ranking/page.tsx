import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { today } from "@/lib/dates";
import { canManage, canViewChildReport } from "@/lib/permissions";
import { isSemester, semesterOf, semesterOptionsSince } from "@/lib/child-report";
import { loadChildReports } from "@/lib/child-report-data";
import { reportableChildren } from "@/lib/report-children";
import { sortClasses } from "@/lib/classes";
import { SemesterSelect } from "@/app/(app)/children/[id]/report/semester-select";
import { RankingClient, type RankingRow, type Score } from "./ranking-client";

/**
 * Attendance ranking for one semester, split into EBD, Culto and both. Same child list as
 * "Gerar relatórios": management sees every child, a teacher only their own rooms.
 */
export default async function AttendanceRankingPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  if (!canViewChildReport(session.user.role)) redirect("/dashboard");

  const { semester: requested } = await searchParams;
  const semester = isSemester(requested) ? requested : semesterOf(today());
  const [children, firstAttendance] = await Promise.all([
    reportableChildren(session.user),
    prisma.attendance.findFirst({ where: { present: true }, orderBy: { date: "asc" }, select: { date: true } }),
  ]);
  const reports = await loadChildReports(children, semester);

  // A tab only counts lessons of that type in the child's horário; a child with no such
  // lesson this semester has no score there and drops out of that tab.
  const score = (blocks: { noClass: boolean; present: boolean }[]): Score | null => {
    const counted = blocks.filter((b) => !b.noClass);
    if (!counted.length) return null;
    const present = counted.filter((b) => b.present).length;
    return { present, total: counted.length, percent: Math.round((present / counted.length) * 100) };
  };
  const rows: RankingRow[] = reports.map(({ child, days }) => {
    const blocks = days.flatMap((d) => d.blocks);
    return {
      id: child.id,
      name: child.name,
      classGroupId: child.classGroupId,
      className: child.className,
      EBD: score(blocks.filter((b) => b.type === "EBD")),
      CULTO: score(blocks.filter((b) => b.type === "CULTO")),
      BOTH: score(blocks),
    };
  });

  const classIds = new Set(children.map((c) => c.classGroupId));
  const classes = canManage(session.user.role)
    ? sortClasses(await prisma.classGroup.findMany({ select: { id: true, name: true } })).filter((c) => classIds.has(c.id))
    : [];

  return (
    <div className="p-4 pb-24 space-y-4">
      <SemesterSelect value={semester} options={semesterOptionsSince(firstAttendance?.date ?? new Date())} />
      <RankingClient rows={rows} classes={classes} />
    </div>
  );
}
