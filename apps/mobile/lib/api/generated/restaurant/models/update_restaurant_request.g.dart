// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_restaurant_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateRestaurantRequest _$UpdateRestaurantRequestFromJson(
  Map<String, dynamic> json,
) {
  $checkKeys(
    json,
    disallowNullValues: const [
      'name',
      'serviceFeePercent',
      'timezone',
      'dayCutoffHour',
    ],
  );
  return UpdateRestaurantRequest(
    name: json['name'] as String?,
    serviceFeePercent: UpdateRestaurantRequest._read_serviceFeePercent(
      json['serviceFeePercent'],
    ),
    timezone: json['timezone'] as String?,
    dayCutoffHour: UpdateRestaurantRequest._read_dayCutoffHour(
      json['dayCutoffHour'],
    ),
    additionalProperties:
        UpdateRestaurantRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : UpdateRestaurantRequest._readExtras(
            UpdateRestaurantRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$UpdateRestaurantRequestToJson(
  UpdateRestaurantRequest instance,
) => <String, dynamic>{
  'name': ?instance.name,
  'serviceFeePercent': ?UpdateRestaurantRequest._write_serviceFeePercent(
    instance.serviceFeePercent,
  ),
  'timezone': ?instance.timezone,
  'dayCutoffHour': ?UpdateRestaurantRequest._write_dayCutoffHour(
    instance.dayCutoffHour,
  ),
};
