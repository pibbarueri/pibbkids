import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { visitorAgeMonths, visitorAgeText } from "@/lib/age";
import { sortClasses } from "@/lib/classes";
import { personKey } from "@/lib/visitor-people";
import { VisitorsListClient, type VisitingChild } from "./visitors-list-client";

export default async function VisitorsReportPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [visits, classes] = await Promise.all([
    prisma.visitor.findMany({
      include: { classGroup: { select: { name: true } }, child: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.classGroup.findMany({ select: { id: true, name: true } }),
  ]);

  // One entry per child (see lib/visitor-people.ts), described by the latest visit.
  const children = new Map<string, VisitingChild>();
  for (const v of visits) {
    const key = personKey(v);
    const existing = children.get(key);
    if (existing) {
      existing.visits += 1;
      existing.promoted ||= !!v.childId;
      continue;
    }
    children.set(key, {
      id: v.id,
      // Linked to a registered child: show the registered name.
      name: v.child?.name ?? v.name,
      ageText: visitorAgeText(v),
      ageMonths: visitorAgeMonths(v),
      classGroupId: v.classGroupId,
      className: v.classGroup?.name ?? null,
      lastVisit: v.createdAt.toISOString(),
      visits: 1,
      promoted: !!v.childId,
    });
  }

  return (
    <div className="p-4 pb-24">
      <VisitorsListClient classes={sortClasses(classes)} items={[...children.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))} />
    </div>
  );
}
