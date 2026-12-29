import { changedFields, readRestaurantForm } from "./settings-form";

const current = { id: "r", name: "Bar", serviceFeePercent: 10, timezone: "America/Sao_Paulo", dayCutoffHour: 5 };
const form = (over: Record<string, string> = {}) => {
  const f = new FormData();
  Object.entries({ name: "Bar", serviceFeePercent: "10", timezone: "America/Sao_Paulo", dayCutoffHour: "5", ...over }).forEach(([k, v]) => f.set(k, v));
  return f;
};

test("manda só o que mudou", () => {
  expect(changedFields(current, readRestaurantForm(form({ name: " Bar do Zé " })))).toEqual({ name: "Bar do Zé" });
  expect(changedFields(current, readRestaurantForm(form()))).toEqual({});
});

test.each([["name", " "], ["serviceFeePercent", "31"], ["serviceFeePercent", "-1"], ["serviceFeePercent", "1,5"], ["serviceFeePercent", ""], ["dayCutoffHour", "12"]])(
  "recusa %s = '%s'",
  (field, value) => expect(() => readRestaurantForm(form({ [field]: value }))).toThrow(expect.objectContaining({ field })),
);

test("aceita os limites", () => {
  expect(readRestaurantForm(form({ serviceFeePercent: "0", dayCutoffHour: "0" }))).toMatchObject({ serviceFeePercent: 0, dayCutoffHour: 0 });
  expect(readRestaurantForm(form({ serviceFeePercent: "30", dayCutoffHour: "11" }))).toMatchObject({ serviceFeePercent: 30, dayCutoffHour: 11 });
});
