// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabDetail _$TabDetailFromJson(Map<String, dynamic> json) {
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
      'items',
      'closedBy',
      'cancelReason',
      'reopenedAt',
      'reopenedBy',
      'reopenReason',
    ],
    disallowNullValues: const [
      'id',
      'number',
      'status',
      'openedAt',
      'openedBy',
      'activeItemCount',
      'totals',
      'items',
    ],
  );
  return TabDetail(
    id: json['id'] as String,
    number: TabDetail._read_number(json['number']),
    status: TabDetail._read_status(json['status']),
    diningTable: json['diningTable'] == null
        ? null
        : TabDetailDiningTable.fromJson(
            json['diningTable'] as Map<String, dynamic>,
          ),
    customerName: json['customerName'] as String?,
    openedAt: TabDetail._read_openedAt(json['openedAt']),
    openedBy: UserRef.fromJson(json['openedBy'] as Map<String, dynamic>),
    closedAt: TabDetail._read_closedAt(json['closedAt']),
    activeItemCount: TabDetail._read_activeItemCount(json['activeItemCount']),
    totals: TabTotals.fromJson(json['totals'] as Map<String, dynamic>),
    items: (json['items'] as List<dynamic>)
        .map((e) => TabItem.fromJson(e as Map<String, dynamic>))
        .toList(),
    closedBy: json['closedBy'] == null
        ? null
        : TabDetailClosedBy.fromJson(json['closedBy'] as Map<String, dynamic>),
    cancelReason: json['cancelReason'] as String?,
    reopenedAt: TabDetail._read_reopenedAt(json['reopenedAt']),
    reopenedBy: json['reopenedBy'] == null
        ? null
        : TabDetailReopenedBy.fromJson(
            json['reopenedBy'] as Map<String, dynamic>,
          ),
    reopenReason: json['reopenReason'] as String?,
    additionalProperties:
        TabDetail._extras(json, 'additionalProperties') == null
        ? const {}
        : TabDetail._readExtras(
            TabDetail._extras(json, 'additionalProperties'),
          ),
  );
}

Map<String, dynamic> _$TabDetailToJson(TabDetail instance) => <String, dynamic>{
  'id': instance.id,
  'number': ?TabDetail._write_number(instance.number),
  'status': ?TabDetail._write_status(instance.status),
  'diningTable': instance.diningTable?.toJson(),
  'customerName': instance.customerName,
  'openedAt': ?TabDetail._write_openedAt(instance.openedAt),
  'openedBy': instance.openedBy.toJson(),
  'closedAt': TabDetail._write_closedAt(instance.closedAt),
  'activeItemCount': ?TabDetail._write_activeItemCount(
    instance.activeItemCount,
  ),
  'totals': instance.totals.toJson(),
  'items': instance.items.map((e) => e.toJson()).toList(),
  'closedBy': instance.closedBy?.toJson(),
  'cancelReason': instance.cancelReason,
  'reopenedAt': TabDetail._write_reopenedAt(instance.reopenedAt),
  'reopenedBy': instance.reopenedBy?.toJson(),
  'reopenReason': instance.reopenReason,
};
