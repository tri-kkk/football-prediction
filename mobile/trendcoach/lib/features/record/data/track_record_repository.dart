import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/locale/app_locale.dart';
import '../../../core/network/api_client.dart';
import '../domain/track_record.dart';

/// 성적표는 로그인 없이 공개.
final trackRecordProvider = FutureProvider.autoDispose<TrackRecord>((ref) async {
  ref.watch(appLocaleProvider); // 언어가 바뀌면 팀 이름 등을 새 언어로 다시 불러온다
  final j = await ref.watch(apiClientProvider).get('/api/coach/track-record');
  return TrackRecord.fromJson(j);
});
