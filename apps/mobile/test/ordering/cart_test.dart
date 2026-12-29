import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/ordering/cart.dart';
import 'package:flutter_test/flutter_test.dart';

final v7 = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
);

CatalogProduct product(String id, int priceCents, {String? categoryId}) =>
    CatalogProduct(
      id: id,
      categoryId: categoryId,
      name: 'Produto $id',
      description: null,
      priceCents: priceCents,
    );

void main() {
  final a = product('a', 1200);
  final b = product('b', 350);

  test('add cria a linha com id v7; repetir soma 1 e mantém o id', () {
    var cart = const Cart().add(a);
    final id = cart.lines.single.id;
    expect(id, matches(v7));
    cart = cart.add(a).add(b);
    expect(cart.lines.map((l) => (l.productId, l.quantity)), [
      ('a', 2),
      ('b', 1),
    ]);
    expect(cart.lines.first.id, id);
    expect(cart.lines.last.id, isNot(id));
  });

  test('quantidade fica entre 1 e 99', () {
    var cart = const Cart().add(a);
    expect(cart.setQuantity('a', 0).lines.single.quantity, 1);
    expect(cart.setQuantity('a', -5).lines.single.quantity, 1);
    expect(cart.setQuantity('a', 150).lines.single.quantity, 99);
    cart = cart.setQuantity('a', 99).add(a);
    expect(cart.lines.single.quantity, 99);
  });

  test('a observação passa por trim e é cortada em 140 caracteres', () {
    var cart = const Cart().add(a);
    final id = cart.lines.single.id;
    cart = cart.setNotes('a', '  sem cebola  ');
    expect(cart.lines.single.notes, 'sem cebola');
    cart = cart.setNotes('a', '   ${'x' * 200}   ');
    expect(cart.lines.single.notes, 'x' * 140);
    cart = cart.setNotes('a', '    ');
    expect(cart.lines.single.notes, isNull);
    // emoji no limite não é partido ao meio
    cart = cart.setNotes('a', '${'x' * 139}🍕');
    expect(cart.lines.single.notes, 'x' * 139);
    expect(cart.lines.single.id, id);
  });

  test('a prévia soma quantidade × preço', () {
    final cart = const Cart().add(a).add(a).add(b).setQuantity('b', 3);
    expect(cart.estimatedSubtotalCents, 2 * 1200 + 3 * 350);
    expect(const Cart().estimatedSubtotalCents, 0);
  });

  test('remove tira a linha', () {
    final cart = const Cart().add(a).add(b).remove('a');
    expect(cart.lines.map((l) => l.productId), ['b']);
  });

  test(
    'toRequest manda id, produto, quantidade e observação de cada linha',
    () {
      final cart = const Cart().add(a).add(a).add(b).setNotes('b', ' gelada ');
      final req = cart.toRequest();
      expect(req.map((i) => i.toJson()), [
        {'id': cart.lines[0].id, 'productId': 'a', 'quantity': 2},
        {
          'id': cart.lines[1].id,
          'productId': 'b',
          'quantity': 1,
          'notes': 'gelada',
        },
      ]);
      // ids estáveis: a mesma intenção gera o mesmo lote
      expect(cart.toRequest().map((i) => i.id), req.map((i) => i.id));
    },
  );

  test('markUnavailable marca as linhas e bloqueia o envio até removê-las', () {
    var cart = const Cart().add(a).add(b);
    final ids = cart.lines.map((l) => l.id).toList();
    expect(cart.canSend, isTrue);
    cart = cart.markUnavailable(['a', 'zzz']);
    expect(cart.lines.map((l) => l.unavailable), [true, false]);
    expect(cart.lines.map((l) => l.id), ids);
    expect(cart.canSend, isFalse);
    cart = cart.remove('a');
    expect(cart.canSend, isTrue);
    expect(cart.lines.single.id, ids[1]);
  });

  test('carrinho vazio não envia; no máximo 50 linhas', () {
    expect(const Cart().canSend, isFalse);
    var cart = const Cart();
    for (var i = 0; i < 55; i++) {
      cart = cart.add(product('p$i', 100));
    }
    expect(cart.lines, hasLength(Cart.maxLines));
    expect(cart.isFull, isTrue);
    // produto já no carrinho ainda soma
    expect(cart.add(product('p0', 100)).lines.first.quantity, 2);
  });
}
