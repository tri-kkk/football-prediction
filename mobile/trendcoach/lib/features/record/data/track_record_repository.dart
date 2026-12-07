import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/track_record.dart';

/// 성적표는 로그인 없이 공개.
final trackRecordProvider = FutureProvider.autoDispose<TrackRecord>((ref) async {
  final j = await ref.watch(apiClientProvider).get('/api/coach/track-record');
  return TrackRecord.fromJson(j);
});
