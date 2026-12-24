import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/comandai_api.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';

/// Limites da API (`apps/api/src/tabs/tabs.schemas.ts`).
const tabNumberMax = 9999;
const customerNameMaxLength = 80;

/// Valor de um campo de [TabPatch] que PODE ser limpo: `Change(null)` limpa,
/// `Change('x')` troca e o campo ausente (`null`) não muda.
class Change<T> {
  const Change(this.value);
  final T value;
}

/// Alterações de `PATCH /tabs/:id`. Campo ausente = sem mudança.
///
/// O modelo gerado (`UpdateTabRequest`) descarta `null`, então não consegue
/// pedir "tirar da mesa" ou "apagar o nome". Por isso o corpo é montado aqui.
class TabPatch {
  const TabPatch({this.number, this.diningTableId, this.customerName});

  final int? number;
  final Change<String?>? diningTableId;
  final Change<String?>? customerName;

  Map<String, Object?> toJson() => {
    if (number != null) 'number': number,
    if (diningTableId != null) 'diningTableId': diningTableId!.value,
    if (customerName != null) 'customerName': customerName!.value,
  };
}

/// Comandas (`/tabs`). Todos os erros saem como [ApiFailure].
class TabsRepository {
  TabsRepository(this._dio) : _api = ComandaiApi(_dio);

  final Dio _dio;
  final ComandaiApi _api;

  static const _pageSize = 100;
  static const _maxPages = 20;

  /// Comandas abertas por número (todas as páginas), opcionalmente de uma mesa.
  Future<List<TabSummary>> listOpen({String? diningTableId}) async {
    try {
      final all = <TabSummary>[];
      String? cursor;
      for (var i = 0; i < _maxPages; i++) {
        final page = await _api.tabs.tabsControllerList(
          status: TabsControllerListStatus.open,
          diningTableId: diningTableId,
          limit: _pageSize,
          cursor: cursor,
        );
        all.addAll(page.items);
        cursor = page.nextCursor;
        if (cursor == null) break;
      }
      return all;
    } catch (e) {
      throw toApiFailure(e);
    }
  }

  Future<TabDetail> get(String id) =>
      _run(() => _api.tabs.tabsControllerFindOne(id: id));

  /// Abre a comanda. [id] (UUID v7) é gerado uma vez por intenção e reusado
  /// em todo reenvio.
  Future<TabDetail> open(OpenTabRequest input, {required String id}) => _run(
    () => _api.tabs.tabsControllerOpen(
      body: OpenTabRequest(
        id: id,
        number: input.number,
        diningTableId: input.diningTableId,
        customerName: input.customerName,
      ),
    ),
  );

  /// `PATCH /tabs/:id` pelo Dio direto, para poder mandar `null` (ver [TabPatch]).
  Future<TabDetail> update(String id, TabPatch patch) => _run(() async {
    final response = await _dio.patch<Object?>(
      '/tabs/${Uri.encodeComponent(id)}',
      data: patch.toJson(),
    );
    return TabDetail.fromJson(response.data! as Map<String, Object?>);
  });

  Future<TabDetail> addItems(String id, List<NewTabItem> items) => _run(
    () => _api.tabs.tabsControllerAddItems(
      id: id,
      body: AddTabItemsRequest(items: items),
    ),
  );

  Future<TabDetail> cancelItem(String id, String itemId, String reason) => _run(
    () => _api.tabs.tabsControllerCancelItem(
      id: id,
      itemId: itemId,
      body: CancelRequest2(reason: reason),
    ),
  );

  Future<TabDetail> close(String id, {required bool includeServiceFee}) => _run(
    () => _api.tabs.tabsControllerClose(
      id: id,
      body: CloseTabRequest(includeServiceFee: includeServiceFee),
    ),
  );

  Future<TabDetail> cancel(String id, String reason) => _run(
    () => _api.tabs.tabsControllerCancel(
      id: id,
      body: CancelRequest2(reason: reason),
    ),
  );

  Future<T> _run<T>(Future<T> Function() call) async {
    try {
      return await call();
    } catch (e) {
      throw toApiFailure(e);
    }
  }
}

final tabsRepositoryProvider = Provider<TabsRepository>(
  (ref) => TabsRepository(ref.watch(dioProvider)),
);

/// Comandas abertas, opcionalmente de uma mesa. Invalide para recarregar.
final openTabsProvider = AsyncNotifierProvider.autoDispose
    .family<OpenTabsNotifier, List<TabSummary>, String?>(OpenTabsNotifier.new);

class OpenTabsNotifier extends AsyncNotifier<List<TabSummary>> {
  OpenTabsNotifier(this.diningTableId);

  final String? diningTableId;

  @override
  Future<List<TabSummary>> build() =>
      ref.watch(tabsRepositoryProvider).listOpen(diningTableId: diningTableId);
}
