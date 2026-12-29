// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'update_restaurant_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$UpdateRestaurantRequest {


/// Create a copy of UpdateRestaurantRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$UpdateRestaurantRequestCopyWith<UpdateRestaurantRequest> get copyWith => _$UpdateRestaurantRequestCopyWithImpl<UpdateRestaurantRequest>(this as UpdateRestaurantRequest, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as UpdateRestaurantRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is UpdateRestaurantRequest&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.serviceFeePercent, _this.serviceFeePercent) || other.serviceFeePercent == _this.serviceFeePercent)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.dayCutoffHour, _this.dayCutoffHour) || other.dayCutoffHour == _this.dayCutoffHour)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as UpdateRestaurantRequest;
  return Object.hash(runtimeType,_this.name,_this.serviceFeePercent,_this.timezone,_this.dayCutoffHour,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as UpdateRestaurantRequest;
  return 'UpdateRestaurantRequest(name: ${_this.name}, serviceFeePercent: ${_this.serviceFeePercent}, timezone: ${_this.timezone}, dayCutoffHour: ${_this.dayCutoffHour}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $UpdateRestaurantRequestCopyWith<$Res>  {
  factory $UpdateRestaurantRequestCopyWith(UpdateRestaurantRequest value, $Res Function(UpdateRestaurantRequest) _then) = _$UpdateRestaurantRequestCopyWithImpl;
@useResult
$Res call({
@JsonKey(disallowNullValue: true, includeIfNull: false) String? name,@JsonKey(disallowNullValue: true, includeIfNull: false, fromJson: UpdateRestaurantRequest._read_serviceFeePercent, toJson: UpdateRestaurantRequest._write_serviceFeePercent) int? serviceFeePercent,@JsonKey(disallowNullValue: true, includeIfNull: false) String? timezone,@JsonKey(disallowNullValue: true, includeIfNull: false, fromJson: UpdateRestaurantRequest._read_dayCutoffHour, toJson: UpdateRestaurantRequest._write_dayCutoffHour) int? dayCutoffHour,@JsonKey(readValue: UpdateRestaurantRequest._extras, fromJson: UpdateRestaurantRequest._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});




}
/// @nodoc
class _$UpdateRestaurantRequestCopyWithImpl<$Res>
    implements $UpdateRestaurantRequestCopyWith<$Res> {
  _$UpdateRestaurantRequestCopyWithImpl(this._self, this._then);

  final UpdateRestaurantRequest _self;
  final $Res Function(UpdateRestaurantRequest) _then;

/// Create a copy of UpdateRestaurantRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = freezed,Object? serviceFeePercent = freezed,Object? timezone = freezed,Object? dayCutoffHour = freezed,Object? additionalProperties = null,}) {
  return _then(UpdateRestaurantRequest(
name: freezed == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String?,serviceFeePercent: freezed == serviceFeePercent ? _self.serviceFeePercent : serviceFeePercent // ignore: cast_nullable_to_non_nullable
as int?,timezone: freezed == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String?,dayCutoffHour: freezed == dayCutoffHour ? _self.dayCutoffHour : dayCutoffHour // ignore: cast_nullable_to_non_nullable
as int?,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}

}


/// Adds pattern-matching-related methods to [UpdateRestaurantRequest].
extension UpdateRestaurantRequestPatterns on UpdateRestaurantRequest {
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
