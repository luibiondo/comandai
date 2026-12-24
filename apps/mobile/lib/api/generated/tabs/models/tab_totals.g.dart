// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_totals.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabTotals _$TabTotalsFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const ['subtotalCents', 'serviceFeeCents', 'totalCents'],
    disallowNullValues: const [
      'subtotalCents',
      'serviceFeeCents',
      'totalCents',
    ],
  );
  return TabTotals(
    subtotalCents: TabTotals._read_subtotalCents(json['subtotalCents']),
    serviceFeeCents: TabTotals._read_serviceFeeCents(json['serviceFeeCents']),
    totalCents: TabTotals._read_totalCents(json['totalCents']),
    additionalProperties:
        TabTotals._extras(json, 'additionalProperties') == null
        ? const {}
        : TabTotals._readExtras(
            TabTotals._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabTotalsToJson(TabTotals instance) => <String, dynamic>{
  'subtotalCents': ?TabTotals._write_subtotalCents(instance.subtotalCents),
  'serviceFeeCents': ?TabTotals._write_serviceFeeCents(
    instance.serviceFeeCents,
  ),
  'totalCents': ?TabTotals._write_totalCents(instance.totalCents),
};
