import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/comandai_api.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';

/// Mesas do salão com a ocupação (`GET /dining-tables`).
class DiningTablesRepository {
  DiningTablesRepository(Dio dio) : _api = ComandaiApi(dio);

  final ComandaiApi _api;

  /// Mesas ativas, por número.
  Future<List<DiningTableStatus>> list() async {
    try {
      final tables = await _api.diningTables.diningTablesControllerList();
      return [...tables]..sort((a, b) => a.number.compareTo(b.number));
    } catch (e) {
      throw toApiFailure(e);
    }
  }
}

final diningTablesRepositoryProvider = Provider<DiningTablesRepository>(
  (ref) => DiningTablesRepository(ref.watch(dioProvider)),
);

/// Mesas do salão. Invalide para recarregar.
final diningTablesProvider =
    AsyncNotifierProvider.autoDispose<
      DiningTablesNotifier,
      List<DiningTableStatus>
    >(DiningTablesNotifier.new);

class DiningTablesNotifier extends AsyncNotifier<List<DiningTableStatus>> {
  @override
  Future<List<DiningTableStatus>> build() =>
      ref.watch(diningTablesRepositoryProvider).list();
}
