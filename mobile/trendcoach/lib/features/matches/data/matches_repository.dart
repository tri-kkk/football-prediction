import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/locale/app_locale.dart';
import '../../../core/network/api_client.dart';
import '../../../core/util/json.dart';
import '../domain/match_detail.dart';
import '../domain/match_signal.dart';

class MatchesRepository {
  MatchesRepository(this._api);

  final ApiClient _api;

  /// GET /api/coach/matches?league=… 회원: 킥오프 72시간 전 공개·고정된 픽. 비로그인·비회원: 0경기(member=false) + 잠긴 경기 수·리그(teaser).
  Future<MatchesResult> fetch({String league = 'ALL'}) async {
    final j = await _api.get('/api/coach/matches', query: {'league': league});
    return MatchesResult(
      member: j['member'] == true,
      matches: asMapList(j['matches']).map(MatchSignal.fromJson).toList(),
      revealHours: asInt(j['revealHours']) ?? 72,
      nextRevealAt: asDate(j['nextRevealAt']),
      lockedCount: asInt(asMap(j['teaser'])['count']) ?? 0,
      lockedLeagues: [
        for (final e in asMapList(asMap(j['teaser'])['leagues']))
          if (e['code'] is String) (e['code'] as String, asInt(e['n']) ?? 0),
      ],
    );
  }

  /// GET /api/coach/match/[matchId] — 폼·상대 전적·순위·배당 추이 등(멤버십 전용, 아니면 402).
  Future<MatchDetail> detail(String matchId) async =>
      MatchDetail.fromJson(await _api.get('/api/coach/match/$matchId'));
}

final matchDetailProvider = FutureProvider.autoDispose.family<MatchDetail, String>((ref, matchId) async {
  ref.watch(appLocaleProvider); // 언어가 바뀌면 팀 이름 등을 새 언어로 다시 불러온다
  await ref.watch(authProvider.future);
  return ref.watch(matchesRepositoryProvider).detail(matchId);
});

final matchesRepositoryProvider = Provider<MatchesRepository>(
  (ref) => MatchesRepository(ref.watch(apiClientProvider)),
);

final matchesProvider = FutureProvider.autoDispose.family<MatchesResult, String>((ref, league) async {
  ref.watch(appLocaleProvider); // 언어가 바뀌면 팀 이름 등을 새 언어로 다시 불러온다
  await ref.watch(authProvider.future); // 토큰 로딩 후 호출, 토큰 바뀌면 다시 불러옴
  return ref.watch(matchesRepositoryProvider).fetch(league: league);
});
