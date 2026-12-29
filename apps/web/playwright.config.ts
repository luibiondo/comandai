import { defineConfig, devices } from "@playwright/test";
import { API_URL, DATABASE_URL, WEB_URL } from "./e2e/config";

/** Portal e API de verdade, com banco próprio. Prepare antes com `npm run test:e2e`, que builda tudo. */
export default defineConfig({
  testDir: "./e2e",
  // Os testes dividem um banco e uma sessão.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: WEB_URL, locale: "pt-BR", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } }],
  webServer: [
    {
      command: "node dist/main.js",
      cwd: "../api",
      url: API_URL,
      env: { DATABASE_URL, PORT: "3101", WEB_ORIGINS: WEB_URL, JWT_SECRET: "segredo-de-teste-com-pelo-menos-32-caracteres" },
    },
    { command: "npx next start --port 3100", url: `${WEB_URL}/entrar`, env: { API_URL } },
  ],
});
