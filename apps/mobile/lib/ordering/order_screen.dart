import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/error_view.dart';
import '../core/messages.dart';
import '../core/money.dart';
import '../floor/dining_tables_repository.dart';
import '../tabs/tab_provider.dart';
import '../tabs/tabs_repository.dart';
import 'cart.dart';
import 'cart_provider.dart';
import 'catalog_repository.dart';
import 'menu.dart';

/// Lançar itens (rota `/tabs/:id/order`): cardápio por categoria, busca e
/// carrinho. "Enviar pedido" manda o carrinho num lote só, com o id de cada
/// linha; se a resposta se perder, o carrinho trava e "Tentar de novo" manda
/// o mesmo lote (a API não duplica).
class OrderScreen extends ConsumerStatefulWidget {
  const OrderScreen({super.key, required this.tabId});

  final String tabId;

  @override
  ConsumerState<OrderScreen> createState() => _OrderScreenState();
}

class _OrderScreenState extends ConsumerState<OrderScreen> {
  final _search = TextEditingController();
  String _query = '';
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final container = ProviderScope.containerOf(context, listen: false);
    final provider = cartProvider(widget.tabId);
    final notifier = container.read(provider.notifier);
    final sent = container.read(provider);
    if (_busy || !sent.cart.canSend) return;
    final router = GoRouter.of(context);
    final messenger = ScaffoldMessenger.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final tab = await container
          .read(tabsRepositoryProvider)
          .addItems(widget.tabId, sent.cart.toRequest());
      notifier.clear();
      container.read(tabProvider(widget.tabId).notifier).replace(tab);
      container.invalidate(openTabsProvider);
      container.invalidate(diningTablesProvider);
      if (!mounted) return;
      setState(() => _busy = false);
      router.pop();
    } on ApiFailure catch (e) {
      // Só uma recusa de negócio (code conhecido) prova que nenhuma tentativa
      // do lote foi gravada (a API tira os reenvios antes de validar): aí
      // destrava. Qualquer outra falha (sem rede, sessão, 429, 5xx, resposta
      // ilegível) pode ter vindo depois de gravar, já na primeira tentativa:
      // trava, para o reenvio mandar o mesmo lote. Se o garçom editasse,
      // o reenvio com os mesmos ids devolveria os valores antigos (D6) e a
      // edição se perderia sem aviso.
      if (isBusinessRejection(e)) {
        notifier.unlock();
      } else {
        notifier.lock();
      }
      final code = e is ApiError ? e.code : null;
      if (code == ApiErrorCode.productUnavailable) {
        notifier.markUnavailable((e as ApiError).productIds);
        container.invalidate(catalogProvider);
      }
      if (code == ApiErrorCode.tabNotOpen || code == ApiErrorCode.tabNotFound) {
        // O carrinho fica guardado; a comanda recarrega e mostra o status.
        container.invalidate(tabProvider(widget.tabId));
        messenger.showSnackBar(SnackBar(content: Text(messageFor(e))));
        if (!mounted) return;
        setState(() => _busy = false);
        router.pop();
        return;
      }
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = messageFor(e);
      });
    }
  }

  Future<void> _discard() async {
    final container = ProviderScope.containerOf(context, listen: false);
    final router = GoRouter.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Descartar pedido?'),
        content: const Text(
          'O pedido pode ter chegado ao caixa mesmo sem resposta. '
          'Confira os itens na comanda.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Voltar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Descartar'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted || _busy) return;
    container.read(cartProvider(widget.tabId).notifier).clear();
    container.invalidate(tabProvider(widget.tabId));
    router.pop();
  }

  void _add(CatalogProduct product) {
    final notifier = ref.read(cartProvider(widget.tabId).notifier);
    final cart = notifier.cart;
    if (cart.lineOf(product.id) == null && cart.isFull) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Máximo de ${Cart.maxLines} produtos por pedido.'),
        ),
      );
      return;
    }
    notifier.add(product);
  }

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider);
    final state = ref.watch(cartProvider(widget.tabId));

    return PopScope(
      canPop: !_busy,
      child: Scaffold(
        appBar: AppBar(title: const Text('Lançar itens')),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
              child: TextField(
                key: const Key('menu-search'),
                controller: _search,
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Buscar no cardápio',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _query.isEmpty
                      ? null
                      : IconButton(
                          tooltip: 'Limpar busca',
                          icon: const Icon(Icons.clear),
                          onPressed: () => setState(() {
                            _search.clear();
                            _query = '';
                          }),
                        ),
                ),
              ),
            ),
            Expanded(
              child: switch (catalog) {
                AsyncValue(:final value?) => _Menu(
                  sections: menuSections(value, _query),
                  cart: state.cart,
                  onTap: state.locked || _busy ? null : _add,
                ),
                AsyncValue(:final error?) when !catalog.isLoading => ErrorView(
                  error: error,
                  onRetry: () => ref.invalidate(catalogProvider),
                ),
                _ => const Center(child: CircularProgressIndicator()),
              },
            ),
            if (!state.cart.isEmpty)
              _CartPanel(
                tabId: widget.tabId,
                state: state,
                busy: _busy,
                error: _error,
                onSend: _send,
                onDiscard: _discard,
              ),
          ],
        ),
      ),
    );
  }
}

class _Menu extends StatelessWidget {
  const _Menu({
    required this.sections,
    required this.cart,
    required this.onTap,
  });

  final List<MenuSection> sections;
  final Cart cart;
  final void Function(CatalogProduct)? onTap;

