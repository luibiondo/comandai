import 'package:comandai_mobile/main.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('mostra o nome do app', (tester) async {
    await tester.pumpWidget(const ComandaiApp());

    expect(find.text('Comandaí'), findsOneWidget);
  });
}
