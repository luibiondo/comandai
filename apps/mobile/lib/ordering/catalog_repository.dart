import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../api/generated/exports.dart';
import '../auth/session.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';
import 'catalog_cache_store.dart';

/// Cardápio (`GET /catalog`) com cópia local e `ETag` (D30).
///
/// O client gerado só aceita 200 e descarta os cabeçalhos, então a chamada
/// é feita pelo Dio direto (aceita 200 e 304 e lê o `ETag`).
class CatalogRepository {
  CatalogRepository(this._dio, this._store);

  final Dio _dio;
  final CatalogCacheStore _store;

  /// Emite a cópia salva (se houver) e depois a da rede. No 304 não emite de
  /// novo. Se a rede falhar depois de emitir a cópia, termina sem erro (a
  /// tela fica com o cardápio salvo); sem cópia, emite o [ApiFailure].
  Stream<Catalog> load() async* {
    final cached = await _readCache();
    if (cached != null) yield cached.catalog;

    final Catalog fresh;
    try {
      final response = await _dio.get<Object?>(
        '/catalog',
        options: Options(
          headers: {'If-None-Match': ?cached?.etag},
          validateStatus: (s) => s == 200 || s == 304,
        ),
      );
      if (response.statusCode == 304) {
        if (cached != null) return;
        // 304 sem cópia não deveria acontecer (não mandamos ETag).
        throw const ApiError(304, ApiErrorCode.unknown, '', []);
      }
      final json = response.data! as Map<String, Object?>;
      fresh = Catalog.fromJson(json);
      await _writeCache(response.headers.value('etag'), json);
    } catch (e) {
      if (cached != null) return;
      throw toApiFailure(e);
    }
    yield fresh;
  }

  /// Cópia salva; corrompida ou ilegível conta como ausente.
  Future<({String? etag, Catalog catalog})?> _readCache() async {
    try {
      final raw = await _store.read();
      if (raw == null) return null;
      final data = jsonDecode(raw) as Map<String, Object?>;
      return (
        etag: data['etag'] as String?,
        catalog: Catalog.fromJson(data['catalog']! as Map<String, Object?>),
      );
    } catch (_) {
      return null;
    }
  }

  /// Falha ao gravar não impede de mostrar o cardápio baixado.
  Future<void> _writeCache(String? etag, Map<String, Object?> json) async {
    try {
      await _store.write(jsonEncode({'etag': etag, 'catalog': json}));
    } catch (_) {}
  }
}

/// Arquivo do cardápio, um por restaurante (quem entra depois, de outro
/// restaurante, não vê o cardápio do anterior).
final catalogCacheStoreProvider = Provider<CatalogCacheStore>((ref) {
  final restaurantId = ref.watch(
    sessionProvider.select((s) => s is SignedIn ? s.me.restaurantId : null),
  );
  return FileCatalogCacheStore(
    getApplicationSupportDirectory,
    'catalog-${restaurantId ?? 'none'}.json',
  );
});

final catalogRepositoryProvider = Provider<CatalogRepository>(
  (ref) => CatalogRepository(
    ref.watch(dioProvider),
    ref.watch(catalogCacheStoreProvider),
  ),
);

/// Cardápio da tela: primeiro a cópia salva, depois a da rede. Invalide para
/// recarregar (ex.: depois de `PRODUCT_UNAVAILABLE`).
final catalogProvider = StreamProvider.autoDispose<Catalog>(
  (ref) => ref.watch(catalogRepositoryProvider).load(),
);
