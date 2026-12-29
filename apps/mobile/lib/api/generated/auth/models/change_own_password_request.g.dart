// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_own_password_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeOwnPasswordRequest _$ChangeOwnPasswordRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(
    json,
    requiredKeys: const ['currentPassword', 'newPassword'],
    disallowNullValues: const ['currentPassword', 'newPassword'],
  );
  return ChangeOwnPasswordRequest(
    currentPassword: json['currentPassword'] as String,
    newPassword: json['newPassword'] as String,
    additionalProperties:
        ChangeOwnPasswordRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : ChangeOwnPasswordRequest._readExtras(
            ChangeOwnPasswordRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$ChangeOwnPasswordRequestToJson(
  ChangeOwnPasswordRequest instance,
) => <String, dynamic>{
  'currentPassword': instance.currentPassword,
  'newPassword': instance.newPassword,
};
