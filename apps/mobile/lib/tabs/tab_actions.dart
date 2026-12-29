import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/messages.dart';
import '../core/money.dart';
import '../floor/dining_tables_repository.dart';
import '../router.dart';
import 'action_outcome.dart';
import 'cancel_reason_dialog.dart';
import 'close_tab_sheet.dart';
import 'edit_tab_sheet.dart';
import 'tab_provider.dart';
import 'tabs_repository.dart';

/// Ações da comanda aberta: trocar mesa e nome, cancelar item, cancelar
/// comanda e fechar.
///
/// Container, router e messenger são pegos antes de qualquer `await`: a tela
/// da comanda pode sair da árvore no meio (ex.: ao voltar para a lista).
class _Ctx {
  _Ctx(BuildContext context)
    : container = ProviderScope.containerOf(context, listen: false),
      router = GoRouter.of(context),
      messenger = ScaffoldMessenger.of(context);

  final ProviderContainer container;
  final GoRouter router;
  final ScaffoldMessengerState messenger;

  TabsRepository get repo => container.read(tabsRepositoryProvider);

  void show(String text) => messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void invalidateLists() {
    container.invalidate(openTabsProvider);
    container.invalidate(diningTablesProvider);
  }

  /// Comanda encerrada e saindo da tela: listas recarregam e volta à lista.
  void leave(String text) {
    invalidateLists();
    show(text);
    router.go(Routes.tabs);
  }

  /// Erro de uma ação: mensagem pelo `code` e comanda recarregada, para a
  /// tela mostrar o estado real (ex.: `TAB_NOT_OPEN` fechada em outro
  /// aparelho, `CANCEL_WINDOW_EXPIRED` com o relógio do aparelho errado).
  void fail(String tabId, ApiFailure failure) {
    show(messageFor(failure));
    if (failure is! ApiError) return;
    container.invalidate(tabProvider(tabId));
    if (failure.code == ApiErrorCode.tabNotOpen) {
      invalidateLists();
    } else if (failure.code == ApiErrorCode.tabNotFound) {
      invalidateLists();
      router.go(Routes.tabs);
    }
  }
}

Future<void> editTab(BuildContext context, TabDetail tab) async {
  final ctx = _Ctx(context);
  final outcome = await showEditTabSheet(context, tab);
  switch (outcome) {
    case null:
      return;
    case ActionOutcome(:final failure?):
      ctx.fail(tab.id, failure);
    case ActionOutcome(:final value?):
      ctx.container.read(tabProvider(tab.id).notifier).replace(value);
      ctx.invalidateLists();
  }
}

Future<void> cancelTabItem(
  BuildContext context,
  TabDetail tab,
  TabItem item,
) async {
  final ctx = _Ctx(context);
  final outcome = await showCancelReasonDialog<TabDetail>(
    context,
    title: 'Cancelar item',
    submit: (reason) => ctx.repo.cancelItem(tab.id, item.id, reason),
  );
  switch (outcome) {
    case null:
      return;
    case ActionOutcome(:final failure?):
      ctx.fail(tab.id, failure);
    case ActionOutcome(:final value?):
      ctx.container.read(tabProvider(tab.id).notifier).replace(value);
      ctx.invalidateLists();
  }
}

Future<void> cancelTab(BuildContext context, TabDetail tab) async {
  final ctx = _Ctx(context);
  final outcome = await showCancelReasonDialog<TabDetail>(
    context,
    title: 'Cancelar comanda nº ${tab.number}',
    submit: (reason) => ctx.repo.cancel(tab.id, reason),
  );
  switch (outcome) {
    case null:
      return;
    case ActionOutcome(:final failure?):
      ctx.fail(tab.id, failure);
    case ActionOutcome(:final value?):
      ctx.container.read(tabProvider(tab.id).notifier).replace(value);
      ctx.leave('Comanda cancelada');
  }
}

Future<void> closeTab(BuildContext context, TabDetail tab) async {
  final ctx = _Ctx(context);
  final outcome = await showCloseTabSheet(context, tab);
  switch (outcome) {
    case null:
      return;
    case ActionOutcome(:final failure?):
      ctx.fail(tab.id, failure);
    case ActionOutcome(:final value?):
      ctx.container.read(tabProvider(tab.id).notifier).replace(value);
      ctx.leave('Comanda fechada · ${formatCents(value.totals.totalCents)}');
  }
}
