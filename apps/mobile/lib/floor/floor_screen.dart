import 'package:material_ui/material_ui.dart';

import '../auth/sign_out_button.dart';

/// Salão (rota `/`). Placeholder: a tela de verdade entra numa task seguinte.
class FloorScreen extends StatelessWidget {
  const FloorScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Salão'),
        actions: const [SignOutButton()],
      ),
      body: const Center(child: Text('Salão')),
    );
  }
}
