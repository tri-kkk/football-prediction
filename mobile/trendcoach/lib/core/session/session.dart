import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../network/api_client.dart';
import '../util/json.dart';

/// 로그인·멤버십 상태 한 곳. 서버 GET /api/coach/me (subscriptions 단일 소스)와 같은 판정이다.
///
/// - [member]: 코치 플랜(product='coach') 활성. 서버 checkCoachMembership 과 같은 조건이라
///   경기 목록의 member 값과 일치한다.
/// - [mainPremium]: 메인(TrendSoccer) 프리미엄 활성. [bundleEligible]이면 번들가 대상.
class Session {
  const Session({
    required this.authed,
    required this.member,
    this.memberExpiresAt,
    this.plan,
    this.mainPremium = false,
    this.bundleEligible = false,
  });

  static const guest = Session(authed: false, member: false);

  final bool authed;
  final bool member;
  final DateTime? memberExpiresAt;
  final String? plan;
  final bool mainPremium;
  final bool bundleEligible;

  /// { authed, ts: { active, expiresAt }, coach: { active, expiresAt, plan }, bundleEligible }
  factory Session.fromJson(Map<String, dynamic> j) {
    final coach = asMap(j['coach']);
    return Session(
      authed: j['authed'] == true,
      member: coach['active'] == true,
      memberExpiresAt: asDate(coach['expiresAt']),
      plan: asString(coach['plan']),
      mainPremium: asMap(j['ts'])['active'] == true,
      bundleEligible: j['bundleEligible'] == true,
    );
  }
}

/// 토큰이 바뀌면(로그인·로그아웃) 다시 불러온다. 토큰이 없으면 서버에 묻지 않고 비회원.
/// 회원 여부가 필요한 곳(인트로 노출, 성적표 가입 바, 이후 결제)은 이 값만 본다.
final sessionProvider = FutureProvider<Session>((ref) async {
  final token = await ref.watch(authProvider.future);
  if (token == null || token.isEmpty) return Session.guest;
  return Session.fromJson(await ref.watch(apiClientProvider).get('/api/coach/me'));
});
