import 'package:comandai_mobile/app.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/auth/splash_screen.dart';
import 'package:comandai_mobile/auth/token_store.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fakes.dart';

void main() {
  testWidgets('abre no splash enquanto restaura a sessão', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore())],
      child: const ComandaiApp(),
    ));

    expect(find.byType(SplashScreen), findsOneWidget);
    await tester.pumpAndSettle();
    expect(
      ProviderScope.containerOf(tester.element(find.byType(ComandaiApp)))
          .read(sessionProvider),
      const SignedOut(),
    );
  });

  testWidgets('textos do Material em português do Brasil', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore())],
      child: const ComandaiApp(),
    ));
    await tester.pumpAndSettle();
    final context = tester.element(find.byType(Scaffold).first);
    expect(Localizations.localeOf(context), const Locale('pt', 'BR'));
    final material = MaterialLocalizations.of(context);
    expect(material.backButtonTooltip, 'Voltar');
    expect(material.cancelButtonLabel, 'Cancelar');
  });
}
