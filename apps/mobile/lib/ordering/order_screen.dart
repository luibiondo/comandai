import 'package:material_ui/material_ui.dart';

/// Lançar itens (rota `/tabs/:id/order`). Placeholder: substituída numa task seguinte.
class OrderScreen extends StatelessWidget {
  const OrderScreen({super.key, required this.tabId});

  final String tabId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Lançar itens')),
      body: Center(child: Text('Pedido da comanda $tabId')),
    );
  }
}
