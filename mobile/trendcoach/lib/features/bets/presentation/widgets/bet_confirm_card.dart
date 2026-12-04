import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/domain/pick.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/util/format.dart';
import '../../../report/data/report_repository.dart';
import '../../data/bets_repository.dart';
import '../../domain/bet.dart';
import '../../../matches/domain/match_signal.dart';
import '../../domain/bet_draft.dart';

/// 확인 카드: 채팅이 읽어 낸 경기·픽·배당·금액을 보여 주고, 틀린 칸만 고쳐 1탭 저장.
class BetConfirmCard extends ConsumerStatefulWidget {
  const BetConfirmCard({super.key, required this.draft, this.onSaved});

  final BetDraft draft;
  final ValueChanged<Bet>? onSaved;

  @override
  ConsumerState<BetConfirmCard> createState() => _BetConfirmCardState();
}

class _BetConfirmCardState extends ConsumerState<BetConfirmCard> with AutomaticKeepAliveClientMixin {
  late BetDraft _draft = widget.draft;
  late final _odds = TextEditingController(text: widget.draft.betOdds?.toStringAsFixed(2) ?? '');
  late final _stake = TextEditingController(text: widget.draft.stake?.round().toString() ?? '');
  bool _saving = false;
  Bet? _saved;
  String? _error;

  @override
  bool get wantKeepAlive => true; // 채팅 스크롤로 화면 밖에 나가도 저장 상태 유지

  @override
  void dispose() {
    _odds.dispose();
    _stake.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final d = _draft.withInputs(
      betOdds: double.tryParse(_odds.text.trim()),
      stake: double.tryParse(_stake.text.replaceAll(',', '').trim()),
    );
    final invalid = d.validate();
    if (invalid != null) {
      setState(() => _error = invalid);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final bet = await ref.read(betsRepositoryProvider).create(d);
      ref.invalidate(betsProvider);
      ref.invalidate(dashboardProvider);
      if (!mounted) return;
      setState(() {
        _saved = bet;
        _saving = false;
      });
      widget.onSaved?.call(bet);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e is ApiException ? e.message : '저장하지 못했어요.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final d = _draft;
    final done = _saved != null;
    final meta = [if (d.league != null) leagueLabel(d.league), if (d.kickoff != null) kickoffLabel(d.kickoff!)].join(' · ');

    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('기록 확인', style: Theme.of(context).textTheme.labelMedium?.copyWith(color: AppColors.textMuted)),
            const SizedBox(height: 4),
            Text('${d.home} vs ${d.away}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            if (meta.isNotEmpty)
              Text(meta, style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            const SizedBox(height: 10),
            SegmentedButton<Pick>(
              showSelectedIcon: false,
              segments: [for (final p in Pick.values) ButtonSegment(value: p, label: Text(p.label))],
              selected: {d.pick},
              onSelectionChanged: done ? null : (s) => setState(() => _draft = _draft.copyWith(pick: s.first)),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _odds,
                    enabled: !done,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: '배당'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _stake,
                    enabled: !done,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: '금액(원)'),
                  ),
                ),
              ],
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: const TextStyle(color: AppColors.loss, fontSize: 13)),
            ],
            const SizedBox(height: 12),
            if (done)
              const Row(
                children: [
                  Icon(Icons.check_circle, color: AppColors.win, size: 18),
                  SizedBox(width: 6),
                  Text('저장했어요. 정산되면 알림으로 알려드려요.'),
                ],
              )
            else
              FilledButton(
                onPressed: _saving ? null : _save,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Text('저장'),
              ),
          ],
        ),
      ),
    );
  }
}
