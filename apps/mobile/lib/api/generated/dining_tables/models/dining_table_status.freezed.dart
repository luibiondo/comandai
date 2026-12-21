// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'dining_table_status.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$DiningTableStatus {


/// Create a copy of DiningTableStatus
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$DiningTableStatusCopyWith<DiningTableStatus> get copyWith => _$DiningTableStatusCopyWithImpl<DiningTableStatus>(this as DiningTableStatus, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as DiningTableStatus;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is DiningTableStatus&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.number, _this.number) || other.number == _this.number)&&(identical(other.isActive, _this.isActive) || other.isActive == _this.isActive)&&(identical(other.openTabCount, _this.openTabCount) || other.openTabCount == _this.openTabCount)&&(identical(other.openSince, _this.openSince) || other.openSince == _this.openSince)&&(identical(other.openSubtotalCents, _this.openSubtotalCents) || other.openSubtotalCents == _this.openSubtotalCents)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as DiningTableStatus;
  return Object.hash(runtimeType,_this.id,_this.number,_this.isActive,_this.openTabCount,_this.openSince,_this.openSubtotalCents,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as DiningTableStatus;
  return 'DiningTableStatus(id: ${_this.id}, number: ${_this.number}, isActive: ${_this.isActive}, openTabCount: ${_this.openTabCount}, openSince: ${_this.openSince}, openSubtotalCents: ${_this.openSubtotalCents}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $DiningTableStatusCopyWith<$Res>  {
  factory $DiningTableStatusCopyWith(DiningTableStatus value, $Res Function(DiningTableStatus) _then) = _$DiningTableStatusCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) String id,@JsonKey(required: true, disallowNullValue: true, fromJson: DiningTableStatus._read_number, toJson: DiningTableStatus._write_number) int number,@JsonKey(required: true, disallowNullValue: true) bool isActive,@JsonKey(required: true, disallowNullValue: true, fromJson: DiningTableStatus._read_openTabCount, toJson: DiningTableStatus._write_openTabCount) int openTabCount,@JsonKey(required: true, fromJson: DiningTableStatus._read_openSince, toJson: DiningTableStatus._write_openSince) DateTime? openSince,@JsonKey(required: true, disallowNullValue: true, fromJson: DiningTableStatus._read_openSubtotalCents, toJson: DiningTableStatus._write_openSubtotalCents) int openSubtotalCents,@JsonKey(readValue: DiningTableStatus._extras, fromJson: DiningTableStatus._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});




}
/// @nodoc
class _$DiningTableStatusCopyWithImpl<$Res>
    implements $DiningTableStatusCopyWith<$Res> {
  _$DiningTableStatusCopyWithImpl(this._self, this._then);

  final DiningTableStatus _self;
  final $Res Function(DiningTableStatus) _then;

/// Create a copy of DiningTableStatus
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? number = null,Object? isActive = null,Object? openTabCount = null,Object? openSince = freezed,Object? openSubtotalCents = null,Object? additionalProperties = null,}) {
  return _then(DiningTableStatus(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,number: null == number ? _self.number : number // ignore: cast_nullable_to_non_nullable
as int,isActive: null == isActive ? _self.isActive : isActive // ignore: cast_nullable_to_non_nullable
as bool,openTabCount: null == openTabCount ? _self.openTabCount : openTabCount // ignore: cast_nullable_to_non_nullable
as int,openSince: freezed == openSince ? _self.openSince : openSince // ignore: cast_nullable_to_non_nullable
as DateTime?,openSubtotalCents: null == openSubtotalCents ? _self.openSubtotalCents : openSubtotalCents // ignore: cast_nullable_to_non_nullable
as int,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}

}


/// Adds pattern-matching-related methods to [DiningTableStatus].
extension DiningTableStatusPatterns on DiningTableStatus {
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
