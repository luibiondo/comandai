import 'package:material_ui/material_ui.dart';

void main() {
  runApp(const ComandaiApp());
}

/// Raiz do app do garçom. As telas entram nas próximas tasks.
class ComandaiApp extends StatelessWidget {
  const ComandaiApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      title: 'Comandaí',
      home: Scaffold(body: Center(child: Text('Comandaí'))),
    );
  }
}
