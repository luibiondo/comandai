import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/comandai_api.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';
import 'token_store.dart';

/// Usuário logado (`GET /auth/me`). O papel está em `role`
/// ([AuthUserRole.admin] ou [AuthUserRole.employee]).
typedef Me = AuthUser;

/// Fala com `/auth/*`. Guarda o access token só em memória e o refresh
/// token no [TokenStore]. Todos os erros saem como [ApiFailure].
class AuthRepository {
  AuthRepository(this._api, this._store);

  final ComandaiApi _api;
  final TokenStore _store;
  String? _access;

  /// Muda a cada login, logout ou limpeza. Um refresh que volta depois de
  /// um logout vê a mudança e não grava nada (não ressuscita a sessão).
  int _epoch = 0;

  String? get accessToken => _access;

  Future<Me> login(String email, String password) async {
    try {
      final r = await _api.auth.authControllerLogin(
        body: LoginRequest(email: email, password: password),
      );
      _epoch++;
      await _store.writeRefresh(r.refreshToken);
      _access = r.accessToken;
      return r.user;
    } catch (e) {
      throw toApiFailure(e);
    }
  }

  /// Renova o access token com o refresh salvo. `false` se não há refresh
  /// salvo (sem chamar a rede). Refresh recusado lança
  /// [UnauthenticatedFailure] (token apagado); sem rede ou 5xx lança o
  /// [ApiFailure] e mantém o token.
  Future<bool> restore() async {
    if (await _store.readRefresh() == null) return false;
    await refresh();
    return true;
  }

  /// `POST /auth/refresh`: grava o refresh novo (rotação) e devolve o
  /// access token novo. Refresh ausente ou recusado (401/400) apaga o
  /// token e lança [UnauthenticatedFailure].
  Future<String> refresh() async {
    final epoch = _epoch;
    final token = await _store.readRefresh();
    if (token == null) throw const UnauthenticatedFailure();
    try {
      final r = await _api.auth.authControllerRefresh(
        body: RefreshTokenRequest(refreshToken: token),
      );
      // Logout (ou outra limpeza) enquanto o refresh estava no ar: descarta.
      if (epoch != _epoch) throw const UnauthenticatedFailure();
      // A API já invalidou `token` (rotação). Se esta gravação falhar ou o
      // app morrer entre a resposta e a gravação, o token antigo continua
      // salvo: reapresentá-lo em até 30 s é aceito pela janela de reuso da
      // API (devolve um par novo), então a sessão sobrevive. Depois disso a
      // família é revogada e o garçom entra de novo.
      await _store.writeRefresh(r.refreshToken);
      _access = r.accessToken;
      return r.accessToken;
    } on UnauthenticatedFailure {
      rethrow;
    } catch (e) {
      if (epoch != _epoch) throw const UnauthenticatedFailure();
      final f = toApiFailure(e);
      if (f is ApiError && (f.status == 401 || f.status == 400)) {
        await clear();
        throw const UnauthenticatedFailure();
      }
      throw f;
    }
  }

  Future<Me> me() async {
    try {
      return await _api.auth.authControllerMe(
        options: Options(headers: {'Authorization': 'Bearer $_access'}),
      );
    } catch (e) {
      final f = toApiFailure(e);
      if (f is ApiError && f.status == 401) {
        await clear();
        throw const UnauthenticatedFailure();
      }
      throw f;
    }
  }

  /// Esquece a sessão local e tenta revogar a família na API. Falha de
  /// rede é ignorada: o aparelho sai de qualquer jeito.
  Future<void> logout() async {
    _access = null;
    _epoch++;
    final String? token;
    try {
      token = await _store.readRefresh();
      await _store.writeRefresh(null);
    } catch (_) {
      return; // storage indisponível: a sessão em memória já acabou
    }
    if (token == null) return;
    try {
      await _api.auth.authControllerLogout(
        body: RefreshTokenRequest(refreshToken: token),
      );
    } catch (_) {
      // sem rede ou token já revogado: nada a fazer
    }
  }

  /// Apaga os tokens sem chamar a API. Falha do storage (ex.: Keystore)
  /// é engolida: a sessão em memória acaba de qualquer jeito.
  Future<void> clear() async {
    _access = null;
    _epoch++;
    try {
      await _store.writeRefresh(null);
    } catch (_) {}
  }
}

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    ComandaiApi(ref.watch(authDioProvider)),
    ref.watch(tokenStoreProvider),
  ),
);
