import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/auth/token_store.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

void main() {
  late MemoryTokenStore store;
  late FakeAdapter adapter;
  late ProviderContainer c;

  setUp(() {
    store = MemoryTokenStore();
    adapter = FakeAdapter((o) => const FakeReply(500));
    c = ProviderContainer(overrides: [
      tokenStoreProvider.overrideWithValue(store),
      authDioProvider.overrideWithValue(
        Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = adapter,
      ),
    ]);
  });

  tearDown(() => c.dispose());

  SessionNotifier session() => c.read(sessionProvider.notifier);

  group('restore', () {
    test('com refresh salvo chama /auth/refresh e depois /auth/me e fica SignedIn',
        () async {
      store.refresh = 'r1';
      adapter.handler = (o) => switch (o.path) {
            '/auth/refresh' => FakeReply(200, tokenJson('a1', 'r2')),
            '/auth/me' => o.headers['Authorization'] == 'Bearer a1'
                ? FakeReply(200, userJson(role: 'ADMIN'))
                : FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
            _ => const FakeReply(404),
          };

      expect(c.read(sessionProvider), const Unknown());
      await session().restore();

      expect(adapter.requests.map((r) => r.path), ['/auth/refresh', '/auth/me']);
      final state = c.read(sessionProvider) as SignedIn;
      expect(state.me.role, AuthUserRole.admin);
      expect(state.isAdmin, isTrue);
      expect(store.refresh, 'r2');
    });

    test('sem refresh salvo fica SignedOut(null) sem chamar a rede', () async {
      await session().restore();

      expect(c.read(sessionProvider), const SignedOut());
      expect(adapter.requests, isEmpty);
    });

    test('refresh recusado (401) apaga o token e vai ao login com aviso',
        () async {
      store.refresh = 'r1';
      adapter.handler = (o) => FakeReply(401, errorJson(401, 'UNAUTHORIZED'));

      await session().restore();

      expect(c.read(sessionProvider),
          const SignedOut('Sua sessão terminou. Entre de novo.'));
      expect(store.refresh, isNull);
    });

    test('sem rede fica Offline, mantém o refresh token e o retry restaura',
        () async {
      store.refresh = 'r1';
      adapter.handler = (o) => throw StateError('sem rede');

      await session().restore();

      expect(c.read(sessionProvider),
          const Offline('Sem conexão. Tente de novo.'));
      expect(store.refresh, 'r1');

      adapter.handler = (o) => switch (o.path) {
            '/auth/refresh' => FakeReply(200, tokenJson('a1', 'r2')),
            _ => FakeReply(200, userJson()),
          };
      await session().restore();
      expect(c.read(sessionProvider), isA<SignedIn>());
    });

    test('500 no refresh fica Offline e mantém o refresh token', () async {
      store.refresh = 'r1';
      adapter.handler = (o) => FakeReply(500, errorJson(500, 'INTERNAL'));

      await session().restore();

      expect(c.read(sessionProvider), isA<Offline>());
      expect(store.refresh, 'r1');
    });
  });

  group('login', () {
    test('guarda só o refresh token e fica SignedIn', () async {
      adapter.handler = (o) => FakeReply(200, loginJson('a1', 'r1'));

      await session().login('garcom@comandai.dev', 'comandai123');

      expect(c.read(sessionProvider), isA<SignedIn>());
      expect(store.refresh, 'r1');
      expect(session().accessToken, 'a1');
    });

    test('401 vira ApiError e a sessão continua SignedOut', () async {
      await session().restore();
      adapter.handler = (o) => FakeReply(401, errorJson(401, 'UNAUTHORIZED'));

      await expectLater(session().login('a@b.c', 'x'),
          throwsA(isA<ApiError>().having((e) => e.status, 'status', 401)));
      expect(c.read(sessionProvider), const SignedOut());
      expect(store.refresh, isNull);
    });
  });

  group('logout', () {
    test('chama /auth/logout, apaga o token e volta ao login', () async {
      adapter.handler = (o) => switch (o.path) {
            '/auth/login' => FakeReply(200, loginJson('a1', 'r1')),
            '/auth/logout' => const FakeReply(204),
            _ => const FakeReply(404),
          };
      await session().login('a@b.c', 'x');

      await session().logout();

      expect(adapter.count('POST', '/auth/logout'), 1);
      expect(adapter.requests.last.data as String, contains('r1'));
      expect(store.refresh, isNull);
      expect(session().accessToken, isNull);
      expect(c.read(sessionProvider), const SignedOut());
    });

    test('volta ao login mesmo se a rede falhar', () async {
      adapter.handler = (o) => o.path == '/auth/login'
          ? FakeReply(200, loginJson('a1', 'r1'))
          : throw StateError('sem rede');
      await session().login('a@b.c', 'x');

      await session().logout();

      expect(adapter.count('POST', '/auth/logout'), 1);
      expect(store.refresh, isNull);
      expect(c.read(sessionProvider), const SignedOut());
    });
  });
}
