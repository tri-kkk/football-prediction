import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/core/network/retry_policy.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/matches/presentation/matches_screen.dart';
import 'package:trendcoach/features/picks/presentation/my_picks_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';

void main() {
  setUpAll(initializeDateFormatting);

  Widget app(Widget home, {String lang = 'ko', double scale = 1}) => ProviderScope(
    retry: appRetry,
    overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore())],
    child: MaterialApp(
      theme: AppTheme.dark(),
      locale: Locale(lang),
      supportedLocales: supportedAppLocales,
      localizationsDelegates: appLocalizationsDelegates,
      home: Builder(
        builder: (context) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
          child: Scaffold(body: home),
        ),
      ),
    ),
  );

  final locked = MatchesResult(
    member: false,
    matches: const [],
    lockedCount: 7,
    lockedLeagues: const [('PL', 3), ('PD', 2), ('BL1', 2)],
  );

  testWidgets('경기 탭 비회원: 잠긴 경기 수·리그 맛보기 + 근거 + 혜택 + 버튼', (tester) async {
    await tester.pumpWidget(app(PicksLocked(result: locked)));
    await tester.pumpAndSettle();
    expect(find.text('7'), findsOneWidget);
    expect(find.text('지금 멤버에게 공개된 경기'), findsOneWidget);
    expect(find.textContaining('프리미어리그', findRichText: true), findsOneWidget);
    expect(find.text('유력 경기는 멤버에게만 공개돼요'), findsOneWidget);
    expect(find.textContaining('79.2', findRichText: true), findsOneWidget);
    expect(find.text('앞으로의 결과를 보장하지 않아요.'), findsOneWidget);
    expect(find.text('멤버가 받는 것'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('멤버십 보기'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('성적표 먼저 보기'), findsOneWidget);
    expect(find.textContaining('확실'), findsNothing);
  });

  testWidgets('영어: 1경기는 단수', (tester) async {
    final one = MatchesResult(member: false, matches: const [], lockedCount: 1, lockedLeagues: const [('PL', 1)]);
    await tester.pumpWidget(app(PicksLocked(result: one), lang: 'en'));
    await tester.pumpAndSettle();
    expect(find.text('match open to members now'), findsOneWidget);
  });

  testWidgets('지금 공개된 경기가 없으면 다음 공개 시각', (tester) async {
    final none = MatchesResult(member: false, matches: const [], nextRevealAt: DateTime(2026, 12, 12, 21));
    await tester.pumpWidget(app(PicksLocked(result: none)));
    await tester.pumpAndSettle();
    expect(find.textContaining('다음 공개'), findsOneWidget);
    expect(find.text('0'), findsNothing, reason: '0 대신 다음 공개 시각');
  });

  testWidgets('공개된 경기도 다음 공개 시각도 없으면 맛보기 띠 숨김', (tester) async {
    await tester.pumpWidget(app(PicksLocked(result: const MatchesResult(member: false, matches: []))));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.lock_rounded), findsNothing);
    expect(find.text('유력 경기는 멤버에게만 공개돼요'), findsOneWidget);
  });

  testWidgets('내 픽 비로그인: 개발용 문구 없이 내 픽 소개와 로그인', (tester) async {
    await tester.pumpWidget(app(const MyPicksScreen()));
    await tester.pumpAndSettle();
    expect(find.text('담아 둔 픽, 결과까지 자동으로'), findsOneWidget);
    expect(find.textContaining('개발용'), findsNothing);
    expect(find.text('이렇게 쌓여요'), findsOneWidget, reason: '경기 탭과 다른 화면: 단계 안내');
    expect(find.textContaining('79.2', findRichText: true), findsNothing);
    await tester.scrollUntilVisible(find.text('로그인'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('로그인'), findsOneWidget);
  });

  for (final lang in ['ko', 'en']) {
    for (final (name, size, scale) in [
      ('360×640', const Size(360, 640), 1.0),
      ('360×640 글씨 2배', const Size(360, 640), 2.0),
    ]) {
      testWidgets('비회원 안내 넘침 없음($lang): $name', (tester) async {
        tester.view.physicalSize = size * 3;
        tester.view.devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(app(PicksLocked(result: locked), lang: lang, scale: scale));
        await tester.pumpAndSettle();
        await tester.drag(find.byType(Scrollable).first, const Offset(0, -2000));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      });
    }
  }
}
