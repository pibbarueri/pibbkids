import Link from "next/link";
import { ChevronRight } from "lucide-react";

const SLOT_LABELS: Record<string, string> = {
  COORDINATOR: "Coordenação",
  ROOM_PLUS: "Sala Plus",
  RECEPTION: "Recepção",
  SNACK: "Lanche",
  INCLUSION: "Inclusão",
};

const ROLE_LABELS: Record<string, string> = {
  TEACHER: "Professor",
  ASSISTANT: "Auxiliar",
};

type Slot = {
  id: string;
  slotType: string;
  timeSlot: string | null;
  role: string | null;
  user: { name: string };
  classGroup: { name: string } | null;
};

/** One entry per place and function, so serving in both EBD and Culto shows up once. */
function groupByAssignment(slots: Slot[]) {
  const byAssignment = new Map<string, { place: string; role: string | null; times: Set<string> }>();
  for (const slot of slots) {
    const place = slot.classGroup?.name ?? SLOT_LABELS[slot.slotType] ?? slot.slotType;
    const role = slot.role ? ROLE_LABELS[slot.role] : null;
    const key = `${place}|${role}`;
    const entry = byAssignment.get(key) ?? { place, role, times: new Set<string>() };
    if (slot.timeSlot) entry.times.add(slot.timeSlot);
    byAssignment.set(key, entry);
  }
  return [...byAssignment.entries()]
    .map(([key, { place, role, times }]) => {
      const ebd = times.has("EBD") || times.has("AMBOS");
      const culto = times.has("CULTO") || times.has("AMBOS");
      // Sala Plus has no time slot, so no period and last in the list.
      const period = ebd && culto ? "EBD e Culto" : ebd ? "EBD" : culto ? "Culto" : null;
      return { key, place, role, period, order: ebd ? 0 : culto ? 1 : 2 };
    })
    .sort((a, b) => a.order - b.order);
}

/** The volunteer's next day on the schedule. `thisWeek` makes it orange and large so it isn't missed. */
export function NextSchedule({ date, slots, thisWeek }: { date: string; slots: Slot[]; thisWeek: boolean }) {
  const label = new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    timeZone: "UTC",
  });
  const assignments = groupByAssignment(slots);
  const href = `/schedule?date=${date}`;

  if (thisWeek) {
    return (
      // Softer than --primary, and as light as it can go: white text on it is at 3:1, the
      // minimum for large bold text.
      <div className="rounded-lg p-4 space-y-4 bg-[oklch(0.68_0.16_42)] text-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold">Próxima escala</p>
            <p className="text-3xl font-bold leading-tight">{label}</p>
          </div>
          <Link href={href} aria-label="Ver escala" className="transition-transform active:scale-90">
            <ChevronRight className="h-5 w-5" />
          </Link>
        </div>
        {assignments.map((a) => (
          <div key={a.key} className="space-y-1.5 border-t border-white/40 pt-3">
            {a.period && (
              <span className="inline-block rounded-full bg-white px-3 py-1 text-sm font-bold text-orange-800">{a.period}</span>
            )}
            <p className="text-xl font-bold leading-tight wrap-anywhere">
              {a.place}
              {a.role && ` · ${a.role}`}
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="border rounded-lg p-4 space-y-3 bg-background">
      <div className="flex items-center justify-between">
        <p className="font-medium text-sm">Próxima escala: {label}</p>
        <Link href={href} aria-label="Ver escala" className="text-muted-foreground hover:text-foreground transition-transform active:scale-90">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {assignments.map((a) => (
        <div key={a.key} className="text-sm space-y-1">
          {a.period && <p className="text-xs text-muted-foreground uppercase tracking-wide">{a.period}</p>}
          <p>{a.role ? `${a.role} - ${a.place}` : a.place}</p>
        </div>
      ))}
    </div>
  );
}
