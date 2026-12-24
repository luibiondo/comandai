import 'package:comandai_mobile/core/ids.dart';
import 'package:comandai_mobile/core/money.dart';
import 'package:flutter_test/flutter_test.dart';

String _norm(String s) => s.replaceAll('\u00A0', ' ');

void main() {
  test('formatCents formata em reais', () {
    expect(_norm(formatCents(123456)), 'R\$ 1.234,56');
    expect(_norm(formatCents(0)), 'R\$ 0,00');
  });

  test('newId gera UUID v7 distintos', () {
    final re = RegExp(
      r'^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    );
    final a = newId();
    final b = newId();
    expect(re.hasMatch(a), isTrue);
    expect(a, isNot(b));
  });
}
