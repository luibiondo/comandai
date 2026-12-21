// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'product.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Product _$ProductFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const [
      'id',
      'categoryId',
      'name',
      'description',
      'priceCents',
      'isActive',
      'createdAt',
      'updatedAt',
    ],
    requiredKeys: const [
      'id',
      'categoryId',
      'name',
      'description',
      'priceCents',
      'isActive',
      'createdAt',
      'updatedAt',
    ],
    disallowNullValues: const [
      'id',
      'name',
      'priceCents',
      'isActive',
      'createdAt',
      'updatedAt',
    ],
  );
  return Product(
    id: json['id'] as String,
    categoryId: json['categoryId'] as String?,
    name: json['name'] as String,
    description: json['description'] as String?,
    priceCents: Product._read_priceCents(json['priceCents']),
    isActive: json['isActive'] as bool,
    createdAt: Product._read_createdAt(json['createdAt']),
    updatedAt: Product._read_updatedAt(json['updatedAt']),
  );
}

Map<String, dynamic> _$ProductToJson(Product instance) => <String, dynamic>{
  'id': instance.id,
  'categoryId': instance.categoryId,
  'name': instance.name,
  'description': instance.description,
  'priceCents': ?Product._write_priceCents(instance.priceCents),
  'isActive': instance.isActive,
  'createdAt': ?Product._write_createdAt(instance.createdAt),
  'updatedAt': ?Product._write_updatedAt(instance.updatedAt),
};
