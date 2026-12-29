// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_tab_items_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddTabItemsRequest _$AddTabItemsRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['items'],
    disallowNullValues: const ['items'],
  );
  return AddTabItemsRequest(
    items: (json['items'] as List<dynamic>)
        .map((e) => NewTabItem.fromJson(e as Map<String, dynamic>))
        .toList(),
    additionalProperties:
        AddTabItemsRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : AddTabItemsRequest._readExtras(
            AddTabItemsRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$AddTabItemsRequestToJson(AddTabItemsRequest instance) =>
    <String, dynamic>{'items': instance.items.map((e) => e.toJson()).toList()};
