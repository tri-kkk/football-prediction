import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/domain/pick.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/grade_chip.dart';
import '../../bets/domain/bet_draft.dart';
import '../../bets/presentation/widgets/bet_confirm_card.dart';
import '../../chat/application/chat_controller.dart';
import '../data/matches_repository.dart';
import '../domain/match_signal.dart';
import 'widgets/prob_bar.dart';

class MatchDetailScreen extends ConsumerWidget {
  const MatchDetailScreen({super.key, required this.matchId, this.initial});

  final String matchId;

  /// 목록에서 넘어오면 바로 그린다. 딥링크로 열리면 null → 목록에서 찾는다.
  final MatchSignal? initial;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final Widget body;
    if (initial != null) {
      body = _Detail(match: initial!);
    } else {
      body = AsyncView(
        value: ref.watch(matchesProvider('ALL')),
        onRetry: () => ref.invalidate(matchesProvider('ALL')),
        data: (r) {
          final m = r.matches.where((x) => x.matchId == matchId).firstOrNull;
          return m == null
              ? const Center(child: Text('경기를 찾을 수 없어요.', style: TextStyle(color: AppColors.textMuted)))
              : _Detail(match: m);
        },
      );
    }
    return Scaffold(appBar: AppBar(title: const Text('경기 시그널')), body: body);
  }
}

class _Detail extends ConsumerWidget {
  const _Detail({required this.match});

  final MatchSignal match;

  void _openBetSheet(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.background,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + MediaQuery.viewInsetsOf(ctx).bottom),
        child: BetConfirmCard(draft: BetDraft.fromMatch(match)),
      ),
    );
  }

  void _askCoach(BuildContext context, WidgetRef ref) {
    ref.read(chatControllerProvider.notifier).send('${match.home} vs ${match.away} 시그널 어때?');
    context.go('/chat');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final m = match;
    final s = m.signal;
    final muted = const TextStyle(color: AppColors.textMuted, fontSize: 12.5);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
      children: [
        Text('${m.league} · ${kickoffLabel(m.kickoff)}${m.round != null ? ' · ${m.round}' : ''}', style: muted),
        const SizedBox(height: 6),
        Text('${m.home} vs ${m.away}', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 20),
        if (m.locked)
          const ErrorPanel(error: ApiException('멤버십 전용', statusCode: 402))
        else ...[
          _Section(
            title: 'KSM 추천라인',
            trailing: s == null ? null : GradeChip(s.grade),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  s == null
                      ? '시그널 계산 전이에요.'
                      : s.isWatch
                          ? '관망 — 이 경기는 추천라인을 내지 않아요.'
                          : s.recommendation!.teamLabel(m.home, m.away),
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                if (s != null && s.recommendationText.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(s.recommendationText, style: const TextStyle(color: AppColors.textSub, height: 1.45)),
                ],
                // 추천은 "유력"(이길 쪽). 시장이 더 확신하면 배당이 낮다는 사실을 함께 보여 준다(가치 추천 아님).
                if (s != null && !s.isWatch && m.market != null &&
                    m.market!.of(s.recommendation!) - m.model.of(s.recommendation!) >= 0.05) ...[
                  const SizedBox(height: 6),
                  Text('시장도 이 쪽을 유력하게 봐요 · 그만큼 배당은 낮아요', style: muted),
                ],
                if (s != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    [
                      if (s.formType.isNotEmpty) s.formType,
                      if (s.histRate != null && s.totalMatches != null)
                        '비슷한 형세 ${s.totalMatches}경기에서 ${pct(s.histRate)}'
                      else if (s.histRate != null)
                        '비슷한 형세에서 ${pct(s.histRate)}',
                    ].join(' · '),
                    style: muted,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          _Section(
            title: '모델 vs 시장',
            child: Column(
              children: [
                ProbBar(m.model),
                const SizedBox(height: 12),
                const _OutcomeHeader(),
                for (final p in Pick.values) _OutcomeRow(match: m, pick: p),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: m.started ? null : () => _openBetSheet(context),
                  icon: const Icon(Icons.edit_note),
                  label: const Text('기록하기'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _askCoach(context, ref),
                  icon: const Icon(Icons.chat_bubble_outline, size: 18),
                  label: const Text('코치에게 묻기'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text('추천라인은 확률에 근거한 참고 정보예요. 수익을 보장하지 않아요.', style: muted, textAlign: TextAlign.center),
        ],
      ],
    );
  }
}

/// 모델 vs 시장 표의 열 이름. 이견 = 모델 − 시장(마진 제거 확률).
class _OutcomeHeader extends StatelessWidget {
  const _OutcomeHeader();

  @override
  Widget build(BuildContext context) {
    const st = TextStyle(color: AppColors.textMuted, fontSize: 12);
    return const Padding(
      padding: EdgeInsets.only(bottom: 2),
      child: Row(
        children: [
          SizedBox(width: 56),
          Expanded(child: Text('모델', style: st)),
          Expanded(child: Text('시장', style: st)),
          SizedBox(width: 64, child: Text('모델−시장', textAlign: TextAlign.right, style: st)),
          SizedBox(width: 48, child: Text('배당', textAlign: TextAlign.right, style: st)),
        ],
      ),
    );
  }
}

class _OutcomeRow extends StatelessWidget {
  const _OutcomeRow({required this.match, required this.pick});

  final MatchSignal match;
  final Pick pick;

  @override
  Widget build(BuildContext context) {
    final model = match.model.of(pick);
    final market = match.market?.of(pick);
    final gapPp = market == null ? null : (model - market) * 100;
    const digits = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          SizedBox(width: 56, child: Text(pick.label)),
          Expanded(child: Text(pct(model), style: digits)),
          Expanded(child: Text(pct(market), style: digits.copyWith(color: AppColors.textMuted))),
          SizedBox(
            width: 64,
            child: Text(
              gapPp == null ? '-' : '${gapPp > 0 ? '+' : ''}${gapPp.toStringAsFixed(1)}%p',
              textAlign: TextAlign.right,
              // 이견은 좋다/나쁘다가 아니라 차이일 뿐이라 중립색으로만 쓴다.
              style: digits.copyWith(color: AppColors.textSub),
            ),
          ),
          SizedBox(width: 48, child: Text(odds(match.odds.of(pick)), textAlign: TextAlign.right, style: digits)),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child, this.trailing});

  final String title;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(title, style: const TextStyle(color: AppColors.textMuted, fontSize: 12.5, fontWeight: FontWeight.w600)),
                ),
                ?trailing,
              ],
            ),
            const SizedBox(height: 10),
            child,
          ],
        ),
      ),
    );
  }
}
