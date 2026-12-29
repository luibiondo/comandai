import { ApiError, NetworkError } from "./api-error";

const NOT_FOUND = "Não encontrado. A lista foi atualizada.";
const TAB_CHANGED = "Esta comanda mudou de situação.";

const MESSAGES: Record<string, string> = {
  TAB_NOT_OPEN: TAB_CHANGED,
  TAB_NOT_CLOSED: TAB_CHANGED,
  TAB_NUMBER_IN_USE: "Já existe uma comanda aberta com esse número.",
  TAB_EMPTY: "A comanda não tem itens. Cancele em vez de fechar.",
  TAB_NOT_FOUND: NOT_FOUND,
  ITEM_NOT_FOUND: NOT_FOUND,
  PRODUCT_NOT_FOUND: NOT_FOUND,
  CATEGORY_NOT_FOUND: NOT_FOUND,
  DINING_TABLE_NOT_FOUND: "Mesa não encontrada ou desativada.",
  USER_NOT_FOUND: NOT_FOUND,
  PRODUCT_UNAVAILABLE: "Alguns produtos não estão mais disponíveis.",
  CATEGORY_NAME_IN_USE: "Já existe uma categoria com esse nome.",
  DINING_TABLE_NUMBER_IN_USE: "Já existe uma mesa com esse número.",
  EMAIL_IN_USE: "Este e-mail já está em uso.",
  DINING_TABLE_HAS_OPEN_TABS: "Feche ou troque de mesa as comandas abertas antes de desativar.",
  SELF_LOCKOUT: "Você não pode desativar nem rebaixar a si mesmo.",
  LAST_ADMIN: "O restaurante precisa de pelo menos um administrador ativo.",
  INVALID_CURRENT_PASSWORD: "Senha atual incorreta.",
  INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
  INVALID_RANGE: "Período inválido. Use até 366 dias.",
  TOO_MANY_REQUESTS: "Muitas tentativas. Aguarde e tente de novo.",
  EMPLOYEE_NOT_ALLOWED: "O portal é só para administradores. Use o app do garçom.",
};

export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return "Sem conexão. Tente de novo.";
  return (error instanceof ApiError && error.code && MESSAGES[error.code]) || "Algo deu errado. Tente de novo.";
}
