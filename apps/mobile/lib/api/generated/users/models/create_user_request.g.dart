// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_user_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateUserRequest _$CreateUserRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['name', 'email', 'password', 'role'],
    disallowNullValues: const ['name', 'email', 'password', 'role'],
  );
  return CreateUserRequest(
    name: json['name'] as String,
    email: json['email'] as String,
    password: json['password'] as String,
    role: CreateUserRequest._read_role(json['role']),
    additionalProperties:
        CreateUserRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : CreateUserRequest._readExtras(
            CreateUserRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CreateUserRequestToJson(CreateUserRequest instance) =>
    <String, dynamic>{
      'name': instance.name,
      'email': instance.email,
      'password': instance.password,
      'role': ?CreateUserRequest._write_role(instance.role),
    };
