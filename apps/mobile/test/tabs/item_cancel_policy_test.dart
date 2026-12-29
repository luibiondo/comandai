import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/tabs/item_cancel_policy.dart';
import 'package:flutter_test/flutter_test.dart';

import 'tab_test_app.dart';

void main() {
  final item = tabFixture('tab_open_with_items').items.first;
  final canceled = tabFixture('tab_open_item_canceled').items.first;
  final at = item.createdAt;

  group('canOfferItemCancel (janela de 5 min, D2)', () {
    test('EMPLOYEE: 4:59 depois ainda pode', () {
      final now = at.add(const Duration(minutes: 4, seconds: 59));
      expect(canOfferItemCancel(item, AuthUserRole.employee, now), isTrue);
    });

    test('EMPLOYEE: 5:00 depois não pode mais', () {
      final now = at.add(const Duration(minutes: 5));
      expect(canOfferItemCancel(item, AuthUserRole.employee, now), isFalse);
    });

    test('ADMIN sempre pode', () {
      final now = at.add(const Duration(days: 3));
      expect(canOfferItemCancel(item, AuthUserRole.admin, now), isTrue);
    });

    test('item cancelado nunca oferece', () {
      final now = canceled.createdAt;
      expect(canOfferItemCancel(canceled, AuthUserRole.admin, now), isFalse);
      expect(canOfferItemCancel(canceled, AuthUserRole.employee, now), isFalse);
    });

    test(
      'relógio do aparelho atrasado (createdAt no futuro) conta como dentro',
      () {
        final now = at.subtract(const Duration(minutes: 10));
        expect(canOfferItemCancel(item, AuthUserRole.employee, now), isTrue);
      },
    );

    test('papel desconhecido vale como EMPLOYEE', () {
      final role = AuthUserRole.fromJson('MANAGER');
      expect(
        canOfferItemCancel(item, role, at.add(const Duration(minutes: 1))),
        isTrue,
      );
      expect(
        canOfferItemCancel(item, role, at.add(const Duration(minutes: 6))),
        isFalse,
      );
    });
  });
}
