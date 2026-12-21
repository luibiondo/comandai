// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancel_request2.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelRequest2 _$CancelRequest2FromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['reason'],
    disallowNullValues: const ['reason'],
  );
  return CancelRequest2(
    reason: json['reason'] as String,
    additionalProperties:
        CancelRequest2._extras(json, 'additionalProperties') == null
        ? const {}
        : CancelRequest2._readExtras(
            CancelRequest2._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CancelRequest2ToJson(CancelRequest2 instance) =>
    <String, dynamic>{'reason': instance.reason};
