import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/session/session.dart';
import '../features/intro/application/intro_gate.dart';
import '../features/matches/data/matches_repository.dart';
import '../features/record/data/track_record_repository.dart';
import '../l10n/l10n.dart';

final introGateProvider = Provider<IntroGate>((ref) => IntroGate());

class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _maybeIntro());
  }

  /// 첫 실행이면 인트로 4장(서버 응답을 기다리지 않음). 비회원 재방문이면 24시간에 한 번 멤버십 장만. 멤버는 안 보여 준다.
  Future<void> _maybeIntro() async {
    final gate = ref.read(introGateProvider);
    IntroMode mode;
    if (await gate.isFirstRun()) {
      mode = IntroMode.full;
    } else {
      if (!await gate.paywallDue()) return;
      bool member;
      try {
        // 3초 안에 회원 여부를 모르면 이번엔 띄우지 않는다(멤버에게 결제 화면이 뜨는 것보다 낫다).
        member = (await ref.read(sessionProvider.future).timeout(const Duration(seconds: 3))).member;
      } catch (_) {
        return;
      }
      if (member) return;
      mode = IntroMode.paywall;
    }
    if (!mounted) return;
    if (GoRouter.of(context).routerDelegate.currentConfiguration.uri.path == '/intro') return; // 이미 떠 있음
    context.push('/intro?mode=${mode.name}');
  }

  @override
  Widget build(BuildContext context) {
    final shell = widget.shell;
    final l = context.l10n;
    // 탭을 처음 눌렀을 때 기다리지 않게, 앱이 켜질 때 경기·성적표를 미리 불러 두고 계속 들고 있는다.
    // (서버 왕복이 1~4초라 탭에서 그때 부르면 스피너가 보인다. 회원·언어가 바뀌면 각 provider가 알아서 다시 부른다.)
    ref.listen(matchesProvider('ALL'), (_, _) {});
    ref.listen(trackRecordProvider, (_, _) {});
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.chat_bubble_outline),
            selectedIcon: const Icon(Icons.chat_bubble),
            label: l.navCoach,
          ),
          NavigationDestination(
            icon: const Icon(Icons.sports_soccer_outlined),
            selectedIcon: const Icon(Icons.sports_soccer),
            label: l.navMatches,
          ),
          NavigationDestination(
            icon: const Icon(Icons.bookmark_border),
            selectedIcon: const Icon(Icons.bookmark),
            label: l.navMyPicks,
          ),
          NavigationDestination(
            icon: const Icon(Icons.fact_check_outlined),
            selectedIcon: const Icon(Icons.fact_check),
            label: l.navRecord,
          ),
        ],
      ),
    );
  }
}
