import 'dart:async';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/money.dart';
import 'package:comandai_mobile/tabs/open_tabs_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import 'tab_test_app.dart';

ApiError apiError(int status, ApiErrorCode code) =>
    ApiError(status, code, 'x', const []);

void main() {
  late MockTabs tabs;
  late MockTables tables;
  final withItems = tabFixture('tab_open_with_items');
  final water = withItems.items.last; // o único lançado há pouco
  final closed = tabFixture('tab_closed');
  final canceledTab = tabFixture('tab_canceled');
  // Um minuto depois do último item: só ele está na janela do garçom.
  final now = water.createdAt.add(const Duration(minutes: 1));

  const notOpen = 'Esta comanda não está mais aberta.';
  final cancelItemButton = find.byTooltip('Cancelar item');
  final reasonField = find.byKey(const Key('cancel-reason'));
  final closeSheet = find.byKey(const Key('close-tab-sheet'));

  setUp(() {
    tabs = MockTabs();
    tables = MockTables();
    when(() => tables.list()).thenAnswer((_) async => tableFixtures());
    when(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
        .thenAnswer((_) async => []);
    when(() => tabs.get(any())).thenAnswer((_) async => withItems);
  });

  /// Lista de comandas embaixo e a comanda por cima (como no app).
  Future<void> pumpTab(
    WidgetTester tester, {
    AuthUserRole role = AuthUserRole.employee,
  }) async {
    final router = await pumpTabApp(
      tester,
      tabs: tabs,
      tables: tables,
      role: role,
      now: now,
    );
    router.push('/tabs/${withItems.id}');
    await tester.pumpAndSettle();
  }

  Future<void> confirmReason(WidgetTester tester, String reason) async {
    await tester.enterText(reasonField, reason);
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pumpAndSettle();
  }

  /// A comanda passou a mostrar [status], sem nenhuma ação.
  void expectNoActions(String status) {
    expect(find.text(status), findsOneWidget);
    expect(find.text('Lançar itens'), findsNothing);
    expect(find.text('Cancelar comanda'), findsNothing);
    expect(find.text('Fechar conta'), findsNothing);
    expect(find.byTooltip('Editar mesa e nome'), findsNothing);
    expect(cancelItemButton, findsNothing);
  }

  group('cancelar item', () {
    testWidgets('garçom só vê o botão nos itens dentro da janela', (
      tester,
    ) async {
      await pumpTab(tester);
      expect(cancelItemButton, findsOneWidget);
    });

    testWidgets('ADMIN vê o botão em todo item ativo', (tester) async {
      await pumpTab(tester, role: AuthUserRole.admin);
      expect(cancelItemButton, findsNWidgets(3));
    });

    testWidgets('com sucesso a tela mostra a resposta', (tester) async {
      final json = fixtureJson('tab_open_with_items');
      final items = [...(json['items'] as List).cast<Map<String, Object?>>()];
      items[2] = {
        ...items[2],
        'canceledAt': now.toIso8601String(),
        'canceledBy': {'id': fakeUser(AuthUserRole.employee).id, 'name': 'G'},
        'cancelReason': 'Cliente desistiu',
      };
      final after = TabDetail.fromJson({
        ...json,
        'items': items,
        'activeItemCount': 2,
        'totals': {
          'subtotalCents': 7800,
          'serviceFeeCents': 780,
          'totalCents': 8580,
        },
      });
      when(() => tabs.cancelItem(any(), any(), any()))
          .thenAnswer((_) async => after);
      await pumpTab(tester);
      clearInteractions(tabs);

      await tester.tap(cancelItemButton);
      await tester.pumpAndSettle();
      expect(find.text('Cancelar item'), findsOneWidget); // título
      await confirmReason(tester, '  Cliente desistiu ');

      verify(() => tabs.cancelItem(withItems.id, water.id, 'Cliente desistiu'))
          .called(1);
      verifyNever(() => tabs.get(any()));
      expect(find.textContaining('Cliente desistiu'), findsOneWidget);
      expect(find.text(formatCents(8580)), findsOneWidget);
      expect(cancelItemButton, findsNothing);
    });

    testWidgets('CANCEL_WINDOW_EXPIRED explica e recarrega (relógio errado)', (
      tester,
    ) async {
      when(() => tabs.cancelItem(any(), any(), any()))
          .thenThrow(apiError(403, ApiErrorCode.cancelWindowExpired));
      await pumpTab(tester);
      clearInteractions(tabs);
      await tester.tap(cancelItemButton);
      await tester.pumpAndSettle();
      await confirmReason(tester, 'Cliente desistiu');

      expect(
        find.text('Passaram 5 minutos: só o caixa pode cancelar este item.'),
        findsOneWidget,
      );
      expect(reasonField, findsNothing);
      verify(() => tabs.get(withItems.id)).called(1);
    });

    testWidgets('TAB_NOT_OPEN mostra a mensagem e a comanda recarregada', (
      tester,
    ) async {
      when(() => tabs.cancelItem(any(), any(), any()))
          .thenThrow(apiError(409, ApiErrorCode.tabNotOpen));
      await pumpTab(tester);
      when(() => tabs.get(any())).thenAnswer((_) async => closed);
      await tester.tap(cancelItemButton);
      await tester.pumpAndSettle();
      await confirmReason(tester, 'Cliente desistiu');

      expect(find.text(notOpen), findsOneWidget);
      expect(reasonField, findsNothing);
      expectNoActions('Fechada');
    });
  });

  group('cancelar comanda', () {
    testWidgets('TAB_HAS_ITEMS mostra a mensagem e fica na comanda', (
      tester,
    ) async {
      when(() => tabs.cancel(any(), any()))
          .thenThrow(apiError(409, ApiErrorCode.tabHasItems));
      await pumpTab(tester);
      await tester.tap(find.text('Cancelar comanda'));
      await tester.pumpAndSettle();
      await confirmReason(tester, 'Cliente foi embora');

      verify(() => tabs.cancel(withItems.id, 'Cliente foi embora')).called(1);
      expect(
        find.text('Cancele os itens antes ou peça ao caixa.'),
        findsOneWidget,
      );
      expect(find.text('Comanda nº 1'), findsOneWidget);
    });

    testWidgets('com sucesso volta para a lista', (tester) async {
      when(() => tabs.cancel(any(), any()))
          .thenAnswer((_) async => canceledTab);
      await pumpTab(tester, role: AuthUserRole.admin);
      clearInteractions(tabs);
      await tester.tap(find.text('Cancelar comanda'));
      await tester.pumpAndSettle();
      await confirmReason(tester, 'Lançada por engano');

      expect(find.text('Comanda cancelada'), findsOneWidget);
      expect(find.byType(OpenTabsScreen), findsOneWidget);
      expect(find.text('Comanda nº 1'), findsNothing);
      verify(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .called(1);
    });

    testWidgets('TAB_NOT_OPEN mostra a mensagem e a comanda recarregada', (
      tester,
    ) async {
      when(() => tabs.cancel(any(), any()))
          .thenThrow(apiError(409, ApiErrorCode.tabNotOpen));
      await pumpTab(tester);
      when(() => tabs.get(any())).thenAnswer((_) async => canceledTab);
      await tester.tap(find.text('Cancelar comanda'));
      await tester.pumpAndSettle();
      await confirmReason(tester, 'Cliente foi embora');

      expect(find.text(notOpen), findsOneWidget);
      expectNoActions('Cancelada');
    });
  });

  group('fechar conta', () {
    Finder inSheet(Finder f) => find.descendant(of: closeSheet, matching: f);

    Future<void> openSheet(WidgetTester tester) async {
      await tester.tap(find.text('Fechar conta'));
      await tester.pumpAndSettle();
      expect(closeSheet, findsOneWidget);
    }

    Future<void> confirmClose(WidgetTester tester) async {
      await tester.tap(inSheet(find.widgetWithText(FilledButton, 'Fechar')));
      await tester.pumpAndSettle();
    }

    testWidgets('mostra subtotal, taxa e total; a taxa vem ligada', (
      tester,
    ) async {
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenAnswer((_) async => closed);
      await pumpTab(tester);
      await openSheet(tester);

      expect(inSheet(find.text('Subtotal')), findsOneWidget);
      expect(inSheet(find.text(formatCents(8300))), findsOneWidget);
      expect(inSheet(find.text(formatCents(830))), findsOneWidget);
      expect(inSheet(find.text(formatCents(9130))), findsOneWidget);
      final toggle = inSheet(find.byType(SwitchListTile));
      expect(tester.widget<SwitchListTile>(toggle).value, isTrue);
      expect(inSheet(find.text('Cobrar taxa de serviço')), findsOneWidget);

      await confirmClose(tester);
      verify(() => tabs.close(withItems.id, includeServiceFee: true)).called(1);
    });

    testWidgets('desligar a taxa zera a prévia e envia false; volta à lista', (
      tester,
    ) async {
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenAnswer((_) async => closed);
      await pumpTab(tester);
      clearInteractions(tabs);
      await openSheet(tester);
      await tester.tap(inSheet(find.text('Cobrar taxa de serviço')));
      await tester.pumpAndSettle();

      expect(inSheet(find.text(formatCents(0))), findsOneWidget);
      expect(inSheet(find.text(formatCents(830))), findsNothing);
      expect(inSheet(find.text(formatCents(8300))), findsNWidgets(2));

      await confirmClose(tester);
      verify(() => tabs.close(withItems.id, includeServiceFee: false))
          .called(1);
      expect(
        find.text('Comanda fechada · ${formatCents(closed.totals.totalCents)}'),
        findsOneWidget,
      );
      expect(closeSheet, findsNothing);
      expect(find.byType(OpenTabsScreen), findsOneWidget);
      verify(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .called(1);
    });

    testWidgets('durante o envio a folha não fecha nem envia de novo', (
      tester,
    ) async {
      final pending = Completer<TabDetail>();
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenAnswer((_) => pending.future);
      await pumpTab(tester);
      await openSheet(tester);
      await tester.tap(inSheet(find.widgetWithText(FilledButton, 'Fechar')));
      await tester.pump();
      await tester.tap(inSheet(find.byType(FilledButton)));
      await tester.tapAt(const Offset(10, 10));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.binding.handlePopRoute();
      await tester.pump(const Duration(milliseconds: 500));
      expect(closeSheet, findsOneWidget);
      verify(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).called(1);

      pending.complete(closed);
      await tester.pumpAndSettle();
      expect(closeSheet, findsNothing);
    });

    testWidgets('TAB_EMPTY mostra a mensagem', (tester) async {
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenThrow(apiError(422, ApiErrorCode.tabEmpty));
      await pumpTab(tester);
      await openSheet(tester);
      await confirmClose(tester);
      expect(
        find.text('A comanda não tem itens. Cancele em vez de fechar.'),
        findsOneWidget,
      );
    });

    testWidgets('sem rede a folha fica aberta e dá para tentar de novo', (
      tester,
    ) async {
      var calls = 0;
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenAnswer((_) async {
        if (++calls == 1) throw const NetworkFailure();
        return closed;
      });
      await pumpTab(tester);
      await openSheet(tester);
      await confirmClose(tester);
      expect(closeSheet, findsOneWidget);
      expect(inSheet(find.text('Sem conexão. Tente de novo.')), findsOneWidget);

      await tester.tap(
        inSheet(find.widgetWithText(FilledButton, 'Tentar de novo')),
      );
      await tester.pumpAndSettle();
      expect(calls, 2);
      expect(closeSheet, findsNothing);
      expect(find.byType(OpenTabsScreen), findsOneWidget);
    });

    testWidgets('TAB_NOT_OPEN mostra a mensagem e a comanda recarregada', (
      tester,
    ) async {
      when(
        () => tabs.close(
          any(),
          includeServiceFee: any(named: 'includeServiceFee'),
        ),
      ).thenThrow(apiError(409, ApiErrorCode.tabNotOpen));
      await pumpTab(tester);
      when(() => tabs.get(any())).thenAnswer((_) async => closed);
      await openSheet(tester);
      await confirmClose(tester);

      expect(find.text(notOpen), findsOneWidget);
      expect(closeSheet, findsNothing);
      expectNoActions('Fechada');
    });
  });
}
