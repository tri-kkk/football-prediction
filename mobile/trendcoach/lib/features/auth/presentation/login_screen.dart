import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/network/api_exception.dart';
import '../../../l10n/l10n.dart';
import '../../intro/presentation/widgets/charts.dart';
import '../../intro/presentation/widgets/motion.dart';
import '../application/login_controller.dart';
import '../data/social_sign_in.dart';

/// 로그인 화면(전체 화면). 인트로·설정에서 연다.
/// 1단계: 로그인 수단 선택 → (새 계정이면) 2단계: 약관 동의 → 닫힌다.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key, required this.onDone});

  /// 로그인을 마쳤거나 사용자가 닫았을 때.
  final VoidCallback onDone;

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> with SingleTickerProviderStateMixin {
  static const _totalMs = 760.0;
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 760));
  late final Timeline _tl = Timeline(_c, _totalMs);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (IntroMotion.reduced(context)) {
      _c.value = 1;
    } else {
      _c.forward();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(loginControllerProvider.select((s) => s.step), (_, step) {
      if (step == LoginStep.done) {
        IntroHaptics.primary();
        widget.onDone();
      }
    });
    final state = ref.watch(loginControllerProvider);
    final reduced = IntroMotion.reduced(context);
    final consent = state.step == LoginStep.consent;

    return PopScope(
      // 약관 단계에서 뒤로 가기 = 처음 단계로(임시 로그인은 버린다).
      canPop: !consent,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && consent) ref.read(loginControllerProvider.notifier).cancelConsent();
      },
      child: Scaffold(
        backgroundColor: IntroColors.bg,
        body: Stack(
          children: [
            const Positioned.fill(
              child: RepaintBoundary(child: CustomPaint(painter: GridBackgroundPainter())),
            ),
            SafeArea(
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 6, 12, 0),
                    child: SizedBox(
                      height: 48,
                      child: Row(
                        children: [
                          if (consent)
                            IconButton(
                              tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                              onPressed: state.working ? null : () => ref.read(loginControllerProvider.notifier).cancelConsent(),
                              icon: const Icon(Icons.arrow_back, color: IntroColors.secondary, size: 22),
                            ),
                          const Spacer(),
                          IconButton(
                            tooltip: context.l10n.commonClose,
                            onPressed: state.working
                                ? null
                                : () {
                                    if (consent) ref.read(loginControllerProvider.notifier).cancelConsent();
                                    widget.onDone();
                                  },
                            icon: const Icon(Icons.close, color: IntroColors.secondary, size: 22),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Expanded(
                    child: AnimatedSwitcher(
                      duration: Duration(milliseconds: reduced ? 0 : 320),
                      switchInCurve: IntroMotion.emph,
                      switchOutCurve: IntroMotion.std,
                      transitionBuilder: (child, a) => FadeTransition(
                        opacity: a,
                        child: SlideTransition(
                          position: Tween(begin: const Offset(0, 0.02), end: Offset.zero).animate(a),
                          child: child,
                        ),
                      ),
                      child: consent
                          ? _ConsentStep(key: const ValueKey('consent'), state: state)
                          : _ChooseStep(key: const ValueKey('choose'), tl: _tl, state: state),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 오류 → 문구. 서버 문구는 한국어로만 오는 경우가 있어 아는 코드는 앱 문구로 바꾼다.
String _errorText(AppLocalizations l, Object error) {
  if (error is ApiException) {
    if (error.code == 'COOLDOWN_ACTIVE') return l.loginCooldown;
    if (error.code == 'EMAIL_REQUIRED') return l.loginEmailRequired;
    if (error.kind == ApiErrorKind.timeout) return l.errorTimeout;
    if (error.kind == ApiErrorKind.offline) return l.errorOffline;
  }
  return l.loginFailed;
}

Uri _legalUri(BuildContext context, String page) => Uri.parse('https://www.trendsoccer.com${context.isKorean ? '' : '/en'}/$page');

Future<void> _openLegal(BuildContext context, String page) => launchUrl(_legalUri(context, page), mode: LaunchMode.inAppBrowserView);

class _ChooseStep extends ConsumerWidget {
  const _ChooseStep({super.key, required this.tl, required this.state});

  final Timeline tl;
  final LoginState state;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final providers = ref.watch(socialSignInProvider).available;
    final error = state.error;
    const link = TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: IntroColors.muted);

    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Spacer(flex: 3),
          Reveal(
            tl: tl,
            start: 0,
            child: const Text(
              'TRENDCOACH',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 2.4, color: IntroColors.accent),
            ),
          ),
          const SizedBox(height: 14),
          Reveal(
            tl: tl,
            start: 60,
            dy: 12,
            len: 320,
            child: Text(
              l.loginTitle,
              style: const TextStyle(fontSize: 30, height: 1.2, fontWeight: FontWeight.w700, color: IntroColors.text, letterSpacing: -0.6),
            ),
          ),
          const SizedBox(height: 12),
          Reveal(
            tl: tl,
            start: 140,
            child: Text(l.loginSubtitle, style: const TextStyle(fontSize: 15, height: 1.5, color: IntroColors.secondary)),
          ),
          const Spacer(flex: 4),
          AnimatedSize(
            duration: const Duration(milliseconds: 200),
            curve: IntroMotion.std,
            child: error == null
                ? const SizedBox(width: double.infinity)
                : Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Semantics(
                      liveRegion: true,
                      child: Text(_errorText(l, error), style: const TextStyle(fontSize: 13.5, height: 1.45, color: Color(0xFFFF8A8A))),
                    ),
                  ),
          ),
          if (providers.isEmpty)
            Reveal(
              tl: tl,
              start: 240,
              child: Text(l.loginUnavailable, style: const TextStyle(fontSize: 14, color: IntroColors.muted)),
            ),
          for (final (i, p) in providers.indexed)
            Reveal(
              tl: tl,
              start: 240 + i * 70.0,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _ProviderButton(
                  provider: p,
                  busy: state.busy == p,
                  enabled: !state.working,
                  onPressed: () {
                    IntroHaptics.primary();
                    ref.read(loginControllerProvider.notifier).signIn(p);
                  },
                ),
              ),
            ),
          Reveal(
            tl: tl,
            start: 420,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                TextButton(
                  onPressed: () => _openLegal(context, 'terms'),
                  child: Text(l.loginTerms, style: link),
                ),
                const Text('·', style: link),
                TextButton(
                  onPressed: () => _openLegal(context, 'privacy'),
                  child: Text(l.loginPrivacy, style: link),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProviderButton extends StatelessWidget {
  const _ProviderButton({required this.provider, required this.busy, required this.enabled, required this.onPressed});

  final SocialProvider provider;
  final bool busy;
  final bool enabled;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    // Apple 버튼은 Apple 지침대로 흰 바탕·검은 글자. Google 은 어두운 면에 테두리.
    final apple = provider == SocialProvider.apple;
    final fg = apple ? Colors.black : IntroColors.text;
    final label = apple ? l.loginWithApple : l.loginWithGoogle;
    final icon = apple ? Icon(Icons.apple, size: 22, color: fg) : const _GoogleMark(size: 18);
    final style =
        (apple
                ? FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: Colors.black,
                    disabledBackgroundColor: Colors.white.withValues(alpha: 0.6),
                    disabledForegroundColor: Colors.black54,
                  )
                : FilledButton.styleFrom(
                    backgroundColor: IntroColors.surface,
                    foregroundColor: IntroColors.text,
                    disabledBackgroundColor: IntroColors.surface,
                    disabledForegroundColor: IntroColors.muted,
                    side: const BorderSide(color: IntroColors.line),
                  ))
            .copyWith(
              minimumSize: const WidgetStatePropertyAll(Size.fromHeight(52)),
              shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
              textStyle: const WidgetStatePropertyAll(TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              splashFactory: NoSplash.splashFactory,
              overlayColor: WidgetStatePropertyAll(apple ? const Color(0x14000000) : const Color(0x14FFFFFF)),
            );

    return PressScale(
      child: FilledButton(
        style: style,
        onPressed: enabled ? onPressed : null,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SizedBox(
              width: 22,
              height: 22,
              child: Center(
                child: busy ? SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: fg)) : icon,
              ),
            ),
            const SizedBox(width: 10),
            Flexible(child: Text(label, overflow: TextOverflow.ellipsis)),
          ],
        ),
      ),
    );
  }
}

/// Google 'G' 표시(네 가지 색 호 + 가로 막대). 이미지 파일 없이 그린다.
class _GoogleMark extends StatelessWidget {
  const _GoogleMark({required this.size});
  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: const _GooglePainter());
}

class _GooglePainter extends CustomPainter {
  const _GooglePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final stroke = s * 0.2;
    final rect = Rect.fromLTWH(stroke / 2, stroke / 2, s - stroke, s - stroke);
    Paint p(Color c) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    const deg = math.pi / 180;
    canvas.drawArc(rect, -40 * deg, -100 * deg, false, p(const Color(0xFFEA4335))); // 빨강(위)
    canvas.drawArc(rect, -140 * deg, -90 * deg, false, p(const Color(0xFFFBBC05))); // 노랑(왼쪽)
    canvas.drawArc(rect, 130 * deg, -85 * deg, false, p(const Color(0xFF34A853))); // 초록(아래)
    canvas.drawArc(rect, 45 * deg, -45 * deg, false, p(const Color(0xFF4285F4))); // 파랑(오른쪽 아래)
    canvas.drawRect(Rect.fromLTWH(s / 2, s / 2 - stroke / 2, s / 2, stroke), Paint()..color = const Color(0xFF4285F4));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _ConsentStep extends ConsumerStatefulWidget {
  const _ConsentStep({super.key, required this.state});

  final LoginState state;

  @override
  ConsumerState<_ConsentStep> createState() => _ConsentStepState();
}

class _ConsentStepState extends ConsumerState<_ConsentStep> {
  bool _terms = false;
  bool _privacy = false;
  bool _marketing = false;

  bool get _all => _terms && _privacy && _marketing;
  bool get _required => _terms && _privacy;

  void _setAll(bool v) => setState(() {
    _terms = v;
    _privacy = v;
    _marketing = v;
  });

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final state = widget.state;
    final error = state.error;
    final email = state.pending?.email ?? '';

    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Spacer(flex: 2),
          Text(
            l.consentTitle,
            style: const TextStyle(fontSize: 28, height: 1.2, fontWeight: FontWeight.w700, color: IntroColors.text, letterSpacing: -0.5),
          ),
          const SizedBox(height: 10),
          Text(l.consentSubtitle, style: const TextStyle(fontSize: 15, height: 1.5, color: IntroColors.secondary)),
          const SizedBox(height: 6),
          Text(
            l.consentSignedInAs(email),
            style: const TextStyle(fontSize: 13, color: IntroColors.muted),
            overflow: TextOverflow.ellipsis,
          ),
          const Spacer(flex: 2),
          _CheckRow(label: l.consentAll, value: _all, strong: true, onChanged: _setAll),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 6),
            child: Divider(height: 1, color: IntroColors.line),
          ),
          _CheckRow(
            label: l.consentTerms,
            value: _terms,
            onChanged: (v) => setState(() => _terms = v),
            onView: () => _openLegal(context, 'terms'),
          ),
          _CheckRow(
            label: l.consentPrivacy,
            value: _privacy,
            onChanged: (v) => setState(() => _privacy = v),
            onView: () => _openLegal(context, 'privacy'),
          ),
          _CheckRow(label: l.consentMarketing, value: _marketing, onChanged: (v) => setState(() => _marketing = v)),
          const SizedBox(height: 18),
          if (error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Semantics(
                liveRegion: true,
                child: Text(_errorText(l, error), style: const TextStyle(fontSize: 13.5, height: 1.45, color: Color(0xFFFF8A8A))),
              ),
            ),
          PressScale(
            child: FilledButton(
              style: introPrimaryStyle().copyWith(
                backgroundColor: WidgetStateProperty.resolveWith(
                  (s) => s.contains(WidgetState.disabled) ? IntroColors.surface : IntroColors.accent,
                ),
                foregroundColor: WidgetStateProperty.resolveWith(
                  (s) => s.contains(WidgetState.disabled) ? IntroColors.muted : const Color(0xFF06122A),
                ),
              ),
              onPressed: _required && !state.working
                  ? () {
                      IntroHaptics.primary();
                      ref.read(loginControllerProvider.notifier).agree(marketing: _marketing);
                    }
                  : null,
              child: state.agreeing
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF06122A)))
                  : Text(l.consentContinue),
            ),
          ),
          const SizedBox(height: 4),
          Center(
            child: TextButton(
              onPressed: state.working ? null : () => ref.read(loginControllerProvider.notifier).cancelConsent(),
              child: Text(
                l.consentBack,
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: IntroColors.muted),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CheckRow extends StatelessWidget {
  const _CheckRow({required this.label, required this.value, required this.onChanged, this.onView, this.strong = false});

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;
  final VoidCallback? onView;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    final reduced = IntroMotion.reduced(context);
    return Row(
      children: [
        Expanded(
          child: Semantics(
            checked: value,
            child: InkWell(
              borderRadius: BorderRadius.circular(10),
              splashFactory: NoSplash.splashFactory,
              onTap: () => onChanged(!value),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 11),
                child: Row(
                  children: [
                    AnimatedContainer(
                      duration: Duration(milliseconds: reduced ? 0 : 160),
                      curve: IntroMotion.std,
                      width: 22,
                      height: 22,
                      decoration: BoxDecoration(
                        color: value ? IntroColors.accent : Colors.transparent,
                        borderRadius: BorderRadius.circular(7),
                        border: Border.all(color: value ? IntroColors.accent : IntroColors.muted, width: 1.4),
                      ),
                      child: value ? const Icon(Icons.check, size: 16, color: Color(0xFF06122A)) : null,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        label,
                        style: TextStyle(
                          fontSize: strong ? 16 : 14.5,
                          fontWeight: strong ? FontWeight.w700 : FontWeight.w500,
                          color: strong ? IntroColors.text : IntroColors.secondary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (onView != null)
          TextButton(
            onPressed: onView,
            child: Text(
              context.l10n.consentView,
              style: const TextStyle(
                fontSize: 13,
                color: IntroColors.muted,
                decoration: TextDecoration.underline,
                decorationColor: IntroColors.muted,
              ),
            ),
          ),
      ],
    );
  }
}
