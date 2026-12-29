// O Flutter reexporta o pacote `characters`.
import 'package:flutter/widgets.dart' show StringCharacters;

import '../api/generated/exports.dart';
import '../core/ids.dart';

/// Uma linha do carrinho: um produto. O [id] (UUID v7) nasce com a linha e
/// não muda enquanto ela existir, então todo reenvio do pedido manda o mesmo
/// id e a API não duplica o item (D6).
class CartLine {
  const CartLine({
    required this.id,
    required this.productId,
    required this.name,
    required this.unitPriceCents,
    this.quantity = 1,
    this.notes,
    this.unavailable = false,
  });

  final String id;
  final String productId;
  final String name;

  /// Preço do cardápio, só para a prévia: o preço que vale é o da API.
  final int unitPriceCents;
  final int quantity;
  final String? notes;

  /// A API recusou o produto (`PRODUCT_UNAVAILABLE`): remova para enviar.
  final bool unavailable;

  int get estimatedTotalCents => quantity * unitPriceCents;

  CartLine _copy({
    int? quantity,
    String? Function()? notes,
    bool? unavailable,
  }) => CartLine(
    id: id,
    productId: productId,
    name: name,
    unitPriceCents: unitPriceCents,
    quantity: quantity ?? this.quantity,
    notes: notes == null ? this.notes : notes(),
    unavailable: unavailable ?? this.unavailable,
  );
}

/// Carrinho de um pedido (imutável). Uma linha por produto, na ordem em que
/// foram adicionados.
class Cart {
  const Cart([this.lines = const []]);

  final List<CartLine> lines;

  static const minQuantity = 1;
  static const maxQuantity = 99;
  static const maxNotesLength = 140;

  /// Limite de itens por `POST /tabs/:id/items`.
  static const maxLines = 50;

  bool get isEmpty => lines.isEmpty;
  bool get isFull => lines.length >= maxLines;
  bool get hasUnavailable => lines.any((l) => l.unavailable);

  /// Dá para enviar: tem linha e nenhuma está marcada como indisponível.
  bool get canSend => lines.isNotEmpty && !hasUnavailable;

  /// Prévia (rotulada "estimado" na tela); o total que vale vem da API.
  int get estimatedSubtotalCents =>
      lines.fold(0, (sum, l) => sum + l.estimatedTotalCents);

  CartLine? lineOf(String productId) {
    for (final l in lines) {
      if (l.productId == productId) return l;
    }
    return null;
  }

  /// Soma 1 se o produto já está no carrinho (até 99); senão cria a linha,
  /// com id novo. Carrinho cheio ([maxLines]) não ganha linha nova.
  Cart add(CatalogProduct product) {
    final line = lineOf(product.id);
    if (line != null) return setQuantity(product.id, line.quantity + 1);
    if (isFull) return this;
    return Cart([
      ...lines,
      CartLine(
        id: newId(),
        productId: product.id,
        name: product.name,
        unitPriceCents: product.priceCents,
      ),
    ]);
  }

  Cart setQuantity(String productId, int quantity) => _update(
    productId,
    (l) => l._copy(quantity: quantity.clamp(minQuantity, maxQuantity)),
  );

  /// Trim e corte em 140 caracteres (sem partir emoji); vazia vira `null`.
  Cart setNotes(String productId, String? text) =>
      _update(productId, (l) => l._copy(notes: () => normalizeNotes(text)));

  Cart remove(String productId) => Cart([
    for (final l in lines)
      if (l.productId != productId) l,
  ]);

  /// Marca as linhas desses produtos como indisponíveis; as outras ficam
  /// como estão (inclusive o id).
  Cart markUnavailable(List<String> productIds) => Cart([
    for (final l in lines)
      productIds.contains(l.productId) ? l._copy(unavailable: true) : l,
  ]);

  /// Lote de `POST /tabs/:id/items`, com o id de cada linha.
  List<NewTabItem> toRequest() => [
    for (final l in lines)
      NewTabItem(
        id: l.id,
        productId: l.productId,
        quantity: l.quantity,
        notes: l.notes,
      ),
  ];

  Cart _update(String productId, CartLine Function(CartLine) change) =>
      Cart([for (final l in lines) l.productId == productId ? change(l) : l]);
}

/// Observação como a API aceita: trim, no máximo 140 unidades UTF-16 (o
/// `max` do Zod conta assim) sem partir um caractere, vazia vira `null`.
String? normalizeNotes(String? text) {
  final trimmed = text?.trim() ?? '';
  if (trimmed.length <= Cart.maxNotesLength) {
    return trimmed.isEmpty ? null : trimmed;
  }
  final out = StringBuffer();
  for (final c in trimmed.characters) {
    if (out.length + c.length > Cart.maxNotesLength) break;
    out.write(c);
  }
  final cut = out.toString().trim();
  return cut.isEmpty ? null : cut;
}
