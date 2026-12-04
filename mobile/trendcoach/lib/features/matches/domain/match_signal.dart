import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';

/// 서버 lib/coachMatchService.ts 의 MatchSignal 과 1:1.
/// 확률은 0~1, gap.pp 는 퍼센트포인트.
class Probs {
  const Probs({required this.home, required this.draw, required this.away});

  final double home;
  final double draw;
  final double away;

  factory Probs.fromJson(Map<String, dynamic> j) => Probs(
        home: asDouble(j['home']) ?? 0,
        draw: asDouble(j['draw']) ?? 0,
        away: asDouble(j['away']) ?? 0,
      );

  double of(Pick p) => switch (p) {
        Pick.home => home,
        Pick.draw => draw,
        Pick.away => away,
      };

  bool get isEmpty => home == 0 && draw == 0 && away == 0;
}

class OddsLine {
  const OddsLine({this.home, this.draw, this.away});

  final double? home;
  final double? draw;
  final double? away;

  factory OddsLine.fromJson(Map<String, dynamic> j) =>
      OddsLine(home: asDouble(j['home']), draw: asDouble(j['draw']), away: asDouble(j['away']));

  double? of(Pick p) => switch (p) {
        Pick.home => home,
        Pick.draw => draw,
        Pick.away => away,
      };
}

class SignalGap {
  const SignalGap({required this.outcome, required this.pp, required this.strength});

  final Pick? outcome;
  final double pp;
  final double strength;

  factory SignalGap.fromJson(Map<String, dynamic> j) => SignalGap(
        outcome: Pick.fromCode(j['outcome']),
        pp: asDouble(j['pp']) ?? 0,
        strength: asDouble(j['strength']) ?? 0,
      );
}

class Signal {
  const Signal({
    required this.grade,
    required this.score,
    required this.formType,
    required this.recommendation,
    required this.recommendationText,
    this.histRate,
    this.totalMatches,
    this.confidence,
    this.gap,
  });

  final String grade;
  final double score;
  final String formType;

  /// null 이면 관망(WATCH) — 추천하지 않는다.
  final Pick? recommendation;
  final String recommendationText;
  final double? histRate;
  final int? totalMatches;
  final String? confidence;
  final SignalGap? gap;

  bool get isWatch => recommendation == null;

  factory Signal.fromJson(Map<String, dynamic> j) => Signal(
        grade: asString(j['grade']) ?? 'C',
        score: asDouble(j['score']) ?? 0,
        formType: asString(j['formType']) ?? '',
        recommendation: Pick.fromCode(j['recommendation']),
        recommendationText: asString(j['recommendationText']) ?? '',
        histRate: asDouble(j['histRate']),
        totalMatches: asInt(j['totalMatches']),
        confidence: asString(j['confidence']),
        gap: j['gap'] is Map<String, dynamic> ? SignalGap.fromJson(j['gap'] as Map<String, dynamic>) : null,
      );
}

class MatchSignal {
  const MatchSignal({
    required this.matchId,
    required this.league,
    required this.kickoff,
    required this.home,
    required this.away,
    required this.model,
    this.homeId,
    this.awayId,
    this.round,
    this.market,
    this.odds = const OddsLine(),
    this.signal,
    this.teaser = false,
    this.locked = false,
  });

  final String matchId;
  final String league;
  final DateTime kickoff;
  final String home;
  final String away;
  final int? homeId;
  final int? awayId;
  final String? round;
  final Probs model;
  final Probs? market;
  final OddsLine odds;
  final Signal? signal;

  /// 비회원 맛보기로 공개된 경기.
  final bool teaser;

  /// 비회원이라 시그널이 가려진 경기.
  final bool locked;

  bool get started => kickoff.isBefore(DateTime.now());

  factory MatchSignal.fromJson(Map<String, dynamic> j) => MatchSignal(
        matchId: asString(j['matchId']) ?? '',
        league: asString(j['league']) ?? '',
        kickoff: asDate(j['kickoff']) ?? DateTime.fromMillisecondsSinceEpoch(0),
        home: asString(j['home']) ?? '',
        away: asString(j['away']) ?? '',
        homeId: asInt(j['homeId']),
        awayId: asInt(j['awayId']),
        round: asString(j['round']),
        model: Probs.fromJson(asMap(j['model'])),
        market: j['market'] is Map<String, dynamic> ? Probs.fromJson(j['market'] as Map<String, dynamic>) : null,
        odds: OddsLine.fromJson(asMap(j['odds'])),
        signal: j['signal'] is Map<String, dynamic> ? Signal.fromJson(j['signal'] as Map<String, dynamic>) : null,
        teaser: j['teaser'] == true,
        locked: j['locked'] == true,
      );
}

class MatchesResult {
  const MatchesResult({required this.member, required this.matches});

  final bool member;
  final List<MatchSignal> matches;
}

/// 코치 웹 경기 탭과 같은 리그 필터.
const leagueFilters = <(String, String)>[
  ('ALL', '전체'),
  ('PL', 'EPL'),
  ('PD', '라리가'),
  ('BL1', '분데스'),
  ('SA', '세리에A'),
  ('FL1', '리그1'),
  ('DED', '에레디비시'),
  ('PPL', '프리메이라'),
  ('J1', 'J1'),
  ('KL1', 'K리그1'),
];

/// 리그 코드 → 화면에 쓰는 이름(서버 lib/ksmModel.ts LEAGUES 와 같은 이름).
const leagueNames = <String, String>{
  'PL': '프리미어리그',
  'PD': '라리가',
  'BL1': '분데스리가',
  'SA': '세리에A',
  'FL1': '리그1',
  'DED': '에레디비시',
  'PPL': '프리메이라리가',
  'J1': 'J1리그',
  'KL1': 'K리그1',
};

String leagueLabel(String? code) => code == null ? '' : leagueNames[code] ?? code;
