import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/util/format.dart';
import '../../../../l10n/l10n.dart';
import '../../../../l10n/labels.dart';
import '../../domain/match_signal.dart';
import 'pick_line.dart';
import 'prob_bar.dart';

/// 경기 목록·채팅 경기 카드 공용 타일. 배당은 보여 주지 않는다.
class MatchTile extends StatelessWidget {
  const MatchTile({super.key, required this.match});

  final MatchSignal match;

  @override
  Widget build(BuildContext context) {
    final m = match;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/matches/${m.matchId}', extra: m),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${context.leagueName(m.league)} · ${kickoffLabel(m.kickoff, context.l10n.localeName)}',
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                    ),
                  ),
                  if (m.teaser) Text(context.l10n.matchFreePreview, style: const TextStyle(color: AppColors.accent, fontSize: 11.5)),
                ],
              ),
              const SizedBox(height: 6),
              Text('${m.home} vs ${m.away}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
              if (!m.locked && !m.model.isEmpty) ...[
                const SizedBox(height: 10),
                ProbBar(m.model),
              ],
              const SizedBox(height: 10),
              PickLine(match: m),
            ],
          ),
        ),
      ),
    );
  }
}
