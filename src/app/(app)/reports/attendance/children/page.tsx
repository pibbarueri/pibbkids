import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { today } from "@/lib/dates";
import { canViewChildReport } from "@/lib/permissions";
import { isSemester, semesterOf } from "@/lib/child-report";
import { loadChildReports } from "@/lib/child-report-data";
import { reportableChildren } from "@/lib/report-children";
import { semesterLabel } from "@/lib/semester-label";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";
import { HALF_PAGE_REPORT_CSS, ChildReport } from "@/components/reports/child-report";

/**
 * Bulk export of the child report, same layout as the report opened from Crianças. On paper
 * two children share a portrait sheet, one per half, with a dashed line to cut along. `ids` is a comma-separated list; without it, every child the user
 * can see goes in.
 */
export default async function ChildReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; ids?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  if (!canViewChildReport(session.user.role)) redirect("/dashboard");

  const { semester: requested, ids } = await searchParams;
  const semester = isSemester(requested) ? requested : semesterOf(today());
  const wanted = ids ? new Set(ids.split(",")) : null;
  const children = (await reportableChildren(session.user)).filter((c) => !wanted || wanted.has(c.id));
  const reports = await loadChildReports(children, semester);

  return (
    <div className="p-4 pb-24 print:p-0">
      <style>{HALF_PAGE_REPORT_CSS}</style>
      <p className="no-print text-sm text-muted-foreground mb-4">
        {reports.length} relatório{reports.length === 1 ? "" : "s"} · {semesterLabel(semester)}
      </p>
      {reports.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Nenhuma criança selecionada.</p>}
      <div className="space-y-10 print:space-y-0">
        {reports.map((data) => (
          <section
            key={data.child.id}
            className="border-t pt-6 first:border-t-0 first:pt-0 print:box-border print:h-[148.5mm] print:overflow-hidden print:border-0 print:p-[8mm] print:odd:border-b print:odd:border-dashed print:odd:border-muted-foreground/50 print:even:break-after-page"
          >
            <ChildReport data={data} paper="half" />
          </section>
        ))}
      </div>
      <ExportPdfButton fileName={`Relatórios ${semesterLabel(semester)}`} />
    </div>
  );
}
