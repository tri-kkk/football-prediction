import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../intro/presentation/widgets/charts.dart';
import '../../intro/presentation/widgets/motion.dart';
import '../../matches/data/matches_repository.dart';
import '../../matches/domain/match_signal.dart';
import '../data/track_record_repository.dart';
import '../domain/track_record.dart';
import 'widgets/record_charts.dart';

/// 멤버 여부(성적표 하단 가입 바용). 모르면 null → 바를 띄우지 않는다.
final recordMemberProvider = FutureProvider.autoDispose<bool>((ref) async => (await ref.watch(matchesProvider('ALL').future)).member);

/// 성적표 = 비회원이 보는 유일한 화면 = 광고. 인트로와 같은 톤(남색·판독선·Inter 숫자).
/// 결론(79.2%) → 선택의 차이(48.6 → 71.9) → 업적 → 확률대로 → 최근 채점 → 리그. 구역마다 화면에 들어올 때 한 번 재생.
class RecordScreen extends ConsumerWidget {
  const RecordScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(trackRecordProvider);
    final member = ref.watch(recordMemberProvider);
    final showCta = switch (member) {
      AsyncData(:final value) => !value,
      AsyncError() => true, // 오프라인·로그인 전 = 비회원
      _ => false,
    };
    return Scaffold(
      backgroundColor: IntroColors.bg,
      body: Stack(
        children: [
          const Positioned.fill(
            child: RepaintBoundary(child: CustomPaint(painter: GridBackgroundPainter())),
          ),
          SafeArea(
            bottom: false,
            child: RefreshIndicator(
              color: IntroColors.accent,
              backgroundColor: const Color(0xFF111827),
              onRefresh: () => ref.refresh(trackRecordProvider.future),
              child: AsyncView(
                value: value,
                onRetry: () => ref.invalidate(trackRecordProvider),
                data: (d) => _Body(d, bottomPad: showCta ? 104 : 32),
              ),
            ),
          ),
          if (value.hasValue && showCta) const Positioned(left: 0, right: 0, bottom: 0, child: _MemberBar()),
        ],
      ),
    );
  }
}

// ── 공통 ──

const _overline = TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 0.8, color: IntroColors.accent);
const _caption = TextStyle(fontSize: 12, height: 1.45, color: IntroColors.muted);
const _label = TextStyle(fontSize: 13, height: 1.35, color: IntroColors.secondary);

/// 화면에 들어오면(위끝이 화면 88% 선을 넘으면) 한 번 재생. 모션 줄이기면 처음부터 최종 상태.
class OnView extends StatefulWidget {
  const OnView({super.key, required this.ms, required this.builder});
  final int ms;
  final Widget Function(BuildContext context, Timeline tl) builder;

  @override
  State<OnView> createState() => _OnViewState();
}

class _OnViewState extends State<OnView> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: widget.ms),
  );
  late final Timeline _tl = Timeline(_c, widget.ms.toDouble());
  ScrollPosition? _pos;
  double _screenH = 800;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _screenH = MediaQuery.sizeOf(context).height;
    if (IntroMotion.reduced(context)) {
      _c.value = 1;
      return;
    }
    _pos?.removeListener(_onScroll);
    _pos = Scrollable.maybeOf(context)?.position;
    _pos?.addListener(_onScroll);
    _onScroll();
  }

  bool _queued = false;
  bool _first = true; // 화면이 처음 그려진 직후의 검사인가
  Timer? _delay;

  /// 스크롤 알림 시점엔 아직 배치 전이라 위치가 예전 값 → 다음 프레임 뒤에 잰다.
  void _onScroll() {
    if (_queued) return;
    _queued = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _queued = false;
      _check();
      _first = false;
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  void _check() {
    if (!mounted || !_c.isDismissed) return;
    final ro = context.findRenderObject();
    if (ro is! RenderBox || !ro.attached || !ro.hasSize) return;
    final dy = ro.localToGlobal(Offset.zero).dy;
    if (dy < _screenH * 0.88) {
      // 처음 열 때 이미 보이는 구역은 위에서 아래로 차례대로(결론이 먼저 읽히게). 스크롤로 들어오면 바로.
      final wait = _first ? (dy / _screenH * 900).round().clamp(0, 900) : 0;
      if (wait == 0) {
        _c.forward();
      } else {
        _delay = Timer(Duration(milliseconds: wait), () {
          if (mounted) _c.forward();
        });
      }
      _pos?.removeListener(_onScroll);
    }
  }

  @override
  void dispose() {
    _delay?.cancel();
    _pos?.removeListener(_onScroll);
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, _tl);
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.over, this.title);
  final String over;
  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(0, 40, 0, 14),
    child: OnView(
      ms: 400,
      builder: (_, tl) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Reveal(
            tl: tl,
            start: 0,
            len: 220,
            child: Text(over, style: _overline),
          ),
          const SizedBox(height: 6),
          Reveal(
            tl: tl,
            start: 50,
            len: 260,
            child: Text(
              title,
              style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, height: 1.3, letterSpacing: -0.4, color: IntroColors.text),
            ),
          ),
        ],
      ),
    ),
  );
}

