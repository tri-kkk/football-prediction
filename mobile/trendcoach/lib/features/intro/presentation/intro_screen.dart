import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n.dart';
import '../application/intro_gate.dart';
import '../domain/intro_data.dart';
import 'widgets/charts.dart';
import 'widgets/motion.dart';

/// 첫 실행 가입 유도 인트로(Figma 03 Screens › 15 첫 실행).
/// 결론(79.2%) → 선별(100경기 중 9경기) → 꾸준함(월별) → 멤버십.
/// 연출 문법: 판독선이 기록을 "읽어 낸다". 각 장은 처음 볼 때 한 번만 재생, 모션 줄이기면 최종 상태로.
class IntroScreen extends StatefulWidget {
  const IntroScreen({
    super.key,
    this.mode = IntroMode.full,
    required this.onClose,
    required this.onRecord,
    this.onSubscribe,
    this.onLogin,
    this.gate,
  });

  final IntroMode mode;
  final VoidCallback onClose;

  /// "성적표 먼저 보기"
  final VoidCallback onRecord;

  /// 결제(아직 없음 → null 이면 준비 중 안내)
  final VoidCallback? onSubscribe;
  final VoidCallback? onLogin;
  final IntroGate? gate;

  @override
  State<IntroScreen> createState() => _IntroScreenState();
}

enum _Page {
  headline(1200),
  selection(1400),
  consistency(1300),
  membership(1000);

  const _Page(this.ms);
  final int ms;
}

class _IntroScreenState extends State<IntroScreen> with TickerProviderStateMixin {
  late final List<_Page> _pages = widget.mode == IntroMode.paywall
      ? const [_Page.membership]
      : const [_Page.headline, _Page.selection, _Page.consistency, _Page.membership];
  late final PageController _pc = PageController();
  late final List<AnimationController> _ac = [
    for (final p in _pages)
      AnimationController(
        vsync: this,
        duration: Duration(milliseconds: p.ms),
      ),
  ];
  late final List<Timeline> _tl = [for (var i = 0; i < _pages.length; i++) Timeline(_ac[i], _pages[i].ms.toDouble())];
  late final IntroGate _gate = widget.gate ?? IntroGate();

  int _index = 0; // 화면 위·아래 바가 따르는 장(절반을 넘으면 바뀜)
  int _settled = 0; // 멈춘 장(햅틱·재생 기준)
  bool _turning = false; // 버튼으로 넘기는 중(연타 무시)
  bool _closing = false;
  bool _reduced = false;

