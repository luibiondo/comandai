// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'login_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LoginResponse _$LoginResponseFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'accessToken',
      'refreshToken',
      'tokenType',
      'expiresIn',
      'user',
    ],
    disallowNullValues: const [
      'accessToken',
      'refreshToken',
      'tokenType',
      'expiresIn',
      'user',
    ],
  );
  return LoginResponse(
    accessToken: json['accessToken'] as String,
    refreshToken: json['refreshToken'] as String,
    tokenType: LoginResponse._read_tokenType(json['tokenType']),
    expiresIn: LoginResponse._read_expiresIn(json['expiresIn']),
    user: AuthUser.fromJson(json['user'] as Map<String, dynamic>),
    additionalProperties:
        LoginResponse._extras(json, 'additionalProperties') == null
        ? const {}
        : LoginResponse._readExtras(
            LoginResponse._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$LoginResponseToJson(LoginResponse instance) =>
    <String, dynamic>{
      'accessToken': instance.accessToken,
      'refreshToken': instance.refreshToken,
      'tokenType': ?LoginResponse._write_tokenType(instance.tokenType),
      'expiresIn': ?LoginResponse._write_expiresIn(instance.expiresIn),
      'user': instance.user.toJson(),
    };
