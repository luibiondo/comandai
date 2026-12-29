import 'package:intl/intl.dart';

final _brl = NumberFormat.currency(locale: 'pt_BR', symbol: r'R$');

/// Formata centavos como moeda (só para a tela; no código o dinheiro é `int`).
String formatCents(int cents) => _brl.format(cents / 100);
