// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'close_tab_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CloseTabRequest _$CloseTabRequestFromJson(Map<String, dynamic> json) {
  $checkKeys(json, disallowNullValues: const ['includeServiceFee']);
  return CloseTabRequest(
    includeServiceFee:
        CloseTabRequest._presentValue(json, 'includeServiceFee') == null
        ? true
        : CloseTabRequest._read_includeServiceFee(
            CloseTabRequest._presentValue(json, 'includeServiceFee') as Object,
          ),
    additionalProperties:
        CloseTabRequest._extras(json, 'additionalProperties') == null
        ? const {}
        : CloseTabRequest._readExtras(
            CloseTabRequest._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$CloseTabRequestToJson(CloseTabRequest instance) =>
    <String, dynamic>{
      'includeServiceFee': ?CloseTabRequest._write_includeServiceFee(
        instance.includeServiceFee,
      ),
    };
