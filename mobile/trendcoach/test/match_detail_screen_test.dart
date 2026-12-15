import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/core/network/api_exception.dart';
import 'package:trendcoach/features/matches/data/matches_repository.dart';
import 'package:trendcoach/features/matches/domain/match_detail.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/matches/presentation/match_detail_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';

MatchSignal _match() => MatchSignal.fromJson({
      'matchId': '9',
      'league': 'BL1',
      'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
      'home': '바이에른 뮌헨',
      'away': 'SC 파더보른 07',
      'model': {'home': 0.683, 'draw': 0.13, 'away': 0.187},
      'market': {'home': 0.831, 'draw': 0.105, 'away': 0.064},
      'odds': {'home': 1.14, 'draw': 9.04, 'away': 14.65},
      'signal': {'grade': 'S', 'score': 88, 'recommendation': 'HOME', 'recommendationText': '홈 승 유력', 'formType': '홈 우세형', 'histRate': 0.511, 'totalMatches': 697},
      'pick': {'side': 'HOME', 'prob': 0.683, 'tier': 'likely', 'group': 'main', 'tierN': 715, 'tierRate': 0.677},
    });

Widget _app(Override detail) => ProviderScope(
      overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore()), detail],
      child: MaterialApp(
        theme: AppTheme.dark(),
        locale: const Locale('ko'),
        supportedLocales: supportedAppLocales,
        localizationsDelegates: appLocalizationsDelegates,
        home: MatchDetailScreen(matchId: '9', initial: _match()),
      ),
    );

void main() {
  setUpAll(() => initializeDateFormatting('ko'));

  testWidgets('요약·전력 탭, 픽 카드, 배당 없음, 하단 고정 버튼', (tester) async {
    tester.view.physicalSize = const Size(1170, 4200); // 390×1400 — 탭 내용이 한 화면에 들어오게
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final detail = MatchDetail.fromJson({
      'homeForm': [for (final r in ['W', 'W', 'D', 'W', 'W']) {'opponent': '상대', 'score': '2-1', 'result': r, 'isHome': true}],
      'awayForm': [for (final r in ['L', 'D', 'L', 'L', 'W']) {'opponent': '상대', 'score': '0-1', 'result': r, 'isHome': false}],
      'h2h': [{'date': '2025-11-08T14:30:00Z', 'home': '바이에른', 'away': '파더보른', 'homeScore': 4, 'awayScore': 0}],
      'h2hSummary': {'home': 1, 'draw': 0, 'away': 0},
      'trend': [
        {'t': '2026-12-03T00:00:00Z', 'h': 0.794, 'd': 0.12, 'a': 0.086},
        {'t': '2026-12-04T21:00:00Z', 'h': 0.831, 'd': 0.105, 'a': 0.064},
      ],
      'toto': {'home': 71.0, 'draw': 13.0, 'away': 16.0, 'total': 12480},
      'standings': {'home': {'rank': 1}, 'away': {'rank': 17}, 'season': 2026},
      'injuries': {'home': ['선수 A'], 'away': []},
    });
    await tester.pumpWidget(_app(matchDetailProvider('9').overrideWith((ref) async => detail)));
    await tester.pumpAndSettle();

    expect(find.text('트렌드코치 픽'), findsOneWidget);
    expect(find.text('유력'), findsOneWidget);
    expect(find.text('바이에른 뮌헨 승'), findsOneWidget);
    expect(find.text('이 단계 과거 715경기 중 68% 적중'), findsOneWidget);
    expect(find.textContaining('배당'), findsNothing, reason: '배당은 보여 주지 않는다');
    expect(find.text('시장'), findsNothing, reason: '시장 탭 없음');
    expect(find.text('내 픽 담기'), findsOneWidget);
    expect(find.text('코치에게 묻기'), findsOneWidget);

    await tester.tap(find.text('전력'));
    await tester.pumpAndSettle();
    expect(find.text('최근 5경기 폼'), findsOneWidget);
    expect(find.text('내 픽 담기'), findsOneWidget, reason: '탭을 바꿔도 하단 버튼 유지');

    // 담기 → 버튼이 '담음 · 빼기'로 바뀌고 알림, 다시 누르면 뺀다
    await tester.tap(find.text('내 픽 담기'));
    await tester.pump();
    expect(find.text('담음 · 빼기'), findsOneWidget);
    expect(find.text('내 픽에 담았어요 · 1경기'), findsOneWidget);
    await tester.tap(find.text('담음 · 빼기'));
    await tester.pump();
    expect(find.text('내 픽 담기'), findsOneWidget);

  });

  testWidgets('작은 화면(360×740)에서도 넘치지 않는다', (tester) async {
    tester.view.physicalSize = const Size(1080, 2220);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final detail = MatchDetail.fromJson({
      'homeForm': [for (var i = 0; i < 5; i++) {'opponent': '보루시아 묀헨글라트바흐', 'score': '10-10', 'result': 'W', 'isHome': true}],
      'awayForm': [],
      'h2h': [{'date': '2025-11-08T14:30:00Z', 'home': '보루시아 묀헨글라트바흐', 'away': '울버햄튼 원더러스', 'homeScore': 4, 'awayScore': 0}],
      'trend': [
        {'t': '2026-12-03T00:00:00Z', 'h': 0.5, 'd': 0.3, 'a': 0.2},
        {'t': '2026-12-04T21:00:00Z', 'h': 0.55, 'd': 0.27, 'a': 0.18},
      ],
      'toto': {'home': 71.0, 'draw': 13.0, 'away': 16.0, 'total': 1234567},
      'standings': {'home': {'rank': 1, 'points': 100, 'gf': 100, 'ga': 100, 'homeRec': {'w': 10, 'd': 10, 'l': 10}}, 'away': {'rank': 17}, 'season': 2026},
      'injuries': {'home': ['아주 긴 이름의 선수 A (Hamstring)', '선수 B (Knee)'], 'away': []},
      'topScorer': {'home': {'name': '아주 긴 이름의 득점 선두', 'goals': 14}},
    });
    await tester.pumpWidget(_app(matchDetailProvider('9').overrideWith((ref) async => detail)));
    await tester.pumpAndSettle();
    for (final tab in ['전력', '요약']) {
      await tester.tap(find.text(tab));
      await tester.pumpAndSettle();
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('비회원: 전력 탭은 멤버십 안내', (tester) async {
    await tester.pumpWidget(_app(matchDetailProvider('9').overrideWith(
      (ref) async => throw const ApiException(null, statusCode: 402),
    )));
    await tester.pumpAndSettle();
    expect(find.text('폼·상대 전적·순위는 멤버십에서 볼 수 있어요.'), findsOneWidget);
    await tester.tap(find.text('전력'));
    await tester.pumpAndSettle();
    expect(find.textContaining('멤버십에서 볼 수 있어요'), findsOneWidget);
  });
}
