import type { Restaurant, Schemas } from "@/api/types";
import { requireInteger, requireText } from "@/lib/form";

type Values = Required<Schemas["UpdateRestaurantRequest"]>;

export function readRestaurantForm(data: FormData): Values {
  return {
    name: requireText(data, "name", "o nome do restaurante"),
    serviceFeePercent: requireInteger(data, "serviceFeePercent", 0, 30),
    timezone: requireText(data, "timezone", "o fuso horário"),
    dayCutoffHour: requireInteger(data, "dayCutoffHour", 0, 11),
  };
}

export function changedFields(current: Restaurant, next: Values): Schemas["UpdateRestaurantRequest"] {
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => current[key as keyof Values] !== value),
  );
}
