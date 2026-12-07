import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../features/intro/application/intro_gate.dart';
import '../features/matches/data/matches_repository.dart';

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
        member = (await ref.read(matchesProvider('ALL').future).timeout(const Duration(seconds: 3))).member;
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
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.chat_bubble_outline),
            selectedIcon: Icon(Icons.chat_bubble),
            label: '코치',
          ),
          NavigationDestination(
            icon: Icon(Icons.sports_soccer_outlined),
            selectedIcon: Icon(Icons.sports_soccer),
            label: '경기',
          ),
          NavigationDestination(
            icon: Icon(Icons.bookmark_border),
            selectedIcon: Icon(Icons.bookmark),
            label: '내 픽',
          ),
          NavigationDestination(
            icon: Icon(Icons.fact_check_outlined),
            selectedIcon: Icon(Icons.fact_check),
            label: '성적표',
          ),
        ],
      ),
    );
  }
}
