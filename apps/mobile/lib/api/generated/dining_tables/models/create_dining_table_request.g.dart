// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_dining_table_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateDiningTableRequest _$CreateDiningTableRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(
    json,
    requiredKeys: const ['number'],
    disallowNullValues: const ['number'],
  );
  return CreateDiningTableRequest(
    number: CreateDiningTableRequest._read_number(json['number']),
    additionalProperties:
        CreateDiningTableRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : CreateDiningTableRequest._readExtras(
            CreateDiningTableRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CreateDiningTableRequestToJson(
  CreateDiningTableRequest instance,
) => <String, dynamic>{
  'number': ?CreateDiningTableRequest._write_number(instance.number),
};
