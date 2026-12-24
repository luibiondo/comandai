import 'dart:async';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import 'tab_test_app.dart';

void main() {
  late MockTabs tabs;
  late MockTables tables;
  final tableList = tableFixtures();
  final opened = tabFixture('tab_open_no_table');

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
    when(() => tabs.get(any())).thenAnswer((_) async => opened);
  });

  Future<void> openSheet(WidgetTester tester) async {
    await tester.tap(
      find.widgetWithText(FloatingActionButton, 'Abrir comanda'),
    );
    await tester.pumpAndSettle();
  }

  Finder submit() => find.widgetWithText(FilledButton, 'Abrir comanda');

  testWidgets('abrir sem número envia id v7 e vai para a comanda', (
    tester,
  ) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenAnswer((_) async => opened);
    final router = await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.tap(submit());
    await tester.pumpAndSettle();

    final c = verify(() => tabs.open(captureAny(), id: captureAny(named: 'id')))
      ..called(1);
    final input = c.captured[0] as OpenTabRequest;
    expect(input.number, isNull);
    expect(input.diningTableId, isNull);
    expect(input.customerName, isNull);
    expect(v7.hasMatch(c.captured[1] as String), isTrue);
    expect(router.state.uri.path, '/tabs/${opened.id}');
    expect(find.text('Comanda nº 50'), findsOneWidget);
  });

  testWidgets('"Tentar de novo" depois de falha de rede reusa o mesmo id', (
    tester,
  ) async {
    var fail = true;
    when(() => tabs.open(any(), id: any(named: 'id'))).thenAnswer((_) async {
      if (fail) throw const NetworkFailure();
      return opened;
    });
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.tap(submit());
    await tester.pumpAndSettle();
    expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);

    fail = false;
    await tester.tap(find.text('Tentar de novo'));
    await tester.pumpAndSettle();
    final ids = verify(() => tabs.open(any(), id: captureAny(named: 'id')))
        .captured;
    expect(ids, hasLength(2));
    expect(ids[0], ids[1]);
    expect(find.text('Comanda nº 50'), findsOneWidget);
  });

  testWidgets('fechar e reabrir a folha gera um id novo', (tester) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenThrow(const NetworkFailure());
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.tap(submit());
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(10, 10)); // fecha a folha pela barreira
    await tester.pumpAndSettle();
    await openSheet(tester);
    await tester.tap(submit());
    await tester.pumpAndSettle();
    final ids = verify(() => tabs.open(any(), id: captureAny(named: 'id')))
        .captured;
    expect(ids, hasLength(2));
    expect(ids[0], isNot(ids[1]));
  });

  testWidgets('TAB_NUMBER_IN_USE mostra a mensagem e foca o número', (
    tester,
  ) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenThrow(const ApiError(409, ApiErrorCode.tabNumberInUse, 'x', []));
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.enterText(find.byKey(const Key('open-tab-number')), '7');
    await tester.enterText(find.byKey(const Key('open-tab-name')), 'Ana');
    await tester.pump();
    EditableText numberField() => tester.widget<EditableText>(
      find.descendant(
        of: find.byKey(const Key('open-tab-number')),
        matching: find.byType(EditableText),
      ),
    );
    expect(numberField().focusNode.hasFocus, isFalse);
    await tester.tap(submit());
    await tester.pumpAndSettle();
    expect(
      find.text('Já existe uma comanda aberta com esse número.'),
      findsOneWidget,
    );
    expect(numberField().focusNode.hasFocus, isTrue);
    final c = verify(() => tabs.open(captureAny(), id: any(named: 'id')));
    expect((c.captured.single as OpenTabRequest).number, 7);
  });

  testWidgets('número inválido não envia', (tester) async {
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.enterText(find.byKey(const Key('open-tab-number')), '0');
    await tester.tap(submit());
    await tester.pumpAndSettle();
    expect(find.text('Informe um número maior que zero.'), findsOneWidget);
    verifyNever(() => tabs.open(any(), id: any(named: 'id')));
  });

  testWidgets('escolhe a mesa no seletor e o nome é enviado', (tester) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenAnswer((_) async => opened);
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    expect(find.text('Sem mesa'), findsOneWidget);
    await tester.tap(find.byKey(const Key('open-tab-table')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mesa 2').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('open-tab-name')), ' Ana ');
    await tester.tap(submit());
    await tester.pumpAndSettle();
    final input =
        verify(() => tabs.open(captureAny(), id: any(named: 'id')))
                .captured
                .single
            as OpenTabRequest;
    expect(input.diningTableId, tableList[1].id);
    expect(input.customerName, 'Ana');
  });

  testWidgets('lista filtrada por mesa pré-seleciona a mesa', (tester) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenAnswer((_) async => opened);
    await pumpTabApp(
      tester,
      tabs: tabs,
      tables: tables,
      initial: '/tabs?diningTableId=${tableList[2].id}',
    );
    await openSheet(tester);
    expect(find.text('Mesa 3'), findsOneWidget);
    await tester.tap(submit());
    await tester.pumpAndSettle();
    final input =
        verify(() => tabs.open(captureAny(), id: any(named: 'id')))
                .captured
                .single
            as OpenTabRequest;
    expect(input.diningTableId, tableList[2].id);
  });

  testWidgets(
    'durante o envio a folha não fecha; depois, as listas recarregam',
    (tester) async {
      final pending = Completer<TabDetail>();
      when(() => tabs.open(any(), id: any(named: 'id')))
          .thenAnswer((_) => pending.future);
      await pumpTabApp(tester, tabs: tabs, tables: tables);
      await openSheet(tester);
      await tester.tap(submit());
      await tester.pump();

      await tester.tapAt(const Offset(10, 10)); // barreira
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byKey(const Key('open-tab-number')), findsOneWidget);
      await tester.binding.handlePopRoute(); // botão voltar
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.byKey(const Key('open-tab-number')), findsOneWidget);

      clearInteractions(tabs);
      pending.complete(opened);
      await tester.pumpAndSettle();
      expect(find.text('Comanda nº 50'), findsOneWidget);
      verify(() => tabs.get(opened.id)).called(1);
      verify(() => tables.list()).called(greaterThanOrEqualTo(1));
    },
  );

  testWidgets('número acima de 9999 não envia', (tester) async {
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.enterText(find.byKey(const Key('open-tab-number')), '10000');
    await tester.tap(submit());
    await tester.pumpAndSettle();
    expect(find.text('Informe um número de 1 a 9999.'), findsOneWidget);
    verifyNever(() => tabs.open(any(), id: any(named: 'id')));
  });

  testWidgets('nome do cliente limitado a 80 caracteres', (tester) async {
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    final field = tester.widget<TextField>(
      find.descendant(
        of: find.byKey(const Key('open-tab-name')),
        matching: find.byType(TextField),
      ),
    );
    expect(field.maxLength, 80);
  });

  testWidgets(
    'DINING_TABLE_NOT_FOUND volta para Sem mesa e o reenvio não manda a '
    'mesa desativada',
    (tester) async {
      var first = true;
      when(() => tabs.open(any(), id: any(named: 'id'))).thenAnswer((_) async {
        if (first) {
          first = false;
          throw const ApiError(404, ApiErrorCode.diningTableNotFound, 'x', []);
        }
        return opened;
      });
      await pumpTabApp(tester, tabs: tabs, tables: tables);
      await openSheet(tester);
      await tester.tap(find.byKey(const Key('open-tab-table')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mesa 2').last);
      await tester.pumpAndSettle();
      when(() => tables.list())
          .thenAnswer((_) async => [tableList[0], ...tableList.skip(2)]);
      await tester.tap(submit());
      await tester.pumpAndSettle();
      expect(find.text('Mesa não encontrada ou desativada.'), findsOneWidget);
      expect(find.text('Sem mesa'), findsOneWidget);

      await tester.tap(submit());
      await tester.pumpAndSettle();
      final inputs = verify(() => tabs.open(captureAny(), id: any(named: 'id')))
          .captured
          .cast<OpenTabRequest>();
      expect(inputs.map((i) => i.diningTableId), [tableList[1].id, null]);
      expect(find.text('Comanda nº 50'), findsOneWidget);
    },
  );

  testWidgets(
    'falha ambígua (500) trava os campos, mostra Tentar de novo, recarrega a '
    'lista e reenvia o mesmo pedido com o mesmo id',
    (tester) async {
      var fail = true;
      when(() => tabs.open(any(), id: any(named: 'id'))).thenAnswer((_) async {
        if (fail) throw const ApiError(500, ApiErrorCode.unknown, 'x', []);
        return opened;
      });
      await pumpTabApp(tester, tabs: tabs, tables: tables);
      await openSheet(tester);
      await tester.enterText(find.byKey(const Key('open-tab-number')), '7');
      clearInteractions(tabs);
      await tester.tap(submit());
      await tester.pumpAndSettle();

      expect(find.text('Tentar de novo'), findsOneWidget);
      verify(() => tabs.listOpen(diningTableId: any(named: 'diningTableId')))
          .called(1);
      for (final key in ['open-tab-number', 'open-tab-name']) {
        final field = tester.widget<TextField>(
          find.descendant(
            of: find.byKey(Key(key)),
            matching: find.byType(TextField),
          ),
        );
        expect(field.enabled, isFalse, reason: key);
      }

      fail = false;
      await tester.tap(find.text('Tentar de novo'));
      await tester.pumpAndSettle();
      final c = verify(
        () => tabs.open(captureAny(), id: captureAny(named: 'id')),
      ).captured;
      expect(c, hasLength(4));
      expect(c[1], c[3]);
      expect(
        (c[0] as OpenTabRequest).toJson(),
        (c[2] as OpenTabRequest).toJson(),
      );
      expect(find.text('Comanda nº 50'), findsOneWidget);
    },
  );

  testWidgets('recusa de negócio não trava os campos', (tester) async {
    when(() => tabs.open(any(), id: any(named: 'id')))
        .thenThrow(const ApiError(409, ApiErrorCode.tabNumberInUse, 'x', []));
    await pumpTabApp(tester, tabs: tabs, tables: tables);
    await openSheet(tester);
    await tester.enterText(find.byKey(const Key('open-tab-number')), '7');
    await tester.tap(submit());
    await tester.pumpAndSettle();
    expect(submit(), findsOneWidget);
    final field = tester.widget<TextField>(
      find.descendant(
        of: find.byKey(const Key('open-tab-number')),
        matching: find.byType(TextField),
      ),
    );
    expect(field.enabled, isNot(false));
  });
}
