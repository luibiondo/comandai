import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'auth/login_screen.dart';
import 'auth/session.dart';
import 'auth/splash_screen.dart';
import 'floor/floor_screen.dart';
import 'ordering/order_screen.dart';
import 'tabs/open_tabs_screen.dart';
import 'tabs/tab_screen.dart';

/// Caminhos e nomes das rotas.
abstract final class Routes {
  static const splash = '/splash';
  static const login = '/login';
  static const floor = '/';
  static const tabs = '/tabs';
  static String tab(String id) => '/tabs/$id';
  static String order(String id) => '/tabs/$id/order';

  // nomes para `context.goNamed` / `pushNamed` (parâmetro `id`)
  static const splashName = 'splash';
  static const loginName = 'login';
  static const floorName = 'floor';
  static const tabsName = 'tabs';
  static const tabName = 'tab';
  static const orderName = 'order';
}

/// Para onde a sessão manda quem está em [location] (`null` = fica).
String? redirectFor(SessionState session, String location) => switch (session) {
      Unknown() || Offline() => location == Routes.splash ? null : Routes.splash,
      SignedOut() => location == Routes.login ? null : Routes.login,
      SignedIn() => location == Routes.login || location == Routes.splash
          ? Routes.floor
          : null,
    };

final routerProvider = Provider<GoRouter>((ref) {
  final session = ValueNotifier<SessionState>(ref.read(sessionProvider));
  ref.listen(sessionProvider, (_, next) => session.value = next);

  final router = GoRouter(
    initialLocation: Routes.splash,
    refreshListenable: session,
    redirect: (context, state) => redirectFor(session.value, state.matchedLocation),
    routes: [
      GoRoute(
        path: Routes.splash,
        name: Routes.splashName,
        builder: (_, _) => const SplashScreen(),
      ),
      GoRoute(
        path: Routes.login,
        name: Routes.loginName,
        builder: (_, _) => const LoginScreen(),
      ),
      GoRoute(
        path: Routes.floor,
        name: Routes.floorName,
        builder: (_, _) => const FloorScreen(),
      ),
      GoRoute(
        path: Routes.tabs,
        name: Routes.tabsName,
        builder: (_, state) => OpenTabsScreen(
          diningTableId: state.uri.queryParameters['diningTableId'],
        ),
        routes: [
          GoRoute(
            path: ':id',
            name: Routes.tabName,
            builder: (_, state) => TabScreen(tabId: state.pathParameters['id']!),
            routes: [
              GoRoute(
                path: 'order',
                name: Routes.orderName,
                builder: (_, state) =>
                    OrderScreen(tabId: state.pathParameters['id']!),
              ),
            ],
          ),
        ],
      ),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    session.dispose();
  });
  return router;
});
