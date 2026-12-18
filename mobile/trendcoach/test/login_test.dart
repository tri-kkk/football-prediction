import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/auth/auth_controller.dart';
import 'package:trendcoach/core/auth/jwt.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/core/network/api_exception.dart';
import 'package:trendcoach/features/auth/application/login_controller.dart';
import 'package:trendcoach/features/auth/data/auth_repository.dart';
import 'package:trendcoach/features/auth/data/social_sign_in.dart';
import 'package:trendcoach/features/auth/presentation/login_screen.dart';
import 'package:trendcoach/l10n/l10n.dart';

/// 서명 없는 테스트용 JWT(앱은 본문만 읽는다).
String fakeJwt({String email = 'a@b.com', DateTime? exp}) {
  String enc(Map<String, Object?> m) => base64Url.encode(utf8.encode(jsonEncode(m))).replaceAll('=', '');
  final e = (exp ?? DateTime.now().add(const Duration(days: 30))).millisecondsSinceEpoch ~/ 1000;
  return '${enc({'alg': 'HS256'})}.${enc({'email': email, 'exp': e})}.sig';
}

class FakeSocial implements SocialSignIn {
  FakeSocial({this.cancel = false});
  bool cancel;
  int signOuts = 0;

  @override
  List<SocialProvider> get available => const [SocialProvider.apple, SocialProvider.google];

  @override
  Future<SocialCredential> signIn(SocialProvider provider) async {
    if (cancel) throw const SocialSignInCanceled();
    return provider == SocialProvider.google ? const GoogleCredential('id-token') : const AppleCredential(identityToken: 'apple-token');
  }

  @override
  Future<void> signOut() async => signOuts++;
}

class FakeRepo implements AuthRepository {
  FakeRepo({this.requiresConsent = false, this.loginError});
  final bool requiresConsent;
  final Object? loginError;
  SocialCredential? lastCredential;
  ({String email, String pendingToken, bool marketing})? agreed;

  final pendingToken = fakeJwt(email: 'new@b.com');
  final finalToken = fakeJwt(email: 'new@b.com');

  @override
  Future<LoginResult> login(SocialCredential credential) async {
    lastCredential = credential;
    if (loginError != null) throw loginError!;
    return LoginResult(accessToken: pendingToken, email: 'new@b.com', requiresConsent: requiresConsent);
  }

  @override
  Future<String> agreeTerms({required String email, required String pendingToken, required bool marketing}) async {
    agreed = (email: email, pendingToken: pendingToken, marketing: marketing);
    return finalToken;
  }
}

