// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabSummary _$TabSummaryFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'number',
      'status',
      'diningTable',
      'customerName',
      'openedAt',
      'openedBy',
      'closedAt',
      'activeItemCount',
      'totals',
    ],
    disallowNullValues: const [
      'id',
      'number',
      'status',
      'openedAt',
      'openedBy',
      'activeItemCount',
      'totals',
    ],
  );
  return TabSummary(
    id: json['id'] as String,
    number: TabSummary._read_number(json['number']),
    status: TabSummary._read_status(json['status']),
    diningTable: json['diningTable'] == null
        ? null
        : TabSummaryDiningTable.fromJson(
            json['diningTable'] as Map<String, dynamic>,
          ),
    customerName: json['customerName'] as String?,
    openedAt: TabSummary._read_openedAt(json['openedAt']),
    openedBy: UserRef.fromJson(json['openedBy'] as Map<String, dynamic>),
    closedAt: TabSummary._read_closedAt(json['closedAt']),
    activeItemCount: TabSummary._read_activeItemCount(json['activeItemCount']),
    totals: TabTotals.fromJson(json['totals'] as Map<String, dynamic>),
    additionalProperties:
        TabSummary._extras(json, 'additionalProperties') == null
        ? const {}
        : TabSummary._readExtras(
            TabSummary._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabSummaryToJson(TabSummary instance) =>
    <String, dynamic>{
      'id': instance.id,
      'number': ?TabSummary._write_number(instance.number),
      'status': ?TabSummary._write_status(instance.status),
      'diningTable': instance.diningTable?.toJson(),
      'customerName': instance.customerName,
      'openedAt': ?TabSummary._write_openedAt(instance.openedAt),
      'openedBy': instance.openedBy.toJson(),
      'closedAt': TabSummary._write_closedAt(instance.closedAt),
      'activeItemCount': ?TabSummary._write_activeItemCount(
        instance.activeItemCount,
      ),
      'totals': instance.totals.toJson(),
    };
