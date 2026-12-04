import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../domain/leagues.dart';

const _key = 'favorite_leagues';

/// 경기 목록 상단 칩으로 보여 줄 즐겨찾기 리그(기기에만 저장).
/// 한 번도 고르지 않았으면 [defaultFavoriteLeagues]. 모두 해제하면 빈 목록 그대로 둔다.
class FavoriteLeagues extends Notifier<List<String>> {
  @override
  List<String> build() {
    _load();
    return defaultFavoriteLeagues;
  }

  Future<void> _load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getStringList(_key);
      if (saved != null) state = saved.where(leagueByCode.containsKey).toList();
    } catch (_) {
      // 저장소를 못 읽으면 기본값 유지
    }
  }

  bool isFavorite(String code) => state.contains(code);

  /// 별표 토글. 순서는 리그 목록 순서를 따른다(누른 순서와 무관하게 칩 순서가 일정하게).
  Future<void> toggle(String code) async {
    final next = {...state};
    if (!next.remove(code)) next.add(code);
    state = [
      for (final l in leagueCatalog)
        if (next.contains(l.code)) l.code,
    ];
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(_key, state);
    } catch (_) {}
  }
}

final favoriteLeaguesProvider = NotifierProvider<FavoriteLeagues, List<String>>(FavoriteLeagues.new);
