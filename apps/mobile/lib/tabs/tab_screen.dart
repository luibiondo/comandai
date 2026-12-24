import 'package:intl/intl.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../auth/session.dart';
import '../core/error_view.dart';
import '../core/money.dart';
import '../floor/restaurant_provider.dart';
import '../router.dart';
import 'edit_tab_sheet.dart';
import 'item_cancel_policy.dart';
import 'tab_actions.dart';
import 'tab_provider.dart';

/// Comanda (rota `/tabs/:id`): itens, pré-conta e ações.
///
/// Ações (lançar, cancelar, fechar) ficam na barra inferior de `_Body` e
/// o "Cancelar item" em cada linha, só quando a comanda está aberta.
class TabScreen extends ConsumerWidget {
  const TabScreen({super.key, required this.tabId});

  final String tabId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = tabProvider(tabId);
    final tab = ref.watch(provider);
    final detail = tab.value;
    final isOpen = detail?.status == TabDetailStatus.open;

    return Scaffold(
      appBar: AppBar(
        title: Text(detail == null ? 'Comanda' : 'Comanda nº ${detail.number}'),
        actions: [
          if (detail != null && isOpen)
            IconButton(
              tooltip: 'Editar mesa e nome',
              icon: const Icon(Icons.edit),
              onPressed: () => showEditTabSheet(context, detail),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () =>
            ref.refresh(provider.future).then<void>((_) {}, onError: (_) {}),
        child: switch (tab) {
          AsyncValue(:final value?) => _Body(
            tab: value,
            onOrder: () async {
              await context.push(Routes.order(tabId));
              ref.invalidate(provider);
            },
          ),
          AsyncValue(:final error?) when !tab.isLoading => ErrorView(
            error: error,
            onRetry: () => ref.invalidate(provider),
          ),
          _ => const Center(child: CircularProgressIndicator()),
        },
      ),
    );
  }
}

String statusLabel(TabDetailStatus status) => switch (status) {
  TabDetailStatusKnown(:final value) => switch (value) {
    TabDetailStatusValue.open => 'Aberta',
    TabDetailStatusValue.closed => 'Fechada',
    TabDetailStatusValue.canceled => 'Cancelada',
  },
  TabDetailStatusUnknown() => status.toJson(),
};

class _Body extends ConsumerWidget {
  const _Body({required this.tab, required this.onOrder});

  final TabDetail tab;
  final VoidCallback onOrder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isOpen = tab.status == TabDetailStatus.open;
    final percent = ref.watch(restaurantProvider).value?.serviceFeePercent;
    final session = ref.watch(sessionProvider);
    final role = session is SignedIn ? session.me.role : AuthUserRole.employee;
    final now = ref.watch(clockProvider)();
    final name = tab.customerName;
    final header = [
      tab.diningTable == null ? 'Sem mesa' : 'Mesa ${tab.diningTable!.number}',
      if (name != null && name.isNotEmpty) name,
    ].join(' · ');

    return Column(
      children: [
        Expanded(
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              ListTile(
                title: Text(header),
                subtitle: isOpen ? null : Text(statusLabel(tab.status)),
              ),
              const Divider(height: 1),
              if (tab.items.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(child: Text('Nenhum item lançado')),
                ),
              for (final item in tab.items)
                _ItemTile(
                  item,
                  onCancel: isOpen && canOfferItemCancel(item, role, now)
                      ? () => cancelTabItem(context, tab, item)
                      : null,
                ),
              const Divider(height: 1),
              _Bill(tab.totals, feeLabel: _feeLabel(isOpen, percent)),
            ],
          ),
        ),
        if (isOpen)
          SafeArea(
            minimum: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FilledButton.icon(
                  onPressed: onOrder,
                  icon: const Icon(Icons.add),
                  label: const Text('Lançar itens'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        style: TextButton.styleFrom(
                          foregroundColor: Theme.of(context).colorScheme.error,
                        ),
                        onPressed: () => cancelTab(context, tab),
                        child: const Text('Cancelar comanda'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => closeTab(context, tab),
                        child: const Text('Fechar conta'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }

  /// A taxa de uma comanda já encerrada pode ter sido calculada com outro
  /// percentual, então só a aberta mostra o percentual atual.
  String _feeLabel(bool isOpen, int? percent) => !isOpen || percent == null
      ? 'Taxa de serviço'
      : 'Taxa de serviço (${NumberFormat.decimalPattern('pt_BR').format(percent)}%)';
}

class _ItemTile extends StatelessWidget {
  const _ItemTile(this.item, {this.onCancel});

  final TabItem item;

  /// `null` esconde o botão (comanda não aberta, item cancelado ou fora da
  /// janela do garçom).
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final canceled = item.canceledAt != null;
    final strike = canceled
        ? const TextStyle(decoration: TextDecoration.lineThrough)
        : null;
    final notes = item.notes;
    final reason = item.cancelReason;
    return ListTile(
      title: Text('${item.quantity}× ${item.productName}', style: strike),
      subtitle: (notes != null && notes.isNotEmpty) || canceled
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (notes != null && notes.isNotEmpty) Text(notes),
                if (canceled)
                  Text(
                    reason == null || reason.isEmpty
                        ? 'Cancelado'
                        : 'Cancelado: $reason',
                  ),
              ],
            )
          : null,
      trailing: onCancel == null
          ? Text(formatCents(item.totalCents), style: strike)
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(formatCents(item.totalCents)),
                IconButton(
                  tooltip: 'Cancelar item',
                  icon: const Icon(Icons.remove_circle_outline),
                  onPressed: onCancel,
                ),
              ],
            ),
    );
  }
}

class _Bill extends StatelessWidget {
  const _Bill(this.totals, {required this.feeLabel});

  final TabTotals totals;
  final String feeLabel;

  @override
  Widget build(BuildContext context) {
    final bold = Theme.of(context).textTheme.titleMedium;
    Widget row(String label, int cents, {TextStyle? style}) => Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: style),
          Text(formatCents(cents), style: style),
        ],
      ),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        children: [
          row('Subtotal', totals.subtotalCents),
          row(feeLabel, totals.serviceFeeCents),
          row('Total', totals.totalCents, style: bold),
        ],
      ),
    );
  }
}
