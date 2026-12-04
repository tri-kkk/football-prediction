import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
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
import '../domain/match_detail.dart';
import '../domain/match_signal.dart';
import 'widgets/prob_bar.dart';

/// 경기 상세: 요약 · 전력 · 시장 탭 + 하단 고정 행동 바.
/// 요약·시장의 시그널/확률은 목록 데이터로 바로 그리고, 폼·상대 전적·순위·배당 추이는
/// GET /api/coach/match/[id](멤버십 전용)에서 불러온다.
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
    return Scaffold(appBar: AppBar(title: const Text('경기')), body: body);
  }
}

const _muted = TextStyle(color: AppColors.textMuted, fontSize: 12.5);
const _digits = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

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

  /// 질문을 코치 입력창에 채우기만 한다. 보내기(메시지 1회 사용)는 사용자가 결정한다.
  void _askCoach(BuildContext context, WidgetRef ref) {
    ref.read(chatControllerProvider.notifier).prefill(ChatPrefill(
          text: '${match.home} vs ${match.away} 시그널 어때?',
          matchId: match.matchId,
          label: '${match.home} vs ${match.away}',
        ));
    context.go('/chat');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final m = match;
    final header = Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('${leagueLabel(m.league)} · ${kickoffLabel(m.kickoff)}${m.round != null ? ' · ${m.round}' : ''}', style: _muted),
          const SizedBox(height: 6),
          Text('${m.home} vs ${m.away}',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
        ],
      ),
    );

    if (m.locked) {
      return Column(children: [
        header,
        const Expanded(child: ErrorPanel(error: ApiException('멤버십 전용', statusCode: 402))),
      ]);
    }

    final detail = ref.watch(matchDetailProvider(m.matchId));
    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          header,
          const TabBar(tabs: [Tab(text: '요약'), Tab(text: '전력'), Tab(text: '시장')]),
          Expanded(
            child: TabBarView(
              children: [
                _SummaryTab(match: m, detail: detail),
                _StrengthTab(detail: detail, onRetry: () => ref.invalidate(matchDetailProvider(m.matchId))),
                _MarketTab(match: m, detail: detail),
              ],
            ),
          ),
          _ActionBar(
            onRecord: m.started ? null : () => _openBetSheet(context),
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
    final s = m.signal;
    final d = detail.value;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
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
                const Text('시장도 이 쪽을 유력하게 봐요 · 그만큼 배당은 낮아요', style: _muted),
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
                  style: _muted,
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: '한눈에',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ProbBar(m.model),
              const SizedBox(height: 12),
              if (d != null) ...[
                _FormLine(label: '${m.home} 최근 5경기', items: d.homeForm),
                const SizedBox(height: 6),
                _FormLine(label: '${m.away} 최근 5경기', items: d.awayForm),
                if (d.h2h.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    '상대 전적 최근 ${d.h2h.length}경기 · ${m.home} ${d.h2hSummary.home}승 ${d.h2hSummary.draw}무 ${d.h2hSummary.away}패',
                    style: const TextStyle(color: AppColors.textSub, fontSize: 13),
                  ),
                ],
                const SizedBox(height: 6),
                const Text('폼·상대 전적·순위 자세히는 전력 탭에서 볼 수 있어요.', style: _muted),
              ] else
                _DetailState(detail: detail, compact: true),
            ],
          ),
        ),
        if (d != null) ...[
          const SizedBox(height: 12),
          _Section(
            title: '부상자 · 득점 선두',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _KeyValue('${m.home} 부상', d.injuries.home.isEmpty ? '없음' : d.injuries.home.join(', ')),
                _KeyValue('${m.away} 부상', d.injuries.away.isEmpty ? '없음' : d.injuries.away.join(', ')),
                _KeyValue('득점 선두', _scorers(m, d)),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        const Text('추천라인은 확률에 근거한 참고 정보예요. 수익을 보장하지 않아요.', style: _muted, textAlign: TextAlign.center),
      ],
    );
  }

  static String _scorers(MatchSignal m, MatchDetail d) {
    String one(String team, TopScorer? t) =>
        t?.name == null ? '$team 정보 없음' : '$team ${t!.name}${t.goals != null ? ' ${t.goals}골' : ''}';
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
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        _Section(
          title: '최근 5경기 폼',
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
                      Text(f.isHome ? '홈' : '원정', style: _muted),
                      const SizedBox(width: 12),
                      SizedBox(width: 40, child: Text(f.score, textAlign: TextAlign.right, style: _digits)),
                    ]),
                  ),
                if (list.isEmpty) const Text('최근 경기 정보가 없어요.', style: _muted),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: '상대 전적 (최근 ${d.h2h.length}경기)',
          child: d.h2h.isEmpty
              ? const Text('맞대결 기록이 없어요.', style: _muted)
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('홈팀 기준 ${d.h2hSummary.home}승 ${d.h2hSummary.draw}무 ${d.h2hSummary.away}패',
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
          title: '리그 순위 · 득실',
          trailing: Text(st.isPrevious ? '직전 시즌 기준' : '${st.season ?? ''} 시즌', style: _muted),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _CompareRow(label: '순위', home: _n(st.home?.rank, suffix: '위'), away: _n(st.away?.rank, suffix: '위')),
              _CompareRow(label: '승점', home: _n(st.home?.points), away: _n(st.away?.points)),
              _CompareRow(label: '득/실', home: '${_n(st.home?.gf)}/${_n(st.home?.ga)}', away: '${_n(st.away?.gf)}/${_n(st.away?.ga)}'),
              _CompareRow(label: '홈 성적 · 원정 성적', home: _wdl(st.home?.homeRec), away: _wdl(st.away?.awayRec)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: '팀 스탯',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('모델 기준 · 여러 시즌 합산', style: _muted),
              const SizedBox(height: 4),
              _CompareRow(label: '경기당 득점', home: _f(ks.home?.gpg), away: _f(ks.away?.gpg)),
              _CompareRow(label: '경기당 실점', home: _f(ks.home?.gapg), away: _f(ks.away?.gapg)),
              _CompareRow(label: '선제골 시 승률', home: pct(ks.home?.fgWinRate, digits: 0), away: pct(ks.away?.fgWinRate, digits: 0)),
              const Divider(height: 20),
              Text(
                '${st.isPrevious ? '직전 시즌' : '이번 시즌'}${deep.home?.played != null ? ' · ${deep.home!.played}경기' : ''}',
                style: _muted,
              ),
              const SizedBox(height: 4),
              _CompareRow(label: '클린시트', home: _n(deep.home?.cleanSheet), away: _n(deep.away?.cleanSheet)),
              _CompareRow(label: '무득점 경기', home: _n(deep.home?.failedToScore), away: _n(deep.away?.failedToScore)),
              _CompareRow(label: '최다 연승', home: _n(deep.home?.streakWin), away: _n(deep.away?.streakWin)),
              _CompareRow(label: '최다 연패', home: _n(deep.home?.streakLose), away: _n(deep.away?.streakLose)),
              _CompareRow(label: '주 포메이션', home: deep.home?.formation ?? '-', away: deep.away?.formation ?? '-'),
              _CompareRow(label: '득점 많은 시간대', home: deep.home?.goalPeak ?? '-', away: deep.away?.goalPeak ?? '-'),
            ],
          ),
        ),
      ],
    );
  }

  static String _n(int? v, {String suffix = ''}) => v == null ? '-' : '$v$suffix';
  static String _f(double? v) => v == null ? '-' : v.toStringAsFixed(2);
  static String _wdl(({int w, int d, int l})? r) => r == null ? '-' : '${r.w}-${r.d}-${r.l}';
  static String _date(DateTime? d) =>
      d == null ? '-' : '${d.year}.${d.month.toString().padLeft(2, '0')}.${d.day.toString().padLeft(2, '0')}';
}

