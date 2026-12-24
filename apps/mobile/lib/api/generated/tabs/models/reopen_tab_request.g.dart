// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reopen_tab_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReopenTabRequest _$ReopenTabRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['reason'],
    disallowNullValues: const ['reason'],
  );
  return ReopenTabRequest(
    reason: json['reason'] as String,
    additionalProperties:
        ReopenTabRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : ReopenTabRequest._readExtras(
            ReopenTabRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$ReopenTabRequestToJson(ReopenTabRequest instance) =>
    <String, dynamic>{'reason': instance.reason};
