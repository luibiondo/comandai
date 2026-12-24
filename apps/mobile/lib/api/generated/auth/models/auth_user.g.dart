// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'auth_user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuthUser _$AuthUserFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'restaurantId', 'name', 'email', 'role'],
    disallowNullValues: const ['id', 'restaurantId', 'name', 'email', 'role'],
  );
  return AuthUser(
    id: json['id'] as String,
    restaurantId: json['restaurantId'] as String,
    name: json['name'] as String,
    email: json['email'] as String,
    role: AuthUser._read_role(json['role']),
    additionalProperties: AuthUser._extras(json, 'additionalProperties') == null
        ? const {}
        : AuthUser._readExtras(AuthUser._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$AuthUserToJson(AuthUser instance) => <String, dynamic>{
  'id': instance.id,
  'restaurantId': instance.restaurantId,
  'name': instance.name,
  'email': instance.email,
  'role': ?AuthUser._write_role(instance.role),
};
