import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/tabs/tabs_repository.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

Object fixture(String name) =>
    jsonDecode(File('test/fixtures/api/$name.json').readAsStringSync())
        as Object;

void main() {
  late FakeAdapter adapter;
  late TabsRepository repo;

  void setup(FakeHandler h) {
    adapter = FakeAdapter(h);
    repo = TabsRepository(
      Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = adapter,
    );
  }

  RequestOptions last() => adapter.requests.last;
  Map<String, Object?> sent() =>
      (last().data is String ? jsonDecode(last().data as String) : last().data)
          as Map<String, Object?>;

  group('listOpen', () {
    test('pede status OPEN e filtra pela mesa', () async {
      setup((_) => FakeReply(200, fixture('tabs_open')));
      final tabs = await repo.listOpen(diningTableId: 'mesa-1');
      expect(tabs, hasLength(2));
      expect(last().path, '/tabs');
      expect(last().queryParameters['status'], 'OPEN');
      expect(last().queryParameters['diningTableId'], 'mesa-1');
    });

    test('sem mesa não manda diningTableId', () async {
      setup((_) => FakeReply(200, fixture('tabs_open')));
      await repo.listOpen();
      expect(last().queryParameters.containsKey('diningTableId'), isFalse);
    });

    test('segue o nextCursor até acabar', () async {
      final page = fixture('tabs_open') as Map<String, Object?>;
      setup(
        (o) => o.queryParameters['cursor'] == null
            ? FakeReply(200, {...page, 'nextCursor': 'c2'})
            : FakeReply(200, page),
      );
      final tabs = await repo.listOpen();
      expect(tabs, hasLength(4));
      expect(adapter.requests[1].queryParameters['cursor'], 'c2');
    });

    test('erro vira ApiError', () async {
      setup((_) => FakeReply(500, errorJson(500, 'X')));
      await expectLater(repo.listOpen(), throwsA(isA<ApiError>()));
    });

    test('sem rede vira NetworkFailure', () async {
      setup((_) => throw Exception('off'));
      await expectLater(repo.listOpen(), throwsA(isA<NetworkFailure>()));
    });
  });

  test('get pede GET /tabs/:id', () async {
    setup((_) => FakeReply(200, fixture('tab_open_with_items')));
    final t = await repo.get('abc');
    expect(last().method, 'GET');
    expect(last().path, '/tabs/abc');
    expect(t.items, isNotEmpty);
  });

  test('get com TAB_NOT_FOUND vira ApiError com o code', () async {
    setup((_) => FakeReply(404, errorJson(404, 'TAB_NOT_FOUND')));
    await expectLater(
      repo.get('abc'),
      throwsA(
        isA<ApiError>().having((e) => e.code, 'code', ApiErrorCode.tabNotFound),
      ),
    );
  });

  test('open manda o id do app no corpo (UUID reaproveitado)', () async {
    setup((_) => FakeReply(201, fixture('tab_open_with_items')));
    await repo.open(
      const OpenTabRequest(number: 7, diningTableId: 'm', customerName: 'Ana'),
      id: 'id-1',
    );
    expect(last().method, 'POST');
    expect(last().path, '/tabs');
    expect(sent(), {
      'id': 'id-1',
      'number': 7,
      'diningTableId': 'm',
      'customerName': 'Ana',
    });
  });

  test('open com número em uso vira TAB_NUMBER_IN_USE', () async {
    setup((_) => FakeReply(409, errorJson(409, 'TAB_NUMBER_IN_USE')));
    await expectLater(
      repo.open(const OpenTabRequest(), id: 'i'),
      throwsA(
        isA<ApiError>().having(
          (e) => e.code,
          'code',
          ApiErrorCode.tabNumberInUse,
        ),
      ),
    );
  });

  group('update (PATCH /tabs/:id)', () {
    test('campo ausente não vai no corpo', () async {
      setup((_) => FakeReply(200, fixture('tab_open_with_items')));
      await repo.update('abc', const TabPatch(customerName: Change('Bia')));
      expect(last().method, 'PATCH');
      expect(last().path, '/tabs/abc');
      expect(sent(), {'customerName': 'Bia'});
    });

    test('null explícito chega no corpo para limpar a mesa', () async {
      setup((_) => FakeReply(200, fixture('tab_open_no_table')));
      await repo.update('abc', const TabPatch(diningTableId: Change(null)));
      expect(sent(), {'diningTableId': null});
      expect(sent().containsKey('diningTableId'), isTrue);
    });

    test('número, mesa e nome juntos', () async {
      setup((_) => FakeReply(200, fixture('tab_open_with_items')));
      await repo.update(
        'abc',
        const TabPatch(
          number: 3,
          diningTableId: Change('m2'),
          customerName: Change(null),
        ),
      );
      expect(sent(), {
        'number': 3,
        'diningTableId': 'm2',
        'customerName': null,
      });
    });

    test('erro vira ApiError', () async {
      setup((_) => FakeReply(409, errorJson(409, 'TAB_NOT_OPEN')));
      await expectLater(
        repo.update('abc', const TabPatch(number: 1)),
        throwsA(
          isA<ApiError>().having(
            (e) => e.code,
            'code',
            ApiErrorCode.tabNotOpen,
          ),
        ),
      );
    });
  });

  test('addItems manda os itens com ids do app', () async {
    setup((_) => FakeReply(201, fixture('tab_open_with_items')));
    await repo.addItems('abc', const [
      NewTabItem(id: 'i1', productId: 'p1', quantity: 2, notes: 'sem gelo'),
    ]);
    expect(last().method, 'POST');
    expect(last().path, '/tabs/abc/items');
    expect(sent(), {
      'items': [
        {'id': 'i1', 'productId': 'p1', 'quantity': 2, 'notes': 'sem gelo'},
      ],
    });
  });

  test('addItems com PRODUCT_UNAVAILABLE traz productIds', () async {
    setup(
      (_) => FakeReply(422, {
        ...errorJson(422, 'PRODUCT_UNAVAILABLE'),
        'productIds': ['p1'],
      }),
    );
    await expectLater(
      repo.addItems('abc', const [NewTabItem(productId: 'p1', quantity: 1)]),
      throwsA(
        isA<ApiError>().having((e) => e.productIds, 'productIds', ['p1']),
      ),
    );
  });

  test('cancelItem manda o motivo', () async {
    setup((_) => FakeReply(200, fixture('tab_open_item_canceled')));
    await repo.cancelItem('abc', 'it1', 'errei');
    expect(last().method, 'POST');
    expect(last().path, '/tabs/abc/items/it1/cancel');
    expect(sent(), {'reason': 'errei'});
  });

  test('cancelItem com janela vencida vira CANCEL_WINDOW_EXPIRED', () async {
    setup((_) => FakeReply(403, errorJson(403, 'CANCEL_WINDOW_EXPIRED')));
    await expectLater(
      repo.cancelItem('abc', 'it1', 'x'),
      throwsA(
        isA<ApiError>().having(
          (e) => e.code,
          'code',
          ApiErrorCode.cancelWindowExpired,
        ),
      ),
    );
  });

  test('close manda includeServiceFee', () async {
    setup((_) => FakeReply(200, fixture('tab_closed')));
    await repo.close('abc', includeServiceFee: false);
    expect(last().path, '/tabs/abc/close');
    expect(sent(), {'includeServiceFee': false});
  });

  test('close com TAB_EMPTY vira ApiError', () async {
    setup((_) => FakeReply(409, errorJson(409, 'TAB_EMPTY')));
    await expectLater(
      repo.close('abc', includeServiceFee: true),
      throwsA(isA<ApiError>()),
    );
  });

  test('cancel manda o motivo', () async {
    setup((_) => FakeReply(200, fixture('tab_canceled')));
    await repo.cancel('abc', 'cliente foi embora');
    expect(last().path, '/tabs/abc/cancel');
    expect(sent(), {'reason': 'cliente foi embora'});
  });

  test('cancel com TAB_HAS_ITEMS vira ApiError', () async {
    setup((_) => FakeReply(409, errorJson(409, 'TAB_HAS_ITEMS')));
    await expectLater(
      repo.cancel('abc', 'x'),
      throwsA(
        isA<ApiError>().having((e) => e.code, 'code', ApiErrorCode.tabHasItems),
      ),
    );
  });
}
