import 'dart:async';
import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/session.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../../l10n/l10n.dart';
import '../../../l10n/labels.dart';
import '../../intro/presentation/widgets/charts.dart';
import '../../intro/presentation/widgets/motion.dart';
import '../data/track_record_repository.dart';
import '../domain/track_record.dart';
import 'widgets/record_charts.dart';

/// 멤버 여부(성적표 하단 가입 바용). 모르면 null → 바를 띄우지 않는다.
final recordMemberProvider = FutureProvider.autoDispose<bool>((ref) async => (await ref.watch(sessionProvider.future)).member);

/// 성적표 = 비회원이 보는 유일한 화면 = 광고. 인트로와 같은 톤(남색·판독선·Inter 숫자).
/// 숫자·그림 먼저, 기준 설명은 (i)를 눌러야 보인다.
/// 결론(79.2% + 점 그리드) → 선택의 차이 → 쌓아 온 기록 → 예측 확률 vs 실제 → 최근 채점 → 리그.
/// 구역마다 화면에 들어올 때 한 번 재생.
class RecordScreen extends ConsumerStatefulWidget {
  const RecordScreen({super.key});

  @override
  ConsumerState<RecordScreen> createState() => _RecordScreenState();
}

class _RecordScreenState extends ConsumerState<RecordScreen> {
  /// 가입 바는 결론을 읽고 아래로 내려간 뒤에 올라온다(첫 화면을 가리지 않게).
  static const ctaAfter = 160.0;
  bool _scrolled = false;

  bool _onScroll(ScrollNotification n) {
    if (!_scrolled && n.depth == 0 && n.metrics.axis == Axis.vertical && n.metrics.pixels > ctaAfter) {
      setState(() => _scrolled = true);
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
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
            child: NotificationListener<ScrollNotification>(
              onNotification: _onScroll,
              child: RefreshIndicator(
                color: IntroColors.accent,
                backgroundColor: const Color(0xFF111827),
                onRefresh: () => ref.refresh(trackRecordProvider.future),
                child: AsyncView(
                  value: value,
                  onRetry: () => ref.invalidate(trackRecordProvider),
                  loadingLines: (l) => [l.loadingRecord1, l.loadingRecord2, l.loadingAlmost],
                  data: (d) => _Body(d, bottomPad: showCta ? 104 : 32),
                ),
              ),
            ),
          ),
          if (value.hasValue && showCta)
            Positioned(left: 0, right: 0, bottom: 0, child: _MemberBar(show: _scrolled)),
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

/// 구역 제목은 한 줄(설명 문장은 두지 않는다).
class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);
  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(0, 36, 0, 12),
    child: OnView(
      ms: 300,
      builder: (_, tl) => Reveal(
        tl: tl,
        start: 0,
        len: 240,
        child: Text(
          title,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, height: 1.3, letterSpacing: -0.3, color: IntroColors.text),
        ),
      ),
    ),
  );
}

