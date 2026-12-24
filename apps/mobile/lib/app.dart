import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'auth/session.dart';
import 'router.dart';

/// Idioma único do app.
const appLocale = Locale('pt', 'BR');

/// Raiz do app do garçom: restaura a sessão e entrega as telas ao router.
class ComandaiApp extends ConsumerStatefulWidget {
  const ComandaiApp({super.key});

  @override
  ConsumerState<ComandaiApp> createState() => _ComandaiAppState();
}

class _ComandaiAppState extends ConsumerState<ComandaiApp> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(sessionProvider.notifier).restore());
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Comandaí',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFFB4532A)),
      // App só em pt-BR. Os delegates do material_ui cobrem Material,
      // Cupertino e Widgets (não usar os do flutter_localizations, que são
      // de outra MaterialLocalizations).
      locale: appLocale,
      supportedLocales: const [appLocale],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      routerConfig: ref.watch(routerProvider),
    );
  }
}
