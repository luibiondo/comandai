import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/ids.dart';
import '../core/messages.dart';
import '../floor/dining_tables_repository.dart';
import '../router.dart';
import 'table_picker.dart';
import 'tabs_repository.dart';

/// Intenção de abrir uma comanda: guarda o `id` (UUID v7) gerado quando o
/// formulário abre. Todo reenvio da mesma folha reusa o id; só uma folha nova
/// cria outra intenção.
class OpenTabIntent {
  OpenTabIntent() : id = newId();

  final String id;
}

/// Abre a folha "Abrir comanda". [diningTableId] pré-seleciona a mesa.
Future<void> showOpenTabSheet(BuildContext context, {String? diningTableId}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    enableDrag: false, // não dá para dispensar no meio do envio
    useSafeArea: true,
    builder: (_) => OpenTabSheet(diningTableId: diningTableId),
  );
}

class OpenTabSheet extends ConsumerStatefulWidget {
  const OpenTabSheet({super.key, this.diningTableId});

  final String? diningTableId;

  @override
  ConsumerState<OpenTabSheet> createState() => _OpenTabSheetState();
}

class _OpenTabSheetState extends ConsumerState<OpenTabSheet> {
  final _intent = OpenTabIntent();
  final _form = GlobalKey<FormState>();
  final _number = TextEditingController();
  final _name = TextEditingController();
  final _numberFocus = FocusNode();
  late String? _tableId = widget.diningTableId;
  bool _busy = false;

  /// Falha ambígua: a comanda pode ter sido aberta. Os campos travam e o
  /// reenvio manda o mesmo pedido com o mesmo id (a API devolve a comanda já
  /// aberta, D6); editar e reenviar perderia a edição sem aviso.
  bool _retry = false;
  String? _error;

  @override
  void dispose() {
    _number.dispose();
    _name.dispose();
    _numberFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_form.currentState!.validate()) return;
    final router = GoRouter.of(context);
    final navigator = Navigator.of(context);
    final container = ProviderScope.containerOf(context, listen: false);
    final name = _name.text.trim();
    final request = OpenTabRequest(
      number: int.tryParse(_number.text.trim()),
      diningTableId: _tableId,
      customerName: name.isEmpty ? null : name,
    );
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final tab = await container
          .read(tabsRepositoryProvider)
          .open(request, id: _intent.id);
      container.invalidate(openTabsProvider);
      container.invalidate(diningTablesProvider);
      if (!mounted) return;
      navigator.pop();
      router.push(Routes.tab(tab.id));
    } on ApiFailure catch (e) {
      // Se a comanda abriu sem a resposta chegar, ela aparece na lista e na
      // mesa quando a folha fechar.
      container.invalidate(openTabsProvider);
      container.invalidate(diningTablesProvider);
      if (!mounted) return;
      final code = e is ApiError ? e.code : null;
      setState(() {
        _busy = false;
        _retry = !isBusinessRejection(e);
        _error = messageFor(e);
        // A mesa foi desativada e saiu da lista: volta para "Sem mesa", para
        // o próximo envio não repetir o erro.
        if (code == ApiErrorCode.diningTableNotFound) _tableId = null;
      });
      if (code == ApiErrorCode.tabNumberInUse) _numberFocus.requestFocus();
    }
  }

  @override
  Widget build(BuildContext context) {
    final tables = ref.watch(diningTablesProvider);
    return PopScope(
      canPop: !_busy,
      child: Padding(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          top: 16,
          bottom: MediaQuery.viewInsetsOf(context).bottom + 16,
        ),
        child: SingleChildScrollView(
          child: Form(
            key: _form,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Abrir comanda',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                TextFormField(
                  key: const Key('open-tab-number'),
                  controller: _number,
                  focusNode: _numberFocus,
                  enabled: !_retry,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  decoration: const InputDecoration(
                    labelText: 'Número (opcional)',
                    helperText: 'Em branco usa o menor número livre.',
                  ),
                  validator: (v) {
                    final text = v?.trim() ?? '';
                    if (text.isEmpty) return null;
                    final n = int.tryParse(text);
                    if (n == null || n < 1) {
                      return 'Informe um número maior que zero.';
                    }
                    return n > tabNumberMax
                        ? 'Informe um número de 1 a $tabNumberMax.'
                        : null;
                  },
                ),
                const SizedBox(height: 8),
                switch (tables) {
                  AsyncValue(:final value?) => TablePicker(
                    key: const Key('open-tab-table'),
                    tables: value,
                    value: _tableId,
                    onChanged: _retry
                        ? null
                        : (v) => setState(() => _tableId = v),
                  ),
                  AsyncValue(:final error?) when !tables.isLoading => Text(
                    messageFor(toApiFailure(error)),
                  ),
                  _ => const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: LinearProgressIndicator(),
                  ),
                },
                const SizedBox(height: 8),
                TextFormField(
                  key: const Key('open-tab-name'),
                  controller: _name,
                  enabled: !_retry,
                  maxLength: customerNameMaxLength,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(
                    labelText: 'Nome do cliente (opcional)',
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(
                    _error!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: _busy
                      ? const SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Text(_retry ? 'Tentar de novo' : 'Abrir comanda'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
