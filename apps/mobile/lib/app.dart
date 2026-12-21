import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'auth/session.dart';
import 'router.dart';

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
      routerConfig: ref.watch(routerProvider),
    );
  }
}
