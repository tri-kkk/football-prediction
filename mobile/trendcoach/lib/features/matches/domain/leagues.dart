/// 지원 리그 목록 — 서버 lib/ksmModel.ts LEAGUES 와 같은 코드·이름.
/// 리그 선택 시트는 [LeagueRegion] 순서·묶음 그대로 보여 준다.
library;

enum LeagueRegion {
  big5('유럽 빅5', 'Europe · Big 5'),
  europe('유럽 기타', 'Europe · Other'),
  second('유럽 2부', 'Europe · 2nd tier'),
  asia('아시아·오세아니아', 'Asia · Oceania'),
  americas('미주', 'Americas'),
  africa('아프리카', 'Africa');

  const LeagueRegion(this.label, this.labelEn);
  final String label;
  final String labelEn;
}

class LeagueInfo {
  const LeagueInfo(this.code, this.short, this.name, this.en, this.flag, this.region);

  final String code;

  /// 칩에 쓰는 짧은 이름
  final String short;

  /// 화면에 쓰는 이름
  final String name;
  final String en;
  final String flag;
  final LeagueRegion region;

  /// 검색: 한글 이름·짧은 이름·영문·코드 어디든 포함되면 맞음(대소문자·공백 무시).
  bool matches(String query) {
    final q = query.toLowerCase().replaceAll(' ', '');
    if (q.isEmpty) return true;
    return [code, short, name, en].any((t) => t.toLowerCase().replaceAll(' ', '').contains(q));
  }
}

const leagueCatalog = <LeagueInfo>[
  LeagueInfo('PL', 'EPL', '프리미어리그', 'Premier League', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', LeagueRegion.big5),
  LeagueInfo('PD', '라리가', '라리가', 'La Liga', '🇪🇸', LeagueRegion.big5),
  LeagueInfo('BL1', '분데스', '분데스리가', 'Bundesliga', '🇩🇪', LeagueRegion.big5),
  LeagueInfo('SA', '세리에A', '세리에A', 'Serie A', '🇮🇹', LeagueRegion.big5),
  LeagueInfo('FL1', '리그1', '리그1', 'Ligue 1', '🇫🇷', LeagueRegion.big5),
  LeagueInfo('DED', '에레디비시', '에레디비시', 'Eredivisie', '🇳🇱', LeagueRegion.europe),
  LeagueInfo('PPL', '프리메이라', '프리메이라리가', 'Primeira Liga', '🇵🇹', LeagueRegion.europe),
  LeagueInfo('TSL', '튀르키예', '쉬페르리그', 'Super Lig', '🇹🇷', LeagueRegion.europe),
  LeagueInfo('JPL', '벨기에', '벨기에 프로리그', 'Belgian Pro League', '🇧🇪', LeagueRegion.europe),
  LeagueInfo('SPL', '스코틀랜드', '스코틀랜드 프리미어십', 'Scottish Premiership', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', LeagueRegion.europe),
  LeagueInfo('ABL', '오스트리아', '오스트리아 분데스리가', 'Austrian Bundesliga', '🇦🇹', LeagueRegion.europe),
  LeagueInfo('SSL', '스위스', '스위스 슈퍼리그', 'Swiss Super League', '🇨🇭', LeagueRegion.europe),
  LeagueInfo('DSL', '덴마크', '덴마크 수페르리가', 'Danish Superliga', '🇩🇰', LeagueRegion.europe),
  LeagueInfo('GSL', '그리스', '그리스 슈퍼리그', 'Greek Super League', '🇬🇷', LeagueRegion.europe),
  LeagueInfo('ELC', '챔피언십', '챔피언십', 'Championship', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', LeagueRegion.second),
  LeagueInfo('SB', '세리에B', '세리에B', 'Serie B', '🇮🇹', LeagueRegion.second),
  LeagueInfo('FL2', '리그2', '리그2', 'Ligue 2', '🇫🇷', LeagueRegion.second),
  LeagueInfo('BL2', '분데스2', '분데스리가2', '2. Bundesliga', '🇩🇪', LeagueRegion.second),
  LeagueInfo('SD', '라리가2', '라리가2', 'La Liga 2', '🇪🇸', LeagueRegion.second),
  LeagueInfo('KL1', 'K리그1', 'K리그1', 'K League 1', '🇰🇷', LeagueRegion.asia),
  LeagueInfo('KL2', 'K리그2', 'K리그2', 'K League 2', '🇰🇷', LeagueRegion.asia),
  LeagueInfo('J1', 'J1', 'J1리그', 'J1 League', '🇯🇵', LeagueRegion.asia),
  LeagueInfo('J2', 'J2', 'J2리그', 'J2 League', '🇯🇵', LeagueRegion.asia),
  LeagueInfo('CSL', '중국', '중국 슈퍼리그', 'Chinese Super League', '🇨🇳', LeagueRegion.asia),
  LeagueInfo('SAL', '사우디', '사우디 프로리그', 'Saudi Pro League', '🇸🇦', LeagueRegion.asia),
  LeagueInfo('ALG', 'A리그', 'A리그', 'A-League', '🇦🇺', LeagueRegion.asia),
  LeagueInfo('MLS', 'MLS', 'MLS', 'MLS', '🇺🇸', LeagueRegion.americas),
  LeagueInfo('LMX', '리가MX', '리가 MX', 'Liga MX', '🇲🇽', LeagueRegion.americas),
  LeagueInfo('BSA', '브라질', '브라질 세리에A', 'Brasileirão', '🇧🇷', LeagueRegion.americas),
  LeagueInfo('ARG', '아르헨티나', '아르헨티나 리가', 'Liga Profesional', '🇦🇷', LeagueRegion.americas),
  LeagueInfo('EGY', '이집트', '이집트 프리미어리그', 'Egyptian Premier League', '🇪🇬', LeagueRegion.africa),
  LeagueInfo('RSA', '남아공', '남아공 프리미어리그', 'South African Premiership', '🇿🇦', LeagueRegion.africa),
  LeagueInfo('MAR', '모로코', '모로코 보톨라', 'Botola Pro', '🇲🇦', LeagueRegion.africa),
];

final leagueByCode = {for (final l in leagueCatalog) l.code: l};

/// 즐겨찾기를 한 번도 정하지 않았을 때 칩으로 보여 줄 리그.
const defaultFavoriteLeagues = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'KL1'];
