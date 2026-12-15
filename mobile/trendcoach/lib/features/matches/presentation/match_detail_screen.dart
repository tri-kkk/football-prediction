import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/util/format.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/signal_loader.dart';
import '../../../l10n/l10n.dart';
import '../../../l10n/labels.dart';
import '../../chat/application/chat_controller.dart';
import '../../picks/application/pick_cart.dart';
import '../../picks/presentation/widgets/pick_cart_bar.dart';
import '../data/matches_repository.dart';
import '../domain/match_detail.dart';
import '../domain/match_signal.dart';
import 'widgets/pick_line.dart';
import 'widgets/prob_bar.dart';

/// 경기 상세: 요약 · 전력 탭 + 하단 고정 행동 바(내 픽 담기 · 코치에게 묻기).
/// 픽·확률은 목록 데이터로 바로 그리고, 폼·상대 전적·순위는
/// GET /api/coach/match/[id](멤버십 전용)에서 불러온다. 배당은 보여 주지 않는다.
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
        loadingLines: (l) => [l.loadingMatches1, l.loadingAlmost],
        data: (r) {
          final m = r.matches.where((x) => x.matchId == matchId).firstOrNull;
          return m == null
              ? Center(child: Text(context.l10n.detailNotFound, style: const TextStyle(color: AppColors.textMuted)))
              : _Detail(match: m);
        },
      );
    }
    return Scaffold(appBar: AppBar(title: Text(context.l10n.detailTitle)), body: body);
  }
}

const _muted = TextStyle(color: AppColors.textMuted, fontSize: 12.5);
const _digits = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

class _Detail extends ConsumerWidget {
  const _Detail({required this.match});

  final MatchSignal match;

  /// 내 픽 바구니에 담기/빼기. 담으면 바구니 확인으로 바로 갈 수 있게 알려 준다.
  void _toggleCart(BuildContext context, WidgetRef ref) {
    final cart = ref.read(pickCartProvider.notifier);
    final had = cart.contains(match.matchId);
    final l = context.l10n;
    if (!cart.toggle(match)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.detailCartLimit(maxCartLegs))),
      );
      return;
    }
    final n = ref.read(pickCartProvider).length;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(had ? l.detailRemovedFromPicks : l.detailAddedToPicks(n)),
        action: had || n == 0 ? null : SnackBarAction(label: l.commonConfirm, onPressed: () => showPickCartSheet(context)),
      ));
  }

  /// 질문을 코치 입력창에 채우기만 한다. 보내기(메시지 1회 사용)는 사용자가 결정한다.
  void _askCoach(BuildContext context, WidgetRef ref) {
    ref.read(chatControllerProvider.notifier).prefill(ChatPrefill(
          text: context.l10n.chatAskWhy(match.home, match.away),
          matchId: match.matchId,
          label: '${match.home} vs ${match.away}',
        ));
    context.go('/chat');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final m = match;
    final l = context.l10n;
    final header = Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('${context.leagueName(m.league)} · ${kickoffLabel(m.kickoff, l.localeName)}${m.round != null ? ' · ${m.round}' : ''}', style: _muted),
          const SizedBox(height: 6),
          Text('${m.home} vs ${m.away}',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
        ],
      ),
    );

    if (m.locked) {
      return Column(children: [
        header,
        const Expanded(child: ErrorPanel(error: ApiException(null, statusCode: 402))),
      ]);
    }

    final detail = ref.watch(matchDetailProvider(m.matchId));
    return DefaultTabController(
      length: 2,
      child: Column(
        children: [
          header,
          TabBar(tabs: [Tab(text: l.detailTabSummary), Tab(text: l.detailTabStrength)]),
          Expanded(
            child: TabBarView(
              children: [
                _SummaryTab(match: m, detail: detail),
                _StrengthTab(detail: detail, onRetry: () => ref.invalidate(matchDetailProvider(m.matchId))),
              ],
            ),
          ),
          _ActionBar(
            inCart: ref.watch(pickCartProvider).any((l) => l.matchId == m.matchId),
            onToggle: CartLeg.fromMatch(m) == null ? null : () => _toggleCart(context, ref),
            onAsk: () => _askCoach(context, ref),
          ),
        ],
      ),
    );
  }
}

// ── 요약 ──

class _SummaryTab extends StatelessWidget {
  const _SummaryTab({required this.match, required this.detail});

  final MatchSignal match;
  final AsyncValue<MatchDetail> detail;

