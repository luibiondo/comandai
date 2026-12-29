import 'api_error.dart';

/// Texto para a tela, por `code` (tabela A.3 do plano).
String messageFor(ApiFailure f) => switch (f) {
      NetworkFailure() => 'Sem conexão. Tente de novo.',
      UnauthenticatedFailure() => 'Sua sessão terminou. Entre de novo.',
      ApiError(:final code) => switch (code) {
          ApiErrorCode.tabNotOpen => 'Esta comanda não está mais aberta.',
          ApiErrorCode.tabNumberInUse =>
            'Já existe uma comanda aberta com esse número.',
          ApiErrorCode.diningTableNotFound => 'Mesa não encontrada ou desativada.',
          ApiErrorCode.productUnavailable =>
            'Alguns produtos não estão mais disponíveis.',
          ApiErrorCode.tabEmpty =>
            'A comanda não tem itens. Cancele em vez de fechar.',
          ApiErrorCode.cancelWindowExpired =>
            'Passaram 5 minutos: só o caixa pode cancelar este item.',
          ApiErrorCode.tabHasItems => 'Cancele os itens antes ou peça ao caixa.',
          ApiErrorCode.tabNotFound ||
          ApiErrorCode.itemNotFound =>
            'Não encontrado. A lista foi atualizada.',
          ApiErrorCode.tooManyRequests => 'Muitas tentativas. Aguarde um minuto.',
          ApiErrorCode.idConflict ||
          ApiErrorCode.unknown =>
            'Algo deu errado. Tente de novo.',
        },
    };
