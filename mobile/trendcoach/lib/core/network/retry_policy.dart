import 'api_exception.dart';

/// Riverpod 3 자동 재시도 정책(ProviderScope.retry).
///
/// 기본값은 어떤 Exception이든 최대 10번(약 40초) 재시도하고, 그동안 화면은 로딩으로 보인다.
/// 401·402 같은 응답은 다시 불러도 같으니 바로 오류 화면으로 보내고,
/// 연결 끊김·5xx만 짧게 두 번까지 다시 시도한다. 시간 초과는 이미 오래 기다렸으니 재시도하지 않는다.
Duration? appRetry(int retryCount, Object error) {
  if (retryCount >= 2) return null;
  if (error is! ApiException) return null;
  final status = error.statusCode;
  final transient = error.kind == ApiErrorKind.offline || (status != null && status >= 500);
  if (!transient) return null;
  return Duration(milliseconds: 500 * (retryCount + 1));
}
