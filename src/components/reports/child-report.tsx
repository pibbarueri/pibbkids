import { cn } from "@/lib/utils";
import type { ChildReportData, ReportBlock } from "@/lib/child-report-data";
import { LessonNote } from "./lesson-note";

const LESSON_TYPE_LABELS: Record<string, string> = {
  WORKBOOK: "Apostila",
  EXTRA_CLASS: "Aula Extra",
  REVIEW: "Revisão",
  QUIZ_GAME: "Quiz/Gincana",
  NO_CLASS: "Sem aula",
  FREE_TOPIC: "Tema Livre",
};

// Printed as one landscape page per child. A named @page in globals.css forced a page break
// before the report and some browsers ignored it, so the page rule ships with the report.
export const CHILD_REPORT_PAGE_CSS = "@page { size: A4 landscape; margin: 8mm; }";

// The bulk export prints two children per portrait sheet, one per half, to cut in the
// middle. Each half is A5 landscape; the margins live on the halves, not the page.
export const HALF_PAGE_REPORT_CSS = "@page { size: A4 portrait; margin: 0; }";

function formatDay(key: string) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", timeZone: "UTC" });
}

function lessonLabel(plan: ReportBlock["plan"]) {
  if (!plan) return "Sem aula registrada";
  if (plan.lessonType !== "WORKBOOK") return plan.specialTitle || LESSON_TYPE_LABELS[plan.lessonType];
  if (plan.journal) return `${plan.journal.title}, lição ${plan.lessonNumber ?? "?"}`;
  return "Sem aula registrada";
}

/**
 * One child's semester: header, totals and a block per lesson. Used by the child's own
 * report (with the prev/next arrows and the semester picker passed in) and by the bulk
 * export, which stacks one of these per page.
 */
export function ChildReport({
  data,
  paper = "landscape",
  prev,
  next,
  semesterSelect,
}: {
  data: ChildReportData;
  /** "landscape": a full A4 landscape page. "half": half of a portrait A4 sheet. */
  paper?: "landscape" | "half";
  prev?: React.ReactNode;
  next?: React.ReactNode;
  semesterSelect?: React.ReactNode;
}) {
  const { child, days, blockCount, total, present, percent, perDay } = data;
  const [semYear, semHalf] = data.semester.split("-");
  // On paper the whole semester goes on one page (or half sheet): more lessons, more
  // columns. 52 is the worst case (26 Sundays, EBD and Culto). A day card spans `perDay`
  // columns. The half sheet is about 70% as wide and holds six rows of days: three
  // Sundays per row up to 18, four beyond (a full semester has 21 or 22, January and July
  // have no lessons).
  const blockColumns =
    paper === "half"
      ? perDay === 1 || days.length <= 18 ? 6 : 8
      : blockCount <= 20 ? 5 : blockCount <= 30 ? 6 : blockCount <= 42 ? 7 : 8;
  const printColumns = Math.max(1, Math.round(blockColumns / perDay));
  // Six rows only fit the half sheet with less space between them.
  const compact = paper === "half" && Math.ceil(days.length / printColumns) >= 6;

  return (
    <div className="space-y-4 print:space-y-2 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <div className="space-y-3 print:space-y-0 print:flex print:items-end print:justify-between print:gap-4">
        <div className="flex items-center gap-2">
          {prev}
          <div className={cn("min-w-0 flex-1 print:text-left", prev || next ? "text-center" : "text-left")}>
            <h1 className="text-xl font-bold wrap-anywhere print:text-base">{child.name}</h1>
            <p className="text-sm text-muted-foreground print:text-xs">
              {child.className ?? "Sem turma"} · {semHalf}º semestre {semYear}
            </p>
          </div>
          {next}
        </div>
        {semesterSelect}
        <div className="flex items-baseline justify-between gap-2 print:gap-3">
          <p className="text-sm print:text-xs">
            <span className="font-semibold">{present}</span> presença{present === 1 ? "" : "s"} em{" "}
            <span className="font-semibold">{total}</span> aula{total === 1 ? "" : "s"}
          </p>
          <p className="text-lg font-bold print:text-base">{percent}%</p>
        </div>
      </div>

      {days.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma aula registrada nesse semestre.</p>
      )}

      <div
        className={cn(
          "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-3 gap-y-4 print:gap-x-3 print:grid-cols-[repeat(var(--print-cols),minmax(0,1fr))]",
          compact ? "print:gap-y-1.5" : "print:gap-y-2.5"
        )}
        style={{ "--print-cols": printColumns } as React.CSSProperties}
      >
        {days.map((d) => (
          <div key={d.day} className={cn("space-y-1.5 break-inside-avoid", compact ? "print:space-y-0.5" : "print:space-y-1")}>
            <p className="text-sm font-semibold px-1 print:text-[7pt] print:px-1">{formatDay(d.day)}</p>
            {/* On screen EBD sits above Culto; on paper they go side by side to fit one page. */}
            <div className={cn("grid grid-cols-1 gap-2 print:gap-1.5", perDay === 2 && "print:grid-cols-2")}>
              {d.blocks.map((b) => (
                <div
                  key={b.key}
                  className={cn(
                    "p-2 border rounded-md space-y-1 min-w-0 print:border-0 print:px-2 print:py-1.5 print:space-y-1 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]",
                    perDay === 2 && (b.type === "EBD" ? "print:col-start-1" : "print:col-start-2"),
                    b.noClass
                      ? "bg-muted-foreground/15 border-muted-foreground/30"
                      : b.present
                        ? "bg-chart-5/10 border-chart-5/40"
                        : "bg-primary/10 border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs text-muted-foreground print:text-[6pt]">{b.noClass ? "Sem aula" : b.present ? "Presente" : "Ausente"}</p>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium text-white print:px-1 print:py-0 print:text-[6pt]",
                        b.noClass ? "bg-muted-foreground" : b.type === "EBD" ? "bg-chart-5" : "bg-primary"
                      )}
                    >
                      {b.type === "CULTO" ? "Culto" : "EBD"}
                    </span>
                  </div>
                  {b.noClass ? (
                    b.plan?.observations && (
                      <p className="text-sm whitespace-pre-wrap wrap-anywhere line-clamp-3 print:text-[7pt] print:leading-snug">
                        {b.plan.observations}
                      </p>
                    )
                  ) : (
                    <>
                      <p className="text-sm wrap-anywhere line-clamp-2 print:line-clamp-3 print:text-[7pt] print:leading-snug">{lessonLabel(b.plan)}</p>
                      <LessonNote childId={child.id} date={b.day} type={b.type} initialNote={b.note} />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
