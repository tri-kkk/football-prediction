import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/record/data/track_record_repository.dart';
import 'package:trendcoach/features/record/domain/track_record.dart';
import 'package:trendcoach/features/record/presentation/record_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';
import 'package:trendcoach/l10n/labels.dart';

final _json = {
  'backtestPeriod': '2025년 1월 ~ 2026년 12월',
  'thresholds': {'strong': 0.72, 'likely': 0.65},
  'revealHours': 72,
  'validation': {
    'period': '2025년 1월 ~ 2026년 12월',
    'baseline': [12303, 5985],
    'picks': [1133, 815],
    'strong': [418, 331],
    'likely': [715, 484],
    'longestStreak': {'strong': 23, 'all': 15},
    'monthly': [
      ['2025-08', 88, 65],
      ['2025-09', 74, 53],
      ['2026-05', 78, 47],
      ['2026-06', 4, 3],
    ],
    'months': {'qualified': 18, 'above65': 16},
    'weeks': {'qualified': 58, 'above70': 35},
    'years': {
      '2025': [420, 303],
      '2026': [713, 512],
    },
    'bands': [
      {'label': '65~72%', 'lo': 0.65, 'n': 715, 'hits': 484},
      {'label': '72~80%', 'lo': 0.72, 'n': 388, 'hits': 307},
    ],
  },
  'live': {
    'since': '2026-12-11T00:00:00Z',
    'all': {'n': 12, 'hits': 9},
    'strong': {'n': 4, 'hits': 4},
    'likely': {'n': 8, 'hits': 5},
    'streak': {'current': 3, 'longest': 5},
    'monthly': [
      ['2026-12', 12, 9],
    ],
    'avgHoursBefore': 69,
  },
  'tiers': {
    'strong': {'n': 416, 'hits': 330, 'rate': 0.793, 'liveN': 0, 'liveHits': 0},
    'likely': {'n': 715, 'hits': 484, 'rate': 0.677, 'liveN': 0, 'liveHits': 0},
  },
  'leagues': [
    {'code': 'SAL', 'n': 80, 'hits': 68, 'rate': 0.85, 'group': 'main', 'liveN': 0},
    {'code': 'ARG', 'n': 134, 'hits': 79, 'rate': 0.59, 'group': 'ref_low', 'liveN': 0},
    {'code': 'KL1', 'n': 9, 'hits': 2, 'rate': 0.22, 'group': 'ref_small', 'liveN': 0},
  ],
  'recent': [
    {
      'matchId': '1',
      'league': 'PD',
      'kickoff': '2026-12-06T20:00:00Z',
      'home': '레알 마드리드',
      'away': '오사수나',
      'pick': 'HOME',
      'tier': 'strong',
      'result': 'HOME',
      'hit': true,
      'score': '2-0',
      'prob': 0.78,
      'hoursBefore': 72,
    },
    {
      'matchId': '2',
      'league': 'PL',
      'kickoff': '2026-12-06T15:00:00Z',
      'home': '리버풀',
      'away': '리즈',
      'pick': 'HOME',
      'tier': 'likely',
      'result': 'DRAW',
      'hit': false,
      'score': '1-1',
      'prob': 0.68,
      'hoursBefore': 71,
    },
  ],
};

