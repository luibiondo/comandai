// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_password_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetPasswordRequest _$SetPasswordRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['password'],
    disallowNullValues: const ['password'],
  );
  return SetPasswordRequest(
    password: json['password'] as String,
    additionalProperties:
        SetPasswordRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : SetPasswordRequest._readExtras(
            SetPasswordRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SetPasswordRequestToJson(SetPasswordRequest instance) =>
    <String, dynamic>{'password': instance.password};
