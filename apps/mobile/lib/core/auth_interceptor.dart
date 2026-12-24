import 'dart:async';

import 'package:dio/dio.dart';

import '../auth/session.dart';
import 'api_error.dart';

/// Põe o Bearer nas requisições e, numa 401, renova o access token uma vez
/// e repete a requisição.
///
/// - Várias 401 ao mesmo tempo dividem um único refresh ([Completer]).
/// - A requisição repetida leva `extra['retried'] = true` e não renova de novo.
/// - `/auth/login`, `/auth/refresh` e `/auth/logout` nunca renovam.
/// - Refresh recusado (401/400): a sessão termina com aviso e a requisição
///   falha como [UnauthenticatedFailure].
/// - Refresh sem rede: a sessão fica e a requisição falha como [NetworkFailure].
class AuthInterceptor extends Interceptor {
  AuthInterceptor(this._dio, this._session);

  static const retriedKey = 'retried';
  static const _authPaths = ['/auth/login', '/auth/refresh', '/auth/logout'];

  final Dio _dio;
  final SessionNotifier _session;
  Completer<String>? _inflight;

  static bool _isAuthPath(String path) => _authPaths.any(path.endsWith);

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final token = _session.accessToken;
    if (token != null && !_isAuthPath(options.path)) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final req = err.requestOptions;
    if (err.response?.statusCode != 401 ||
        _isAuthPath(req.path) ||
        req.extra[retriedKey] == true) {
      return handler.next(err);
    }

    final String token;
    try {
      final current = _session.accessToken;
      // Outra requisição já renovou depois que esta saiu: só repete.
      token = current != null && req.headers['Authorization'] != 'Bearer $current'
          ? current
          : await _refreshOnce();
    } on ApiFailure catch (f) {
      return handler.reject(DioException(
        requestOptions: req,
        response: f is NetworkFailure ? null : err.response,
        type: f is NetworkFailure
            ? DioExceptionType.connectionError
            : DioExceptionType.badResponse,
        error: f,
      ));
    }

    try {
      final response = await _dio.fetch<dynamic>(req.copyWith(
        headers: {...req.headers, 'Authorization': 'Bearer $token'},
        extra: {...req.extra, retriedKey: true},
      ));
      handler.resolve(response);
    } on DioException catch (e) {
      handler.next(e);
    }
  }

  Future<String> _refreshOnce() {
    // Depois de um logout, 401 atrasada não renova nem vira aviso.
    if (_session.isSignedOut) {
      return Future.error(const UnauthenticatedFailure());
    }
    final inflight = _inflight;
    if (inflight != null) return inflight.future;
    final completer = _inflight = Completer<String>();
    unawaited(() async {
      try {
        final token = await _session.refreshAccess();
        _inflight = null;
        completer.complete(token);
      } on UnauthenticatedFailure catch (f) {
        // Libera quem espera antes de mexer no storage: se o expire falhar
        // (ex.: Keystore), ninguém fica pendurado.
        _inflight = null;
        completer.completeError(f);
        try {
          await _session.expire();
        } catch (_) {}
      } catch (e) {
        _inflight = null;
        completer.completeError(toApiFailure(e));
      }
    }());
    return completer.future;
  }
}
