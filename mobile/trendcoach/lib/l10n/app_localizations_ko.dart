// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Korean (`ko`).
class AppLocalizationsKo extends AppLocalizations {
  AppLocalizationsKo([String locale = 'ko']) : super(locale);

  @override
  String get appTitle => 'TrendCoach';

  @override
  String get commonRetry => '다시 시도';

  @override
  String get commonClose => '닫기';

  @override
  String get commonConfirm => '확인';

  @override
  String get commonViewMembership => '멤버십 보기';

  @override
  String get commonSeeRecordFirst => '성적표 먼저 보기';

  @override
  String commonMatchCount(int count) {
    return '$count경기';
  }

  @override
  String commonMatchCountFormatted(String count) {
    return '$count경기';
  }

  @override
  String get commonDisclaimer => '픽은 모델 확률에 근거한 참고 정보예요. 결과를 보장하지 않아요.';

  @override
  String get navCoach => '코치';

  @override
  String get navMatches => '경기';

  @override
  String get navMyPicks => '내 픽';

  @override
  String get navRecord => '성적표';

  @override
  String get errorBadResponse => '응답 형식이 올바르지 않아요.';

  @override
  String get errorTimeout => '서버 응답이 늦어요. 잠시 후 다시 시도해 주세요.';

  @override
  String get errorOffline => '인터넷 연결을 확인해 주세요.';

  @override
  String get errorUnknown => '요청을 처리하지 못했어요.';

  @override
  String get errorLoginTitle => '로그인이 필요해요';

  @override
  String get errorLoginBody => '소셜 로그인은 다음 단계에서 붙여요. 지금은 설정에서 개발용 토큰을 넣어 주세요.';

  @override
  String get errorOpenSettings => '설정 열기';

  @override
  String get errorMembershipTitle => '멤버십 전용이에요';

  @override
  String get errorMembershipBody => 'TrendCoach 멤버십에 가입하면 기록과 리포트를 쓸 수 있어요.';

  @override
  String get errorLoadTitle => '불러오지 못했어요';

  @override
  String get errorTryLater => '잠시 후 다시 시도해 주세요.';

  @override
  String get chatWelcome =>
      '유력 경기와 근거, 성적표, 내 픽 결과를 물어보세요.\n예: \"오늘 유력한 경기?\", \"아스널 경기 어때?\"';

  @override
  String get chatFailed => '답변을 받지 못했어요. 다시 시도해 주세요.';

  @override
  String get chatSuggestToday => '오늘 유력한 경기?';

  @override
  String get chatSuggestStrongRate => '매우 유력 적중률은?';

  @override
  String get chatSuggestMyPicks => '내 픽 어때?';

  @override
  String chatRemainingToday(int count) {
    return '오늘 $count회 남음';
  }

  @override
  String get chatPreviewNotice => '미리보기 모드: 서버 AI 대신 앱 안 응답기가 답해요.';

  @override
  String get chatSignedOutNotice => '로그인하면 대화와 내 픽이 저장돼요.';

  @override
  String get chatInputHint => '예: 오늘 유력한 경기?';

  @override
  String get chatSend => '보내기';

  @override
  String chatBackToMatch(String match) {
    return '$match · 경기로 돌아가기';
  }

  @override
  String get chatCostOne => '보내면 1회 사용';

  @override
  String chatCostOneRemaining(int count) {
    return '보내면 1회 사용 · $count회 남음';
  }

  @override
  String chatAskWhy(String home, String away) {
    return '$home vs $away 픽 근거 알려 줘';
  }

  @override
  String get chatPreviewHelp =>
      '지금은 미리보기 모드라 유력 경기 목록만 보여 줄 수 있어요.\n예: \"오늘 유력한 경기?\"\n성적표·내 픽 질문은 서버 채팅이 붙으면 열려요.';

  @override
  String get chatPreviewNone => '지금은 유력 이상으로 공개할 경기가 없어요.';

  @override
  String chatPreviewTop(int count) {
    return '모델이 가장 유력하게 보는 경기 $count개예요. 단계와 과거 적중 기록을 같이 보세요.';
  }

  @override
  String get settingsTitle => '설정';

  @override
  String get settingsTokenSaved => '토큰을 저장했어요.';

  @override
  String get settingsAccount => '계정';

  @override
  String get settingsSignedOut => '로그인 전';

  @override
  String settingsTokenInUse(String suffix) {
    return '토큰 사용 중 (…$suffix)';
  }

