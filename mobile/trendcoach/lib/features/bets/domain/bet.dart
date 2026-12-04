import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';

enum BetStatus {
  open('진행중'),
  won('적중'),
  lost('실패'),
  voided('취소');

  const BetStatus(this.label);
  final String label;

  static BetStatus fromCode(Object? s) => switch (s) {
        'won' => BetStatus.won,
        'lost' => BetStatus.lost,
        'void' => BetStatus.voided,
        _ => BetStatus.open,
      };
}

/// user_bets 한 행 (sql/trendcoach_001_user_bets.sql).
class Bet {
  const Bet({
    required this.id,
    required this.matchId,
    required this.pick,
    required this.stake,
    required this.betOdds,
    required this.status,
    this.league,
    this.homeTeam,
    this.awayTeam,
    this.kickoff,
    this.modelProb,
    this.signalGrade,
    this.payout,
    this.closeOdds,
    this.clv,
    this.createdAt,
  });

  final String id;
  final String matchId;
  final Pick pick;
  final double stake;
  final double betOdds;
  final BetStatus status;
  final String? league;
  final String? homeTeam;
  final String? awayTeam;
  final DateTime? kickoff;
  final double? modelProb;
  final String? signalGrade;
  final double? payout;
  final double? closeOdds;
  final double? clv;
  final DateTime? createdAt;

  double? get profit => status == BetStatus.open ? null : (payout ?? 0) - stake;

  factory Bet.fromJson(Map<String, dynamic> j) => Bet(
        id: asString(j['id']) ?? '',
        matchId: asString(j['match_id']) ?? '',
        pick: Pick.fromCode(j['pick']) ?? Pick.home,
        stake: asDouble(j['stake']) ?? 0,
        betOdds: asDouble(j['bet_odds']) ?? 0,
        status: BetStatus.fromCode(j['status']),
        league: asString(j['league']),
        homeTeam: asString(j['home_team']),
        awayTeam: asString(j['away_team']),
        kickoff: asDate(j['kickoff']),
        modelProb: asDouble(j['model_prob']),
        signalGrade: asString(j['signal_grade']),
        payout: asDouble(j['payout']),
        closeOdds: asDouble(j['close_odds']),
        clv: asDouble(j['clv']),
        createdAt: asDate(j['created_at']),
      );
}
