// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'signup_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SignupRequest _$SignupRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['restaurantName', 'name', 'email', 'password'],
    disallowNullValues: const ['restaurantName', 'name', 'email', 'password'],
  );
  return SignupRequest(
    restaurantName: json['restaurantName'] as String,
    name: json['name'] as String,
    email: json['email'] as String,
    password: json['password'] as String,
    additionalProperties:
        SignupRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : SignupRequest._readExtras(
            SignupRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SignupRequestToJson(SignupRequest instance) =>
    <String, dynamic>{
      'restaurantName': instance.restaurantName,
      'name': instance.name,
      'email': instance.email,
      'password': instance.password,
    };
