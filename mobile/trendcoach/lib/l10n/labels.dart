import 'package:material_ui/material_ui.dart';

import '../core/domain/pick.dart';
import '../features/matches/domain/leagues.dart';
import '../features/picks/domain/pick_slip.dart';
import 'l10n.dart';

/// 도메인 값(서버 코드) → 화면 문구. domain 모델은 문구를 들고 있지 않는다.
extension PickLabels on Pick {
  String label(AppLocalizations l) => switch (this) {
        Pick.home => l.pickHome,
        Pick.draw => l.pickDraw,
        Pick.away => l.pickAway,
      };

  /// '리버풀 승' / 'Liverpool win' / 무승부
  String teamLabel(AppLocalizations l, String home, String away) => switch (this) {
        Pick.home => l.pickTeamWin(home),
        Pick.draw => l.pickDraw,
        Pick.away => l.pickTeamWin(away),
      };
}

extension PickResultLabels on PickResult {
  String label(AppLocalizations l) => switch (this) {
        PickResult.open => l.resultOpen,
        PickResult.won => l.resultWon,
        PickResult.lost => l.resultLost,
        PickResult.voided => l.resultVoid,
      };
}

extension LeagueRegionLabels on LeagueRegion {
  String label(AppLocalizations l) => switch (this) {
        LeagueRegion.big5 => l.regionBig5,
        LeagueRegion.europe => l.regionEurope,
        LeagueRegion.asia => l.regionAsia,
        LeagueRegion.americas => l.regionAmericas,
        LeagueRegion.africa => l.regionAfrica,
      };
}

/// 공개 단계: 'strong' | 'likely'
String tierLabel(AppLocalizations l, String? tier) => switch (tier) {
      'strong' => l.tierStrong,
      'likely' => l.tierLikely,
      _ => '',
    };

/// 리그 묶음: 'main' | 'ref_low' | 'ref_small'
String groupLabel(AppLocalizations l, String? group) => switch (group) {
      'main' => l.groupMain,
      'ref_low' => l.groupRefLow,
      'ref_small' => l.groupRefSmall,
      _ => '',
    };

extension LeagueNames on BuildContext {
  /// 화면 언어에 맞는 리그 이름. 모르는 코드면 코드 그대로.
  String leagueName(String? code) {
    if (code == null) return '';
    final info = leagueByCode[code];
    if (info == null) return code;
    return isKorean ? info.name : info.en;
  }

  /// 칩에 쓰는 짧은 리그 이름.
  String leagueShort(LeagueInfo info) => isKorean ? info.short : info.shortEn;
}