  @override
  Widget build(BuildContext context) {
    if (sections.isEmpty) {
      return const Center(child: Text('Nenhum produto encontrado'));
    }
    final theme = Theme.of(context);
    return ListView(
      children: [
        for (final section in sections) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
            child: Text(
              section.title,
              style: theme.textTheme.titleSmall?.copyWith(
                color: theme.colorScheme.primary,
              ),
            ),
          ),
          for (final p in section.products)
            ListTile(
              key: Key('product-${p.id}'),
              title: Text(p.name),
              subtitle: p.description == null ? null : Text(p.description!),
              leading: switch (cart.lineOf(p.id)) {
                final line? => CircleAvatar(child: Text('${line.quantity}')),
                null => const CircleAvatar(child: Icon(Icons.add)),
              },
              trailing: Text(formatCents(p.priceCents)),
              onTap: onTap == null ? null : () => onTap!(p),
            ),
        ],
      ],
    );
  }
}

class _CartPanel extends ConsumerWidget {
  const _CartPanel({
    required this.tabId,
    required this.state,
    required this.busy,
    required this.error,
    required this.onSend,
    required this.onDiscard,
  });

  final String tabId;
  final CartState state;
  final bool busy;
  final String? error;
  final VoidCallback onSend;
  final VoidCallback onDiscard;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final cart = state.cart;
    final editable = !state.locked && !busy;
    final notifier = ref.read(cartProvider(tabId).notifier);

    return Material(
      elevation: 8,
      color: theme.colorScheme.surfaceContainer,
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(16, 8, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ConstrainedBox(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.sizeOf(context).height * 0.4,
              ),
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final line in cart.lines)
                    _CartLineTile(
                      line: line,
                      editable: editable,
                      onQuantity: (q) =>
                          notifier.setQuantity(line.productId, q),
                      onNotes: () async {
                        final text = await showNotesDialog(context, line.notes);
                        if (text == null) return;
                        notifier.setNotes(line.productId, text);
                      },
                      onRemove: () => notifier.remove(line.productId),
                    ),
                ],
              ),
            ),
            const Divider(),
            Row(
              children: [
                const Expanded(child: Text('Subtotal estimado')),
                Text(
                  formatCents(cart.estimatedSubtotalCents),
                  style: theme.textTheme.titleMedium,
                ),
              ],
            ),
            if (error != null) ...[
              const SizedBox(height: 8),
              Text(error!, style: TextStyle(color: theme.colorScheme.error)),
            ],
            const SizedBox(height: 8),
            Row(
              children: [
                if (state.locked) ...[
                  TextButton(
                    onPressed: busy ? null : onDiscard,
                    child: const Text('Descartar pedido'),
                  ),
                  const SizedBox(width: 8),
                ],
                Expanded(
                  child: FilledButton(
                    key: const Key('send-order'),
                    onPressed: busy || !cart.canSend ? null : onSend,
                    child: busy
                        ? const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Text(
                            state.locked ? 'Tentar de novo' : 'Enviar pedido',
                          ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _CartLineTile extends StatelessWidget {
  const _CartLineTile({
    required this.line,
    required this.editable,
    required this.onQuantity,
    required this.onNotes,
    required this.onRemove,
  });

  final CartLine line;
  final bool editable;
  final ValueChanged<int> onQuantity;
  final VoidCallback onNotes;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = line.productId;
    final change = editable && !line.unavailable;
    return Padding(
      key: Key('line-$p'),
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  line.name,
                  style: line.unavailable
                      ? const TextStyle(decoration: TextDecoration.lineThrough)
                      : null,
                ),
                if (line.unavailable)
                  Text(
                    'Indisponível',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.error,
                    ),
                  ),
                if (line.notes != null)
                  Text(line.notes!, style: theme.textTheme.bodySmall),
              ],
            ),
          ),
          IconButton(
            key: Key('line-minus-$p'),
            tooltip: 'Menos um',
            icon: const Icon(Icons.remove),
            onPressed: change && line.quantity > Cart.minQuantity
                ? () => onQuantity(line.quantity - 1)
                : null,
          ),
          Text(
            '${line.quantity}',
            key: Key('line-qty-$p'),
            style: theme.textTheme.titleMedium,
          ),
          IconButton(
            key: Key('line-plus-$p'),
            tooltip: 'Mais um',
            icon: const Icon(Icons.add),
            onPressed: change && line.quantity < Cart.maxQuantity
                ? () => onQuantity(line.quantity + 1)
                : null,
          ),
          IconButton(
            key: Key('line-notes-$p'),
            tooltip: 'Observação',
            icon: const Icon(Icons.edit_note),
            onPressed: change ? onNotes : null,
          ),
          IconButton(
            key: Key('line-remove-$p'),
            tooltip: 'Remover',
            icon: const Icon(Icons.delete_outline),
            onPressed: editable ? onRemove : null,
          ),
        ],
      ),
    );
  }
}

/// Pede a observação de uma linha. `null` = cancelou.
Future<String?> showNotesDialog(BuildContext context, String? current) =>
    showDialog<String>(context: context, builder: (_) => _NotesDialog(current));

class _NotesDialog extends StatefulWidget {
  const _NotesDialog(this.current);

  final String? current;

  @override
  State<_NotesDialog> createState() => _NotesDialogState();
}

class _NotesDialogState extends State<_NotesDialog> {
  late final _text = TextEditingController(text: widget.current);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Observação'),
      content: TextField(
        key: const Key('notes-field'),
        controller: _text,
        autofocus: true,
        maxLength: Cart.maxNotesLength,
        textCapitalization: TextCapitalization.sentences,
        decoration: const InputDecoration(hintText: 'Ex.: sem cebola'),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(context, _text.text),
          child: const Text('Salvar'),
        ),
      ],
    );
  }
}
