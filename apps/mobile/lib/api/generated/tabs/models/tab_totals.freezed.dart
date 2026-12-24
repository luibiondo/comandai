// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'tab_totals.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$TabTotals {


/// Create a copy of TabTotals
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TabTotalsCopyWith<TabTotals> get copyWith => _$TabTotalsCopyWithImpl<TabTotals>(this as TabTotals, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as TabTotals;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TabTotals&&(identical(other.subtotalCents, _this.subtotalCents) || other.subtotalCents == _this.subtotalCents)&&(identical(other.serviceFeeCents, _this.serviceFeeCents) || other.serviceFeeCents == _this.serviceFeeCents)&&(identical(other.totalCents, _this.totalCents) || other.totalCents == _this.totalCents)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as TabTotals;
  return Object.hash(runtimeType,_this.subtotalCents,_this.serviceFeeCents,_this.totalCents,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as TabTotals;
  return 'TabTotals(subtotalCents: ${_this.subtotalCents}, serviceFeeCents: ${_this.serviceFeeCents}, totalCents: ${_this.totalCents}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $TabTotalsCopyWith<$Res>  {
  factory $TabTotalsCopyWith(TabTotals value, $Res Function(TabTotals) _then) = _$TabTotalsCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true, fromJson: TabTotals._read_subtotalCents, toJson: TabTotals._write_subtotalCents) int subtotalCents,@JsonKey(required: true, disallowNullValue: true, fromJson: TabTotals._read_serviceFeeCents, toJson: TabTotals._write_serviceFeeCents) int serviceFeeCents,@JsonKey(required: true, disallowNullValue: true, fromJson: TabTotals._read_totalCents, toJson: TabTotals._write_totalCents) int totalCents,@JsonKey(readValue: TabTotals._extras, fromJson: TabTotals._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});




}
/// @nodoc
class _$TabTotalsCopyWithImpl<$Res>
    implements $TabTotalsCopyWith<$Res> {
  _$TabTotalsCopyWithImpl(this._self, this._then);

  final TabTotals _self;
  final $Res Function(TabTotals) _then;

/// Create a copy of TabTotals
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? subtotalCents = null,Object? serviceFeeCents = null,Object? totalCents = null,Object? additionalProperties = null,}) {
  return _then(TabTotals(
subtotalCents: null == subtotalCents ? _self.subtotalCents : subtotalCents // ignore: cast_nullable_to_non_nullable
as int,serviceFeeCents: null == serviceFeeCents ? _self.serviceFeeCents : serviceFeeCents // ignore: cast_nullable_to_non_nullable
as int,totalCents: null == totalCents ? _self.totalCents : totalCents // ignore: cast_nullable_to_non_nullable
as int,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}

}


/// Adds pattern-matching-related methods to [TabTotals].
extension TabTotalsPatterns on TabTotals {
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
