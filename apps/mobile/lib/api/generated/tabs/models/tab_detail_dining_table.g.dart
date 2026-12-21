// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_detail_dining_table.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabDetailDiningTable _$TabDetailDiningTableFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'number'],
    disallowNullValues: const ['id', 'number'],
  );
  return TabDetailDiningTable(
    id: json['id'] as String,
    number: TabDetailDiningTable._read_number(json['number']),
    additionalProperties:
        TabDetailDiningTable._extras(json, 'additionalProperties') == null
        ? const {}
        : TabDetailDiningTable._readExtras(
            TabDetailDiningTable._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabDetailDiningTableToJson(
  TabDetailDiningTable instance,
) => <String, dynamic>{
  'id': instance.id,
  'number': ?TabDetailDiningTable._write_number(instance.number),
};
