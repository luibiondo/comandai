import 'dart:async';

import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/tabs/action_outcome.dart';
import 'package:comandai_mobile/tabs/cancel_reason_dialog.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  late Future<String> Function(String reason) submit;
  ActionOutcome<String>? outcome;
  var shown = false;

  Future<void> pumpDialog(WidgetTester tester) async {
    shown = false;
    outcome = null;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async {
              shown = true;
              outcome = await showCancelReasonDialog<String>(
                context,
                title: 'Cancelar item',
                submit: (r) => submit(r),
              );
            },
            child: const Text('abrir'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('abrir'));
    await tester.pumpAndSettle();
  }

  FilledButton confirm(WidgetTester tester) => tester.widget<FilledButton>(
    find.widgetWithText(FilledButton, 'Confirmar'),
  );

  final field = find.byKey(const Key('cancel-reason'));

  testWidgets('exige de 3 a 200 caracteres depois do trim', (tester) async {
    final sent = <String>[];
    submit = (r) async {
      sent.add(r);
      return 'ok';
    };
    await pumpDialog(tester);
    expect(shown, isTrue);
    expect(find.text('Cancelar item'), findsOneWidget);
    expect(confirm(tester).onPressed, isNull);

    await tester.enterText(field, '  ab  ');
    await tester.pump();
    expect(confirm(tester).onPressed, isNull);

    await tester.enterText(field, 'a' * 201);
    await tester.pump();
    expect(confirm(tester).onPressed, isNull);

    await tester.enterText(field, '  ${'a' * 200}  ');
    await tester.pump();
    expect(confirm(tester).onPressed, isNotNull);

    await tester.enterText(field, '  abc  ');
    await tester.pump();
    expect(confirm(tester).onPressed, isNotNull);

    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pumpAndSettle();
    expect(sent, ['abc']);
    expect(outcome?.value, 'ok');
    expect(field, findsNothing);
  });

  testWidgets('durante o envio não fecha nem envia de novo', (tester) async {
    final pending = Completer<String>();
    var calls = 0;
    submit = (_) {
      calls++;
      return pending.future;
    };
    await pumpDialog(tester);
    await tester.enterText(field, 'Cliente desistiu');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pump();

    expect(confirm(tester).onPressed, isNull);
    await tester.tapAt(const Offset(5, 5)); // fora do diálogo
    await tester.pump(const Duration(milliseconds: 300));
    await tester.binding.handlePopRoute();
    await tester.pump(const Duration(milliseconds: 300));
    expect(field, findsOneWidget);
    expect(calls, 1);

    pending.complete('ok');
    await tester.pumpAndSettle();
    expect(field, findsNothing);
  });

  testWidgets('sem rede: fica aberto com a mensagem e reenvia', (tester) async {
    var calls = 0;
    submit = (_) async {
      calls++;
      if (calls == 1) throw const NetworkFailure();
      return 'ok';
    };
    await pumpDialog(tester);
    await tester.enterText(field, 'Cliente desistiu');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pumpAndSettle();
    expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
    expect(field, findsOneWidget);

    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pumpAndSettle();
    expect(calls, 2);
    expect(outcome?.value, 'ok');
  });

  testWidgets('erro da API fecha e devolve a falha', (tester) async {
    submit = (_) async =>
        throw const ApiError(409, ApiErrorCode.tabNotOpen, 'x', []);
    await pumpDialog(tester);
    await tester.enterText(field, 'Cliente desistiu');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar'));
    await tester.pumpAndSettle();
    expect(field, findsNothing);
    expect((outcome?.failure as ApiError?)?.code, ApiErrorCode.tabNotOpen);
  });

  testWidgets('Voltar fecha sem enviar', (tester) async {
    var calls = 0;
    submit = (_) async {
      calls++;
      return 'ok';
    };
    await pumpDialog(tester);
    await tester.tap(find.text('Voltar'));
    await tester.pumpAndSettle();
    expect(field, findsNothing);
    expect(outcome, isNull);
    expect(calls, 0);
  });
}
