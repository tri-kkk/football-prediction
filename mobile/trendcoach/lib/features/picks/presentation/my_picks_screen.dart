import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../matches/domain/match_signal.dart';
import '../../matches/presentation/widgets/pick_line.dart';
import '../data/picks_repository.dart';
import '../domain/pick_slip.dart';

enum PicksFilter {
  all('전체'),
  open('결과 대기'),
  settled('결과 나옴');

  const PicksFilter(this.label);
  final String label;

  bool matches(PickSlip s) => switch (this) {
        PicksFilter.all => true,
        PicksFilter.open => s.result == PickResult.open,
        PicksFilter.settled => s.result != PickResult.open,
      };
}

/// 내 픽: 담아 둔 픽(1경기)·조합(2경기 이상)의 맞음/틀림. 금액·배당은 없다.
class MyPicksScreen extends ConsumerStatefulWidget {
  const MyPicksScreen({super.key});

  @override
  ConsumerState<MyPicksScreen> createState() => _MyPicksScreenState();
}

class _MyPicksScreenState extends ConsumerState<MyPicksScreen> {
  PicksFilter _filter = PicksFilter.all;

  @override
  Widget build(BuildContext context) {
    final value = ref.watch(mySlipsProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('내 픽'),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(mySlipsProvider.future),
        child: AsyncView(
          value: value,
          onRetry: () => ref.invalidate(mySlipsProvider),
          data: (slips) {
            final summary = PicksSummary.of(slips);
            final shown = slips.where(_filter.matches).toList();
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                SummaryStrip(summary: summary),
                const SizedBox(height: 12),
                SegmentedButton<PicksFilter>(
                  showSelectedIcon: false,
                  segments: [for (final f in PicksFilter.values) ButtonSegment(value: f, label: Text(f.label))],
                  selected: {_filter},
                  onSelectionChanged: (s) => setState(() => _filter = s.first),
                ),
                const SizedBox(height: 12),
                if (shown.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 60),
                    child: Text(
                      _filter == PicksFilter.settled
                          ? '결과가 나온 픽이 아직 없어요.\n경기가 끝나면 2시간쯤 뒤 채워져요.'
                          : '아직 담은 픽이 없어요.\n경기 탭에서 유력 경기를 "내 픽 담기" 해 보세요.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppColors.textMuted, height: 1.5),
                    ),
                  )
                else
                  for (final s in shown)
                    Padding(padding: const EdgeInsets.only(bottom: 8), child: SlipCard(slip: s)),
              ],
            );
          },
        ),
      ),
    );
  }
}

class SummaryStrip extends StatelessWidget {
  const SummaryStrip({super.key, required this.summary});

  final PicksSummary summary;

  @override
  Widget build(BuildContext context) {
    final s = summary;
    Widget cell(String k, String v) => Expanded(
          child: Column(
            children: [
              Text(v, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
              const SizedBox(height: 2),
              Text(k, style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ],
          ),
        );
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 14),
        child: Row(
          children: [
            cell('경기 적중률', s.hitRate == null ? '—' : pct(s.hitRate, digits: 0)),
            cell('결과 대기', '${s.open}건'),
            cell('조합 적중', s.combosDone == 0 ? '—' : '${s.combosWon}/${s.combosDone}'),
          ],
        ),
      ),
    );
  }
}

class SlipCard extends StatelessWidget {
  const SlipCard({super.key, required this.slip});

  final PickSlip slip;

  static Color colorOf(PickResult r) => switch (r) {
        PickResult.won => AppColors.win,
        PickResult.lost => AppColors.loss,
        PickResult.open => AppColors.pending,
        PickResult.voided => AppColors.textMuted,
      };

  @override
  Widget build(BuildContext context) {
    final s = slip;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    s.isCombo ? '조합 · ${s.legs.length}경기' : '단일 픽',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: s.isCombo ? const Color(0xFF9CC4F4) : AppColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                ),
                Text(s.result.label, style: TextStyle(color: colorOf(s.result), fontWeight: FontWeight.w800, fontSize: 13)),
              ],
            ),
            if (s.isCombo && s.combinedProb != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  '모두 맞을 확률(담을 때 모델) ${pct(s.combinedProb, digits: s.combinedProb! < 0.1 ? 1 : 0)}',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ),
            const Divider(height: 18),
            for (final l in s.legs)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(top: 6, right: 8),
                      child: Icon(Icons.circle, size: 8, color: colorOf(l.result)),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              if (l.tier != null) ...[
                                TierBadge(tierLabels[l.tier] ?? '', strong: l.tier == 'strong'),
                                const SizedBox(width: 6),
                              ],
                              Flexible(
                                child: Text(l.pickText,
                                    style: const TextStyle(fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${l.home} vs ${l.away}${l.kickoff != null ? ' · ${kickoffLabel(l.kickoff!)}' : ''}',
                            style: const TextStyle(color: AppColors.textMuted, fontSize: 11.5),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    if (l.modelProb != null)
                      Text(pct(l.modelProb, digits: 0),
                          style: const TextStyle(color: Color(0xFF9CC4F4), fontWeight: FontWeight.w700, fontSize: 12.5)),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