// ── 시장 ──

class _MarketTab extends StatelessWidget {
  const _MarketTab({required this.match, required this.detail});

  final MatchSignal match;
  final AsyncValue<MatchDetail> detail;

  @override
  Widget build(BuildContext context) {
    final m = match;
    final d = detail.value;
    final range = d?.trendRange;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        _Section(
          title: '모델 vs 시장',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ProbBar(m.model),
              const SizedBox(height: 12),
              const _OutcomeHeader(),
              for (final p in Pick.values) _OutcomeRow(match: m, pick: p),
              const SizedBox(height: 8),
              const Text(
                '시장 확률은 배당에서 마진을 비례로 뺀 값이에요. 모델−시장은 좋고 나쁨이 아니라 차이예요.',
                style: _muted,
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Section(
          title: '배당 추이',
          child: range == null
              ? (d == null ? _DetailState(detail: detail, compact: true) : const Text('배당 변동 기록이 아직 부족해요.', style: _muted))
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final (label, o, n) in [
                      ('홈승', range.open.h, range.now.h),
                      ('무승부', range.open.d, range.now.d),
                      ('원정승', range.open.a, range.now.a),
                    ])
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(children: [
                          SizedBox(width: 56, child: Text(label)),
                          Expanded(child: Text('시가 ${pct(o)} → ${pct(n)}', style: _digits)),
                          Text(_delta(n - o), style: _digits.copyWith(color: AppColors.textSub)),
                        ]),
                      ),
                    const SizedBox(height: 6),
                    Text(
                      [
                        '기록 ${d!.trend.length}회',
                        if (range.open.t != null && range.now.t != null)
                          '${kickoffLabel(range.open.t!)} → ${kickoffLabel(range.now.t!)}',
                        '시장 확률이 오르면 그만큼 배당은 낮아져요.',
                      ].join(' · '),
                      style: _muted,
                    ),
                  ],
                ),
        ),
        if (d?.toto case final t?) ...[
          const SizedBox(height: 12),
          _Section(
            title: '국내 구매 비율 (와이즈토토)',
            trailing: t.total > 0 ? Text('총 ${NumberFormat('#,###').format(t.total)}표', style: _muted) : null,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('구매자 선택 비율이에요. 적중률·모델과 무관해요.', style: _muted),
                const SizedBox(height: 8),
                // 서버 값은 0~100(%)
                Text(
                  '홈 ${t.home.toStringAsFixed(1)}% · 무 ${t.draw.toStringAsFixed(1)}% · 원정 ${t.away.toStringAsFixed(1)}%',
                  style: _digits,
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  static String _delta(double v) {
    final pp = v * 100;
    return '${pp > 0 ? '+' : ''}${pp.toStringAsFixed(1)}%p';
  }
}

// ── 공통 ──

/// 상세 API 상태: 로딩 / 멤버십 전용 / 오류.
class _DetailState extends StatelessWidget {
  const _DetailState({required this.detail, this.onRetry, this.compact = false});

  final AsyncValue<MatchDetail> detail;
  final VoidCallback? onRetry;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final err = detail.error;
    if (err == null) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
      );
    }
    final member = err is ApiException && err.isMembershipRequired;
    if (compact) {
      return Text(member ? '폼·상대 전적·배당 추이는 멤버십에서 볼 수 있어요.' : '상세 정보를 불러오지 못했어요.', style: _muted);
    }
    if (member) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(32),
          child: Text('최근 폼·상대 전적·순위·팀 스탯은\nTrendCoach 멤버십에서 볼 수 있어요.',
              textAlign: TextAlign.center, style: TextStyle(color: AppColors.textMuted, height: 1.5)),
        ),
      );
    }
    return ErrorPanel(error: err, onRetry: onRetry);
  }
}

