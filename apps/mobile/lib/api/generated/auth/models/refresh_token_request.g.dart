// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refresh_token_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefreshTokenRequest _$RefreshTokenRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['refreshToken'],
    disallowNullValues: const ['refreshToken'],
  );
  return RefreshTokenRequest(
    refreshToken: json['refreshToken'] as String,
    additionalProperties:
        RefreshTokenRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : RefreshTokenRequest._readExtras(
            RefreshTokenRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$RefreshTokenRequestToJson(
  RefreshTokenRequest instance,
) => <String, dynamic>{'refreshToken': instance.refreshToken};