  @override
  Widget build(BuildContext context) {
    final m = match;
    final d = detail.value;
    final l = context.l10n;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        _Section(
          title: l.detailSectionPick,
          child: PickLine(match: m, large: true),
        ),
        const SizedBox(height: 12),
        _Section(
          title: l.detailSectionGlance,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ProbBar(m.model),
              const SizedBox(height: 12),
              if (d != null) ...[
                _FormLine(label: l.detailLast5(m.home), items: d.homeForm),
                const SizedBox(height: 6),
                _FormLine(label: l.detailLast5(m.away), items: d.awayForm),
                if (d.h2h.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    l.detailH2hLine(d.h2h.length, m.home, d.h2hSummary.home, d.h2hSummary.draw, d.h2hSummary.away),
                    style: const TextStyle(color: AppColors.textSub, fontSize: 13),
                  ),
                ],
                const SizedBox(height: 6),
                Text(l.detailMoreInStrength, style: _muted),
              ] else
                _DetailState(detail: detail, compact: true),
            ],
          ),
        ),
        if (d != null) ...[
          const SizedBox(height: 12),
          _Section(
            title: l.detailSectionInjuries,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _KeyValue(l.detailInjuries(m.home), d.injuries.home.isEmpty ? l.detailNone : d.injuries.home.join(', ')),
                _KeyValue(l.detailInjuries(m.away), d.injuries.away.isEmpty ? l.detailNone : d.injuries.away.join(', ')),
                _KeyValue(l.detailTopScorers, _scorers(l, m, d)),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        Text(l.commonDisclaimer, style: _muted, textAlign: TextAlign.center),
      ],
    );
  }

  static String _scorers(AppLocalizations l, MatchSignal m, MatchDetail d) {
    String one(String team, TopScorer? t) => t?.name == null
        ? l.detailScorerUnknown(team)
        : t!.goals != null
            ? l.detailScorerGoals(team, t.name!, t.goals!)
            : l.detailScorer(team, t.name!);
    return '${one(m.home, d.topScorer.home)} · ${one(m.away, d.topScorer.away)}';
  }
}

// ── 전력 ──

class _StrengthTab extends StatelessWidget {
  const _StrengthTab({required this.detail, required this.onRetry});

  final AsyncValue<MatchDetail> detail;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final d = detail.value;
    if (d == null) return _DetailState(detail: detail, onRetry: onRetry);
    final st = d.standings;
    final ks = d.ksmStats;
    final deep = d.teamDeep;
    final l = context.l10n;
    String rank(int? r) => r == null ? '-' : l.detailRankValue(r);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        _Section(
          title: l.detailSectionForm,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, list) in [d.homeForm, d.awayForm].indexed) ...[
                if (i > 0) const Divider(height: 20),
                for (final f in list)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 3),
                    child: Row(children: [
                      _FormChip(f.result),
                      const SizedBox(width: 8),
                      Expanded(child: Text('vs ${f.opponent}', overflow: TextOverflow.ellipsis)),
                      Text(f.isHome ? l.detailVenueHome : l.detailVenueAway, style: _muted),
                      const SizedBox(width: 12),
                      SizedBox(width: 40, child: Text(f.score, textAlign: TextAlign.right, style: _digits)),
                    ]),
                  ),
                if (list.isEmpty) Text(l.detailNoRecentMatches, style: _muted),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: l.detailSectionH2h(d.h2h.length),
          child: d.h2h.isEmpty
              ? Text(l.detailNoH2h, style: _muted)
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(l.detailH2hHomeBasis(d.h2hSummary.home, d.h2hSummary.draw, d.h2hSummary.away),
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 8),
                    for (final r in d.h2h)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Row(children: [
                          SizedBox(width: 84, child: Text(_date(r.date), style: _muted)),
                          Expanded(
                            child: Text('${r.home} ${r.homeScore ?? '-'}-${r.awayScore ?? '-'} ${r.away}',
                                overflow: TextOverflow.ellipsis, style: _digits),
                          ),
                        ]),
                      ),
                  ],
                ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: l.detailSectionStandings,
          trailing: Text(st.isPrevious ? l.detailPrevSeason : l.detailSeason('${st.season ?? ''}'), style: _muted),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _CompareRow(label: l.detailRank, home: rank(st.home?.rank), away: rank(st.away?.rank)),
              _CompareRow(label: l.detailPoints, home: _n(st.home?.points), away: _n(st.away?.points)),
              _CompareRow(label: l.detailGoalsForAgainst, home: '${_n(st.home?.gf)}/${_n(st.home?.ga)}', away: '${_n(st.away?.gf)}/${_n(st.away?.ga)}'),
              _CompareRow(label: l.detailHomeAwayRecord, home: _wdl(st.home?.homeRec), away: _wdl(st.away?.awayRec)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: l.detailSectionTeamStats,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(l.detailModelBasis, style: _muted),
              const SizedBox(height: 4),
              _CompareRow(label: l.detailGoalsPerGame, home: _f(ks.home?.gpg), away: _f(ks.away?.gpg)),
              _CompareRow(label: l.detailConcededPerGame, home: _f(ks.home?.gapg), away: _f(ks.away?.gapg)),
              _CompareRow(label: l.detailWinAfterFirstGoal, home: pct(ks.home?.fgWinRate, digits: 0), away: pct(ks.away?.fgWinRate, digits: 0)),
              const Divider(height: 20),
              Text(
                '${st.isPrevious ? l.detailPrevSeasonShort : l.detailThisSeason}${deep.home?.played != null ? ' · ${l.commonMatchCount(deep.home!.played!)}' : ''}',
                style: _muted,
              ),
              const SizedBox(height: 4),
              _CompareRow(label: l.detailCleanSheets, home: _n(deep.home?.cleanSheet), away: _n(deep.away?.cleanSheet)),
              _CompareRow(label: l.detailFailedToScore, home: _n(deep.home?.failedToScore), away: _n(deep.away?.failedToScore)),
              _CompareRow(label: l.detailLongestWinStreak, home: _n(deep.home?.streakWin), away: _n(deep.away?.streakWin)),
              _CompareRow(label: l.detailLongestLossStreak, home: _n(deep.home?.streakLose), away: _n(deep.away?.streakLose)),
              _CompareRow(label: l.detailFormation, home: deep.home?.formation ?? '-', away: deep.away?.formation ?? '-'),
              _CompareRow(label: l.detailGoalPeak, home: deep.home?.goalPeak ?? '-', away: deep.away?.goalPeak ?? '-'),
            ],
          ),
        ),
      ],
    );
  }

  static String _n(int? v) => v == null ? '-' : '$v';
  static String _f(double? v) => v == null ? '-' : v.toStringAsFixed(2);
  static String _wdl(({int w, int d, int l})? r) => r == null ? '-' : '${r.w}-${r.d}-${r.l}';
  static String _date(DateTime? d) =>
      d == null ? '-' : '${d.year}.${d.month.toString().padLeft(2, '0')}.${d.day.toString().padLeft(2, '0')}';
}

