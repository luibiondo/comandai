import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../router.dart';

/// Abas inferiores Salão / Comandas, sobre as rotas `/` e `/tabs`.
class MainNavBar extends StatelessWidget {
  const MainNavBar({super.key, required this.current});

  /// 0 = Salão, 1 = Comandas.
  final int current;

  @override
  Widget build(BuildContext context) {
    return NavigationBar(
      selectedIndex: current,
      onDestinationSelected: (i) {
        if (i == current && i == 1) {
          // Já na lista (talvez filtrada): volta à lista inteira.
          context.go(Routes.tabs);
        } else if (i != current) {
          context.go(i == 0 ? Routes.floor : Routes.tabs);
        }
      },
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.table_restaurant_outlined),
          selectedIcon: Icon(Icons.table_restaurant),
          label: 'Salão',
        ),
        NavigationDestination(
          icon: Icon(Icons.receipt_long_outlined),
          selectedIcon: Icon(Icons.receipt_long),
          label: 'Comandas',
        ),
      ],
    );
  }
}
