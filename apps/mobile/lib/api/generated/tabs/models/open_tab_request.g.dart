// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_tab_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenTabRequest _$OpenTabRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    disallowNullValues: const ['id', 'number', 'diningTableId', 'customerName'],
  );
  return OpenTabRequest(
    id: json['id'] as String?,
    number: OpenTabRequest._read_number(json['number']),
    diningTableId: json['diningTableId'] as String?,
    customerName: json['customerName'] as String?,
    additionalProperties:
        OpenTabRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : OpenTabRequest._readExtras(
            OpenTabRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$OpenTabRequestToJson(OpenTabRequest instance) =>
    <String, dynamic>{
      'id': ?instance.id,
      'number': ?OpenTabRequest._write_number(instance.number),
      'diningTableId': ?instance.diningTableId,
      'customerName': ?instance.customerName,
    };
