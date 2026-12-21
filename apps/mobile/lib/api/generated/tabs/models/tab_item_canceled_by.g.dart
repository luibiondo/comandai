// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_item_canceled_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabItemCanceledBy _$TabItemCanceledByFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'name'],
    disallowNullValues: const ['id', 'name'],
  );
  return TabItemCanceledBy(
    id: json['id'] as String,
    name: json['name'] as String,
    additionalProperties:
        TabItemCanceledBy._extras(json, 'additionalProperties') == null
        ? const {}
        : TabItemCanceledBy._readExtras(
            TabItemCanceledBy._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabItemCanceledByToJson(TabItemCanceledBy instance) =>
    <String, dynamic>{'id': instance.id, 'name': instance.name};
