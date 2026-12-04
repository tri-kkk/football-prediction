import '../../../core/util/json.dart';

/// GET /api/coach/dashboard
class Dashboard {
  const Dashboard({
    required this.profit,
    required this.settledCount,
    required this.openCount,
    required this.openStake,
    required this.clvSampleEnough,
    this.hitRate,
    this.roi,
    this.avgClv,
  });

  final double? hitRate;
  final double profit;
  final double? roi;
  final double? avgClv;
  final bool clvSampleEnough;
  final int settledCount;
  final int openCount;
  final double openStake;

  factory Dashboard.fromJson(Map<String, dynamic> j) {
    final open = asMap(j['open']);
    return Dashboard(
      hitRate: asDouble(j['hitRate']),
      profit: asDouble(j['profit']) ?? 0,
      roi: asDouble(j['roi']),
      avgClv: asDouble(j['avgClv']),
      clvSampleEnough: j['clvSampleEnough'] == true,
      settledCount: asInt(j['settledCount']) ?? 0,
      openCount: asInt(open['count']) ?? 0,
      openStake: asDouble(open['stake']) ?? 0,
    );
  }
}

class GroupStat {
  const GroupStat({
    required this.key,
    required this.count,
    required this.clvSample,
    this.avgClv,
    this.hitRate,
    this.roi,
  });

  final String key;
  final int count;
  final int clvSample;
  final double? avgClv;
  final double? hitRate;
  final double? roi;

  factory GroupStat.fromJson(Map<String, dynamic> j) => GroupStat(
        key: asString(j['key']) ?? '-',
        count: asInt(j['count']) ?? 0,
        clvSample: asInt(j['clvSample']) ?? 0,
        avgClv: asDouble(j['avgClv']),
        hitRate: asDouble(j['hitRate']),
        roi: asDouble(j['roi']),
      );
}

/// GET /api/coach/report
class CoachReport {
  const CoachReport({
    required this.byLeague,
    required this.byOddsBand,
    required this.byGrade,
    required this.comment,
  });

  final List<GroupStat> byLeague;
  final List<GroupStat> byOddsBand;
  final List<GroupStat> byGrade;
  final String comment;

  factory CoachReport.fromJson(Map<String, dynamic> j) => CoachReport(
        byLeague: asMapList(j['byLeague']).map(GroupStat.fromJson).toList(),
        byOddsBand: asMapList(j['byOddsBand']).map(GroupStat.fromJson).toList(),
        byGrade: asMapList(j['byGrade']).map(GroupStat.fromJson).toList(),
        comment: asString(j['comment']) ?? '',
      );
}
