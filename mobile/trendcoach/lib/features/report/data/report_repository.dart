import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/network/api_client.dart';
import '../domain/report.dart';

class ReportRepository {
  ReportRepository(this._api);

  final ApiClient _api;

  Future<Dashboard> dashboard() async => Dashboard.fromJson(await _api.get('/api/coach/dashboard'));

  Future<CoachReport> report() async => CoachReport.fromJson(await _api.get('/api/coach/report'));
}

final reportRepositoryProvider = Provider<ReportRepository>(
  (ref) => ReportRepository(ref.watch(apiClientProvider)),
);

final dashboardProvider = FutureProvider.autoDispose<Dashboard>((ref) async {
  await ref.watch(authProvider.future);
  return ref.watch(reportRepositoryProvider).dashboard();
});

final reportProvider = FutureProvider.autoDispose<CoachReport>((ref) async {
  await ref.watch(authProvider.future);
  return ref.watch(reportRepositoryProvider).report();
});
