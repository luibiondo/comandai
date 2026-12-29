import { NetworkError, toApiError } from "./api-error";
import { errorMessage } from "./messages";

const CODES = [
  "TAB_NOT_OPEN", "TAB_NOT_CLOSED", "TAB_NUMBER_IN_USE", "TAB_EMPTY", "TAB_NOT_FOUND", "ITEM_NOT_FOUND",
  "PRODUCT_UNAVAILABLE", "PRODUCT_NOT_FOUND", "CATEGORY_NAME_IN_USE", "CATEGORY_NOT_FOUND",
  "DINING_TABLE_NUMBER_IN_USE", "DINING_TABLE_HAS_OPEN_TABS", "DINING_TABLE_NOT_FOUND", "EMAIL_IN_USE",
  "USER_NOT_FOUND", "SELF_LOCKOUT", "LAST_ADMIN", "INVALID_CURRENT_PASSWORD", "INVALID_RANGE", "TOO_MANY_REQUESTS",
];
const GENERIC = "Algo deu errado. Tente de novo.";

test.each(CODES)("%s tem mensagem própria", (code) => {
  expect(errorMessage(toApiError(409, { code }))).not.toBe(GENERIC);
});

test("sem resposta, desconhecido e erro comum", () => {
  expect(errorMessage(new NetworkError())).toBe("Sem conexão. Tente de novo.");
  expect(errorMessage(toApiError(409, { code: "NOVO", message: "cru" }))).toBe(GENERIC);
  expect(errorMessage(new Error("x"))).toBe(GENERIC);
});
