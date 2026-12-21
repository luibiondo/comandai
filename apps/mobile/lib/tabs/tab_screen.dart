import 'package:material_ui/material_ui.dart';

/// Comanda (rota `/tabs/:id`). Placeholder: substituída numa task seguinte.
class TabScreen extends StatelessWidget {
  const TabScreen({super.key, required this.tabId});

  final String tabId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Comanda')),
      body: Center(child: Text('Comanda $tabId')),
    );
  }
}
