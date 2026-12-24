// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_tab_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewTabItem _$NewTabItemFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['productId', 'quantity'],
    disallowNullValues: const ['id', 'productId', 'quantity', 'notes'],
  );
  return NewTabItem(
    id: json['id'] as String?,
    productId: json['productId'] as String,
    quantity: NewTabItem._read_quantity(json['quantity']),
    notes: json['notes'] as String?,
    additionalProperties:
        NewTabItem._extras(json, 'additionalProperties') == null
        ? const {}
        : NewTabItem._readExtras(
            NewTabItem._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$NewTabItemToJson(NewTabItem instance) =>
    <String, dynamic>{
      'id': ?instance.id,
      'productId': instance.productId,
      'quantity': ?NewTabItem._write_quantity(instance.quantity),
      'notes': ?instance.notes,
    };
