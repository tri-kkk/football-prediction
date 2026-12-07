import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../matches/domain/match_signal.dart';
import '../data/track_record_repository.dart';
import '../domain/track_record.dart';

/// 성적표(누구나): 한 줄 결론 → 업적 → 월별 → 확률 구간 → 실제 공개 기록 → 리그별.
/// 회원제에서 비회원이 보는 유일한 화면 = 가입 이유. 검증 기록과 실제 공개 기록은 나눠 보여 준다.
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
    ('ref_small', '참고 리그 · 표본 적음', '매우 유력만 공개'),
  ];

  @override
  Widget build(BuildContext context) {
    final v = d.validation;
    final live = d.live;
    final y25 = v.years['2025'], y26 = v.years['2026'];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        const Text('결과를 보고 고르지 않아요. 경기 전에 공개한 픽 그대로, 틀린 것까지 남겨요.',
            style: TextStyle(color: AppColors.textSub, fontSize: 13.5, height: 1.45)),
        const SizedBox(height: 12),
        _Hero(v: v),
        const _Title('쌓아 온 기록'),
        _Pair(
          _Achv(big: '${v.longestStreak}경기', label: '연속 적중', sub: '매우 유력 최장 기록'),
          _Achv(big: '${v.monthsQualified}개월 중 ${v.monthsAbove65}', label: '월 적중률 65% 이상', sub: '공개 픽 10경기 이상인 달'),
        ),
        const SizedBox(height: 10),
        _Pair(
          _Achv(
            big: '2년 연속 ${pct(v.picks.rate, digits: 0)}',
            label: '해가 바뀌어도 그대로',
            sub: '2025년 ${pct(y25?.rate)} · 2026년 ${pct(y26?.rate)}',
          ),
          _Achv(big: '${v.weeksQualified}주 중 ${v.weeksAbove70}', label: '주간 적중률 70% 이상', sub: '공개 픽 5경기 이상인 주'),
        ),
        const _Title('매달 꾸준히', sub: '공개 픽 10경기 이상인 달의 적중률. 점선은 65%.'),
        _MonthChart(months: v.monthly.where((m) => m.n >= 10).toList()),
        const _Title('말한 확률만큼 맞았어요', sub: '모델이 본 확률과 실제 적중률. 높게 볼수록 더 자주 맞아요.'),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
            child: Column(children: [
              for (final b in v.bands)
                _BarRow(label: '모델 ${b.label}', value: b.rate, right: pct(b.rate), tail: '${b.n}경기', labelWidth: 96),
            ]),
          ),
        ),
        _Title('실제 공개 기록', sub: '경기 시작 ${d.revealHours}시간 전에 멤버에게 공개하고, 그 픽 그대로 채점해요.'),
        if (live.all.n == 0)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(14),
              child: Text('2026년 12월부터 실제 공개 기록을 쌓고 있어요. 공개한 경기가 끝나면 2시간쯤 뒤 여기에 맞음·틀림이 채워져요.',
                  style: TextStyle(color: AppColors.textSub, fontSize: 13, height: 1.5)),
            ),
          )
        else ...[
          Row(children: [
            Expanded(child: _Mini(big: pct(live.all.rate, digits: 0), label: '적중률', sub: '${live.all.n}경기')),
            const SizedBox(width: 8),
            Expanded(child: _Mini(big: live.strong.n == 0 ? '—' : pct(live.strong.rate, digits: 0), label: '매우 유력', sub: '${live.strong.n}경기')),
            const SizedBox(width: 8),
            Expanded(child: _Mini(big: '${live.currentStreak}', label: '지금 연속 적중', sub: '최장 ${live.longestStreak}')),
          ]),
          if (live.avgHoursBefore != null)
            Padding(
              padding: const EdgeInsets.only(top: 8, left: 2),
              child: Text('평균 킥오프 ${live.avgHoursBefore}시간 전에 공개했어요.', style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ),
        ],
        if (d.recent.isNotEmpty) ...[
          const SizedBox(height: 10),
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Column(children: [for (final r in d.recent) _RecentRow(r)]),
            ),
          ),
        ],
        const _Title('리그별 적중률', sub: '정확도가 낮거나 표본이 적은 리그는 참고 리그로 나눠, 매우 유력만 공개해요.'),
        for (final (key, title, sub) in _groups)
          if (d.leagues.where((l) => l.group == key).toList() case final ls when ls.isNotEmpty)
            Card(
              child: ExpansionTile(
                initiallyExpanded: key == 'main',
                shape: const Border(),
                title: Text(title,
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: key == 'main' ? AppColors.text : AppColors.pending)),
                subtitle: Text('$sub · ${ls.length}개', style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
                children: [for (final l in ls) _LeagueRow(l, main: key == 'main')],
              ),
            ),
        const SizedBox(height: 16),
        const Text(
          '검증 기록은 지난 경기를 그 시점 이전 데이터만으로 예측해 채점한 결과이고, 실제 공개 기록과 따로 집계해요. 적중률은 앞으로의 결과를 보장하지 않아요.',
          textAlign: TextAlign.center,
          style: TextStyle(color: AppColors.textMuted, fontSize: 11.5, height: 1.5),
        ),
      ],
    );
  }
}

