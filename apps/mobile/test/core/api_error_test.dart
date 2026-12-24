import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/messages.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

DioException _http(int status, Object? data) {
  final req = RequestOptions(path: '/x');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: req, statusCode: status, data: data),
  );
}

void main() {
  test('409 com code conhecido', () {
    final f = toApiFailure(_http(409, {
      'statusCode': 409,
      'code': 'TAB_NOT_OPEN',
      'message': 'x',
      'error': 'Conflict',
    }));
    expect(f, isA<ApiError>());
    final e = f as ApiError;
    expect(e.status, 409);
    expect(e.code, ApiErrorCode.tabNotOpen);
    expect(e.message, 'x');
  });

  test('422 mantém productIds', () {
    final e = toApiFailure(_http(422, {
      'statusCode': 422,
      'code': 'PRODUCT_UNAVAILABLE',
      'message': 'x',
      'error': 'Unprocessable',
      'productIds': ['a', 'b'],
    })) as ApiError;
    expect(e.code, ApiErrorCode.productUnavailable);
    expect(e.productIds, ['a', 'b']);
  });

  test('400 com message em lista vira unknown com mensagens unidas', () {
    final e = toApiFailure(_http(400, {
      'statusCode': 400,
      'message': ['a', 'b'],
      'error': 'Bad Request',
    })) as ApiError;
    expect(e.code, ApiErrorCode.unknown);
    expect(e.message, 'a; b');
  });

  test('code desconhecido vira unknown', () {
    final e = toApiFailure(_http(409, {
      'statusCode': 409,
      'code': 'LAST_ADMIN',
      'message': 'x',
      'error': 'Conflict',
    })) as ApiError;
    expect(e.code, ApiErrorCode.unknown);
  });

  test('corpo que não é JSON vira unknown', () {
    final e = toApiFailure(_http(500, '<html>')) as ApiError;
    expect(e.code, ApiErrorCode.unknown);
    expect(e.status, 500);
  });

  test('timeout e erro de conexão viram NetworkFailure', () {
    for (final t in [
      DioExceptionType.connectionTimeout,
      DioExceptionType.sendTimeout,
      DioExceptionType.receiveTimeout,
      DioExceptionType.connectionError,
    ]) {
      final f = toApiFailure(
        DioException(requestOptions: RequestOptions(path: '/x'), type: t),
      );
      expect(f, isA<NetworkFailure>());
    }
  });

  test('messageFor cobre a tabela A.3', () {
    String m(ApiErrorCode c) => messageFor(ApiError(400, c, 'x', const []));
    expect(m(ApiErrorCode.tabNotOpen), 'Esta comanda não está mais aberta.');
    expect(m(ApiErrorCode.tabNumberInUse),
        'Já existe uma comanda aberta com esse número.');
    expect(m(ApiErrorCode.diningTableNotFound),
        'Mesa não encontrada ou desativada.');
    expect(m(ApiErrorCode.productUnavailable),
        'Alguns produtos não estão mais disponíveis.');
    expect(m(ApiErrorCode.tabEmpty),
        'A comanda não tem itens. Cancele em vez de fechar.');
    expect(m(ApiErrorCode.cancelWindowExpired),
        'Passaram 5 minutos: só o caixa pode cancelar este item.');
    expect(m(ApiErrorCode.tabHasItems),
        'Cancele os itens antes ou peça ao caixa.');
    expect(m(ApiErrorCode.tabNotFound), 'Não encontrado. A lista foi atualizada.');
    expect(m(ApiErrorCode.itemNotFound), 'Não encontrado. A lista foi atualizada.');
    expect(m(ApiErrorCode.tooManyRequests), 'Muitas tentativas. Aguarde um minuto.');
    expect(m(ApiErrorCode.idConflict), 'Algo deu errado. Tente de novo.');
    expect(m(ApiErrorCode.unknown), 'Algo deu errado. Tente de novo.');
    expect(messageFor(const NetworkFailure()), 'Sem conexão. Tente de novo.');
    expect(messageFor(const UnauthenticatedFailure()),
        'Sua sessão terminou. Entre de novo.');
  });

  test('DioException que carrega um ApiFailure devolve esse ApiFailure', () {
    final req = RequestOptions(path: '/tabs');
    final f = toApiFailure(DioException(
      requestOptions: req,
      response: Response<dynamic>(requestOptions: req, statusCode: 401),
      error: const UnauthenticatedFailure(),
    ));
    expect(f, isA<UnauthenticatedFailure>());
  });

  test('isBusinessRejection: só 4xx com code conhecido, menos 429', () {
    expect(
      isBusinessRejection(const ApiError(409, ApiErrorCode.tabNotOpen, '', [])),
      isTrue,
    );
    for (final f in <ApiFailure>[
      const NetworkFailure(),
      const UnauthenticatedFailure(),
      const ApiError(429, ApiErrorCode.tooManyRequests, '', []),
      const ApiError(400, ApiErrorCode.unknown, '', []),
      const ApiError(500, ApiErrorCode.unknown, '', []),
      const ApiError(502, ApiErrorCode.tabNotOpen, '', []),
      const ApiError(0, ApiErrorCode.unknown, '', []),
    ]) {
      expect(isBusinessRejection(f), isFalse, reason: '$f');
    }
  });
}
