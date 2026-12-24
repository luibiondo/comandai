import 'package:comandai_mobile/core/polling.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  const every = Duration(seconds: 15);
  late int ticks;
  late GoRouter router;

  setUp(() {
    ticks = 0;
    router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, _) =>
              Polling(onTick: () => ticks++, child: const Text('home')),
          routes: [
            GoRoute(path: 'other', builder: (_, _) => const Text('other')),
          ],
        ),
      ],
    );
  });

  Future<void> pumpApp(WidgetTester tester) =>
      tester.pumpWidget(MaterialApp.router(routerConfig: router));

  void lifecycle(WidgetTester tester, AppLifecycleState s) =>
      tester.binding.handleAppLifecycleStateChanged(s);

  testWidgets('chama onTick a cada 15 s', (tester) async {
    await pumpApp(tester);
    await tester.pump(const Duration(seconds: 14));
    expect(ticks, 0);
    await tester.pump(const Duration(seconds: 1));
    expect(ticks, 1);
    await tester.pump(every);
    expect(ticks, 2);
  });

  testWidgets('para com o app em segundo plano e volta ao retomar', (
    tester,
  ) async {
    await pumpApp(tester);
    lifecycle(tester, AppLifecycleState.inactive);
    lifecycle(tester, AppLifecycleState.paused);
    await tester.pump(const Duration(minutes: 1));
    expect(ticks, 0);

    lifecycle(tester, AppLifecycleState.resumed);
    await tester.pump();
    expect(ticks, 1, reason: 'recarrega ao voltar (D28)');
    await tester.pump(every);
    expect(ticks, 2);
  });

  testWidgets('para quando outra rota cobre a tela e volta ao voltar', (
    tester,
  ) async {
    await pumpApp(tester);
    router.push('/other');
    await tester.pumpAndSettle();
    await tester.pump(const Duration(minutes: 1));
    expect(ticks, 0);

    router.pop();
    await tester.pumpAndSettle();
    expect(ticks, 1, reason: 'recarrega ao voltar (D28)');
    await tester.pump(every);
    expect(ticks, 2);
  });

  testWidgets('coberta por menos de um intervalo mantém o ritmo, sem extra', (
    tester,
  ) async {
    await pumpApp(tester);
    await tester.pump(const Duration(seconds: 5));
    router.push('/other');
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 3));
    router.pop();
    await tester.pumpAndSettle();
    expect(ticks, 0);
    await tester.pump(const Duration(seconds: 7));
    expect(ticks, 1);
  });

  testWidgets('não deixa timer pendente ao sair da tela', (tester) async {
    await pumpApp(tester);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
    expect(ticks, 0);
  });
}
