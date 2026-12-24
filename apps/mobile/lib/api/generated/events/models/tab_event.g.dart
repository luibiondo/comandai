// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabEvent _$TabEventFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['type', 'tabId', 'at'],
    disallowNullValues: const ['type', 'tabId', 'at'],
  );
  return TabEvent(
    type: TabEvent._read_type(json['type']),
    tabId: json['tabId'] as String,
    at: TabEvent._read_at(json['at']),
    additionalProperties: TabEvent._extras(json, 'additionalProperties') == null
        ? const {}
        : TabEvent._readExtras(TabEvent._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$TabEventToJson(TabEvent instance) => <String, dynamic>{
  'type': ?TabEvent._write_type(instance.type),
  'tabId': instance.tabId,
  'at': ?TabEvent._write_at(instance.at),
};
