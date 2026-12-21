// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dining_table_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiningTableRef _$DiningTableRefFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'number'],
    disallowNullValues: const ['id', 'number'],
  );
  return DiningTableRef(
    id: json['id'] as String,
    number: DiningTableRef._read_number(json['number']),
    additionalProperties:
        DiningTableRef._extras(json, 'additionalProperties') == null
        ? const {}
        : DiningTableRef._readExtras(
            DiningTableRef._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$DiningTableRefToJson(DiningTableRef instance) =>
    <String, dynamic>{
      'id': instance.id,
      'number': ?DiningTableRef._write_number(instance.number),
    };
