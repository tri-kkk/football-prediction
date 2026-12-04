import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../application/favorite_leagues.dart';
import '../../domain/leagues.dart';

/// 리그 선택 시트. 고른 리그 코드('ALL' 포함)를 돌려주고, 닫기만 하면 null.
Future<String?> showLeaguePicker(BuildContext context, {required String selected, Map<String, int>? counts}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    backgroundColor: AppColors.surface,
    builder: (_) => FractionallySizedBox(
      heightFactor: 0.82,
      child: LeaguePickerSheet(selected: selected, counts: counts),
    ),
  );
}

class LeaguePickerSheet extends ConsumerStatefulWidget {
  const LeaguePickerSheet({super.key, required this.selected, this.counts});

  final String selected;
  final Map<String, int>? counts;

  @override
  ConsumerState<LeaguePickerSheet> createState() => _LeaguePickerSheetState();
}

class _LeaguePickerSheetState extends ConsumerState<LeaguePickerSheet> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final favs = ref.watch(favoriteLeaguesProvider);
    final counts = widget.counts;
    final total = counts?.values.fold<int>(0, (a, b) => a + b);
    final hits = leagueCatalog.where((l) => l.matches(_query)).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 12, 4),
          child: Row(
            children: [
              const Expanded(
                child: Text('리그 선택', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              ),
              Text('★ 누르면 위 칩에 고정', style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
          child: TextField(
            key: const ValueKey('league-search'),
            onChanged: (v) => setState(() => _query = v.trim()),
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search, size: 20),
              hintText: '리그·나라 검색',
              isDense: true,
              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            ),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.only(bottom: 24),
            children: [
              if (_query.isEmpty)
                _Row(
                  flag: '🌐',
                  name: '전체 리그',
                  count: total,
                  selected: widget.selected == 'ALL',
                  onTap: () => Navigator.pop(context, 'ALL'),
                ),
              if (hits.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(
                    child: Text('맞는 리그가 없어요.', style: TextStyle(color: AppColors.textMuted)),
                  ),
                ),
              for (final region in LeagueRegion.values)
                if (hits.where((l) => l.region == region).toList() case final ls when ls.isNotEmpty) ...[
                  _RegionHeader(region.label),
                  for (final l in ls)
                    _Row(
                      key: ValueKey('league-${l.code}'),
                      flag: l.flag,
                      name: l.name,
                      count: counts == null ? null : counts[l.code] ?? 0,
                      selected: widget.selected == l.code,
                      favorite: favs.contains(l.code),
                      onFavorite: () => ref.read(favoriteLeaguesProvider.notifier).toggle(l.code),
                      onTap: () => Navigator.pop(context, l.code),
                    ),
                ],
            ],
          ),
        ),
      ],
    );
  }
}

class _RegionHeader extends StatelessWidget {
  const _RegionHeader(this.label);
  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 16, 20, 4),
    child: Text(
      label.toUpperCase(),
      style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.4),
    ),
  );
}

class _Row extends StatelessWidget {
  const _Row({
    super.key,
    required this.flag,
    required this.name,
    required this.count,
    required this.selected,
    required this.onTap,
    this.favorite,
    this.onFavorite,
  });

  final String flag;
  final String name;
  final int? count;
  final bool selected;
  final VoidCallback onTap;
  final bool? favorite;
  final VoidCallback? onFavorite;

  @override
  Widget build(BuildContext context) {
    final empty = count == 0;
    return InkWell(
      onTap: onTap,
      child: Container(
        color: selected ? AppColors.accent.withValues(alpha: 0.12) : null,
        padding: const EdgeInsets.fromLTRB(20, 4, 8, 4),
        constraints: const BoxConstraints(minHeight: 48),
        child: Row(
          children: [
            SizedBox(width: 28, child: Text(flag, style: const TextStyle(fontSize: 18))),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                name,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: empty ? AppColors.textMuted : AppColors.text,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
            if (count != null)
              Text(
                empty ? '경기 없음' : '$count경기',
                style: TextStyle(
                  color: empty ? AppColors.textMuted : AppColors.textSub,
                  fontSize: 12.5,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            if (selected)
              const Padding(
                padding: EdgeInsets.only(left: 6),
                child: Icon(Icons.check, size: 18, color: AppColors.accent),
              ),
            if (onFavorite != null)
              IconButton(
                tooltip: favorite == true ? '칩에서 빼기' : '칩에 고정',
                onPressed: onFavorite,
                icon: Icon(
                  favorite == true ? Icons.star_rounded : Icons.star_outline_rounded,
                  color: favorite == true ? AppColors.pending : AppColors.textMuted,
                ),
              )
            else
              const SizedBox(width: 48),
          ],
        ),
      ),
    );
  }
}