  @override
  void initState() {
    super.initState();
    if (widget.mode == IntroMode.paywall) _gate.markPaywallShown();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reduced = IntroMotion.reduced(context);
    if (_reduced) {
      for (final c in _ac) {
        c.value = 1;
      }
    } else if (_ac.first.isDismissed) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _play(0));
    }
  }

  void _play(int i) {
    if (!mounted || _reduced) return;
    if (_ac[i].isDismissed) _ac[i].forward();
  }

  @override
  void dispose() {
    for (final c in _ac) {
      c.dispose();
    }
    _pc.dispose();
    super.dispose();
  }

  bool get _last => _index == _pages.length - 1;

  /// 버튼으로 넘길 때: 누르는 순간 목표 장 연출을 시작(들어오는 장이 비어 보이지 않게). 넘기는 동안 연타는 무시.
  Future<void> _goTo(int target) async {
    if (_turning || target == _settled || target < 0 || target >= _pages.length) return;
    if (_reduced) {
      _pc.jumpToPage(target);
      return;
    }
    _turning = true;
    _play(target);
    await _pc.animateToPage(
      target,
      duration: target - _settled > 1 ? const Duration(milliseconds: 420) : IntroMotion.pageTurn,
      curve: IntroMotion.std,
    );
    _turning = false;
  }

  /// 스크롤이 멈췄을 때만: 햅틱 1번 + 그 장 재생. 반쯤 끌었다 되돌리면 아무 일도 없다.
  bool _onScrollEnd(ScrollEndNotification n) {
    if (n.depth != 0 || !_pc.hasClients) return false;
    final p = _pc.page ?? 0;
    final i = p.round();
    if ((p - i).abs() < 0.01 && i != _settled) {
      _settled = i;
      IntroHaptics.page();
      _play(i);
      if (i == _pages.length - 1) _gate.markSeen(); // 끝까지 본 것으로
    }
    return false;
  }

  Future<void> _close([VoidCallback? then]) async {
    if (_closing) return;
    _closing = true;
    await _gate.markShown();
    if (!mounted) return;
    widget.onClose();
    then?.call();
  }

  void _subscribe() {
    IntroHaptics.primary();
    if (widget.onSubscribe != null) return widget.onSubscribe!();
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.l10n.introPaymentSoon)));
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        _settled > 0 ? _goTo(_settled - 1) : _close();
      },
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.3,
        child: Scaffold(
          backgroundColor: IntroColors.bg,
          body: Stack(
            children: [
              // 배경 격자: 한 번만 그리고 페이지 이동의 6%만 따라 움직인다(모션 줄이기면 고정).
              Positioned.fill(
                child: AnimatedBuilder(
                  animation: _pc,
                  child: const RepaintBoundary(child: CustomPaint(painter: GridBackgroundPainter())),
                  builder: (context, child) {
                    final page = _pc.hasClients && _pc.position.haveDimensions ? (_pc.page ?? 0) : 0.0;
                    final shift = _reduced ? 0.0 : -(page * width * 0.06) % 24;
                    return Transform.translate(offset: Offset(shift, 0), child: child);
                  },
                ),
              ),
              SafeArea(
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 480),
                    child: Column(
                      children: [
                        _TopBar(
                          controller: _pc,
                          count: _pages.length,
                          last: _last,
                          reduced: _reduced,
                          onSkip: () => _goTo(_pages.length - 1),
                          onClose: () => _close(),
                          onLogin: widget.onLogin == null ? null : () => _close(widget.onLogin),
                        ),
                        Expanded(
                          child: NotificationListener<ScrollEndNotification>(
                            onNotification: _onScrollEnd,
                            child: PageView.builder(
                              controller: _pc,
                              itemCount: _pages.length,
                              // 웹·데스크톱에서도 마우스로 넘길 수 있게
                              scrollBehavior: ScrollConfiguration.of(context).copyWith(
                                dragDevices: {
                                  PointerDeviceKind.touch,
                                  PointerDeviceKind.mouse,
                                  PointerDeviceKind.trackpad,
                                  PointerDeviceKind.stylus,
                                },
                              ),
                              onPageChanged: (i) {
                                setState(() => _index = i);
                                if (_pc.position.isScrollingNotifier.value) _play(i); // 손으로 절반을 넘기면 미리 시작
                              },
                              itemBuilder: (context, i) =>
                                  _PageFrame(controller: _pc, index: i, reduced: _reduced, child: _pageBody(_pages[i], _tl[i])),
                            ),
                          ),
                        ),
                        _BottomBar(
                          last: _last,
                          reduced: _reduced,
                          onNext: () => _goTo(_settled + 1),
                          onSubscribe: _subscribe,
                          onRecord: () => _close(widget.onRecord),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _pageBody(_Page p, Timeline tl) => switch (p) {
    _Page.headline => _HeadlinePage(tl),
    _Page.selection => _SelectionPage(tl),
    _Page.consistency => _ConsistencyPage(tl),
    _Page.membership => _MembershipPage(tl),
  };
}

/// 장 하나의 틀: 래스터 캐시(RepaintBoundary) + 넘어가는 동안만 흐려짐. 작은 화면·큰 글씨에선 스크롤.
class _PageFrame extends StatelessWidget {
  const _PageFrame({required this.controller, required this.index, required this.reduced, required this.child});

  final PageController controller;
  final int index;
  final bool reduced;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final body = RepaintBoundary(
      child: CustomScrollView(
        physics: const ClampingScrollPhysics(),
        slivers: [
          SliverFillRemaining(
            hasScrollBody: false,
            child: Padding(padding: const EdgeInsets.fromLTRB(24, 14, 24, 0), child: child),
          ),
        ],
      ),
    );
    if (reduced) return body;
    return AnimatedBuilder(
      animation: controller,
      child: body,
      builder: (context, c) {
        final page = controller.hasClients && controller.position.haveDimensions ? (controller.page ?? 0) : index.toDouble();
        final d = (page - index).abs().clamp(0.0, 1.0);
        if (d < 0.001) return c!; // 멈춰 있을 땐 saveLayer 없이
        return Opacity(opacity: 1 - d * 0.85, child: c);
      },
    );
  }
}

// ── 공통 조각 ──

const _overline = TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 0.8, color: IntroColors.accent);
const _bodyText = TextStyle(fontSize: 15, height: 1.5, color: IntroColors.secondary);
const _caption = TextStyle(fontSize: 12.5, height: 1.45, color: IntroColors.muted);

bool _compact(BuildContext context) => MediaQuery.sizeOf(context).height < 700;

TextStyle _display(BuildContext context) => TextStyle(
  fontSize: _compact(context) ? 24 : 28,
  fontWeight: FontWeight.w800,
  height: 1.28,
  letterSpacing: -0.6,
  color: IntroColors.text,
);

/// 라벨 → 헤드라인 → 본문, 50ms 간격. 글자는 600ms 안에 자리를 잡는다.
List<Widget> _heading(BuildContext context, Timeline tl, String over, String title, {String? sub}) => [
  Reveal(
    tl: tl,
    start: 0,
    len: 220,
    child: Text(over, style: _overline),
  ),
  const SizedBox(height: 10),
  Reveal(
    tl: tl,
    start: 50,
    len: 260,
    dy: 10,
    child: Text(title, style: _display(context)),
  ),
  if (sub != null) ...[
    const SizedBox(height: 10),
    Reveal(
      tl: tl,
      start: 100,
      len: 260,
      child: Text(sub, style: _bodyText),
    ),
  ],
];

/// 화면당 한 곳, 주인공 요소와 함께 켜지는 은은한 빛(맥동 없음).
class _Glow extends StatelessWidget {
  const _Glow({required this.tl, required this.start, this.size = 300});
  final Timeline tl;
  final double start;
  final double size;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: AnimatedBuilder(
      animation: tl.controller,
      child: Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(colors: [Color(0x264C9DFF), Color(0x004C9DFF)]),
        ),
      ),
      builder: (_, c) => Opacity(opacity: tl.seg(start, 600, Curves.easeOut), child: c),
    ),
  );
}

