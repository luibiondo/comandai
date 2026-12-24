import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/comandai_api.dart';
import '../core/api_error.dart';
import '../core/dio_provider.dart';

/// Dados do restaurante (`GET /restaurant`): nome, taxa de serviço, fuso.
final restaurantProvider = FutureProvider<Restaurant>((ref) async {
  try {
    return await ComandaiApi(ref.watch(dioProvider)).restaurant
        .restaurantControllerFindOne();
  } catch (e) {
    throw toApiFailure(e);
  }
});
