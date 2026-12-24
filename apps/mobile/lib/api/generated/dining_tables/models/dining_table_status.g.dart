// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dining_table_status.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiningTableStatus _$DiningTableStatusFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'number',
      'isActive',
      'openTabCount',
      'openSince',
      'openSubtotalCents',
    ],
    disallowNullValues: const [
      'id',
      'number',
      'isActive',
      'openTabCount',
      'openSubtotalCents',
    ],
  );
  return DiningTableStatus(
    id: json['id'] as String,
    number: DiningTableStatus._read_number(json['number']),
    isActive: json['isActive'] as bool,
    openTabCount: DiningTableStatus._read_openTabCount(json['openTabCount']),
    openSince: DiningTableStatus._read_openSince(json['openSince']),
    openSubtotalCents: DiningTableStatus._read_openSubtotalCents(
      json['openSubtotalCents'],
    ),
    additionalProperties:
        DiningTableStatus._extras(json, 'additionalProperties') == null
        ? const {}
        : DiningTableStatus._readExtras(
            DiningTableStatus._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$DiningTableStatusToJson(
  DiningTableStatus instance,
) => <String, dynamic>{
  'id': instance.id,
  'number': ?DiningTableStatus._write_number(instance.number),
  'isActive': instance.isActive,
  'openTabCount': ?DiningTableStatus._write_openTabCount(instance.openTabCount),
  'openSince': DiningTableStatus._write_openSince(instance.openSince),
  'openSubtotalCents': ?DiningTableStatus._write_openSubtotalCents(
    instance.openSubtotalCents,
  ),
};