class _ActionBar extends StatelessWidget {
  const _ActionBar({required this.onRecord, required this.onAsk});

  final VoidCallback? onRecord;
  final VoidCallback onAsk;

  @override
  Widget build(BuildContext context) {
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
                child: FilledButton.icon(
                  onPressed: onRecord,
                  icon: const Icon(Icons.edit_note),
                  label: const Text('기록하기'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onAsk,
                  icon: const Icon(Icons.chat_bubble_outline, size: 18),
                  label: const Text('코치에게 묻기'),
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
    final (text, color) = switch (result) {
      'W' => ('승', AppColors.win),
      'L' => ('패', AppColors.loss),
      _ => ('무', AppColors.textMuted),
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

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          SizedBox(width: 56, child: Text(pick.label)),
          Expanded(child: Text(pct(model), style: _digits)),
          Expanded(child: Text(pct(market), style: _digits.copyWith(color: AppColors.textMuted))),
          SizedBox(
            width: 64,
            child: Text(
              gapPp == null ? '-' : '${gapPp > 0 ? '+' : ''}${gapPp.toStringAsFixed(1)}%p',
              textAlign: TextAlign.right,
              // 이견은 좋다/나쁘다가 아니라 차이일 뿐이라 중립색으로만 쓴다.
              style: _digits.copyWith(color: AppColors.textSub),
            ),
          ),
          SizedBox(width: 48, child: Text(odds(match.odds.of(pick)), textAlign: TextAlign.right, style: _digits)),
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
