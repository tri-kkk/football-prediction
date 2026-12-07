import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';

/// 담아 둔 픽(또는 경기 하나)의 결과 상태. 금액·배당은 없다.
enum PickResult {
  open('결과 대기'),
  won('맞음'),
  lost('틀림'),
  voided('취소');

  const PickResult(this.label);
  final String label;

  bool get settled => this == won || this == lost;

  static PickResult fromCode(Object? s) => switch (s) {
        'won' => PickResult.won,
        'lost' => PickResult.lost,
        'void' => PickResult.voided,
        _ => PickResult.open,
      };
}

/// user_slip_legs 한 행: 담은 경기 하나.
class SlipLeg {
  const SlipLeg({
    required this.matchId,
    required this.home,
    required this.away,
    required this.result,
    this.pick,
    this.tier,
    this.modelProb,
    this.league,
    this.kickoff,
  });

  final String matchId;
  final String home;
  final String away;
  final Pick? pick;

  /// 'strong' | 'likely' | null(담을 때 공개 기준 미달)
  final String? tier;

  /// 담을 때의 모델 확률(0~1)
  final double? modelProb;
  final String? league;
  final DateTime? kickoff;
  final PickResult result;

  String get pickText => pick?.teamLabel(home, away) ?? '-';

  factory SlipLeg.fromJson(Map<String, dynamic> j) => SlipLeg(
        matchId: asString(j['match_id']) ?? '',
        home: asString(j['home_team']) ?? '홈',
        away: asString(j['away_team']) ?? '원정',
        pick: Pick.fromCode(j['pick']),
        tier: asString(j['tier']),
        modelProb: asDouble(j['model_prob']),
        league: asString(j['league']),
        kickoff: asDate(j['kickoff']),
        result: PickResult.fromCode(j['leg_status']),
      );
}

/// user_slips 한 행: 함께 담은 픽 묶음. 1경기면 단일 픽, 2경기 이상이면 조합.
class PickSlip {
  const PickSlip({required this.id, required this.result, required this.legs, this.combinedProb, this.createdAt});

  final String id;
  final PickResult result;
  final List<SlipLeg> legs;

  /// 담을 때 모델 기준 "모두 맞을 확률"(0~1)
  final double? combinedProb;
  final DateTime? createdAt;

  bool get isCombo => legs.length > 1;

  factory PickSlip.fromJson(Map<String, dynamic> j) => PickSlip(
        id: asString(j['id']) ?? '',
        result: PickResult.fromCode(j['status']),
        legs: asMapList(j['legs']).map(SlipLeg.fromJson).toList(),
        combinedProb: asDouble(j['combined_prob']),
        createdAt: asDate(j['created_at']),
      );
}

/// 내 픽 요약: 경기 단위 적중률 · 결과 대기 묶음 수 · 조합 적중.
class PicksSummary {
  const PicksSummary({
    required this.legsDone,
    required this.legsWon,
    required this.open,
    required this.combosDone,
    required this.combosWon,
  });

  final int legsDone;
  final int legsWon;
  final int open;
  final int combosDone;
  final int combosWon;

  double? get hitRate => legsDone == 0 ? null : legsWon / legsDone;
  bool get isEmpty => legsDone == 0 && open == 0;

  factory PicksSummary.of(List<PickSlip> slips) {
    final legs = slips.expand((s) => s.legs).where((l) => l.result.settled).toList();
    final combos = slips.where((s) => s.isCombo && s.result.settled).toList();
    return PicksSummary(
      legsDone: legs.length,
      legsWon: legs.where((l) => l.result == PickResult.won).length,
      open: slips.where((s) => s.result == PickResult.open).length,
      combosDone: combos.length,
      combosWon: combos.where((s) => s.result == PickResult.won).length,
    );
  }
}
