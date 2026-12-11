import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/permissions";
import { getTeacherRoomIds } from "@/lib/class-journal";
import { CLASS_ORDER } from "@/lib/classes";

/**
 * Active children whose report this user can open (lib/child-report.ts): every child in a
 * class for management, a teacher only those in rooms they've taught. Ordered by class
 * (canonical order), then name, which is how the bulk export prints them.
 */
export async function reportableChildren(user: { id: string; role: Role }) {
  const roomIds = canManage(user.role) ? null : await getTeacherRoomIds(user.id);
  const children = await prisma.child.findMany({
    where: { active: true, classGroupId: roomIds ? { in: roomIds } : { not: null } },
    select: { id: true, name: true, classGroupId: true, frequency: true, classGroup: { select: { name: true } } },
    orderBy: { name: "asc" },
  });
  const rank = (name: string | undefined) => {
    const i = CLASS_ORDER.indexOf(name ?? "");
    return i === -1 ? CLASS_ORDER.length : i;
  };
  // Array sort is stable, so children keep their A to Z order inside each class.
  return children
    .map((c) => ({ id: c.id, name: c.name, classGroupId: c.classGroupId, className: c.classGroup?.name ?? null, frequency: c.frequency }))
    .sort((a, b) => rank(a.className ?? undefined) - rank(b.className ?? undefined) || (a.className ?? "").localeCompare(b.className ?? "", "pt-BR"));
}
