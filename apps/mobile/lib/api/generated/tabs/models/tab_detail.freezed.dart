// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'tab_detail.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$TabDetail {


/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TabDetailCopyWith<TabDetail> get copyWith => _$TabDetailCopyWithImpl<TabDetail>(this as TabDetail, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as TabDetail;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TabDetail&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.number, _this.number) || other.number == _this.number)&&(identical(other.status, _this.status) || other.status == _this.status)&&(identical(other.diningTable, _this.diningTable) || other.diningTable == _this.diningTable)&&(identical(other.customerName, _this.customerName) || other.customerName == _this.customerName)&&(identical(other.openedAt, _this.openedAt) || other.openedAt == _this.openedAt)&&(identical(other.openedBy, _this.openedBy) || other.openedBy == _this.openedBy)&&(identical(other.closedAt, _this.closedAt) || other.closedAt == _this.closedAt)&&(identical(other.activeItemCount, _this.activeItemCount) || other.activeItemCount == _this.activeItemCount)&&(identical(other.totals, _this.totals) || other.totals == _this.totals)&&const DeepCollectionEquality().equals(other.items, _this.items)&&(identical(other.closedBy, _this.closedBy) || other.closedBy == _this.closedBy)&&(identical(other.cancelReason, _this.cancelReason) || other.cancelReason == _this.cancelReason)&&(identical(other.reopenedAt, _this.reopenedAt) || other.reopenedAt == _this.reopenedAt)&&(identical(other.reopenedBy, _this.reopenedBy) || other.reopenedBy == _this.reopenedBy)&&(identical(other.reopenReason, _this.reopenReason) || other.reopenReason == _this.reopenReason)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as TabDetail;
  return Object.hash(runtimeType,_this.id,_this.number,_this.status,_this.diningTable,_this.customerName,_this.openedAt,_this.openedBy,_this.closedAt,_this.activeItemCount,_this.totals,const DeepCollectionEquality().hash(_this.items),_this.closedBy,_this.cancelReason,_this.reopenedAt,_this.reopenedBy,_this.reopenReason,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as TabDetail;
  return 'TabDetail(id: ${_this.id}, number: ${_this.number}, status: ${_this.status}, diningTable: ${_this.diningTable}, customerName: ${_this.customerName}, openedAt: ${_this.openedAt}, openedBy: ${_this.openedBy}, closedAt: ${_this.closedAt}, activeItemCount: ${_this.activeItemCount}, totals: ${_this.totals}, items: ${_this.items}, closedBy: ${_this.closedBy}, cancelReason: ${_this.cancelReason}, reopenedAt: ${_this.reopenedAt}, reopenedBy: ${_this.reopenedBy}, reopenReason: ${_this.reopenReason}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $TabDetailCopyWith<$Res>  {
  factory $TabDetailCopyWith(TabDetail value, $Res Function(TabDetail) _then) = _$TabDetailCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) String id,@JsonKey(required: true, disallowNullValue: true, fromJson: TabDetail._read_number, toJson: TabDetail._write_number) int number,@JsonKey(required: true, disallowNullValue: true, fromJson: TabDetail._read_status, toJson: TabDetail._write_status) TabDetailStatus status,@JsonKey(required: true) TabDetailDiningTable? diningTable,@JsonKey(required: true) String? customerName,@JsonKey(required: true, disallowNullValue: true, fromJson: TabDetail._read_openedAt, toJson: TabDetail._write_openedAt) DateTime openedAt,@JsonKey(required: true, disallowNullValue: true) UserRef openedBy,@JsonKey(required: true, fromJson: TabDetail._read_closedAt, toJson: TabDetail._write_closedAt) DateTime? closedAt,@JsonKey(required: true, disallowNullValue: true, fromJson: TabDetail._read_activeItemCount, toJson: TabDetail._write_activeItemCount) int activeItemCount,@JsonKey(required: true, disallowNullValue: true) TabTotals totals,@JsonKey(required: true, disallowNullValue: true) List<TabItem> items,@JsonKey(required: true) TabDetailClosedBy? closedBy,@JsonKey(required: true) String? cancelReason,@JsonKey(required: true, fromJson: TabDetail._read_reopenedAt, toJson: TabDetail._write_reopenedAt) DateTime? reopenedAt,@JsonKey(required: true) TabDetailReopenedBy? reopenedBy,@JsonKey(required: true) String? reopenReason,@JsonKey(readValue: TabDetail._extras, fromJson: TabDetail._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});


