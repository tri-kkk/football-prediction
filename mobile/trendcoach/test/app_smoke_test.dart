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
  setUpAll(() => initializeDateFormatting('ko'));

  testWidgets('채팅으로 기록 → 확인 카드가 뜬다', (tester) async {
    final match = MatchSignal(
      matchId: '1',
      league: 'PL',
      kickoff: DateTime.now().add(const Duration(days: 1)),
      home: '리버풀',
      away: '맨유',
      model: const Probs(home: 0.5, draw: 0.27, away: 0.23),
      odds: const OddsLine(home: 1.8, draw: 3.7, away: 4.2),
    );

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
    expect(find.text('코치'), findsOneWidget);

    await tester.enterText(find.byType(TextField), '맨유 승 4.2에 3만원');
    await tester.tap(find.byIcon(Icons.arrow_upward));
    await tester.pumpAndSettle();

    expect(find.text('기록 확인'), findsOneWidget);
    expect(find.text('리버풀 vs 맨유'), findsOneWidget);
    expect(find.widgetWithText(TextField, '4.20'), findsOneWidget);
    expect(find.widgetWithText(TextField, '30000'), findsOneWidget);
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
          'signal': {'grade': 'A', 'score': 70, 'recommendation': 'HOME', 'recommendationText': ''},
        }),
      ],
      delay: Duration.zero,
    );
    final r = await repo.send(history: const [], text: '오늘 볼 만한 경기?');
    expect(r.cards.single, isA<MatchCard>());
  });
}
