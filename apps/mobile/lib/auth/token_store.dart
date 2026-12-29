import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Onde o refresh token fica guardado. O access token nunca vem para cá:
/// fica só em memória ([AuthRepository]).
abstract class TokenStore {
  Future<String?> readRefresh();

  /// Grava o refresh token; `null` apaga.
  Future<void> writeRefresh(String? token);
}

/// [TokenStore] no armazenamento seguro do aparelho (Keystore / Keychain).
class SecureTokenStore implements TokenStore {
  SecureTokenStore([FlutterSecureStorage? storage])
      : _storage = storage ?? const FlutterSecureStorage();

  static const _key = 'refresh_token';
  final FlutterSecureStorage _storage;

  @override
  Future<String?> readRefresh() => _storage.read(key: _key);

  @override
  Future<void> writeRefresh(String? token) => token == null
      ? _storage.delete(key: _key)
      : _storage.write(key: _key, value: token);
}

final tokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());
