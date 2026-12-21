import 'package:comandai_mobile/app.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/auth/splash_screen.dart';
import 'package:comandai_mobile/auth/token_store.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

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
}
