import 'dart:async';

import 'package:flutter/widgets.dart';

/// Intervalo padrão de atualização das listas (D28).
const pollingInterval = Duration(seconds: 15);

/// Chama [onTick] a cada [every] enquanto a rota da tela é a de cima
/// (`ModalRoute.isCurrent`) e o app está em primeiro plano
/// (`AppLifecycleState.resumed`). Fora disso o timer fica parado, sem gastar
/// bateria nem rede. Ao ficar ativa de novo, espera um intervalo inteiro.
///
/// Uso típico: `Polling(onTick: () => ref.invalidate(algumProvider), child: ...)`.
class Polling extends StatefulWidget {
  const Polling({
    super.key,
    required this.onTick,
    required this.child,
    this.every = pollingInterval,
  });

  final VoidCallback onTick;
  final Duration every;
  final Widget child;

  @override
  State<Polling> createState() => _PollingState();
}

class _PollingState extends State<Polling> with WidgetsBindingObserver {
  Timer? _timer;
  late bool _resumed;
  bool _routeCurrent = true;

  @override
  void initState() {
    super.initState();
    final state = WidgetsBinding.instance.lifecycleState;
    _resumed = state == null || state == AppLifecycleState.resumed;
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _routeCurrent = ModalRoute.of(context)?.isCurrent ?? true;
    _sync();
  }

  @override
  void didUpdateWidget(Polling old) {
    super.didUpdateWidget(old);
    if (old.every != widget.every) _stop();
    _sync();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _resumed = state == AppLifecycleState.resumed;
    _sync();
  }

  void _sync() {
    final active = _resumed && _routeCurrent;
    if (active && _timer == null) {
      _timer = Timer.periodic(widget.every, (_) => widget.onTick());
    } else if (!active) {
      _stop();
    }
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
