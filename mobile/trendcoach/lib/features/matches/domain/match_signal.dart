import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';
import 'leagues.dart';

/// 서버 lib/coachMatchService.ts 의 MatchSignal 과 1:1.
/// 확률은 0~1, gap.pp 는 퍼센트포인트.
class Probs {
  const Probs({required this.home, required this.draw, required this.away});

  final double home;
  final double draw;
  final double away;

  factory Probs.fromJson(Map<String, dynamic> j) =>
      Probs(home: asDouble(j['home']) ?? 0, draw: asDouble(j['draw']) ?? 0, away: asDouble(j['away']) ?? 0);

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
    this.pick,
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

  /// 공개 픽. null 이면 모델 계산 전.
  final PublicPick? pick;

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
    pick: j['pick'] is Map<String, dynamic> ? PublicPick.fromJson(j['pick'] as Map<String, dynamic>) : null,
  );
}

/// 공개 픽(배당 무관, 모델이 가장 높게 본 쪽). 서버 lib/coachMatchService.ts MatchSignal.pick 과 1:1.
/// tier: 'strong'(매우 유력) | 'likely'(유력) | null(공개 기준 미달). 비회원 잠금 경기는 side·prob 가 null.
class PublicPick {
  const PublicPick({this.side, this.prob, this.tier, required this.group, this.tierN, this.tierRate});

  final Pick? side;
  final double? prob;
  final String? tier;

  /// 'main' | 'ref_low' | 'ref_small'
  final String group;
  final int? tierN;
  final double? tierRate;

  bool get isPublic => tier != null;
  bool get isStrong => tier == 'strong';
  bool get isReference => group != 'main';

  String get tierLabel => tierLabels[tier] ?? '';
  String get groupLabel => groupLabels[group] ?? '';

  factory PublicPick.fromJson(Map<String, dynamic> j) => PublicPick(
        side: Pick.fromCode(j['side']),
        prob: asDouble(j['prob']),
        tier: asString(j['tier']),
        group: asString(j['group']) ?? 'ref_small',
        tierN: asInt(j['tierN']),
        tierRate: asDouble(j['tierRate']),
      );
}

const tierLabels = {'strong': '매우 유력', 'likely': '유력'};
const groupLabels = {'main': '주요 리그', 'ref_low': '참고 리그 · 정확도 낮음', 'ref_small': '참고 리그 · 표본 적음'};

class MatchesResult {
  const MatchesResult({required this.member, required this.matches, this.revealHours = 72, this.nextRevealAt});

  /// false 면 다가오는 픽 0경기(회원제 잠금) — 성적표만 볼 수 있다.
  final bool member;
  final List<MatchSignal> matches;

  /// 멤버 공개 시점(킥오프 몇 시간 전)
  final int revealHours;

  /// 지금 공개된 경기가 없을 때 다음 공개 예정 시각
  final DateTime? nextRevealAt;
}

/// 리그 코드 → 화면에 쓰는 이름. 목록·지역 묶음은 leagues.dart 의 leagueCatalog.
String leagueLabel(String? code) => code == null ? '' : leagueByCode[code]?.name ?? code;
