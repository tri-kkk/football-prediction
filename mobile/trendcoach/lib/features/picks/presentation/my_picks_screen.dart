import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../../l10n/l10n.dart';
import '../../../l10n/labels.dart';
import '../../matches/presentation/widgets/pick_line.dart';
import '../../membership/presentation/guest_gate.dart';
import '../data/picks_repository.dart';
import '../domain/pick_slip.dart';

enum PicksFilter {
  all,
  open,
  settled;

  String label(AppLocalizations l) => switch (this) {
        PicksFilter.all => l.picksFilterAll,
        PicksFilter.open => l.picksFilterOpen,
        PicksFilter.settled => l.picksFilterSettled,
      };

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
    final t = context.l10n;
    return Scaffold(
      appBar: AppBar(
        title: Text(t.picksTitle),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(mySlipsProvider.future),
        child: AsyncView(
          value: value,
          onRetry: () => ref.invalidate(mySlipsProvider),
          loadingLines: (l) => [l.loadingPicks1, l.loadingAlmost],
          // 비로그인·비회원: 오류 대신 '내 픽' 소개(로그인하면 / 멤버가 되면 무엇이 쌓이는지)
          errorBuilder: (e) => switch (e) {
            ApiException(isUnauthorized: true) => GuestGate(
              title: t.gatePicksTitle,
              lead: t.gatePicksLead,
              steps: [t.gateStep1, t.gateStep2, t.gateStep3],
              top: const PicksPreview(),
              primaryLabel: t.introLogin,
              onPrimary: () => context.push('/settings'),
              secondaryLabel: t.commonViewMembership,
              onSecondary: GuestGate.toMembership(context),
            ),
            ApiException(isMembershipRequired: true) => GuestGate(
              title: t.gatePicksTitle,
              lead: t.gatePicksLead,
              steps: [t.gateStep1, t.gateStep2, t.gateStep3],
              top: const PicksPreview(),
              primaryLabel: t.commonViewMembership,
              onPrimary: GuestGate.toMembership(context),
              secondaryLabel: t.commonSeeRecordFirst,
              onSecondary: GuestGate.toRecord(context),
            ),
            _ => null,
          },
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
                  segments: [for (final f in PicksFilter.values) ButtonSegment(value: f, label: Text(f.label(t)))],
                  selected: {_filter},
                  onSelectionChanged: (s) => setState(() => _filter = s.first),
                ),
                const SizedBox(height: 12),
                if (shown.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 60),
                    child: Text(
                      _filter == PicksFilter.settled
                          ? t.picksEmptySettled
                          : t.picksEmpty,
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
    final t = context.l10n;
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
            cell(t.picksHitRate, s.hitRate == null ? '—' : pct(s.hitRate, digits: 0)),
            cell(t.picksPending, t.picksPendingCount(s.open)),
            cell(t.picksComboHits, s.combosDone == 0 ? '—' : '${s.combosWon}/${s.combosDone}'),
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
    final t = context.l10n;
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
                    s.isCombo ? t.picksCombo(s.legs.length) : t.picksSingle,
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: s.isCombo ? const Color(0xFF9CC4F4) : AppColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                ),
                Text(s.result.label(t), style: TextStyle(color: colorOf(s.result), fontWeight: FontWeight.w800, fontSize: 13)),
              ],
            ),
            if (s.isCombo && s.combinedProb != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  t.picksComboProbAtSave(pct(s.combinedProb, digits: s.combinedProb! < 0.1 ? 1 : 0)),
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
                                TierBadge(tierLabel(t, l.tier), strong: l.tier == 'strong'),
                                const SizedBox(width: 6),
                              ],
                              Flexible(
                                child: Text(l.pick?.teamLabel(t, l.home, l.away) ?? '-',
                                    style: const TextStyle(fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${l.home} vs ${l.away}${l.kickoff != null ? ' · ${kickoffLabel(l.kickoff!, t.localeName)}' : ''}',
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
