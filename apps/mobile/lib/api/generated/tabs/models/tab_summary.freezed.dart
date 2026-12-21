// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'tab_summary.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$TabSummary {


/// Create a copy of TabSummary
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TabSummaryCopyWith<TabSummary> get copyWith => _$TabSummaryCopyWithImpl<TabSummary>(this as TabSummary, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as TabSummary;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TabSummary&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.number, _this.number) || other.number == _this.number)&&(identical(other.status, _this.status) || other.status == _this.status)&&(identical(other.diningTable, _this.diningTable) || other.diningTable == _this.diningTable)&&(identical(other.customerName, _this.customerName) || other.customerName == _this.customerName)&&(identical(other.openedAt, _this.openedAt) || other.openedAt == _this.openedAt)&&(identical(other.openedBy, _this.openedBy) || other.openedBy == _this.openedBy)&&(identical(other.closedAt, _this.closedAt) || other.closedAt == _this.closedAt)&&(identical(other.activeItemCount, _this.activeItemCount) || other.activeItemCount == _this.activeItemCount)&&(identical(other.totals, _this.totals) || other.totals == _this.totals)&&const DeepCollectionEquality().equals(other.additionalProperties, _this.additionalProperties));
}


@override
int get hashCode {
  final _this = this as TabSummary;
  return Object.hash(runtimeType,_this.id,_this.number,_this.status,_this.diningTable,_this.customerName,_this.openedAt,_this.openedBy,_this.closedAt,_this.activeItemCount,_this.totals,const DeepCollectionEquality().hash(_this.additionalProperties));
}

@override
String toString() {
  final _this = this as TabSummary;
  return 'TabSummary(id: ${_this.id}, number: ${_this.number}, status: ${_this.status}, diningTable: ${_this.diningTable}, customerName: ${_this.customerName}, openedAt: ${_this.openedAt}, openedBy: ${_this.openedBy}, closedAt: ${_this.closedAt}, activeItemCount: ${_this.activeItemCount}, totals: ${_this.totals}, additionalProperties: ${_this.additionalProperties})';
}


}

/// @nodoc
abstract mixin class $TabSummaryCopyWith<$Res>  {
  factory $TabSummaryCopyWith(TabSummary value, $Res Function(TabSummary) _then) = _$TabSummaryCopyWithImpl;
@useResult
$Res call({
@JsonKey(required: true, disallowNullValue: true) String id,@JsonKey(required: true, disallowNullValue: true, fromJson: TabSummary._read_number, toJson: TabSummary._write_number) int number,@JsonKey(required: true, disallowNullValue: true, fromJson: TabSummary._read_status, toJson: TabSummary._write_status) TabSummaryStatus status,@JsonKey(required: true) TabSummaryDiningTable? diningTable,@JsonKey(required: true) String? customerName,@JsonKey(required: true, disallowNullValue: true, fromJson: TabSummary._read_openedAt, toJson: TabSummary._write_openedAt) DateTime openedAt,@JsonKey(required: true, disallowNullValue: true) UserRef openedBy,@JsonKey(required: true, fromJson: TabSummary._read_closedAt, toJson: TabSummary._write_closedAt) DateTime? closedAt,@JsonKey(required: true, disallowNullValue: true, fromJson: TabSummary._read_activeItemCount, toJson: TabSummary._write_activeItemCount) int activeItemCount,@JsonKey(required: true, disallowNullValue: true) TabTotals totals,@JsonKey(readValue: TabSummary._extras, fromJson: TabSummary._readExtras, includeToJson: false) Map<String, Object?> additionalProperties
});


$TabSummaryDiningTableCopyWith<$Res>? get diningTable;$UserRefCopyWith<$Res> get openedBy;$TabTotalsCopyWith<$Res> get totals;

}
/// @nodoc
class _$TabSummaryCopyWithImpl<$Res>
    implements $TabSummaryCopyWith<$Res> {
  _$TabSummaryCopyWithImpl(this._self, this._then);

  final TabSummary _self;
  final $Res Function(TabSummary) _then;

/// Create a copy of TabSummary
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? number = null,Object? status = null,Object? diningTable = freezed,Object? customerName = freezed,Object? openedAt = null,Object? openedBy = null,Object? closedAt = freezed,Object? activeItemCount = null,Object? totals = null,Object? additionalProperties = null,}) {
  return _then(TabSummary(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,number: null == number ? _self.number : number // ignore: cast_nullable_to_non_nullable
as int,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as TabSummaryStatus,diningTable: freezed == diningTable ? _self.diningTable : diningTable // ignore: cast_nullable_to_non_nullable
as TabSummaryDiningTable?,customerName: freezed == customerName ? _self.customerName : customerName // ignore: cast_nullable_to_non_nullable
as String?,openedAt: null == openedAt ? _self.openedAt : openedAt // ignore: cast_nullable_to_non_nullable
as DateTime,openedBy: null == openedBy ? _self.openedBy : openedBy // ignore: cast_nullable_to_non_nullable
as UserRef,closedAt: freezed == closedAt ? _self.closedAt : closedAt // ignore: cast_nullable_to_non_nullable
as DateTime?,activeItemCount: null == activeItemCount ? _self.activeItemCount : activeItemCount // ignore: cast_nullable_to_non_nullable
as int,totals: null == totals ? _self.totals : totals // ignore: cast_nullable_to_non_nullable
as TabTotals,additionalProperties: null == additionalProperties ? _self.additionalProperties : additionalProperties // ignore: cast_nullable_to_non_nullable
as Map<String, Object?>,
  ));
}
/// Create a copy of TabSummary
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabSummaryDiningTableCopyWith<$Res>? get diningTable {
    if (_self.diningTable == null) {
    return null;
  }

  return $TabSummaryDiningTableCopyWith<$Res>(_self.diningTable!, (value) {
    return _then(_self.copyWith(diningTable: value));
  });
}/// Create a copy of TabSummary
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$UserRefCopyWith<$Res> get openedBy {
  
  return $UserRefCopyWith<$Res>(_self.openedBy, (value) {
    return _then(_self.copyWith(openedBy: value));
  });
}/// Create a copy of TabSummary
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TabTotalsCopyWith<$Res> get totals {
  
  return $TabTotalsCopyWith<$Res>(_self.totals, (value) {
    return _then(_self.copyWith(totals: value));
  });
}
}


/// Adds pattern-matching-related methods to [TabSummary].
extension TabSummaryPatterns on TabSummary {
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
