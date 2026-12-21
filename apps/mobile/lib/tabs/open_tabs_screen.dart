import 'package:material_ui/material_ui.dart';

/// Comandas abertas (rota `/tabs`). Placeholder: substituída numa task seguinte.
class OpenTabsScreen extends StatelessWidget {
  const OpenTabsScreen({super.key, this.diningTableId});

  /// Filtro opcional (`?diningTableId=`), ao tocar numa mesa do salão.
  final String? diningTableId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Comandas')),
      body: const Center(child: Text('Comandas abertas')),
    );
  }
}
