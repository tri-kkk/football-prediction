import 'package:flutter_test/flutter_test.dart';
import 'package:trendcoach/core/domain/pick.dart';
import 'package:trendcoach/features/bets/domain/bet.dart';
import 'package:trendcoach/features/bets/domain/bet_draft.dart';
import 'package:trendcoach/features/chat/domain/chat_message.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/report/domain/report.dart';

void main() {
  test('MatchSignal: /api/coach/matches 항목', () {
    final m = MatchSignal.fromJson({
      'matchId': '1208123',
      'league': 'PL',
      'kickoff': '2026-12-06T15:00:00Z',
      'home': '아스널',
      'away': '첼시',
      'homeId': 42,
      'awayId': 49,
      'model': {'home': 0.52, 'draw': 0.26, 'away': 0.22},
      'market': {'home': 0.48, 'draw': 0.27, 'away': 0.25, 'overround': 1.05},
      'odds': {'home': 1.98, 'draw': 3.6, 'away': 4.1},
      'signal': {
        'grade': 'A',
        'score': 71.2,
        'formType': '홈 우세형',
        'strengths': {'home': 'strong', 'draw': 'weak', 'away': 'weak'},
        'recommendation': 'HOME',
        'recommendationText': '홈 승 유력',
        'histRate': 0.61,
        'totalMatches': 84,
        'confidence': 'high',
        'patternCode': 'H1-D2-A3',
        'ksmCode': 'K1',
        'gap': {'outcome': 'HOME', 'pp': 4.0, 'strength': 2},
      },
    });
    expect(m.signal?.recommendation, Pick.home);
    expect(m.signal?.isWatch, isFalse);
    expect(m.model.of(Pick.home), 0.52);
    expect(m.odds.of(Pick.away), 4.1);
    expect(m.signal?.gap?.pp, 4.0);
  });

  test('MatchSignal: 비회원 잠금 경기와 관망', () {
    final locked = MatchSignal.fromJson({
      'matchId': 'x',
      'league': 'PD',
      'kickoff': '2026-12-06T15:00:00Z',
      'home': 'A',
      'away': 'B',
      'model': {'home': 0, 'draw': 0, 'away': 0},
      'market': null,
      'odds': {'home': null, 'draw': null, 'away': null},
      'signal': null,
      'locked': true,
    });
    expect(locked.locked, isTrue);
    expect(locked.model.isEmpty, isTrue);
    expect(Signal.fromJson({'grade': 'C', 'recommendation': 'WATCH'}).isWatch, isTrue);
  });

  test('Bet: numeric 이 문자열로 와도 읽음', () {
    final b = Bet.fromJson({
      'id': 'u1',
      'match_id': '1208123',
      'pick': 'AWAY',
      'stake': '30000',
      'bet_odds': '2.10',
      'status': 'won',
      'payout': 63000,
      'clv': 0.021,
      'home_team': '리버풀',
      'away_team': '맨유',
    });
    expect(b.pick, Pick.away);
    expect(b.status, BetStatus.won);
    expect(b.profit, 33000);
  });

  test('BetDraft 검증은 서버 규칙과 같다', () {
    final d = BetDraft(
      matchId: '1',
      home: 'A',
      away: 'B',
      pick: Pick.home,
      kickoff: DateTime.now().add(const Duration(hours: 3)),
    );
    expect(d.withInputs(betOdds: 1.0, stake: 10000).validate(), isNotNull);
    expect(d.withInputs(betOdds: 1.9, stake: 0).validate(), isNotNull);
    expect(d.withInputs(betOdds: 1.9, stake: 10000).validate(), isNull);
    expect(d.withInputs(betOdds: 1.9, stake: 10000).toCreateJson(),
        {'matchId': '1', 'pick': 'HOME', 'stake': 10000.0, 'betOdds': 1.9});
  });

  test('Dashboard', () {
    final d = Dashboard.fromJson({
      'hitRate': 0.55,
      'profit': -12000,
      'roi': -0.04,
      'avgClv': 0.018,
      'clvSampleEnough': true,
      'settledCount': 22,
      'open': {'count': 3, 'stake': 60000},
    });
    expect(d.openCount, 3);
    expect(d.profit, -12000);
  });

  test('ChatReply: 모르는 카드 타입은 버린다', () {
    final r = ChatReply.fromJson({
      'reply': '이렇게 기록할까요?',
      'cards': [
        {
          'type': 'bet_draft',
          'draft': {'matchId': '1', 'home': 'A', 'away': 'B', 'pick': 'DRAW', 'betOdds': 3.2, 'stake': 10000},
        },
        {'type': 'future_card'},
      ],
      'usage': {'remaining': 17},
    });
    expect(r.cards, hasLength(1));
    expect((r.cards.single as BetDraftCard).draft.pick, Pick.draw);
    expect(r.remaining, 17);
  });
}
