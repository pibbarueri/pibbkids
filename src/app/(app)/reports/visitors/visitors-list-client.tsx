"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ClassFilterChips } from "@/components/reports/class-filter-chips";
import { ReportFilterSheet } from "@/components/reports/report-filter-sheet";
import { cn } from "@/lib/utils";
import { normalize } from "@/lib/text";

export type VisitingChild = {
  id: string;
  name: string;
  ageText: string;
  ageMonths: number | null;
  classGroupId: string | null;
  className: string | null;
  lastVisit: string;
  visits: number;
  promoted: boolean;
};

type ClassGroup = { id: string; name: string };
type Status = "all" | "promoted" | "visiting";
type Sort = "name" | "youngest" | "oldest" | "lastVisit" | "visits";

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "visiting", label: "Não efetivados" },
  { value: "promoted", label: "Efetivados" },
];

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "name", label: "Nome (A–Z)" },
  { value: "youngest", label: "Mais novos primeiro" },
  { value: "oldest", label: "Mais velhos primeiro" },
  { value: "lastVisit", label: "Visita mais recente" },
  { value: "visits", label: "Mais visitas" },
];

// Children with no age go last whichever way the list is sorted by age.
function byAge(a: VisitingChild, b: VisitingChild, direction: 1 | -1) {
  if (a.ageMonths === null || b.ageMonths === null) return Number(a.ageMonths === null) - Number(b.ageMonths === null);
  return (a.ageMonths - b.ageMonths) * direction;
}

const COMPARE: Record<Sort, (a: VisitingChild, b: VisitingChild) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
  youngest: (a, b) => byAge(a, b, 1),
  oldest: (a, b) => byAge(a, b, -1),
  lastVisit: (a, b) => b.lastVisit.localeCompare(a.lastVisit),
  visits: (a, b) => b.visits - a.visits,
};

function OptionChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-full border px-3 text-xs font-medium transition-all active:scale-95",
            value === o.value ? "border-primary bg-primary text-primary-foreground" : "border-input"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function VisitorsListClient({ items, classes }: { items: VisitingChild[]; classes: ClassGroup[] }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [selectedClasses, setSelectedClasses] = useState<Set<string> | null>(null);
  const [sort, setSort] = useState<Sort>("name");

  const q = normalize(search);
  const visible = items
    .filter((c) => normalize(c.name).includes(q))
    .filter((c) => status === "all" || (status === "promoted") === c.promoted)
    .filter((c) => selectedClasses === null || (c.classGroupId !== null && selectedClasses.has(c.classGroupId)))
    .sort((a, b) => COMPARE[sort](a, b) || a.name.localeCompare(b.name, "pt-BR"));
  const filtered = status !== "all" || selectedClasses !== null;
  const count = filtered || q ? visible.length : items.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar visitante..." className="h-11 pl-9" />
        </div>
        <ReportFilterSheet className={cn("h-11 w-11", (filtered || sort !== "name") && "border-primary text-primary")}>
          <div className="space-y-2">
            <p className="text-sm font-medium">Situação</p>
            <OptionChips options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Turma</p>
            <ClassFilterChips classes={classes} selected={selectedClasses} onChange={setSelectedClasses} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Ordenar por</p>
            <OptionChips options={SORT_OPTIONS} value={sort} onChange={setSort} />
          </div>
        </ReportFilterSheet>
      </div>
      <p className="text-xs text-muted-foreground">
        {count} criança{count === 1 ? " já visitou" : "s já visitaram"} a igreja
        {(filtered || q) && count !== items.length && ` (de ${items.length})`}
      </p>
      <div className="space-y-2">
        {visible.map((c) => (
          <Link
            key={c.id}
            href={`/reports/visitors/${c.id}`}
            className="flex items-center gap-2 p-3 border rounded-lg bg-background hover:bg-muted/50 transition-transform active:scale-[0.98]"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm wrap-anywhere">{c.name}</p>
              <p className="text-xs text-muted-foreground">
                {c.ageText} · {c.className ?? "Sem turma"} · {c.visits} visita{c.visits === 1 ? "" : "s"}, última em{" "}
                {new Date(c.lastVisit).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })}
              </p>
            </div>
            {c.promoted && <Badge variant="secondary" className="shrink-0">Efetivada</Badge>}
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        ))}
        {visible.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Nenhum visitante encontrado.</p>}
      </div>
    </div>
  );
}
