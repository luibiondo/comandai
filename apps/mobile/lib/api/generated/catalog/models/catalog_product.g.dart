// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'catalog_product.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CatalogProduct _$CatalogProductFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'categoryId',
      'name',
      'description',
      'priceCents',
    ],
    disallowNullValues: const ['id', 'name', 'priceCents'],
  );
  return CatalogProduct(
    id: json['id'] as String,
    categoryId: json['categoryId'] as String?,
    name: json['name'] as String,
    description: json['description'] as String?,
    priceCents: CatalogProduct._read_priceCents(json['priceCents']),
    additionalProperties:
        CatalogProduct._extras(json, 'additionalProperties') == null
        ? const {}
        : CatalogProduct._readExtras(
            CatalogProduct._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CatalogProductToJson(CatalogProduct instance) =>
    <String, dynamic>{
      'id': instance.id,
      'categoryId': instance.categoryId,
      'name': instance.name,
      'description': instance.description,
      'priceCents': ?CatalogProduct._write_priceCents(instance.priceCents),
    };