class _DetailState extends StatelessWidget {
  const _DetailState({required this.detail, this.onRetry, this.compact = false});

  final AsyncValue<MatchDetail> detail;
  final VoidCallback? onRetry;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final err = detail.error;
    if (err == null) {
      if (compact) {
        return const Padding(
          padding: EdgeInsets.all(16),
          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
        );
      }
      final l = context.l10n;
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 32),
        child: SignalLoader(lines: [l.loadingDetail1, l.loadingAlmost]),
      );
    }
    final member = err is ApiException && err.isMembershipRequired;
    final l = context.l10n;
    if (compact) {
      return Text(member ? l.detailMembersCompact : l.detailLoadFailed, style: _muted);
    }
    if (member) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Text(l.detailMembersFull,
              textAlign: TextAlign.center, style: const TextStyle(color: AppColors.textMuted, height: 1.5)),
        ),
      );
    }
    return ErrorPanel(error: err, onRetry: onRetry);
  }
}

class _ActionBar extends StatelessWidget {
  const _ActionBar({required this.inCart, required this.onToggle, required this.onAsk});

  final bool inCart;

  /// null 이면 담을 수 없는 경기(공개 기준 미달·이미 시작)
  final VoidCallback? onToggle;
  final VoidCallback onAsk;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.border, width: 0.6)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: Row(
            children: [
              Expanded(
                child: inCart
                    ? OutlinedButton.icon(
                        onPressed: onToggle,
                        icon: const Icon(Icons.bookmark, size: 18),
                        label: Text(l.detailInPicksRemove),
                      )
                    : FilledButton.icon(
                        onPressed: onToggle,
                        icon: const Icon(Icons.bookmark_add_outlined, size: 18),
                        label: Text(onToggle == null ? l.detailCannotAdd : l.detailAddToPicks),
                      ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onAsk,
                  icon: const Icon(Icons.chat_bubble_outline, size: 18),
                  label: Text(l.detailAskCoach),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FormLine extends StatelessWidget {
  const _FormLine({required this.label, required this.items});

  final String label;
  final List<FormItem> items;

  @override
  Widget build(BuildContext context) {
    return Row(children: [
      Expanded(child: Text(label, style: const TextStyle(color: AppColors.textSub, fontSize: 13), overflow: TextOverflow.ellipsis)),
      for (final f in items) Padding(padding: const EdgeInsets.only(left: 4), child: _FormChip(f.result)),
      if (items.isEmpty) const Text('-', style: _muted),
    ]);
  }
}

/// 승·무·패 칩. 색만으로 구분하지 않도록 글자를 함께 쓴다.
class _FormChip extends StatelessWidget {
  const _FormChip(this.result);

  final String result;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final (text, color) = switch (result) {
      'W' => (l.formWin, AppColors.win),
      'L' => (l.formLoss, AppColors.loss),
      _ => (l.formDraw, AppColors.textMuted),
    };
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: color.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(6)),
      child: Text(text, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w700)),
    );
  }
}

class _KeyValue extends StatelessWidget {
  const _KeyValue(this.k, this.v);

  final String k;
  final String v;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: 110, child: Text(k, style: _muted, overflow: TextOverflow.ellipsis)),
        Expanded(child: Text(v, style: const TextStyle(fontSize: 13.5))),
      ]),
    );
  }
}

/// 홈 | 항목 | 원정 비교 줄.
class _CompareRow extends StatelessWidget {
  const _CompareRow({required this.label, required this.home, required this.away});

  final String label;
  final String home;
  final String away;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(children: [
        Expanded(child: Text(home, style: _digits.copyWith(fontWeight: FontWeight.w700))),
        Text(label, style: _muted),
        Expanded(child: Text(away, textAlign: TextAlign.right, style: _digits.copyWith(fontWeight: FontWeight.w700))),
      ]),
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
                if (trailing != null) Flexible(child: trailing!),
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
