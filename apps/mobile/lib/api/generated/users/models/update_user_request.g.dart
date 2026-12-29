// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_user_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateUserRequest _$UpdateUserRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(json, disallowNullValues: const ['name', 'role', 'isActive']);
  return UpdateUserRequest(
    name: json['name'] as String?,
    role: UpdateUserRequest._read_role(json['role']),
    isActive: json['isActive'] as bool?,
    additionalProperties:
        UpdateUserRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateUserRequest._readExtras(
            UpdateUserRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateUserRequestToJson(UpdateUserRequest instance) =>
    <String, dynamic>{
      'name': ?instance.name,
      'role': ?UpdateUserRequest._write_role(instance.role),
      'isActive': ?instance.isActive,
    };