/// 한 줄 결론: 매우 유력 적중률 + 다 찍기 대비.
class _Hero extends StatelessWidget {
  const _Hero({required this.v});
  final Validation v;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF1F2C40), Color(0xFF161A20)]),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.accent.withValues(alpha: 0.32)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('매우 유력 적중률', style: TextStyle(color: Color(0xFF9CC4F4), fontSize: 12, fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(pct(v.strong.rate),
                  style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w800, height: 1, fontFeatures: [FontFeature.tabularFigures()])),
              const SizedBox(width: 8),
              Flexible(
                child: Text('${v.strong.n}경기 중 ${v.strong.hits}경기', style: const TextStyle(color: AppColors.textSub, fontSize: 13)),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _CompareBar(label: '모든 경기를 다 찍으면', n: v.baseline.n, rate: v.baseline.rate ?? 0, color: const Color(0xFF5D5C57)),
          const SizedBox(height: 10),
          _CompareBar(label: '트렌드코치가 고른 경기', n: v.picks.n, rate: v.picks.rate ?? 0, color: AppColors.accent),
          const SizedBox(height: 12),
          Text('검증 기록 · ${v.period} · 경기 전 데이터만으로 예측해 채점', style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
        ],
      ),
    );
  }
}

class _CompareBar extends StatelessWidget {
  const _CompareBar({required this.label, required this.n, required this.rate, required this.color});
  final String label;
  final int n;
  final double rate;
  final Color color;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            Expanded(
              child: Text.rich(
                TextSpan(children: [
                  TextSpan(text: label, style: const TextStyle(color: AppColors.textSub)),
                  TextSpan(text: ' · $n경기', style: const TextStyle(color: AppColors.textMuted)),
                ]),
                style: const TextStyle(fontSize: 12),
              ),
            ),
            Text(pct(rate), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5)),
          ]),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(5),
            child: LinearProgressIndicator(value: rate, minHeight: 8, color: color, backgroundColor: Colors.white.withValues(alpha: 0.06)),
          ),
        ],
      );
}

class _Title extends StatelessWidget {
  const _Title(this.title, {this.sub});
  final String title;
  final String? sub;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 22, 2, 9),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
            if (sub != null) ...[
              const SizedBox(height: 3),
              Text(sub!, style: const TextStyle(color: AppColors.textMuted, fontSize: 12, height: 1.45)),
            ],
          ],
        ),
      );
}

/// 같은 높이 카드 두 개를 나란히.
class _Pair extends StatelessWidget {
  const _Pair(this.a, this.b);
  final Widget a;
  final Widget b;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(child: a),
          const SizedBox(width: 10),
          Expanded(child: b),
        ]),
      );
}

class _Achv extends StatelessWidget {
  const _Achv({required this.big, required this.label, required this.sub});
  final String big;
  final String label;
  final String sub;

  @override
  Widget build(BuildContext context) => Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(13, 12, 13, 10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(big, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
              ),
              const SizedBox(height: 6),
              Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(sub, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
            ],
          ),
        ),
      );
}

class _Mini extends StatelessWidget {
  const _Mini({required this.big, required this.label, required this.sub});
  final String big;
  final String label;
  final String sub;

  @override
  Widget build(BuildContext context) => Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
          child: Column(children: [
            Text(big, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
            const SizedBox(height: 4),
            Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            Text(sub, style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
          ]),
        ),
      );
}

/// 월별 적중률 막대(40~100% 구간을 높이로), 65% 점선.
class _MonthChart extends StatelessWidget {
  const _MonthChart({required this.months});
  final List<MonthStat> months;

  static double _h(double r) => ((r - 0.4) / 0.6).clamp(0.03, 1.0);

  @override
  Widget build(BuildContext context) {
    if (months.isEmpty) return const SizedBox.shrink();
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 14, 12, 10),
        child: Column(
          children: [
            SizedBox(
              height: 120,
              child: LayoutBuilder(
                builder: (context, c) => Stack(
                  children: [
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: c.maxHeight * _h(0.65),
                      child: Container(height: 1, color: Colors.white.withValues(alpha: 0.2)),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        for (final m in months)
                          Expanded(
                            child: Container(
                              margin: const EdgeInsets.symmetric(horizontal: 2),
                              height: c.maxHeight * _h(m.rate),
                              decoration: BoxDecoration(
                                color: m.rate >= 0.65 ? AppColors.accent : const Color(0xFF5D5C57),
                                borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 6),
            Row(children: [
              Text(months.first.month.replaceAll('-', '.'), style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
              const Spacer(),
              Text(months.last.month.replaceAll('-', '.'), style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
            ]),
          ],
        ),
      ),
    );
  }
}

class _BarRow extends StatelessWidget {
  const _BarRow({required this.label, required this.value, required this.right, required this.tail, this.labelWidth = 80});
  final String label;
  final double value;
  final String right;
  final String tail;
  final double labelWidth;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(children: [
          SizedBox(width: labelWidth, child: Text(label, style: const TextStyle(color: AppColors.textSub, fontSize: 12.5))),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(value: value, minHeight: 7, backgroundColor: AppColors.surfaceHigh, color: AppColors.accent),
            ),
          ),
          SizedBox(
            width: 58,
            child: Text(right, textAlign: TextAlign.right, style: const TextStyle(fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
          ),
          SizedBox(width: 52, child: Text(tail, textAlign: TextAlign.right, style: const TextStyle(color: AppColors.textMuted, fontSize: 11.5))),
        ]),
      );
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
                Text('${tierLabels[r.tier] ?? ''} · $side', overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                Text(
                  [
                    '${r.home} vs ${r.away}${r.score != null ? ' ${r.score}' : ''}',
                    if (r.result == 'VOID') '취소',
                    leagueLabel(r.league),
                    if (r.kickoff != null) kickoffLabel(r.kickoff!),
                  ].join(' · '),
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ],
            ),
          ),
          if (r.hoursBefore != null)
            Padding(
              padding: const EdgeInsets.only(left: 8),
              child: Text('킥오프\n${r.hoursBefore}시간 전 공개',
                  textAlign: TextAlign.right, style: const TextStyle(color: AppColors.textMuted, fontSize: 11, height: 1.3)),
            ),
        ],
      ),
    );
  }
}
