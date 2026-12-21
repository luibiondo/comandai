// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_detail_reopened_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabDetailReopenedBy _$TabDetailReopenedByFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'name'],
    disallowNullValues: const ['id', 'name'],
  );
  return TabDetailReopenedBy(
    id: json['id'] as String,
    name: json['name'] as String,
    additionalProperties:
        TabDetailReopenedBy._extras(json, 'additionalProperties') == null
        ? const {}
        : TabDetailReopenedBy._readExtras(
            TabDetailReopenedBy._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabDetailReopenedByToJson(
  TabDetailReopenedBy instance,
) => <String, dynamic>{'id': instance.id, 'name': instance.name};
