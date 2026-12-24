import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/core/dio_provider.dart';
import 'package:comandai_mobile/floor/restaurant_provider.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

class FakeSession extends SessionNotifier {
  FakeSession(this.initial);
  final SessionState initial;

  @override
  SessionState build() => initial;

  void set(SessionState s) => state = s;
}

AuthUser user(String id) => AuthUser(
  id: id,
  restaurantId: 'r',
  name: 'G',
  email: 'g@x.y',
  role: AuthUserRole.employee,
);

void main() {
  final body = jsonDecode(
    File('test/fixtures/api/restaurant.json').readAsStringSync(),
  );
  late FakeAdapter adapter;
  late FakeSession session;
  late ProviderContainer container;

  setUp(() {
    adapter = FakeAdapter((_) => FakeReply(200, body));
    session = FakeSession(SignedIn(user('u1')));
    container = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        sessionProvider.overrideWith(() => session),
        dioProvider.overrideWithValue(
          Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = adapter,
        ),
      ],
    );
    addTearDown(container.dispose);
  });

  test('depois de um erro, uma leitura nova tenta de novo', () async {
    adapter.handler = (_) => throw Exception('off');
    final sub = container.listen(restaurantProvider, (_, _) {});
    await expectLater(
      container.read(restaurantProvider.future),
      throwsA(anything),
    );
    sub.close();
    await Future<void>.delayed(Duration.zero);

    adapter.handler = (_) => FakeReply(200, body);
    final r = await container.read(restaurantProvider.future);
    expect(r.name, 'Restaurante Exemplo');
    expect(adapter.count('GET', '/restaurant'), 2);
  });

  test('ao trocar o usuário logado, busca de novo', () async {
    final sub = container.listen(restaurantProvider, (_, _) {});
    await container.read(restaurantProvider.future);
    expect(adapter.count('GET', '/restaurant'), 1);

    session.set(const SignedOut());
    session.set(SignedIn(user('u2')));
    await container.read(restaurantProvider.future);
    expect(adapter.count('GET', '/restaurant'), 2);
    sub.close();
  });
}
