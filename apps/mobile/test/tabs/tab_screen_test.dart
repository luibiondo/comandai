import 'dart:async';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/money.dart';
import 'package:comandai_mobile/tabs/tabs_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import 'tab_test_app.dart';

void main() {
  late MockTabs tabs;
  late MockTables tables;
  final tableList = tableFixtures();
  final withItems = tabFixture('tab_open_with_items');

  setUpAll(() {
    registerFallbackValue(FakeOpenTabRequest());
    registerFallbackValue(FakeTabPatch());
  });

  setUp(() {
    tabs = MockTabs();
    tables = MockTables();
    when(() => tables.list()).thenAnswer((_) async => tableList);
    when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
        .thenAnswer((_) async => []);
    when(() => tabs.get(any())).thenAnswer((_) async => withItems);
  });

  Future<void> pumpTab(WidgetTester tester, [TabDetail? tab]) async {
    if (tab != null) when(() => tabs.get(any())).thenAnswer((_) async => tab);
    await pumpTabApp(
      tester,
      tabs: tabs,
      tables: tables,
      initial: '/tabs/${(tab ?? withItems).id}',
    );
  }

  testWidgets('itens em ordem de lançamento e pré-conta vinda de totals', (
    tester,
  ) async {
    await pumpTab(tester);
    expect(find.text('Comanda nº 1'), findsOneWidget);
    expect(find.textContaining('Mesa 1'), findsOneWidget);
    final ys = [
      for (final i in withItems.items)
        tester.getTopLeft(find.textContaining(i.productName)).dy,
    ];
    expect(ys, orderedEquals([...ys]..sort()));
    expect(find.text(formatCents(8300)), findsWidgets);
    expect(find.text('Subtotal'), findsOneWidget);
    expect(find.text('Taxa de serviço (10%)'), findsOneWidget);
    expect(find.text(formatCents(830)), findsOneWidget);
    expect(find.text('Total'), findsOneWidget);
    expect(find.text(formatCents(9130)), findsOneWidget);
    expect(find.text('Lançar itens'), findsOneWidget);
  });

  testWidgets('item cancelado fica riscado, com o motivo', (tester) async {
    await pumpTab(tester, tabFixture('tab_open_item_canceled'));
    final name = tester.widget<Text>(find.textContaining('Água sem gás'));
    expect(name.style?.decoration, TextDecoration.lineThrough);
    expect(find.textContaining('Cliente desistiu'), findsOneWidget);
  });

  testWidgets('comanda fechada mostra o status e nenhuma ação', (tester) async {
    await pumpTab(tester, tabFixture('tab_closed'));
    expect(find.text('Fechada'), findsOneWidget);
    expect(find.text('Lançar itens'), findsNothing);
    expect(find.byTooltip('Editar mesa e nome'), findsNothing);
  });

  testWidgets('Lançar itens abre o pedido e recarrega ao voltar', (
    tester,
  ) async {
    await pumpTab(tester);
    await tester.tap(find.text('Lançar itens'));
    await tester.pumpAndSettle();
    expect(find.text('voltar do pedido'), findsOneWidget);
    clearInteractions(tabs);
    await tester.tap(find.text('voltar do pedido'));
    await tester.pumpAndSettle();
    verify(() => tabs.get(withItems.id)).called(1);
  });

  testWidgets('trocar mesa e nome faz PATCH só dos campos alterados', (
    tester,
  ) async {
    final updated = TabDetail.fromJson({
      ...fixtureJson('tab_open_with_items'),
      'diningTable': {'id': tableList[1].id, 'number': 2},
      'customerName': 'Ana',
    });
    when(() => tabs.update(any(), any())).thenAnswer((_) async => updated);
    // A lista de comandas fica viva embaixo da comanda.
    final router = await pumpTabApp(tester, tabs: tabs, tables: tables);
    router.push('/tabs/${withItems.id}');
    await tester.pumpAndSettle();
    clearInteractions(tabs);
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('edit-tab-table')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mesa 2').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('edit-tab-name')), 'Ana');
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pumpAndSettle();

    final c = verify(() => tabs.update(withItems.id, captureAny()));
    expect((c.captured.single as TabPatch).toJson(), {
      'diningTableId': tableList[1].id,
      'customerName': 'Ana',
    });
    expect(find.textContaining('Mesa 2'), findsOneWidget);
    expect(find.textContaining('Ana'), findsOneWidget);
    // Riverpod pausa a lista coberta; ela recarrega quando a comanda sai.
    router.pop();
    await tester.pumpAndSettle();
    verify(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
        .called(1);
  });

  testWidgets('sem alteração não chama a API; limpar o nome manda null', (
    tester,
  ) async {
    final named = TabDetail.fromJson({
      ...fixtureJson('tab_open_with_items'),
      'customerName': 'Ana',
    });
    when(() => tabs.update(any(), any())).thenAnswer((_) async => withItems);
    await pumpTab(tester, named);
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pumpAndSettle();
    verifyNever(() => tabs.update(any(), any()));

    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('edit-tab-name')), '');
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pumpAndSettle();
    final c = verify(() => tabs.update(named.id, captureAny()));
    expect((c.captured.single as TabPatch).toJson(), {'customerName': null});
  });

  testWidgets('TAB_NOT_OPEN no PATCH mostra a mensagem e recarrega', (
    tester,
  ) async {
    when(() => tabs.update(any(), any()))
        .thenThrow(const ApiError(409, ApiErrorCode.tabNotOpen, 'x', []));
    await pumpTab(tester);
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('edit-tab-name')), 'Ana');
    clearInteractions(tabs);
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pumpAndSettle();
    expect(find.text('Esta comanda não está mais aberta.'), findsOneWidget);
    expect(find.byKey(const Key('edit-tab-name')), findsNothing);
    verify(() => tabs.get(withItems.id)).called(1);
  });

  testWidgets('TAB_NOT_FOUND no PATCH fecha a folha e volta para a lista', (
    tester,
  ) async {
    when(() => tabs.update(any(), any()))
        .thenThrow(const ApiError(404, ApiErrorCode.tabNotFound, 'x', []));
    final router = await pumpTabApp(tester, tabs: tabs, tables: tables);
    router.push('/tabs/${withItems.id}');
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('edit-tab-name')), 'Ana');
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('edit-tab-name')), findsNothing);
    expect(
      find.text('Não encontrado. A lista foi atualizada.'),
      findsOneWidget,
    );
    expect(router.state.uri.path, '/tabs');
  });

  testWidgets(
    'DINING_TABLE_NOT_FOUND volta à mesa original e o reenvio não manda a '
    'mesa desativada',
    (tester) async {
      var first = true;
      when(() => tabs.update(any(), any())).thenAnswer((_) async {
        if (first) {
          first = false;
          throw const ApiError(404, ApiErrorCode.diningTableNotFound, 'x', []);
        }
        return withItems;
      });
      await pumpTab(tester);
      await tester.tap(find.byTooltip('Editar mesa e nome'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('edit-tab-table')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mesa 2').last);
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('edit-tab-name')), 'Ana');
      when(() => tables.list())
          .thenAnswer((_) async => [tableList[0], ...tableList.skip(2)]);
      await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
      await tester.pumpAndSettle();
      expect(find.text('Mesa não encontrada ou desativada.'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(const Key('edit-tab-table')),
          matching: find.text('Mesa 1'),
        ),
        findsOneWidget,
      );

      await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
      await tester.pumpAndSettle();
      final c = verify(() => tabs.update(withItems.id, captureAny()));
      expect((c.captured.last as TabPatch).toJson(), {'customerName': 'Ana'});
      expect(find.byKey(const Key('edit-tab-name')), findsNothing);
    },
  );

  testWidgets('nome do cliente limitado a 80 caracteres', (tester) async {
    await pumpTab(tester);
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    final field = tester.widget<TextField>(
      find.byKey(const Key('edit-tab-name')),
    );
    expect(field.maxLength, 80);
  });

  testWidgets('erro de carregamento mostra Tentar de novo', (tester) async {
    when(() => tabs.get(any())).thenThrow(const NetworkFailure());
    await pumpTabApp(
      tester,
      tabs: tabs,
      tables: tables,
      initial: '/tabs/${withItems.id}',
    );
    expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
    expect(find.text('Tentar de novo'), findsOneWidget);
  });

  testWidgets('durante o PATCH a folha não fecha; a comanda atualiza no fim', (
    tester,
  ) async {
    final pending = Completer<TabDetail>();
    final updated = TabDetail.fromJson({
      ...fixtureJson('tab_open_with_items'),
      'customerName': 'Ana',
    });
    when(() => tabs.update(any(), any())).thenAnswer((_) => pending.future);
    await pumpTab(tester);
    await tester.tap(find.byTooltip('Editar mesa e nome'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('edit-tab-name')), 'Ana');
    await tester.tap(find.widgetWithText(FilledButton, 'Salvar'));
    await tester.pump();

    await tester.tapAt(const Offset(10, 10));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.byKey(const Key('edit-tab-name')), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.byKey(const Key('edit-tab-name')), findsOneWidget);

    pending.complete(updated);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('edit-tab-name')), findsNothing);
    expect(find.textContaining('Ana'), findsOneWidget);
  });
}
