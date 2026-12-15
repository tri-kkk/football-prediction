import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'motion.dart';

double _ease(double t) => IntroMotion.emph.transform(t.clamp(0.0, 1.0));

final Paint _hitPaint = Paint();
final Paint _ringPaint = Paint()
  ..style = PaintingStyle.stroke
  ..strokeWidth = 1.2;
final Paint _linePaint = Paint();
final Paint _gradPaint = Paint();

/// 판독선(인트로·성적표 공통): 1px 선(α0.6) + 진행 반대쪽으로 16px 옅은 잔상. 1·2·4장이 같은 문법을 쓴다.
void drawScanLine(Canvas canvas, {required bool vertical, required double at, required double length, required double alpha}) {
  if (alpha <= 0) return;
  final trail = vertical ? Rect.fromLTWH(at - 16, 0, 16, length) : Rect.fromLTWH(0, at - 16, length, 16);
  _gradPaint.shader = LinearGradient(
    begin: vertical ? Alignment.centerLeft : Alignment.topCenter,
    end: vertical ? Alignment.centerRight : Alignment.bottomCenter,
    colors: [
      IntroColors.accent.withValues(alpha: 0),
      IntroColors.accent.withValues(alpha: 0.10 * alpha),
    ],
  ).createShader(trail);
  canvas.drawRect(trail, _gradPaint);
  _linePaint
    ..color = IntroColors.accent.withValues(alpha: 0.6 * alpha)
    ..strokeWidth = 1;
  canvas.drawLine(vertical ? Offset(at, 0) : Offset(0, at), vertical ? Offset(at, length) : Offset(length, at), _linePaint);
}

/// 배경 격자(24pt, 흰색 5%). 한 번만 그리고, 시차는 바깥에서 Transform 으로 옮긴다.
class GridBackgroundPainter extends CustomPainter {
  const GridBackgroundPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const step = 24.0;
    final p = Paint()
      ..color = const Color(0x0DFFFFFF)
      ..strokeWidth = 0.5;
    for (var x = 0.0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), p);
    }
    for (var y = step; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), p);
    }
  }

  @override
  bool shouldRepaint(GridBackgroundPainter old) => false;
}

/// 픽 도트: 결과 순서(시간순)를 열 단위로 판독선이 왼쪽→오른쪽으로 읽어 낸다.
/// scan 0→1 동안 선이 지나가고, 지나간 열의 점이 180ms 정도에 걸쳐 0.8→1배로 자리 잡는다. 적중 = 채운 점, 실패 = 빈 원.
class PickDotGridPainter extends CustomPainter {
  PickDotGridPainter({required this.sequence, required this.rows, required this.scan, required this.lineAlpha});

  final String sequence;
  final int rows;
  final double scan;
  final double lineAlpha;

  @override
  void paint(Canvas canvas, Size size) {
    final cols = (sequence.length / rows).ceil();
    final sx = size.width / cols, sy = size.height / rows;
    final r = math.min(sx, sy) * 0.27;
    final x = scan * size.width;
    const settle = 5.0; // 점이 자리 잡는 데 걸리는 열 수(약 180ms)
    for (var i = 0; i < sequence.length; i++) {
      final c = i ~/ rows, row = i % rows;
      if (sequence.codeUnitAt(i) == 32) continue; // 빈칸 = 자리만 차지(점 간격 고정용)
      final t = _ease((x / sx - c) / settle);
      if (t <= 0) continue;
      final center = Offset(c * sx + sx / 2, row * sy + sy / 2);
      final rr = r * (0.8 + 0.2 * t);
      if (sequence.codeUnitAt(i) == 49) {
        canvas.drawCircle(center, rr, _hitPaint..color = IntroColors.accent.withValues(alpha: t));
      } else {
        canvas.drawCircle(center, rr - 0.6, _ringPaint..color = IntroColors.muted.withValues(alpha: 0.9 * t));
      }
    }
    if (scan < 1 || lineAlpha > 0) drawScanLine(canvas, vertical: true, at: x.clamp(0, size.width), length: size.height, alpha: lineAlpha);
  }

  @override
  bool shouldRepaint(PickDotGridPainter old) =>
      old.scan != scan || old.lineAlpha != lineAlpha || old.sequence != sequence || old.rows != rows;
}

/// 선별 그리드: 100칸이 깔린 뒤(base) 판독선이 위→아래로 지나가며 고른 9칸만 채우고, 나머지 91칸은 가라앉는다.
class SelectionGridPainter extends CustomPainter {
  SelectionGridPainter({required this.picked, required this.base, required this.scan, required this.lineAlpha});

  final Set<int> picked;
  final double base;
  final double scan;
  final double lineAlpha;

