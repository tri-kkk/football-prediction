/// 코치 리그 목록 — 서버 lib/ksmModel.ts LEAGUES 에서 2부(lib/coachTier.ts SECOND_TIER)를 뺀 것.
/// 리그 선택 시트는 [LeagueRegion] 순서·묶음 그대로 보여 준다.
library;

/// 화면 이름은 l10n/labels.dart (LeagueRegionLabels).
enum LeagueRegion { big5, europe, asia, americas, africa }

class LeagueInfo {
  const LeagueInfo(this.code, this.short, this.name, this.en, this.shortEn, this.flag, this.region);

  final String code;

  /// 칩에 쓰는 짧은 이름(한국어)
  final String short;

  /// 화면에 쓰는 이름(한국어)
  final String name;

  /// 영어 이름 · 영어 짧은 이름. 화면 언어에 맞게 고르는 건 context.leagueName / leagueShort.
  final String en;
  final String shortEn;
  final String flag;
  final LeagueRegion region;

  /// 검색: 한글 이름·짧은 이름·영문(짧은 이름 포함)·코드 어디든 포함되면 맞음(대소문자·공백 무시).
  bool matches(String query) {
    final q = query.toLowerCase().replaceAll(' ', '');
    if (q.isEmpty) return true;
    return [code, short, name, en, shortEn].any((t) => t.toLowerCase().replaceAll(' ', '').contains(q));
  }
}

const leagueCatalog = <LeagueInfo>[
  LeagueInfo('PL', 'EPL', '프리미어리그', 'Premier League', 'EPL', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', LeagueRegion.big5),
  LeagueInfo('PD', '라리가', '라리가', 'La Liga', 'LaLiga', '🇪🇸', LeagueRegion.big5),
  LeagueInfo('BL1', '분데스', '분데스리가', 'Bundesliga', 'Bundesliga', '🇩🇪', LeagueRegion.big5),
  LeagueInfo('SA', '세리에A', '세리에A', 'Serie A', 'Serie A', '🇮🇹', LeagueRegion.big5),
  LeagueInfo('FL1', '리그1', '리그1', 'Ligue 1', 'Ligue 1', '🇫🇷', LeagueRegion.big5),
  LeagueInfo('DED', '에레디비시', '에레디비시', 'Eredivisie', 'Eredivisie', '🇳🇱', LeagueRegion.europe),
  LeagueInfo('PPL', '프리메이라', '프리메이라리가', 'Primeira Liga', 'Primeira', '🇵🇹', LeagueRegion.europe),
  LeagueInfo('TSL', '튀르키예', '쉬페르리그', 'Super Lig', 'Süper Lig', '🇹🇷', LeagueRegion.europe),
  LeagueInfo('JPL', '벨기에', '벨기에 프로리그', 'Belgian Pro League', 'Belgium', '🇧🇪', LeagueRegion.europe),
  LeagueInfo('SPL', '스코틀랜드', '스코틀랜드 프리미어십', 'Scottish Premiership', 'Scotland', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', LeagueRegion.europe),
  LeagueInfo('ABL', '오스트리아', '오스트리아 분데스리가', 'Austrian Bundesliga', 'Austria', '🇦🇹', LeagueRegion.europe),
  LeagueInfo('SSL', '스위스', '스위스 슈퍼리그', 'Swiss Super League', 'Switzerland', '🇨🇭', LeagueRegion.europe),
  LeagueInfo('DSL', '덴마크', '덴마크 수페르리가', 'Danish Superliga', 'Denmark', '🇩🇰', LeagueRegion.europe),
  LeagueInfo('GSL', '그리스', '그리스 슈퍼리그', 'Greek Super League', 'Greece', '🇬🇷', LeagueRegion.europe),
  LeagueInfo('KL1', 'K리그1', 'K리그1', 'K League 1', 'K League 1', '🇰🇷', LeagueRegion.asia),
  LeagueInfo('J1', 'J1', 'J1리그', 'J1 League', 'J1', '🇯🇵', LeagueRegion.asia),
  LeagueInfo('CSL', '중국', '중국 슈퍼리그', 'Chinese Super League', 'China', '🇨🇳', LeagueRegion.asia),
  LeagueInfo('SAL', '사우디', '사우디 프로리그', 'Saudi Pro League', 'Saudi', '🇸🇦', LeagueRegion.asia),
  LeagueInfo('ALG', 'A리그', 'A리그', 'A-League', 'A-League', '🇦🇺', LeagueRegion.asia),
  LeagueInfo('MLS', 'MLS', 'MLS', 'MLS', 'MLS', '🇺🇸', LeagueRegion.americas),
  LeagueInfo('LMX', '리가MX', '리가 MX', 'Liga MX', 'Liga MX', '🇲🇽', LeagueRegion.americas),
  LeagueInfo('BSA', '브라질', '브라질 세리에A', 'Brasileirão', 'Brazil', '🇧🇷', LeagueRegion.americas),
  LeagueInfo('ARG', '아르헨티나', '아르헨티나 리가', 'Liga Profesional', 'Argentina', '🇦🇷', LeagueRegion.americas),
  LeagueInfo('EGY', '이집트', '이집트 프리미어리그', 'Egyptian Premier League', 'Egypt', '🇪🇬', LeagueRegion.africa),
  LeagueInfo('RSA', '남아공', '남아공 프리미어리그', 'South African Premiership', 'South Africa', '🇿🇦', LeagueRegion.africa),
  LeagueInfo('MAR', '모로코', '모로코 보톨라', 'Botola Pro', 'Morocco', '🇲🇦', LeagueRegion.africa),
];

final leagueByCode = {for (final l in leagueCatalog) l.code: l};

/// 즐겨찾기를 한 번도 정하지 않았을 때 칩으로 보여 줄 리그.
const defaultFavoriteLeagues = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'KL1'];
