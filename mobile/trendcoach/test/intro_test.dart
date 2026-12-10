import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/features/intro/application/intro_gate.dart';
import 'package:trendcoach/features/intro/domain/intro_data.dart';
import 'package:trendcoach/features/intro/presentation/intro_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';

Widget _app(Widget child, {bool reduce = false, double scale = 1, Locale locale = const Locale('ko')}) => MaterialApp(
  locale: locale,
  supportedLocales: supportedAppLocales,
  localizationsDelegates: appLocalizationsDelegates,
  home: Builder(
    builder: (context) => MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: reduce, textScaler: TextScaler.linear(scale)),
      child: child,
    ),
  ),
);

void _screen(WidgetTester tester, Size logical) {
  tester.view.physicalSize = logical * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

void main() {
  test('인트로 숫자는 서버 검증 기록과 같다', () {
    expect(IntroData.strongSequence.length, IntroData.strongN);
    expect('1'.allMatches(IntroData.strongSequence).length, IntroData.strongHits);
    expect(IntroData.strongRate, closeTo(0.792, 0.0005));
    expect(IntroData.picksRate, closeTo(0.719, 0.0005));
    expect(IntroData.qualifiedMonths, 18);
    expect(IntroData.monthsAbove65, 16);
    final sumN = IntroData.monthly.fold<int>(0, (a, m) => a + m.$2);
    expect(sumN, IntroData.picksN, reason: '월별 합 = 공개 픽 수');
  });

  group('노출 규칙', () {
    test('멤버는 안 보임 · 첫 실행은 전체 · 24시간 안엔 다시 안 보임 · 지나면 멤버십 장만', () async {
      SharedPreferences.setMockInitialValues({});
      var now = DateTime(2026, 12, 7, 9);
      final gate = IntroGate(now: () => now);
      expect(await gate.modeFor(member: true), IntroMode.none);
      expect(await gate.isFirstRun(), isTrue);
      expect(await gate.modeFor(member: false), IntroMode.full);
      await gate.markShown();
      expect(await gate.isFirstRun(), isFalse);
      now = now.add(const Duration(hours: 3));
      expect(await gate.modeFor(member: false), IntroMode.none);
      now = now.add(const Duration(hours: 22));
      expect(await gate.modeFor(member: false), IntroMode.paywall);
    });
  });

  testWidgets('4장 흐름: 다음 → 건너뛰기 → 멤버십 장(가격·법적 고지), 닫기는 한 번만', (tester) async {
    SharedPreferences.setMockInitialValues({});
    _screen(tester, const Size(390, 844));
    var closed = 0;
    await tester.pumpWidget(_app(IntroScreen(onClose: () => closed++, onRecord: () {})));
    await tester.pumpAndSettle();
    expect(find.text('확률이 높은 경기만\n골라서 공개해요'), findsOneWidget);
    expect(find.text('79.2'), findsWidgets, reason: '카운트업이 끝나면 최종값');
    expect(find.textContaining('검증 기록(백테스트)'), findsOneWidget);

    await tester.tap(find.text('다음'));
    await tester.pumpAndSettle();
    expect(find.text('100경기 중\n9경기만 골라요'), findsOneWidget);
    expect(find.textContaining('1,133', findRichText: true), findsWidgets);
    expect(find.text('67.7%'), findsOneWidget, reason: '구간 적중률은 막대 뒤에 나타남');

    await tester.tap(find.text('건너뛰기'));
    await tester.pumpAndSettle();
    expect(find.text('다음 유력 경기를\n킥오프 72시간 전에'), findsOneWidget);
    expect(find.text('월 ₩55,000로 시작하기'), findsOneWidget);
    expect(find.textContaining('구매 복원 · 이용약관 · 개인정보처리방침'), findsOneWidget);
    expect(find.textContaining('자동 갱신'), findsOneWidget);
    expect(find.textContaining('확실'), findsNothing, reason: '"확실" 금지');
    final p = await SharedPreferences.getInstance();
    expect(p.getBool('intro_seen_v1'), isTrue, reason: '마지막 장에 닿으면 본 것으로');

    await tester.tap(find.byTooltip('닫기'));
    await tester.tap(find.byTooltip('닫기'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(closed, 1, reason: '연타해도 한 번만 닫힘');
    expect(tester.takeException(), isNull);
  });

  testWidgets('넘길 때 햅틱은 멈춘 뒤 한 번, "다음" 연타는 무시', (tester) async {
    SharedPreferences.setMockInitialValues({});
    _screen(tester, const Size(390, 844));
    var haptics = 0;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'HapticFeedback.vibrate') haptics++;
      return null;
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    await tester.pumpWidget(_app(IntroScreen(onClose: () {}, onRecord: () {})));
    await tester.pumpAndSettle();
    await tester.tap(find.text('다음'));
    await tester.pump(const Duration(milliseconds: 60));
    await tester.tap(find.text('다음'), warnIfMissed: false);
    await tester.pumpAndSettle();
    debugDefaultTargetPlatformOverride = null;
    expect(find.text('100경기 중\n9경기만 골라요'), findsOneWidget, reason: '두 장을 건너뛰지 않음');
    expect(haptics, 1);
  });

  for (final (lang, next) in [('ko', '다음'), ('en', 'Next')]) {
  for (final (name, size, scale) in [
    ('360×640', const Size(360, 640), 1.0),
    ('SE 375×667', const Size(375, 667), 1.0),
    ('390×844 글씨 1.3배', const Size(390, 844), 1.3),
    ('360×640 글씨 2배(1.3으로 제한)', const Size(360, 640), 2.0),
  ]) {
    testWidgets('작은 화면·큰 글씨에서 넘침 없음($lang): $name', (tester) async {
      SharedPreferences.setMockInitialValues({});
      _screen(tester, size);
      await tester.pumpWidget(
        _app(
          IntroScreen(onClose: () {}, onRecord: () {}),
          scale: scale,
          locale: Locale(lang),
        ),
      );
      final errs = <String>[];
      final prev = FlutterError.onError;
      addTearDown(() => FlutterError.onError = prev); // expect 실패해도 원래대로
      FlutterError.onError = (d) => errs.add(
        d
            .toString()
            .split('\n')
            .where((l) => l.contains('overflowed') || l.contains('Row') || l.contains('intro_screen'))
            .take(6)
            .join(' | '),
      );
      for (var i = 0; i < 4; i++) {
        await tester.pumpAndSettle();
        expect(errs, isEmpty, reason: '${i + 1}장');
        final charts = find
            .byType(CustomPaint)
            .evaluate()
            .map((e) => e.size!)
            .where((s) => s.width > 200 && s.height > 40 && s.height < size.height * 0.8);
        if (i < 3) expect(charts.any((s) => s.height >= 140), isTrue, reason: '${i + 1}장 차트 최소 높이');
        if (i < 3) await tester.tap(find.text(next));
      }
      FlutterError.onError = prev;
    });
  }
  }

  testWidgets('재방문(paywall)은 멤버십 장 하나, 모션 줄이기면 첫 프레임부터 최종 상태', (tester) async {
    SharedPreferences.setMockInitialValues({});
    _screen(tester, const Size(390, 844));
    await tester.pumpWidget(_app(IntroScreen(mode: IntroMode.paywall, onClose: () {}, onRecord: () {}), reduce: true));
    await tester.pump();
    expect(find.text('다음 유력 경기를\n킥오프 72시간 전에'), findsOneWidget);
    expect(find.text('다음'), findsNothing);
    expect(find.text('건너뛰기'), findsNothing);
    expect(find.text('₩55,000'), findsOneWidget);
    final p = await SharedPreferences.getInstance();
    expect(p.getInt('intro_paywall_at'), isNotNull);
  });

  testWidgets('모션 줄이기: 4장 모두 첫 프레임에 최종 값', (tester) async {
    SharedPreferences.setMockInitialValues({});
    _screen(tester, const Size(390, 844));
    await tester.pumpWidget(_app(IntroScreen(onClose: () {}, onRecord: () {}), reduce: true));
    await tester.pump();
    expect(find.text('79.2'), findsWidgets);
    await tester.tap(find.text('다음'));
    await tester.pump();
    expect(find.text('67.7%'), findsOneWidget);
    await tester.pumpAndSettle(); // 버튼 눌림 복귀
  });
}
