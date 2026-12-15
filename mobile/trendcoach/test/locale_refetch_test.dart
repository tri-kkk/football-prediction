import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/core/network/api_client.dart';
import 'package:trendcoach/features/record/data/track_record_repository.dart';

/// 요청마다 그 순간의 앱 언어를 기록하는 가짜 API.
class _FakeApi extends ApiClient {
  _FakeApi(this.ref) : super(Dio());
  final Ref ref;
  final langs = <String>[];

  @override
  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? query}) async {
    langs.add(ref.read(appLocaleProvider).languageCode);
    return <String, dynamic>{};
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('언어를 바꾸면 성적표를 새 언어로 다시 불러온다', () async {
    SharedPreferences.setMockInitialValues({'app_language': 'en'});
    late _FakeApi api;
    final c = ProviderContainer(overrides: [apiClientProvider.overrideWith((ref) => api = _FakeApi(ref))]);
    addTearDown(c.dispose);
    final sub = c.listen(trackRecordProvider, (_, _) {});
    addTearDown(sub.close);

    await c.read(languageChoiceProvider.notifier).set(AppLanguage.en);
    await c.read(trackRecordProvider.future);
    await c.read(languageChoiceProvider.notifier).set(AppLanguage.ko);
    await c.read(trackRecordProvider.future);

    expect(api.langs.last, 'ko');
    expect(api.langs, contains('en'));
  });
}
