// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_dining_table_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateDiningTableRequest _$UpdateDiningTableRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(json, disallowNullValues: const ['number', 'isActive']);
  return UpdateDiningTableRequest(
    number: UpdateDiningTableRequest._read_number(json['number']),
    isActive: json['isActive'] as bool?,
    additionalProperties:
        UpdateDiningTableRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateDiningTableRequest._readExtras(
            UpdateDiningTableRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateDiningTableRequestToJson(
  UpdateDiningTableRequest instance,
) => <String, dynamic>{
  'number': ?UpdateDiningTableRequest._write_number(instance.number),
  'isActive': ?instance.isActive,
};
