// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_report_employee.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesReportEmployee _$SalesReportEmployeeFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'user',
      'itemQuantity',
      'itemsTotalCents',
      'tabsClosed',
    ],
    disallowNullValues: const [
      'user',
      'itemQuantity',
      'itemsTotalCents',
      'tabsClosed',
    ],
  );
  return SalesReportEmployee(
    user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
    itemQuantity: SalesReportEmployee._read_itemQuantity(json['itemQuantity']),
    itemsTotalCents: SalesReportEmployee._read_itemsTotalCents(
      json['itemsTotalCents'],
    ),
    tabsClosed: SalesReportEmployee._read_tabsClosed(json['tabsClosed']),
    additionalProperties:
        SalesReportEmployee._extras(json, 'additionalProperties') == null
        ? const {}
        : SalesReportEmployee._readExtras(
            SalesReportEmployee._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SalesReportEmployeeToJson(
  SalesReportEmployee instance,
) => <String, dynamic>{
  'user': instance.user.toJson(),
  'itemQuantity': ?SalesReportEmployee._write_itemQuantity(
    instance.itemQuantity,
  ),
  'itemsTotalCents': ?SalesReportEmployee._write_itemsTotalCents(
    instance.itemsTotalCents,
  ),
  'tabsClosed': ?SalesReportEmployee._write_tabsClosed(instance.tabsClosed),
};