/// 얇은 테두리 면. 카드를 줄 세우지 않고 구역마다 한 장만 쓴다.
class _Panel extends StatelessWidget {
  const _Panel({required this.child, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Container(
    padding: padding,
    decoration: BoxDecoration(
      color: IntroColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: IntroColors.line),
    ),
    child: child,
  );
}

String _p(double? r, {int digits = 1}) => r == null ? '—' : '${(r * 100).toStringAsFixed(digits)}%';

// ── 본문 ──

class _Body extends StatelessWidget {
  const _Body(this.d, {required this.bottomPad});
  final TrackRecord d;
  final double bottomPad;

  @override
  Widget build(BuildContext context) {
    final v = d.validation;
    final live = d.live;
    final graded = d.recent.where((r) => r.hit != null).toList();
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(20, 18, 20, bottomPad),
        children: [
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _Hero(v: v),
                  const _SectionTitle('쌓아 온 기록', '한 번 반짝이 아니라\n계속 이어진 기록'),
                  _StreakPanel(v: v),
                  const SizedBox(height: 12),
                  _MonthlyPanel(v: v),
                  const SizedBox(height: 12),
                  _YearsWeeks(v: v),
                  const _SectionTitle('확률대로', '말한 확률만큼 맞았어요'),
                  _Calibration(bands: v.bands),
                  // 실제 공개 기록: 표본이 쌓이면 요약, 채점된 픽이 있으면 목록. 둘 다 없으면 구역 자체를 숨긴다.
                  if (live.all.n >= 20 || graded.isNotEmpty) ...[
                    const _SectionTitle('실제 공개 기록', '공개한 픽 그대로 채점해요'),
                    if (live.all.n >= 20) ...[_LiveTiles(live: live), const SizedBox(height: 12)],
                    if (graded.isNotEmpty) _RecentList(graded.take(8).toList()),
                  ],
                  const _SectionTitle('리그', '리그별 적중률'),
                  _Leagues(leagues: d.leagues),
                  const SizedBox(height: 28),
                  const Text(
                    '검증 기록은 지난 경기를 그 시점까지의 데이터로만 예측해 채점한 결과이며, 실제 공개 기록과 따로 집계해요. 적중률은 앞으로의 결과를 보장하지 않아요.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 11, height: 1.55, color: IntroColors.muted),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── 결론 + 선택의 차이 ──

class _Hero extends StatelessWidget {
  const _Hero({required this.v});
  final Validation v;

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).height < 700;
    final big = compact ? 60.0 : 76.0;
    final base = v.baseline.rate ?? 0, picks = v.picks.rate ?? 0;
    return OnView(
      ms: 1500,
      builder: (context, tl) => Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            left: -110,
            top: 40,
            child: IgnorePointer(
              child: AnimatedBuilder(
                animation: tl.controller,
                child: Container(
                  width: 320,
                  height: 320,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(colors: [Color(0x264C9DFF), Color(0x004C9DFF)]),
                  ),
                ),
                builder: (_, c) => Opacity(opacity: tl.seg(120, 600, Curves.easeOut), child: c),
              ),
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Reveal(
                tl: tl,
                start: 0,
                len: 220,
                child: Text('성적표 · 검증 기록 ${v.period}', style: _overline),
              ),
              const SizedBox(height: 10),
              Reveal(
                tl: tl,
                start: 50,
                len: 260,
                dy: 10,
                child: Text(
                  '골라서 공개한 경기,\n이만큼 맞았어요',
                  style: TextStyle(
                    fontSize: compact ? 24 : 28,
                    fontWeight: FontWeight.w800,
                    height: 1.28,
                    letterSpacing: -0.6,
                    color: IntroColors.text,
                  ),
                ),
              ),
              const SizedBox(height: 18),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    HeroNumber(tl: tl, from: 74, to: (v.strong.rate ?? 0) * 100, start: 120, len: 900, style: numberStyle(big)),
                    const SizedBox(width: 2),
                    ExcludeSemantics(
                      child: Reveal(
                        tl: tl,
                        start: 120,
                        len: 220,
                        child: Text(
                          '%',
                          style: numberStyle(big * 0.42, color: IntroColors.secondary, weight: FontWeight.w500),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Reveal(
                tl: tl,
                start: 200,
                child: Text(
                  '매우 유력 적중률 · ${v.strong.n}경기 중 ${v.strong.hits}경기',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: IntroColors.secondary),
                ),
              ),
              const SizedBox(height: 26),
              Reveal(
                tl: tl,
                start: 380,
                child: const Text(
                  '선택의 차이',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: IntroColors.text),
                ),
              ),
              const SizedBox(height: 12),
              // 판독선 하나가 0 → 100%로 지나가며 두 막대를 채운다. 다 찍기(48.6)는 먼저 멈추고, 고른 경기(71.9)는 더 간다.
              Reveal(
                tl: tl,
                start: 400,
                len: 200,
                dy: 0,
                child: GapBars(
                  tl: tl,
                  scanStart: 450,
                  scanLen: 800,
                  rows: [('모든 경기를 다 찍으면', v.baseline.n, base, IntroColors.muted), ('트렌드코치가 고른 경기', v.picks.n, picks, IntroColors.accent)],
                  delta: picks - base,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

// ── 업적 ──

class _StreakPanel extends StatelessWidget {
  const _StreakPanel({required this.v});
  final Validation v;

  @override
  Widget build(BuildContext context) {
    final n = v.longestStreak;
    return OnView(
      ms: 900,
      builder: (_, tl) => _Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Reveal(
              tl: tl,
              start: 0,
              len: 260,
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: '$n', style: numberStyle(48)),
                    const TextSpan(
                      text: '  경기 연속 적중',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: IntroColors.text),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 6),
            Reveal(
              tl: tl,
              start: 60,
              child: const Text('매우 유력 최장 기록 · 한 번도 틀리지 않고 이어진 경기 수', style: _caption),
            ),
            const SizedBox(height: 14),
            if (n > 0)
              SizedBox(
                height: 14,
                child: Semantics(
                  label: '$n경기 연속 적중',
                  child: AnimatedBuilder(
                    animation: tl.controller,
                    builder: (_, _) => CustomPaint(
                      size: Size.infinite,
                      painter: PickDotGridPainter(
                        sequence: '1' * n,
                        rows: 1,
                        scan: tl.seg(180, 520, Curves.linear),
                        lineAlpha: 1 - tl.seg(700, 120, Curves.easeOut),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _MonthlyPanel extends StatelessWidget {
  const _MonthlyPanel({required this.v});
  final Validation v;

  static const minSample = 10;

  @override
  Widget build(BuildContext context) {
    final months = [for (final m in v.monthly) (m.month.replaceAll('-', '.'), m.n, m.hits)];
    final thin = months.where((m) => m.$2 < minSample).length;
    return OnView(
      ms: 1200,
      builder: (_, tl) => _Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Reveal(
              tl: tl,
              start: 0,
              len: 260,
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: '${v.monthsAbove65}', style: numberStyle(48)),
                    TextSpan(
                      text: '  / ${v.monthsQualified}',
                      style: numberStyle(20, color: IntroColors.secondary, weight: FontWeight.w500),
                    ),
                    const TextSpan(
                      text: '개월',
                      style: TextStyle(fontSize: 17, color: IntroColors.secondary),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 6),
            Reveal(
              tl: tl,
              start: 60,
              child: const Text('월 적중률 65% 이상 · 공개 픽 10경기 이상인 달', style: _caption),
            ),
            const SizedBox(height: 16),
            if (months.length > 1)
              SizedBox(
                height: 170,
                child: Semantics(
                  label: '월별 적중률 그래프. ${v.monthsQualified}개월 중 ${v.monthsAbove65}개월이 65% 이상',
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: AnimatedBuilder(
                          animation: tl.controller,
                          builder: (_, _) => CustomPaint(
                            painter: LollipopPainter(
                              months: months,
                              minSample: minSample,
                              line: tl.seg(150, 300, IntroMotion.std),
                              stems: [for (var i = 0; i < months.length; i++) tl.seg(300 + i * (500 / months.length), 300)],
                            ),
                          ),
                        ),
                      ),
                      Positioned.fill(
                        child: LollipopLabels(tl: tl, first: months.first.$1, last: months.last.$1),
                      ),
                    ],
                  ),
                ),
              ),
            if (thin > 0) ...[
              const SizedBox(height: 8),
              Reveal(
                tl: tl,
                start: 800,
                child: Text('아래 작은 점 = 표본 부족 $thin개월(집계 제외)', style: _caption.copyWith(fontSize: 11.5)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _YearsWeeks extends StatelessWidget {
  const _YearsWeeks({required this.v});
  final Validation v;

  @override
  Widget build(BuildContext context) {
    final years = v.years.entries.where((e) => e.value.n > 0).toList()..sort((a, b) => a.key.compareTo(b.key));
    return OnView(
      ms: 1000,
      builder: (_, tl) => IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Reveal(
                tl: tl,
                start: 0,
                len: 280,
                child: _Panel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('해가 바뀌어도', style: _label),
                      const SizedBox(height: 10),
                      for (final e in years) ...[
                        Row(
                          children: [
                            Text(
                              e.key,
                              style: numberStyle(13, color: IntroColors.muted, weight: FontWeight.w500),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerRight,
                                child: Text(_p(e.value.rate), style: numberStyle(22)),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                      ],
                      const Spacer(),
                      const Text('공개 기준 통과 경기 전체', style: _caption),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Reveal(
                tl: tl,
                start: 80,
                len: 280,
                child: _Panel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('주간 70% 이상', style: _label),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          SizedBox(
                            width: 46,
                            height: 46,
                            child: AnimatedBuilder(
                              animation: tl.controller,
                              builder: (_, _) => CustomPaint(
                                painter: RingPainter(
                                  value: v.weeksQualified == 0 ? 0 : v.weeksAbove70 / v.weeksQualified * tl.seg(250, 600),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: Text.rich(
                                TextSpan(
                                  children: [
                                    TextSpan(text: '${v.weeksAbove70}', style: numberStyle(26)),
                                    TextSpan(
                                      text: ' / ${v.weeksQualified}',
                                      style: numberStyle(14, color: IntroColors.secondary, weight: FontWeight.w500),
                                    ),
                                    const TextSpan(
                                      text: '주',
                                      style: TextStyle(fontSize: 13, color: IntroColors.secondary),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Spacer(),
                      const Text('공개 픽 5경기 이상인 주', style: _caption),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── 확률대로 ──

class _Calibration extends StatelessWidget {
  const _Calibration({required this.bands});
  final List<Band> bands;

  @override
  Widget build(BuildContext context) {
    if (bands.isEmpty) return const SizedBox.shrink();
    return OnView(
      ms: 1100,
      builder: (_, tl) => _Panel(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Reveal(
              tl: tl,
              start: 0,
              child: const Text('모델이 본 확률(옅은 칸)과 실제 적중률(점)', style: _caption),
            ),
            const SizedBox(height: 12),
            for (final (i, b) in bands.indexed)
              Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: Reveal(
                  tl: tl,
                  start: 80 + i * 70.0,
                  len: 240,
                  dy: 4,
                  child: CalibRow(tl: tl, start: 160 + i * 70.0, band: b),
                ),
              ),
            Reveal(tl: tl, start: 500, child: const CalibAxis()),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}

// ── 실제 공개 기록 ──

class _LiveTiles extends StatelessWidget {
  const _LiveTiles({required this.live});
  final LiveRecord live;

  @override
  Widget build(BuildContext context) {
    Widget tile(String big, String label, String sub) => Expanded(
      child: _Panel(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
        child: Column(
          children: [
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(big, style: numberStyle(24)),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: IntroColors.text),
            ),
            Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: _caption),
          ],
        ),
      ),
    );
    return OnView(
      ms: 500,
      builder: (_, tl) => Reveal(
        tl: tl,
        start: 0,
        len: 280,
        child: Row(
          children: [
            tile(_p(live.all.rate, digits: 0), '적중률', '${live.all.n}경기'),
            const SizedBox(width: 8),
            tile(live.strong.n == 0 ? '—' : _p(live.strong.rate, digits: 0), '매우 유력', '${live.strong.n}경기'),
            const SizedBox(width: 8),
            tile('${live.currentStreak}', '지금 연속 적중', '최장 ${live.longestStreak}'),
          ],
        ),
      ),
    );
  }
}

class _RecentList extends StatelessWidget {
  const _RecentList(this.rows);
  final List<RecentPick> rows;

  @override
  Widget build(BuildContext context) => OnView(
    ms: 300 + rows.length * 50,
    builder: (_, tl) => _Panel(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      child: Column(
        children: [
          for (final (i, r) in rows.indexed)
            Reveal(
              tl: tl,
              start: i * 50.0,
              len: 240,
              dy: 6,
              child: _RecentRow(r, last: i == rows.length - 1),
            ),
        ],
      ),
    ),
  );
}

class _RecentRow extends StatelessWidget {
  const _RecentRow(this.r, {required this.last});
  final RecentPick r;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final hit = r.hit == true;
    final side = r.pick?.teamLabel(r.home, r.away) ?? '';
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 11),
      decoration: BoxDecoration(
        border: last ? null : const Border(bottom: BorderSide(color: IntroColors.line)),
      ),
      child: Row(
        children: [
          // 적중 = 채운 점, 실패 = 빈 고리(인트로 점 그래프와 같은 기호)
          Container(
            width: 10,
            height: 10,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: hit ? IntroColors.accent : null,
              border: hit ? null : Border.all(color: IntroColors.muted, width: 1.4),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${tierLabels[r.tier] ?? ''} · $side',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: IntroColors.text),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    '${r.home} vs ${r.away}${r.score != null ? ' ${r.score}' : ''}',
                    if (r.result == 'VOID') '취소',
                    leagueLabel(r.league),
                    if (r.kickoff != null) kickoffLabel(r.kickoff!),
                  ].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: _caption,
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                hit ? '적중' : '실패',
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: hit ? IntroColors.accent : IntroColors.muted),
              ),
              if (r.hoursBefore != null) Text('${r.hoursBefore}시간 전 공개', style: _caption.copyWith(fontSize: 11)),
            ],
          ),
        ],
      ),
    );
  }
}

// ── 리그 ──

class _Leagues extends StatefulWidget {
  const _Leagues({required this.leagues});
  final List<LeagueStat> leagues;

  @override
  State<_Leagues> createState() => _LeaguesState();
}

class _LeaguesState extends State<_Leagues> {
  bool _all = false;

  static const _refTitle = {'ref_low': '참고 리그 · 정확도 낮음 (매우 유력만 공개)', 'ref_small': '참고 리그 · 표본 적음 (매우 유력만 공개)'};

  @override
  Widget build(BuildContext context) {
    final main = widget.leagues.where((l) => l.group == 'main').toList()..sort((a, b) => (b.rate ?? 0).compareTo(a.rate ?? 0));
    final top = main.take(6).toList();
    final rest = main.skip(6).toList();
    final refs = {for (final k in _refTitle.keys) k: widget.leagues.where((l) => l.group == k).toList()};
    final hidden = rest.length + refs.values.fold<int>(0, (a, l) => a + l.length);
    final reduced = IntroMotion.reduced(context);
    return OnView(
      ms: 300 + top.length * 60 + 400,
      builder: (_, tl) => _Panel(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final (i, l) in top.indexed) _LeagueRow(l, tl: tl, start: i * 60.0),
            AnimatedSize(
              duration: reduced ? Duration.zero : const Duration(milliseconds: 280),
              curve: IntroMotion.std,
              alignment: Alignment.topCenter,
              child: !_all
                  ? const SizedBox(width: double.infinity)
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        for (final l in rest) _LeagueRow(l),
                        for (final MapEntry(:key, :value) in refs.entries)
                          if (value.isNotEmpty) ...[
                            Padding(
                              padding: const EdgeInsets.fromLTRB(0, 16, 0, 4),
                              child: Text(_refTitle[key]!, style: _caption.copyWith(fontWeight: FontWeight.w700)),
                            ),
                            for (final l in value) _LeagueRow(l, muted: true),
                          ],
                      ],
                    ),
            ),
            if (hidden > 0)
              TextButton(
                style: TextButton.styleFrom(foregroundColor: IntroColors.secondary, splashFactory: NoSplash.splashFactory),
                onPressed: () => setState(() => _all = !_all),
                child: Text(_all ? '접기' : '전체 리그 보기 · ${main.length + refs.values.fold<int>(0, (a, l) => a + l.length)}개'),
              ),
          ],
        ),
      ),
    );
  }
}

class _LeagueRow extends StatelessWidget {
  const _LeagueRow(this.l, {this.tl, this.start = 0, this.muted = false});
  final LeagueStat l;
  final Timeline? tl;
  final double start;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final rate = l.rate ?? 0;
    Widget bar(double t) => FractionallySizedBox(
      alignment: Alignment.centerLeft,
      widthFactor: rate * t,
      heightFactor: 1,
      child: ColoredBox(color: muted ? IntroColors.muted : IntroColors.accent),
    );
    final row = Padding(
      padding: const EdgeInsets.symmetric(vertical: 9),
      child: Row(
        children: [
          Expanded(
            flex: 5,
            child: Text(
              leagueLabel(l.code),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: muted ? IntroColors.secondary : IntroColors.text),
            ),
          ),
          Expanded(
            flex: 4,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(3),
              child: SizedBox(
                height: 6,
                child: Stack(
                  children: [
                    const Positioned.fill(child: ColoredBox(color: Color(0x14FFFFFF))),
                    if (tl == null)
                      bar(1)
                    else
                      AnimatedBuilder(animation: tl!.controller, builder: (_, _) => bar(tl!.seg(start + 80, 400))),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Text(_p(l.rate, digits: 0), style: numberStyle(15, color: muted ? IntroColors.secondary : IntroColors.text)),
          const SizedBox(width: 8),
          SizedBox(
            width: 52,
            child: Text('${l.n}경기', textAlign: TextAlign.right, maxLines: 1, style: _caption.copyWith(fontSize: 11.5)),
          ),
        ],
      ),
    );
    return tl == null ? row : Reveal(tl: tl!, start: start, len: 240, dy: 4, child: row);
  }
}

// ── 하단 가입 바(비회원) ──

class _MemberBar extends StatefulWidget {
  const _MemberBar();

  @override
  State<_MemberBar> createState() => _MemberBarState();
}

class _MemberBarState extends State<_MemberBar> {
  bool _ready = false; // 결론이 먼저 읽히고 나서 올라온다

  late final Timer _t = Timer(const Duration(milliseconds: 900), () {
    if (mounted) setState(() => _ready = true);
  });

  @override
  void initState() {
    super.initState();
    _t; // 시작
  }

  @override
  void dispose() {
    _t.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = IntroMotion.reduced(context);
    final on = _ready || reduced;
    return IgnorePointer(
      ignoring: !on,
      child: AnimatedSlide(
        offset: on ? Offset.zero : const Offset(0, 0.25),
        duration: reduced ? Duration.zero : const Duration(milliseconds: 360),
        curve: IntroMotion.emph,
        child: AnimatedOpacity(
          opacity: on ? 1 : 0,
          duration: reduced ? Duration.zero : const Duration(milliseconds: 240),
          child: Container(
            padding: const EdgeInsets.fromLTRB(20, 12, 16, 12),
            decoration: const BoxDecoration(
              color: Color(0xF2070B14),
              border: Border(top: BorderSide(color: IntroColors.line)),
            ),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '다음 유력 경기를 72시간 전에',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: IntroColors.text),
                      ),
                      SizedBox(height: 2),
                      Text('멤버만 경기 전에 픽을 받아요', maxLines: 1, overflow: TextOverflow.ellipsis, style: _caption),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                PressScale(
                  child: FilledButton(
                    style: introPrimaryStyle().copyWith(
                      minimumSize: const WidgetStatePropertyAll(Size(0, 46)),
                      padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 18)),
                      textStyle: const WidgetStatePropertyAll(TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700)),
                    ),
                    onPressed: () => context.push('/intro?mode=paywall'),
                    child: const Text('멤버십 보기'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
