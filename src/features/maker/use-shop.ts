"use client";

import { useCallback } from "react";
import type { CalendarEvent } from "@/lib/contracts";
import { todayIso } from "@/lib/format";
import { addDays } from "./logic/agenda";
import { useCabinet } from "./shell";
import { useData } from "./use-data";

/** Orders with everything planned around today. Wide enough for the calendar and for "is it already planned?". */
export function useShop() {
  const { repo, workshop } = useCabinet();
  return useData(
    useCallback(async () => {
      const today = todayIso();
      const [orders, events] = await Promise.all([repo.listOrders(), workshop.listEvents(addDays(today, -120), addDays(today, 400))]);
      return { orders, events, today };
    }, [repo, workshop]),
  );
}

/** Everything of an event but its id, ready to be saved again. */
export const eventDraft = ({ id: _id, ...rest }: CalendarEvent) => rest;
