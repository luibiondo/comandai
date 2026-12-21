// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserRef _$UserRefFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['id', 'name'],
    requiredKeys: const ['id', 'name'],
    disallowNullValues: const ['id', 'name'],
  );
  return UserRef(id: json['id'] as String, name: json['name'] as String);
}

Map<String, dynamic> _$UserRefToJson(UserRef instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
};
