import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/network/api_exception.dart';
import 'package:trendcoach/core/network/retry_policy.dart';
import 'package:trendcoach/features/picks/data/picks_repository.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized(); // 내 픽이 앱 언어(기기 언어)를 읽는다
  test('401·402·시간 초과는 재시도하지 않고, 끊김·5xx만 두 번까지', () {
    expect(appRetry(0, const ApiException(null, statusCode: 401)), isNull);
    expect(appRetry(0, const ApiException(null, statusCode: 402)), isNull);
    expect(appRetry(0, const ApiException(null, kind: ApiErrorKind.timeout)), isNull);
    expect(appRetry(0, const ApiException(null, kind: ApiErrorKind.offline)), isNotNull);
    expect(appRetry(1, const ApiException(null, statusCode: 503)), isNotNull);
    expect(appRetry(2, const ApiException(null, statusCode: 503)), isNull);
    expect(appRetry(0, Exception('x')), isNull);
  });

  test('비로그인 내 픽: 서버에 묻지 않고 바로 401(로그인 필요)', () async {
    final c = ProviderContainer(
      retry: appRetry,
      overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore())],
    );
    addTearDown(c.dispose);
    final sub = c.listen(mySlipsProvider, (_, _) {});
    addTearDown(sub.close);
    await expectLater(
      c.read(mySlipsProvider.future),
      throwsA(isA<ApiException>().having((e) => e.isUnauthorized, 'isUnauthorized', isTrue)),
    );
  });
}
