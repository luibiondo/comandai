import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/api_error.dart';
import '../core/messages.dart';
import 'action_outcome.dart';

/// Limites do motivo, iguais aos da API (`reason` em `tabs.schemas.ts`).
const reasonMinLength = 3;
const reasonMaxLength = 200;

bool isValidReason(String text) {
  final n = text.trim().length;
  return n >= reasonMinLength && n <= reasonMaxLength;
}

/// Pede o motivo do cancelamento e roda [submit] com ele (já sem espaços nas
/// pontas). Devolve `null` se o usuário desistiu.
///
/// Enquanto [submit] roda, o diálogo não fecha e o botão fica desabilitado.
/// Sem rede, fica aberto com a mensagem para tentar de novo; outro erro fecha
/// e volta em [ActionOutcome.failure].
Future<ActionOutcome<T>?> showCancelReasonDialog<T>(
  BuildContext context, {
  required String title,
  required Future<T> Function(String reason) submit,
}) {
  return showDialog<ActionOutcome<T>>(
    context: context,
    builder: (_) => CancelReasonDialog<T>(title: title, submit: submit),
  );
}

class CancelReasonDialog<T> extends StatefulWidget {
  const CancelReasonDialog({
    super.key,
    required this.title,
    required this.submit,
  });

  final String title;
  final Future<T> Function(String reason) submit;

  @override
  State<CancelReasonDialog<T>> createState() => _CancelReasonDialogState<T>();
}

class _CancelReasonDialogState<T> extends State<CancelReasonDialog<T>> {
  final _reason = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _confirm() async {
    if (_busy || !isValidReason(_reason.text)) return;
    final navigator = Navigator.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final value = await widget.submit(_reason.text.trim());
      if (mounted) navigator.pop(ActionOutcome<T>.done(value));
    } on ApiFailure catch (e) {
      if (!mounted) return;
      if (e is NetworkFailure) {
        setState(() {
          _busy = false;
          _error = messageFor(e);
        });
      } else {
        navigator.pop(ActionOutcome<T>.failed(e));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final valid = isValidReason(_reason.text);
    return PopScope(
      canPop: !_busy,
      child: AlertDialog(
        title: Text(widget.title),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              key: const Key('cancel-reason'),
              controller: _reason,
              enabled: !_busy,
              autofocus: true,
              maxLength: reasonMaxLength,
              // Deixa passar do limite para mostrar o erro, em vez de cortar.
              maxLengthEnforcement: MaxLengthEnforcement.none,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(
                labelText: 'Motivo',
                helperText: 'De 3 a 200 caracteres.',
              ),
              onChanged: (_) => setState(() {}),
              onSubmitted: (_) => _confirm(),
            ),
            if (_busy) ...[
              const SizedBox(height: 12),
              const LinearProgressIndicator(),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(
                _error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: _busy ? null : () => Navigator.of(context).pop(),
            child: const Text('Voltar'),
          ),
          FilledButton(
            onPressed: _busy || !valid ? null : _confirm,
            child: const Text('Confirmar'),
          ),
        ],
      ),
    );
  }
}
