import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../matches/domain/match_signal.dart';
import '../data/track_record_repository.dart';
import '../domain/track_record.dart';

/// 성적표: 단계별 적중률 → 리그별 정확도 → (접힘) 최근 7일 공개 픽 결과.
class RecordScreen extends ConsumerWidget {
  const RecordScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(trackRecordProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('성적표')),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(trackRecordProvider.future),
        child: AsyncView(
          value: value,
          onRetry: () => ref.invalidate(trackRecordProvider),
          data: (d) => _Body(d),
        ),
      ),
    );
  }
}

class _Body extends StatelessWidget {
  const _Body(this.d);
  final TrackRecord d;

  static const _groups = [
    ('main', '주요 리그', '매우 유력 + 유력 공개'),
    ('ref_low', '참고 리그 · 정확도 낮음', '매우 유력만 공개'),
    ('ref_small', '참고 리그 · 표본 적음', '30경기 미만 · 매우 유력만 공개'),
  ];

  @override
  Widget build(BuildContext context) {
    final strong = d.tiers['strong'];
    final likely = d.tiers['likely'];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        const Text('배당과 상관없이 이길 쪽만 골라요. 틀린 픽까지 모두 공개해요.',
            style: TextStyle(color: AppColors.textSub, fontSize: 13.5, height: 1.45)),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(child: _TierCard(label: '매우 유력', stat: strong, rule: '모델 확률 ${pct(d.strongThreshold, digits: 0)} 이상', strong: true)),
            const SizedBox(width: 10),
            Expanded(child: _TierCard(label: '유력', stat: likely, rule: '${pct(d.likelyThreshold, digits: 0)}~${pct(d.strongThreshold, digits: 0)}', strong: false)),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          '과거 데이터 검증(${d.backtestPeriod}, 경기 전 데이터만 사용)'
          '${d.liveTotal > 0 ? ' + 실제 공개 ${d.liveTotal}경기를 합친 숫자예요.' : ' 숫자예요. 실제 공개 기록이 쌓이면 자동으로 합쳐져요.'}'
          ' 적중률은 앞으로의 결과를 보장하지 않아요.',
          style: const TextStyle(color: AppColors.textMuted, fontSize: 12, height: 1.5),
        ),
        for (final (key, title, sub) in _groups)
          if (d.leagues.where((l) => l.group == key).toList() case final ls when ls.isNotEmpty) ...[
            const SizedBox(height: 18),
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: 14.5, fontWeight: FontWeight.w800, color: key == 'main' ? AppColors.text : AppColors.pending)),
                const SizedBox(width: 8),
                Flexible(child: Text(sub, style: const TextStyle(color: AppColors.textMuted, fontSize: 12))),
              ],
            ),
            const SizedBox(height: 8),
            Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                child: Column(children: [for (final l in ls) _LeagueRow(l, main: key == 'main')]),
              ),
            ),
          ],
        const SizedBox(height: 18),
        Card(
          child: ExpansionTile(
            title: Text('최근 7일 공개 픽 결과 (${d.recent.length})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5)),
            shape: const Border(),
            childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
            children: [
              if (d.recent.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text('아직 채점된 픽이 없어요. 경기가 끝나면 2시간쯤 뒤에 채워져요.', style: TextStyle(color: AppColors.textMuted, fontSize: 13)),
                ),
              for (final r in d.recent) _RecentRow(r),
            ],
          ),
        ),
      ],
    );
  }
}

class _TierCard extends StatelessWidget {
  const _TierCard({required this.label, required this.stat, required this.rule, required this.strong});
  final String label;
  final TierStat? stat;
  final String rule;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    final s = stat;
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: strong ? AppColors.accent.withValues(alpha: 0.45) : AppColors.border, width: 0.8),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: TextStyle(fontWeight: FontWeight.w800, color: strong ? const Color(0xFF9CC4F4) : AppColors.textSub)),
            const SizedBox(height: 6),
            Text(pct(s?.rate, digits: 0),
                style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
            Text(s == null ? '-' : '${s.n}경기 중 ${s.hits} 적중', style: const TextStyle(color: AppColors.textMuted, fontSize: 12.5)),
            const SizedBox(height: 4),
            Text(rule, style: const TextStyle(color: AppColors.textMuted, fontSize: 11.5)),
          ],
        ),
      ),
    );
  }
}

class _LeagueRow extends StatelessWidget {
  const _LeagueRow(this.l, {required this.main});
  final LeagueStat l;
  final bool main;

  @override
  Widget build(BuildContext context) {
    final small = l.group == 'ref_small';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(flex: 5, child: Text(leagueLabel(l.code), overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600))),
          Expanded(
            flex: 4,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: l.rate ?? 0,
                minHeight: 6,
                backgroundColor: AppColors.surfaceHigh,
                color: main ? AppColors.accent : AppColors.textMuted,
              ),
            ),
          ),
          SizedBox(
            width: 44,
            child: Text(pct(l.rate, digits: 0),
                textAlign: TextAlign.right,
                style: TextStyle(fontWeight: FontWeight.w800, color: small ? AppColors.textMuted : AppColors.text, fontFeatures: const [FontFeature.tabularFigures()])),
          ),
          SizedBox(
            width: 54,
            child: Text('${l.n}경기',
                textAlign: TextAlign.right, style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontFeatures: [FontFeature.tabularFigures()])),
          ),
        ],
      ),
    );
  }
}

class _RecentRow extends StatelessWidget {
  const _RecentRow(this.r);
  final RecentPick r;

  @override
  Widget build(BuildContext context) {
    final (icon, color) = switch (r.hit) {
      true => (Icons.check, AppColors.win),
      false => (Icons.close, AppColors.loss),
      null => (Icons.remove, AppColors.textMuted),
    };
    final side = r.pick?.teamLabel(r.home, r.away) ?? '';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(color: color.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(6)),
            child: Icon(icon, size: 16, color: color),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${r.home} vs ${r.away}', overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                Text(
                  [
                    leagueLabel(r.league),
                    if (r.kickoff != null) kickoffLabel(r.kickoff!),
                    '${tierLabels[r.tier] ?? ''} $side',
                    if (r.score != null) r.score!,
                    if (r.result == 'VOID') '취소',
                  ].join(' · '),
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
