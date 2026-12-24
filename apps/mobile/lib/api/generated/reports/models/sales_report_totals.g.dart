// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_report_totals.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesReportTotals _$SalesReportTotalsFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'tabCount',
      'subtotalCents',
      'serviceFeeCents',
      'totalCents',
      'averageTicketCents',
    ],
    disallowNullValues: const [
      'tabCount',
      'subtotalCents',
      'serviceFeeCents',
      'totalCents',
      'averageTicketCents',
    ],
  );
  return SalesReportTotals(
    tabCount: SalesReportTotals._read_tabCount(json['tabCount']),
    subtotalCents: SalesReportTotals._read_subtotalCents(json['subtotalCents']),
    serviceFeeCents: SalesReportTotals._read_serviceFeeCents(
      json['serviceFeeCents'],
    ),
    totalCents: SalesReportTotals._read_totalCents(json['totalCents']),
    averageTicketCents: SalesReportTotals._read_averageTicketCents(
      json['averageTicketCents'],
    ),
    additionalProperties:
        SalesReportTotals._extras(json, 'additionalProperties') == null
        ? const {}
        : SalesReportTotals._readExtras(
            SalesReportTotals._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$SalesReportTotalsToJson(SalesReportTotals instance) =>
    <String, dynamic>{
      'tabCount': ?SalesReportTotals._write_tabCount(instance.tabCount),
      'subtotalCents': ?SalesReportTotals._write_subtotalCents(
        instance.subtotalCents,
      ),
      'serviceFeeCents': ?SalesReportTotals._write_serviceFeeCents(
        instance.serviceFeeCents,
      ),
      'totalCents': ?SalesReportTotals._write_totalCents(instance.totalCents),
      'averageTicketCents': ?SalesReportTotals._write_averageTicketCents(
        instance.averageTicketCents,
      ),
    };
