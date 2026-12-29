import 'dart:convert';
import 'dart:io';

import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/floor/dining_tables_repository.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fakes.dart';

void main() {
  final body = jsonDecode(
    File('test/fixtures/api/dining_tables.json').readAsStringSync(),
  ) as List;

  DiningTablesRepository repo(FakeAdapter a) => DiningTablesRepository(
    Dio(BaseOptions(baseUrl: 'http://api'))..httpClientAdapter = a,
  );

  test('list pede GET /dining-tables e devolve as mesas por número', () async {
    final a = FakeAdapter((_) => FakeReply(200, body.reversed.toList()));
    final tables = await repo(a).list();
    expect(a.count('GET', '/dining-tables'), 1);
    expect(tables.first.number, 1);
    expect(tables.first.openTabCount, 1);
    expect(
      tables.map((t) => t.number),
      [...tables.map((t) => t.number)]..sort(),
    );
  });

  test('erro da API vira ApiError com o code', () async {
    final a = FakeAdapter((_) => FakeReply(500, errorJson(500, 'X')));
    await expectLater(repo(a).list(), throwsA(isA<ApiError>()));
  });

  test('sem rede vira NetworkFailure', () async {
    final a = FakeAdapter((_) => throw Exception('off'));
    await expectLater(repo(a).list(), throwsA(isA<NetworkFailure>()));
  });
}
