// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'token_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TokenResponse _$TokenResponseFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const [
      'accessToken',
      'refreshToken',
      'tokenType',
      'expiresIn',
    ],
    requiredKeys: const [
      'accessToken',
      'refreshToken',
      'tokenType',
      'expiresIn',
    ],
    disallowNullValues: const [
      'accessToken',
      'refreshToken',
      'tokenType',
      'expiresIn',
    ],
  );
  return TokenResponse(
    accessToken: json['accessToken'] as String,
    refreshToken: json['refreshToken'] as String,
    tokenType: TokenResponse._read_tokenType(json['tokenType']),
    expiresIn: TokenResponse._read_expiresIn(json['expiresIn']),
  );
}

Map<String, dynamic> _$TokenResponseToJson(TokenResponse instance) =>
    <String, dynamic>{
      'accessToken': instance.accessToken,
      'refreshToken': instance.refreshToken,
      'tokenType': ?TokenResponse._write_tokenType(instance.tokenType),
      'expiresIn': ?TokenResponse._write_expiresIn(instance.expiresIn),
    };
