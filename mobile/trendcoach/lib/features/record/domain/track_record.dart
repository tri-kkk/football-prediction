import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';

/// GET /api/coach/track-record (서버 app/api/coach/track-record/route.ts 와 1:1).
/// validation = 검증 기록(백테스트), live = 실제 공개 기록(킥오프 72시간 전 공개·고정 픽). 둘은 섞지 않는다.
/// tiers·leagues = 둘을 합친 값(경기 카드의 "이 단계 과거 n경기 중 n%"와 같은 숫자).
class TrackRecord {
  const TrackRecord({
    required this.backtestPeriod,
    required this.strongThreshold,
    required this.likelyThreshold,
    required this.tiers,
    required this.leagues,
    required this.recent,
    required this.validation,
    required this.live,
    this.revealHours = 72,
  });

  final String backtestPeriod;
  final Validation validation;
  final LiveRecord live;
  final int revealHours;
  final double strongThreshold;
  final double likelyThreshold;
  final Map<String, TierStat> tiers;
  final List<LeagueStat> leagues;
  final List<RecentPick> recent;

  int get liveTotal => tiers.values.fold(0, (a, t) => a + t.liveN);

  factory TrackRecord.fromJson(Map<String, dynamic> j) {
    final th = asMap(j['thresholds']);
    final tiers = asMap(j['tiers']);
    return TrackRecord(
      backtestPeriod: asString(j['backtestPeriod']) ?? '',
      strongThreshold: asDouble(th['strong']) ?? 0.72,
      likelyThreshold: asDouble(th['likely']) ?? 0.65,
      tiers: {for (final k in tiers.keys) k: TierStat.fromJson(asMap(tiers[k]))},
      leagues: asMapList(j['leagues']).map(LeagueStat.fromJson).toList(),
      recent: asMapList(j['recent']).map(RecentPick.fromJson).toList(),
      validation: Validation.fromJson(asMap(j['validation'])),
      live: LiveRecord.fromJson(asMap(j['live'])),
      revealHours: asInt(j['revealHours']) ?? 72,
    );
  }
}

/// [경기 수, 적중 수]
class NH {
  const NH(this.n, this.hits);
  final int n;
  final int hits;
  double? get rate => n == 0 ? null : hits / n;

  static NH of(Object? v) {
    if (v is List && v.length >= 2) return NH(asInt(v[0]) ?? 0, asInt(v[1]) ?? 0);
    final m = asMap(v);
    return NH(asInt(m['n']) ?? 0, asInt(m['hits']) ?? 0);
  }
}

class MonthStat {
  const MonthStat(this.month, this.n, this.hits);
  final String month; // YYYY-MM
  final int n;
  final int hits;
  double get rate => n == 0 ? 0 : hits / n;

  static List<MonthStat> list(Object? v) => [
        for (final x in (v is List ? v : const []))
          if (x is List && x.length >= 3) MonthStat('${x[0]}', asInt(x[1]) ?? 0, asInt(x[2]) ?? 0),
      ];
}

class Band {
  const Band(this.label, this.n, this.hits);
  final String label;
  final int n;
  final int hits;
  double get rate => n == 0 ? 0 : hits / n;
}

/// 검증 기록(백테스트): 다 찍기 대비, 단계별, 연속 적중, 월별·주별·연도별, 확률 구간별.
class Validation {
  const Validation({
    required this.period,
    required this.baseline,
    required this.picks,
    required this.strong,
    required this.likely,
    required this.longestStreak,
    required this.monthly,
    required this.monthsQualified,
    required this.monthsAbove65,
    required this.weeksQualified,
    required this.weeksAbove70,
    required this.years,
    required this.bands,
  });

  final String period;
  final NH baseline;
  final NH picks;
  final NH strong;
  final NH likely;
  final int longestStreak;
  final List<MonthStat> monthly;
  final int monthsQualified;
  final int monthsAbove65;
  final int weeksQualified;
  final int weeksAbove70;
  final Map<String, NH> years;
  final List<Band> bands;

