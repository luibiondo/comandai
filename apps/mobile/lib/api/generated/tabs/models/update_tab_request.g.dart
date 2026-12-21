// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_tab_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateTabRequest _$UpdateTabRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(json, disallowNullValues: const ['number']);
  return UpdateTabRequest(
    number: UpdateTabRequest._read_number(json['number']),
    diningTableId: json['diningTableId'] as String?,
    customerName: json['customerName'] as String?,
    additionalProperties:
        UpdateTabRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateTabRequest._readExtras(
            UpdateTabRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateTabRequestToJson(UpdateTabRequest instance) =>
    <String, dynamic>{
      'number': ?UpdateTabRequest._write_number(instance.number),
      'diningTableId': ?instance.diningTableId,
      'customerName': ?instance.customerName,
    };
