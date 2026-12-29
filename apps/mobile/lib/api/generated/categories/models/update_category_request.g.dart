// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_category_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateCategoryRequest _$UpdateCategoryRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(json, disallowNullValues: const ['name', 'sortOrder']);
  return UpdateCategoryRequest(
    name: json['name'] as String?,
    sortOrder: UpdateCategoryRequest._read_sortOrder(json['sortOrder']),
    additionalProperties:
        UpdateCategoryRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateCategoryRequest._readExtras(
            UpdateCategoryRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateCategoryRequestToJson(
  UpdateCategoryRequest instance,
) => <String, dynamic>{
  'name': ?instance.name,
  'sortOrder': ?UpdateCategoryRequest._write_sortOrder(instance.sortOrder),
};
