import { Frequency } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { today } from "@/lib/dates";
import { semesterRange } from "@/lib/child-report";

export type ReportChild = {
  id: string;
  name: string;
  classGroupId: string | null;
  className: string | null;
  frequency: Frequency;
};

type Plan = {
  lessonType: string;
  lessonNumber: number | null;
  specialTitle: string | null;
  observations: string | null;
  journal: { title: string } | null;
};

export type ReportBlock = {
  key: string;
  day: string;
  type: "EBD" | "CULTO";
  plan: Plan | undefined;
  noClass: boolean;
  present: boolean;
  note: { text: string; author: string } | null;
};

export type ChildReportData = {
  child: ReportChild;
  semester: string;
  days: { day: string; blocks: ReportBlock[] }[];
  blockCount: number;
  total: number;
  present: number;
  percent: number;
  perDay: number;
};

// Attendance and lesson plan dates were written both as UTC midnight and as local midnight
// (see CLAUDE.md, "Datas"). Shifting to midday before reading the date puts both on the
// same calendar day.
export function sundayKey(date: Date) {
  return new Date(date.getTime() + 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const TYPE_ORDER = { EBD: 0, CULTO: 1 } as const;

function typesOf(frequency: Frequency) {
  return frequency === "AMBOS" ? (["EBD", "CULTO"] as const) : ([frequency] as const);
}

/**
 * One semester of lessons per child, loaded with three queries however many children there
 * are (the bulk export asks for the whole ministry at once).
 */
export async function loadChildReports(children: ReportChild[], semester: string): Promise<ChildReportData[]> {
  const now = today();
  const { start, end } = semesterRange(semester);
  const upTo = end < now ? end : now;
  // A day of slack on each side catches dates stored as local midnight (03:00 UTC).
  const range = { gte: new Date(start.getTime() - 86_400_000), lte: new Date(upTo.getTime() + 86_400_000) };
  const childIds = children.map((c) => c.id);
  const classIds = [...new Set(children.map((c) => c.classGroupId).filter((id): id is string => !!id))];

  // Attendance doesn't record the class, so lessons come from the child's current class.
  const [plans, attendance, notes] = await Promise.all([
    classIds.length
      ? prisma.sundayPlan.findMany({
          where: { classGroupId: { in: classIds }, date: range },
          select: {
            classGroupId: true,
            date: true,
            type: true,
            lessonType: true,
            lessonNumber: true,
            specialTitle: true,
            observations: true,
            journal: { select: { title: true } },
          },
        })
      : [],
    prisma.attendance.findMany({
      where: { childId: { in: childIds }, present: true, date: range },
      select: { childId: true, date: true, type: true },
    }),
    prisma.childLessonNote.findMany({
      where: { childId: { in: childIds }, date: range },
      select: { childId: true, date: true, type: true, note: true, author: { select: { name: true } } },
    }),
  ]);

  const startKey = start.toISOString().slice(0, 10);
  const endKey = upTo.toISOString().slice(0, 10);

  const plansByClass = new Map<string, Map<string, Plan>>();
  for (const p of plans) {
    const byKey = plansByClass.get(p.classGroupId) ?? new Map<string, Plan>();
    byKey.set(`${sundayKey(p.date)}|${p.type}`, p);
    plansByClass.set(p.classGroupId, byKey);
  }
  const presentByChild = new Map<string, Set<string>>();
  for (const a of attendance) {
    const keys = presentByChild.get(a.childId) ?? new Set<string>();
    keys.add(`${sundayKey(a.date)}|${a.type}`);
    presentByChild.set(a.childId, keys);
  }
  const notesByChild = new Map<string, Map<string, { text: string; author: string }>>();
  for (const n of notes) {
    const byKey = notesByChild.get(n.childId) ?? new Map<string, { text: string; author: string }>();
    byKey.set(`${sundayKey(n.date)}|${n.type}`, { text: n.note, author: n.author.name });
    notesByChild.set(n.childId, byKey);
  }

  return children.map((child) => {
    // Only lessons in the child's horário (EBD, Culto or both).
    const types: readonly string[] = typesOf(child.frequency);
    const planByKey = new Map(
      [...(child.classGroupId ? plansByClass.get(child.classGroupId) ?? [] : [])].filter(([key]) => types.includes(key.split("|")[1]))
    );
    const presentKeys = presentByChild.get(child.id) ?? new Set<string>();
    const noteByKey = notesByChild.get(child.id) ?? new Map();

    // Every lesson that happened, plus any Sunday the child was marked present without a plan.
    const blocks = [...new Set([...planByKey.keys(), ...presentKeys])]
      .map((key): ReportBlock => {
        const [day, type] = key.split("|") as [string, "EBD" | "CULTO"];
        const plan = planByKey.get(key);
        // "Sem aula" days show as a grey block with the plan's note (e.g. "Acampamento") and
        // don't count toward attendance either way.
        const noClass = plan?.lessonType === "NO_CLASS";
        return { key, day, type, plan, noClass, present: !noClass && presentKeys.has(key), note: noteByKey.get(key) ?? null };
      })
      .filter((b) => b.day >= startKey && b.day <= endKey)
      // EBD happens before Culto on the same Sunday.
      .sort((a, b) => a.day.localeCompare(b.day) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);

    const counted = blocks.filter((b) => !b.noClass);
    const present = counted.filter((b) => b.present).length;
    // Lessons grouped by Sunday: one card per day, holding the EBD and Culto blocks.
    const days = [...new Set(blocks.map((b) => b.day))].map((day) => ({ day, blocks: blocks.filter((b) => b.day === day) }));

    return {
      child,
      semester,
      days,
      blockCount: blocks.length,
      total: counted.length,
      present,
      percent: counted.length ? Math.round((present / counted.length) * 100) : 0,
      perDay: types.length,
    };
  });
}
