import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/messages.dart';
import '../core/money.dart';
import 'action_outcome.dart';
import 'tabs_repository.dart';

/// Folha "Fechar conta" de [tab]. Devolve `null` se o garçom desistiu.
///
/// Sem rede, fica aberta com a mensagem para tentar de novo (fechar é
/// idempotente na API). Outro erro fecha e volta em [ActionOutcome.failure].
Future<ActionOutcome<TabDetail>?> showCloseTabSheet(
  BuildContext context,
  TabDetail tab,
) {
  return showModalBottomSheet<ActionOutcome<TabDetail>>(
    context: context,
    isScrollControlled: true,
    enableDrag: false, // não dá para dispensar no meio do envio
    useSafeArea: true,
    builder: (_) => CloseTabSheet(tab: tab),
  );
}

class CloseTabSheet extends ConsumerStatefulWidget {
  const CloseTabSheet({super.key, required this.tab});

  final TabDetail tab;

  @override
  ConsumerState<CloseTabSheet> createState() => _CloseTabSheetState();
}

class _CloseTabSheetState extends ConsumerState<CloseTabSheet> {
  bool _includeServiceFee = true;
  bool _busy = false;
  String? _error;

  Future<void> _close() async {
    if (_busy) return;
    final navigator = Navigator.of(context);
    final container = ProviderScope.containerOf(context, listen: false);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final closed = await container
          .read(tabsRepositoryProvider)
          .close(widget.tab.id, includeServiceFee: _includeServiceFee);
      if (mounted) navigator.pop(ActionOutcome.done(closed));
    } on ApiFailure catch (e) {
      if (!mounted) return;
      if (e is NetworkFailure) {
        setState(() {
          _busy = false;
          _error = messageFor(e);
        });
      } else {
        navigator.pop(ActionOutcome<TabDetail>.failed(e));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final totals = widget.tab.totals;
    // Prévia dos valores da API: sem a taxa, o total é o subtotal.
    final fee = _includeServiceFee ? totals.serviceFeeCents : 0;
    final total = _includeServiceFee ? totals.totalCents : totals.subtotalCents;
    final theme = Theme.of(context);
    Widget row(String label, int cents, {TextStyle? style}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: style),
          Text(formatCents(cents), style: style),
        ],
      ),
    );

    return PopScope(
      canPop: !_busy,
      child: Padding(
        key: const Key('close-tab-sheet'),
        padding: const EdgeInsets.all(16),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Fechar conta · comanda nº ${widget.tab.number}',
                style: theme.textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Cobrar taxa de serviço'),
                value: _includeServiceFee,
                onChanged: _busy
                    ? null
                    : (v) => setState(() => _includeServiceFee = v),
              ),
              row('Subtotal', totals.subtotalCents),
              row('Taxa de serviço', fee),
              row('Total', total, style: theme.textTheme.titleMedium),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      onPressed: _busy
                          ? null
                          : () => Navigator.of(context).pop(),
                      child: const Text('Voltar'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton(
                      onPressed: _busy ? null : _close,
                      child: _busy
                          ? const SizedBox.square(
                              dimension: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Text(_error == null ? 'Fechar' : 'Tentar de novo'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
