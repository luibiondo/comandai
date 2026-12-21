// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'category.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Category _$CategoryFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['id', 'name', 'sortOrder', 'productCount'],
    requiredKeys: const ['id', 'name', 'sortOrder', 'productCount'],
    disallowNullValues: const ['id', 'name', 'sortOrder', 'productCount'],
  );
  return Category(
    id: json['id'] as String,
    name: json['name'] as String,
    sortOrder: Category._read_sortOrder(json['sortOrder']),
    productCount: Category._read_productCount(json['productCount']),
  );
}

Map<String, dynamic> _$CategoryToJson(Category instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'sortOrder': ?Category._write_sortOrder(instance.sortOrder),
  'productCount': ?Category._write_productCount(instance.productCount),
};
