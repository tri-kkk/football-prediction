import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show Locale;
import 'package:trendcoach/core/locale/app_locale.dart';

/// 영어가 기준. 한국어 번역이 빠지거나, 금지 문구가 들어가면 실패.
void main() {
  Map<String, dynamic> arb(String lang) =>
      jsonDecode(File('lib/l10n/app_$lang.arb').readAsStringSync()) as Map<String, dynamic>;
  Iterable<String> keys(Map<String, dynamic> m) => m.keys.where((k) => !k.startsWith('@'));

  test('ko arb 에 en 의 모든 키가 있고, 남는 키도 없다', () {
    final en = keys(arb('en')).toSet();
    final ko = keys(arb('ko')).toSet();
    expect(en.difference(ko), isEmpty, reason: '번역 누락');
    expect(ko.difference(en), isEmpty, reason: '기준(en)에 없는 키');
  });

  test('영어 문구에 한글이 없다', () {
    final en = arb('en');
    final hangul = RegExp('[가-힣]');
    expect([for (final k in keys(en)) if (hangul.hasMatch(en[k] as String)) k], isEmpty);
  });

  test('"확실" 금지 · 배당·KSM 노출 금지', () {
    for (final lang in ['en', 'ko']) {
      final m = arb(lang);
      for (final k in keys(m)) {
        final v = m[k] as String;
        expect(v.contains('확실'), isFalse, reason: '$lang.$k');
        expect(RegExp(r'KSM|배당|\bodds\b', caseSensitive: false).hasMatch(v), isFalse, reason: '$lang.$k');
      }
    }
  });

  test('기기 언어 → 앱 언어: 한국어면 ko, 그 밖은 en', () {
    expect(resolveAppLocale(const [Locale('ko', 'KR')]), const Locale('ko'));
    expect(resolveAppLocale(const [Locale('en', 'GB')]), const Locale('en'));
    expect(resolveAppLocale(const [Locale('ja'), Locale('ko')]), const Locale('ko'), reason: '목록에서 지원 언어 우선');
    expect(resolveAppLocale(const [Locale('ja')]), const Locale('en'), reason: '지원 안 하면 영어');
  });
}
