import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';

void main() {
  // Datas e números do intl sem locale explícito saem em pt-BR.
  Intl.defaultLocale = 'pt_BR';
  runApp(const ProviderScope(child: ComandaiApp()));
}
