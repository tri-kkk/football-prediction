import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/util/json.dart';
import 'social_sign_in.dart';

/// 서버 로그인 결과. [requiresConsent]면 약관 동의 전이라 토큰을 아직 저장하지 않는다.
class LoginResult {
  const LoginResult({required this.accessToken, required this.email, required this.requiresConsent});

  final String accessToken;
  final String email;
  final bool requiresConsent;
}

/// 메인 앱과 같은 모바일 인증 API를 쓴다(계정도 TrendSoccer 와 같다).
///  - POST /api/v1/mobile/auth/{google|apple} → { success, data: { session: { accessToken }, user } }
///  - POST /api/auth/agree-terms → { success, session: { accessToken } }
class AuthRepository {
  AuthRepository(this._api);

  final ApiClient _api;

  static Map<String, String> get _deviceInfo => {'platform': kIsWeb ? 'web' : defaultTargetPlatform.name, 'appVersion': 'trendcoach'};

  Future<LoginResult> login(SocialCredential credential) async {
    final (path, body) = switch (credential) {
      GoogleCredential(:final idToken) => ('/api/v1/mobile/auth/google', <String, Object?>{'idToken': idToken}),
      AppleCredential c => (
        '/api/v1/mobile/auth/apple',
        <String, Object?>{
          'identityToken': c.identityToken,
          'authorizationCode': c.authorizationCode,
          'email': c.email,
          if (c.givenName != null || c.familyName != null) 'fullName': {'givenName': c.givenName, 'familyName': c.familyName},
        },
      ),
    };
    final res = await _api.post(path, {...body, 'deviceInfo': _deviceInfo});
    return parseLogin(res);
  }

  /// 필수 약관(이용약관·개인정보) 동의. 새로 발급된 토큰(termsAgreed=true)을 돌려준다.
  /// 로그인 때 받은 임시 토큰을 Bearer 로 붙인다(본인 확인용).
  Future<String> agreeTerms({required String email, required String pendingToken, required bool marketing}) async {
    final res = await _api.post(bearer: pendingToken, '/api/auth/agree-terms', {
      'email': email,
      'termsAgreed': true,
      'privacyAgreed': true,
      'marketingAgreed': marketing,
    });
    final token = asString(asMap(res['session'])['accessToken']);
    if (token == null || token.isEmpty) throw const ApiException(null, kind: ApiErrorKind.badResponse);
    return token;
  }

  @visibleForTesting
  static LoginResult parseLogin(Map<String, dynamic> res) {
    final data = asMap(res['data']);
    final token = asString(asMap(data['session'])['accessToken']);
    final user = asMap(data['user']);
    final email = asString(user['email']);
    if (token == null || token.isEmpty || email == null) {
      throw const ApiException(null, kind: ApiErrorKind.badResponse);
    }
    return LoginResult(accessToken: token, email: email, requiresConsent: user['requiresConsent'] == true);
  }
}

final authRepositoryProvider = Provider<AuthRepository>((ref) => AuthRepository(ref.watch(apiClientProvider)));