/// 차트 자리: 남는 높이를 쓰되 최소 140, 상한이 있으면 그만큼만(남는 공간은 화면 아래로). 작은 화면·큰 글씨에선 대신 스크롤.
Widget _chartSlot({required Widget child, double? max}) {
  final box = ConstrainedBox(
    constraints: BoxConstraints(minHeight: 140, maxHeight: max ?? double.infinity),
    child: child,
  );
  return max == null ? Expanded(child: box) : Flexible(child: box);
}

// ── 1. 결론 ──

class _HeadlinePage extends StatelessWidget {
  const _HeadlinePage(this.tl);
  final Timeline tl;

  @override
  Widget build(BuildContext context) {
    final big = _compact(context) ? 56.0 : 72.0;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(left: -90, top: 60, child: _Glow(tl: tl, start: 250)),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ..._heading(context, tl, context.l10n.introP1Over, context.l10n.introP1Title),
            const SizedBox(height: 18),
            // 큰 글씨 설정에서도 한 줄 유지(폭이 모자라면 비례 축소)
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  // 판독선과 같은 시각에 끝나도록(250+800 ≈ 120+930)
                  HeroNumber(tl: tl, from: 74, to: IntroData.strongRate * 100, start: 120, len: 930, style: numberStyle(big)),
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
                context.l10n.introP1StrongRate(IntroData.strongN, IntroData.strongHits),
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: IntroColors.secondary),
              ),
            ),
            const SizedBox(height: 4),
            Reveal(
              tl: tl,
              start: 240,
              child: Text(context.l10n.introP1AllPicks('${(IntroData.picksRate * 100).toStringAsFixed(1)}%', NumberFormat.decimalPattern(context.l10n.localeName).format(IntroData.picksN)), style: _caption),
            ),
            const SizedBox(height: 16),
            _chartSlot(
              child: Semantics(
                label: context.l10n.introP1DotsSemantics(IntroData.strongN, IntroData.strongHits, IntroData.strongN - IntroData.strongHits),
                child: AnimatedBuilder(
                  animation: tl.controller,
                  builder: (_, _) => CustomPaint(
                    size: Size.infinite,
                    painter: PickDotGridPainter(
                      sequence: IntroData.strongSequence,
                      rows: 19,
                      scan: tl.seg(250, 800, Curves.linear),
                      lineAlpha: 1 - tl.seg(1050, 120, Curves.easeOut),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
            Reveal(
              tl: tl,
              start: 450,
              child: Row(
                children: [
                  const _LegendDot(hit: true),
                  const SizedBox(width: 6),
                  Text(context.l10n.introLegendHit(IntroData.strongHits), style: _caption.copyWith(color: IntroColors.secondary)),
                  const SizedBox(width: 14),
                  const _LegendDot(hit: false),
                  const SizedBox(width: 6),
                  Text(context.l10n.introLegendMiss(IntroData.strongN - IntroData.strongHits), style: _caption.copyWith(color: IntroColors.secondary)),
                  const SizedBox(width: 14),
                  Flexible(
                    child: Text(context.l10n.introLegendOrder, style: _caption, overflow: TextOverflow.ellipsis),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 4),
          ],
        ),
      ],
    );
  }
}

class _LegendDot extends StatelessWidget {
  const _LegendDot({required this.hit});
  final bool hit;

  @override
  Widget build(BuildContext context) => Container(
    width: 8,
    height: 8,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: hit ? IntroColors.accent : null,
      border: hit ? null : Border.all(color: IntroColors.muted, width: 1.2),
    ),
  );
}

// ── 2. 선별 ──

class _SelectionPage extends StatelessWidget {
  const _SelectionPage(this.tl);
  final Timeline tl;

  static const picked = {4, 17, 23, 38, 41, 56, 62, 79, 85};

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ..._heading(context, tl, context.l10n.introP2Over, context.l10n.introP2Title, sub: context.l10n.introP2Sub),
        const SizedBox(height: 16),
        _chartSlot(
          max: 300,
          child: Semantics(
            label: context.l10n.introP2GridSemantics,
            child: AnimatedBuilder(
              animation: tl.controller,
              builder: (_, _) => CustomPaint(
                size: Size.infinite,
                painter: SelectionGridPainter(
                  picked: picked,
                  base: tl.seg(60, 300, Curves.easeOut),
                  scan: tl.seg(300, 600, Curves.linear),
                  lineAlpha: 1 - tl.seg(900, 120, Curves.easeOut),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Reveal(
          tl: tl,
          start: 800,
          len: 260,
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(text: NumberFormat.decimalPattern(context.l10n.localeName).format(IntroData.picksN), style: numberStyle(24)),
                TextSpan(
                  text: context.l10n.introP2OutOf(NumberFormat.decimalPattern(context.l10n.localeName).format(IntroData.allMatches)),
                  style: const TextStyle(fontSize: 13, color: IntroColors.secondary),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Reveal(
          tl: tl,
          start: 820,
          child: Text(
            context.l10n.introP2Calibrated,
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: IntroColors.text),
          ),
        ),
        const SizedBox(height: 10),
        for (var i = 0; i < IntroData.bands.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Reveal(
              tl: tl,
              start: 760 + i * 50.0,
              len: 200,
              dy: 4,
              child: _BandRow(tl: tl, start: 780 + i * 50.0, band: IntroData.bands[i]),
            ),
          ),
      ],
    );
  }
}

/// 막대가 자라고, 다 자란 뒤 값이 120ms에 나타난다(숫자를 굴리지 않음).
class _BandRow extends StatelessWidget {
  const _BandRow({required this.tl, required this.start, required this.band});
  final Timeline tl;
  final double start;
  final (int, int?, int, int) band;

  @override
  Widget build(BuildContext context) {
    final (lo, hi, n, hits) = band;
    final label = hi == null ? context.l10n.introBandOver(lo) : context.l10n.introBandRange(lo, hi);
    final rate = hits / n;
    return Row(
      children: [
        SizedBox(
          width: 96,
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 12.5, color: IntroColors.secondary),
          ),
        ),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: SizedBox(
              height: 8,
              child: Stack(
                children: [
                  const Positioned.fill(child: ColoredBox(color: Color(0x14FFFFFF))),
                  AnimatedBuilder(
                    animation: tl.controller,
                    builder: (_, _) => FractionallySizedBox(
                      alignment: Alignment.centerLeft,
                      heightFactor: 1,
                      widthFactor: rate * tl.seg(start, 380),
                      child: const ColoredBox(color: IntroColors.accent),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(width: 10),
        Reveal(
          tl: tl,
          start: start + 380,
          len: 120,
          dy: 0,
          child: Text('${(rate * 100).toStringAsFixed(1)}%', style: numberStyle(14).copyWith(height: 1.2)),
        ),
        const SizedBox(width: 8),
        Text(context.l10n.introBandCount(n), maxLines: 1, style: const TextStyle(fontSize: 11, color: IntroColors.muted)),
      ],
    );
  }
}

// ── 3. 꾸준함 ──

class _ConsistencyPage extends StatelessWidget {
  const _ConsistencyPage(this.tl);
  final Timeline tl;

  @override
  Widget build(BuildContext context) {
    final thin = IntroData.monthly.where((m) => m.$2 < IntroData.minMonthSample).length;
    final big = _compact(context) ? 44.0 : 52.0;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(right: -110, top: 220, child: _Glow(tl: tl, start: 400, size: 260)),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ..._heading(context, tl, context.l10n.introP3Over, context.l10n.introP3Title),
            const SizedBox(height: 14),
            Reveal(
              tl: tl,
              start: 120,
              len: 260,
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: '${IntroData.monthsAbove65}', style: numberStyle(big)),
                    TextSpan(
                      text: '  / ${IntroData.qualifiedMonths}',
                      style: numberStyle(20, color: IntroColors.secondary, weight: FontWeight.w500),
                    ),
                    TextSpan(
                      text: context.l10n.recordMonthsUnit,
                      style: const TextStyle(fontSize: 18, color: IntroColors.secondary),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),
            Reveal(
              tl: tl,
              start: 160,
              child: Text(context.l10n.introP3Caption, style: _caption),
            ),
            const SizedBox(height: 18),
            _chartSlot(
              max: 230,
              child: Semantics(
                label: context.l10n.introP3Semantics(IntroData.qualifiedMonths, IntroData.monthsAbove65),
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: AnimatedBuilder(
                        animation: tl.controller,
                        builder: (_, _) => CustomPaint(
                          painter: LollipopPainter(
                            months: IntroData.monthly,
                            minSample: IntroData.minMonthSample,
                            line: tl.seg(200, 300, IntroMotion.std),
                            stems: [for (var i = 0; i < IntroData.monthly.length; i++) tl.seg(380 + i * 28.0, 260)],
                          ),
                        ),
                      ),
                    ),
                    Positioned.fill(child: _LollipopLabels(tl: tl)),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),
            Reveal(
              tl: tl,
              start: 650,
              child: Text(context.l10n.introP3Thin(thin), style: _caption.copyWith(fontSize: 11.5)),
            ),
            const SizedBox(height: 14),
            Reveal(
              tl: tl,
              start: 680,
              len: 260,
              // 두 카드 높이를 맞춘다(영어에서 한쪽 설명이 두 줄이 돼도 나란히).
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final (i, (y, n, h)) in IntroData.years.indexed) ...[
                      if (i > 0) const SizedBox(width: 10),
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: IntroColors.line),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${context.l10n.introYear(y)} ${(h / n * 100).toStringAsFixed(1)}%',
                                style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: IntroColors.text),
                              ),
                              const SizedBox(height: 2),
                              Text(i == 1 ? context.l10n.introYearUntil(n, context.isKorean ? '12/6' : 'Dec 6') : context.l10n.commonMatchCount(n), style: _caption),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: 4),
          ],
        ),
      ],
    );
  }
}

