import 'dart:async';
import 'dart:convert';

import 'package:comandai_mobile/auth/token_store.dart';
import 'package:dio/dio.dart';

/// Guarda o refresh token em memória (substitui o `SecureTokenStore` nos testes).
class MemoryTokenStore implements TokenStore {
  MemoryTokenStore([this.refresh]);

  String? refresh;

  @override
  Future<String?> readRefresh() async => refresh;

  @override
  Future<void> writeRefresh(String? token) async => refresh = token;
}

/// Storage que falha ao apagar (ex.: PlatformException do Keystore).
class BrokenDeleteTokenStore extends MemoryTokenStore {
  @override
  Future<void> writeRefresh(String? token) async {
    if (token == null) throw StateError('keystore indisponível');
    refresh = token;
  }
}

/// Resposta falsa: status + corpo JSON (+ cabeçalhos extras, ex.: `etag`).
class FakeReply {
  const FakeReply(this.status, [this.body, this.headers = const {}]);
  final int status;
  final Object? body;
  final Map<String, String> headers;
}

typedef FakeHandler = FutureOr<FakeReply> Function(RequestOptions options);

/// Adapter HTTP falso. Lança [DioException] de conexão quando o handler
/// lança, para simular falta de rede.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);

  FakeHandler handler;
  final requests = <RequestOptions>[];

  int count(String method, String path) =>
      requests.where((r) => r.method == method && r.path == path).length;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    await Future<void>.delayed(Duration.zero);
    final FakeReply reply;
    try {
      reply = await handler(options);
    } catch (_) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'sem rede (teste)',
      );
    }
    return ResponseBody.fromString(
      reply.body == null ? '' : jsonEncode(reply.body),
      reply.status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
        for (final h in reply.headers.entries) h.key: [h.value],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

Map<String, Object?> userJson({String role = 'EMPLOYEE'}) => {
      'id': '019b0000-0000-7000-8000-000000000001',
      'restaurantId': '019b0000-0000-7000-8000-000000000002',
      'name': 'Garçom',
      'email': 'garcom@comandai.dev',
      'role': role,
    };

Map<String, Object?> tokenJson(String access, String refresh) => {
      'accessToken': access,
      'refreshToken': refresh,
      'tokenType': 'Bearer',
      'expiresIn': 900,
    };

Map<String, Object?> loginJson(String access, String refresh,
        {String role = 'EMPLOYEE'}) =>
    {...tokenJson(access, refresh), 'user': userJson(role: role)};

Map<String, Object?> errorJson(int status, String code) => {
      'statusCode': status,
      'code': code,
      'message': 'erro',
    };
