"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassFilterChips } from "@/components/reports/class-filter-chips";

export type Score = { present: number; total: number; percent: number };
type Tab = "EBD" | "CULTO" | "BOTH";
export type RankingRow = {
  id: string;
  name: string;
  classGroupId: string | null;
  className: string | null;
} & Record<Tab, Score | null>;
type ClassGroup = { id: string; name: string };

/** `classes` is empty for teachers: they only see their own rooms, so there's nothing to filter. */
export function RankingClient({ rows, classes }: { rows: RankingRow[]; classes: ClassGroup[] }) {
  const [tab, setTab] = useState<Tab>("BOTH");
  const [selectedClasses, setSelectedClasses] = useState<Set<string> | null>(null);

  const ranked = rows
    .filter((r) => selectedClasses === null || (r.classGroupId !== null && selectedClasses.has(r.classGroupId)))
    .flatMap((r) => (r[tab] ? [{ ...r, score: r[tab] }] : []))
    .sort((a, b) => b.score.percent - a.score.percent || b.score.present - a.score.present || a.name.localeCompare(b.name, "pt-BR"));

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="EBD">EBD</TabsTrigger>
          <TabsTrigger value="CULTO">Culto</TabsTrigger>
          <TabsTrigger value="BOTH">Ambos</TabsTrigger>
        </TabsList>
      </Tabs>
      {classes.length > 1 && <ClassFilterChips classes={classes} selected={selectedClasses} onChange={setSelectedClasses} />}
      <ol className="divide-y rounded-lg border bg-background">
        {ranked.map((r, i) => (
          <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
            <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium wrap-anywhere">{r.name}</p>
              {classes.length > 1 && <p className="text-xs text-muted-foreground">{r.className}</p>}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-base font-semibold tabular-nums">{r.score.percent}%</p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {r.score.present}/{r.score.total} aulas
              </p>
            </div>
          </li>
        ))}
        {ranked.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">Nenhuma aula registrada.</li>}
      </ol>
    </div>
  );
}
