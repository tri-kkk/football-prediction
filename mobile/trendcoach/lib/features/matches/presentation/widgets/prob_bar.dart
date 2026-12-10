import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/util/format.dart';
import '../../domain/match_signal.dart';
import '../../../../l10n/l10n.dart';

/// 홈·무·원정 모델 확률 막대.
class ProbBar extends StatelessWidget {
  const ProbBar(this.probs, {super.key});

  final Probs probs;

  @override
  Widget build(BuildContext context) {
    int flex(double v) => (v * 1000).round().clamp(1, 1000);
    const colors = [AppColors.accent, AppColors.textMuted, AppColors.pending];
    final values = [probs.home, probs.draw, probs.away];
    final l = context.l10n;
    final labels = [l.probHome, l.probDraw, l.probAway];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: SizedBox(
            height: 6,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < 3; i++)
                  Expanded(flex: flex(values[i]), child: ColoredBox(color: colors[i])),
              ],
            ),
          ),
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            for (var i = 0; i < 3; i++)
              Text(
                '${labels[i]} ${pct(values[i], digits: 0)}',
                style: const TextStyle(fontSize: 11.5, color: AppColors.textSub, fontFeatures: [FontFeature.tabularFigures()]),
              ),
          ],
        ),
      ],
    );
  }
}
