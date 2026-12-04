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
  ('ELC', '챔피언십'),
  ('TSL', '튀르키예'),
  ('JPL', '벨기에'),
  ('SPL', '스코틀랜드'),
  ('ABL', '오스트리아'),
  ('SSL', '스위스'),
  ('DSL', '덴마크'),
  ('GSL', '그리스'),
  ('SB', '세리에B'),
  ('FL2', '리그2'),
  ('BL2', '분데스2'),
  ('SD', '라리가2'),
  ('MLS', 'MLS'),
  ('BSA', '브라질'),
  ('ARG', '아르헨티나'),
  ('LMX', '리가MX'),
  ('SAL', '사우디'),
  ('ALG', 'A리그'),
  ('J1', 'J1'),
  ('J2', 'J2'),
  ('KL1', 'K리그1'),
  ('KL2', 'K리그2'),
  ('CSL', '중국'),
  ('EGY', '이집트'),
  ('RSA', '남아공'),
  ('MAR', '모로코'),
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
  'ELC': '챔피언십',
  'SB': '세리에B',
  'FL2': '리그2',
  'BL2': '분데스리가2',
  'SD': '라리가2',
  'TSL': '쉬페르리그',
  'JPL': '벨기에 프로리그',
  'SPL': '스코틀랜드 프리미어십',
  'ABL': '오스트리아 분데스리가',
  'SSL': '스위스 슈퍼리그',
  'DSL': '덴마크 수페르리가',
  'GSL': '그리스 슈퍼리그',
  'SAL': '사우디 프로리그',
  'ALG': 'A리그',
  'MLS': 'MLS',
  'LMX': '리가 MX',
  'BSA': '브라질 세리에A',
  'ARG': '아르헨티나 리가',
  'CSL': '중국 슈퍼리그',
  'EGY': '이집트 프리미어리그',
  'RSA': '남아공 프리미어리그',
  'MAR': '모로코 보톨라',
  'J1': 'J1리그',
  'J2': 'J2리그',
  'KL1': 'K리그1',
  'KL2': 'K리그2',
};

String leagueLabel(String? code) => code == null ? '' : leagueNames[code] ?? code;
