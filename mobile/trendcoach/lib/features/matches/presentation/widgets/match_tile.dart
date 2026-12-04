import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/util/format.dart';
import '../../../../core/widgets/grade_chip.dart';
import '../../domain/match_signal.dart';
import 'prob_bar.dart';

/// 경기 목록·채팅 경기 카드 공용 타일.
class MatchTile extends StatelessWidget {
  const MatchTile({super.key, required this.match});

  final MatchSignal match;

  @override
  Widget build(BuildContext context) {
    final m = match;
    final s = m.signal;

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
                      '${leagueLabel(m.league)} · ${kickoffLabel(m.kickoff)}',
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                    ),
                  ),
                  if (m.teaser)
                    const Padding(
                      padding: EdgeInsets.only(right: 6),
                      child: Text('무료 공개', style: TextStyle(color: AppColors.accent, fontSize: 11.5)),
                    ),
                  if (s != null) GradeChip(s.grade),
                  if (m.locked) const Icon(Icons.lock_outline, size: 16, color: AppColors.textMuted),
                ],
              ),
              const SizedBox(height: 6),
              Text('${m.home} vs ${m.away}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
              if (!m.locked && !m.model.isEmpty) ...[
                const SizedBox(height: 10),
                ProbBar(m.model),
              ],
              const SizedBox(height: 8),
              Text(
                _lineText(m),
                style: TextStyle(
                  fontSize: 13,
                  color: s == null || s.isWatch ? AppColors.textMuted : AppColors.text,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _lineText(MatchSignal m) {
    final s = m.signal;
    if (m.locked) return '멤버십 전용 시그널';
    if (s == null) return '시그널 계산 전';
    if (s.isWatch) return '관망 — 추천라인 없음';
    final p = s.recommendation!;
    return '추천라인 ${p.teamLabel(m.home, m.away)} · 모델 ${pct(m.model.of(p))}';
  }
}
