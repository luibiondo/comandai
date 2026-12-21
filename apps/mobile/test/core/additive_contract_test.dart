import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, Object?> _user({String role = 'EMPLOYEE', Map<String, Object?> extra = const {}}) => {
  'id': 'u',
  'restaurantId': 'r',
  'name': 'G',
  'email': 'g@x.y',
  'role': role,
  ...extra,
};

Map<String, Object?> _tab({String status = 'OPEN'}) => {
  'id': 't',
  'number': 1,
  'status': status,
  'diningTable': {'id': 'd', 'number': 2, 'novoCampo': 1},
  'customerName': null,
  'openedAt': '2026-12-21T12:00:00.000Z',
  'openedBy': {'id': 'u', 'name': 'G', 'novoCampo': 1},
  'closedAt': null,
  'activeItemCount': 0,
  'totals': {'subtotalCents': 0, 'serviceFeeCents': 0, 'totalCents': 0, 'novoCampo': 1},
  'items': <Object?>[],
  'closedBy': {'id': 'u', 'name': 'G'},
  'cancelReason': null,
  'reopenedAt': null,
  'reopenedBy': {'id': 'u', 'name': 'G'},
  'reopenReason': null,
  'novoCampo': 1,
};

void main() {
  test('AuthUser ignora campo novo', () {
    final user = AuthUser.fromJson(_user(extra: {'novoCampo': 1}));
    expect(user.role, AuthUserRole.employee);
  });

  test('TabDetail ignora campo novo, inclusive aninhado', () {
    expect(TabDetail.fromJson(_tab()).number, 1);
  });

  test('papel desconhecido cai em AuthUserRoleUnknown e não é admin', () {
    final user = AuthUser.fromJson(_user(role: 'GERENTE'));
    expect(user.role, isA<AuthUserRoleUnknown>());
    expect((user.role as AuthUserRoleUnknown).rawValue, 'GERENTE');
    expect(SignedIn(user).isAdmin, isFalse);
    expect(SignedIn(AuthUser.fromJson(_user(role: 'ADMIN'))).isAdmin, isTrue);
  });

  test('status desconhecido de comanda não lança', () {
    final tab = TabDetail.fromJson(_tab(status: 'PAUSADA'));
    expect(tab.status, isA<TabDetailStatusUnknown>());
  });
}
