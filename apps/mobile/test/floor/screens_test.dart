import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/money.dart';
import 'package:comandai_mobile/floor/dining_tables_repository.dart';
import 'package:comandai_mobile/floor/floor_screen.dart';
import 'package:comandai_mobile/floor/restaurant_provider.dart';
import 'package:comandai_mobile/router.dart';
import 'package:comandai_mobile/tabs/open_tabs_screen.dart';
import 'package:comandai_mobile/tabs/tabs_repository.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

class MockTables extends Mock implements DiningTablesRepository {}

class MockTabs extends Mock implements TabsRepository {}

Object fixture(String name) =>
    jsonDecode(File('test/fixtures/api/$name.json').readAsStringSync())
        as Object;

void main() {
  late MockTables tables;
  late MockTabs tabs;
  late GoRouter router;

  final tableList = (fixture('dining_tables') as List)
      .map((e) => DiningTableStatus.fromJson(e as Map<String, Object?>))
      .toList();
  final tabList = (((fixture('tabs_open') as Map)['items']) as List)
      .map((e) => TabSummary.fromJson(e as Map<String, Object?>))
      .toList();

  setUp(() {
    tables = MockTables();
    tabs = MockTabs();
    when(() => tables.list()).thenAnswer((_) async => tableList);
    when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
        .thenAnswer((_) async => tabList);
  });

  Future<void> pumpApp(WidgetTester tester, {String initial = '/'}) async {
    router = GoRouter(
      initialLocation: initial,
      routes: [
        GoRoute(path: '/', builder: (_, _) => const FloorScreen()),
        GoRoute(
          path: '/tabs',
          builder: (_, s) => OpenTabsScreen(
            diningTableId: s.uri.queryParameters['diningTableId'],
          ),
          routes: [
            GoRoute(
              path: ':id',
              builder: (_, s) => Text('comanda ${s.pathParameters['id']}'),
            ),
          ],
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          diningTablesRepositoryProvider.overrideWithValue(tables),
          tabsRepositoryProvider.overrideWithValue(tabs),
          restaurantProvider.overrideWith(
            (ref) => Restaurant.fromJson(
              fixture('restaurant') as Map<String, Object?>,
            ),
          ),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
  }

  group('Salão', () {
    testWidgets('lista as mesas por número, com Livre ou resumo', (
      tester,
    ) async {
      await pumpApp(tester);
      expect(find.text('Mesa 1'), findsOneWidget);
      final since = DateFormat('HH:mm')
          .format(tableList.first.openSince!.toLocal());
      expect(
        find.text('1 comanda · ${formatCents(8300)} · desde $since'),
        findsOneWidget,
      );
      expect(find.text('Livre'), findsWidgets);
      final y1 = tester.getTopLeft(find.text('Mesa 1')).dy;
      final y2 = tester.getTopLeft(find.text('Mesa 2')).dy;
      expect(y1, lessThan(y2));
    });

    testWidgets('plural: "2 comandas"', (tester) async {
      when(() => tables.list()).thenAnswer(
        (_) async => [
          DiningTableStatus.fromJson({
            ...(fixture('dining_tables') as List).first as Map<String, Object?>,
            'openTabCount': 2,
          }),
        ],
      );
      await pumpApp(tester);
      expect(
        find.textContaining('2 comandas · ${formatCents(8300)}'),
        findsOneWidget,
      );
    });

    testWidgets('tocar numa mesa abre as comandas filtradas por ela', (
      tester,
    ) async {
      await pumpApp(tester);
      await tester.tap(find.text('Mesa 1'));
      await tester.pumpAndSettle();
      expect(find.byType(OpenTabsScreen), findsOneWidget);
      expect(
        router.state.uri.queryParameters['diningTableId'],
        tableList.first.id,
      );
      verify(() => tabs.listOpen(diningTableId: tableList.first.id)).called(1);
    });

    testWidgets('puxar para atualizar chama a API de novo', (tester) async {
      await pumpApp(tester);
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      verify(() => tables.list()).called(2);
    });

    testWidgets('erro de rede mostra a mensagem e Tentar de novo', (
      tester,
    ) async {
      var fail = true;
      when(() => tables.list()).thenAnswer((_) async {
        if (fail) throw const NetworkFailure();
        return tableList;
      });
      await pumpApp(tester);
      expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
      fail = false;
      await tester.tap(find.text('Tentar de novo'));
      await tester.pumpAndSettle();
      expect(find.text('Mesa 1'), findsOneWidget);
    });

    testWidgets('puxar para atualizar sem rede não gera erro não tratado', (
      tester,
    ) async {
      await pumpApp(tester);
      when(() => tables.list()).thenThrow(const NetworkFailure());
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('Mesa 1'), findsOneWidget);
    });

    testWidgets(
      'puxar para atualizar no estado de erro não gera erro não tratado',
      (tester) async {
        when(() => tables.list()).thenThrow(const NetworkFailure());
        await pumpApp(tester);
        await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
      },
    );

    testWidgets('a cada 15 s consulta de novo', (tester) async {
      await pumpApp(tester);
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      verify(() => tables.list()).called(2);
    });

    testWidgets('a aba Comandas leva às comandas abertas', (tester) async {
      await pumpApp(tester);
      await tester.tap(find.text('Comandas'));
      await tester.pumpAndSettle();
      expect(find.byType(OpenTabsScreen), findsOneWidget);
      expect(router.state.uri.path, Routes.tabs);
    });
  });

  group('Comandas abertas', () {
    testWidgets('lista por número, com mesa, cliente, itens e total', (
      tester,
    ) async {
      await pumpApp(tester, initial: '/tabs');
      expect(find.text('Comanda 1'), findsOneWidget);
      expect(find.textContaining('Mesa 1'), findsOneWidget);
      expect(find.textContaining('3 itens'), findsOneWidget);
      expect(find.text(formatCents(9130)), findsOneWidget);
      expect(find.text('Comanda 50'), findsOneWidget);
      expect(find.textContaining('Balcão'), findsOneWidget);
      expect(find.textContaining('Sem mesa'), findsOneWidget);
      expect(find.textContaining('0 itens'), findsOneWidget);
    });

    testWidgets('lista vazia mostra "Nenhuma comanda aberta"', (tester) async {
      when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .thenAnswer((_) async => []);
      await pumpApp(tester, initial: '/tabs');
      expect(find.text('Nenhuma comanda aberta'), findsOneWidget);
    });

    testWidgets('tocar numa comanda abre a comanda', (tester) async {
      await pumpApp(tester, initial: '/tabs');
      await tester.tap(find.text('Comanda 1'));
      await tester.pumpAndSettle();
      expect(find.text('comanda ${tabList.first.id}'), findsOneWidget);
    });

    testWidgets('puxar para atualizar chama a API de novo', (tester) async {
      await pumpApp(tester, initial: '/tabs');
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      verify(() => tabs.listOpen(diningTableId: null)).called(2);
    });

    testWidgets('puxar para atualizar também funciona com a lista vazia', (
      tester,
    ) async {
      when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .thenAnswer((_) async => []);
      await pumpApp(tester, initial: '/tabs');
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      verify(() => tabs.listOpen(diningTableId: null)).called(2);
    });

    testWidgets('erro de rede mostra a mensagem e Tentar de novo', (
      tester,
    ) async {
      when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .thenThrow(const NetworkFailure());
      await pumpApp(tester, initial: '/tabs');
      expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
      expect(find.text('Tentar de novo'), findsOneWidget);
    });

    testWidgets('puxar para atualizar sem rede não gera erro não tratado', (
      tester,
    ) async {
      await pumpApp(tester, initial: '/tabs');
      when(() => tabs.listOpen(diningTableId: null))
          .thenThrow(const NetworkFailure());
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('Comanda 1'), findsOneWidget);
    });

    testWidgets(
      'puxar para atualizar no estado de erro não gera erro não tratado',
      (tester) async {
        when(() => tabs.listOpen(diningTableId: null))
            .thenThrow(const NetworkFailure());
        await pumpApp(tester, initial: '/tabs');
        await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
      },
    );

    testWidgets('a cada 15 s consulta de novo, e para ao sair da rota', (
      tester,
    ) async {
      await pumpApp(tester, initial: '/tabs');
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      verify(() => tabs.listOpen(diningTableId: null)).called(2);

      clearInteractions(tabs);
      router.push('/tabs/x');
      await tester.pumpAndSettle();
      await tester.pump(const Duration(minutes: 1));
      verifyNever(() => tabs.listOpen(diningTableId: null));
    });

    testWidgets('filtrada por mesa passa o diningTableId e deixa limpar', (
      tester,
    ) async {
      await pumpApp(tester, initial: '/tabs?diningTableId=mesa-1');
      verify(() => tabs.listOpen(diningTableId: 'mesa-1')).called(1);
      await tester.tap(find.byTooltip('Ver todas as comandas'));
      await tester.pumpAndSettle();
      verify(() => tabs.listOpen(diningTableId: null)).called(1);
    });
  });
}
