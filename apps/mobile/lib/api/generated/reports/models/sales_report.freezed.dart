// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'sales_report.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$SalesReport {


/// Create a copy of SalesReport
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SalesReportCopyWith<SalesReport> get copyWith => _$SalesReportCopyWithImpl<SalesReport>(this as SalesReport, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as SalesReport;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SalesReport&&(identical(other.from, _this.from) || other.from == _this.from)&&(identical(other.to, _this.to) || other.to == _this.to)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.dayCutoffHour, _this.dayCutoffHour) || other.dayCutoffHour == _this.dayCutoffHour)&&(identical(other.totals, _this.totals) || other.totals == _this.totals)&&const DeepCollectionEquality().equals(other.byDay, _this.byDay)&&const DeepCollectionEquality().equals(other.byProduct, _this.byProduct)&&const DeepCollectionEquality().equals(other.byEmployee, _this.byEmployee)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as SalesReport;
  return Object.hash(runtimeType,_this.from,_this.to,_this.timezone,_this.dayCutoffHour,_this.totals,const DeepCollectionEquality().hash(_this.byDay),const DeepCollectionEquality().hash(_this.byProduct),const DeepCollectionEquality().hash(_this.byEmployee),const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as SalesReport;
  return 'SalesReport(from: ${_this.from}, to: ${_this.to}, timezone: ${_this.timezone}, dayCutoffHour: ${_this.dayCutoffHour}, totals: ${_this.totals}, byDay: ${_this.byDay}, byProduct: ${_this.byProduct}, byEmployee: ${_this.byEmployee}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $SalesReportCopyWith<$Res>  {
  factory $SalesReportCopyWith(SalesReport value, $Res Function(SalesReport) _then) = _$SalesReportCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) String from,@JsonKey(required: true, disallowNullValue: true) String to,@JsonKey(required: true, disallowNullValue: true) String timezone,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReport._read_dayCutoffHour, toJson: SalesReport._write_dayCutoffHour) int dayCutoffHour,@JsonKey(required: true, disallowNullValue: true) SalesReportTotals totals,@JsonKey(required: true, disallowNullValue: true) List<SalesReportDay> byDay,@JsonKey(required: true, disallowNullValue: true) List<SalesReportProduct> byProduct,@JsonKey(required: true, disallowNullValue: true) List<SalesReportEmployee> byEmployee,@JsonKey(readValue: SalesReport._extras, fromJson: SalesReport._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});


$SalesReportTotalsCopyWith<$Res> get totals;

}
/// @nodoc
class _$SalesReportCopyWithImpl<$Res>
    implements $SalesReportCopyWith<$Res> {
  _$SalesReportCopyWithImpl(this._self, this._then);

  final SalesReport _self;
  final $Res Function(SalesReport) _then;

/// Create a copy of SalesReport
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? from = null,Object? to = null,Object? timezone = null,Object? dayCutoffHour = null,Object? totals = null,Object? byDay = null,Object? byProduct = null,Object? byEmployee = null,Object? additionalProperties = null,}) {
  return _then(SalesReport(
from: null == from ? _self.from : from // ignore: cast_nullable_to_non_nullable
as String,to: null == to ? _self.to : to // ignore: cast_nullable_to_non_nullable
as String,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,dayCutoffHour: null == dayCutoffHour ? _self.dayCutoffHour : dayCutoffHour // ignore: cast_nullable_to_non_nullable
as int,totals: null == totals ? _self.totals : totals // ignore: cast_nullable_to_non_nullable
as SalesReportTotals,byDay: null == byDay ? _self.byDay : byDay // ignore: cast_nullable_to_non_nullable
as List<SalesReportDay>,byProduct: null == byProduct ? _self.byProduct : byProduct // ignore: cast_nullable_to_non_nullable
as List<SalesReportProduct>,byEmployee: null == byEmployee ? _self.byEmployee : byEmployee // ignore: cast_nullable_to_non_nullable
as List<SalesReportEmployee>,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}
/// Create a copy of SalesReport
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$SalesReportTotalsCopyWith<$Res> get totals {
  
  return $SalesReportTotalsCopyWith<$Res>(_self.totals, (value) {
    return _then(_self.copyWith(totals: value));
  });
}
}


/// Adds pattern-matching-related methods to [SalesReport].
extension SalesReportPatterns on SalesReport {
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
