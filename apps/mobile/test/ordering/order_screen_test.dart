import 'dart:async';

import 'package:comandai_mobile/api/generated/exports.dart';
import 'package:comandai_mobile/core/api_error.dart';
import 'package:comandai_mobile/core/money.dart';
import 'package:comandai_mobile/floor/restaurant_provider.dart';
import 'package:comandai_mobile/ordering/cart_provider.dart';
import 'package:comandai_mobile/ordering/catalog_repository.dart';
import 'package:comandai_mobile/ordering/order_screen.dart';
import 'package:comandai_mobile/tabs/tab_screen.dart';
import 'package:comandai_mobile/tabs/tabs_repository.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import '../tabs/tab_test_app.dart';
import 'catalog_repository_test.dart' show catalogJson;

class MockCatalog extends Mock implements CatalogRepository {}

const pudim = '01a2329a-e016-77d8-8d60-f5280f81c087';
const agua = '01a2329a-df97-72a0-8ed9-1ac460b93da3';
const smoke = '01a298ba-dc04-7609-96ad-acadd7550448';

/// Servidor falso de comandas: grava cada item uma vez por `id` (como a API,
/// D6) e devolve a comanda atual. [beforeReply] pode lançar depois de gravar
/// (resposta perdida) ou antes (recusa).
class ServerTabs extends Fake implements TabsRepository {
  ServerTabs(this.catalog);

  final Catalog catalog;
  final json = fixtureJson('tab_open_with_items');
  final calls = <List<NewTabItem>>[];
  Future<void> Function(int call)? beforeApply;
  Future<void> Function(int call)? beforeReply;

  List<Map<String, Object?>> get items =>
      (json['items']! as List).cast<Map<String, Object?>>();

  String get id => json['id']! as String;

  TabDetail get current => TabDetail.fromJson(json);

  @override
  Future<TabDetail> get(String id) async => current;

  @override
  Future<TabDetail> addItems(String id, List<NewTabItem> batch) async {
    calls.add(batch);
    final n = calls.length;
    await beforeApply?.call(n);
    final template = items.first;
    for (final item in batch) {
      if (items.any((i) => i['id'] == item.id)) continue;
      final p = catalog.products.firstWhere((p) => p.id == item.productId);
      items.add({
        ...template,
        'id': item.id,
        'productId': p.id,
        'productName': p.name,
        'quantity': item.quantity,
        'unitPriceCents': p.priceCents,
        'totalCents': p.priceCents * item.quantity,
        'notes': item.notes,
      });
    }
    await beforeReply?.call(n);
    return current;
  }
}

