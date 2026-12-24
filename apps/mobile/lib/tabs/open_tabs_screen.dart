import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../auth/sign_out_button.dart';
import '../core/error_view.dart';
import '../core/main_nav_bar.dart';
import '../core/money.dart';
import '../core/polling.dart';
import '../router.dart';
import 'open_tab_sheet.dart';
import 'tabs_repository.dart';

/// Comandas abertas (rota `/tabs`), por número. Com [diningTableId], só as
/// da mesa (ao tocar numa mesa do salão).
class OpenTabsScreen extends ConsumerWidget {
  const OpenTabsScreen({super.key, this.diningTableId});

  final String? diningTableId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = openTabsProvider(diningTableId);
    final tabs = ref.watch(provider);

    return Scaffold(
      appBar: AppBar(
        title: Text(diningTableId == null ? 'Comandas' : 'Comandas da mesa'),
        actions: [
          if (diningTableId != null)
            IconButton(
              tooltip: 'Ver todas as comandas',
              icon: const Icon(Icons.filter_alt_off),
              onPressed: () => context.go(Routes.tabs),
            ),
          const SignOutButton(),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () =>
            showOpenTabSheet(context, diningTableId: diningTableId),
        icon: const Icon(Icons.add),
        label: const Text('Abrir comanda'),
      ),
      bottomNavigationBar: const MainNavBar(current: 1),
      body: Polling(
        onTick: () => ref.invalidate(provider),
        child: RefreshIndicator(
          // O erro fica no estado do provider (lista antiga ou ErrorView);
          // engolimos aqui para não escapar como erro não tratado.
          onRefresh: () =>
              ref.refresh(provider.future).then<void>((_) {}, onError: (_) {}),
          child: switch (tabs) {
            AsyncValue(:final value?) => _TabList(value),
            AsyncValue(:final error?) when !tabs.isLoading => ErrorView(
              error: error,
              onRetry: () => ref.invalidate(provider),
            ),
            _ => const Center(child: CircularProgressIndicator()),
          },
        ),
      ),
    );
  }
}

class _TabList extends StatelessWidget {
  const _TabList(this.tabs);

  final List<TabSummary> tabs;

  @override
  Widget build(BuildContext context) {
    if (tabs.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: const [
          Padding(
            padding: EdgeInsets.all(48),
            child: Center(child: Text('Nenhuma comanda aberta')),
          ),
        ],
      );
    }
    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      itemCount: tabs.length,
      separatorBuilder: (_, _) => const Divider(height: 1),
      itemBuilder: (context, i) {
        final t = tabs[i];
        return ListTile(
          title: Text('Comanda ${t.number}'),
          subtitle: Text(tabSubtitle(t)),
          trailing: Text(
            formatCents(t.totals.totalCents),
            style: Theme.of(context).textTheme.titleMedium,
          ),
          onTap: () => context.push(Routes.tab(t.id)),
        );
      },
    );
  }
}

/// "Mesa 1 · Ana · 3 itens" (sem mesa: "Sem mesa").
String tabSubtitle(TabSummary t) {
  final name = t.customerName;
  final items = t.activeItemCount == 1
      ? '1 item'
      : '${t.activeItemCount} itens';
  return [
    t.diningTable == null ? 'Sem mesa' : 'Mesa ${t.diningTable!.number}',
    if (name != null && name.isNotEmpty) name,
    items,
  ].join(' · ');
}