  @override
  String get settingsTokenHint => '개발용 토큰 붙여넣기';

  @override
  String get settingsSaveToken => '토큰 저장';

  @override
  String get settingsSignOut => '로그아웃';

  @override
  String get settingsLanguage => '언어';

  @override
  String get settingsLanguageSystem => '기기 설정';

  @override
  String get settingsAbout =>
      'TrendCoach 는 경기 분석 정보 서비스예요. 예측은 참고용이며 결과를 보장하지 않아요. 도박 문제로 도움이 필요하면 한국도박문제예방치유원 1336에 연락할 수 있어요.';

  @override
  String get pickHome => '홈승';

  @override
  String get pickDraw => '무승부';

  @override
  String get pickAway => '원정승';

  @override
  String pickTeamWin(String team) {
    return '$team 승';
  }

  @override
  String get tierStrong => '매우 유력';

  @override
  String get tierLikely => '유력';

  @override
  String get groupMain => '주요 리그';

  @override
  String get groupRefLow => '참고 리그 · 정확도 낮음';

  @override
  String get groupRefSmall => '참고 리그 · 표본 적음';

  @override
  String get resultOpen => '결과 대기';

  @override
  String get resultWon => '맞음';

  @override
  String get resultLost => '틀림';

  @override
  String get resultVoid => '취소';

  @override
  String get regionBig5 => '유럽 빅5';

  @override
  String get regionEurope => '유럽 기타';

  @override
  String get regionAsia => '아시아·오세아니아';

  @override
  String get regionAmericas => '미주';

  @override
  String get regionAfrica => '아프리카';

  @override
  String get matchFreePreview => '무료 공개';

  @override
  String get pickLockedMembership => '멤버십에서 공개';

  @override
  String get pickBelowThreshold => '공개 기준 미달 — 이 경기는 픽을 내지 않아요';

  @override
  String pickTierHistory(int count, String rate) {
    return '이 단계 과거 $count경기 중 $rate 적중';
  }

  @override
  String get probHome => '홈';

  @override
  String get probDraw => '무';

  @override
  String get probAway => '원정';

  @override
  String get leaguePickerTitle => '리그 선택';

  @override
  String get leaguePickerPinHint => '★ 누르면 위 칩에 고정';

  @override
  String get leagueSearchHint => '리그·나라 검색';

  @override
  String get leagueAll => '전체 리그';

  @override
  String get leagueNoMatch => '맞는 리그가 없어요.';

  @override
  String get leagueNoGames => '경기 없음';

  @override
  String get leagueUnpin => '칩에서 빼기';

  @override
  String get leaguePin => '칩에 고정';

  @override
  String get matchesTitle => '유력 경기';

  @override
  String get matchesAll => '전체';

  @override
  String matchesLeagueCount(int count) {
    return '리그 $count';
  }

  @override
  String matchesEmptyLeague(String league) {
    return '$league에는 지금 공개된 경기가 없어요.';
  }

  @override
  String matchesEmptyNext(String time) {
    return '지금 공개된 유력 경기가 없어요.\n다음 공개 예정: $time';
  }

  @override
  String matchesEmptyRule(int hours) {
    return '지금 공개된 유력 경기가 없어요.\n경기 시작 $hours시간 전에 기준을 넘는 경기가 공개돼요.';
  }

  @override
  String gateProof(int count, int hits) {
    return '매우 유력 적중률 · 검증 기록 · $count경기 중 $hits경기';
  }

  @override
  String get gateNoGuarantee => '앞으로의 결과를 보장하지 않아요.';

  @override
  String get gateBenefitsTitle => '멤버가 받는 것';

  @override
  String gateLockedLabel(int count) {
    return '지금 멤버에게 공개된 경기';
  }

  @override
  String gateNextReveal(String time) {
    return '다음 공개 $time';
  }

  @override
  String gateMatchesLead(int hours) {
    return '킥오프 $hours시간 전에 공개하고, 공개한 그대로 채점해요.';
  }

  @override
  String get gatePicksTitle => '담아 둔 픽, 결과까지 자동으로';

  @override
  String get gatePicksLead => '픽과 조합을 담아 두면 경기 후 맞음·틀림을 채점하고, 내 적중률이 여기에 쌓여요.';

  @override
  String get gateStepsTitle => '이렇게 쌓여요';

