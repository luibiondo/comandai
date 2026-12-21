// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_detail_closed_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabDetailClosedBy _$TabDetailClosedByFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'name'],
    disallowNullValues: const ['id', 'name'],
  );
  return TabDetailClosedBy(
    id: json['id'] as String,
    name: json['name'] as String,
    additionalProperties:
        TabDetailClosedBy._extras(json, 'additionalProperties') == null
        ? const {}
        : TabDetailClosedBy._readExtras(
            TabDetailClosedBy._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabDetailClosedByToJson(TabDetailClosedBy instance) =>
    <String, dynamic>{'id': instance.id, 'name': instance.name};
