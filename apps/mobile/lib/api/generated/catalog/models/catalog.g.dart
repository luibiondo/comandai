// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'catalog.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Catalog _$CatalogFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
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
    additionalProperties: Catalog._extras(json, 'additionalProperties') == null
        ? const {}
        : Catalog._readExtras(Catalog._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$CatalogToJson(Catalog instance) => <String, dynamic>{
  'categories': instance.categories.map((e) => e.toJson()).toList(),
  'products': instance.products.map((e) => e.toJson()).toList(),
};
