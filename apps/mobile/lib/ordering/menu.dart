import '../api/generated/exports.dart';

/// Um grupo do cardápio na tela.
class MenuSection {
  const MenuSection(this.title, this.products);

  final String title;
  final List<CatalogProduct> products;
}

/// Título do grupo dos produtos sem categoria (fica por último).
const uncategorizedTitle = 'Outros';

/// Cardápio agrupado por categoria (`sortOrder`, depois nome), com os
/// produtos sem categoria (ou de categoria desconhecida) em "Outros", por
/// último. [query] filtra pelo nome sem diferenciar maiúsculas nem acentos.
/// Grupos vazios somem.
List<MenuSection> menuSections(Catalog catalog, String query) {
  final q = foldForSearch(query.trim());
  final products = [
    for (final p in catalog.products)
      if (q.isEmpty || foldForSearch(p.name).contains(q)) p,
  ];
  final categories = [...catalog.categories]
    ..sort((a, b) {
      final bySort = a.sortOrder.compareTo(b.sortOrder);
      return bySort != 0 ? bySort : a.name.compareTo(b.name);
    });
  final known = {for (final c in categories) c.id};
  return [
    for (final c in categories)
      MenuSection(c.name, [
        for (final p in products)
          if (p.categoryId == c.id) p,
      ]),
    MenuSection(uncategorizedTitle, [
      for (final p in products)
        if (!known.contains(p.categoryId)) p,
    ]),
  ].where((s) => s.products.isNotEmpty).toList();
}

const _accents = {
  'á': 'a', 'à': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a', //
  'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', //
  'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i', //
  'ó': 'o', 'ò': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o', //
  'ú': 'u', 'ù': 'u', 'û': 'u', 'ü': 'u', //
  'ç': 'c', 'ñ': 'n',
};

/// Minúsculas e sem os acentos do português, para a busca.
String foldForSearch(String text) {
  final lower = text.toLowerCase();
  final out = StringBuffer();
  for (final rune in lower.runes) {
    final c = String.fromCharCode(rune);
    out.write(_accents[c] ?? c);
  }
  return out.toString();
}
