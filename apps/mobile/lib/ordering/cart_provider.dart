import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/exports.dart';
import '../auth/session.dart';
import 'cart.dart';

/// Carrinho de uma comanda e se ele está travado.
class CartState {
  const CartState(this.cart, {this.locked = false});

  final Cart cart;

  /// Um envio ficou sem resposta (`NetworkFailure`) e pode ter chegado à API.
  /// Até um envio dar certo (ou o garçom descartar), o lote não muda: o
  /// reenvio manda exatamente as mesmas linhas, com os mesmos ids.
  final bool locked;
}

/// Carrinho por comanda (id), só em memória (D27): sobrevive a sair e voltar
/// para a tela durante a sessão e some quando muda o usuário logado.
final cartProvider = NotifierProvider.family<CartNotifier, CartState, String>(
  CartNotifier.new,
);

class CartNotifier extends Notifier<CartState> {
  CartNotifier(this.tabId);

  final String tabId;

  @override
  CartState build() {
    ref.watch(sessionProvider.select((s) => s is SignedIn ? s.me.id : null));
    return const CartState(Cart());
  }

  Cart get cart => state.cart;

  void add(CatalogProduct product) => _edit((c) => c.add(product));

  void setQuantity(String productId, int quantity) =>
      _edit((c) => c.setQuantity(productId, quantity));

  void setNotes(String productId, String? text) =>
      _edit((c) => c.setNotes(productId, text));

  void remove(String productId) => _edit((c) => c.remove(productId));

  /// Depois de `PRODUCT_UNAVAILABLE` (a API recusou o lote inteiro).
  void markUnavailable(List<String> productIds) =>
      state = CartState(cart.markUnavailable(productIds));

  void lock() => state = CartState(cart, locked: true);

  void unlock() => state = CartState(cart);

  /// Esvazia e destrava (pedido enviado ou descartado).
  void clear() => state = const CartState(Cart());

  /// Edições não valem com o carrinho travado.
  void _edit(Cart Function(Cart) change) {
    if (state.locked) return;
    state = CartState(change(cart));
  }
}
