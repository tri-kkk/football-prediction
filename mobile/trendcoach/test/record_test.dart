import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/record/data/track_record_repository.dart';
import 'package:trendcoach/features/record/domain/track_record.dart';
import 'package:trendcoach/features/record/presentation/record_screen.dart';

final _json = {
  'backtestPeriod': '2025년 1월 ~ 2026년 12월',
  'thresholds': {'strong': 0.72, 'likely': 0.65},
  'revealHours': 72,
  'validation': {
    'period': '2025년 1월 ~ 2026년 12월',
    'baseline': [12303, 5985], 'picks': [1133, 815], 'strong': [418, 331], 'likely': [715, 484],
    'longestStreak': {'strong': 23, 'all': 15},
    'monthly': [['2025-08', 88, 65], ['2025-09', 74, 53], ['2026-05', 78, 47], ['2026-06', 4, 3]],
    'months': {'qualified': 18, 'above65': 16},
    'weeks': {'qualified': 58, 'above70': 35},
    'years': {'2025': [420, 303], '2026': [713, 512]},
    'bands': [
      {'label': '65~72%', 'lo': 0.65, 'n': 715, 'hits': 484},
      {'label': '72~80%', 'lo': 0.72, 'n': 388, 'hits': 307},
    ],
  },
  'live': {
    'since': '2026-12-11T00:00:00Z',
    'all': {'n': 12, 'hits': 9}, 'strong': {'n': 4, 'hits': 4}, 'likely': {'n': 8, 'hits': 5},
    'streak': {'current': 3, 'longest': 5}, 'monthly': [['2026-12', 12, 9]], 'avgHoursBefore': 69,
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
    {'matchId': '1', 'league': 'PD', 'kickoff': '2026-12-06T20:00:00Z', 'home': '레알 마드리드', 'away': '오사수나', 'pick': 'HOME', 'tier': 'strong', 'result': 'HOME', 'hit': true, 'score': '2-0', 'prob': 0.78, 'hoursBefore': 72},
    {'matchId': '2', 'league': 'PL', 'kickoff': '2026-12-06T15:00:00Z', 'home': '리버풀', 'away': '리즈', 'pick': 'HOME', 'tier': 'likely', 'result': 'DRAW', 'hit': false, 'score': '1-1', 'prob': 0.68, 'hoursBefore': 71},
  ],
};

void main() {
  setUpAll(() => initializeDateFormatting('ko'));

  test('공개 픽 파싱: 잠긴 경기는 단계만', () {
    final p = PublicPick.fromJson({'side': null, 'prob': null, 'tier': 'strong', 'group': 'ref_low'});
    expect(p.isPublic, isTrue);
    expect(p.isStrong, isTrue);
    expect(p.side, isNull);
    expect(p.tierLabel, '매우 유력');
    expect(p.groupLabel, '참고 리그 · 정확도 낮음');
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

  testWidgets('성적표: 한 줄 결론·업적·월별·확률 구간·실제 공개 기록·리그', (tester) async {
    tester.view.physicalSize = const Size(1170, 9000);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [trackRecordProvider.overrideWith((ref) async => TrackRecord.fromJson(_json))],
      child: MaterialApp(theme: AppTheme.dark(), home: const RecordScreen()),
    ));
    await tester.pumpAndSettle();
    expect(find.text('79.2%'), findsOneWidget);
    expect(find.text('418경기 중 331경기'), findsOneWidget);
    expect(find.text('48.6%'), findsOneWidget, reason: '다 찍기 대비');
    expect(find.text('71.9%'), findsOneWidget);
    expect(find.text('23경기'), findsOneWidget);
    expect(find.text('18개월 중 16'), findsOneWidget);
    expect(find.text('말한 확률만큼 맞았어요'), findsOneWidget);
    expect(find.text('실제 공개 기록'), findsOneWidget);
    expect(find.text('평균 킥오프 69시간 전에 공개했어요.'), findsOneWidget);
    expect(find.text('킥오프\n71시간 전 공개'), findsOneWidget);
    expect(find.text('유력 · 리버풀 승'), findsOneWidget);
    expect(find.byIcon(Icons.close), findsOneWidget, reason: '틀린 픽도 보여 준다');
    expect(find.text('주요 리그'), findsOneWidget);
    expect(find.text('참고 리그 · 정확도 낮음'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