void main() {
  group('JwtClaims', () {
    test('이메일·만료를 읽고, 형식이 틀리면 빈 값', () {
      final c = JwtClaims.parse(fakeJwt(email: 'x@y.com', exp: DateTime.utc(2030)));
      expect(c.email, 'x@y.com');
      expect(c.expiresAt, DateTime.utc(2030));
      expect(c.isExpired(DateTime.utc(2029)), isFalse);
      expect(c.isExpired(DateTime.utc(2031)), isTrue);
      expect(JwtClaims.parse('garbage').email, isNull);
      expect(JwtClaims.parse('a.b.c').isExpired(), isFalse);
    });

    test('만료된 저장 토큰은 버리고 로그아웃 상태로 시작', () async {
      final store = MemoryTokenStore(fakeJwt(exp: DateTime.now().subtract(const Duration(minutes: 1))));
      final c = ProviderContainer(overrides: [tokenStoreProvider.overrideWithValue(store)]);
      addTearDown(c.dispose);
      expect(await c.read(authProvider.future), isNull);
      expect(await store.read(), isNull);
    });

    test('유효한 토큰은 그대로 쓰고 이메일을 보여 준다', () async {
      final c = ProviderContainer(overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore(fakeJwt(email: 'me@x.com')))]);
      addTearDown(c.dispose);
      await c.read(authProvider.future);
      expect(c.read(accountEmailProvider), 'me@x.com');
    });
  });

  test('로그인 응답 파싱(모바일 API 형식)', () {
    final r = AuthRepository.parseLogin({
      'success': true,
      'data': {
        'session': {'accessToken': 'tok', 'tokenType': 'Bearer'},
        'user': {'email': 'a@b.com', 'requiresConsent': true},
      },
    });
    expect(r.accessToken, 'tok');
    expect(r.requiresConsent, isTrue);
    expect(() => AuthRepository.parseLogin({'success': true, 'data': {}}), throwsA(isA<ApiException>()));
  });

  group('LoginController', () {
    ProviderContainer container(FakeRepo repo, FakeSocial social, MemoryTokenStore store) {
      final c = ProviderContainer(
        overrides: [
          tokenStoreProvider.overrideWithValue(store),
          authRepositoryProvider.overrideWithValue(repo),
          socialSignInProvider.overrideWithValue(social),
        ],
      );
      c.listen(loginControllerProvider, (_, _) {});
      return c;
    }

    test('기존 회원: 바로 토큰 저장', () async {
      final store = MemoryTokenStore();
      final repo = FakeRepo();
      final c = container(repo, FakeSocial(), store);
      addTearDown(c.dispose);
      await c.read(loginControllerProvider.notifier).signIn(SocialProvider.google);
      expect(c.read(loginControllerProvider).step, LoginStep.done);
      expect(repo.lastCredential, isA<GoogleCredential>());
      expect(await store.read(), repo.pendingToken);
    });

    test('새 계정: 약관 동의 전에는 토큰을 저장하지 않고, 동의 후 새 토큰 저장', () async {
      final store = MemoryTokenStore();
      final repo = FakeRepo(requiresConsent: true);
      final c = container(repo, FakeSocial(), store);
      addTearDown(c.dispose);
      await c.read(loginControllerProvider.notifier).signIn(SocialProvider.apple);
      expect(c.read(loginControllerProvider).step, LoginStep.consent);
      expect(await store.read(), isNull);

      await c.read(loginControllerProvider.notifier).agree(marketing: true);
      expect(repo.agreed?.pendingToken, repo.pendingToken, reason: '본인 확인용 임시 토큰을 붙인다');
      expect(repo.agreed?.marketing, isTrue);
      expect(await store.read(), repo.finalToken);
      expect(c.read(loginControllerProvider).step, LoginStep.done);
    });

    test('취소는 오류가 아니다', () async {
      final c = container(FakeRepo(), FakeSocial(cancel: true), MemoryTokenStore());
      addTearDown(c.dispose);
      await c.read(loginControllerProvider.notifier).signIn(SocialProvider.google);
      final s = c.read(loginControllerProvider);
      expect(s.step, LoginStep.choose);
      expect(s.error, isNull);
    });

    test('약관 단계에서 돌아가면 임시 로그인을 버린다', () async {
      final social = FakeSocial();
      final c = container(FakeRepo(requiresConsent: true), social, MemoryTokenStore());
      addTearDown(c.dispose);
      await c.read(loginControllerProvider.notifier).signIn(SocialProvider.google);
      await c.read(loginControllerProvider.notifier).cancelConsent();
      expect(c.read(loginControllerProvider).step, LoginStep.choose);
      expect(c.read(loginControllerProvider).pending, isNull);
      expect(social.signOuts, 1);
    });
  });

  group('LoginScreen', () {
    Widget app(FakeRepo repo, {String lang = 'en', VoidCallback? onDone, MemoryTokenStore? store}) => ProviderScope(
      overrides: [
        tokenStoreProvider.overrideWithValue(store ?? MemoryTokenStore()),
        authRepositoryProvider.overrideWithValue(repo),
        socialSignInProvider.overrideWithValue(FakeSocial()),
      ],
      child: MaterialApp(
        theme: AppTheme.dark(),
        locale: Locale(lang),
        supportedLocales: supportedAppLocales,
        localizationsDelegates: appLocalizationsDelegates,
        home: LoginScreen(onDone: onDone ?? () {}),
      ),
    );

    testWidgets('새 계정: 버튼 → 약관(필수 동의 전엔 비활성) → 완료', (tester) async {
      var done = 0;
      final repo = FakeRepo(requiresConsent: true);
      await tester.pumpWidget(app(repo, onDone: () => done++));
      await tester.pumpAndSettle();
      expect(find.text('Continue with Apple'), findsOneWidget);
      expect(find.text('Continue with Google'), findsOneWidget);

      await tester.tap(find.text('Continue with Google'));
      await tester.pumpAndSettle();
      expect(find.text('One last step'), findsOneWidget);
      expect(find.text('Account: new@b.com'), findsOneWidget);

      FilledButton cta() =>
          tester.widget<FilledButton>(find.ancestor(of: find.text('Agree and continue'), matching: find.byType(FilledButton)));
      expect(cta().onPressed, isNull);

      await tester.tap(find.text('Terms of Service (required)'));
      await tester.pump();
      expect(cta().onPressed, isNull, reason: '필수 두 개 모두 필요');
      await tester.tap(find.text('Collection and use of personal information (required)'));
      await tester.pump();
      expect(cta().onPressed, isNotNull);

      await tester.tap(find.text('Agree and continue'));
      await tester.pumpAndSettle();
      expect(repo.agreed?.marketing, isFalse);
      expect(done, 1);
    });

    testWidgets('전체 동의는 선택 항목까지 체크', (tester) async {
      final repo = FakeRepo(requiresConsent: true);
      await tester.pumpWidget(app(repo, lang: 'ko'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Apple로 계속하기'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('전체 동의'));
      await tester.pump();
      await tester.tap(find.text('동의하고 시작하기'));
      await tester.pumpAndSettle();
      expect(repo.agreed?.marketing, isTrue);
    });

    testWidgets('서버 오류 코드는 앱 문구로', (tester) async {
      final repo = FakeRepo(loginError: const ApiException('재가입은 탈퇴 후 7일이…', statusCode: 403, code: 'COOLDOWN_ACTIVE'));
      await tester.pumpWidget(app(repo));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continue with Google'));
      await tester.pumpAndSettle();
      expect(find.textContaining('deleted recently'), findsOneWidget);
      expect(find.textContaining('재가입'), findsNothing);
    });

    testWidgets('작은 화면·큰 글자에서도 넘치지 않는다', (tester) async {
      tester.view.physicalSize = const Size(320 * 3, 568 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(app(FakeRepo(requiresConsent: true), lang: 'ko'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Google로 계속하기'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });
  });
}
