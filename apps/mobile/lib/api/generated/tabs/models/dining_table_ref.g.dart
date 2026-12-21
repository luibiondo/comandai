// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dining_table_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiningTableRef _$DiningTableRefFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['id', 'number'],
    requiredKeys: const ['id', 'number'],
    disallowNullValues: const ['id', 'number'],
  );
  return DiningTableRef(
    id: json['id'] as String,
    number: DiningTableRef._read_number(json['number']),
  );
}

Map<String, dynamic> _$DiningTableRefToJson(DiningTableRef instance) =>
    <String, dynamic>{
      'id': instance.id,
      'number': ?DiningTableRef._write_number(instance.number),
    };
