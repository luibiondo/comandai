// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

User _$UserFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'restaurantId',
      'name',
      'email',
      'role',
      'isActive',
      'createdAt',
    ],
    disallowNullValues: const [
      'id',
      'restaurantId',
      'name',
      'email',
      'role',
      'isActive',
      'createdAt',
    ],
  );
  return User(
    id: json['id'] as String,
    restaurantId: json['restaurantId'] as String,
    name: json['name'] as String,
    email: json['email'] as String,
    role: User._read_role(json['role']),
    isActive: json['isActive'] as bool,
    createdAt: User._read_createdAt(json['createdAt']),
    additionalProperties: User._extras(json, 'additionalProperties') == null
        ? const {}
        : User._readExtras(User._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$UserToJson(User instance) => <String, dynamic>{
  'id': instance.id,
  'restaurantId': instance.restaurantId,
  'name': instance.name,
  'email': instance.email,
  'role': ?User._write_role(instance.role),
  'isActive': instance.isActive,
  'createdAt': ?User._write_createdAt(instance.createdAt),
};
