import 'dart:math' as math;

import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../l10n/l10n.dart';
import '../../../intro/presentation/widgets/charts.dart';
import '../../../intro/presentation/widgets/motion.dart';
import '../../domain/track_record.dart';

// 성적표 전용 차트. 인트로와 같은 문법: 판독선이 지나가며 값을 "읽어 내고", 값 글자는 그 뒤에 나타난다.

final _n = NumberFormat('#,###');

typedef GapRow = (String label, int n, double rate, Color color);

/// 선택의 차이: 0→100% 판독선 하나가 두 막대를 동시에 채운다. 낮은 쪽이 먼저 멈추고, 높은 쪽은 더 간다.
class GapBars extends StatelessWidget {
  const GapBars({super.key, required this.tl, required this.scanStart, required this.scanLen, required this.rows, required this.delta});

  final Timeline tl;
  final double scanStart;
  final double scanLen;
  final List<GapRow> rows;
  final double delta;

  @override
  Widget build(BuildContext context) {
    final end = scanStart + scanLen;
    return Semantics(
      label: [for (final (l, n, r, _) in rows) context.l10n.chartGapRowSemantics(l, (r * 100).toStringAsFixed(1), n)].join('. '),
      excludeSemantics: true,
      child: Stack(
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, (label, n, rate, color)) in rows.indexed) ...[
                if (i > 0) const SizedBox(height: 16),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    // 이름이 길면 이름만 줄이고 경기 수는 끝까지 보인다(영어 문구가 더 길다).
                    Expanded(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          Flexible(
                            child: Text(
                              label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 13, color: IntroColors.secondary),
                            ),
                          ),
                          Text(
                            '  ${context.l10n.commonMatchCountFormatted(_n.format(n))}',
                            maxLines: 1,
                            softWrap: false,
                            style: numberStyle(11.5, color: IntroColors.muted, weight: FontWeight.w500),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    if (i == rows.length - 1 && delta > 0)
                      Reveal(
                        tl: tl,
                        start: end + 10,
                        len: 200,
                        dy: 4,
                        child: Container(
                          margin: const EdgeInsets.only(right: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                          decoration: BoxDecoration(color: const Color(0x244C9DFF), borderRadius: BorderRadius.circular(6)),
                          child: Text('+${(delta * 100).toStringAsFixed(1)}%p', style: numberStyle(12, color: IntroColors.accent)),
                        ),
                      ),
                    Reveal(
                      tl: tl,
                      start: scanStart + rate * scanLen,
                      len: 120,
                      dy: 0,
                      child: Text(
                        '${(rate * 100).toStringAsFixed(1)}%',
                        style: numberStyle(
                          i == rows.length - 1 ? 20 : 16,
                          color: i == rows.length - 1 ? IntroColors.text : IntroColors.secondary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 7),
                ClipRRect(
                  borderRadius: BorderRadius.circular(5),
                  child: SizedBox(
                    height: i == rows.length - 1 ? 12 : 8,
                    child: Stack(
                      children: [
                        const Positioned.fill(child: ColoredBox(color: Color(0x12FFFFFF))),
                        AnimatedBuilder(
                          animation: tl.controller,
                          builder: (_, _) => FractionallySizedBox(
                            alignment: Alignment.centerLeft,
                            heightFactor: 1,
                            widthFactor: math.min(tl.seg(scanStart, scanLen, Curves.linear), rate),
                            child: ColoredBox(color: color),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
          Positioned.fill(
            child: IgnorePointer(
              child: AnimatedBuilder(
                animation: tl.controller,
                builder: (_, _) => CustomPaint(
                  painter: _ScanPainter(scan: tl.seg(scanStart, scanLen, Curves.linear), alpha: 1 - tl.seg(end, 120, Curves.easeOut)),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ScanPainter extends CustomPainter {
  _ScanPainter({required this.scan, required this.alpha});
  final double scan;
  final double alpha;

  @override
  void paint(Canvas canvas, Size size) {
    if (scan <= 0 || alpha <= 0) return;
    drawScanLine(canvas, vertical: true, at: scan * size.width, length: size.height, alpha: alpha);
  }

  @override
  bool shouldRepaint(_ScanPainter old) => old.scan != scan || old.alpha != alpha;
}

/// 주간 비율 고리
class RingPainter extends CustomPainter {
  RingPainter({required this.value});
  final double value;

  @override
  void paint(Canvas canvas, Size size) {
    final r = math.min(size.width, size.height) / 2 - 3;
    final c = size.center(Offset.zero);
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(c, r, p..color = const Color(0x1AFFFFFF));
    if (value > 0) {
      canvas.drawArc(Rect.fromCircle(center: c, radius: r), -math.pi / 2, 2 * math.pi * value, false, p..color = IntroColors.accent);
    }
  }

  @override
  bool shouldRepaint(RingPainter old) => old.value != value;
}

/// 확률 보정 축: 50~90%
abstract final class CalibScale {
  static const lo = 0.5, hi = 0.9;
  static const labelW = 62.0, valueW = 58.0, nW = 50.0;
  static double x(double r, double w) => ((r - lo) / (hi - lo)).clamp(0.0, 1.0) * w;

  /// "65~72%" → (0.65, 0.72), "80% 이상" → (0.80, 0.90)
  static (double, double) range(String label) {
    final ns = RegExp(r'\d+').allMatches(label).map((m) => int.parse(m.group(0)!) / 100).toList();
    if (ns.isEmpty) return (lo, hi);
    return (ns.first, ns.length > 1 ? ns[1] : hi);
  }
}

/// 모델이 본 확률 구간(옅은 칸)과 실제 적중률(점). 점이 구간 아래끝에서 실제 값까지 미끄러진다.
class CalibRow extends StatelessWidget {
  const CalibRow({super.key, required this.tl, required this.start, required this.band});
  final Timeline tl;
  final double start;
  final Band band;

  @override
  Widget build(BuildContext context) {
    final (lo, hi) = CalibScale.range(band.label);
    return Semantics(
      label: context.l10n.chartCalibSemantics(band.label, (band.rate * 100).toStringAsFixed(1), band.n),
      excludeSemantics: true,
      child: Row(
        children: [
          SizedBox(
            width: CalibScale.labelW,
            child: Text(
              band.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12.5, color: IntroColors.secondary),
            ),
          ),
          Expanded(
            child: SizedBox(
              height: 22,
              child: AnimatedBuilder(
                animation: tl.controller,
                builder: (_, _) => CustomPaint(
                  painter: _CalibPainter(
                    lo: lo,
                    hi: hi,
                    actual: band.rate,
                    band: tl.seg(start, 300, Curves.easeOut),
                    dot: tl.seg(start + 150, 500),
                  ),
                ),
              ),
            ),
          ),
          SizedBox(
            width: CalibScale.valueW,
            child: Reveal(
              tl: tl,
              start: start + 560,
              len: 120,
              dy: 0,
              child: Text('${(band.rate * 100).toStringAsFixed(1)}%', textAlign: TextAlign.right, style: numberStyle(15)),
            ),
          ),
          SizedBox(
            width: CalibScale.nW,
            child: Text(
              context.l10n.commonMatchCount(band.n),
              textAlign: TextAlign.right,
              maxLines: 1,
              style: const TextStyle(fontSize: 11, color: IntroColors.muted),
            ),
          ),
        ],
      ),
    );
  }
}

class _CalibPainter extends CustomPainter {
  _CalibPainter({required this.lo, required this.hi, required this.actual, required this.band, required this.dot});
  final double lo, hi, actual, band, dot;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, cy = size.height / 2;
    final p = Paint();
    canvas.drawLine(
      Offset(0, cy),
      Offset(w, cy),
      p
        ..color = const Color(0x1FFFFFFF)
        ..strokeWidth = 1,
    );
    final x0 = CalibScale.x(lo, w), x1 = CalibScale.x(hi, w);
    canvas.drawRRect(
      RRect.fromRectAndRadius(Rect.fromLTRB(x0, cy - 7, x1, cy + 7), const Radius.circular(4)),
      p..color = IntroColors.accent.withValues(alpha: 0.16 * band),
    );
    if (dot <= 0) return;
    final x = x0 + (CalibScale.x(actual, w) - x0) * dot;
    canvas.drawCircle(Offset(x, cy), 5, p..color = IntroColors.accent.withValues(alpha: dot.clamp(0.0, 1.0)));
  }

  @override
  bool shouldRepaint(_CalibPainter old) => old.band != band || old.dot != dot;
}

class CalibAxis extends StatelessWidget {
  const CalibAxis({super.key});

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const SizedBox(width: CalibScale.labelW),
      Expanded(
        child: SizedBox(
          height: 14,
          child: LayoutBuilder(
            builder: (_, c) => Stack(
              clipBehavior: Clip.none,
              children: [
                for (final t in const [0.5, 0.6, 0.7, 0.8, 0.9])
                  Positioned(
                    left: CalibScale.x(t, c.maxWidth) - 8,
                    width: 16,
                    child: Text(
                      '${(t * 100).round()}',
                      textAlign: TextAlign.center,
                      style: numberStyle(10, color: IntroColors.muted, weight: FontWeight.w500),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
      const SizedBox(width: CalibScale.valueW + CalibScale.nW),
    ],
  );
}

/// 롤리팝 눈금 글자(위젯이라 글씨 배율을 따른다). 기준선과 함께 나타난다.
class LollipopLabels extends StatelessWidget {
  const LollipopLabels({super.key, required this.tl, required this.first, required this.last});
  final Timeline tl;
  final String first;
  final String last;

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
        builder: (_, child) => Opacity(opacity: tl.seg(150, 300), child: child),
        child: Stack(
          children: [
            tick(0.5),
            tick(0.65),
            tick(0.8),
            Positioned(
              left: LollipopPainter.padL,
              bottom: 0,
              child: Text(first, style: axis),
            ),
            Positioned(right: 0, bottom: 0, child: Text(last, style: axis)),
          ],
        ),
      );
    },
  );
}