/// 롤리팝 눈금 글자(위젯이라 글씨 배율을 따른다). 기준선과 함께 나타난다.
class _LollipopLabels extends StatelessWidget {
  const _LollipopLabels({required this.tl});
  final Timeline tl;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      final h = c.maxHeight - LollipopPainter.bottomPad;
      if (h <= 0) return const SizedBox.shrink();
      Widget tick(double r) => Positioned(
        left: 0,
        top: LollipopPainter.yOf(r, h) - 7,
        child: Text(
          '${(r * 100).round()}',
          style: numberStyle(10.5, color: r == 0.65 ? IntroColors.secondary : IntroColors.muted, weight: FontWeight.w500),
        ),
      );
      final axis = numberStyle(10.5, color: IntroColors.muted, weight: FontWeight.w500);
      return AnimatedBuilder(
        animation: tl.controller,
        builder: (_, child) => Opacity(opacity: tl.seg(200, 300), child: child),
        child: Stack(
          children: [
            tick(0.5),
            tick(0.65),
            tick(0.8),
            Positioned(
              left: LollipopPainter.padL,
              bottom: 0,
              child: Text(IntroData.monthly.first.$1, style: axis),
            ),
            Positioned(right: 0, bottom: 0, child: Text(IntroData.monthly.last.$1, style: axis)),
          ],
        ),
      );
    },
  );
}

