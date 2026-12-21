import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/auth/token_store.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/dio_provider.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

void main() {
  late MemoryTokenStore store;
  late FakeAdapter adapter;
  late ProviderContainer c;
  late Dio dio;

  /// Sobe a sessão com login (access `old`, refresh `r1`) e devolve o Dio do app.
  Future<void> signIn() async {
    await c.read(sessionProvider.notifier).login('garcom@comandai.dev', 'x');
    expect(c.read(sessionProvider), isA<SignedIn>());
  }

  setUp(() {
    store = MemoryTokenStore();
    adapter = FakeAdapter((o) => const FakeReply(500));
    final authDio = Dio(BaseOptions(baseUrl: 'http://api'))
      ..httpClientAdapter = adapter;
    c = ProviderContainer(overrides: [
      tokenStoreProvider.overrideWithValue(store),
      authDioProvider.overrideWithValue(authDio),
    ]);
    dio = c.read(dioProvider)..httpClientAdapter = adapter;
  });

  tearDown(() => c.dispose());

  test('várias 401 ao mesmo tempo fazem um único refresh e repetem com o token novo',
      () async {
    var access = 'old';
    adapter.handler = (o) async {
      switch (o.path) {
        case '/auth/login':
          return FakeReply(200, loginJson('old', 'r1'));
        case '/auth/refresh':
          expect((o.data as String), contains('r1'));
          await Future<void>.delayed(const Duration(milliseconds: 30));
          access = 'new';
          return FakeReply(200, tokenJson('new', 'r2'));
        default:
          return o.headers['Authorization'] == 'Bearer $access' && access == 'new'
              ? const FakeReply(200, {'ok': true})
              : FakeReply(401, errorJson(401, 'UNAUTHORIZED'));
      }
    };
    await signIn();

    final results = await Future.wait([
      dio.get<dynamic>('/tabs'),
      dio.get<dynamic>('/dining-tables'),
      dio.get<dynamic>('/restaurant'),
    ]);

    expect(results.map((r) => r.statusCode), [200, 200, 200]);
    expect(adapter.count('POST', '/auth/refresh'), 1);
    expect(store.refresh, 'r2');
    final retried = adapter.requests
        .where((r) => r.extra['retried'] == true)
        .map((r) => r.headers['Authorization'])
        .toList();
    expect(retried, ['Bearer new', 'Bearer new', 'Bearer new']);
  });

  test('refresh com 401 encerra a sessão com aviso e apaga o refresh token',
      () async {
    adapter.handler = (o) => switch (o.path) {
          '/auth/login' => FakeReply(200, loginJson('old', 'r1')),
          '/auth/refresh' => FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
          _ => FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
        };
    await signIn();

    final error = await dio
        .get<dynamic>('/tabs')
        .then<Object?>((_) => null, onError: (Object e) => e);

    expect(toApiFailure(error!), isA<UnauthenticatedFailure>());
    expect(c.read(sessionProvider),
        const SignedOut('Sua sessão terminou. Entre de novo.'));
    expect(store.refresh, isNull);
    expect(adapter.count('GET', '/tabs'), 1);
  });

  test('refresh sem rede mantém a sessão e falha a requisição como NetworkFailure',
      () async {
    adapter.handler = (o) => switch (o.path) {
          '/auth/login' => FakeReply(200, loginJson('old', 'r1')),
          '/auth/refresh' => throw StateError('sem rede'),
          _ => FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
        };
    await signIn();

    final error = await dio
        .get<dynamic>('/tabs')
        .then<Object?>((_) => null, onError: (Object e) => e);

    expect(toApiFailure(error!), isA<NetworkFailure>());
    expect(c.read(sessionProvider), isA<SignedIn>());
    expect(store.refresh, 'r1');
  });

  test('401 em /auth/login não dispara refresh', () async {
    adapter.handler = (o) => FakeReply(401, errorJson(401, 'UNAUTHORIZED'));

    await expectLater(
      dio.post<dynamic>('/auth/login', data: {'email': 'a', 'password': 'b'}),
      throwsA(isA<DioException>()),
    );
    expect(adapter.count('POST', '/auth/refresh'), 0);
  });

  test('requisição repetida que recebe 401 de novo não entra em laço', () async {
    adapter.handler = (o) => switch (o.path) {
          '/auth/login' => FakeReply(200, loginJson('old', 'r1')),
          '/auth/refresh' => FakeReply(200, tokenJson('new', 'r2')),
          _ => FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
        };
    await signIn();

    await expectLater(dio.get<dynamic>('/tabs'), throwsA(isA<DioException>()));
    expect(adapter.count('POST', '/auth/refresh'), 1);
    expect(adapter.count('GET', '/tabs'), 2);
  });

  test('requisições levam o Bearer do access token em memória', () async {
    adapter.handler = (o) => o.path == '/auth/login'
        ? FakeReply(200, loginJson('old', 'r1'))
        : const FakeReply(200, {'ok': true});
    await signIn();

    await dio.get<dynamic>('/tabs');
    expect(adapter.requests.last.headers['Authorization'], 'Bearer old');
    // o refresh nunca vai para o storage como access token
    expect(c.read(authRepositoryProvider).accessToken, 'old');
  });
}
