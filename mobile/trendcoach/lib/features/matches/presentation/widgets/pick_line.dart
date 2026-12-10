import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/util/format.dart';
import '../../../../l10n/l10n.dart';
import '../../../../l10n/labels.dart';
import '../../domain/match_signal.dart';

/// 공개 픽 배지: 매우 유력 = 채운 강조색, 유력 = 옅은 강조색.
class TierBadge extends StatelessWidget {
  const TierBadge(this.label, {super.key, required this.strong});

  final String label;
  final bool strong;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: strong ? AppColors.accent : AppColors.accent.withValues(alpha: 0.16),
          borderRadius: BorderRadius.circular(7),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w800,
            color: strong ? Colors.white : const Color(0xFF9CC4F4),
          ),
        ),
      );
}

/// 공개 픽 한 덩어리: 배지 + 어느 쪽 + 모델 확률, 그 아래 이 단계 적중 기록과 참고 리그 라벨.
class PickLine extends StatelessWidget {
  const PickLine({super.key, required this.match, this.large = false});

  final MatchSignal match;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final m = match;
    final p = m.pick;
    final l = context.l10n;
    if (m.locked) {
      return Row(children: [
        if (p?.tier != null) ...[TierBadge(tierLabel(l, p!.tier), strong: p.isStrong), const SizedBox(width: 8)],
        const Icon(Icons.lock_outline, size: 15, color: AppColors.textMuted),
        const SizedBox(width: 4),
        Text(l.pickLockedMembership, style: const TextStyle(color: AppColors.textMuted, fontSize: 13)),
      ]);
    }
    if (p == null || !p.isPublic || p.side == null) {
      return Text(l.pickBelowThreshold, style: const TextStyle(color: AppColors.textMuted, fontSize: 13));
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            TierBadge(tierLabel(l, p.tier), strong: p.isStrong),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                p.side!.teamLabel(l, m.home, m.away),
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: large ? 17 : 15, fontWeight: FontWeight.w800),
              ),
            ),
            Text(
              pct(p.prob, digits: 0),
              style: const TextStyle(
                color: Color(0xFF9CC4F4),
                fontWeight: FontWeight.w700,
                fontFeatures: [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (p.tierN != null && p.tierRate != null)
              Text(
                l.pickTierHistory(p.tierN!, pct(p.tierRate, digits: 0)),
                style: const TextStyle(color: AppColors.textMuted, fontSize: 12.5),
              ),
            if (p.isReference)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                decoration: BoxDecoration(
                  border: Border.all(color: AppColors.pending.withValues(alpha: 0.4)),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(groupLabel(l, p.group), style: const TextStyle(color: AppColors.pending, fontSize: 11.5, fontWeight: FontWeight.w700)),
              ),
          ],
        ),
      ],
    );
  }
}
