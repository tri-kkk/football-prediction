import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/util/json.dart';
import '../domain/coach_profile.dart';

class ProfileRepository {
  ProfileRepository(this._api);

  final ApiClient _api;

  Future<CoachProfile> fetch() async => CoachProfile.fromJson(asMap((await _api.get('/api/coach/profile'))['profile']));

  Future<CoachProfile> save(CoachProfile p) async =>
      CoachProfile.fromJson(asMap((await _api.put('/api/coach/profile', p.toJson()))['profile']));
}

final profileRepositoryProvider = Provider<ProfileRepository>(
  (ref) => ProfileRepository(ref.watch(apiClientProvider)),
);

final profileProvider = FutureProvider.autoDispose<CoachProfile>((ref) async {
  await ref.watch(authProvider.future);
  return ref.watch(profileRepositoryProvider).fetch();
});
