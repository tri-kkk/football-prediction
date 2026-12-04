import '../../../core/util/json.dart';

/// GET/PUT /api/coach/profile — 단위 베팅·뱅크롤·일 손실 한도.
/// AI 코치가 금액 기본값과 과다 스테이크 경고에 쓴다.
class CoachProfile {
  const CoachProfile({
    required this.unitStake,
    this.bankroll,
    this.dailyLossLimit,
    this.saved = false,
  });

  final int unitStake;
  final int? bankroll;
  final int? dailyLossLimit;

  /// false = 아직 저장 안 함(서버 기본값 15,000원).
  final bool saved;

  factory CoachProfile.fromJson(Map<String, dynamic> j) => CoachProfile(
        unitStake: asInt(j['unitStake']) ?? 15000,
        bankroll: asInt(j['bankroll']),
        dailyLossLimit: asInt(j['dailyLossLimit']),
        saved: j['saved'] == true,
      );

  /// PUT 본문. bankroll·dailyLossLimit 는 null 이면 해제.
  Map<String, dynamic> toJson() => {
        'unitStake': unitStake,
        'bankroll': bankroll,
        'dailyLossLimit': dailyLossLimit,
      };
}