void main() {
  setUpAll(() => initializeDateFormatting('ko'));

  test('공개 픽 파싱: 잠긴 경기는 단계만', () {
    final p = PublicPick.fromJson({'side': null, 'prob': null, 'tier': 'strong', 'group': 'ref_low'});
    expect(p.isPublic, isTrue);
    expect(p.isStrong, isTrue);
    expect(p.side, isNull);
    final ko = lookupAppLocalizations(const Locale('ko'));
    final en = lookupAppLocalizations(const Locale('en'));
    expect(tierLabel(ko, p.tier), '매우 유력');
    expect(groupLabel(ko, p.group), '참고 리그 · 정확도 낮음');
    expect(tierLabel(en, p.tier), 'Strong');
    expect(groupLabel(en, p.group), 'Reference league · lower accuracy');
  });

  test('성적표 파싱: 검증 기록과 실제 공개 기록을 나눠 읽는다', () {
    final d = TrackRecord.fromJson(_json);
    expect(d.validation.strong.rate, closeTo(331 / 418, 1e-9));
    expect(d.validation.baseline.rate, closeTo(5985 / 12303, 1e-9));
    expect(d.validation.longestStreak, 23);
    expect(d.validation.monthly, hasLength(4));
    expect(d.live.all.n, 12);
    expect(d.live.currentStreak, 3);
    expect(d.recent.first.hoursBefore, 72);
    expect(TrackRecord.fromJson({}).validation.picks.n, 0, reason: '필드 없어도 터지지 않음');
  });

  Widget app(Map<String, dynamic> json, {bool member = false, bool reduce = false, double scale = 1, String lang = 'ko'}) => ProviderScope(
    overrides: [
      trackRecordProvider.overrideWith((ref) async => TrackRecord.fromJson(json)),
      recordMemberProvider.overrideWith((ref) async => member),
    ],
    child: MaterialApp(
      theme: AppTheme.dark(),
      locale: Locale(lang),
      supportedLocales: supportedAppLocales,
      localizationsDelegates: appLocalizationsDelegates,
      home: Builder(
        builder: (context) => MediaQuery(
          data: MediaQuery.of(context).copyWith(disableAnimations: reduce, textScaler: TextScaler.linear(scale)),
          child: const RecordScreen(),
        ),
      ),
    ),
  );

  void screen(WidgetTester tester, Size logical) {
    tester.view.physicalSize = logical * 3;
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  testWidgets('성적표: 결론·선택의 차이·업적·확률대로·실제 채점·리그, 비회원에겐 하단 가입 바', (tester) async {
    screen(tester, const Size(390, 3600));
    await tester.pumpWidget(app(_json));
    await tester.pumpAndSettle();
    expect(find.text('79.2'), findsWidgets, reason: '카운트업 끝나면 최종값');
    expect(find.text('매우 유력 적중률 · 418경기 중 331경기'), findsOneWidget);
    expect(find.text('48.6%'), findsOneWidget, reason: '다 찍기');
    expect(find.text('71.9%'), findsOneWidget, reason: '고른 경기');
    expect(find.text('+23.3%p'), findsOneWidget);
    expect(find.text('연속 적중'), findsOneWidget, reason: '기록은 숫자 칩');
    expect(find.text('23'), findsOneWidget);
    expect(find.textContaining('매우 유력 최장 기록'), findsNothing, reason: '기준 설명은 (i)를 눌러야');
    expect(find.text('예측 확률 vs 실제'), findsOneWidget);
    expect(find.text('67.7%'), findsOneWidget);
    expect(find.text('79.1%'), findsOneWidget);
    // 실제 공개 12경기(<20)는 요약 타일 없이 채점 목록만
    expect(find.text('지금 연속 적중'), findsNothing);
    expect(find.text('실제 공개 기록'), findsOneWidget);
    expect(find.text('유력 · 리버풀 승'), findsOneWidget);
    expect(find.text('1-1  실패', findRichText: true), findsOneWidget, reason: '틀린 픽도 보여 준다, 점수는 오른쪽');
    expect(find.text('71시간 전 공개'), findsOneWidget);
    // 리그: 주요 리그 먼저, 참고 리그는 전체 보기에서
    expect(find.text('참고 리그 · 정확도 낮음 (매우 유력만 공개)'), findsNothing);
    await tester.tap(find.textContaining('전체 리그 보기'));
    await tester.pumpAndSettle();
    expect(find.text('참고 리그 · 정확도 낮음 (매우 유력만 공개)'), findsOneWidget);
    expect(find.text('멤버십 보기'), findsOneWidget, reason: '비회원 하단 바');
    expect(find.textContaining('확실'), findsNothing);
    // (i): 기준 설명은 시트로
    await tester.tap(find.byIcon(Icons.info_outline).first);
    await tester.pumpAndSettle();
    expect(find.text('집계 기준'), findsWidgets);
    expect(find.textContaining('매우 유력 최장 기록'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('가입 바는 첫 화면을 가리지 않고, 아래로 내린 뒤에 올라온다', (tester) async {
    screen(tester, const Size(390, 844));
    await tester.pumpWidget(app(_json));
    await tester.pumpAndSettle();
    AnimatedOpacity bar() => tester.widget<AnimatedOpacity>(find.ancestor(of: find.text('멤버십 보기'), matching: find.byType(AnimatedOpacity)));
    expect(bar().opacity, 0);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, -400));
    await tester.pumpAndSettle();
    expect(bar().opacity, 1);
  });

  testWidgets('멤버에겐 가입 바 없음 · 실제 공개 20경기 이상이면 요약 타일', (tester) async {
    screen(tester, const Size(390, 3600));
    final json = {
      ..._json,
      'live': {
        ...(_json['live'] as Map<String, dynamic>),
        'all': {'n': 24, 'hits': 18},
      },
    };
    await tester.pumpWidget(app(json, member: true));
    await tester.pumpAndSettle();
    expect(find.text('멤버십 보기'), findsNothing);
    expect(find.text('지금 연속 적중'), findsOneWidget);
    expect(find.text('75%'), findsOneWidget);
  });

  testWidgets('실제 채점이 없으면 그 구역은 숨김(빈 안내 없음)', (tester) async {
    screen(tester, const Size(390, 3600));
    final json = {..._json, 'recent': <Object>[], 'live': <String, dynamic>{}};
    await tester.pumpWidget(app(json));
    await tester.pumpAndSettle();
    expect(find.text('실제 공개 기록'), findsNothing);
    expect(find.textContaining('쌓고 있어요'), findsNothing);
  });

  testWidgets('구역은 화면에 들어올 때 재생(아래 구역은 스크롤 전엔 아직)', (tester) async {
    screen(tester, const Size(390, 844));
    await tester.pumpWidget(app(_json));
    await tester.pumpAndSettle();
    Opacity opacityOf(Finder f) => tester.widget<Opacity>(find.ancestor(of: f, matching: find.byType(Opacity)).first);
    expect(opacityOf(find.text('예측 확률 vs 실제')).opacity, 0, reason: '아직 화면 밖');
    await tester.scrollUntilVisible(find.text('예측 확률 vs 실제'), 300, scrollable: find.byType(Scrollable).first);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, -300));
    await tester.pumpAndSettle();
    expect(opacityOf(find.text('예측 확률 vs 실제')).opacity, 1);
  });

  for (final (lang, showAll) in [('ko', '전체 리그 보기'), ('en', 'Show all leagues')]) {
  for (final (name, size, scale) in [
    ('360×640', const Size(360, 640), 1.0),
    ('SE 글씨 1.3배', const Size(375, 667), 1.3),
    ('360×640 글씨 2배', const Size(360, 640), 2.0),
  ]) {
    testWidgets('작은 화면·큰 글씨 넘침 없음($lang): $name', (tester) async {
      screen(tester, Size(size.width, 4200));
      await tester.pumpWidget(app(_json, scale: scale, lang: lang));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining(showAll));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(find.byIcon(Icons.info_outline).first);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: '기준 설명 시트');
    });
  }
  }

  testWidgets('모션 줄이기: 첫 프레임부터 최종 값', (tester) async {
    screen(tester, const Size(390, 3600));
    await tester.pumpWidget(app(_json, reduce: true));
    await tester.pump();
    await tester.pump();
    expect(find.text('79.2'), findsWidgets);
    expect(find.text('+23.3%p'), findsOneWidget);
    expect(find.text('연속 적중'), findsOneWidget);
    await tester.pumpAndSettle();
  });
}
