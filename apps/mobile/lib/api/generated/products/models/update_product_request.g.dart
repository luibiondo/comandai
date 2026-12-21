// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_product_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateProductRequest _$UpdateProductRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    disallowNullValues: const ['name', 'priceCents', 'isActive'],
  );
  return UpdateProductRequest(
    name: json['name'] as String?,
    description: json['description'] as String?,
    priceCents: UpdateProductRequest._read_priceCents(json['priceCents']),
    categoryId: json['categoryId'] as String?,
    isActive: json['isActive'] as bool?,
    additionalProperties:
        UpdateProductRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateProductRequest._readExtras(
            UpdateProductRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateProductRequestToJson(
  UpdateProductRequest instance,
) => <String, dynamic>{
  'name': ?instance.name,
  'description': ?instance.description,
  'priceCents': ?UpdateProductRequest._write_priceCents(instance.priceCents),
  'categoryId': ?instance.categoryId,
  'isActive': ?instance.isActive,
};
