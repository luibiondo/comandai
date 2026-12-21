// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabPage _$TabPageFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['items', 'nextCursor'],
    disallowNullValues: const ['items'],
  );
  return TabPage(
    items: (json['items'] as List<dynamic>)
        .map((e) => TabSummary.fromJson(e as Map<String, dynamic>))
        .toList(),
    nextCursor: json['nextCursor'] as String?,
    additionalProperties: TabPage._extras(json, 'additionalProperties') == null
        ? const {}
        : TabPage._readExtras(TabPage._extras(json, 'additionalProperties')),
  );
}

Map<String, dynamic> _$TabPageToJson(TabPage instance) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': instance.nextCursor,
};
