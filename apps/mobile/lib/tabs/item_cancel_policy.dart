import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/exports.dart';

/// Relógio do aparelho. Os testes trocam por um horário fixo.
final clockProvider = Provider<DateTime Function()>((ref) => DateTime.now);

/// Janela em que o garçom ainda cancela um item que lançou (D2).
const itemCancelWindow = Duration(minutes: 5);

/// Se a tela oferece "Cancelar item" para [item].
///
/// Só esconde o botão: o relógio do aparelho pode estar errado e quem decide
/// é a API (`CANCEL_WINDOW_EXPIRED`). Por isso um `createdAt` no futuro
/// (relógio atrasado) conta como dentro da janela. `ADMIN` cancela sempre
/// (D31); papel desconhecido vale como `EMPLOYEE`.
bool canOfferItemCancel(TabItem item, AuthUserRole role, DateTime now) {
  if (item.canceledAt != null) return false;
  if (role == AuthUserRole.admin) return true;
  return now.difference(item.createdAt) < itemCancelWindow;
}
