/// 빌드 시 --dart-define 으로 바꾸는 값들.
///
///   flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000 \
///               --dart-define=DEV_TOKEN=eyJ... \
///               --dart-define=FAKE_CHAT=false
abstract final class Env {
  /// 코치 API 서버. 기본은 운영(www.trendsoccer.com).
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://www.trendsoccer.com',
  );

  /// 소셜 로그인 붙이기 전까지 쓰는 개발용 모바일 JWT.
  /// 설정 화면에서 붙여넣어도 된다(그 값이 우선).
  static const devToken = String.fromEnvironment('DEV_TOKEN');

  /// true면 채팅이 서버(/api/coach/chat) 대신 앱 안의 미리보기 응답기를 쓴다.
  /// 서버 없이 화면만 볼 때 --dart-define=FAKE_CHAT=true.
  static const fakeChat = bool.fromEnvironment('FAKE_CHAT');
}
