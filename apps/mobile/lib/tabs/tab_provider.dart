import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/exports.dart';
import 'tabs_repository.dart';

/// Detalhe de uma comanda (`GET /tabs/:id`), por id. Invalide para recarregar;
/// use `replace` para trocar pelo detalhe que uma mutação devolveu.
final tabProvider = AsyncNotifierProvider.autoDispose
    .family<TabNotifier, TabDetail, String>(TabNotifier.new);

class TabNotifier extends AsyncNotifier<TabDetail> {
  TabNotifier(this.id);

  final String id;

  @override
  Future<TabDetail> build() => ref.watch(tabsRepositoryProvider).get(id);

  /// Mostra [tab] (resposta de uma mutação) sem novo `GET`.
  void replace(TabDetail tab) => state = AsyncData(tab);
}
