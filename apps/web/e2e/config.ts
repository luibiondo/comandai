export const API_URL = "http://localhost:3101";
export const WEB_URL = "http://localhost:3100";
export const DATABASE_URL =
  process.env.WEB_TEST_DATABASE_URL ?? "postgresql://comandai:comandai@localhost:5432/comandai_web_test?schema=public";
