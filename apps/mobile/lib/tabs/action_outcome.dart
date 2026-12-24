import '../core/api_error.dart';

/// Como terminou uma ação feita dentro de um diálogo ou folha.
///
/// Sem rede, o diálogo fica aberto para tentar de novo. Qualquer outro erro
/// fecha e volta como [failure], para a tela decidir pelo `code`.
class ActionOutcome<T> {
  const ActionOutcome.done(T this.value) : failure = null;
  const ActionOutcome.failed(ApiFailure this.failure) : value = null;

  final T? value;
  final ApiFailure? failure;
}