void main() {
  final catalog = Catalog.fromJson(catalogJson());
  late MockCatalog catalogRepo;
  late ServerTabs tabs;

  setUp(() {
    catalogRepo = MockCatalog();
    when(() => catalogRepo.load()).thenAnswer((_) => Stream.value(catalog));
    tabs = ServerTabs(catalog);
  });

  Future<GoRouter> pumpApp(WidgetTester tester, {bool openOrder = true}) async {
    tester.view.physicalSize = const Size(800, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final router = GoRouter(
      initialLocation: '/tabs/${tabs.id}',
      routes: [
        GoRoute(
          path: '/tabs/:id',
          builder: (_, s) => TabScreen(tabId: s.pathParameters['id']!),
          routes: [
            GoRoute(
              path: 'order',
              builder: (_, s) => OrderScreen(tabId: s.pathParameters['id']!),
            ),
          ],
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: null,
        overrides: [
          catalogRepositoryProvider.overrideWithValue(catalogRepo),
          tabsRepositoryProvider.overrideWithValue(tabs),
          restaurantProvider.overrideWith(
            (ref) => Restaurant.fromJson(fixtureJson('restaurant')),
          ),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    if (openOrder) await enterOrder(tester);
    return router;
  }

  Future<void> tapProduct(WidgetTester tester, String id) async {
    await tester.tap(find.byKey(Key('product-$id')));
    await tester.pumpAndSettle();
  }

  int quantityOf(WidgetTester tester, String productId) => int.parse(
    tester.widget<Text>(find.byKey(Key('line-qty-$productId'))).data!,
  );

  ProviderContainer container(WidgetTester tester) =>
      ProviderScope.containerOf(tester.element(find.byType(Navigator).first));

  Future<void> send(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('send-order')));
    await tester.pumpAndSettle();
  }

  group('cardápio', () {
    testWidgets('agrupado por categoria (sortOrder), sem categoria em Outros', (
      tester,
    ) async {
      await pumpApp(tester);
      final y = [
        for (final h in ['Bebidas', 'Pratos', 'Sobremesas', 'Outros'])
          tester.getTopLeft(find.text(h)).dy,
      ];
      expect(y, orderedEquals([...y]..sort()));
      final smokeY = tester
          .getTopLeft(find.byKey(const Key('product-$smoke')))
          .dy;
      expect(smokeY, greaterThan(y.last));
      final pudimY = tester
          .getTopLeft(find.byKey(const Key('product-$pudim')))
          .dy;
      expect(pudimY, inExclusiveRange(y[2], y[3]));
    });

    testWidgets('a busca filtra por nome sem diferenciar maiúsculas', (
      tester,
    ) async {
      await pumpApp(tester);
      await tester.enterText(find.byKey(const Key('menu-search')), 'PUD');
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('product-$pudim')), findsOneWidget);
      expect(find.byKey(const Key('product-$agua')), findsNothing);
      expect(find.text('Bebidas'), findsNothing);

      await tester.enterText(find.byKey(const Key('menu-search')), 'cafe');
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('product-$smoke')), findsOneWidget);
      expect(find.byKey(const Key('product-$pudim')), findsNothing);
    });

    testWidgets('sem rede e sem cache mostra o erro com Tentar de novo', (
      tester,
    ) async {
      when(() => catalogRepo.load())
          .thenAnswer((_) => Stream.error(const NetworkFailure()));
      await pumpApp(tester);
      expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
      when(() => catalogRepo.load()).thenAnswer((_) => Stream.value(catalog));
      await tester.tap(find.text('Tentar de novo'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('product-$pudim')), findsOneWidget);
    });
  });

  group('carrinho', () {
    testWidgets('tocar soma, −/+ ajustam e a prévia aparece como estimado', (
      tester,
    ) async {
      await pumpApp(tester);
      expect(find.byKey(const Key('send-order')), findsNothing);
      await tapProduct(tester, pudim);
      await tapProduct(tester, pudim);
      await tapProduct(tester, agua);
      expect(quantityOf(tester, pudim), 2);
      await tester.tap(find.byKey(const Key('line-plus-$agua')));
      await tester.pumpAndSettle();
      expect(quantityOf(tester, agua), 2);
      await tester.tap(find.byKey(const Key('line-minus-$pudim')));
      await tester.pumpAndSettle();
      expect(quantityOf(tester, pudim), 1);
      expect(find.textContaining('estimado'), findsOneWidget);
      expect(find.text(formatCents(1400 + 2 * 500)), findsOneWidget);

      await tester.tap(find.byKey(const Key('line-remove-$agua')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('line-$agua')), findsNothing);
      expect(find.text(formatCents(1400)), findsWidgets);
    });

    testWidgets('observação: trim e vazia não vai', (tester) async {
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await tester.tap(find.byKey(const Key('line-notes-$pudim')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('notes-field')),
        '  sem calda ',
      );
      await tester.tap(find.text('Salvar'));
      await tester.pumpAndSettle();
      expect(find.text('sem calda'), findsOneWidget);
      await send(tester);
      expect(tabs.calls.single.single.notes, 'sem calda');
    });

    testWidgets('o carrinho continua ao sair e voltar para o pedido', (
      tester,
    ) async {
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(find.text('Comanda nº 1'), findsOneWidget);
      await enterOrder(tester);
      expect(quantityOf(tester, pudim), 1);
    });
  });

  group('envio', () {
    testWidgets(
      'Enviar pedido manda um lote com os ids das linhas; no sucesso limpa '
      'o carrinho e volta para a comanda atualizada',
      (tester) async {
        await pumpApp(tester);
        await tapProduct(tester, pudim);
        await tapProduct(tester, agua);
        final lines = container(tester).read(cartProvider(tabs.id)).cart.lines;
        await send(tester);

        final batch = tabs.calls.single;
        expect(batch.map((i) => i.id), lines.map((l) => l.id));
        expect(batch.map((i) => (i.productId, i.quantity)), [
          (pudim, 1),
          (agua, 1),
        ]);
        expect(find.text('Comanda nº 1'), findsOneWidget);
        expect(find.textContaining('Pudim'), findsOneWidget);
        expect(
          container(tester).read(cartProvider(tabs.id)).cart.lines,
          isEmpty,
        );
      },
    );

    testWidgets(
      'rede cai depois de gravar: o carrinho trava e o reenvio usa os '
      'mesmos ids, sem duplicar itens',
      (tester) async {
        tabs.beforeReply = (n) async {
          if (n == 1) throw const NetworkFailure();
        };
        await pumpApp(tester);
        await tapProduct(tester, pudim);
        await tapProduct(tester, agua);
        await tapProduct(tester, agua);
        await send(tester);

        expect(find.text('Sem conexão. Tente de novo.'), findsOneWidget);
        expect(find.text('Tentar de novo'), findsOneWidget);
        expect(find.text('Descartar pedido'), findsOneWidget);
        // travado: nada muda o lote
        await tapProduct(tester, pudim);
        expect(quantityOf(tester, pudim), 1);
        await tester.tap(find.byKey(const Key('line-plus-$agua')));
        await tester.tap(find.byKey(const Key('line-remove-$agua')));
        await tester.pumpAndSettle();
        expect(quantityOf(tester, agua), 2);
        expect(find.byKey(const Key('line-notes-$agua')), findsOneWidget);
        final notes = tester.widget<IconButton>(
          find.byKey(const Key('line-notes-$agua')),
        );
        expect(notes.onPressed, isNull);

        await send(tester);
        expect(tabs.calls, hasLength(2));
        expect(
          tabs.calls[1].map((i) => i.toJson()),
          tabs.calls[0].map((i) => i.toJson()),
        );
        expect(tabs.items, hasLength(3 + 2));
        expect(find.text('Comanda nº 1'), findsOneWidget);
        expect(container(tester).read(cartProvider(tabs.id)).locked, isFalse);
      },
    );

    testWidgets('travado continua travado ao sair e voltar', (tester) async {
      tabs.beforeApply = (_) async => throw const NetworkFailure();
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      await tester.pageBack();
      await tester.pumpAndSettle();
      await enterOrder(tester);
      expect(find.text('Tentar de novo'), findsOneWidget);
      await tapProduct(tester, pudim);
      expect(quantityOf(tester, pudim), 1);
    });

    testWidgets('Descartar pedido pede confirmação, limpa e volta à comanda', (
      tester,
    ) async {
      tabs.beforeApply = (_) async => throw const NetworkFailure();
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      await tester.tap(find.text('Descartar pedido'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Voltar'));
      await tester.pumpAndSettle();
      expect(quantityOf(tester, pudim), 1);

      await tester.tap(find.text('Descartar pedido'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Descartar'));
      await tester.pumpAndSettle();
      expect(find.text('Comanda nº 1'), findsOneWidget);
      final state = container(tester).read(cartProvider(tabs.id));
      expect(state.cart.lines, isEmpty);
      expect(state.locked, isFalse);
    });

    testWidgets('erro da API destrava o carrinho', (tester) async {
      tabs.beforeApply = (n) async {
        if (n == 1) throw const NetworkFailure();
        if (n == 2) {
          throw const ApiError(409, ApiErrorCode.idConflict, 'x', []);
        }
      };
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      await send(tester);
      expect(find.text('Algo deu errado. Tente de novo.'), findsOneWidget);
      expect(container(tester).read(cartProvider(tabs.id)).locked, isFalse);
      await tapProduct(tester, pudim);
      expect(quantityOf(tester, pudim), 2);
    });

    testWidgets('erro passageiro no reenvio (500) mantém o carrinho travado', (
      tester,
    ) async {
      tabs.beforeApply = (n) async {
        if (n == 1) throw const NetworkFailure();
        throw const ApiError(500, ApiErrorCode.unknown, 'x', []);
      };
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      await send(tester);
      expect(container(tester).read(cartProvider(tabs.id)).locked, isTrue);
      expect(find.text('Tentar de novo'), findsOneWidget);
    });

    testWidgets(
      '500 na primeira tentativa trava (pode ter gravado) e o reenvio manda '
      'o mesmo JSON',
      (tester) async {
        tabs.beforeReply = (n) async {
          if (n == 1) throw const ApiError(500, ApiErrorCode.unknown, 'x', []);
        };
        await pumpApp(tester);
        await tapProduct(tester, pudim);
        await send(tester);
        expect(container(tester).read(cartProvider(tabs.id)).locked, isTrue);
        expect(find.text('Tentar de novo'), findsOneWidget);
        await tester.tap(find.byKey(const Key('line-plus-$pudim')));
        await tester.pumpAndSettle();
        expect(quantityOf(tester, pudim), 1);

        await send(tester);
        expect(tabs.calls, hasLength(2));
        expect(
          tabs.calls[1].map((i) => i.toJson()),
          tabs.calls[0].map((i) => i.toJson()),
        );
        expect(find.text('Comanda nº 1'), findsOneWidget);
      },
    );

    testWidgets('resposta ilegível na primeira tentativa (status 0) trava', (
      tester,
    ) async {
      tabs.beforeReply = (n) async {
        if (n == 1) throw const ApiError(0, ApiErrorCode.unknown, '', []);
      };
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      expect(container(tester).read(cartProvider(tabs.id)).locked, isTrue);
      expect(find.text('Tentar de novo'), findsOneWidget);
    });

    testWidgets('recusa de negócio na primeira tentativa não trava', (
      tester,
    ) async {
      tabs.beforeApply = (_) async =>
          throw const ApiError(409, ApiErrorCode.idConflict, 'x', []);
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await send(tester);
      expect(container(tester).read(cartProvider(tabs.id)).locked, isFalse);
      expect(find.text('Enviar pedido'), findsOneWidget);
    });

    testWidgets('não dá para sair da tela durante o envio', (tester) async {
      final reply = Completer<void>();
      tabs.beforeReply = (_) => reply.future;
      await pumpApp(tester);
      await tapProduct(tester, pudim);
      await tester.tap(find.byKey(const Key('send-order')));
      await tester.pump();
      await tester.binding.handlePopRoute();
      await tester.pump();
      expect(find.byType(OrderScreen), findsOneWidget);
      reply.complete();
      await tester.pumpAndSettle();
      expect(find.text('Comanda nº 1'), findsOneWidget);
    });

    testWidgets(
      'PRODUCT_UNAVAILABLE marca as linhas, recarrega o cardápio, mantém as '
      'outras e só reenvia depois de remover as marcadas',
      (tester) async {
        tabs.beforeApply = (n) async {
          if (n == 1) {
            throw const ApiError(422, ApiErrorCode.productUnavailable, 'x', [
              pudim,
            ]);
          }
        };
        await pumpApp(tester);
        await tapProduct(tester, pudim);
        await tapProduct(tester, agua);
        final before = container(tester).read(cartProvider(tabs.id)).cart.lines;
        await send(tester);

        expect(
          find.text('Alguns produtos não estão mais disponíveis.'),
          findsOneWidget,
        );
        expect(
          find.descendant(
            of: find.byKey(const Key('line-$pudim')),
            matching: find.text('Indisponível'),
          ),
          findsOneWidget,
        );
        expect(find.byKey(const Key('line-$agua')), findsOneWidget);
        verify(() => catalogRepo.load()).called(2);
        final button = tester.widget<FilledButton>(
          find.byKey(const Key('send-order')),
        );
        expect(button.onPressed, isNull);

        await tester.tap(find.byKey(const Key('line-remove-$pudim')));
        await tester.pumpAndSettle();
        await send(tester);
        expect(tabs.calls, hasLength(2));
        expect(tabs.calls[1].map((i) => i.id), [before[1].id]);
        expect(find.text('Comanda nº 1'), findsOneWidget);
      },
    );

    testWidgets(
      'TAB_NOT_OPEN avisa, volta para a comanda e guarda o carrinho',
      (tester) async {
        tabs.beforeApply = (_) async =>
            throw const ApiError(409, ApiErrorCode.tabNotOpen, 'x', []);
        await pumpApp(tester);
        await tapProduct(tester, pudim);
        await send(tester);
        expect(find.text('Esta comanda não está mais aberta.'), findsOneWidget);
        expect(find.text('Comanda nº 1'), findsOneWidget);
        expect(find.byType(OrderScreen), findsNothing);
        final state = container(tester).read(cartProvider(tabs.id));
        expect(state.cart.lines, hasLength(1));
        expect(state.locked, isFalse);
      },
    );
  });
}

Future<void> enterOrder(WidgetTester tester) async {
  await tester.tap(find.text('Lançar itens'));
  await tester.pumpAndSettle();
}
