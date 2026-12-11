import { Role } from "@prisma/client";
import { canManage, canViewChildReport } from "@/lib/permissions";
import { getTeacherRoomIds } from "@/lib/class-journal";
import { today } from "@/lib/dates";

// Who can open a child's report and edit its lesson notes: management for any child, a
// teacher only for children of a room they've taught (same rule as the Diário de Sala).
export async function canAccessChildReport(
  user: { id: string; role: Role },
  child: { classGroupId: string | null }
) {
  if (!canViewChildReport(user.role)) return false;
  if (canManage(user.role)) return true;
  if (!child.classGroupId) return false;
  return (await getTeacherRoomIds(user.id)).includes(child.classGroupId);
}

// Semesters are "YYYY-1" (Jan to Jun) and "YYYY-2" (Jul to Dec), as UTC-midnight bounds.
export function semesterRange(semester: string) {
  const [year, half] = semester.split("-").map(Number);
  return half === 1
    ? { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year, 5, 30, 23, 59, 59)) }
    : { start: new Date(Date.UTC(year, 6, 1)), end: new Date(Date.UTC(year, 11, 31, 23, 59, 59)) };
}

export function semesterOf(date: Date) {
  return `${date.getUTCFullYear()}-${date.getUTCMonth() < 6 ? 1 : 2}`;
}

export function isSemester(value: string | undefined): value is string {
  return !!value && /^\d{4}-[12]$/.test(value);
}

/** Semesters from the one holding `since` up to the current one, newest first. */
export function semesterOptionsSince(since: Date, now = today()) {
  const firstYear = Math.min(since.getUTCFullYear(), now.getUTCFullYear());
  const options: string[] = [];
  for (let y = now.getUTCFullYear(); y >= firstYear; y--) {
    for (const h of [2, 1]) {
      const s = `${y}-${h}`;
      if (semesterRange(s).start <= now) options.push(s);
    }
  }
  return options;
}
