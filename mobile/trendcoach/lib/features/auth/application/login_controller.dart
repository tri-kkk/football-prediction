import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_controller.dart';
import '../data/auth_repository.dart';
import '../data/social_sign_in.dart';

enum LoginStep { choose, consent, done }

class LoginState {
  const LoginState({this.step = LoginStep.choose, this.busy, this.agreeing = false, this.error, this.pending});

  final LoginStep step;

  /// 진행 중인 로그인 수단(버튼에 로딩 표시). null 이면 대기.
  final SocialProvider? busy;

  /// 약관 동의 요청 중.
  final bool agreeing;

  /// 화면에 보여 줄 오류(취소는 오류가 아니다).
  final Object? error;

  /// 약관 동의 전 로그인 결과. 동의를 마쳐야 토큰을 저장한다.
  final LoginResult? pending;

  bool get working => busy != null || agreeing;
}

/// 소셜 로그인 → (신규·약관 미동의면) 약관 동의 → 토큰 저장.
/// 약관 동의 전에는 토큰을 저장하지 않아서, 중간에 닫으면 로그인하지 않은 상태로 남는다.
class LoginController extends Notifier<LoginState> {
  @override
  LoginState build() => const LoginState();

  Future<void> signIn(SocialProvider provider) async {
    if (state.working) return;
    state = LoginState(busy: provider);
    try {
      final credential = await ref.read(socialSignInProvider).signIn(provider);
      final result = await ref.read(authRepositoryProvider).login(credential);
      if (!ref.mounted) return;
      if (result.requiresConsent) {
        state = LoginState(step: LoginStep.consent, pending: result);
      } else {
        await ref.read(authProvider.notifier).setToken(result.accessToken);
        if (ref.mounted) state = const LoginState(step: LoginStep.done);
      }
    } on SocialSignInCanceled {
      if (ref.mounted) state = const LoginState();
    } catch (e) {
      if (ref.mounted) state = LoginState(error: e);
    }
  }

  Future<void> agree({required bool marketing}) async {
    final pending = state.pending;
    if (pending == null || state.working) return;
    state = LoginState(step: LoginStep.consent, pending: pending, agreeing: true);
    try {
      final token = await ref
          .read(authRepositoryProvider)
          .agreeTerms(email: pending.email, pendingToken: pending.accessToken, marketing: marketing);
      await ref.read(authProvider.notifier).setToken(token);
      if (ref.mounted) state = const LoginState(step: LoginStep.done);
    } catch (e) {
      if (ref.mounted) state = LoginState(step: LoginStep.consent, pending: pending, error: e);
    }
  }

  /// 약관 화면에서 뒤로: 임시 로그인을 버리고 처음으로.
  Future<void> cancelConsent() async {
    state = const LoginState();
    await ref.read(socialSignInProvider).signOut();
  }
}

final loginControllerProvider = NotifierProvider.autoDispose<LoginController, LoginState>(LoginController.new);

/// 로그아웃: 토큰과 SDK 쪽 계정 기억을 같이 지운다.
Future<void> signOutEverywhere(WidgetRef ref) async {
  await ref.read(authProvider.notifier).signOut();
  await ref.read(socialSignInProvider).signOut();
}
