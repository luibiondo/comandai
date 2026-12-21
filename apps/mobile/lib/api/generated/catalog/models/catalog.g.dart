// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'catalog.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Catalog _$CatalogFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['categories', 'products'],
    requiredKeys: const ['categories', 'products'],
    disallowNullValues: const ['categories', 'products'],
  );
  return Catalog(
    categories: (json['categories'] as List<dynamic>)
        .map((e) => CatalogCategory.fromJson(e as Map<String, dynamic>))
        .toList(),
    products: (json['products'] as List<dynamic>)
        .map((e) => CatalogProduct.fromJson(e as Map<String, dynamic>))
        .toList(),
  );
}

Map<String, dynamic> _$CatalogToJson(Catalog instance) => <String, dynamic>{
  'categories': instance.categories.map((e) => e.toJson()).toList(),
  'products': instance.products.map((e) => e.toJson()).toList(),
};
