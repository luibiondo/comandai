// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesReport _$SalesReportFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'from',
      'to',
      'timezone',
      'dayCutoffHour',
      'totals',
      'byDay',
      'byProduct',
      'byEmployee',
    ],
    disallowNullValues: const [
      'from',
      'to',
      'timezone',
      'dayCutoffHour',
      'totals',
      'byDay',
      'byProduct',
      'byEmployee',
    ],
  );
  return SalesReport(
    from: json['from'] as String,
    to: json['to'] as String,
    timezone: json['timezone'] as String,
    dayCutoffHour: SalesReport._read_dayCutoffHour(json['dayCutoffHour']),
    totals: SalesReportTotals.fromJson(json['totals'] as Map<String, dynamic>),
    byDay: (json['byDay'] as List<dynamic>)
        .map((e) => SalesReportDay.fromJson(e as Map<String, dynamic>))
        .toList(),
    byProduct: (json['byProduct'] as List<dynamic>)
        .map((e) => SalesReportProduct.fromJson(e as Map<String, dynamic>))
        .toList(),
    byEmployee: (json['byEmployee'] as List<dynamic>)
        .map((e) => SalesReportEmployee.fromJson(e as Map<String, dynamic>))
        .toList(),
    additionalProperties:
        SalesReport._extras(json, 'additionalProperties') == null
        ? const {}
        : SalesReport._readExtras(
            SalesReport._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SalesReportToJson(
  SalesReport instance,
) => <String, dynamic>{
  'from': instance.from,
  'to': instance.to,
  'timezone': instance.timezone,
  'dayCutoffHour': ?SalesReport._write_dayCutoffHour(instance.dayCutoffHour),
  'totals': instance.totals.toJson(),
  'byDay': instance.byDay.map((e) => e.toJson()).toList(),
  'byProduct': instance.byProduct.map((e) => e.toJson()).toList(),
  'byEmployee': instance.byEmployee.map((e) => e.toJson()).toList(),
};
