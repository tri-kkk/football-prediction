import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import 'token_store.dart';

/// 로그인 상태 = 모바일 JWT (없으면 null).
///
/// 지금은 개발용 토큰만 받는다(설정 화면 입력 또는 --dart-define=DEV_TOKEN).
/// 소셜 로그인 단계에서 signInWithGoogle/Naver/Apple 을 여기에 추가한다:
///   SDK 토큰 → POST /api/v1/mobile/auth/{provider} → 받은 JWT 로 setToken().
class AuthController extends AsyncNotifier<String?> {
  @override
  Future<String?> build() async {
    final stored = await ref.read(tokenStoreProvider).read();
    if (stored != null && stored.isNotEmpty) return stored;
    return Env.devToken.isEmpty ? null : Env.devToken;
  }

  Future<void> setToken(String token) async {
    final t = token.trim();
    if (t.isEmpty) return;
    await ref.read(tokenStoreProvider).write(t);
    state = AsyncData(t);
  }

  Future<void> signOut() async {
    await ref.read(tokenStoreProvider).clear();
    state = const AsyncData(null);
  }
}

final authProvider = AsyncNotifierProvider<AuthController, String?>(AuthController.new);
