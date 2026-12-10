import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../picks/presentation/widgets/pick_cart_bar.dart';
import '../application/favorite_leagues.dart';
import '../data/matches_repository.dart';
import '../domain/leagues.dart';
import '../domain/match_signal.dart';
import 'widgets/league_picker_sheet.dart';
import 'widgets/match_tile.dart';
import '../../../l10n/l10n.dart';
import '../../../l10n/labels.dart';

/// 공개 픽만, 매우 유력 먼저 → 같은 단계는 시작 시간순.
List<MatchSignal> publicPicks(List<MatchSignal> matches) {
  final out = matches.where((m) => m.pick?.isPublic ?? false).toList();
  out.sort((a, b) {
    final t = (b.pick!.isStrong ? 1 : 0) - (a.pick!.isStrong ? 1 : 0);
    return t != 0 ? t : a.kickoff.compareTo(b.kickoff);
  });
  return out;
}

/// 리그별 경기 수(전체 목록에서 센다).
Map<String, int> leagueCounts(List<MatchSignal> matches) {
  final c = <String, int>{};
  for (final m in matches) {
    c[m.league] = (c[m.league] ?? 0) + 1;
  }
  return c;
}

class MatchesScreen extends ConsumerStatefulWidget {
  const MatchesScreen({super.key});

  @override
  ConsumerState<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends ConsumerState<MatchesScreen> {
  String _league = 'ALL';

  void _select(String code) => setState(() => _league = code);

  @override
  Widget build(BuildContext context) {
    // 전체를 한 번 받아 리그는 앱에서 거른다(비회원 맛보기도 리그별 1경기라 결과가 같음) → 리그 전환이 즉시.
    final value = ref.watch(matchesProvider('ALL'));
    // 공개 픽(매우 유력·유력)만 보여 준다.
    final picks = publicPicks(value.value?.matches ?? const []);
    final counts = leagueCounts(picks);

    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.matchesTitle),
        actions: [
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Column(
        children: [
          // 비회원(잠금)에게는 리그 줄을 숨긴다
          if (value.value?.member ?? true)
          LeagueChipBar(
            selected: _league,
            counts: value.hasValue ? counts : null,
            onSelect: _select,
            onOpenPicker: () async {
              final picked = await showLeaguePicker(context, selected: _league, counts: value.hasValue ? counts : null);
              if (picked != null) _select(picked);
            },
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(matchesProvider('ALL').future),
              child: AsyncView(
                value: value,
                onRetry: () => ref.invalidate(matchesProvider('ALL')),
                data: (r) {
                  final all = publicPicks(r.matches);
                  return _MatchList(
                    result: r,
                    matches: _league == 'ALL' ? all : all.where((m) => m.league == _league).toList(),
                    league: _league,
                  );
                },
              ),
            ),
          ),
          const PickCartBar(),
        ],
      ),
    );
  }
}

/// 상단 리그 줄: 전체 · (즐겨찾기 밖에서 고른 리그) · 즐겨찾기 리그 칩 | 오른쪽 고정 "리그" 버튼.
/// 고른 칩이 화면 밖이면 가운데로 스크롤한다.
class LeagueChipBar extends ConsumerStatefulWidget {
  const LeagueChipBar({
    super.key,
    required this.selected,
    required this.counts,
    required this.onSelect,
    required this.onOpenPicker,
  });

  final String selected;

  /// null 이면 아직 불러오는 중(숫자 숨김)
  final Map<String, int>? counts;
  final ValueChanged<String> onSelect;
  final VoidCallback onOpenPicker;

  @override
  ConsumerState<LeagueChipBar> createState() => _LeagueChipBarState();
}

class _LeagueChipBarState extends ConsumerState<LeagueChipBar> {
  final _keys = <String, GlobalKey>{};

  GlobalKey _keyFor(String code) => _keys.putIfAbsent(code, GlobalKey.new);

