import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/comandai_api.dart';
import '../auth/session.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';

/// Dados do restaurante (`GET /restaurant`): nome, taxa de serviço, fuso.
///
/// AutoDispose (um erro passageiro não fica guardado) e refeito quando muda
/// o usuário logado (quem entra depois não vê o restaurante do anterior).
final restaurantProvider = FutureProvider.autoDispose<Restaurant>((ref) async {
  ref.watch(sessionProvider.select((s) => s is SignedIn ? s.me.id : null));
  try {
    return await ComandaiApi(ref.watch(dioProvider)).restaurant
        .restaurantControllerFindOne();
  } catch (e) {
    throw toApiFailure(e);
  }
});
