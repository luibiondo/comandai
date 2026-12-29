// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserRef _$UserRefFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'name'],
    disallowNullValues: const ['id', 'name'],
  );
  return UserRef(
    id: json['id'] as String,
    name: json['name'] as String,
    additionalProperties: UserRef._extras(json, 'additionalProperties') == null
        ? const {}
        : UserRef._readExtras(UserRef._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$UserRefToJson(UserRef instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
};
