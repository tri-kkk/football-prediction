import '../../../core/util/json.dart';

/// GET /api/coach/match/[matchId] 의 상세(멤버십 전용) — 전력·시장 탭에 쓰는 부분만.
/// 서버 app/api/coach/match/[matchId]/route.ts computeDetail() 과 1:1.
class MatchDetail {
  const MatchDetail({
    required this.homeForm,
    required this.awayForm,
    required this.h2h,
    required this.h2hSummary,
    required this.trend,
    this.toto,
    required this.ksmStats,
    required this.standings,
    required this.teamDeep,
    required this.injuries,
    required this.topScorer,
  });

  final List<FormItem> homeForm;
  final List<FormItem> awayForm;
  final List<H2hRow> h2h;
  final ({int home, int draw, int away}) h2hSummary;
  final List<TrendPoint> trend;
  final TotoVote? toto;
  final Pair<KsmStat> ksmStats;
  final Standings standings;
  final Pair<TeamDeep> teamDeep;
  final ({List<String> home, List<String> away}) injuries;
  final Pair<TopScorer> topScorer;

  factory MatchDetail.fromJson(Map<String, dynamic> j) {
    final sum = asMap(j['h2hSummary']);
    final inj = asMap(j['injuries']);
    List<String> strings(Object? v) => v is List ? v.map((e) => e.toString()).toList() : const [];
    return MatchDetail(
      homeForm: asMapList(j['homeForm']).map(FormItem.fromJson).toList(),
      awayForm: asMapList(j['awayForm']).map(FormItem.fromJson).toList(),
      h2h: asMapList(j['h2h']).map(H2hRow.fromJson).toList(),
      h2hSummary: (home: asInt(sum['home']) ?? 0, draw: asInt(sum['draw']) ?? 0, away: asInt(sum['away']) ?? 0),
      trend: asMapList(j['trend']).map(TrendPoint.fromJson).toList(),
      toto: j['toto'] is Map<String, dynamic> ? TotoVote.fromJson(j['toto'] as Map<String, dynamic>) : null,
      ksmStats: Pair.fromJson(asMap(j['ksmStats']), KsmStat.fromJson),
      standings: Standings.fromJson(asMap(j['standings'])),
      teamDeep: Pair.fromJson(asMap(j['teamDeep']), TeamDeep.fromJson),
      injuries: (home: strings(inj['home']), away: strings(inj['away'])),
      topScorer: Pair.fromJson(asMap(j['topScorer']), TopScorer.fromJson),
    );
  }

  /// 배당 추이: 첫 기록 대비 지금(0~1). 기록이 2개 미만이면 null.
  ({TrendPoint open, TrendPoint now})? get trendRange =>
      trend.length < 2 ? null : (open: trend.first, now: trend.last);
}

/// 홈·원정 짝. 서버가 null 을 주면 해당 쪽도 null.
class Pair<T> {
  const Pair(this.home, this.away);
  final T? home;
  final T? away;

  static Pair<T> fromJson<T>(Map<String, dynamic> j, T Function(Map<String, dynamic>) f) => Pair(
        j['home'] is Map<String, dynamic> ? f(j['home'] as Map<String, dynamic>) : null,
        j['away'] is Map<String, dynamic> ? f(j['away'] as Map<String, dynamic>) : null,
      );

  bool get isEmpty => home == null && away == null;
}

class FormItem {
  const FormItem({required this.opponent, required this.score, required this.result, required this.isHome});
  final String opponent;
  final String score;

  /// 'W' | 'D' | 'L'
  final String result;
  final bool isHome;

  factory FormItem.fromJson(Map<String, dynamic> j) => FormItem(
        opponent: asString(j['opponent']) ?? '',
        score: asString(j['score']) ?? '-',
        result: asString(j['result']) ?? 'D',
        isHome: j['isHome'] == true,
      );
}

class H2hRow {
  const H2hRow({this.date, required this.home, required this.away, this.homeScore, this.awayScore});
  final DateTime? date;
  final String home;
  final String away;
  final int? homeScore;
  final int? awayScore;

  factory H2hRow.fromJson(Map<String, dynamic> j) => H2hRow(
        date: asDate(j['date']),
        home: asString(j['home']) ?? '',
        away: asString(j['away']) ?? '',
        homeScore: asInt(j['homeScore']),
        awayScore: asInt(j['awayScore']),
      );
}

