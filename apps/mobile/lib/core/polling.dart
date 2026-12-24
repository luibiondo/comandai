import 'dart:async';

import 'package:flutter/widgets.dart';

/// Intervalo padrão de atualização das listas (D28).
const pollingInterval = Duration(seconds: 15);

/// Chama [onTick] a cada [every] enquanto a rota da tela é a de cima
/// (`ModalRoute.isCurrent`) e o app está em primeiro plano
/// (`AppLifecycleState.resumed`). Fora disso não chama nada: o timer só
/// dispara mais uma vez, para anotar que uma atualização ficou devendo, e
/// para.
///
/// Ao ficar ativa de novo (rota descoberta ou app retomado), recarrega na
/// hora se a última chamada foi há [every] ou mais (D28: recarregar ao voltar
/// para a tela) e recomeça o ritmo dali. Se foi há menos, segue o ritmo de
/// antes, sem chamada extra (ex.: abrir e fechar uma folha rápida).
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

  /// Um intervalo passou com a tela inativa: recarrega ao voltar.
  bool _due = false;

  bool get _active => _resumed && _routeCurrent;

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
    if (_active && _due) {
      _due = false;
      _start();
      // Fora do build: o onTick costuma invalidar providers.
      scheduleMicrotask(() {
        if (mounted && _active) widget.onTick();
      });
    } else if (_timer == null && !_due) {
      _start();
    }
  }

  void _start() {
    _stop();
    _timer = Timer.periodic(widget.every, (_) => _fire());
  }

  void _fire() {
    if (_active) {
      widget.onTick();
    } else {
      _due = true;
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