$TabDetailDiningTableCopyWith<$Res>? get diningTable;$UserRefCopyWith<$Res> get openedBy;$TabTotalsCopyWith<$Res> get totals;$TabDetailClosedByCopyWith<$Res>? get closedBy;$TabDetailReopenedByCopyWith<$Res>? get reopenedBy;

}
/// @nodoc
class _$TabDetailCopyWithImpl<$Res>
    implements $TabDetailCopyWith<$Res> {
  _$TabDetailCopyWithImpl(this._self, this._then);

  final TabDetail _self;
  final $Res Function(TabDetail) _then;

/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? number = null,Object? status = null,Object? diningTable = freezed,Object? customerName = freezed,Object? openedAt = null,Object? openedBy = null,Object? closedAt = freezed,Object? activeItemCount = null,Object? totals = null,Object? items = null,Object? closedBy = freezed,Object? cancelReason = freezed,Object? reopenedAt = freezed,Object? reopenedBy = freezed,Object? reopenReason = freezed,Object? additionalProperties = null,}) {
  return _then(TabDetail(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,number: null == number ? _self.number : number // ignore: cast_nullable_to_non_nullable
as int,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as TabDetailStatus,diningTable: freezed == diningTable ? _self.diningTable : diningTable // ignore: cast_nullable_to_non_nullable
as TabDetailDiningTable?,customerName: freezed == customerName ? _self.customerName : customerName // ignore: cast_nullable_to_non_nullable
as String?,openedAt: null == openedAt ? _self.openedAt : openedAt // ignore: cast_nullable_to_non_nullable
as DateTime,openedBy: null == openedBy ? _self.openedBy : openedBy // ignore: cast_nullable_to_non_nullable
as UserRef,closedAt: freezed == closedAt ? _self.closedAt : closedAt // ignore: cast_nullable_to_non_nullable
as DateTime?,activeItemCount: null == activeItemCount ? _self.activeItemCount : activeItemCount // ignore: cast_nullable_to_non_nullable
as int,totals: null == totals ? _self.totals : totals // ignore: cast_nullable_to_non_nullable
as TabTotals,items: null == items ? _self.items : items // ignore: cast_nullable_to_non_nullable
as List<TabItem>,closedBy: freezed == closedBy ? _self.closedBy : closedBy // ignore: cast_nullable_to_non_nullable
as TabDetailClosedBy?,cancelReason: freezed == cancelReason ? _self.cancelReason : cancelReason // ignore: cast_nullable_to_non_nullable
as String?,reopenedAt: freezed == reopenedAt ? _self.reopenedAt : reopenedAt // ignore: cast_nullable_to_non_nullable
as DateTime?,reopenedBy: freezed == reopenedBy ? _self.reopenedBy : reopenedBy // ignore: cast_nullable_to_non_nullable
as TabDetailReopenedBy?,reopenReason: freezed == reopenReason ? _self.reopenReason : reopenReason // ignore: cast_nullable_to_non_nullable
as String?,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}
/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabDetailDiningTableCopyWith<$Res>? get diningTable {
    if (_self.diningTable == null) {
    return null;
  }

  return $TabDetailDiningTableCopyWith<$Res>(_self.diningTable!, (value) {
    return _then(_self.copyWith(diningTable: value));
  });
}/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$UserRefCopyWith<$Res> get openedBy {
  
  return $UserRefCopyWith<$Res>(_self.openedBy, (value) {
    return _then(_self.copyWith(openedBy: value));
  });
}/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabTotalsCopyWith<$Res> get totals {
  
  return $TabTotalsCopyWith<$Res>(_self.totals, (value) {
    return _then(_self.copyWith(totals: value));
  });
}/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabDetailClosedByCopyWith<$Res>? get closedBy {
    if (_self.closedBy == null) {
    return null;
  }

  return $TabDetailClosedByCopyWith<$Res>(_self.closedBy!, (value) {
    return _then(_self.copyWith(closedBy: value));
  });
}/// Create a copy of TabDetail
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabDetailReopenedByCopyWith<$Res>? get reopenedBy {
    if (_self.reopenedBy == null) {
    return null;
  }

  return $TabDetailReopenedByCopyWith<$Res>(_self.reopenedBy!, (value) {
    return _then(_self.copyWith(reopenedBy: value));
  });
}
}


/// Adds pattern-matching-related methods to [TabDetail].
extension TabDetailPatterns on TabDetail {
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