class TrendPoint {
  const TrendPoint({this.t, required this.h, required this.d, required this.a});
  final DateTime? t;
  final double h;
  final double d;
  final double a;

  factory TrendPoint.fromJson(Map<String, dynamic> j) => TrendPoint(
        t: asDate(j['t']),
        h: asDouble(j['h']) ?? 0,
        d: asDouble(j['d']) ?? 0,
        a: asDouble(j['a']) ?? 0,
      );
}

class TotoVote {
  const TotoVote({required this.home, required this.draw, required this.away, required this.total});
  final double home;
  final double draw;
  final double away;
  final int total;

  factory TotoVote.fromJson(Map<String, dynamic> j) => TotoVote(
        home: asDouble(j['home']) ?? 0,
        draw: asDouble(j['draw']) ?? 0,
        away: asDouble(j['away']) ?? 0,
        total: asInt(j['total']) ?? 0,
      );
}

/// 모델이 쓰는 여러 시즌 합산 스탯.
class KsmStat {
  const KsmStat({this.gpg, this.gapg, this.fgWinRate});
  final double? gpg;
  final double? gapg;
  final double? fgWinRate;

  factory KsmStat.fromJson(Map<String, dynamic> j) =>
      KsmStat(gpg: asDouble(j['gpg']), gapg: asDouble(j['gapg']), fgWinRate: asDouble(j['fgWinRate']));
}

class Standing {
  const Standing({this.rank, this.points, this.gf, this.ga, this.gd, this.homeRec, this.awayRec});
  final int? rank;
  final int? points;
  final int? gf;
  final int? ga;
  final int? gd;
  final ({int w, int d, int l})? homeRec;
  final ({int w, int d, int l})? awayRec;

  static ({int w, int d, int l})? _wdl(Object? v) {
    final m = asMap(v);
    return m.isEmpty ? null : (w: asInt(m['w']) ?? 0, d: asInt(m['d']) ?? 0, l: asInt(m['l']) ?? 0);
  }

  factory Standing.fromJson(Map<String, dynamic> j) => Standing(
        rank: asInt(j['rank']),
        points: asInt(j['points']),
        gf: asInt(j['gf']),
        ga: asInt(j['ga']),
        gd: asInt(j['gd']),
        homeRec: _wdl(j['homeRec']),
        awayRec: _wdl(j['awayRec']),
      );
}

class Standings {
  const Standings({this.home, this.away, this.season, this.isPrevious = false});
  final Standing? home;
  final Standing? away;
  final int? season;

  /// 개막 전이라 직전 시즌 순위를 보여 주는 중.
  final bool isPrevious;

  factory Standings.fromJson(Map<String, dynamic> j) => Standings(
        home: j['home'] is Map<String, dynamic> ? Standing.fromJson(j['home'] as Map<String, dynamic>) : null,
        away: j['away'] is Map<String, dynamic> ? Standing.fromJson(j['away'] as Map<String, dynamic>) : null,
        season: asInt(j['season']),
        isPrevious: j['isPrevious'] == true,
      );
}

/// 이번 시즌(개막 전이면 직전 시즌) 팀 심층 스탯.
class TeamDeep {
  const TeamDeep({this.played, this.cleanSheet, this.failedToScore, this.streakWin, this.streakLose, this.formation, this.goalPeak});
  final int? played;
  final int? cleanSheet;
  final int? failedToScore;
  final int? streakWin;
  final int? streakLose;
  final String? formation;
  final String? goalPeak;

  factory TeamDeep.fromJson(Map<String, dynamic> j) => TeamDeep(
        played: asInt(j['played']),
        cleanSheet: asInt(j['cleanSheet']),
        failedToScore: asInt(j['failedToScore']),
        streakWin: asInt(j['streakWin']),
        streakLose: asInt(j['streakLose']),
        formation: asString(j['formation']),
        goalPeak: asString(j['goalPeak']),
      );
}

class TopScorer {
  const TopScorer({this.name, this.goals});
  final String? name;
  final int? goals;

  factory TopScorer.fromJson(Map<String, dynamic> j) => TopScorer(name: asString(j['name']), goals: asInt(j['goals']));
}
