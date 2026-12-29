// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_category_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateCategoryRequest _$CreateCategoryRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(
    json,
    requiredKeys: const ['name'],
    disallowNullValues: const ['name', 'sortOrder'],
  );
  return CreateCategoryRequest(
    name: json['name'] as String,
    sortOrder: CreateCategoryRequest._read_sortOrder(json['sortOrder']),
    additionalProperties:
        CreateCategoryRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : CreateCategoryRequest._readExtras(
            CreateCategoryRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CreateCategoryRequestToJson(
  CreateCategoryRequest instance,
) => <String, dynamic>{
  'name': instance.name,
  'sortOrder': ?CreateCategoryRequest._write_sortOrder(instance.sortOrder),
};