  @override
  String get gateStep1 => '경기 탭에서 픽을 담아요';

  @override
  String get gateStep2 => '두 경기 이상 담으면 조합으로 저장돼요';

  @override
  String get gateStep3 => '경기가 끝나면 맞음·틀림과 내 적중률이 여기에 쌓여요';

  @override
  String get lockedTitle => '유력 경기는 멤버에게만 공개돼요';

  @override
  String lockedBody(int hours) {
    return '경기 시작 $hours시간 전에 매우 유력·유력 경기를 공개하고, 공개한 픽 그대로 채점해요. 지난 결과는 누구나 성적표에서 볼 수 있어요.';
  }

  @override
  String get detailNotFound => '경기를 찾을 수 없어요.';

  @override
  String get detailTitle => '경기';

  @override
  String detailCartLimit(int count) {
    return '한 번에 $count경기까지 담을 수 있어요.';
  }

  @override
  String get detailRemovedFromPicks => '내 픽에서 뺐어요.';

  @override
  String detailAddedToPicks(int count) {
    return '내 픽에 담았어요 · $count경기';
  }

  @override
  String get detailTabSummary => '요약';

  @override
  String get detailTabStrength => '전력';

  @override
  String get detailSectionPick => '트렌드코치 픽';

  @override
  String get detailSectionGlance => '한눈에';

  @override
  String detailLast5(String team) {
    return '$team 최근 5경기';
  }

  @override
  String detailH2hLine(int count, String team, int w, int d, int l) {
    return '상대 전적 최근 $count경기 · $team $w승 $d무 $l패';
  }

  @override
  String get detailMoreInStrength => '폼·상대 전적·순위 자세히는 전력 탭에서 볼 수 있어요.';

  @override
  String get detailSectionInjuries => '부상자 · 득점 선두';

  @override
  String detailInjuries(String team) {
    return '$team 부상';
  }

  @override
  String get detailNone => '없음';

  @override
  String get detailTopScorers => '득점 선두';

  @override
  String detailScorerUnknown(String team) {
    return '$team 정보 없음';
  }

  @override
  String detailScorer(String team, String name) {
    return '$team $name';
  }

  @override
  String detailScorerGoals(String team, String name, int goals) {
    return '$team $name $goals골';
  }

  @override
  String get detailSectionForm => '최근 5경기 폼';

  @override
  String get detailVenueHome => '홈';

  @override
  String get detailVenueAway => '원정';

  @override
  String get detailNoRecentMatches => '최근 경기 정보가 없어요.';

  @override
  String detailSectionH2h(int count) {
    return '상대 전적 (최근 $count경기)';
  }

  @override
  String get detailNoH2h => '맞대결 기록이 없어요.';

  @override
  String detailH2hHomeBasis(int w, int d, int l) {
    return '홈팀 기준 $w승 $d무 $l패';
  }

  @override
  String get detailSectionStandings => '리그 순위 · 득실';

  @override
  String get detailPrevSeason => '직전 시즌 기준';

  @override
  String detailSeason(String season) {
    return '$season 시즌';
  }

  @override
  String get detailRank => '순위';

  @override
  String detailRankValue(int rank) {
    return '$rank위';
  }

  @override
  String get detailPoints => '승점';

  @override
  String get detailGoalsForAgainst => '득/실';

  @override
  String get detailHomeAwayRecord => '홈 성적 · 원정 성적';

  @override
  String get detailSectionTeamStats => '팀 스탯';

  @override
  String get detailModelBasis => '모델 기준 · 여러 시즌 합산';

  @override
  String get detailGoalsPerGame => '경기당 득점';

  @override
  String get detailConcededPerGame => '경기당 실점';

  @override
  String get detailWinAfterFirstGoal => '선제골 시 승률';

  @override
  String get detailPrevSeasonShort => '직전 시즌';

  @override
  String get detailThisSeason => '이번 시즌';

  @override
  String get detailCleanSheets => '클린시트';

  @override
  String get detailFailedToScore => '무득점 경기';

  @override
  String get detailLongestWinStreak => '최다 연승';

  @override
  String get detailLongestLossStreak => '최다 연패';

  @override
  String get detailFormation => '주 포메이션';

  @override
  String get detailGoalPeak => '득점 많은 시간대';

  @override
  String get detailMembersCompact => '폼·상대 전적·순위는 멤버십에서 볼 수 있어요.';

  @override
  String get detailLoadFailed => '상세 정보를 불러오지 못했어요.';

