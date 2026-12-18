import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../features/auth/presentation/login_screen.dart';
import '../features/chat/presentation/chat_screen.dart';
import '../features/intro/application/intro_gate.dart';
import '../features/intro/presentation/intro_screen.dart';
import '../features/matches/domain/match_signal.dart';
import '../features/matches/presentation/match_detail_screen.dart';
import '../features/matches/presentation/matches_screen.dart';
import '../features/picks/presentation/my_picks_screen.dart';
import '../features/record/presentation/record_screen.dart';
import '../features/settings/presentation/settings_screen.dart';
import 'home_shell.dart';

/// 탭 4개(코치·경기·내 픽·성적표) + 설정. 금액·배당 기록(기록·리포트)은 픽 전용 전환으로 없앴다.
/// 로그인은 전체 화면 '/login'(인트로·설정에서 연다). 로그인 없이도 성적표·코치는 볼 수 있어 redirect는 걸지 않는다.
final routerProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/chat',
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => HomeShell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(path: '/chat', builder: (_, _) => const ChatScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: '/matches',
              builder: (_, _) => const MatchesScreen(),
              routes: [
                GoRoute(
                  path: ':id',
                  builder: (_, state) => MatchDetailScreen(
                    matchId: state.pathParameters['id']!,
                    initial: state.extra is MatchSignal ? state.extra as MatchSignal : null,
                  ),
                ),
              ],
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/bets', builder: (_, _) => const MyPicksScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/record', builder: (_, _) => const RecordScreen()),
          ]),
        ],
      ),
      GoRoute(path: '/settings', builder: (_, _) => const SettingsScreen()),
      GoRoute(
        path: '/login',
        pageBuilder: (context, state) => CustomTransitionPage(
          fullscreenDialog: true,
          transitionDuration: const Duration(milliseconds: 360),
          transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: CurvedAnimation(parent: a, curve: Curves.easeOutCubic), child: child),
          child: LoginScreen(onDone: () => context.canPop() ? context.pop() : context.go('/chat')),
        ),
      ),
      // 첫 실행 인트로(?mode=full) · 비회원 재방문/잠긴 곳 탭 시 멤버십 장만(?mode=paywall)
      GoRoute(
        path: '/intro',
        pageBuilder: (context, state) => CustomTransitionPage(
          fullscreenDialog: true,
          transitionDuration: const Duration(milliseconds: 360),
          transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: CurvedAnimation(parent: a, curve: Curves.easeOutCubic), child: child),
          child: IntroScreen(
            mode: state.uri.queryParameters['mode'] == 'paywall' ? IntroMode.paywall : IntroMode.full,
            onClose: () => context.canPop() ? context.pop() : context.go('/chat'),
            onRecord: () => context.go('/record'),
            onLogin: () => context.push('/login'),
          ),
        ),
      ),
    ],
  );
});
