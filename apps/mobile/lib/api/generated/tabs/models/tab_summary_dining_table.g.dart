// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_summary_dining_table.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabSummaryDiningTable _$TabSummaryDiningTableFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'number'],
    disallowNullValues: const ['id', 'number'],
  );
  return TabSummaryDiningTable(
    id: json['id'] as String,
    number: TabSummaryDiningTable._read_number(json['number']),
    additionalProperties:
        TabSummaryDiningTable._extras(json, 'additionalProperties') == null
        ? const {}
        : TabSummaryDiningTable._readExtras(
            TabSummaryDiningTable._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabSummaryDiningTableToJson(
  TabSummaryDiningTable instance,
) => <String, dynamic>{
  'id': instance.id,
  'number': ?TabSummaryDiningTable._write_number(instance.number),
};
