import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/floor/dining_tables_repository.dart';
import 'package:comandai_mobile/floor/restaurant_provider.dart';
import 'package:comandai_mobile/tabs/item_cancel_policy.dart';
import 'package:comandai_mobile/tabs/open_tabs_screen.dart';
import 'package:comandai_mobile/tabs/tab_screen.dart';
import 'package:comandai_mobile/tabs/tabs_repository.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

class MockTables extends Mock implements DiningTablesRepository {}

class MockTabs extends Mock implements TabsRepository {}

class FakeOpenTabRequest extends Fake implements OpenTabRequest {}

class FakeTabPatch extends Fake implements TabPatch {}

/// Sessão fixa: o papel decide o que a comanda oferece (D2, D31).
class FakeSession extends SessionNotifier {
  FakeSession(this.initial);
  final SessionState initial;

  @override
  SessionState build() => initial;
}

AuthUser fakeUser(AuthUserRole role) => AuthUser(
  id: '01a2329a-dee1-7609-aebd-71cb3afdd750',
  restaurantId: '01930000-0000-7000-8000-000000000001',
  name: 'Garçom Exemplo',
  email: 'garcom@comandai.dev',
  role: role,
);

Map<String, Object?> fixtureJson(String name) =>
    jsonDecode(File('test/fixtures/api/$name.json').readAsStringSync())
        as Map<String, Object?>;

TabDetail tabFixture(String name) => TabDetail.fromJson(fixtureJson(name));

List<DiningTableStatus> tableFixtures() =>
    (jsonDecode(File('test/fixtures/api/dining_tables.json').readAsStringSync())
            as List)
        .map((e) => DiningTableStatus.fromJson(e as Map<String, Object?>))
        .toList();

final v7 = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
);

/// App mínimo com rotas `/tabs`, `/tabs/:id` e `/tabs/:id/order` (falsa),
/// logado com [role] e, se dado, com o relógio parado em [now].
Future<GoRouter> pumpTabApp(
  WidgetTester tester, {
  required MockTabs tabs,
  required MockTables tables,
  String initial = '/tabs',
  AuthUserRole role = AuthUserRole.employee,
  DateTime? now,
}) async {
  final router = GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(
        path: '/tabs',
        builder: (_, s) => OpenTabsScreen(
          diningTableId: s.uri.queryParameters['diningTableId'],
        ),
        routes: [
          GoRoute(
            path: ':id',
            builder: (_, s) => TabScreen(tabId: s.pathParameters['id']!),
            routes: [
              GoRoute(
                path: 'order',
                builder: (ctx, _) => Scaffold(
                  body: TextButton(
                    onPressed: () => ctx.pop(),
                    child: const Text('voltar do pedido'),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    ],
  );
  await tester.pumpWidget(
    ProviderScope(
      retry: null,
      overrides: [
        diningTablesRepositoryProvider.overrideWithValue(tables),
        tabsRepositoryProvider.overrideWithValue(tabs),
        sessionProvider.overrideWith(
          () => FakeSession(SignedIn(fakeUser(role))),
        ),
        if (now != null) clockProvider.overrideWithValue(() => now),
        restaurantProvider.overrideWith(
          (ref) => Restaurant.fromJson(fixtureJson('restaurant')),
        ),
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
  await tester.pumpAndSettle();
  return router;
}
