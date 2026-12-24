// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'error_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ErrorResponse _$ErrorResponseFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['statusCode', 'message', 'error'],
    disallowNullValues: const ['statusCode', 'code', 'error', 'productIds'],
  );
  return ErrorResponse(
    statusCode: ErrorResponse._read_statusCode(json['statusCode']),
    code: ErrorResponse._read_code(json['code']),
    message: ErrorResponse._read_message(json['message']),
    error: json['error'] as String,
    productIds: (json['productIds'] as List<dynamic>?)
        ?.map((e) => e as String)
        .toList(),
    additionalProperties:
        ErrorResponse._extras(json, 'additionalProperties') == null
        ? const {}
        : ErrorResponse._readExtras(
            ErrorResponse._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$ErrorResponseToJson(ErrorResponse instance) =>
    <String, dynamic>{
      'statusCode': ?ErrorResponse._write_statusCode(instance.statusCode),
      'code': ?ErrorResponse._write_code(instance.code),
      'message': ErrorResponse._write_message(instance.message),
      'error': instance.error,
      'productIds': ?instance.productIds,
    };
