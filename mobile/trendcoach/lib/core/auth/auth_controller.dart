import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import 'jwt.dart';
import 'token_store.dart';

/// 로그인 상태 = 모바일 JWT (없으면 null).
///
/// 소셜 로그인(lib/features/auth)이 SDK 토큰 → POST /api/v1/mobile/auth/{provider}
/// → (신규면 약관 동의 /api/auth/agree-terms) → 받은 JWT 로 [setToken] 한다.
/// 만료된 토큰은 읽을 때 버린다(서버 JWT 유효기간 30일).
class AuthController extends AsyncNotifier<String?> {
  @override
  Future<String?> build() async {
    final store = ref.read(tokenStoreProvider);
    final stored = await store.read();
    if (stored != null && stored.isNotEmpty) {
      if (!JwtClaims.parse(stored).isExpired()) return stored;
      await store.clear();
    }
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

/// 로그인한 계정 이메일(설정 화면 표시용). 로그아웃이면 null.
final accountEmailProvider = Provider<String?>((ref) {
  final token = ref.watch(authProvider).value;
  return token == null ? null : JwtClaims.parse(token).email;
});
