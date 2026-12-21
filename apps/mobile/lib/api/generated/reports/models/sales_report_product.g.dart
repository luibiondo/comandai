// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sales_report_product.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SalesReportProduct _$SalesReportProductFromJson(Map<String, dynamic> json) {
  $checkKeys(
    json,
    allowedKeys: const ['productId', 'productName', 'quantity', 'totalCents'],
    requiredKeys: const ['productId', 'productName', 'quantity', 'totalCents'],
    disallowNullValues: const [
      'productId',
      'productName',
      'quantity',
      'totalCents',
    ],
  );
  return SalesReportProduct(
    productId: json['productId'] as String,
    productName: json['productName'] as String,
    quantity: SalesReportProduct._read_quantity(json['quantity']),
    totalCents: SalesReportProduct._read_totalCents(json['totalCents']),
  );
}

Map<String, dynamic> _$SalesReportProductToJson(SalesReportProduct instance) =>
    <String, dynamic>{
      'productId': instance.productId,
      'productName': instance.productName,
      'quantity': ?SalesReportProduct._write_quantity(instance.quantity),
      'totalCents': ?SalesReportProduct._write_totalCents(instance.totalCents),
    };
