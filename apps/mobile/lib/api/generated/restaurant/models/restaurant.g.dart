// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'restaurant.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Restaurant _$RestaurantFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'name',
      'serviceFeePercent',
      'timezone',
      'dayCutoffHour',
    ],
    disallowNullValues: const [
      'id',
      'name',
      'serviceFeePercent',
      'timezone',
      'dayCutoffHour',
    ],
  );
  return Restaurant(
    id: json['id'] as String,
    name: json['name'] as String,
    serviceFeePercent: Restaurant._read_serviceFeePercent(
      json['serviceFeePercent'],
    ),
    timezone: json['timezone'] as String,
    dayCutoffHour: Restaurant._read_dayCutoffHour(json['dayCutoffHour']),
    additionalProperties:
        Restaurant._extras(json, 'additionalProperties') == null
        ? const {}
        : Restaurant._readExtras(
            Restaurant._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$RestaurantToJson(Restaurant instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'serviceFeePercent': ?Restaurant._write_serviceFeePercent(
        instance.serviceFeePercent,
      ),
      'timezone': instance.timezone,
      'dayCutoffHour': ?Restaurant._write_dayCutoffHour(instance.dayCutoffHour),
    };
