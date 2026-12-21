import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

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

const TIME_SLOT_LABELS: Record<string, string> = { EBD: "EBD", CULTO: "Culto" };

type Slot = {
  id: string;
  slotType: string;
  timeSlot: string | null;
  role: string | null;
  user: { name: string };
  classGroup: { name: string } | null;
};

function slotDescription(slot: Slot) {
  if (slot.classGroup) {
    const role = slot.role ? ROLE_LABELS[slot.role] : null;
    return role ? `${role} - ${slot.classGroup.name}` : slot.classGroup.name;
  }
  return SLOT_LABELS[slot.slotType] ?? slot.slotType;
}

/** The volunteer's next day on the schedule. `thisWeek` paints it orange so it isn't missed. */
export function NextSchedule({ date, slots, thisWeek }: { date: string; slots: Slot[]; thisWeek: boolean }) {
  const muted = thisWeek ? "text-primary-foreground" : "text-muted-foreground";
  const label = new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    timeZone: "UTC",
  });

  // Group by time slot (EBD/Culto) instead of class — Sala Plus has no time slot, gets its own bucket.
  const byGroup = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = slot.timeSlot ? TIME_SLOT_LABELS[slot.timeSlot] : SLOT_LABELS[slot.slotType] ?? slot.slotType;
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key)!.push(slot);
  }
  const order = ["EBD", "Culto"];
  const groups = [...byGroup.entries()].sort(
    (a, b) => (order.includes(a[0]) ? order.indexOf(a[0]) : order.length) - (order.includes(b[0]) ? order.indexOf(b[0]) : order.length)
  );

  return (
    <div className={cn("border rounded-lg p-4 space-y-3", thisWeek ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>
      <div className="flex items-center justify-between">
        <p className="font-medium text-sm">Próxima escala: {label}</p>
        <Link
          href={`/schedule?date=${date}`}
          aria-label="Ver escala"
          className={cn("transition-transform active:scale-90", muted, !thisWeek && "hover:text-foreground")}
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {groups.map(([group, groupSlots]) => (
        <div key={group} className="text-sm space-y-1">
          <p className={cn("text-xs uppercase tracking-wide", muted)}>{group}</p>
          {groupSlots.map((slot) => (
            <p key={slot.id}>{slotDescription(slot)}</p>
          ))}
        </div>
      ))}
    </div>
  );
}