  @override
  void didUpdateWidget(LeagueChipBar old) {
    super.didUpdateWidget(old);
    if (old.selected != widget.selected) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _keys[widget.selected]?.currentContext;
        if (ctx != null && ctx.mounted) {
          Scrollable.ensureVisible(
            ctx,
            alignment: 0.5,
            duration: const Duration(milliseconds: 250),
            curve: Curves.easeOut,
          );
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final favs = ref.watch(favoriteLeaguesProvider);
    final counts = widget.counts;
    final selected = widget.selected;
    final total = counts?.values.fold<int>(0, (a, b) => a + b);
    final codes = [if (selected != 'ALL' && !favs.contains(selected)) selected, ...favs];

    return SizedBox(
      height: 48,
      child: Row(
        children: [
          Expanded(
            // 칩은 최대 30여 개라 한 번에 그린다(ensureVisible 이 화면 밖 칩도 찾도록).
            // 오른쪽 끝을 흐리게 해서 칩이 더 있다는 걸 보여 줌
            child: ShaderMask(
              blendMode: BlendMode.dstIn,
              shaderCallback: (r) => const LinearGradient(
                colors: [Colors.white, Colors.white, Colors.transparent],
                stops: [0, 0.92, 1],
              ).createShader(r),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 6, 20, 6),
                child: Row(
                  children: [
                    _LeagueChip(
                      key: _keyFor('ALL'),
                      label: context.l10n.matchesAll,
                      count: total,
                      selected: selected == 'ALL',
                      onTap: () => widget.onSelect('ALL'),
                    ),
                    for (final code in codes)
                      if (leagueByCode[code] case final l?)
                        KeyedSubtree(
                          key: ValueKey('chip-$code'),
                          child: _LeagueChip(
                            key: _keyFor(code),
                            label: '${l.flag} ${context.leagueShort(l)}',
                            count: counts == null ? null : counts[code] ?? 0,
                            selected: selected == code,
                            onTap: () => widget.onSelect(code),
                          ),
                        ),
                  ],
                ),
              ),
            ),
          ),
          Container(width: 0.6, height: 24, color: AppColors.border),
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 0, 10, 0),
            child: TextButton.icon(
              key: const ValueKey('league-picker'),
              onPressed: widget.onOpenPicker,
              icon: const Icon(Icons.tune, size: 18),
              label: Text(context.l10n.matchesLeagueCount(leagueCatalog.length)),
              style: TextButton.styleFrom(
                foregroundColor: AppColors.textSub,
                padding: const EdgeInsets.symmetric(horizontal: 10),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LeagueChip extends StatelessWidget {
  const _LeagueChip({super.key, required this.label, required this.count, required this.selected, required this.onTap});

  final String label;
  final int? count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final empty = count == 0;
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: ChoiceChip(
        showCheckmark: false,
        selected: selected,
        onSelected: (_) => onTap(),
        label: Text.rich(
          TextSpan(
            children: [
              TextSpan(
                text: label,
                style: TextStyle(color: empty && !selected ? AppColors.textMuted : null),
              ),
              if (count != null)
                TextSpan(
                  text: ' $count',
                  style: TextStyle(
                    color: selected ? AppColors.text : AppColors.textMuted,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MatchList extends StatelessWidget {
  const _MatchList({required this.result, required this.matches, required this.league});

  final MatchesResult result;
  final List<MatchSignal> matches;
  final String league;

  @override
  Widget build(BuildContext context) {
    if (!result.member) return PicksLocked(revealHours: result.revealHours);
    if (matches.isEmpty) {
      final next = result.nextRevealAt;
      final l = context.l10n;
      final text = league != 'ALL'
          ? l.matchesEmptyLeague(context.leagueName(league))
          : next != null
              ? l.matchesEmptyNext(kickoffLabel(next, l.localeName))
              : l.matchesEmptyRule(result.revealHours);
      return ListView(
        children: [
          const SizedBox(height: 120),
          Center(
            child: Text(text, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.textMuted, height: 1.5)),
          ),
        ],
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      itemCount: matches.length,
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (_, i) => MatchTile(match: matches[i]),
    );
  }
}

/// 회원제 잠금: 비회원에게 다가오는 픽 대신 보여 주는 안내. 지난 결과는 성적표에서 누구나.
class PicksLocked extends StatelessWidget {
  const PicksLocked({super.key, this.revealHours = 72});

  final int revealHours;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
      children: [
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF1F2B3D), Color(0xFF15191F)]),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppColors.accent.withValues(alpha: 0.3)),
          ),
          child: Column(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(color: AppColors.accent.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(14)),
                child: const Icon(Icons.lock_outline, color: Color(0xFF79B0F0)),
              ),
              const SizedBox(height: 12),
              Text(context.l10n.lockedTitle, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Text(
                context.l10n.lockedBody(revealHours),
                textAlign: TextAlign.center,
                style: const TextStyle(color: Color(0xFFAEBCCD), fontSize: 13, height: 1.55),
              ),
              const SizedBox(height: 16),
              FilledButton(onPressed: () => context.push('/intro?mode=paywall'), child: Text(context.l10n.commonViewMembership)),
              const SizedBox(height: 6),
              TextButton(onPressed: () => context.go('/record'), child: Text(context.l10n.commonSeeRecordFirst)),
            ],
          ),
        ),
      ],
    );
  }
}
