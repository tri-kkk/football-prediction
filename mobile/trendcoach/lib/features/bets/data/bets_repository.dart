import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/util/json.dart';
import '../domain/bet.dart';
import '../domain/bet_draft.dart';

enum BetFilter {
  all('전체', null),
  open('진행중', 'open'),
  settled('정산', 'settled');

  const BetFilter(this.label, this.query);
  final String label;
  final String? query;
}

class BetsRepository {
  BetsRepository(this._api);

  final ApiClient _api;

  /// GET /api/coach/bets?status=open|settled
  Future<List<Bet>> list(BetFilter filter) async {
    final j = await _api.get('/api/coach/bets', query: {if (filter.query != null) 'status': filter.query});
    return asMapList(j['bets']).map(Bet.fromJson).toList();
  }

  /// POST /api/coach/bets → 201 { bet }
  Future<Bet> create(BetDraft draft) async {
    final j = await _api.post('/api/coach/bets', draft.toCreateJson());
    return Bet.fromJson(asMap(j['bet']));
  }
}

final betsRepositoryProvider = Provider<BetsRepository>(
  (ref) => BetsRepository(ref.watch(apiClientProvider)),
);

final betsProvider = FutureProvider.autoDispose.family<List<Bet>, BetFilter>((ref, filter) async {
  await ref.watch(authProvider.future);
  return ref.watch(betsRepositoryProvider).list(filter);
});
