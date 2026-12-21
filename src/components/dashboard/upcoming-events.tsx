"use client";

import { useState } from "react";
import { eventTimeRange, eventDateShort } from "@/lib/event-time";
import { EventDetailDialog } from "@/components/events/event-detail-dialog";

type EventItem = { id: string; title: string; date: string; endDate: string | null };

export function UpcomingEvents({ events }: { events: EventItem[] }) {
  const [detailId, setDetailId] = useState<string | null>(null);

  return (
    <div className="border rounded-lg p-4 text-sm space-y-2 bg-background">
      <p className="text-xs text-muted-foreground uppercase tracking-wide">Eventos (próximos 30 dias)</p>
      {events.map((e) => (
        <div key={e.id} className="flex items-center justify-between gap-2">
          <p className="truncate">
            {e.title}{" "}
            <span className="text-muted-foreground">
              · {eventDateShort(e.date)} · {eventTimeRange(e.date, e.endDate)}
            </span>
          </p>
          <button
            onClick={() => setDetailId(e.id)}
            className="text-xs text-primary shrink-0 transition-transform active:scale-90"
          >
            Ver detalhes
          </button>
        </div>
      ))}
      <EventDetailDialog eventId={detailId} onOpenChange={(o) => !o && setDetailId(null)} />
    </div>
  );
}
