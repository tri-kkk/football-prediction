import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show Locale;
import 'package:trendcoach/core/domain/pick.dart';
import 'package:trendcoach/features/chat/domain/chat_message.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/picks/application/pick_cart.dart';
import 'package:trendcoach/features/picks/domain/pick_slip.dart';
import 'package:trendcoach/l10n/l10n.dart';
import 'package:trendcoach/l10n/labels.dart';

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

  test('PickSlip: 금액 없는 내 픽 묶음과 요약', () {
    final slips = [
      PickSlip.fromJson({
        'id': 's1',
        'status': 'won',
        'legs_count': 2,
        'combined_prob': '0.5412',
        'stake': null,
        'combined_odds': null,
        'legs': [
          {'match_id': '1', 'home_team': '아스널', 'away_team': '첼시', 'pick': 'HOME', 'tier': 'strong', 'model_prob': 0.74, 'leg_status': 'won'},
          {'match_id': '2', 'home_team': 'A', 'away_team': 'B', 'pick': 'AWAY', 'tier': 'likely', 'model_prob': 0.66, 'leg_status': 'won'},
        ],
      }),
      PickSlip.fromJson({
        'id': 's2',
        'status': 'lost',
        'legs': [
          {'match_id': '3', 'home_team': 'C', 'away_team': 'D', 'pick': 'DRAW', 'leg_status': 'lost'},
        ],
      }),
      PickSlip.fromJson({
        'id': 's3',
        'status': 'open',
        'legs': [
          {'match_id': '4', 'home_team': 'E', 'away_team': 'F', 'pick': 'HOME', 'leg_status': null},
        ],
      }),
    ];
    expect(slips.first.isCombo, isTrue);
    expect(slips.first.combinedProb, closeTo(0.5412, 1e-9));
    final ko = lookupAppLocalizations(const Locale('ko'));
    final en = lookupAppLocalizations(const Locale('en'));
    final first = slips.first.legs.first;
    expect(first.pick!.teamLabel(ko, first.home, first.away), '아스널 승');
    expect(first.pick!.teamLabel(en, first.home, first.away), '아스널 win', reason: '팀명은 서버가 언어에 맞게 준다');
    final draw = slips[1].legs.single;
    expect(draw.pick!.teamLabel(ko, draw.home, draw.away), '무승부');
    expect(draw.pick!.teamLabel(en, draw.home, draw.away), 'Draw');
    expect(slips[2].legs.single.result, PickResult.open);

    final sum = PicksSummary.of(slips);
    expect(sum.legsDone, 3);
    expect(sum.legsWon, 2);
    expect(sum.hitRate, closeTo(2 / 3, 1e-9));
    expect(sum.open, 1);
    expect(sum.combosDone, 1);
    expect(sum.combosWon, 1);
  });

  test('CartLeg: 공개 픽만 담을 수 있고 모두 맞을 확률은 곱', () {
    MatchSignal m(String id, Map<String, dynamic>? pick, {bool locked = false}) => MatchSignal.fromJson({
          'matchId': id,
          'league': 'PL',
          'kickoff': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
          'home': 'H$id',
          'away': 'A$id',
          'model': {'home': 0.7, 'draw': 0.2, 'away': 0.1},
          'locked': locked,
          'pick': pick,
        });
    final a = CartLeg.fromMatch(m('1', {'side': 'HOME', 'prob': 0.8, 'tier': 'strong', 'group': 'main'}));
    final b = CartLeg.fromMatch(m('2', {'side': 'AWAY', 'prob': 0.5, 'tier': 'likely', 'group': 'main'}));
    expect(a, isNotNull);
    expect(b!.side.teamLabel(lookupAppLocalizations(const Locale('ko')), b.home, b.away), 'A2 승');
    expect(CartLeg.fromMatch(m('3', {'side': 'HOME', 'prob': 0.6, 'tier': null, 'group': 'main'})), isNull);
    expect(CartLeg.fromMatch(m('4', {'side': null, 'prob': null, 'tier': 'strong', 'group': 'main'}, locked: true)), isNull);
    expect(combinedProb([a!, b]), closeTo(0.4, 1e-9));
  });

  test('ChatReply: 모르는 카드 타입은 버린다', () {
    final r = ChatReply.fromJson({
      'reply': '유력 경기예요.',
      'cards': [
        {
          'type': 'match',
          'match': {'matchId': '1', 'league': 'PL', 'kickoff': '2026-12-06T15:00:00Z', 'home': 'A', 'away': 'B',
            'model': {'home': 0.7, 'draw': 0.2, 'away': 0.1}},
        },
        // 예전 서버의 금액 기록 카드·모르는 카드는 버린다(구버전 호환)
        {'type': 'bet_draft', 'draft': {'matchId': '1', 'pick': 'DRAW'}},
        {'type': 'future_card'},
      ],
      'usage': {'remaining': 17},
    });
    expect(r.cards, hasLength(1));
    expect((r.cards.single as MatchCard).match.home, 'A');
    expect(r.remaining, 17);
  });
}
