import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/auth/session.dart';
import 'package:comandai_mobile/router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const me = AuthUser(
    id: 'u',
    restaurantId: 'r',
    name: 'G',
    email: 'g@x.y',
    role: AuthUserRole.employee,
  );

  test('Unknown vai para o splash', () {
    expect(redirectFor(const Unknown(), Routes.floor), Routes.splash);
    expect(redirectFor(const Unknown(), Routes.splash), isNull);
  });

  test('Offline fica no splash', () {
    expect(redirectFor(const Offline('x'), Routes.tabs), Routes.splash);
    expect(redirectFor(const Offline('x'), Routes.splash), isNull);
  });

  test('SignedOut vai para o login', () {
    expect(redirectFor(const SignedOut(), Routes.tab('x')), Routes.login);
    expect(redirectFor(const SignedOut(), Routes.login), isNull);
  });

  test('SignedIn no login ou splash vai para /', () {
    expect(redirectFor(const SignedIn(me), Routes.login), Routes.floor);
    expect(redirectFor(const SignedIn(me), Routes.splash), Routes.floor);
    expect(redirectFor(const SignedIn(me), Routes.order('x')), isNull);
  });

  test('caminhos das rotas', () {
    expect(Routes.floor, '/');
    expect(Routes.tabs, '/tabs');
    expect(Routes.tab('abc'), '/tabs/abc');
    expect(Routes.order('abc'), '/tabs/abc/order');
  });
}
