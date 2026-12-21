// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_product_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateProductRequest _$CreateProductRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['name', 'priceCents'],
    disallowNullValues: const [
      'name',
      'description',
      'priceCents',
      'categoryId',
    ],
  );
  return CreateProductRequest(
    name: json['name'] as String,
    description: json['description'] as String?,
    priceCents: CreateProductRequest._read_priceCents(json['priceCents']),
    categoryId: json['categoryId'] as String?,
    additionalProperties:
        CreateProductRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : CreateProductRequest._readExtras(
            CreateProductRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CreateProductRequestToJson(
  CreateProductRequest instance,
) => <String, dynamic>{
  'name': instance.name,
  'description': ?instance.description,
  'priceCents': ?CreateProductRequest._write_priceCents(instance.priceCents),
  'categoryId': ?instance.categoryId,
};
