import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';

/// GET /api/coach/track-record (서버 app/api/coach/track-record/route.ts 와 1:1).
/// 숫자 = 과거 데이터 검증(백테스트) + 실제 공개 기록. liveN 으로 실제 기록 수를 나눠 보여 준다.
class TrackRecord {
  const TrackRecord({
    required this.backtestPeriod,
    required this.strongThreshold,
    required this.likelyThreshold,
    required this.tiers,
    required this.leagues,
    required this.recent,
  });

  final String backtestPeriod;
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
    );
  }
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
  });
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
      );
}
