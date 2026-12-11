"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClassFilterChips } from "@/components/reports/class-filter-chips";
import { semesterLabel } from "@/lib/semester-label";
import { normalize } from "@/lib/text";

type Child = { id: string; name: string; classGroupId: string | null; className: string | null };
type ClassGroup = { id: string; name: string };

/**
 * "Gerar relatórios": pick children (or all of them) and a semester, then open the bulk
 * report page, which prints one child per page.
 */
export function GenerateReportsDialog({
  childList,
  classes,
  semesters,
}: {
  childList: Child[];
  classes: ClassGroup[];
  semesters: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [semester, setSemester] = useState(semesters[0]);
  const [search, setSearch] = useState("");
  const [selectedClasses, setSelectedClasses] = useState<Set<string> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const q = normalize(search);
  const visible = childList.filter(
    (c) =>
      normalize(c.name).includes(q) &&
      (selectedClasses === null || (c.classGroupId !== null && selectedClasses.has(c.classGroupId)))
  );
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));

  function toggle(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleVisible(checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const c of visible) {
        if (checked) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
  }

  function generate() {
    const params = new URLSearchParams({ semester });
    // Everyone selected: leave the list out and let the page load every child.
    if (selected.size < childList.length) params.set("ids", childList.filter((c) => selected.has(c.id)).map((c) => c.id).join(","));
    setOpen(false);
    router.push(`/reports/attendance/children?${params}`);
  }

  return (
    <>
      <Button variant="outline" className="w-full h-11 no-print" onClick={() => setOpen(true)}>
        <FileText className="h-4 w-4" />
        Gerar relatórios
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerar relatórios</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Um relatório por página, igual ao de cada criança.</p>
          <Select
            value={semester}
            onValueChange={(v) => v && setSemester(v)}
            items={Object.fromEntries(semesters.map((s) => [s, semesterLabel(s)]))}
          >
            <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {semesters.map((s) => <SelectItem key={s} value={s}>{semesterLabel(s)}</SelectItem>)}
            </SelectContent>
          </Select>
          <ClassFilterChips classes={classes} selected={selectedClasses} onChange={setSelectedClasses} />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar criança..." className="h-11 pl-9" />
          </div>
          <label className="flex items-center gap-3 px-3 py-2 cursor-pointer">
            <Checkbox checked={allVisibleSelected} onCheckedChange={(checked) => toggleVisible(checked)} />
            <span className="text-sm font-medium">
              Selecionar todas{(q || selectedClasses) && " as mostradas"} ({visible.length})
            </span>
          </label>
          <div className="space-y-2">
            {visible.map((c) => (
              <label key={c.id} className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer">
                <Checkbox checked={selected.has(c.id)} onCheckedChange={(checked) => toggle(c.id, checked)} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium wrap-anywhere">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.className ?? "Sem turma"}</p>
                </div>
              </label>
            ))}
            {visible.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhuma criança encontrada.</p>}
          </div>
          <div className="sticky bottom-0 -mx-4 -mb-4 bg-background p-4 pt-2">
            <Button className="w-full h-12" disabled={selected.size === 0} onClick={generate}>
              Gerar {selected.size > 0 && `(${selected.size})`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
