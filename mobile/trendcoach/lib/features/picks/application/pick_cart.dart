import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/domain/pick.dart';
import '../../matches/domain/match_signal.dart';

/// 담는 중인 경기 하나. 공개 픽(매우 유력·유력)이 있는 경기만 담을 수 있다.
class CartLeg {
  const CartLeg({
    required this.matchId,
    required this.home,
    required this.away,
    required this.league,
    required this.kickoff,
    required this.side,
    required this.prob,
    required this.tier,
  });

  final String matchId;
  final String home;
  final String away;
  final String league;
  final DateTime kickoff;
  final Pick side;
  final double prob;
  final String tier;

  String get pickText => side.teamLabel(home, away);

  /// 담을 수 없으면 null(잠금·공개 기준 미달·이미 시작).
  static CartLeg? fromMatch(MatchSignal m) {
    final p = m.pick;
    if (m.locked || m.started || p == null || !p.isPublic || p.side == null || p.prob == null) return null;
    return CartLeg(
      matchId: m.matchId,
      home: m.home,
      away: m.away,
      league: m.league,
      kickoff: m.kickoff,
      side: p.side!,
      prob: p.prob!,
      tier: p.tier!,
    );
  }
}

const maxCartLegs = 12;

/// 내 픽 담기 바구니(앱 메모리). 저장하면 비운다.
class PickCart extends Notifier<List<CartLeg>> {
  @override
  List<CartLeg> build() => const [];

  bool contains(String matchId) => state.any((l) => l.matchId == matchId);

  /// 담기/빼기. 담을 수 없는 경기면 false.
  bool toggle(MatchSignal m) {
    if (contains(m.matchId)) {
      remove(m.matchId);
      return true;
    }
    final leg = CartLeg.fromMatch(m);
    if (leg == null || state.length >= maxCartLegs) return false;
    state = [...state, leg];
    return true;
  }

  void remove(String matchId) => state = state.where((l) => l.matchId != matchId).toList();

  void clear() => state = const [];
}

final pickCartProvider = NotifierProvider<PickCart, List<CartLeg>>(PickCart.new);

/// 모두 맞을 확률(모델 확률의 곱). 2경기 이상일 때만 의미가 있다.
double combinedProb(List<CartLeg> legs) => legs.fold(1.0, (p, l) => p * l.prob);
