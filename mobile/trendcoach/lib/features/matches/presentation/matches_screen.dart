import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/widgets/async_view.dart';
import '../data/matches_repository.dart';
import '../domain/match_signal.dart';
import 'widgets/match_tile.dart';

class MatchesScreen extends ConsumerStatefulWidget {
  const MatchesScreen({super.key});

  @override
  ConsumerState<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends ConsumerState<MatchesScreen> {
  String _league = 'ALL';

  @override
  Widget build(BuildContext context) {
    final value = ref.watch(matchesProvider(_league));

    return Scaffold(
      appBar: AppBar(
        title: const Text('경기'),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Column(
        children: [
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: leagueFilters.length,
              separatorBuilder: (_, _) => const SizedBox(width: 6),
              itemBuilder: (_, i) {
                final (code, label) = leagueFilters[i];
                return ChoiceChip(
                  showCheckmark: false,
                  label: Text(label),
                  selected: _league == code,
                  onSelected: (_) => setState(() => _league = code),
                );
              },
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(matchesProvider(_league).future),
              child: AsyncView(
                value: value,
                onRetry: () => ref.invalidate(matchesProvider(_league)),
                data: (r) => _MatchList(result: r),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MatchList extends StatelessWidget {
  const _MatchList({required this.result});

  final MatchesResult result;

  @override
  Widget build(BuildContext context) {
    if (result.matches.isEmpty) {
      return ListView(
        children: const [
          SizedBox(height: 120),
          Center(child: Text('예정된 경기가 없어요.', style: TextStyle(color: AppColors.textMuted))),
        ],
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      itemCount: result.matches.length + (result.member ? 0 : 1),
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (_, i) {
        if (!result.member && i == 0) {
          return const Text(
            '비회원은 리그별 최고 등급 1경기만 시그널이 공개돼요.',
            style: TextStyle(color: AppColors.textMuted, fontSize: 12.5),
          );
        }
        return MatchTile(match: result.matches[result.member ? i : i - 1]);
      },
    );
  }
}
