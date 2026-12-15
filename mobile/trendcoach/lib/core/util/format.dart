import 'package:intl/intl.dart';

/// 0~1 비율 → '57.3%'. signed 면 '+1.8%'.
String pct(double? v, {int digits = 1, bool signed = false}) {
  if (v == null) return '-';
  final s = (v * 100).toStringAsFixed(digits);
  return '${signed && v > 0 ? '+' : ''}$s%';
}

/// 킥오프 시각. [locale]은 화면 언어(context.l10n.localeName): ko '12/10 (목) 20:00', en '12/10 (Thu) 20:00'.
String kickoffLabel(DateTime t, String locale) => DateFormat('M/d (E) HH:mm', locale).format(t.toLocal());
