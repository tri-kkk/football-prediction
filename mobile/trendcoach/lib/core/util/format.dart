import 'package:intl/intl.dart';

final _won = NumberFormat('#,###');

String won(num v) => '${v < 0 ? '-' : ''}${_won.format(v.abs())}원';

String signedWon(num v) => '${v > 0 ? '+' : ''}${won(v)}';

/// 0~1 비율 → '57.3%'. signed 면 '+1.8%'.
String pct(double? v, {int digits = 1, bool signed = false}) {
  if (v == null) return '-';
  final s = (v * 100).toStringAsFixed(digits);
  return '${signed && v > 0 ? '+' : ''}$s%';
}

String odds(double? v) => v == null ? '-' : v.toStringAsFixed(2);

String kickoffLabel(DateTime t) => DateFormat('M/d (E) HH:mm', 'ko').format(t.toLocal());