/// 구역 오른쪽 위 (i): 누르면 기준 설명을 아래 시트로.
class _InfoButton extends StatelessWidget {
  const _InfoButton(this.lines);
  final List<String> lines;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return IconButton(
      tooltip: l.recordInfoTitle,
      visualDensity: VisualDensity.compact,
      padding: EdgeInsets.zero,
      constraints: const BoxConstraints.tightFor(width: 32, height: 32),
      iconSize: 18,
      color: IntroColors.muted,
      icon: const Icon(Icons.info_outline),
      onPressed: () => showModalBottomSheet<void>(
        context: context,
        backgroundColor: const Color(0xFF0D1422),
        showDragHandle: true,
        builder: (_) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l.recordInfoTitle, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: IntroColors.text)),
                const SizedBox(height: 12),
                for (final t in lines)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(t, style: const TextStyle(fontSize: 13.5, height: 1.5, color: IntroColors.secondary)),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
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
                  _SectionTitle(context.l10n.recordSectionHistory),
                  _History(v: v),
                  _SectionTitle(context.l10n.recordSectionCalibration),
                  _Calibration(bands: v.bands),
                  // 실제 공개 기록: 표본이 쌓이면 요약, 채점된 픽이 있으면 목록. 둘 다 없으면 구역 자체를 숨긴다.
                  if (live.all.n >= 20 || graded.isNotEmpty) ...[
                    _SectionTitle(context.l10n.recordSectionLive),
                    if (live.all.n >= 20) ...[_LiveTiles(live: live), const SizedBox(height: 12)],
                    if (graded.isNotEmpty) _Recent(graded),
                  ],
                  _SectionTitle(context.l10n.recordSectionLeagues),
                  _Leagues(leagues: d.leagues),
                  const SizedBox(height: 28),
                  Text(
                    context.l10n.recordFootnote,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 11, height: 1.55, color: IntroColors.muted),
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
    final big = compact ? 64.0 : 80.0;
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
                child: Text(context.l10n.recordOverline, style: _overline),
              ),
              const SizedBox(height: 8),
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
                  context.l10n.recordStrongRate(v.strong.n, v.strong.hits),
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: IntroColors.secondary),
                ),
              ),
              if (v.strong.n > 0) ...[
                const SizedBox(height: 14),
                // 418경기를 점 하나씩: 맞은 경기(채운 점)가 먼저, 틀린 경기(빈 고리)가 뒤. 판독선이 지나가며 찍힌다.
                _DotGrid(tl: tl, n: v.strong.n, hits: v.strong.hits, start: 260, len: 900),
              ],
              const SizedBox(height: 26),
              Reveal(
                tl: tl,
                start: 380,
                child: Text(
                  context.l10n.recordGapTitle,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: IntroColors.text),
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
                  rows: [(context.l10n.recordGapAll, v.baseline.n, base, IntroColors.muted), (context.l10n.recordGapPicked, v.picks.n, picks, IntroColors.accent)],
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

// ── 쌓아 온 기록: 숫자 칩 3개 + 월별 그래프 + 연도별 ──

/// 큰 숫자와 짧은 단위만. 기준 설명은 (i) 시트로.
class _History extends StatelessWidget {
  const _History({required this.v});
  final Validation v;

  static const minSample = 10;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final months = [for (final m in v.monthly) (m.month.replaceAll('-', '.'), m.n, m.hits)];
    final thin = months.where((m) => m.$2 < minSample).length;
    final years = v.years.entries.where((e) => e.value.n > 0).toList()..sort((a, b) => a.key.compareTo(b.key));
    Widget chip(Timeline tl, int i, String big, String? of, String label) => Expanded(
      child: Reveal(
        tl: tl,
        start: 60 + i * 70.0,
        len: 260,
        dy: 6,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: big, style: numberStyle(30)),
                    if (of != null) TextSpan(text: '/$of', style: numberStyle(15, color: IntroColors.secondary, weight: FontWeight.w500)),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 2),
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: _label.copyWith(fontSize: 12.5)),
          ],
        ),
      ),
    );
    return OnView(
      ms: 1300,
      builder: (_, tl) => _Panel(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(width: 2),
                chip(tl, 0, '${v.longestStreak}', null, l.recordChipStreak),
                chip(tl, 1, '${v.monthsAbove65}', '${v.monthsQualified}', l.recordChipMonths),
                chip(tl, 2, '${v.weeksAbove70}', '${v.weeksQualified}', l.recordChipWeeks),
                _InfoButton([
                  l.recordStreakCaption,
                  l.recordMonthsCaption,
                  l.recordWeeksCaption,
                  l.recordYearsCaption,
                  if (thin > 0) l.recordThinMonths(thin),
                ]),
              ],
            ),
            if (months.length > 1) ...[
              const SizedBox(height: 18),
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: SizedBox(
                  height: 150,
                  child: Semantics(
                    label: l.recordMonthsSemantics(v.monthsQualified, v.monthsAbove65),
                    child: Stack(
                      children: [
                        Positioned.fill(
                          child: AnimatedBuilder(
                            animation: tl.controller,
                            builder: (_, _) => CustomPaint(
                              painter: LollipopPainter(
                                months: months,
                                minSample: minSample,
                                line: tl.seg(300, 300, IntroMotion.std),
                                stems: [for (var i = 0; i < months.length; i++) tl.seg(450 + i * (500 / months.length), 300)],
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
              ),
            ],
            if (years.isNotEmpty) ...[
              const SizedBox(height: 14),
              Reveal(
                tl: tl,
                start: 900,
                len: 260,
                child: Wrap(
                  spacing: 18,
                  runSpacing: 6,
                  children: [
                    for (final e in years)
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(text: '${e.key}  ', style: numberStyle(12.5, color: IntroColors.muted, weight: FontWeight.w500)),
                            TextSpan(text: _p(e.value.rate), style: numberStyle(16)),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// 결론 밑 점 그리드: 경기 하나 = 점 하나. 맞은 경기가 먼저 차고, 틀린 경기는 빈 고리.
class _DotGrid extends StatelessWidget {
  const _DotGrid({required this.tl, required this.n, required this.hits, required this.start, required this.len});
  final Timeline tl;
  final int n;
  final int hits;
  final double start;
  final double len;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      // 가로로 긴 직사각형(약 3:1)이 되게 줄 수를 고른다. 점 지름은 4~9px 사이.
      final rows = math.sqrt(n / 3).round().clamp(3, 16);
      final cols = (n / rows).ceil();
      final cell = (c.maxWidth / cols).clamp(4.0, 12.0);
      return ExcludeSemantics(
        child: SizedBox(
          width: cell * cols,
          height: cell * rows,
          child: AnimatedBuilder(
            animation: tl.controller,
            builder: (_, _) => CustomPaint(
              painter: PickDotGridPainter(
                sequence: '1' * hits + '0' * (n - hits),
                rows: rows,
                scan: tl.seg(start, len, Curves.linear),
                lineAlpha: 1 - tl.seg(start + len, 160, Curves.easeOut),
              ),
            ),
          ),
        ),
      );
    },
  );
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
              child: Row(
                children: [
                  Container(
                    width: 14,
                    height: 8,
                    decoration: BoxDecoration(color: IntroColors.accent.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(2)),
                  ),
                  const SizedBox(width: 6),
                  Flexible(child: Text(context.l10n.recordLegendModel, maxLines: 1, overflow: TextOverflow.ellipsis, style: _caption)),
                  const SizedBox(width: 14),
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(color: IntroColors.accent, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 6),
                  Flexible(child: Text(context.l10n.recordLegendActual, maxLines: 1, overflow: TextOverflow.ellipsis, style: _caption)),
                ],
              ),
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
            tile(_p(live.all.rate, digits: 0), context.l10n.recordLiveHitRate, context.l10n.commonMatchCount(live.all.n)),
            const SizedBox(width: 8),
            tile(live.strong.n == 0 ? '—' : _p(live.strong.rate, digits: 0), context.l10n.tierStrong, context.l10n.commonMatchCount(live.strong.n)),
            const SizedBox(width: 8),
            tile('${live.currentStreak}', context.l10n.recordLiveStreak, context.l10n.recordLiveLongest(live.longestStreak)),
          ],
        ),
      ),
    );
  }
}

/// 최근 채점: 맞음·틀림을 점 한 줄로(왼쪽 = 오래된 것), 그 아래 최근 3경기만 글로.
class _Recent extends StatelessWidget {
  const _Recent(this.graded);
  final List<RecentPick> graded; // 최신순

  static const dots = 20, rows = 3;

  @override
  Widget build(BuildContext context) {
    final strip = graded.take(dots).toList().reversed.toList();
    final shown = graded.take(rows).toList();
    return OnView(
      ms: 900,
      builder: (_, tl) => _Panel(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(context.l10n.recordRecentDots(strip.length), style: _caption),
            const SizedBox(height: 8),
            SizedBox(
              height: 16,
              child: ExcludeSemantics(
                child: AnimatedBuilder(
                  animation: tl.controller,
                  builder: (_, _) => CustomPaint(
                    // 점 간격을 20칸 기준으로 고정(경기가 적어도 점이 커지지 않게)
                    painter: PickDotGridPainter(
                      sequence: [for (final r in strip) r.hit == true ? '1' : '0'].join().padRight(dots, ' '),
                      rows: 1,
                      scan: tl.seg(0, 500, Curves.linear),
                      lineAlpha: 1 - tl.seg(500, 120, Curves.easeOut),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 6),
            for (final (i, r) in shown.indexed)
              Reveal(
                tl: tl,
                start: 300 + i * 60.0,
                len: 240,
                dy: 6,
                child: _RecentRow(r, last: i == shown.length - 1),
              ),
          ],
        ),
      ),
    );
  }
}

class _RecentRow extends StatelessWidget {
  const _RecentRow(this.r, {required this.last});
  final RecentPick r;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final hit = r.hit == true;
    final l = context.l10n;
    final side = r.pick?.teamLabel(l, r.home, r.away) ?? '';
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
                  '${tierLabel(l, r.tier)} · $side',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: IntroColors.text),
                ),
                const SizedBox(height: 2),
                Text(
                  // 날짜를 앞에(잘려도 날짜는 남게), 긴 리그 이름이 맨 뒤. 점수는 오른쪽 적중/실패 옆.
                  [
                    if (r.kickoff != null) kickoffLabel(r.kickoff!, l.localeName),
                    '${r.home} vs ${r.away}',
                    if (r.result == 'VOID') l.resultVoid,
                    context.leagueName(r.league),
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
              Text.rich(
                TextSpan(
                  children: [
                    if (r.score != null) TextSpan(text: '${r.score}  ', style: numberStyle(12.5, color: IntroColors.secondary, weight: FontWeight.w500)),
                    TextSpan(text: hit ? l.recordHit : l.recordMiss),
                  ],
                ),
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: hit ? IntroColors.accent : IntroColors.muted),
              ),
              if (r.hoursBefore != null) Text(l.recordRevealedBefore(r.hoursBefore!), style: _caption.copyWith(fontSize: 11)),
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

  static const _refGroups = ['ref_low', 'ref_small'];

  static String _refTitle(AppLocalizations l, String group) => group == 'ref_low' ? l.recordRefLow : l.recordRefSmall;

  @override
  Widget build(BuildContext context) {
    final main = widget.leagues.where((l) => l.group == 'main').toList()..sort((a, b) => (b.rate ?? 0).compareTo(a.rate ?? 0));
    final top = main.take(6).toList();
    final rest = main.skip(6).toList();
    final refs = {for (final k in _refGroups) k: widget.leagues.where((l) => l.group == k).toList()};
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
                              child: Text(_refTitle(context.l10n, key), style: _caption.copyWith(fontWeight: FontWeight.w700)),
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
                child: Text(_all ? context.l10n.recordCollapse : context.l10n.recordShowAllLeagues(main.length + refs.values.fold<int>(0, (a, l) => a + l.length))),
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
              context.leagueName(l.code),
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
            child: Text(context.l10n.commonMatchCount(l.n), textAlign: TextAlign.right, maxLines: 1, style: _caption.copyWith(fontSize: 11.5)),
          ),
        ],
      ),
    );
    return tl == null ? row : Reveal(tl: tl!, start: start, len: 240, dy: 4, child: row);
  }
}

// ── 하단 가입 바(비회원) ──

class _MemberBar extends StatelessWidget {
  const _MemberBar({required this.show});

  /// 결론을 지나 아래로 내려갔는가. 그 전엔 첫 화면을 가리지 않게 숨겨 둔다.
  final bool show;

  @override
  Widget build(BuildContext context) {
    final reduced = IntroMotion.reduced(context);
    final on = show;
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
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        context.l10n.recordCtaTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: IntroColors.text),
                      ),
                      const SizedBox(height: 2),
                      Text(context.l10n.recordCtaSub, maxLines: 1, overflow: TextOverflow.ellipsis, style: _caption),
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
                    child: Text(context.l10n.recordCtaButton),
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
