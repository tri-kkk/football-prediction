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
    {'matchId': '1', 'league': 'PD', 'kickoff': '2026-12-06T20:00:00Z', 'home': '레알 마드리드', 'away': '오사수나', 'pick': 'HOME', 'tier': 'strong', 'result': 'HOME', 'hit': true, 'score': '2-0'},
    {'matchId': '2', 'league': 'PL', 'kickoff': '2026-12-06T15:00:00Z', 'home': '리버풀', 'away': '리즈', 'pick': 'HOME', 'tier': 'likely', 'result': 'DRAW', 'hit': false, 'score': '1-1'},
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

  testWidgets('성적표: 단계 카드, 리그 구분, 최근 결과', (tester) async {
    tester.view.physicalSize = const Size(1170, 3600);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [trackRecordProvider.overrideWith((ref) async => TrackRecord.fromJson(_json))],
      child: MaterialApp(theme: AppTheme.dark(), home: const RecordScreen()),
    ));
    await tester.pumpAndSettle();
    expect(find.text('79%'), findsOneWidget);
    expect(find.text('416경기 중 330 적중'), findsOneWidget);
    expect(find.text('주요 리그'), findsOneWidget);
    expect(find.text('참고 리그 · 정확도 낮음'), findsOneWidget);
    expect(find.text('참고 리그 · 표본 적음'), findsOneWidget);
    expect(find.textContaining('실제 공개 기록이 쌓이면'), findsOneWidget);
    await tester.tap(find.text('최근 7일 공개 픽 결과 (2)'));
    await tester.pumpAndSettle();
    expect(find.text('레알 마드리드 vs 오사수나'), findsOneWidget);
    expect(find.byIcon(Icons.close), findsOneWidget, reason: '틀린 픽도 보여 준다');
    expect(tester.takeException(), isNull);
  });
}
