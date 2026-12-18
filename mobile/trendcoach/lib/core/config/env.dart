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

  /// 개발용 모바일 JWT. 디버그 빌드의 설정 화면에서 붙여넣어도 된다(그 값이 우선).
  static const devToken = String.fromEnvironment('DEV_TOKEN');

  /// Google 로그인. Google Cloud 콘솔의 OAuth 클라이언트 ID.
  ///  - 서버용(웹 애플리케이션 유형) ID: 비워 두면 서버 /api/v1/mobile/app-config 의 값(웹 로그인과 같은 GOOGLE_CLIENT_ID)을 쓴다.
  ///  - iOS 유형 ID: iOS 로그인 창에 쓴다. Info.plist에 거꾸로 쓴 ID(URL scheme)도 넣고,
  ///    서버 환경변수 GOOGLE_MOBILE_CLIENT_IDS 에도 넣어야 iOS 로그인이 통과한다.
  static const googleServerClientId = String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID');
  static const googleIosClientId = String.fromEnvironment('GOOGLE_IOS_CLIENT_ID');

  /// true면 채팅이 서버(/api/coach/chat) 대신 앱 안의 미리보기 응답기를 쓴다.
  /// 서버 없이 화면만 볼 때 --dart-define=FAKE_CHAT=true.
  static const fakeChat = bool.fromEnvironment('FAKE_CHAT');
}
