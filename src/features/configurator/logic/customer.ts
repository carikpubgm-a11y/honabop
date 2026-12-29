import { phoneSchema, type Customer } from "@/lib/contracts";
import { addWorkingDays } from "@/lib/engine";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Draft } from "./draft";

export type CustomerErrors = Partial<Record<"name" | "phone" | "address" | "floor" | "hasLift", string>>;

const DAYS_OFFERED = 24;

/** Working days the customer may pick, from the day the wardrobe is ready. */
export function deliveryDays(leadDays: number, today: string = todayIso()): string[] {
  const ready = addWorkingDays(today, leadDays);
  return Array.from({ length: DAYS_OFFERED }, (_, i) => addWorkingDays(ready, i));
}

/** A lift only matters above the first floor. */
export const asksLift = (floor: string) => Number(floor) > 1;

export function checkCustomer(draft: Draft, leadDays: number, today?: string): { value: Customer | null; errors: CustomerErrors } {
  const text = t.configurator.order;
  const errors: CustomerErrors = {};
  const name = draft.name.trim();
  const address = draft.address.trim();
  const phone = phoneSchema.safeParse(draft.phone).data;
  const floor = /^\d{1,2}$/.test(draft.floor.trim()) ? Number(draft.floor) : NaN;
  if (name.length < 2) errors.name = text.nameError;
  if (!phone) errors.phone = /^\s*\+(?!\s*9\s*9\s*8)/.test(draft.phone) ? text.phoneForeign : text.phoneError;
  if (address.length < 5) errors.address = text.addressError;
  if (!(floor >= 0 && floor <= 60)) errors.floor = text.floorError;
  if (asksLift(draft.floor) && draft.hasLift === null) errors.hasLift = text.liftError;
  if (!phone || Object.keys(errors).length > 0) return { value: null, errors };
  const days = deliveryDays(leadDays, today);
  return {
    value: {
      name,
      phone,
      address,
      floor,
      hasLift: asksLift(draft.floor) && draft.hasLift === true,
      // A saved day may have passed, or the slower tier may not be ready by then.
      preferredDate: days.includes(draft.day) ? draft.day : days[0]!,
      note: draft.wish.trim(),
    },
    errors,
  };
}
