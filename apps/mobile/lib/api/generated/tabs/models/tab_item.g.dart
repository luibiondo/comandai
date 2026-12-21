// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tab_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TabItem _$TabItemFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const [
      'id',
      'productId',
      'productName',
      'quantity',
      'unitPriceCents',
      'totalCents',
      'notes',
      'createdAt',
      'createdBy',
      'canceledAt',
      'canceledBy',
      'cancelReason',
    ],
    requiredKeys: const [
      'id',
      'productId',
      'productName',
      'quantity',
      'unitPriceCents',
      'totalCents',
      'notes',
      'createdAt',
      'createdBy',
      'canceledAt',
      'canceledBy',
      'cancelReason',
    ],
    disallowNullValues: const [
      'id',
      'productId',
      'productName',
      'quantity',
      'unitPriceCents',
      'totalCents',
      'createdAt',
      'createdBy',
      'canceledBy',
    ],
  );
  return TabItem(
    id: json['id'] as String,
    productId: json['productId'] as String,
    productName: json['productName'] as String,
    quantity: TabItem._read_quantity(json['quantity']),
    unitPriceCents: TabItem._read_unitPriceCents(json['unitPriceCents']),
    totalCents: TabItem._read_totalCents(json['totalCents']),
    notes: json['notes'] as String?,
    createdAt: TabItem._read_createdAt(json['createdAt']),
    createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
    canceledAt: TabItem._read_canceledAt(json['canceledAt']),
    canceledBy: UserRef.fromJson(json['canceledBy'] as Map<String, dynamic>),
    cancelReason: json['cancelReason'] as String?,
  );
}

Map<String, dynamic> _$TabItemToJson(TabItem instance) => <String, dynamic>{
  'id': instance.id,
  'productId': instance.productId,
  'productName': instance.productName,
  'quantity': ?TabItem._write_quantity(instance.quantity),
  'unitPriceCents': ?TabItem._write_unitPriceCents(instance.unitPriceCents),
  'totalCents': ?TabItem._write_totalCents(instance.totalCents),
  'notes': instance.notes,
  'createdAt': ?TabItem._write_createdAt(instance.createdAt),
  'createdBy': instance.createdBy.toJson(),
  'canceledAt': TabItem._write_canceledAt(instance.canceledAt),
  'canceledBy': instance.canceledBy.toJson(),
  'cancelReason': instance.cancelReason,
};
