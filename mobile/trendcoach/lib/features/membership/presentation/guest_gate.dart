import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n.dart';
import '../../intro/domain/intro_data.dart';
import '../../intro/presentation/widgets/charts.dart';
import '../../intro/presentation/widgets/motion.dart';

/// 비회원 안내(경기·내 픽 탭 공통). 성적표와 같은 남색 톤.
/// [top](탭마다 다른 맛보기) → 제목·한 줄 설명 → 근거(79.2% + 418경기 점 그리드) → 멤버가 받는 것 3가지 → 버튼.
class GuestGate extends StatelessWidget {
  const GuestGate({
    super.key,
    required this.title,
    required this.lead,
    required this.primaryLabel,
    required this.onPrimary,
    this.secondaryLabel,
    this.onSecondary,
    this.top,
    this.steps,
  });

  final String title;
  final String lead;
  final String primaryLabel;
  final VoidCallback onPrimary;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;
  final Widget? top;

  /// 있으면 근거·혜택 대신 '이렇게 쌓여요' 단계(내 픽 탭). 탭마다 다른 화면으로 읽히게.
  final List<String>? steps;

  /// 비회원 기본 버튼: 멤버십 보기 / 성적표 먼저 보기
  static VoidCallback toMembership(BuildContext context) => () => context.push('/intro?mode=paywall');
  static VoidCallback toRecord(BuildContext context) => () => context.go('/record');

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF0B1220), IntroColors.bg],
        ),
      ),
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.3,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
          children: [
            Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (top != null) ...[top!, const SizedBox(height: 24)],
                    Text(
                      title,
                      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, height: 1.3, letterSpacing: -0.4, color: IntroColors.text),
                    ),
                    const SizedBox(height: 8),
                    Text(lead, style: const TextStyle(fontSize: 14, height: 1.5, color: IntroColors.secondary)),
                    const SizedBox(height: 20),
                    if (steps case final steps?) ...[
                      Text(l.gateStepsTitle, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: IntroColors.muted)),
                      const SizedBox(height: 12),
                      for (final (i, t) in steps.indexed) _Step(n: i + 1, text: t, last: i == steps.length - 1),
                    ] else ...[
                      const _Proof(),
                      const SizedBox(height: 24),
                      Text(l.gateBenefitsTitle, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: IntroColors.muted)),
                      const SizedBox(height: 10),
                      _Benefit(icon: Icons.schedule_rounded, text: l.introBenefit1),
                      _Benefit(icon: Icons.verified_outlined, text: l.introBenefit2),
                      _Benefit(icon: Icons.forum_outlined, text: l.introBenefit3),
                    ],
                    const SizedBox(height: 22),
                    FilledButton(
                      style: introPrimaryStyle().copyWith(minimumSize: const WidgetStatePropertyAll(Size.fromHeight(52))),
                      onPressed: onPrimary,
                      child: Text(primaryLabel),
                    ),
                    if (secondaryLabel != null && onSecondary != null) ...[
                      const SizedBox(height: 4),
                      TextButton(
                        style: TextButton.styleFrom(foregroundColor: IntroColors.secondary, minimumSize: const Size.fromHeight(44)),
                        onPressed: onSecondary,
                        child: Text(secondaryLabel!),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 근거: 검증 기록 매우 유력 적중률과 418경기 점 그리드(성적표와 같이 맞은 경기가 먼저). 판독선이 한 번 지나간다.
class _Proof extends StatefulWidget {
  const _Proof();

  @override
  State<_Proof> createState() => _ProofState();
}

class _ProofState extends State<_Proof> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100));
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
    final l = context.l10n;
    const n = IntroData.strongN, hits = IntroData.strongHits;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(
        color: IntroColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: IntroColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(
            TextSpan(
              children: [
                TextSpan(text: (hits / n * 100).toStringAsFixed(1), style: numberStyle(40)),
                TextSpan(text: '%', style: numberStyle(18, color: IntroColors.secondary, weight: FontWeight.w500)),
              ],
            ),
          ),
          const SizedBox(height: 2),
          Text(l.gateProof(n, hits), style: const TextStyle(fontSize: 12.5, color: IntroColors.secondary)),
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (_, c) {
              const rows = 11;
              final cols = (n / rows).ceil();
              final cell = (c.maxWidth / cols).clamp(4.0, 12.0);
              return ExcludeSemantics(
                child: SizedBox(
                  width: cell * cols,
                  height: cell * rows,
                  child: AnimatedBuilder(
                    animation: _c,
                    builder: (_, _) => CustomPaint(
                      painter: PickDotGridPainter(
                        sequence: '1' * hits + '0' * (n - hits),
                        rows: rows,
                        scan: Curves.linear.transform((_c.value / 0.85).clamp(0.0, 1.0)),
                        lineAlpha: 1 - ((_c.value - 0.85) / 0.15).clamp(0.0, 1.0),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          Text(l.gateNoGuarantee, style: const TextStyle(fontSize: 11.5, color: IntroColors.muted)),
        ],
      ),
    );
  }
}

/// 번호 원 + 세로 연결선 + 문장
class _Step extends StatelessWidget {
  const _Step({required this.n, required this.text, required this.last});
  final int n;
  final String text;
  final bool last;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Column(
          children: [
            Container(
              width: 30,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: IntroColors.accent.withValues(alpha: 0.14),
                border: Border.all(color: IntroColors.accent.withValues(alpha: 0.5)),
              ),
              child: Text('$n', style: numberStyle(13, color: IntroColors.accent)),
            ),
            if (!last) Expanded(child: Container(width: 1.5, color: IntroColors.accent.withValues(alpha: 0.3))),
          ],
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(top: 5, bottom: last ? 0 : 22),
            child: Text(text, style: const TextStyle(fontSize: 14.5, height: 1.45, fontWeight: FontWeight.w600, color: IntroColors.text)),
          ),
        ),
      ],
    ),
  );
}

