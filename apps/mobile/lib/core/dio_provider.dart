import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/session.dart';
import '../config.dart';
import 'auth_interceptor.dart';

/// Dio com a baseUrl e os timeouts da API, sem interceptors.
Dio createApiDio() => Dio(
      BaseOptions(
        baseUrl: apiBaseUrl,
        connectTimeout: const Duration(seconds: 10),
        sendTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 10),
      ),
    );

/// Dio só das rotas `/auth/*` (login, refresh, logout, me), sem o
/// [AuthInterceptor]: o refresh nunca passa por ele, então não há laço.
final authDioProvider = Provider<Dio>((ref) => createApiDio());

/// Dio do app: põe o Bearer e renova o access token quando vem 401.
/// Use este em todos os repositórios.
final dioProvider = Provider<Dio>((ref) {
  final dio = createApiDio();
  dio.interceptors.add(AuthInterceptor(dio, ref.read(sessionProvider.notifier)));
  return dio;
});
