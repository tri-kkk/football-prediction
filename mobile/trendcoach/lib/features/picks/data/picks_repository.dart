import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/locale/app_locale.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/util/json.dart';
import '../application/pick_cart.dart';
import '../domain/pick_slip.dart';

class PicksRepository {
  PicksRepository(this._api);

  final ApiClient _api;

  /// GET /api/coach/slips → { slips: [{ ..., legs: [...] }] } (최신순)
  Future<List<PickSlip>> list() async {
    final j = await _api.get('/api/coach/slips');
    return asMapList(j['slips']).map(PickSlip.fromJson).toList();
  }

  /// POST /api/coach/slips { legs: [{ matchId, pick }] } → 201 { slip }
  /// 확률·단계는 서버가 담는 순간의 값으로 저장한다(앱이 보낸 값은 쓰지 않음).
  Future<PickSlip> save(List<CartLeg> legs) async {
    final j = await _api.post('/api/coach/slips', {
      'legs': [for (final l in legs) {'matchId': l.matchId, 'pick': l.side.code}],
    });
    return PickSlip.fromJson(asMap(j['slip']));
  }
}

final picksRepositoryProvider = Provider<PicksRepository>(
  (ref) => PicksRepository(ref.watch(apiClientProvider)),
);

final mySlipsProvider = FutureProvider.autoDispose<List<PickSlip>>((ref) async {
  ref.watch(appLocaleProvider); // 언어가 바뀌면 팀 이름 등을 새 언어로 다시 불러온다
  final token = await ref.watch(authProvider.future);
  // 비로그인이면 서버에 묻지 않고 바로 '로그인 필요' 화면으로.
  if (token == null) throw const ApiException(null, statusCode: 401);
  return ref.watch(picksRepositoryProvider).list();
});
