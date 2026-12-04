import 'package:flutter_test/flutter_test.dart';
import 'package:trendcoach/core/domain/pick.dart';
import 'package:trendcoach/features/chat/domain/bet_text_parser.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';

MatchSignal _match(String home, String away) => MatchSignal(
      matchId: '$home-$away',
      league: 'PL',
      kickoff: DateTime.now().add(const Duration(days: 1)),
      home: home,
      away: away,
      model: const Probs(home: 0.5, draw: 0.3, away: 0.2),
    );

void main() {
  group('parseBetText', () {
    test('만원 단위 금액과 배당', () {
      final p = parseBetText('맨유 승 2.1에 3만원');
      expect(p.odds, 2.1);
      expect(p.stake, 30000);
      expect(p.looksLikeBet, isTrue);
    });

    test('만·천 조합과 쉼표 금액', () {
      expect(parseBetText('3만 5천원').stake, 35000);
      expect(parseBetText('배당 1.85 25,000원').stake, 25000);
      expect(parseBetText('배당 1.85 25,000원').odds, 1.85);
    });

    test('1.5만원은 배당이 아니라 금액', () {
      final p = parseBetText('아스널 1.5만원');
      expect(p.stake, 15000);
      expect(p.odds, isNull);
    });

    test('픽 힌트', () {
      expect(parseBetText('첼시전 무 3.4에 1만원').pick, Pick.draw);
      expect(parseBetText('무승부 3.2').pick, Pick.draw);
      expect(parseBetText('원정 2.5 만원').pick, Pick.away);
      expect(parseBetText('리버풀 승 1.7').pick, isNull);
    });

    test('기록이 아닌 질문', () {
      expect(parseBetText('오늘 볼 만한 경기?').looksLikeBet, isFalse);
    });
  });

  group('findMatchInText', () {
    final matches = [_match('아스널', '첼시'), _match('리버풀', '맨유')];

    test('원정팀을 말하면 원정 픽', () {
      final f = findMatchInText('맨유 승 2.1에 3만원', matches);
      expect(f?.match.home, '리버풀');
      expect(f?.side, Pick.away);
    });

    test('공백 무시', () {
      expect(findMatchInText('아 스널 1.9', matches)?.side, Pick.home);
    });

    test('없는 팀', () {
      expect(findMatchInText('토트넘 승 2.0', matches), isNull);
    });
  });
}