  @override
  String get detailMembersFull =>
      '최근 폼·상대 전적·순위·팀 스탯은\nTrendCoach 멤버십에서 볼 수 있어요.';

  @override
  String get detailInPicksRemove => '담음 · 빼기';

  @override
  String get detailCannotAdd => '담을 수 없음';

  @override
  String get detailAddToPicks => '내 픽 담기';

  @override
  String get detailAskCoach => '코치에게 묻기';

  @override
  String get formWin => '승';

  @override
  String get formLoss => '패';

  @override
  String get formDraw => '무';

  @override
  String get picksTitle => '내 픽';

  @override
  String get picksFilterAll => '전체';

  @override
  String get picksFilterOpen => '결과 대기';

  @override
  String get picksFilterSettled => '결과 나옴';

  @override
  String get picksEmptySettled => '결과가 나온 픽이 아직 없어요.\n경기가 끝나면 2시간쯤 뒤 채워져요.';

  @override
  String get picksEmpty => '아직 담은 픽이 없어요.\n경기 탭에서 유력 경기를 \"내 픽 담기\" 해 보세요.';

  @override
  String get picksHitRate => '경기 적중률';

  @override
  String get picksPending => '결과 대기';

  @override
  String picksPendingCount(int count) {
    return '$count건';
  }

  @override
  String get picksComboHits => '조합 적중';

  @override
  String picksCombo(int count) {
    return '조합 · $count경기';
  }

  @override
  String get picksSingle => '단일 픽';

  @override
  String picksComboProbAtSave(String prob) {
    return '모두 맞을 확률(담을 때 모델) $prob';
  }

  @override
  String cartBarCount(int count) {
    return '내 픽 $count경기 담음';
  }

  @override
  String cartAllHitProb(String prob) {
    return '모두 맞을 확률 $prob';
  }

  @override
  String get cartSaved => '내 픽에 담았어요. 경기가 끝나면 맞음·틀림이 채워져요.';

  @override
  String get cartViewPicks => '내 픽 보기';

  @override
  String get cartSaveFailed => '저장하지 못했어요. 다시 시도해 주세요.';

  @override
  String cartTitleCombo(int count) {
    return '내 픽 $count경기 · 조합';
  }

  @override
  String get cartEmpty => '담은 경기가 없어요.';

  @override
  String get cartRemove => '빼기';

  @override
  String get cartAllHitProbModel => '모두 맞을 확률(모델)';

  @override
  String get cartNoBetting => '이 앱에서는 베팅할 수 없어요. 담아 두면 경기 후 맞음·틀림만 자동으로 채워져요.';

  @override
  String get cartSaving => '저장 중…';

  @override
  String get cartSave => '내 픽으로 저장';

  @override
  String get recordSectionHistory => '쌓아 온 기록';

  @override
  String get recordSectionCalibration => '예측 확률 vs 실제';

  @override
  String get recordSectionLive => '실제 공개 기록';

  @override
  String get recordSectionLeagues => '리그별 적중률';

  @override
  String get recordFootnote =>
      '검증 기록은 지난 경기를 그 시점까지의 데이터로만 예측해 채점한 결과이며, 실제 공개 기록과 따로 집계해요. 적중률은 앞으로의 결과를 보장하지 않아요.';

  @override
  String get recordOverline => '성적표 · 검증 기록';

  @override
  String recordStrongRate(int count, int hits) {
    return '매우 유력 적중률 · $count경기 중 $hits경기';
  }

  @override
  String get recordGapTitle => '선택의 차이';

  @override
  String get recordGapAll => '모든 경기를 다 찍으면';

  @override
  String get recordGapPicked => '트렌드코치가 고른 경기';

  @override
  String get recordStreakCaption => '매우 유력 최장 기록 · 한 번도 틀리지 않고 이어진 경기 수';

  @override
  String recordStreakSemantics(int count) {
    return '$count경기 연속 적중';
  }

  @override
  String get recordMonthsUnit => '개월';

  @override
  String get recordMonthsCaption => '월 적중률 65% 이상 · 공개 픽 10경기 이상인 달';

  @override
  String recordMonthsSemantics(int count, int above) {
    return '월별 적중률 그래프. $count개월 중 $above개월이 65% 이상';
  }

  @override
  String recordThinMonths(int count) {
    return '아래 작은 점 = 표본 부족 $count개월(집계 제외)';
  }

