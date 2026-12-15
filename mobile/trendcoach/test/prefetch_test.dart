import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/app.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/features/chat/data/chat_repository.dart';
import 'package:trendcoach/features/chat/data/fake_chat_repository.dart';
import 'package:trendcoach/features/matches/data/matches_repository.dart';
import 'package:trendcoach/features/matches/domain/match_signal.dart';
import 'package:trendcoach/features/record/data/track_record_repository.dart';
import 'package:trendcoach/features/record/domain/track_record.dart';

void main() {
  setUpAll(() => initializeDateFormatting());

  testWidgets('앱이 켜지면(코치 탭) 경기·성적표를 미리 불러 둔다', (tester) async {
    tester.platformDispatcher.localesTestValue = const [Locale('ko', 'KR')];
    addTearDown(tester.platformDispatcher.clearLocalesTestValue);
    var matches = 0, record = 0;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
          chatRepositoryProvider.overrideWithValue(FakeChatRepository(() async => [], delay: Duration.zero)),
          matchesProvider('ALL').overrideWith((ref) async {
            matches++;
            return const MatchesResult(member: false, matches: []);
          }),
          trackRecordProvider.overrideWith((ref) async {
            record++;
            return TrackRecord.fromJson({});
          }),
        ],
        child: const TrendCoachApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('성적표'), findsWidgets, reason: '코치 탭에 있고 다른 탭은 아직 안 열었다');
    expect(matches, 1);
    expect(record, 1);
  });
}
