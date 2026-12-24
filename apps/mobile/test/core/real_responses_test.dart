import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

/// Respostas reais da API (dev, seed) capturadas em test/fixtures/api.
Object? _fixture(String name) =>
    jsonDecode(File('test/fixtures/api/$name.json').readAsStringSync());

Map<String, Object?> _map(String name) => _fixture(name) as Map<String, Object?>;

void main() {
  test('/auth/me', () {
    final user = AuthUser.fromJson(_map('auth_me'));
    expect(user.email, 'garcom@comandai.dev');
    expect(user.role, AuthUserRole.employee);
  });

  test('/restaurant', () {
    final r = Restaurant.fromJson(_map('restaurant'));
    expect(r.name, isNotEmpty);
    expect(r.serviceFeePercent, 10);
  });

  test('/catalog', () {
    final c = Catalog.fromJson(_map('catalog'));
    expect(c.categories, isNotEmpty);
    expect(c.products.first.priceCents, greaterThan(0));
  });

  test('/dining-tables', () {
    final tables = (_fixture('dining_tables') as List)
        .map((e) => DiningTableStatus.fromJson(e as Map<String, Object?>))
        .toList();
    expect(tables, hasLength(10));
    final free = tables.firstWhere((t) => t.number == 2);
    expect(free.openSince, isNull);
    expect(free.openSubtotalCents, 0);
    final busy = tables.firstWhere((t) => t.number == 1);
    expect(busy.openSince, isNotNull);
    expect(busy.openSubtotalCents, greaterThan(0));
  });

  test('GET /tabs (abertas e fechadas)', () {
    final open = TabPage.fromJson(_map('tabs_open'));
    expect(open.items.map((t) => t.number), containsAll([1, 50]));
    expect(open.items.firstWhere((t) => t.number == 50).diningTable, isNull);
    expect(open.items.firstWhere((t) => t.number == 1).diningTable, isNotNull);
    final closed = TabPage.fromJson(_map('tabs_closed'));
    expect(closed.items, isNotEmpty);
  });

  test('comanda aberta sem mesa (nº 50)', () {
    final t = TabDetail.fromJson(_map('tab_open_no_table'));
    expect(t.number, 50);
    expect(t.diningTable, isNull);
    expect(t.closedBy, isNull);
    expect(t.reopenedBy, isNull);
    expect(t.closedAt, isNull);
  });

  test('comanda aberta com mesa e itens (nº 1)', () {
    final t = TabDetail.fromJson(_map('tab_open_with_items'));
    expect(t.diningTable?.number, 1);
    expect(t.items, isNotEmpty);
    expect(t.closedBy, isNull);
    expect(t.items.every((i) => i.canceledBy == null), isTrue);
  });

  test('item cancelado tem canceledBy; os demais, null', () {
    final t = TabDetail.fromJson(_map('tab_open_item_canceled'));
    expect(t.items.single.canceledBy, isNotNull);
    expect(t.closedBy, isNull);
  });

  test('comanda fechada', () {
    final t = TabDetail.fromJson(_map('tab_closed'));
    expect(t.status, TabDetailStatus.closed);
    expect(t.closedBy?.name, 'Garçom Exemplo');
    expect(t.closedAt, isNotNull);
    expect(t.items.where((i) => i.canceledBy == null), isNotEmpty);
  });

  test('comanda reaberta: reopenedBy preenchido, closedBy nulo', () {
    final t = TabDetail.fromJson(_map('tab_reopened'));
    expect(t.status, TabDetailStatus.open);
    expect(t.reopenedBy?.name, 'Admin Exemplo');
    expect(t.reopenReason, 'Cliente pediu mais uma rodada');
    expect(t.closedBy, isNull);
  });

  test('comanda cancelada', () {
    final t = TabDetail.fromJson(_map('tab_canceled'));
    expect(t.status, TabDetailStatus.canceled);
    expect(t.cancelReason, 'Aberta por engano');
    expect(t.closedBy, isNotNull);
  });

  test('erro 409 TAB_NOT_OPEN passa por toApiFailure', () {
    final failure = toApiFailure(
      DioException(
        requestOptions: RequestOptions(path: '/tabs/x/items'),
        type: DioExceptionType.badResponse,
        response: Response(
          requestOptions: RequestOptions(path: '/tabs/x/items'),
          statusCode: 409,
          data: _map('error_tab_not_open'),
        ),
      ),
    );
    expect(failure, isA<ApiError>());
    expect((failure as ApiError).code, ApiErrorCode.tabNotOpen);
    expect(failure.status, 409);
  });
}
