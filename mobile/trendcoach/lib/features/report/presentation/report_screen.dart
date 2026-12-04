import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../data/report_repository.dart';
import '../domain/report.dart';

class ReportScreen extends ConsumerWidget {
  const ReportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    Future<void> refresh() {
      ref.invalidate(reportProvider);
      return ref.refresh(dashboardProvider.future);
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('리포트'),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: refresh,
        child: AsyncView(
          value: ref.watch(dashboardProvider),
          onRetry: () => ref.invalidate(dashboardProvider),
          data: (d) => ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: [
              _KpiGrid(d: d),
              const SizedBox(height: 8),
              Text(
                '정산 ${d.settledCount}건 · 진행중 ${d.openCount}건 (${won(d.openStake)})',
                style: const TextStyle(color: AppColors.textMuted, fontSize: 12.5),
              ),
              const SizedBox(height: 16),
              switch (ref.watch(reportProvider)) {
                AsyncData(:final value) => _ReportBody(report: value),
                AsyncError(:final error) => ErrorPanel(error: error),
                _ => const Padding(
                    padding: EdgeInsets.all(24),
                    child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                  ),
              },
            ],
          ),
        ),
      ),
    );
  }
}

class _KpiGrid extends StatelessWidget {
  const _KpiGrid({required this.d});

  final Dashboard d;

  @override
  Widget build(BuildContext context) {
    final items = [
      ('적중률', pct(d.hitRate), null),
      ('손익', signedWon(d.profit), d.profit == 0 ? null : d.profit > 0),
      ('ROI', pct(d.roi, signed: true), d.roi == null ? null : d.roi! > 0),
      ('평균 CLV', d.clvSampleEnough ? pct(d.avgClv, signed: true) : '표본 부족', d.avgClv == null || !d.clvSampleEnough ? null : d.avgClv! > 0),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 8,
      crossAxisSpacing: 8,
      childAspectRatio: 2.1,
      children: [
        for (final (label, value, good) in items)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(label, style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                  const SizedBox(height: 4),
                  Text(
                    value,
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: good == null ? AppColors.text : (good ? AppColors.win : AppColors.loss),
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _ReportBody extends StatelessWidget {
  const _ReportBody({required this.report});

  final CoachReport report;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.tips_and_updates_outlined, size: 18, color: AppColors.accent),
                const SizedBox(width: 8),
                Expanded(child: Text(report.comment, style: const TextStyle(height: 1.45))),
              ],
            ),
          ),
        ),
        _GroupTable(title: '리그별', rows: report.byLeague),
        _GroupTable(title: '배당 구간별', rows: report.byOddsBand),
        _GroupTable(title: '시그널 등급별', rows: report.byGrade),
      ],
    );
  }
}

class _GroupTable extends StatelessWidget {
  const _GroupTable({required this.title, required this.rows});

  final String title;
  final List<GroupStat> rows;

  @override
  Widget build(BuildContext context) {
    if (rows.isEmpty) return const SizedBox.shrink();
    const head = TextStyle(color: AppColors.textMuted, fontSize: 11.5);
    const cell = TextStyle(fontSize: 13, fontFeatures: [FontFeature.tabularFigures()]);

    return Padding(
      padding: const EdgeInsets.only(top: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          const Row(
            children: [
              Expanded(flex: 3, child: Text('구분', style: head)),
              Expanded(flex: 2, child: Text('건수', style: head, textAlign: TextAlign.right)),
              Expanded(flex: 3, child: Text('CLV', style: head, textAlign: TextAlign.right)),
              Expanded(flex: 3, child: Text('ROI', style: head, textAlign: TextAlign.right)),
            ],
          ),
          const Divider(height: 12),
          for (final r in rows)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                children: [
                  Expanded(flex: 3, child: Text(r.key, style: cell)),
                  Expanded(flex: 2, child: Text('${r.count}', style: cell, textAlign: TextAlign.right)),
                  Expanded(flex: 3, child: Text(pct(r.avgClv, signed: true), style: cell, textAlign: TextAlign.right)),
                  Expanded(flex: 3, child: Text(pct(r.roi, signed: true), style: cell, textAlign: TextAlign.right)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
