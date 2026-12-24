import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../auth/sign_out_button.dart';
import '../core/error_view.dart';
import '../core/main_nav_bar.dart';
import '../core/money.dart';
import '../core/polling.dart';
import '../router.dart';
import 'dining_tables_repository.dart';
import 'restaurant_provider.dart';

/// Salão (rota `/`): mesas por número com a ocupação. Tocar numa mesa abre
/// as comandas abertas dela.
class FloorScreen extends ConsumerWidget {
  const FloorScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tables = ref.watch(diningTablesProvider);
    final restaurant = ref.watch(restaurantProvider).asData?.value;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Salão'),
            if (restaurant != null)
              Text(
                restaurant.name,
                style: Theme.of(context).textTheme.bodySmall,
              ),
          ],
        ),
        actions: const [SignOutButton()],
      ),
      bottomNavigationBar: const MainNavBar(current: 0),
      body: Polling(
        onTick: () => ref.invalidate(diningTablesProvider),
        child: RefreshIndicator(
          // O erro fica no estado do provider (lista antiga ou ErrorView);
          // engolimos aqui para não escapar como erro não tratado.
          onRefresh: () => ref
              .refresh(diningTablesProvider.future)
              .then<void>((_) {}, onError: (_) {}),
          child: switch (tables) {
            AsyncValue(:final value?) => _TableList(value),
            AsyncValue(:final error?) when !tables.isLoading => ErrorView(
              error: error,
              onRetry: () => ref.invalidate(diningTablesProvider),
            ),
            _ => const Center(child: CircularProgressIndicator()),
          },
        ),
      ),
    );
  }
}

class _TableList extends StatelessWidget {
  const _TableList(this.tables);

  final List<DiningTableStatus> tables;

  @override
  Widget build(BuildContext context) {
    if (tables.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: const [
          Padding(
            padding: EdgeInsets.all(48),
            child: Center(child: Text('Nenhuma mesa cadastrada')),
          ),
        ],
      );
    }
    return ListView.builder(
      physics: const AlwaysScrollableScrollPhysics(),
      itemCount: tables.length,
      itemBuilder: (context, i) {
        final t = tables[i];
        final busy = t.openTabCount > 0;
        return ListTile(
          leading: Icon(
            busy ? Icons.table_restaurant : Icons.table_restaurant_outlined,
            color: busy ? Theme.of(context).colorScheme.primary : null,
          ),
          title: Text('Mesa ${t.number}'),
          subtitle: Text(tableSummary(t)),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.go(
            Uri(
              path: Routes.tabs,
              queryParameters: {'diningTableId': t.id},
            ).toString(),
          ),
        );
      },
    );
  }
}

/// "Livre" ou "N comandas · R$ X · desde HH:mm" (hora no fuso do aparelho).
String tableSummary(DiningTableStatus t) {
  if (t.openTabCount == 0) return 'Livre';
  final count = t.openTabCount == 1
      ? '1 comanda'
      : '${t.openTabCount} comandas';
  final since = t.openSince;
  return [
    count,
    formatCents(t.openSubtotalCents),
    if (since != null) 'desde ${DateFormat('HH:mm').format(since.toLocal())}',
  ].join(' · ');
}
