// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'catalog_category.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CatalogCategory _$CatalogCategoryFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['id', 'name', 'sortOrder'],
    requiredKeys: const ['id', 'name', 'sortOrder'],
    disallowNullValues: const ['id', 'name', 'sortOrder'],
  );
  return CatalogCategory(
    id: json['id'] as String,
    name: json['name'] as String,
    sortOrder: CatalogCategory._read_sortOrder(json['sortOrder']),
  );
}

Map<String, dynamic> _$CatalogCategoryToJson(CatalogCategory instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'sortOrder': ?CatalogCategory._write_sortOrder(instance.sortOrder),
    };
