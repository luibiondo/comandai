// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'sales_report_totals.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$SalesReportTotals {


/// Create a copy of SalesReportTotals
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SalesReportTotalsCopyWith<SalesReportTotals> get copyWith => _$SalesReportTotalsCopyWithImpl<SalesReportTotals>(this as SalesReportTotals, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as SalesReportTotals;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SalesReportTotals&&(identical(other.tabCount, _this.tabCount) || other.tabCount == _this.tabCount)&&(identical(other.subtotalCents, _this.subtotalCents) || other.subtotalCents == _this.subtotalCents)&&(identical(other.serviceFeeCents, _this.serviceFeeCents) || other.serviceFeeCents == _this.serviceFeeCents)&&(identical(other.totalCents, _this.totalCents) || other.totalCents == _this.totalCents)&&(identical(other.averageTicketCents, _this.averageTicketCents) || other.averageTicketCents == _this.averageTicketCents)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as SalesReportTotals;
  return Object.hash(runtimeType,_this.tabCount,_this.subtotalCents,_this.serviceFeeCents,_this.totalCents,_this.averageTicketCents,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as SalesReportTotals;
  return 'SalesReportTotals(tabCount: ${_this.tabCount}, subtotalCents: ${_this.subtotalCents}, serviceFeeCents: ${_this.serviceFeeCents}, totalCents: ${_this.totalCents}, averageTicketCents: ${_this.averageTicketCents}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $SalesReportTotalsCopyWith<$Res>  {
  factory $SalesReportTotalsCopyWith(SalesReportTotals value, $Res Function(SalesReportTotals) _then) = _$SalesReportTotalsCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportTotals._read_tabCount, toJson: SalesReportTotals._write_tabCount) int tabCount,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportTotals._read_subtotalCents, toJson: SalesReportTotals._write_subtotalCents) int subtotalCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportTotals._read_serviceFeeCents, toJson: SalesReportTotals._write_serviceFeeCents) int serviceFeeCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportTotals._read_totalCents, toJson: SalesReportTotals._write_totalCents) int totalCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportTotals._read_averageTicketCents, toJson: SalesReportTotals._write_averageTicketCents) int averageTicketCents,@JsonKey(readValue: SalesReportTotals._extras, fromJson: SalesReportTotals._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});




}
/// @nodoc
class _$SalesReportTotalsCopyWithImpl<$Res>
    implements $SalesReportTotalsCopyWith<$Res> {
  _$SalesReportTotalsCopyWithImpl(this._self, this._then);

  final SalesReportTotals _self;
  final $Res Function(SalesReportTotals) _then;

/// Create a copy of SalesReportTotals
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? tabCount = null,Object? subtotalCents = null,Object? serviceFeeCents = null,Object? totalCents = null,Object? averageTicketCents = null,Object? additionalProperties = null,}) {
  return _then(SalesReportTotals(
tabCount: null == tabCount ? _self.tabCount : tabCount // ignore: cast_nullable_to_non_nullable
as int,subtotalCents: null == subtotalCents ? _self.subtotalCents : subtotalCents // ignore: cast_nullable_to_non_nullable
as int,serviceFeeCents: null == serviceFeeCents ? _self.serviceFeeCents : serviceFeeCents // ignore: cast_nullable_to_non_nullable
as int,totalCents: null == totalCents ? _self.totalCents : totalCents // ignore: cast_nullable_to_non_nullable
as int,averageTicketCents: null == averageTicketCents ? _self.averageTicketCents : averageTicketCents // ignore: cast_nullable_to_non_nullable
as int,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}

}


/// Adds pattern-matching-related methods to [SalesReportTotals].
extension SalesReportTotalsPatterns on SalesReportTotals {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>({required TResult orElse(),}){
final _that = this;
switch (_that) {
case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(){
final _that = this;
switch (_that) {
case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(){
final _that = this;
switch (_that) {
case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>({required TResult orElse(),}) {final _that = this;
switch (_that) {
case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>() {final _that = this;
switch (_that) {
case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>() {final _that = this;
switch (_that) {
case _:
  return null;

}
}

}

// dart format on