  @override
  String get recordYearsCaption => '연도별 · 공개 기준 통과 경기 전체';

  @override
  String get recordChipStreak => '연속 적중';

  @override
  String get recordChipMonths => '65%+ 달';

  @override
  String get recordChipWeeks => '70%+ 주';

  @override
  String get recordInfoTitle => '집계 기준';

  @override
  String get recordLegendModel => '모델 확률';

  @override
  String get recordLegendActual => '실제 적중률';

  @override
  String recordRecentDots(int count) {
    return '최근 $count경기';
  }

  @override
  String get recordWeeksCaption => '주간 70% 이상 · 공개 픽 5경기 이상인 주';

  @override
  String get recordLiveHitRate => '적중률';

  @override
  String get recordLiveStreak => '지금 연속 적중';

  @override
  String recordLiveLongest(int count) {
    return '최장 $count';
  }

  @override
  String get recordHit => '적중';

  @override
  String get recordMiss => '실패';

  @override
  String recordRevealedBefore(int hours) {
    return '$hours시간 전 공개';
  }

  @override
  String get recordRefLow => '참고 리그 · 정확도 낮음 (매우 유력만 공개)';

  @override
  String get recordRefSmall => '참고 리그 · 표본 적음 (매우 유력만 공개)';

  @override
  String get recordCollapse => '접기';

  @override
  String recordShowAllLeagues(int count) {
    return '전체 리그 보기 · $count개';
  }

  @override
  String get recordCtaTitle => '다음 유력 경기를 72시간 전에';

  @override
  String get recordCtaSub => '멤버만 경기 전에 픽을 받아요';

  @override
  String get recordCtaButton => '멤버십 보기';

  @override
  String chartGapRowSemantics(String label, String rate, int count) {
    return '$label $rate퍼센트, $count경기';
  }

  @override
  String chartCalibSemantics(String band, String rate, int count) {
    return '모델 $band, 실제 $rate퍼센트, $count경기';
  }

  @override
  String get introPaymentSoon => '결제는 곧 열려요. 지금은 성적표를 먼저 둘러보세요.';

  @override
  String get introP1Over => '검증 기록 · 백테스트 2년';

  @override
  String get introP1Title => '확률이 높은 경기만\n골라서 공개해요';

  @override
  String introP1StrongRate(int count, int hits) {
    return '매우 유력 적중률 · $count경기 중 $hits경기';
  }

  @override
  String introP1AllPicks(String rate, String count) {
    return '유력까지 합친 전체 공개 기준 $rate · $count경기';
  }

  @override
  String introP1DotsSemantics(int count, int hits, int misses) {
    return '매우 유력 $count경기 결과 점 그래프. 적중 $hits, 실패 $misses';
  }

  @override
  String introLegendHit(int count) {
    return '적중 $count';
  }

  @override
  String introLegendMiss(int count) {
    return '실패 $count';
  }

  @override
  String get introLegendOrder => '시간순 · 틀린 경기도 그대로';

  @override
  String get introP2Over => '선별';

  @override
  String get introP2Title => '100경기 중\n9경기만 골라요';

  @override
  String get introP2Sub => '확률이 충분히 높은 경기만 공개하고, 나머지는 내보내지 않아요.';

  @override
  String get introP2GridSemantics => '100경기 중 9경기를 고른 그림';

  @override
  String introP2OutOf(String total) {
    return '  / $total경기 공개';
  }

  @override
  String get introP2Calibrated => '말한 확률만큼 맞았어요';

  @override
  String introBandRange(int lo, int hi) {
    return '모델 $lo~$hi%';
  }

  @override
  String introBandOver(int lo) {
    return '모델 $lo% 이상';
  }

  @override
  String introBandCount(int count) {
    return '$count경기';
  }

  @override
  String get introP3Over => '꾸준함';

  @override
  String get introP3Title => '한 달 반짝이 아니라,\n매달 비슷하게';

  @override
  String get introP3Caption => '월 적중률 65% 이상 · 공개 기준 통과 경기가 10경기 이상인 달만 셌어요';

  @override
  String introP3Semantics(int count, int above) {
    return '월별 적중률 그래프. $count개월 중 $above개월이 65% 이상';
  }

  @override
  String introP3Thin(int count) {
    return '아래 작은 점 = 표본 부족 $count개월(10경기 미만, 집계 제외)';
  }

  @override
  String introYear(String year) {
    return '$year년';
  }