  factory Validation.fromJson(Map<String, dynamic> j) {
    final y = asMap(j['years']);
    return Validation(
      period: asString(j['period']) ?? '',
      baseline: NH.of(j['baseline']),
      picks: NH.of(j['picks']),
      strong: NH.of(j['strong']),
      likely: NH.of(j['likely']),
      longestStreak: asInt(asMap(j['longestStreak'])['strong']) ?? 0,
      monthly: MonthStat.list(j['monthly']),
      monthsQualified: asInt(asMap(j['months'])['qualified']) ?? 0,
      monthsAbove65: asInt(asMap(j['months'])['above65']) ?? 0,
      weeksQualified: asInt(asMap(j['weeks'])['qualified']) ?? 0,
      weeksAbove70: asInt(asMap(j['weeks'])['above70']) ?? 0,
      years: {for (final k in y.keys) k: NH.of(y[k])},
      bands: [
        for (final b in asMapList(j['bands'])) Band(asString(b['label']) ?? '', asInt(b['n']) ?? 0, asInt(b['hits']) ?? 0),
      ],
    );
  }
}

/// 실제 공개 기록: 멤버에게 공개(고정)된 픽의 채점.
class LiveRecord {
  const LiveRecord({
    required this.all,
    required this.strong,
    required this.likely,
    required this.currentStreak,
    required this.longestStreak,
    this.avgHoursBefore,
  });

  final NH all;
  final NH strong;
  final NH likely;
  final int currentStreak;
  final int longestStreak;
  final int? avgHoursBefore;

  factory LiveRecord.fromJson(Map<String, dynamic> j) => LiveRecord(
        all: NH.of(j['all']),
        strong: NH.of(j['strong']),
        likely: NH.of(j['likely']),
        currentStreak: asInt(asMap(j['streak'])['current']) ?? 0,
        longestStreak: asInt(asMap(j['streak'])['longest']) ?? 0,
        avgHoursBefore: asInt(j['avgHoursBefore']),
      );
}


class TierStat {
  const TierStat({required this.n, required this.hits, this.rate, required this.liveN});
  final int n;
  final int hits;
  final double? rate;
  final int liveN;

  factory TierStat.fromJson(Map<String, dynamic> j) => TierStat(
        n: asInt(j['n']) ?? 0,
        hits: asInt(j['hits']) ?? 0,
        rate: asDouble(j['rate']),
        liveN: asInt(j['liveN']) ?? 0,
      );
}

class LeagueStat {
  const LeagueStat({required this.code, required this.n, this.rate, required this.group});
  final String code;
  final int n;
  final double? rate;

  /// 'main' | 'ref_low' | 'ref_small'
  final String group;

  factory LeagueStat.fromJson(Map<String, dynamic> j) => LeagueStat(
        code: asString(j['code']) ?? '',
        n: asInt(j['n']) ?? 0,
        rate: asDouble(j['rate']),
        group: asString(j['group']) ?? 'ref_small',
      );
}

class RecentPick {
  const RecentPick({
    required this.matchId,
    required this.league,
    this.kickoff,
    required this.home,
    required this.away,
    this.pick,
    required this.tier,
    this.result,
    this.hit,
    this.score,
    this.prob,
    this.hoursBefore,
  });
  final double? prob;

  /// 킥오프 몇 시간 전에 공개했는지(결과를 보고 넣은 게 아니라는 증거)
  final int? hoursBefore;
  final String matchId;
  final String league;
  final DateTime? kickoff;
  final String home;
  final String away;
  final Pick? pick;
  final String tier;
  final String? result;
  final bool? hit;
  final String? score;

  factory RecentPick.fromJson(Map<String, dynamic> j) => RecentPick(
        matchId: asString(j['matchId']) ?? '',
        league: asString(j['league']) ?? '',
        kickoff: asDate(j['kickoff']),
        home: asString(j['home']) ?? '',
        away: asString(j['away']) ?? '',
        pick: Pick.fromCode(j['pick']),
        tier: asString(j['tier']) ?? '',
        result: asString(j['result']),
        hit: j['hit'] is bool ? j['hit'] as bool : null,
        score: asString(j['score']),
        prob: asDouble(j['prob']),
        hoursBefore: asInt(j['hoursBefore']),
      );
}
