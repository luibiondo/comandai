// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'sales_report_day.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$SalesReportDay {


/// Create a copy of SalesReportDay
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SalesReportDayCopyWith<SalesReportDay> get copyWith => _$SalesReportDayCopyWithImpl<SalesReportDay>(this as SalesReportDay, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as SalesReportDay;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SalesReportDay&&(identical(other.date, _this.date) || other.date == _this.date)&&(identical(other.tabCount, _this.tabCount) || other.tabCount == _this.tabCount)&&(identical(other.subtotalCents, _this.subtotalCents) || other.subtotalCents == _this.subtotalCents)&&(identical(other.serviceFeeCents, _this.serviceFeeCents) || other.serviceFeeCents == _this.serviceFeeCents)&&(identical(other.totalCents, _this.totalCents) || other.totalCents == _this.totalCents)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as SalesReportDay;
  return Object.hash(runtimeType,_this.date,_this.tabCount,_this.subtotalCents,_this.serviceFeeCents,_this.totalCents,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as SalesReportDay;
  return 'SalesReportDay(date: ${_this.date}, tabCount: ${_this.tabCount}, subtotalCents: ${_this.subtotalCents}, serviceFeeCents: ${_this.serviceFeeCents}, totalCents: ${_this.totalCents}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $SalesReportDayCopyWith<$Res>  {
  factory $SalesReportDayCopyWith(SalesReportDay value, $Res Function(SalesReportDay) _then) = _$SalesReportDayCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) String date,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportDay._read_tabCount, toJson: SalesReportDay._write_tabCount) int tabCount,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportDay._read_subtotalCents, toJson: SalesReportDay._write_subtotalCents) int subtotalCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportDay._read_serviceFeeCents, toJson: SalesReportDay._write_serviceFeeCents) int serviceFeeCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportDay._read_totalCents, toJson: SalesReportDay._write_totalCents) int totalCents,@JsonKey(readValue: SalesReportDay._extras, fromJson: SalesReportDay._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});




}
/// @nodoc
class _$SalesReportDayCopyWithImpl<$Res>
    implements $SalesReportDayCopyWith<$Res> {
  _$SalesReportDayCopyWithImpl(this._self, this._then);

  final SalesReportDay _self;
  final $Res Function(SalesReportDay) _then;

/// Create a copy of SalesReportDay
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? date = null,Object? tabCount = null,Object? subtotalCents = null,Object? serviceFeeCents = null,Object? totalCents = null,Object? additionalProperties = null,}) {
  return _then(SalesReportDay(
date: null == date ? _self.date : date // ignore: cast_nullable_to_non_nullable
as String,tabCount: null == tabCount ? _self.tabCount : tabCount // ignore: cast_nullable_to_non_nullable
as int,subtotalCents: null == subtotalCents ? _self.subtotalCents : subtotalCents // ignore: cast_nullable_to_non_nullable
as int,serviceFeeCents: null == serviceFeeCents ? _self.serviceFeeCents : serviceFeeCents // ignore: cast_nullable_to_non_nullable
as int,totalCents: null == totalCents ? _self.totalCents : totalCents // ignore: cast_nullable_to_non_nullable
as int,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}

}


/// Adds pattern-matching-related methods to [SalesReportDay].
extension SalesReportDayPatterns on SalesReportDay {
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