  @override
  String introYearUntil(int count, String date) {
    return '$count경기 · $date까지';
  }

  @override
  String get introP4Over => 'TRENDCOACH 멤버십';

  @override
  String get introP4Title => '다음 유력 경기를\n킥오프 72시간 전에';

  @override
  String introP4Recent(int count, int hits, int total, String rate) {
    return '최근 매우 유력 $count경기 중 $hits적중 · 전체 $rate($total경기)';
  }

  @override
  String get introBenefit1 => '매우 유력·유력 경기 전체를 킥오프 72시간 전에';

  @override
  String get introBenefit2 => '공개 후 바뀌지 않는 픽 · 경기 후 자동 채점';

  @override
  String get introBenefit3 => 'AI 코치에게 이 픽의 근거 묻기';

  @override
  String get introBenefit4 => '단계·리그별 성적표 전체';

  @override
  String get introPlanName => '프리미엄 멤버십';

  @override
  String get introPlanTerms => '월 구독 · 언제든 해지';

  @override
  String get introPerMonth => '/월';

  @override
  String get introLegal =>
      '구매 복원 · 이용약관 · 개인정보처리방침\n검증 기록은 지난 경기를 그 시점까지의 데이터로만 다시 계산한 결과이며 앞으로의 결과를 보장하지 않아요. 도박 문제 상담 1336';

  @override
  String get introProgress => '진행 단계';

  @override
  String get introLogin => '로그인';

  @override
  String get introSkip => '건너뛰기';

  @override
  String introStart(String price) {
    return '월 $price로 시작하기';
  }

  @override
  String get introNext => '다음';

  @override
  String get introAutoRenew => '매월 자동 갱신 · 언제든 해지할 수 있어요';

  @override
  String get introSource => '검증 기록(백테스트) · 그 시점까지의 데이터로만 예측';

  @override
  String get loadingGeneric => '불러오는 중';

  @override
  String get loadingMatches1 => '다가오는 경기를 읽는 중';

  @override
  String get loadingMatches2 => '공개된 픽을 확인하는 중';

  @override
  String get loadingRecord1 => '검증 기록을 읽는 중';

  @override
  String get loadingRecord2 => '최근 결과를 맞춰 보는 중';

  @override
  String get loadingDetail1 => '최근 흐름과 상대 전적을 읽는 중';

  @override
  String get loadingPicks1 => '내 픽을 여는 중';

  @override
  String get loadingAlmost => '거의 다 됐어요';

  @override
  String settingsSignedInAs(String email) {
    return '$email 계정으로 로그인했어요';
  }

  @override
  String get settingsSignIn => '로그인';

  @override
  String get settingsDevToken => '개발용 토큰 (디버그 빌드에서만 보여요)';

  @override
  String get loginTitle => 'TrendCoach 로그인';

  @override
  String get loginSubtitle => '트렌드사커 계정을 그대로 쓸 수 있어요.';

  @override
  String get loginWithApple => 'Apple로 계속하기';

  @override
  String get loginWithGoogle => 'Google로 계속하기';

  @override
  String get loginUnavailable => '이 빌드에는 아직 로그인 설정이 없어요.';

  @override
  String get loginFailed => '로그인하지 못했어요. 다시 시도해 주세요.';

  @override
  String get loginCooldown => '최근에 탈퇴한 계정이에요. 탈퇴 후 7일이 지나면 다시 가입할 수 있어요.';

  @override
  String get loginEmailRequired => '이 계정에서 이메일을 받지 못했어요. 다른 계정으로 시도해 주세요.';

  @override
  String get loginTerms => '이용약관';

  @override
  String get loginPrivacy => '개인정보 처리방침';

  @override
  String get consentTitle => '마지막 단계예요';

  @override
  String get consentSubtitle => '계정을 만들려면 약관에 동의해 주세요.';

  @override
  String consentSignedInAs(String email) {
    return '계정: $email';
  }

  @override
  String get consentAll => '전체 동의';

  @override
  String get consentTerms => '이용약관 동의 (필수)';

  @override
  String get consentPrivacy => '개인정보 수집·이용 동의 (필수)';

  @override
  String get consentMarketing => '소식·혜택 알림 받기 (선택)';

  @override
  String get consentView => '보기';

  @override
  String get consentContinue => '동의하고 시작하기';

  @override
  String get consentBack => '다른 계정으로 로그인';
}
