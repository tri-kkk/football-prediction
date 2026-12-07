import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// 인트로 디자인 토큰 — Figma "Signal Glass"(다크) 기준.
abstract final class IntroColors {
  static const bg = Color(0xFF070B14);
  static const accent = Color(0xFF4C9DFF);
  static const text = Color(0xFFEAF0FA);
  static const secondary = Color(0xFFB4C0D4);
  static const muted = Color(0xFF9AA6BD); // 작은 글씨 대비 4.5:1 이상
  static const line = Color(0x1FFFFFFF); // 흰색 12%
  static const surface = Color(0x12FFFFFF); // 흰색 7%
}

/// 모션 규칙: "기록을 읽어 낸다". 맥동·반짝임·컨페티·슬롯식 숫자 롤링·효과음·자동 넘김은 쓰지 않는다.
abstract final class IntroMotion {
  /// 강조 감속(Material 3 emphasized decelerate)
  static const emph = Cubic(0.05, 0.7, 0.1, 1);

  /// 전환·선 긋기용(Material 3 emphasized standard)
  static const std = Cubic(0.2, 0, 0, 1);

  static const pageTurn = Duration(milliseconds: 340);

  /// 모션 줄이기 또는 스크린리더 사용 중
  static bool reduced(BuildContext context) =>
      (MediaQuery.maybeDisableAnimationsOf(context) ?? false) || (MediaQuery.maybeAccessibleNavigationOf(context) ?? false);

  /// 휴대폰에서만 햅틱(웹·데스크톱은 플러그인이 없을 수 있음)
  static void haptic(Future<void> Function() fn) {
    if (kIsWeb) return;
    if (defaultTargetPlatform == TargetPlatform.iOS || defaultTargetPlatform == TargetPlatform.android) fn();
  }
}

/// 한 장의 연출 타임라인. 시간은 ms로 적고, 컨트롤러 값(0~1)에서 구간 진행률을 계산한다.
/// CurvedAnimation 을 만들지 않으므로 리스너가 쌓이지 않는다.
class Timeline {
  const Timeline(this.controller, this.totalMs);
  final AnimationController controller;
  final double totalMs;

  double get ms => controller.value * totalMs;

  /// [start, start+len] 구간 진행률(곡선 적용)
  double seg(double start, double len, [Curve curve = IntroMotion.emph]) {
    assert(start + len <= totalMs + 1, '구간($start+$len)이 장 길이(${totalMs}ms)를 넘으면 끝까지 안 그려진다');
    final t = ((ms - start) / len).clamp(0.0, 1.0);
    return curve.transform(t);
  }
}

/// 숫자 스타일: Inter 600, 고정폭 숫자.
TextStyle numberStyle(double size, {Color color = IntroColors.text, FontWeight weight = FontWeight.w600}) => TextStyle(
  fontFamily: 'Inter',
  fontSize: size,
  fontWeight: weight,
  color: color,
  height: 1,
  letterSpacing: size >= 40 ? -size * 0.03 : -0.2,
  fontFeatures: const [FontFeature.tabularFigures()],
);

/// 8px 아래 → 제자리 + 페이드. 투명할 때도 스크린리더에는 읽힌다.
class Reveal extends StatelessWidget {
  const Reveal({super.key, required this.tl, required this.start, this.len = 240, this.dy = 8, required this.child});

  final Timeline tl;
  final double start;
  final double len;
  final double dy;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: tl.controller,
    child: child,
    builder: (_, c) {
      final v = tl.seg(start, len);
      return Opacity(
        opacity: v,
        alwaysIncludeSemantics: true,
        child: Transform.translate(offset: Offset(0, (1 - v) * dy), child: c),
      );
    },
  );
}

/// 큰 숫자: 아래에서 마스크가 걷히며 올라오고(회색 단계 없음), 기준값에서 목표값으로 차분히 다가간다.
class HeroNumber extends StatelessWidget {
  const HeroNumber({
    super.key,
    required this.tl,
    required this.from,
    required this.to,
    required this.start,
    required this.len,
    this.decimals = 1,
    required this.style,
  });

  final Timeline tl;
  final double from;
  final double to;
  final double start;
  final double len;
  final int decimals;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    final finalText = to.toStringAsFixed(decimals);
    return Semantics(
      label: finalText,
      excludeSemantics: true,
      child: Stack(
        children: [
          // 최종값 폭을 미리 확보(자릿수 변화로 옆 글자가 밀리지 않게)
          Opacity(opacity: 0, child: Text(finalText, style: style)),
          AnimatedBuilder(
            animation: tl.controller,
            builder: (_, _) {
              final mask = tl.seg(start, 280);
              final v = tl.seg(start, len, Curves.easeOutQuart);
              return ClipRect(
                child: FractionalTranslation(
                  translation: Offset(0, (1 - mask) * 0.9),
                  child: Text((from + (to - from) * v).toStringAsFixed(decimals), style: style),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

/// 누름: 물결 없이 0.98배. 들어갈 때 70ms, 돌아올 때 180ms, 짧게 눌러도 90ms는 유지.
class PressScale extends StatefulWidget {
  const PressScale({super.key, required this.child});
  final Widget child;

  @override
  State<PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<PressScale> {
  bool _down = false;
  DateTime _at = DateTime.fromMillisecondsSinceEpoch(0);

  void _release() {
    final held = DateTime.now().difference(_at).inMilliseconds;
    if (held >= 90) {
      setState(() => _down = false);
    } else {
      Future<void>.delayed(Duration(milliseconds: 90 - held), () {
        if (mounted) setState(() => _down = false);
      });
    }
  }

  @override
  Widget build(BuildContext context) => Listener(
    onPointerDown: (_) => setState(() {
      _down = true;
      _at = DateTime.now();
    }),
    onPointerUp: (_) => _release(),
    onPointerCancel: (_) => _release(),
    child: AnimatedScale(
      scale: _down ? 0.98 : 1,
      duration: Duration(milliseconds: _down ? 70 : 180),
      curve: _down ? Curves.easeOut : IntroMotion.std,
      child: widget.child,
    ),
  );
}

/// 물결(splash) 없는 버튼 스타일 — 눌림은 흰색 8%만.
ButtonStyle introPrimaryStyle() => FilledButton.styleFrom(
  backgroundColor: IntroColors.accent,
  foregroundColor: const Color(0xFF06122A),
  minimumSize: const Size.fromHeight(52),
  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
  textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
  splashFactory: NoSplash.splashFactory,
).copyWith(overlayColor: const WidgetStatePropertyAll(Color(0x14FFFFFF)));

ButtonStyle introSecondaryStyle() => OutlinedButton.styleFrom(
  minimumSize: const Size.fromHeight(48),
  foregroundColor: IntroColors.text,
  side: const BorderSide(color: IntroColors.line),
  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
  textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
  splashFactory: NoSplash.splashFactory,
).copyWith(overlayColor: const WidgetStatePropertyAll(Color(0x14FFFFFF)));

/// 테스트·플랫폼 채널 없는 환경에서도 안전한 햅틱 호출 모음
abstract final class IntroHaptics {
  static void page() => IntroMotion.haptic(HapticFeedback.selectionClick);
  static void primary() => IntroMotion.haptic(HapticFeedback.lightImpact);
}
