import { ApiError, NetworkError, isBusinessRejection, toApiError } from "./api-error";

test("lê code e productIds do ErrorResponse", () => {
  const e = toApiError(422, {
    statusCode: 422,
    code: "PRODUCT_UNAVAILABLE",
    message: "texto da API",
    productIds: ["p1"],
  });
  expect(e).toBeInstanceOf(ApiError);
  expect(e).toMatchObject({ status: 422, code: "PRODUCT_UNAVAILABLE", productIds: ["p1"] });
});

test.each([undefined, null, "<html>", {}, { code: 5 }])("tolera corpo fora do formato: %s", (body) => {
  expect(toApiError(502, body)).toMatchObject({ status: 502, code: null, productIds: [] });
});

test("só 4xx definitivo é rejeição de negócio; o resto é ambíguo", () => {
  expect(isBusinessRejection(toApiError(409, { code: "TAB_NOT_OPEN" }))).toBe(true);
  expect(isBusinessRejection(toApiError(400, null))).toBe(true);
  for (const s of [401, 408, 429, 500, 502]) expect(isBusinessRejection(toApiError(s, null))).toBe(false);
  expect(isBusinessRejection(new NetworkError())).toBe(false);
});
