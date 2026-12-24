import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/ordering/catalog_cache_store.dart';
import 'package:comandai_mobile/ordering/catalog_repository.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

Map<String, Object?> catalogJson() =>
    jsonDecode(File('test/fixtures/api/catalog.json').readAsStringSync())
        as Map<String, Object?>;

/// Cardápio com só o primeiro produto (para distinguir cache de rede).
Map<String, Object?> smallCatalogJson() {
  final json = catalogJson();
  return {...json, 'products': (json['products']! as List).take(1).toList()};
}

void main() {
  late FakeAdapter adapter;
  late MemoryCatalogCacheStore store;
  late CatalogRepository repo;

  setUp(() {
    adapter = FakeAdapter(
      (_) => FakeReply(200, catalogJson(), {'etag': '"v2"'}),
    );
    store = MemoryCatalogCacheStore();
    repo = CatalogRepository(
      Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = adapter,
      store,
    );
  });

  String? ifNoneMatch(int i) =>
      adapter.requests[i].headers['If-None-Match'] as String?;

  test('sem cache: baixa, emite uma vez e salva com o ETag', () async {
    final emitted = await repo.load().toList();
    expect(emitted, hasLength(1));
    expect(emitted.single.products, hasLength(10));
    expect(ifNoneMatch(0), isNull);
    final saved = jsonDecode(store.data!) as Map<String, Object?>;
    expect(saved['etag'], '"v2"');
    expect(
      Catalog.fromJson(saved['catalog']! as Map<String, Object?>),
      emitted.single,
    );
  });

  test('com cache: emite o cache e depois os dados novos', () async {
    store.data = jsonEncode({'etag': '"v1"', 'catalog': smallCatalogJson()});
    final emitted = await repo.load().toList();
    expect(emitted.map((c) => c.products.length), [1, 10]);
    expect(ifNoneMatch(0), '"v1"');
    expect((jsonDecode(store.data!) as Map)['etag'], '"v2"');
  });

  test(
    'a segunda carga manda If-None-Match e, no 304, não emite de novo',
    () async {
      await repo.load().toList();
      adapter.handler = (o) => o.headers['If-None-Match'] == '"v2"'
          ? const FakeReply(304)
          : FakeReply(200, catalogJson(), {'etag': '"v2"'});
      final emitted = await repo.load().toList();
      expect(ifNoneMatch(1), '"v2"');
      expect(emitted, hasLength(1));
      expect(emitted.single.products, hasLength(10));
    },
  );

  test('com o cache corrompido, ignora e baixa', () async {
    for (final bad in [
      '{não é json',
      jsonEncode({
        'etag': '"v1"',
        'catalog': {'categories': 'x'},
      }),
      jsonEncode([1, 2]),
    ]) {
      store.data = bad;
      adapter.requests.clear();
      final emitted = await repo.load().toList();
      expect(emitted, hasLength(1), reason: bad);
      expect(emitted.single.products, hasLength(10));
      expect(ifNoneMatch(0), isNull, reason: bad);
    }
  });

  test('sem rede com cache: emite o cache e termina sem erro', () async {
    store.data = jsonEncode({'etag': '"v1"', 'catalog': smallCatalogJson()});
    adapter.handler = (_) => throw Exception('off');
    final emitted = await repo.load().toList();
    expect(emitted.map((c) => c.products.length), [1]);
  });

  test('sem rede e sem cache: emite NetworkFailure', () async {
    adapter.handler = (_) => throw Exception('off');
    await expectLater(repo.load(), emitsError(isA<NetworkFailure>()));
  });

  test('erro da API sem cache sai como ApiError', () async {
    adapter.handler = (_) => FakeReply(500, errorJson(500, 'X'));
    await expectLater(repo.load(), emitsError(isA<ApiError>()));
  });

  group('FileCatalogCacheStore', () {
    late Directory dir;

    setUp(() async {
      dir = await Directory.systemTemp.createTemp('catalog-cache');
      addTearDown(() => dir.delete(recursive: true));
    });

    test('sem arquivo lê null; grava e lê de volta', () async {
      final s = FileCatalogCacheStore(() async => dir, 'catalog-r1.json');
      expect(await s.read(), isNull);
      await s.write('{"a":1}');
      expect(await s.read(), '{"a":1}');
      expect(File('${dir.path}/catalog-r1.json').existsSync(), isTrue);
      final other = FileCatalogCacheStore(() async => dir, 'catalog-r2.json');
      expect(await other.read(), isNull);
    });
  });
}
