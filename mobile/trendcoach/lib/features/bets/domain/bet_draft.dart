import '../../../core/domain/pick.dart';
import '../../../core/util/json.dart';
import '../../matches/domain/match_signal.dart';

/// 저장 전 기록 초안. 채팅 확인 카드와 경기 상세의 "기록하기"가 같이 쓴다.
/// 서버 POST /api/coach/bets 는 matchId·pick·stake·betOdds 만 받고
/// 나머지(리그·팀·시그널 스냅샷)는 서버가 채운다.
class BetDraft {
  const BetDraft({
    required this.matchId,
    required this.home,
    required this.away,
    required this.pick,
    this.league,
    this.kickoff,
    this.betOdds,
    this.stake,
  });

  final String matchId;
  final String home;
  final String away;
  final String? league;
  final DateTime? kickoff;
  final Pick pick;
  final double? betOdds;
  final double? stake;

  factory BetDraft.fromMatch(MatchSignal m, {Pick? pick, double? stake}) {
    final p = pick ?? m.signal?.recommendation ?? Pick.home;
    return BetDraft(
      matchId: m.matchId,
      home: m.home,
      away: m.away,
      league: m.league,
      kickoff: m.kickoff,
      pick: p,
      betOdds: m.odds.of(p),
      stake: stake,
    );
  }

  /// 채팅 API 카드 { type: 'bet_draft', draft: {...} } 의 draft.
  factory BetDraft.fromJson(Map<String, dynamic> j) => BetDraft(
        matchId: asString(j['matchId']) ?? '',
        home: asString(j['home']) ?? '',
        away: asString(j['away']) ?? '',
        league: asString(j['league']),
        kickoff: asDate(j['kickoff']),
        pick: Pick.fromCode(j['pick']) ?? Pick.home,
        betOdds: asDouble(j['betOdds']),
        stake: asDouble(j['stake']),
      );

  BetDraft copyWith({Pick? pick, double? betOdds, double? stake}) => BetDraft(
        matchId: matchId,
        home: home,
        away: away,
        league: league,
        kickoff: kickoff,
        pick: pick ?? this.pick,
        betOdds: betOdds ?? this.betOdds,
        stake: stake ?? this.stake,
      );

  /// 입력칸 값으로 배당·금액을 통째로 바꾼다(빈칸이면 null → 검증에서 걸림).
  BetDraft withInputs({required double? betOdds, required double? stake}) => BetDraft(
        matchId: matchId,
        home: home,
        away: away,
        league: league,
        kickoff: kickoff,
        pick: pick,
        betOdds: betOdds,
        stake: stake,
      );

  /// 서버 validateBetInput 과 같은 규칙. 문제가 없으면 null.
  String? validate() {
    final o = betOdds;
    final s = stake;
    if (o == null || o < 1.01 || o > 1000) return '배당은 1.01~1000 사이로 입력해 주세요.';
    if (s == null || s <= 0) return '금액을 입력해 주세요.';
    final k = kickoff;
    if (k != null && k.isBefore(DateTime.now())) return '이미 시작된 경기예요.';
    return null;
  }

  Map<String, dynamic> toCreateJson() => {
        'matchId': matchId,
        'pick': pick.code,
        'stake': stake,
        'betOdds': betOdds,
      };
}
