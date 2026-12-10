import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/features/matches/application/favorite_leagues.dart';
import 'package:trendcoach/features/matches/data/matches_repository.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/matches/presentation/matches_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';

MatchSignal _m(String id, String league, String home, String away) => MatchSignal.fromJson({
      'matchId': id,
      'league': league,
      'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
      'home': home,
      'away': away,
      'model': {'home': 0.5, 'draw': 0.25, 'away': 0.25},
      'market': {'home': 0.5, 'draw': 0.25, 'away': 0.25},
      'odds': {'home': 1.9, 'draw': 3.4, 'away': 4.1},
      'signal': {'grade': 'B', 'score': 60, 'recommendation': 'HOME', 'recommendationText': '홈 승 유력', 'formType': '홈 우세형'},
      'pick': {'side': 'HOME', 'prob': 0.7, 'tier': 'likely', 'group': 'main', 'tierN': 715, 'tierRate': 0.677},
    });

final _all = MatchesResult(member: true, matches: [
  _m('1', 'PL', '아스널', '첼시'),
  _m('2', 'PL', '리버풀', '에버턴'),
  _m('3', 'TSL', '갈라타사라이', '리제스포르'),
  _noPick('4', 'PL', '번리', '울버햄튼'),
]);

// 공개 기준 미달 경기 — 목록·경기 수에서 빠져야 한다.
MatchSignal _noPick(String id, String league, String home, String away) => MatchSignal.fromJson({
      'matchId': id, 'league': league, 'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
      'home': home, 'away': away, 'model': {'home': 0.4, 'draw': 0.3, 'away': 0.3},
      'pick': {'side': 'HOME', 'prob': 0.4, 'tier': null, 'group': 'main'},
    });

Widget _app() => ProviderScope(
      overrides: [
        tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
        matchesProvider('ALL').overrideWith((ref) async => _all),
      ],
      child: MaterialApp(
        theme: AppTheme.dark(),
        locale: const Locale('ko'),
        supportedLocales: supportedAppLocales,
        localizationsDelegates: appLocalizationsDelegates,
        home: const MatchesScreen(),
      ),
    );

void main() {
  setUpAll(() => initializeDateFormatting('ko'));
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('기본 즐겨찾기 칩 + 경기 수, 시트에서 검색·고정·선택', (tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    // 기본 칩: 전체 3 · EPL 2 · 라리가 0 … / 튀르키예는 칩에 없음
    expect(find.text('전체 3'), findsOneWidget);
    expect(find.byKey(const ValueKey('chip-PL')), findsOneWidget);
    expect(find.byKey(const ValueKey('chip-TSL')), findsNothing);
    expect(find.text('갈라타사라이 vs 리제스포르'), findsOneWidget, reason: '전체에는 모든 리그 픽');
    expect(find.text('번리 vs 울버햄튼'), findsNothing, reason: '공개 기준 미달 경기는 안 보임');

    // 시트 열기 → 지역 묶음과 경기 수
    await tester.tap(find.byKey(const ValueKey('league-picker')));
    await tester.pumpAndSettle();
    expect(find.text('리그 선택'), findsOneWidget);
    expect(find.text('유럽 빅5'), findsOneWidget);

    // 검색 → 튀르키예만
    await tester.enterText(find.byKey(const ValueKey('league-search')), '튀르');
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('league-TSL')), findsOneWidget);
    expect(find.byKey(const ValueKey('league-PL')), findsNothing);
    expect(find.text('1경기'), findsOneWidget);

    // 별표로 고정 → 저장 + 칩 생김
    await tester.tap(find.descendant(of: find.byKey(const ValueKey('league-TSL')), matching: find.byTooltip('칩에 고정')));
    await tester.pumpAndSettle();
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getStringList('favorite_leagues'), contains('TSL'));

    // 행 누르면 그 리그만
    await tester.tap(find.text('쉬페르리그'));
    await tester.pumpAndSettle();
    expect(find.text('리그 선택'), findsNothing);
    expect(find.byKey(const ValueKey('chip-TSL')), findsOneWidget);
    expect(find.text('갈라타사라이 vs 리제스포르'), findsOneWidget);
    expect(find.text('아스널 vs 첼시'), findsNothing);

    // 경기 없는 즐겨찾기 리그 → 빈 안내
    await tester.ensureVisible(find.byKey(const ValueKey('chip-PD')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('chip-PD')));
    await tester.pumpAndSettle();
    expect(find.text('라리가에는 지금 공개된 경기가 없어요.'), findsOneWidget);
  });

  testWidgets('즐겨찾기 밖 리그를 고르면 임시 칩으로 보이고, 저장된 즐겨찾기를 불러온다', (tester) async {
    SharedPreferences.setMockInitialValues({'favorite_leagues': ['TSL']});
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('chip-TSL')), findsOneWidget);
    expect(find.byKey(const ValueKey('chip-PL')), findsNothing, reason: '저장값이 기본값을 대체');

    await tester.tap(find.byKey(const ValueKey('league-picker')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('프리미어리그'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('chip-PL')), findsOneWidget, reason: '고른 리그는 즐겨찾기가 아니어도 칩에 보임');
    expect(find.text('아스널 vs 첼시'), findsOneWidget);
  });

  test('즐겨찾기 토글은 목록 순서로 정렬', () async {
    final c = ProviderContainer();
    addTearDown(c.dispose);
    final n = c.read(favoriteLeaguesProvider.notifier);
    await Future<void>.delayed(Duration.zero);
    await n.toggle('MAR');
    await n.toggle('PL'); // 기본값에 있던 PL 해제
    expect(c.read(favoriteLeaguesProvider), ['PD', 'BL1', 'SA', 'FL1', 'KL1', 'MAR']);
  });
}
