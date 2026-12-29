// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'sales_report_employee.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$SalesReportEmployee {


/// Create a copy of SalesReportEmployee
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SalesReportEmployeeCopyWith<SalesReportEmployee> get copyWith => _$SalesReportEmployeeCopyWithImpl<SalesReportEmployee>(this as SalesReportEmployee, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as SalesReportEmployee;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SalesReportEmployee&&(identical(other.user, _this.user) || other.user == _this.user)&&(identical(other.itemQuantity, _this.itemQuantity) || other.itemQuantity == _this.itemQuantity)&&(identical(other.itemsTotalCents, _this.itemsTotalCents) || other.itemsTotalCents == _this.itemsTotalCents)&&(identical(other.tabsClosed, _this.tabsClosed) || other.tabsClosed == _this.tabsClosed)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as SalesReportEmployee;
  return Object.hash(runtimeType,_this.user,_this.itemQuantity,_this.itemsTotalCents,_this.tabsClosed,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as SalesReportEmployee;
  return 'SalesReportEmployee(user: ${_this.user}, itemQuantity: ${_this.itemQuantity}, itemsTotalCents: ${_this.itemsTotalCents}, tabsClosed: ${_this.tabsClosed}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $SalesReportEmployeeCopyWith<$Res>  {
  factory $SalesReportEmployeeCopyWith(SalesReportEmployee value, $Res Function(SalesReportEmployee) _then) = _$SalesReportEmployeeCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) UserRef user,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportEmployee._read_itemQuantity, toJson: SalesReportEmployee._write_itemQuantity) int itemQuantity,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportEmployee._read_itemsTotalCents, toJson: SalesReportEmployee._write_itemsTotalCents) int itemsTotalCents,@JsonKey(required: true, disallowNullValue: true, fromJson: SalesReportEmployee._read_tabsClosed, toJson: SalesReportEmployee._write_tabsClosed) int tabsClosed,@JsonKey(readValue: SalesReportEmployee._extras, fromJson: SalesReportEmployee._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});


$UserRefCopyWith<$Res> get user;

}
/// @nodoc
class _$SalesReportEmployeeCopyWithImpl<$Res>
    implements $SalesReportEmployeeCopyWith<$Res> {
  _$SalesReportEmployeeCopyWithImpl(this._self, this._then);

  final SalesReportEmployee _self;
  final $Res Function(SalesReportEmployee) _then;

/// Create a copy of SalesReportEmployee
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? user = null,Object? itemQuantity = null,Object? itemsTotalCents = null,Object? tabsClosed = null,Object? additionalProperties = null,}) {
  return _then(SalesReportEmployee(
user: null == user ? _self.user : user // ignore: cast_nullable_to_non_nullable
as UserRef,itemQuantity: null == itemQuantity ? _self.itemQuantity : itemQuantity // ignore: cast_nullable_to_non_nullable
as int,itemsTotalCents: null == itemsTotalCents ? _self.itemsTotalCents : itemsTotalCents // ignore: cast_nullable_to_non_nullable
as int,tabsClosed: null == tabsClosed ? _self.tabsClosed : tabsClosed // ignore: cast_nullable_to_non_nullable
as int,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}
/// Create a copy of SalesReportEmployee
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$UserRefCopyWith<$Res> get user {
  
  return $UserRefCopyWith<$Res>(_self.user, (value) {
    return _then(_self.copyWith(user: value));
  });
}
}


/// Adds pattern-matching-related methods to [SalesReportEmployee].
extension SalesReportEmployeePatterns on SalesReportEmployee {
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
