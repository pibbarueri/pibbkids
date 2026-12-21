import { Role } from "@prisma/client";
import { canManage, canViewChildReport } from "@/lib/permissions";
import { getTeacherRoomIds } from "@/lib/class-journal";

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
