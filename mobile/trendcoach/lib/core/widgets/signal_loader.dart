import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../features/intro/presentation/widgets/charts.dart';
import '../../features/intro/presentation/widgets/motion.dart';

/// 로딩 연출: 판독선이 기록 점들을 한 줄씩 "읽어 내고", 아래 문구가 단계별로 바뀐다.
/// 인트로·성적표와 같은 문법(판독선 + 채운 점 = 적중, 빈 고리 = 실패). 맥동·반짝임은 쓰지 않는다.
///
/// - 짧은 로딩(데이터가 이미 있거나 0.2초 안에 오는 경우)에는 깜빡이지 않도록 0.2초 뒤에 나타난다(자리는 처음부터 잡아 둔다).
/// - 모션 줄이기면 선 없이 정지 화면 + 첫 문구.
class SignalLoader extends StatefulWidget {
  const SignalLoader({super.key, required this.lines, this.appearDelay = const Duration(milliseconds: 200)});

  /// 단계별 문구. 1.6초마다 다음 문구로, 마지막 문구에서 멈춘다.
  final List<String> lines;
  final Duration appearDelay;

  static const cols = 11;
  static const rows = 4;
  static const passMs = 1500.0; // 판독선 한 번 지나가는 시간
  static const restMs = 300.0; // 다음 줄 읽기 전 쉼
  static const lineStepMs = 1600;

  @override
  State<SignalLoader> createState() => _SignalLoaderState();
}

class _SignalLoaderState extends State<SignalLoader> with TickerProviderStateMixin {
  late final AnimationController _scan = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: (SignalLoader.passMs + SignalLoader.restMs).round()),
  );
  late final AnimationController _appear = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 320),
  );
  int _pass = 0;
  int _line = 0;
  Timer? _appearTimer;
  Timer? _lineTimer;

  @override
  void initState() {
    super.initState();
    _scan.addStatusListener((s) {
      if (s == AnimationStatus.completed && mounted) {
        setState(() => _pass++);
        _scan.forward(from: 0);
      }
    });
    _appearTimer = Timer(widget.appearDelay, _start);
  }

  void _start() {
    if (!mounted) return;
    if (IntroMotion.reduced(context)) {
      _appear.value = 1;
      setState(() {});
      return;
    }
    _appear.forward();
    _scan.forward(from: 0);
    _tickLine();
  }

  void _tickLine() {
    if (_line >= widget.lines.length - 1) return;
    _lineTimer = Timer(const Duration(milliseconds: SignalLoader.lineStepMs), () {
      if (!mounted) return;
      setState(() => _line++);
      _tickLine();
    });
  }

  @override
  void dispose() {
    _appearTimer?.cancel();
    _lineTimer?.cancel();
    _scan.dispose();
    _appear.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = IntroMotion.reduced(context);
    final text = widget.lines.isEmpty ? '' : widget.lines[math.min(_line, widget.lines.length - 1)];
    const gap = 14.0;
    const w = (SignalLoader.cols - 1) * gap + 12;
    const h = (SignalLoader.rows - 1) * gap + 12;
    return Center(
      child: FadeTransition(
        opacity: CurvedAnimation(parent: _appear, curve: IntroMotion.std),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ExcludeSemantics(
              child: RepaintBoundary(
                child: SizedBox(
                  width: w,
                  height: h,
                  child: AnimatedBuilder(
                    animation: _scan,
                    builder: (_, _) => CustomPaint(
                      painter: _ReadPainter(
                        pass: _pass,
                        ms: reduced ? SignalLoader.passMs : _scan.value * (SignalLoader.passMs + SignalLoader.restMs),
                        showLine: !reduced,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 20),
            Semantics(
              liveRegion: true,
              child: AnimatedSwitcher(
                duration: reduced ? Duration.zero : const Duration(milliseconds: 360),
                switchInCurve: IntroMotion.emph,
                switchOutCurve: IntroMotion.std,
                transitionBuilder: (child, a) => FadeTransition(
                  opacity: a,
                  child: SlideTransition(
                    // 8px 페이드업(글자 높이 약 20px 기준 0.4)
                    position: Tween(begin: const Offset(0, 0.4), end: Offset.zero).animate(a),
                    child: child,
                  ),
                ),
                child: Text(
                  text,
                  key: ValueKey(_line),
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  style: const TextStyle(color: IntroColors.secondary, fontSize: 13, height: 1.4, letterSpacing: 0.1),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 점 격자(11×4). 판독선이 왼쪽→오른쪽으로 지나가면 지나간 열이 "읽혀" 적중은 채운 점, 실패는 고리로 자리 잡는다.
/// 줄(pass)마다 다른 결과 배열을 읽는다. 다음 줄을 읽기 직전에 이전 결과가 옅어진다.
class _ReadPainter extends CustomPainter {
  _ReadPainter({required this.pass, required this.ms, required this.showLine});

  final int pass;
  final double ms;
  final bool showLine;

  static final Paint _fill = Paint();
  static final Paint _ring = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = 1.1;

  /// 결정적 의사난수: 약 72%가 적중(성적표 톤과 비슷하게), 줄마다 배열이 바뀐다.
  static bool _hit(int pass, int i) {
    var x = (pass * 7919 + i * 104729) & 0x7fffffff;
    x = (x ^ (x >> 13)) * 1274126177 & 0x7fffffff;
    return x % 100 < 72;
  }

  @override
  void paint(Canvas canvas, Size size) {
    const gap = 14.0;
    const r = 3.0;
    final scanT = IntroMotion.std.transform((ms / SignalLoader.passMs).clamp(0.0, 1.0));
    final lineX = -8 + scanT * (size.width + 16);
    // 쉼 구간 끝 무렵 읽은 결과가 옅어져 다음 줄을 맞을 준비를 한다.
    final fadeOut = ((ms - SignalLoader.passMs) / SignalLoader.restMs).clamp(0.0, 1.0);

    for (var c = 0; c < SignalLoader.cols; c++) {
      final x = 6 + c * gap;
      // 선이 이 열을 지난 뒤 0→1(약 22px 동안 자리 잡기)
      final read = Curves.easeOut.transform(((lineX - x) / 22).clamp(0.0, 1.0)) * (1 - fadeOut);
      for (var row = 0; row < SignalLoader.rows; row++) {
        final y = 6 + row * gap;
        final o = Offset(x, y);
        final hit = _hit(pass, c * SignalLoader.rows + row);
        // 읽기 전: 옅은 고리
        _ring.color = IntroColors.text.withValues(alpha: 0.14 * (1 - read));
        canvas.drawCircle(o, r, _ring);
        if (read <= 0) continue;
        final rr = r * (0.8 + 0.2 * read);
        if (hit) {
          _fill.color = IntroColors.accent.withValues(alpha: 0.9 * read);
          canvas.drawCircle(o, rr, _fill);
        } else {
          _ring.color = IntroColors.muted.withValues(alpha: 0.55 * read);
          canvas.drawCircle(o, rr, _ring);
        }
      }
    }
    if (showLine && ms <= SignalLoader.passMs) {
      final a = math.min(1.0, math.min(scanT * 6, (1 - scanT) * 6));
      drawScanLine(canvas, vertical: true, at: lineX, length: size.height, alpha: a);
    }
  }

  @override
  bool shouldRepaint(_ReadPainter old) => old.ms != ms || old.pass != pass || old.showLine != showLine;
}