class _Benefit extends StatelessWidget {
  const _Benefit({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Row(
      children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(color: IntroColors.accent.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(10)),
          child: Icon(icon, size: 19, color: IntroColors.accent),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(text, style: const TextStyle(fontSize: 14, height: 1.4, fontWeight: FontWeight.w600, color: IntroColors.text)),
        ),
      ],
    ),
  );
}

/// 경기 탭 맛보기: 지금 멤버에게 공개된 경기 수와 리그(경기·픽은 숨김).
class LockedTeaser extends StatelessWidget {
  const LockedTeaser({super.key, required this.count, required this.leagues, required this.nextReveal});
  final int count;

  /// (리그 이름, 경기 수) — 많은 순
  final List<(String, int)> leagues;
  final String? nextReveal;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [IntroColors.accent.withValues(alpha: 0.16), IntroColors.accent.withValues(alpha: 0.04)],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: IntroColors.accent.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              const Icon(Icons.lock_rounded, size: 22, color: IntroColors.accent),
              const SizedBox(width: 10),
              if (count > 0) ...[
                Text('$count', style: numberStyle(34)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(l.gateLockedLabel(count), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: IntroColors.secondary)),
                ),
              ] else
                // 지금 공개된 경기가 없으면 '0' 대신 다음 공개 시각만(볼 게 없다로 읽히지 않게)
                Expanded(
                  child: Text(l.gateNextReveal(nextReveal ?? ''), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: IntroColors.text)),
                ),
            ],
          ),
          if (leagues.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final (name, n) in leagues.take(6))
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: const Color(0x14FFFFFF),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: IntroColors.line),
                    ),
                    child: Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(text: name, style: const TextStyle(color: IntroColors.text)),
                          TextSpan(text: '  $n', style: numberStyle(12, color: IntroColors.muted, weight: FontWeight.w500)),
                        ],
                      ),
                      style: const TextStyle(fontSize: 12.5),
                    ),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// 내 픽 탭 맛보기: 로그인 후 보게 될 화면의 뼈대(요약 3칸 + 픽 두 줄). 숫자는 비워 둔다(지어낸 기록을 보이지 않게).
class PicksPreview extends StatelessWidget {
  const PicksPreview({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    Widget cell(String label) => Expanded(
      child: Column(
        children: [
          Text('—', style: numberStyle(22, color: IntroColors.muted)),
          const SizedBox(height: 2),
          Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: IntroColors.muted)),
        ],
      ),
    );
    Widget bar(double w, {double h = 9}) => Container(
      width: w,
      height: h,
      decoration: BoxDecoration(color: const Color(0x1AFFFFFF), borderRadius: BorderRadius.circular(4)),
    );
    Widget row({required bool hit}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          Container(
            width: 10,
            height: 10,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: hit ? IntroColors.accent.withValues(alpha: 0.7) : null,
              border: hit ? null : Border.all(color: IntroColors.muted, width: 1.4),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [bar(150), const SizedBox(height: 7), bar(96, h: 7)],
            ),
          ),
          bar(34),
        ],
      ),
    );
    return ExcludeSemantics(
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 6),
        decoration: BoxDecoration(
          color: IntroColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: IntroColors.line),
        ),
        child: Column(
          children: [
            Row(children: [cell(l.picksHitRate), cell(l.picksPending), cell(l.picksComboHits)]),
            const SizedBox(height: 10),
            const Divider(height: 1, color: IntroColors.line),
            row(hit: true),
            const Divider(height: 1, color: IntroColors.line),
            row(hit: false),
          ],
        ),
      ),
    );
  }
}
