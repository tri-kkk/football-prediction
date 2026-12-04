import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../data/bets_repository.dart';
import '../domain/bet.dart';

class BetsScreen extends ConsumerStatefulWidget {
  const BetsScreen({super.key});

  @override
  ConsumerState<BetsScreen> createState() => _BetsScreenState();
}

class _BetsScreenState extends ConsumerState<BetsScreen> {
  BetFilter _filter = BetFilter.all;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('내 기록'),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            child: SegmentedButton<BetFilter>(
              showSelectedIcon: false,
              segments: [for (final f in BetFilter.values) ButtonSegment(value: f, label: Text(f.label))],
              selected: {_filter},
              onSelectionChanged: (s) => setState(() => _filter = s.first),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(betsProvider(_filter).future),
              child: AsyncView(
                value: ref.watch(betsProvider(_filter)),
                onRetry: () => ref.invalidate(betsProvider(_filter)),
                data: (bets) => bets.isEmpty
                    ? ListView(children: const [
                        SizedBox(height: 120),
                        Center(
                          child: Text(
                            '아직 기록이 없어요.\n코치 탭에서 말로 기록해 보세요.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: AppColors.textMuted, height: 1.5),
                          ),
                        ),
                      ])
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                        itemCount: bets.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 8),
                        itemBuilder: (_, i) => _BetTile(bet: bets[i]),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _BetTile extends StatelessWidget {
  const _BetTile({required this.bet});

  final Bet bet;

  Color get _statusColor => switch (bet.status) {
        BetStatus.won => AppColors.win,
        BetStatus.lost => AppColors.loss,
        BetStatus.open => AppColors.pending,
        BetStatus.voided => AppColors.textMuted,
      };

  @override
  Widget build(BuildContext context) {
    final b = bet;
    final home = b.homeTeam ?? '홈';
    final away = b.awayTeam ?? '원정';
    final profit = b.profit;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('$home vs $away', style: const TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 3),
                  Text(
                    '${b.pick.teamLabel(home, away)} · ${odds(b.betOdds)} · ${won(b.stake)}',
                    style: const TextStyle(color: AppColors.textSub, fontSize: 13),
                  ),
                  if (b.clv != null)
                    Text('CLV ${pct(b.clv, signed: true)}', style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(b.status.label, style: TextStyle(color: _statusColor, fontWeight: FontWeight.w700, fontSize: 13)),
                if (profit != null)
                  Text(signedWon(profit), style: TextStyle(color: _statusColor, fontSize: 12.5)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