  @override
  void paint(Canvas canvas, Size size) {
    const cols = 10, rows = 10;
    final sx = size.width / cols, sy = size.height / rows;
    final d = math.min(sx, sy) * 0.66;
    final y = scan * size.height;
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final fill = Paint();
    for (var i = 0; i < 100; i++) {
      final cy = (i ~/ cols) * sy + sy / 2;
      final rect = RRect.fromRectAndRadius(
        Rect.fromCenter(center: Offset((i % cols) * sx + sx / 2, cy), width: d, height: d),
        const Radius.circular(4),
      );
      final passed = _ease((y - cy) / (sy * 1.6)); // 선이 지나간 뒤 약 160ms
      if (picked.contains(i)) {
        canvas.drawRRect(rect, stroke..color = Color.fromRGBO(255, 255, 255, 0.13 * base));
        if (passed > 0) {
          final k = 0.85 + 0.15 * passed;
          canvas.drawRRect(
            RRect.fromRectAndRadius(Rect.fromCenter(center: rect.center, width: d * k, height: d * k), const Radius.circular(4)),
            fill..color = IntroColors.accent.withValues(alpha: passed),
          );
        }
      } else {
        canvas.drawRRect(rect, stroke..color = Color.fromRGBO(255, 255, 255, (0.13 - 0.07 * passed) * base));
      }
    }
    if (scan > 0 && (scan < 1 || lineAlpha > 0)) {
      drawScanLine(canvas, vertical: false, at: y.clamp(0, size.height), length: size.width, alpha: lineAlpha);
    }
  }

  @override
  bool shouldRepaint(SelectionGridPainter old) => old.base != base || old.scan != scan || old.lineAlpha != lineAlpha;
}

/// 월별 롤리팝: 65% 기준선(line)이 먼저 그어지고, 각 달 막대가 선에서 제자리로 자란다(stems[i]).
/// 표본이 적은 달은 바닥에 작은 점으로 남긴다(숨기지 않음). 눈금 글자는 위젯(Text)으로 따로 그린다.
class LollipopPainter extends CustomPainter {
  LollipopPainter({required this.months, required this.minSample, required this.line, required this.stems});

  final List<(String, int, int)> months;
  final int minSample;
  final double line;
  final List<double> stems;

  static const lo = 0.40, hi = 0.90, padL = 28.0, bottomPad = 18.0;

  static double yOf(double r, double h) => h - (r - lo) / (hi - lo) * h;

  @override
  void paint(Canvas canvas, Size size) {
    final h = size.height - bottomPad;
    if (h <= 0) return;
    for (final tk in const [0.5, 0.65, 0.8]) {
      final isRef = tk == 0.65;
      final w = (size.width - padL) * (isRef ? line : 1);
      canvas.drawLine(
        Offset(padL, yOf(tk, h)),
        Offset(padL + w, yOf(tk, h)),
        _linePaint
          ..color = isRef ? IntroColors.secondary.withValues(alpha: 0.75) : const Color(0x1AFFFFFF)
          ..strokeWidth = isRef ? 1 : 0.5,
      );
    }
    final step = (size.width - padL - 8) / (months.length - 1);
    final base = yOf(0.65, h);
    for (var i = 0; i < months.length; i++) {
      final (_, n, hits) = months[i];
      final t = i < stems.length ? stems[i] : 1.0;
      if (t <= 0) continue;
      final cx = padL + 4 + i * step;
      if (n < minSample) {
        canvas.drawRect(
          Rect.fromCenter(center: Offset(cx, h - 2), width: 4, height: 4),
          _hitPaint..color = IntroColors.muted.withValues(alpha: 0.6 * t),
        );
        continue;
      }
      final r = hits / n;
      final ok = r >= 0.65;
      final tip = base + (yOf(r, h) - base) * t;
      canvas.drawLine(
        Offset(cx, base),
        Offset(cx, tip),
        _linePaint
          ..color = (ok ? IntroColors.accent : IntroColors.muted).withValues(alpha: t)
          ..strokeWidth = 1.5,
      );
      if (ok) {
        canvas.drawCircle(Offset(cx, tip), 4, _hitPaint..color = IntroColors.accent.withValues(alpha: t));
      } else {
        canvas.drawCircle(Offset(cx, tip), 4, _hitPaint..color = IntroColors.bg);
        canvas.drawCircle(Offset(cx, tip), 4, _ringPaint..color = IntroColors.muted.withValues(alpha: t));
      }
    }
  }

  @override
  bool shouldRepaint(LollipopPainter old) => old.line != line || !listEquals(old.stems, stems);
}

bool listEquals(List<double> a, List<double> b) {
  if (a.length != b.length) return false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}
