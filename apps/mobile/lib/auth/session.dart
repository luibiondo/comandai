import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/exports.dart';
import '../core/api_error.dart';
import '../core/messages.dart';
import 'auth_repository.dart';

export '../core/dio_provider.dart' show authDioProvider;
export 'auth_repository.dart' show AuthRepository, Me, authRepositoryProvider;

/// Estado da sessão: [Unknown] (abrindo o app), [SignedOut] ou [SignedIn].
sealed class SessionState {
  const SessionState();
}

/// Ainda restaurando a sessão salva (splash).
class Unknown extends SessionState {
  const Unknown();

  @override
  bool operator ==(Object other) => other is Unknown;

  @override
  int get hashCode => (Unknown).hashCode;
}

/// Fora da sessão. [notice] é o aviso para o login (ex.: sessão terminou).
class SignedOut extends SessionState {
  const SignedOut([this.notice]);

  final String? notice;

  @override
  bool operator ==(Object other) => other is SignedOut && other.notice == notice;

  @override
  int get hashCode => Object.hash(SignedOut, notice);

  @override
  String toString() => 'SignedOut($notice)';
}

/// Logado. O papel do usuário está em `me.role`.
class SignedIn extends SessionState {
  const SignedIn(this.me);

  final Me me;

  /// `ADMIN` usa tudo que o garçom usa e ainda cancela item fora da
  /// janela de 5 min (D31).
  bool get isAdmin => me.role == AuthUserRole.admin;

  @override
  String toString() => 'SignedIn(${me.email}, ${me.role.value})';
}

class SessionNotifier extends Notifier<SessionState> {
  late AuthRepository _repo;

  @override
  SessionState build() {
    _repo = ref.watch(authRepositoryProvider);
    return const Unknown();
  }

  /// Access token atual (só em memória).
  String? get accessToken => _repo.accessToken;

  /// Ao abrir o app: tenta o refresh salvo e carrega o usuário.
  Future<void> restore() async {
    try {
      if (!await _repo.restore()) {
        state = const SignedOut();
        return;
      }
      state = SignedIn(await _repo.me());
    } on UnauthenticatedFailure {
      state = const SignedOut();
    } on ApiFailure catch (f) {
      // Sem rede ou erro da API: vai para o login, mas o refresh salvo fica.
      state = SignedOut(messageFor(f));
    }
  }

  /// Lança [ApiFailure] se a API recusar; a tela decide a mensagem.
  Future<void> login(String email, String password) async {
    state = SignedIn(await _repo.login(email, password));
  }

  /// Renova o access token (usado pelo [AuthInterceptor]).
  Future<String> refreshAccess() => _repo.refresh();

  /// O refresh foi recusado: apaga os tokens e volta ao login com aviso.
  Future<void> expire() async {
    await _repo.clear();
    state = SignedOut(messageFor(const UnauthenticatedFailure()));
  }

  /// Sai: volta ao login na hora e revoga na API se houver rede.
  Future<void> logout() async {
    final done = _repo.logout();
    state = const SignedOut();
    await done;
  }
}

final sessionProvider =
    NotifierProvider<SessionNotifier, SessionState>(SessionNotifier.new);
