import 'package:material_ui/material_ui.dart';

import '../api/generated/exports.dart';

/// Seletor de mesa com a opção "Sem mesa" (valor `null`).
///
/// [extra] é uma mesa que precisa aparecer mesmo fora de [tables] (ex.: a
/// mesa atual da comanda, se foi desativada depois).
class TablePicker extends StatelessWidget {
  const TablePicker({
    super.key,
    required this.tables,
    required this.value,
    required this.onChanged,
    this.extra,
  });

  final List<DiningTableStatus> tables;
  final String? value;
  final DiningTableRef? extra;

  /// `null` desabilita o seletor.
  final ValueChanged<String?>? onChanged;

  @override
  Widget build(BuildContext context) {
    final entries = <(String, int)>[
      for (final t in tables) (t.id, t.number),
      if (extra != null && !tables.any((t) => t.id == extra!.id))
        (extra!.id, extra!.number),
    ]..sort((a, b) => a.$2.compareTo(b.$2));
    return DropdownButtonFormField<String?>(
      initialValue: entries.any((e) => e.$1 == value) ? value : null,
      decoration: const InputDecoration(labelText: 'Mesa'),
      items: [
        const DropdownMenuItem<String?>(value: null, child: Text('Sem mesa')),
        for (final e in entries)
          DropdownMenuItem<String?>(value: e.$1, child: Text('Mesa ${e.$2}')),
      ],
      onChanged: onChanged,
    );
  }
}
