import 'package:dio/dio.dart';

enum ApiErrorCode {
  tabNotFound('TAB_NOT_FOUND'),
  itemNotFound('ITEM_NOT_FOUND'),
  diningTableNotFound('DINING_TABLE_NOT_FOUND'),
  productUnavailable('PRODUCT_UNAVAILABLE'),
  tabNumberInUse('TAB_NUMBER_IN_USE'),
  tabNotOpen('TAB_NOT_OPEN'),
  tabEmpty('TAB_EMPTY'),
  idConflict('ID_CONFLICT'),
  cancelWindowExpired('CANCEL_WINDOW_EXPIRED'),
  tabHasItems('TAB_HAS_ITEMS'),
  tooManyRequests('TOO_MANY_REQUESTS'),
  unknown('');

  const ApiErrorCode(this.wire);
  final String wire;

  static ApiErrorCode parse(Object? value) {
    for (final c in values) {
      if (c != unknown && c.wire == value) return c;
    }
    return unknown;
  }
}

sealed class ApiFailure implements Exception {
  const ApiFailure();
}

/// Resposta de erro da API (`ErrorResponse`).
class ApiError extends ApiFailure {
  const ApiError(this.status, this.code, this.message, this.productIds);

  final int status;
  final ApiErrorCode code;
  final String message;
  final List<String> productIds;

  @override
  String toString() => 'ApiError($status, $code, $message)';
}

/// Sem resposta (timeout, sem rede).
class NetworkFailure extends ApiFailure {
  const NetworkFailure();
}

/// Sessão encerrada (refresh falhou).
class UnauthenticatedFailure extends ApiFailure {
  const UnauthenticatedFailure();
}

ApiFailure toApiFailure(Object error) {
  if (error is ApiFailure) return error;
  if (error is DioException) {
    // O AuthInterceptor embrulha UnauthenticatedFailure/NetworkFailure aqui.
    final inner = error.error;
    if (inner is ApiFailure) return inner;
    final response = error.response;
    if (response == null) return const NetworkFailure();
    return _fromResponse(response.statusCode ?? 0, response.data);
  }
  return const ApiError(0, ApiErrorCode.unknown, '', []);
}

ApiError _fromResponse(int status, Object? data) {
  if (data is! Map) return ApiError(status, ApiErrorCode.unknown, '', const []);
  final raw = data['message'];
  final message = raw is List ? raw.join('; ') : (raw?.toString() ?? '');
  final ids = data['productIds'];
  return ApiError(
    status,
    ApiErrorCode.parse(data['code']),
    message,
    ids is List ? ids.map((e) => e.toString()).toList() : const [],
  );
}

/// `true` se [e] é uma recusa de negócio (4xx com `code` conhecido, menos
/// 429): prova que a escrita não foi gravada. Qualquer outra falha (sem rede,
/// sessão, 429, 5xx, resposta ilegível) é ambígua: a escrita pode ter sido
/// gravada antes de a resposta se perder, então o reenvio precisa ser igual.
bool isBusinessRejection(ApiFailure e) =>
    e is ApiError &&
    e.status >= 400 &&
    e.status < 500 &&
    e.code != ApiErrorCode.unknown &&
    e.code != ApiErrorCode.tooManyRequests;
