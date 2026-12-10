import 'package:flutter_test/flutter_test.dart';
import 'package:trendcoach/features/chat/application/chat_controller.dart';
import 'package:trendcoach/features/matches/domain/match_detail.dart';
import 'package:trendcoach/features/matches/domain/leagues.dart';

void main() {
  test('MatchDetail: /api/coach/match/[id] 상세', () {
    final d = MatchDetail.fromJson({
      'homeForm': [
        {'opponent': '라이프치히', 'score': '3-1', 'result': 'W', 'isHome': true},
      ],
      'awayForm': [],
      'h2h': [
        {'date': '2025-11-08T14:30:00Z', 'home': '바이에른', 'away': '파더보른', 'homeScore': 4, 'awayScore': 0},
      ],
      'h2hSummary': {'home': 5, 'draw': 1, 'away': 0},
      'trend': [
        {'t': '2026-12-03T00:00:00Z', 'h': 0.794, 'd': 0.12, 'a': 0.086},
        {'t': '2026-12-04T21:00:00Z', 'h': 0.831, 'd': 0.105, 'a': 0.064},
      ],
      'toto': {'home': 71.0, 'draw': 13.0, 'away': 16.0, 'total': 12480},
      'ksmStats': {'home': {'gpg': 2.41, 'gapg': 0.86, 'fgWinRate': 0.82}, 'away': null},
      'standings': {
        'home': {'rank': 1, 'points': 32, 'gf': 38, 'ga': 9, 'gd': 29, 'homeRec': {'w': 6, 'd': 0, 'l': 0}, 'awayRec': {'w': 4, 'd': 2, 'l': 0}},
        'away': null,
        'season': 2026,
        'isPrevious': false,
      },
      'teamDeep': {'home': {'played': 12, 'cleanSheet': 7, 'formation': '4-2-3-1', 'goalPeak': '76-90'}, 'away': null},
      'injuries': {'home': ['선수 A (Hamstring)'], 'away': []},
      'topScorer': {'home': {'name': '선수 C', 'goals': 14}, 'away': null},
    });
    expect(d.homeForm.single.result, 'W');
    expect(d.h2hSummary.home, 5);
    expect(d.trendRange!.now.h, closeTo(0.831, 1e-9));
    expect(d.toto!.total, 12480);
    expect(d.ksmStats.home!.gpg, 2.41);
    expect(d.ksmStats.away, isNull);
    expect(d.standings.home!.homeRec!.w, 6);
    expect(d.teamDeep.home!.formation, '4-2-3-1');
    expect(d.injuries.home, hasLength(1));
    expect(d.topScorer.home!.goals, 14);
  });

  test('MatchDetail: 빈 응답도 안전하게 읽는다', () {
    final d = MatchDetail.fromJson(const {});
    expect(d.homeForm, isEmpty);
    expect(d.trendRange, isNull);
    expect(d.toto, isNull);
    expect(d.standings.home, isNull);
  });

  test('ChatState: 경기에서 넘어온 질문은 채우기만 하고 지울 수 있다', () {
    const p = ChatPrefill(text: '바이에른 vs 파더보른 시그널 어때?', matchId: '1', label: '바이에른 vs 파더보른');
    final s = const ChatState(messages: []).withPrefill(p);
    expect(s.prefill, same(p));
    expect(s.copyWith(sending: true).prefill, same(p)); // 다른 상태 변경에도 유지
    expect(s.withPrefill(null).prefill, isNull);
  });

  test('리그 이름: 한국어·영어 둘 다 있고, 모르는 코드는 목록에 없음', () {
    expect(leagueByCode['DED']!.name, '에레디비시');
    expect(leagueByCode['PPL']!.name, '프리메이라리가');
    expect(leagueByCode['FL1']!.name, '리그1');
    expect(leagueByCode['DED']!.en, 'Eredivisie');
    expect(leagueByCode['PL']!.shortEn, 'EPL');
    expect(leagueByCode['XYZ'], isNull);
    expect(leagueCatalog.every((l) => l.en.isNotEmpty && l.shortEn.isNotEmpty), isTrue);
    // 목록의 코드는 겹치지 않고, 지역 묶음은 모두 한 리그 이상
    expect(leagueCatalog.map((l) => l.code).toSet().length, leagueCatalog.length);
    for (final r in LeagueRegion.values) {
      expect(leagueCatalog.any((l) => l.region == r), isTrue, reason: r.name);
    }
    expect(defaultFavoriteLeagues.every(leagueByCode.containsKey), isTrue);
  });

  test('리그 검색: 한글·짧은 이름·영문·코드, 공백·대소문자 무시', () {
    List<String> q(String s) => leagueCatalog.where((l) => l.matches(s)).map((l) => l.code).toList();
    expect(q('튀르키예'), ['TSL']);
    expect(q('k리그'), ['KL1']);
    expect(q('premier league'), ['PL', 'EGY']);
    expect(q('south africa'), ['RSA']);
    expect(q('bl1'), ['BL1']);
    expect(q('리그2'), isEmpty, reason: '2부는 코치에서 뺌');
    expect(q(''), hasLength(leagueCatalog.length));
  });
}