// ── 4. 멤버십 ──

class _MembershipPage extends StatelessWidget {
  const _MembershipPage(this.tl);
  final Timeline tl;

  @override
  Widget build(BuildContext context) {
    final tail = IntroData.strongSequence.substring(IntroData.strongSequence.length - 44);
    final tailHits = tail.split('').where((c) => c == '1').length;
    final l = context.l10n;
    final benefits = [l.introBenefit1, l.introBenefit2, l.introBenefit3, l.introBenefit4];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ..._heading(context, tl, l.introP4Over, l.introP4Title),
        const SizedBox(height: 16),
        SizedBox(
          height: 16,
          child: AnimatedBuilder(
            animation: tl.controller,
            builder: (_, _) => CustomPaint(
              size: Size.infinite,
              painter: PickDotGridPainter(
                sequence: tail,
                rows: 1,
                scan: tl.seg(120, 360, Curves.linear),
                lineAlpha: 1 - tl.seg(480, 120, Curves.easeOut),
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Reveal(
          tl: tl,
          start: 200,
          child: Text(l.introP4Recent(tail.length, tailHits, IntroData.strongN, '${(IntroData.strongRate * 100).toStringAsFixed(1)}%'), style: _caption.copyWith(color: IntroColors.secondary)),
        ),
        const SizedBox(height: 18),
        for (final (i, b) in benefits.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 11),
            child: Reveal(
              tl: tl,
              start: 260 + i * 50.0,
              child: Row(
                children: [
                  const Icon(Icons.check_circle, size: 18, color: IntroColors.secondary),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(b, style: const TextStyle(fontSize: 15, color: IntroColors.text)),
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 8),
        // 가격: 글로우 대신 테두리가 0.25 → 0.5로 밝아진다(할인 스포트라이트처럼 보이지 않게).
        Reveal(
          tl: tl,
          start: 520,
          len: 280,
          child: AnimatedBuilder(
            animation: tl.controller,
            builder: (_, child) => Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: IntroColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: IntroColors.accent.withValues(alpha: 0.25 + 0.25 * tl.seg(600, 400))),
              ),
              child: child,
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l.introPlanName,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: IntroColors.text),
                      ),
                      const SizedBox(height: 2),
                      Text(l.introPlanTerms, style: _caption),
                    ],
                  ),
                ),
                Text('₩55,000', style: numberStyle(24)),
                Text(l.introPerMonth, style: const TextStyle(fontSize: 12.5, color: IntroColors.secondary)),
              ],
            ),
          ),
        ),
        const Spacer(),
        const SizedBox(height: 18),
        Reveal(
          tl: tl,
          start: 700,
          child: Text(
            l.introLegal,
            style: const TextStyle(fontSize: 11, height: 1.5, color: IntroColors.muted),
          ),
        ),
        const SizedBox(height: 8),
      ],
    );
  }
}

