import 'dart:async';

import 'package:comandai_mobile/app.dart';
import 'package:comandai_mobile/auth/login_screen.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/auth/splash_screen.dart';
import 'package:comandai_mobile/auth/token_store.dart';
import 'package:comandai_mobile/floor/floor_screen.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../support/fakes.dart';

void main() {
  late MemoryTokenStore store;
  late FakeAdapter adapter;

  Future<void> pumpApp(WidgetTester tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [
        tokenStoreProvider.overrideWithValue(store),
        authDioProvider.overrideWithValue(
          Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = adapter,
        ),
      ],
      child: const ComandaiApp(),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> fillAndSubmit(WidgetTester tester) async {
    await tester.enterText(
        find.byKey(LoginScreen.emailKey), 'garcom@comandai.dev');
    await tester.enterText(find.byKey(LoginScreen.passwordKey), 'comandai123');
    await tester.tap(find.byKey(LoginScreen.submitKey));
  }

  FilledButton submitButton(WidgetTester tester) =>
      tester.widget<FilledButton>(find.byKey(LoginScreen.submitKey));

  setUp(() {
    store = MemoryTokenStore();
    adapter = FakeAdapter((o) => const FakeReply(500));
  });

  testWidgets('sem sessão salva abre o login', (tester) async {
    await pumpApp(tester);

    expect(find.byType(LoginScreen), findsOneWidget);
  });

  testWidgets('credencial errada (401) mostra "E-mail ou senha incorretos."',
      (tester) async {
    adapter.handler = (o) => FakeReply(401, errorJson(401, 'UNAUTHORIZED'));
    await pumpApp(tester);

    await fillAndSubmit(tester);
    await tester.pumpAndSettle();

    expect(find.text('E-mail ou senha incorretos.'), findsOneWidget);
    expect(find.byType(LoginScreen), findsOneWidget);
  });

  testWidgets('TOO_MANY_REQUESTS mostra a mensagem da A.3', (tester) async {
    adapter.handler = (o) => FakeReply(429, errorJson(429, 'TOO_MANY_REQUESTS'));
    await pumpApp(tester);

    await fillAndSubmit(tester);
    await tester.pumpAndSettle();

    expect(find.text('Muitas tentativas. Aguarde um minuto.'), findsOneWidget);
  });

  testWidgets('o botão fica desabilitado enquanto envia', (tester) async {
    final reply = Completer<FakeReply>();
    adapter.handler = (o) => reply.future;
    await pumpApp(tester);

    await fillAndSubmit(tester);
    await tester.pump();
    await tester.pump();

    expect(submitButton(tester).onPressed, isNull);
    await tester.tap(find.byKey(LoginScreen.submitKey));
    await tester.pump();

    reply.complete(FakeReply(401, errorJson(401, 'UNAUTHORIZED')));
    await tester.pumpAndSettle();
    expect(submitButton(tester).onPressed, isNotNull);
    expect(adapter.count('POST', '/auth/login'), 1);
  });

  testWidgets('sucesso navega para /', (tester) async {
    adapter.handler = (o) => FakeReply(200, loginJson('a1', 'r1'));
    await pumpApp(tester);

    await fillAndSubmit(tester);
    await tester.pumpAndSettle();

    expect(find.byType(FloorScreen), findsOneWidget);
    expect(find.byType(LoginScreen), findsNothing);
  });

  testWidgets('aviso de sessão encerrada aparece no login', (tester) async {
    adapter.handler = (o) => switch (o.path) {
          '/auth/login' => FakeReply(200, loginJson('a1', 'r1')),
          _ => FakeReply(401, errorJson(401, 'UNAUTHORIZED')),
        };
    await pumpApp(tester);
    await fillAndSubmit(tester);
    await tester.pumpAndSettle();
    expect(find.byType(FloorScreen), findsOneWidget);

    final container =
        ProviderScope.containerOf(tester.element(find.byType(FloorScreen)));
    await container.read(sessionProvider.notifier).expire();
    await tester.pumpAndSettle();

    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.text('Sua sessão terminou. Entre de novo.'), findsOneWidget);
  });

  testWidgets('Sair volta ao login mesmo sem rede', (tester) async {
    adapter.handler = (o) => o.path == '/auth/login'
        ? FakeReply(200, loginJson('a1', 'r1'))
        : throw StateError('sem rede');
    await pumpApp(tester);
    await fillAndSubmit(tester);
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Sair'));
    await tester.pumpAndSettle();

    expect(find.byType(LoginScreen), findsOneWidget);
    expect(store.refresh, isNull);
    expect(adapter.count('POST', '/auth/logout'), 1);
  });

  testWidgets('abrir sem rede mostra o aviso e "Tentar de novo" restaura',
      (tester) async {
    store.refresh = 'r1';
    adapter.handler = (o) => throw StateError('sem rede');
    await pumpApp(tester);

    expect(find.byType(SplashScreen), findsOneWidget);
    expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
    expect(find.byType(LoginScreen), findsNothing);

    adapter.handler = (o) => switch (o.path) {
          '/auth/refresh' => FakeReply(200, tokenJson('a1', 'r2')),
          _ => FakeReply(200, userJson()),
        };
    await tester.tap(find.text('Tentar de novo'));
    await tester.pumpAndSettle();

    expect(find.byType(FloorScreen), findsOneWidget);
    expect(store.refresh, 'r2');
  });
}
