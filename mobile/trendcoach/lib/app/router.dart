import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/bets/presentation/bets_screen.dart';
import '../features/chat/presentation/chat_screen.dart';
import '../features/matches/domain/match_signal.dart';
import '../features/matches/presentation/match_detail_screen.dart';
import '../features/matches/presentation/matches_screen.dart';
import '../features/record/presentation/record_screen.dart';
import '../features/report/presentation/report_screen.dart';
import '../features/settings/presentation/settings_screen.dart';
import 'home_shell.dart';

/// 탭 4개(코치·경기·기록·리포트) + 설정.
/// 로그인 화면은 소셜 로그인 작업 때 '/login'으로 추가하고 redirect를 건다.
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
            GoRoute(path: '/bets', builder: (_, _) => const BetsScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/report', builder: (_, _) => const ReportScreen()),
          ]),
        ],
      ),
      GoRoute(path: '/settings', builder: (_, _) => const SettingsScreen()),
      GoRoute(path: '/record', builder: (_, _) => const RecordScreen()),
    ],
  );
});