// ── 위·아래 고정 바 ──

/// 진행 점은 스크롤 위치에 직접 묶여 손가락을 따라 늘고 준다. 건너뛰기 ↔ 닫기는 160ms 교차 페이드.
class _TopBar extends StatelessWidget {
  const _TopBar({
    required this.controller,
    required this.count,
    required this.last,
    required this.reduced,
    required this.onSkip,
    required this.onClose,
    this.onLogin,
  });

  final PageController controller;
  final int count;
  final bool last;
  final bool reduced;
  final VoidCallback onSkip;
  final VoidCallback onClose;
  final VoidCallback? onLogin;

  @override
  Widget build(BuildContext context) {
    const link = TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: IntroColors.secondary);
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 6, 12, 0),
      child: SizedBox(
        height: 48,
        child: Row(
          children: [
            if (count > 1)
              Semantics(
                label: context.l10n.introProgress,
                child: AnimatedBuilder(
                  animation: controller,
                  builder: (_, _) {
                    final page = controller.hasClients && controller.position.haveDimensions ? (controller.page ?? 0) : 0.0;
                    return Row(
                      children: [
                        for (var i = 0; i < count; i++)
                          Container(
                            margin: const EdgeInsets.only(right: 6),
                            width: 6 + 16 * (1 - (page - i).abs()).clamp(0.0, 1.0),
                            height: 4,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(2),
                              color: Color.lerp(IntroColors.line, IntroColors.accent, (page - i + 1).clamp(0.0, 1.0)),
                            ),
                          ),
                      ],
                    );
                  },
                ),
              ),
            const Spacer(),
            AnimatedSwitcher(
              duration: Duration(milliseconds: reduced ? 0 : 160),
              child: last
                  ? Row(
                      key: const ValueKey('close'),
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (onLogin != null)
                          TextButton(
                            onPressed: onLogin,
                            child: Text(context.l10n.introLogin, style: link),
                          ),
                        IconButton(
                          tooltip: context.l10n.commonClose,
                          onPressed: onClose,
                          icon: const Icon(Icons.close, color: IntroColors.secondary, size: 22),
                        ),
                      ],
                    )
                  : TextButton(
                      key: const ValueKey('skip'),
                      onPressed: onSkip,
                      child: Text(context.l10n.introSkip, style: link),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 주 버튼은 그대로 두고 글자만 바꾼다. 보조 버튼·안내는 아래에서 펼쳐진다(AnimatedSize).
class _BottomBar extends StatelessWidget {
  const _BottomBar({required this.last, required this.reduced, required this.onNext, required this.onSubscribe, required this.onRecord});

  final bool last;
  final bool reduced;
  final VoidCallback onNext;
  final VoidCallback onSubscribe;
  final VoidCallback onRecord;

  @override
  Widget build(BuildContext context) {
    final fast = reduced ? Duration.zero : const Duration(milliseconds: 140);
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 12),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          PressScale(
            child: FilledButton(
              style: introPrimaryStyle(),
              onPressed: last ? onSubscribe : onNext,
              child: AnimatedSwitcher(
                duration: fast,
                reverseDuration: reduced ? Duration.zero : const Duration(milliseconds: 80),
                transitionBuilder: (c, a) => FadeTransition(
                  opacity: a,
                  child: SlideTransition(
                    position: Tween(begin: const Offset(0, 0.25), end: Offset.zero).animate(a),
                    child: c,
                  ),
                ),
                child: Text(last ? context.l10n.introStart('₩55,000') : context.l10n.introNext, key: ValueKey(last)),
              ),
            ),
          ),
          AnimatedSize(
            duration: reduced ? Duration.zero : const Duration(milliseconds: 240),
            curve: IntroMotion.std,
            alignment: Alignment.topCenter,
            child: AnimatedSwitcher(
              duration: reduced ? Duration.zero : const Duration(milliseconds: 160),
              layoutBuilder: (current, previous) => Stack(alignment: Alignment.topCenter, children: [...previous, ?current]),
              child: last
                  ? Column(
                      key: const ValueKey('pay'),
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const SizedBox(height: 8),
                        PressScale(
                          child: OutlinedButton(style: introSecondaryStyle(), onPressed: onRecord, child: Text(context.l10n.commonSeeRecordFirst)),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          context.l10n.introAutoRenew,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 11.5, color: IntroColors.secondary),
                        ),
                      ],
                    )
                  : Padding(
                      key: const ValueKey('src'),
                      padding: const EdgeInsets.only(top: 10),
                      child: Text(
                        context.l10n.introSource(IntroData.period),
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 11, height: 1.4, color: IntroColors.muted),
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
