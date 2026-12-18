import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../../../core/config/env.dart';
import '../../../core/network/api_client.dart';
import '../../../core/util/json.dart';

/// 로그인 수단. 순서는 화면 버튼 순서와 같다.
enum SocialProvider { apple, google }

/// SDK 가 준 증명. 서버 /api/v1/mobile/auth/{provider} 로 보낸다.
sealed class SocialCredential {
  const SocialCredential();
}

class GoogleCredential extends SocialCredential {
  const GoogleCredential(this.idToken);
  final String idToken;
}

class AppleCredential extends SocialCredential {
  const AppleCredential({required this.identityToken, this.authorizationCode, this.email, this.givenName, this.familyName});
  final String identityToken;
  final String? authorizationCode;

  /// 이름·이메일은 Apple 이 첫 로그인 때만 준다.
  final String? email;
  final String? givenName;
  final String? familyName;
}

/// 사용자가 로그인 창을 닫았을 때. 화면에 오류로 보이지 않는다.
class SocialSignInCanceled implements Exception {
  const SocialSignInCanceled();
}

/// SDK 호출을 감싼 것. 테스트에서는 가짜로 바꾼다.
abstract interface class SocialSignIn {
  /// 이 기기·빌드에서 쓸 수 있는 수단(버튼 표시 여부).
  List<SocialProvider> get available;

  /// 취소하면 [SocialSignInCanceled].
  Future<SocialCredential> signIn(SocialProvider provider);

  /// 다음 로그인 때 계정을 다시 고를 수 있게 SDK 쪽 기억도 지운다.
  Future<void> signOut();
}

class PlatformSocialSignIn implements SocialSignIn {
  PlatformSocialSignIn({required this.serverClientId});

  /// 서버용(웹) OAuth 클라이언트 ID. 빌드 값이 없으면 서버 app-config 에서 받는다(웹 로그인과 같은 값).
  final Future<String?> Function() serverClientId;
  Future<void>? _googleInit;

  bool get _isIos => !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;
  bool get _isAndroid => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  /// Android 는 서버용 클라이언트 ID(서버에서 받는다)로 충분하다. iOS 는 빌드 때 iOS 클라이언트 ID 가 필요하다.
  bool get _googleConfigured => _isAndroid || (_isIos && Env.googleIosClientId.isNotEmpty);

  /// Apple 은 iOS 만(Android 는 웹 흐름이라 이번 범위에서 뺐다). App Store 는 다른 소셜 로그인이 있으면 Apple 을 요구한다.
  @override
  List<SocialProvider> get available => [if (_isIos) SocialProvider.apple, if (_googleConfigured) SocialProvider.google];

  Future<void> _ensureGoogle() => _googleInit ??= _initGoogle();

  Future<void> _initGoogle() async {
    try {
      final server = Env.googleServerClientId.isNotEmpty ? Env.googleServerClientId : await serverClientId();
      await GoogleSignIn.instance.initialize(
        clientId: _isIos && Env.googleIosClientId.isNotEmpty ? Env.googleIosClientId : null,
        serverClientId: server == null || server.isEmpty ? null : server,
      );
    } catch (_) {
      _googleInit = null; // 다음 시도에서 다시 받는다
      rethrow;
    }
  }

  @override
  Future<SocialCredential> signIn(SocialProvider provider) async {
    switch (provider) {
      case SocialProvider.google:
        await _ensureGoogle();
        try {
          final account = await GoogleSignIn.instance.authenticate(scopeHint: const ['email', 'profile']);
          final idToken = account.authentication.idToken;
          if (idToken == null || idToken.isEmpty) throw StateError('Google idToken missing');
          return GoogleCredential(idToken);
        } on GoogleSignInException catch (e) {
          if (e.code == GoogleSignInExceptionCode.canceled || e.code == GoogleSignInExceptionCode.interrupted) {
            throw const SocialSignInCanceled();
          }
          rethrow;
        }
      case SocialProvider.apple:
        try {
          final c = await SignInWithApple.getAppleIDCredential(
            scopes: const [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
          );
          final token = c.identityToken;
          if (token == null || token.isEmpty) throw StateError('Apple identityToken missing');
          return AppleCredential(
            identityToken: token,
            authorizationCode: c.authorizationCode,
            email: c.email,
            givenName: c.givenName,
            familyName: c.familyName,
          );
        } on SignInWithAppleAuthorizationException catch (e) {
          if (e.code == AuthorizationErrorCode.canceled) throw const SocialSignInCanceled();
          rethrow;
        }
    }
  }

  @override
  Future<void> signOut() async {
    if (_googleInit == null) return;
    try {
      await GoogleSignIn.instance.signOut();
    } catch (_) {}
  }
}

final socialSignInProvider = Provider<SocialSignIn>(
  (ref) => PlatformSocialSignIn(
    serverClientId: () async {
      final res = await ref.read(apiClientProvider).get('/api/v1/mobile/app-config');
      return asString(asMap(res['data'])['googleServerClientId']);
    },
  ),
);
