// @vitest-environment node
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const visit = (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://portal.test${path}`, { headers: cookie ? { cookie } : {} }));

test("sem cookie, vai para o login; com cookie, segue", () => {
  expect(visit("/comandas").headers.get("location")).toBe("http://portal.test/entrar");
  expect(visit("/comandas", "comandai_rt=x").headers.get("location")).toBeNull();
});
test("telas públicas abrem sem cookie", () => {
  expect(visit("/entrar").headers.get("location")).toBeNull();
  expect(visit("/cadastro").headers.get("location")).toBeNull();
});
