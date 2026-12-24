import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/messages.dart';
import '../floor/dining_tables_repository.dart';
import 'tab_provider.dart';
import 'table_picker.dart';
import 'tabs_repository.dart';

/// Folha para trocar a mesa e o nome do cliente de [tab].
Future<void> showEditTabSheet(BuildContext context, TabDetail tab) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    enableDrag: false, // não dá para dispensar no meio do envio
    useSafeArea: true,
    builder: (_) => EditTabSheet(tab: tab),
  );
}

class EditTabSheet extends ConsumerStatefulWidget {
  const EditTabSheet({super.key, required this.tab});

  final TabDetail tab;

  @override
  ConsumerState<EditTabSheet> createState() => _EditTabSheetState();
}

class _EditTabSheetState extends ConsumerState<EditTabSheet> {
  late final _name = TextEditingController(text: widget.tab.customerName ?? '');
  late String? _tableId = widget.tab.diningTable?.id;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  /// Só os campos que mudaram; `null` se nada mudou.
  TabPatch? _patch() {
    final tab = widget.tab;
    final name = _name.text.trim();
    final oldName = tab.customerName ?? '';
    final tableChanged = _tableId != tab.diningTable?.id;
    final nameChanged = name != oldName;
    if (!tableChanged && !nameChanged) return null;
    return TabPatch(
      diningTableId: tableChanged ? Change(_tableId) : null,
      customerName: nameChanged ? Change(name.isEmpty ? null : name) : null,
    );
  }

  Future<void> _save() async {
    if (_busy) return;
    final patch = _patch();
    final navigator = Navigator.of(context);
    final container = ProviderScope.containerOf(context, listen: false);
    if (patch == null) return navigator.pop();
    setState(() {
      _busy = true;
      _error = null;
    });
    final id = widget.tab.id;
    try {
      final updated = await container
          .read(tabsRepositoryProvider)
          .update(id, patch);
      container.read(tabProvider(id).notifier).replace(updated);
      container.invalidate(openTabsProvider);
      container.invalidate(diningTablesProvider);
      if (mounted) navigator.pop();
    } on ApiFailure catch (e) {
      if (e is ApiError) {
        if (e.code == ApiErrorCode.tabNotOpen) {
          container.invalidate(tabProvider(id));
        } else if (e.code == ApiErrorCode.diningTableNotFound) {
          container.invalidate(diningTablesProvider);
        }
      }
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = messageFor(e);
      });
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
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Mesa e nome',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 16),
              switch (tables) {
                AsyncValue(:final value?) => TablePicker(
                  key: const Key('edit-tab-table'),
                  tables: value,
                  extra: widget.tab.diningTable,
                  value: _tableId,
                  onChanged: (v) => setState(() => _tableId = v),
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
              TextField(
                key: const Key('edit-tab-name'),
                controller: _name,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(labelText: 'Nome do cliente'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ],
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy ? null : _save,
                child: _busy
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Salvar'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
