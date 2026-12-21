import 'package:comandai_mobile/config.dart';
import 'package:comandai_mobile/core/dio_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('dioProvider usa baseUrl e timeouts de 10 s', () {
    final c = ProviderContainer();
    addTearDown(c.dispose);
    final dio = c.read(dioProvider);
    expect(dio.options.baseUrl, apiBaseUrl);
    expect(dio.options.connectTimeout, const Duration(seconds: 10));
    expect(dio.options.receiveTimeout, const Duration(seconds: 10));
  });
}
