import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/util/format.dart';
import '../../../matches/presentation/widgets/pick_line.dart';
import '../../application/pick_cart.dart';
import '../../data/picks_repository.dart';
import '../../../../l10n/l10n.dart';
import '../../../../l10n/labels.dart';

/// 경기 화면 아래에 뜨는 담기 바: "내 픽 n경기 담음 · 모두 맞을 확률 x%". 누르면 확인 시트.
class PickCartBar extends ConsumerWidget {
  const PickCartBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final legs = ref.watch(pickCartProvider);
    if (legs.isEmpty) return const SizedBox.shrink();
    final t = context.l10n;
    return Material(
      color: AppColors.surfaceHigh,
      child: InkWell(
        onTap: () => showPickCartSheet(context),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(t.cartBarCount(legs.length), style: const TextStyle(fontWeight: FontWeight.w800)),
                      if (legs.length > 1)
                        Text(
                          t.cartAllHitProb(pct(combinedProb(legs), digits: 0)),
                          style: const TextStyle(color: AppColors.textMuted, fontSize: 12.5),
                        ),
                    ],
                  ),
                ),
                Text(t.commonConfirm, style: const TextStyle(color: AppColors.accent, fontWeight: FontWeight.w800)),
                const Icon(Icons.chevron_right, color: AppColors.accent),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Future<void> showPickCartSheet(BuildContext context) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.background,
      builder: (_) => const PickCartSheet(),
    );

class PickCartSheet extends ConsumerStatefulWidget {
  const PickCartSheet({super.key});

  @override
  ConsumerState<PickCartSheet> createState() => _PickCartSheetState();
}

class _PickCartSheetState extends ConsumerState<PickCartSheet> {
  bool _saving = false;
  String? _error;

  Future<void> _save() async {
    final legs = ref.read(pickCartProvider);
    if (legs.isEmpty) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(picksRepositoryProvider).save(legs);
      ref.read(pickCartProvider.notifier).clear();
      ref.invalidate(mySlipsProvider);
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      final t = context.l10n;
      final router = GoRouter.of(context);
      Navigator.of(context).pop();
      messenger.showSnackBar(SnackBar(
        content: Text(t.cartSaved),
        action: SnackBarAction(label: t.cartViewPicks, onPressed: () => router.go('/bets')),
      ));
    } catch (e) {
      setState(() {
        _saving = false;
        _error = describeError(e, context.l10n, fallback: context.l10n.cartSaveFailed);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final legs = ref.watch(pickCartProvider);
    final cart = ref.read(pickCartProvider.notifier);
    final t = context.l10n;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              legs.length > 1 ? t.cartTitleCombo(legs.length) : t.picksTitle,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            if (legs.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Text(t.cartEmpty, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.textMuted)),
              ),
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.45),
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final l in legs)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        children: [
                          TierBadge(tierLabel(t, l.tier), strong: l.tier == 'strong'),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(l.side.teamLabel(t, l.home, l.away), style: const TextStyle(fontWeight: FontWeight.w700)),
                                Text(
                                  '${l.home} vs ${l.away} · ${kickoffLabel(l.kickoff, t.localeName)}',
                                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                          Text(pct(l.prob, digits: 0),
                              style: const TextStyle(color: Color(0xFF9CC4F4), fontWeight: FontWeight.w700)),
                          IconButton(
                            tooltip: t.cartRemove,
                            icon: const Icon(Icons.close, size: 18, color: AppColors.textMuted),
                            onPressed: _saving ? null : () => cart.remove(l.matchId),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            if (legs.length > 1) ...[
              const Divider(height: 20),
              Row(
                children: [
                  Expanded(child: Text(t.cartAllHitProbModel, style: const TextStyle(color: AppColors.textSub))),
                  Text(pct(combinedProb(legs), digits: combinedProb(legs) < 0.1 ? 1 : 0),
                      style: const TextStyle(fontWeight: FontWeight.w800)),
                ],
              ),
            ],
            const SizedBox(height: 10),
            Text(
              t.cartNoBetting,
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12, height: 1.4),
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: const TextStyle(color: AppColors.loss, fontSize: 12.5)),
            ],
            const SizedBox(height: 12),
            FilledButton(
              onPressed: legs.isEmpty || _saving ? null : _save,
              child: Text(_saving ? t.cartSaving : t.cartSave),
            ),
          ],
        ),
      ),
    );
  }
}
