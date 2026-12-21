// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_report_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesReportDay _$SalesReportDayFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'date',
      'tabCount',
      'subtotalCents',
      'serviceFeeCents',
      'totalCents',
    ],
    disallowNullValues: const [
      'date',
      'tabCount',
      'subtotalCents',
      'serviceFeeCents',
      'totalCents',
    ],
  );
  return SalesReportDay(
    date: json['date'] as String,
    tabCount: SalesReportDay._read_tabCount(json['tabCount']),
    subtotalCents: SalesReportDay._read_subtotalCents(json['subtotalCents']),
    serviceFeeCents: SalesReportDay._read_serviceFeeCents(
      json['serviceFeeCents'],
    ),
    totalCents: SalesReportDay._read_totalCents(json['totalCents']),
    additionalProperties:
        SalesReportDay._extras(json, 'additionalProperties') == null
        ? const {}
        : SalesReportDay._readExtras(
            SalesReportDay._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SalesReportDayToJson(
  SalesReportDay instance,
) => <String, dynamic>{
  'date': instance.date,
  'tabCount': ?SalesReportDay._write_tabCount(instance.tabCount),
  'subtotalCents': ?SalesReportDay._write_subtotalCents(instance.subtotalCents),
  'serviceFeeCents': ?SalesReportDay._write_serviceFeeCents(
    instance.serviceFeeCents,
  ),
  'totalCents': ?SalesReportDay._write_totalCents(instance.totalCents),
};
