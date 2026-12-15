import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/app.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/features/chat/data/chat_repository.dart';
import 'package:trendcoach/features/chat/data/fake_chat_repository.dart';
import 'package:trendcoach/features/chat/domain/chat_message.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';

void main() {
  setUpAll(() => initializeDateFormatting());

  testWidgets('한국어 기기: 탭 4개(코치·경기·내 픽·성적표), 코치에게 물으면 유력 경기 카드', (tester) async {
    tester.platformDispatcher.localesTestValue = const [Locale('ko', 'KR')];
    addTearDown(tester.platformDispatcher.clearLocalesTestValue);
    final match = MatchSignal.fromJson({
      'matchId': '1',
      'league': 'PL',
      'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
      'home': '리버풀',
      'away': '맨유',
      'model': {'home': 0.74, 'draw': 0.16, 'away': 0.10},
      'pick': {'side': 'HOME', 'prob': 0.74, 'tier': 'strong', 'group': 'main', 'tierN': 416, 'tierRate': 0.793},
    });

    await tester.pumpWidget(ProviderScope(
      overrides: [
        tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
        chatRepositoryProvider.overrideWithValue(
          FakeChatRepository(() async => [match], delay: Duration.zero),
        ),
      ],
      child: const TrendCoachApp(),
    ));
    await tester.pumpAndSettle();

    expect(find.text('TrendCoach'), findsOneWidget);
    for (final t in ['코치', '경기', '내 픽', '성적표']) {
      expect(find.text(t), findsWidgets);
    }
    expect(find.text('기록'), findsNothing);
    expect(find.text('리포트'), findsNothing);

    await tester.enterText(find.byType(TextField), '오늘 유력한 경기?');
    await tester.tap(find.byIcon(Icons.arrow_upward));
    await tester.pumpAndSettle();

    expect(find.text('리버풀 vs 맨유'), findsOneWidget);
    expect(find.text('리버풀 승'), findsOneWidget);
    expect(find.textContaining(RegExp(r'\d원')), findsNothing, reason: '금액 없음');
  });

  testWidgets('영어 기기(기본): 영어 화면, 탭을 돌아도 한글이 없다', (tester) async {
    tester.platformDispatcher.localesTestValue = const [Locale('en', 'US')];
    addTearDown(tester.platformDispatcher.clearLocalesTestValue);
    final match = MatchSignal.fromJson({
      'matchId': '1',
      'league': 'PL',
      'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
      'home': 'Liverpool',
      'away': 'Man Utd',
      'model': {'home': 0.74, 'draw': 0.16, 'away': 0.10},
      'pick': {'side': 'HOME', 'prob': 0.74, 'tier': 'strong', 'group': 'main', 'tierN': 416, 'tierRate': 0.793},
    });

    await tester.pumpWidget(ProviderScope(
      overrides: [
        tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
        chatRepositoryProvider.overrideWithValue(
          FakeChatRepository(() async => [match], delay: Duration.zero),
        ),
      ],
      child: const TrendCoachApp(),
    ));
    await tester.pumpAndSettle();

    final hangul = find.textContaining(RegExp('[가-힣]'), findRichText: true);
    for (final t in ['Coach', 'Matches', 'My picks', 'Record']) {
      expect(find.text(t), findsWidgets);
    }
    expect(find.textContaining('Ask about likely matches'), findsOneWidget, reason: '환영 문구');
    expect(hangul, findsNothing);

    await tester.enterText(find.byType(TextField), 'Likely matches today?');
    await tester.tap(find.byIcon(Icons.arrow_upward));
    await tester.pumpAndSettle();
    expect(find.text('Liverpool vs Man Utd'), findsOneWidget);
    expect(find.text('Liverpool win'), findsOneWidget);
    expect(find.text('Strong'), findsOneWidget);
    expect(hangul, findsNothing);

    // 다른 탭(서버 없이 오류·잠금 화면)도 영어
    for (final tab in ['Matches', 'My picks', 'Record']) {
      await tester.tap(find.text(tab).last);
      await tester.pumpAndSettle();
      expect(hangul, findsNothing, reason: '$tab 탭');
    }
  });

  test('미리보기 응답기: 질문에는 경기 카드', () async {
    final repo = FakeChatRepository(
      () async => [
        MatchSignal.fromJson({
          'matchId': '2',
          'league': 'PL',
          'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
          'home': '아스널',
          'away': '첼시',
          'model': {'home': 0.5, 'draw': 0.3, 'away': 0.2},
          'pick': {'side': 'HOME', 'prob': 0.66, 'tier': 'likely', 'group': 'main'},
        }),
        MatchSignal.fromJson({
          'matchId': '3',
          'league': 'PL',
          'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
          'home': 'C',
          'away': 'D',
          'model': {'home': 0.4, 'draw': 0.3, 'away': 0.3},
          'pick': {'side': 'HOME', 'prob': 0.4, 'tier': null, 'group': 'main'},
        }),
      ],
      delay: Duration.zero,
    );
    final r = await repo.send(history: const [], text: '오늘 유력한 경기?');
    expect(r.cards.single, isA<MatchCard>(), reason: '공개 기준 미달 경기는 빼고 유력 이상만');
  });
}
