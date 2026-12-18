// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'TrendCoach';

  @override
  String get commonRetry => 'Try again';

  @override
  String get commonClose => 'Close';

  @override
  String get commonConfirm => 'View';

  @override
  String get commonViewMembership => 'See membership';

  @override
  String get commonSeeRecordFirst => 'See the track record first';

  @override
  String commonMatchCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches',
      one: '1 match',
    );
    return '$_temp0';
  }

  @override
  String commonMatchCountFormatted(String count) {
    return '$count matches';
  }

  @override
  String get commonDisclaimer =>
      'Picks are for reference only, based on model probabilities. Past results do not guarantee future results.';

  @override
  String get navCoach => 'Coach';

  @override
  String get navMatches => 'Matches';

  @override
  String get navMyPicks => 'My picks';

  @override
  String get navRecord => 'Record';

  @override
  String get errorBadResponse => 'The server sent an unexpected response.';

  @override
  String get errorTimeout =>
      'The server is slow to respond. Please try again shortly.';

  @override
  String get errorOffline => 'Check your internet connection.';

  @override
  String get errorUnknown => 'We couldn\'t process the request.';

  @override
  String get errorLoginTitle => 'Sign-in required';

  @override
  String get errorLoginBody =>
      'Social sign-in is coming next. For now, add a developer token in Settings.';

  @override
  String get errorOpenSettings => 'Open Settings';

  @override
  String get errorMembershipTitle => 'Members only';

  @override
  String get errorMembershipBody =>
      'Join TrendCoach membership to unlock this.';

  @override
  String get errorLoadTitle => 'Couldn\'t load';

  @override
  String get errorTryLater => 'Please try again shortly.';

  @override
  String get chatWelcome =>
      'Ask about likely matches and why, the track record, or how your picks did.\nE.g. \"Likely matches today?\", \"How does the Arsenal match look?\"';

  @override
  String get chatFailed => 'Couldn\'t get a reply. Please try again.';

  @override
  String get chatSuggestToday => 'Likely matches today?';

  @override
  String get chatSuggestStrongRate => 'Hit rate for Strong picks?';

  @override
  String get chatSuggestMyPicks => 'How are my picks doing?';

  @override
  String chatRemainingToday(int count) {
    return '$count left today';
  }

  @override
  String get chatPreviewNotice =>
      'Preview mode: an in-app responder answers instead of the server AI.';

  @override
  String get chatSignedOutNotice => 'Sign in to save your chats and picks.';

  @override
  String get chatInputHint => 'E.g. Likely matches today?';

  @override
  String get chatSend => 'Send';

  @override
  String chatBackToMatch(String match) {
    return '$match · Back to match';
  }

  @override
  String get chatCostOne => 'Uses 1 message';

  @override
  String chatCostOneRemaining(int count) {
    return 'Uses 1 message · $count left';
  }

  @override
  String chatAskWhy(String home, String away) {
    return 'Why this pick for $home vs $away?';
  }

  @override
  String get chatPreviewHelp =>
      'Preview mode can only list likely matches.\nE.g. \"Likely matches today?\"\nTrack record and pick questions open once server chat is connected.';

  @override
  String get chatPreviewNone =>
      'No matches are public at Likely or above right now.';

  @override
  String chatPreviewTop(int count) {
    return 'The $count matches the model rates most likely. Check the tier and its past hit rate too.';
  }

  @override
  String get settingsTitle => 'Settings';

  @override
  String get settingsTokenSaved => 'Token saved.';

  @override
  String get settingsAccount => 'Account';

  @override
  String get settingsSignedOut => 'Not signed in';

  @override
  String settingsTokenInUse(String suffix) {
    return 'Using token (…$suffix)';
  }

  @override
  String get settingsTokenHint => 'Paste developer token';

  @override
  String get settingsSaveToken => 'Save token';

  @override
  String get settingsSignOut => 'Sign out';

  @override
  String get settingsLanguage => 'Language';

  @override
  String get settingsLanguageSystem => 'Device default';

  @override
  String get settingsAbout =>
      'TrendCoach is a match analysis information service. Predictions are for reference only and do not guarantee results. If gambling is causing you problems, help is available (in Korea: KCGP, call 1336).';

  @override
  String get pickHome => 'Home win';

  @override
  String get pickDraw => 'Draw';

  @override
  String get pickAway => 'Away win';

  @override
  String pickTeamWin(String team) {
    return '$team win';
  }

  @override
  String get tierStrong => 'Strong';

  @override
  String get tierLikely => 'Likely';

  @override
  String get groupMain => 'Main leagues';

  @override
  String get groupRefLow => 'Reference league · lower accuracy';

  @override
  String get groupRefSmall => 'Reference league · small sample';

  @override
  String get resultOpen => 'Pending';

  @override
  String get resultWon => 'Correct';

  @override
  String get resultLost => 'Wrong';

  @override
  String get resultVoid => 'Void';

  @override
  String get regionBig5 => 'Europe · Big 5';

  @override
  String get regionEurope => 'Europe · Other';

  @override
  String get regionAsia => 'Asia · Oceania';

  @override
  String get regionAmericas => 'Americas';

  @override
  String get regionAfrica => 'Africa';

  @override
  String get matchFreePreview => 'Free preview';

  @override
  String get pickLockedMembership => 'Unlocked with membership';

  @override
  String get pickBelowThreshold =>
      'Below the publish bar — no pick for this match';

  @override
  String pickTierHistory(int count, String rate) {
    return 'This tier: $rate correct across $count past matches';
  }

  @override
  String get probHome => 'Home';

  @override
  String get probDraw => 'Draw';

  @override
  String get probAway => 'Away';

  @override
  String get leaguePickerTitle => 'Choose league';

  @override
  String get leaguePickerPinHint => 'Tap ★ to pin to the chips above';

  @override
  String get leagueSearchHint => 'Search league or country';

  @override
  String get leagueAll => 'All leagues';

  @override
  String get leagueNoMatch => 'No leagues match.';

  @override
  String get leagueNoGames => 'No matches';

  @override
  String get leagueUnpin => 'Unpin from chips';

  @override
  String get leaguePin => 'Pin to chips';

  @override
  String get matchesTitle => 'Likely matches';

  @override
  String get matchesAll => 'All';

  @override
  String matchesLeagueCount(int count) {
    return 'Leagues $count';
  }

  @override
  String matchesEmptyLeague(String league) {
    return 'No matches are public in $league right now.';
  }

  @override
  String matchesEmptyNext(String time) {
    return 'No likely matches are public right now.\nNext reveal: $time';
  }

  @override
  String matchesEmptyRule(int hours) {
    return 'No likely matches are public right now.\nMatches that clear the bar are revealed $hours hours before kickoff.';
  }

  @override
  String gateProof(int count, int hits) {
    return 'Strong hit rate · backtest · $hits of $count';
  }

  @override
  String get gateNoGuarantee => 'Past results do not guarantee future results.';

  @override
  String get gateBenefitsTitle => 'What members get';

  @override
  String gateLockedLabel(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'matches open to members now',
      one: 'match open to members now',
    );
    return '$_temp0';
  }

  @override
  String gateNextReveal(String time) {
    return 'Next reveal $time';
  }

  @override
  String gateMatchesLead(int hours) {
    return 'Picks open $hours hours before kickoff and are graded exactly as published.';
  }

  @override
  String get gatePicksTitle => 'Save picks, see how they did';

  @override
  String get gatePicksLead =>
      'Add picks or combos and each one is graded after the match. Your hit rate builds up here.';

  @override
  String get gateStepsTitle => 'How it works';

  @override
  String get gateStep1 => 'Add a pick from the Matches tab';

  @override
  String get gateStep2 => 'Add two or more matches to save a combo';

  @override
  String get gateStep3 =>
      'After the match, hits, misses and your hit rate build up here';

  @override
  String get lockedTitle => 'Likely matches are for members only';

  @override
  String lockedBody(int hours) {
    return 'We reveal Strong and Likely matches $hours hours before kickoff and grade each pick exactly as published. Anyone can see past results in the Record tab.';
  }

  @override
  String get detailNotFound => 'Match not found.';

  @override
  String get detailTitle => 'Match';

  @override
  String detailCartLimit(int count) {
    return 'You can add up to $count matches at a time.';
  }

  @override
  String get detailRemovedFromPicks => 'Removed from My picks.';

  @override
  String detailAddedToPicks(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches',
      one: '1 match',
    );
    return 'Added to My picks · $_temp0';
  }

  @override
  String get detailTabSummary => 'Summary';

  @override
  String get detailTabStrength => 'Form & stats';

  @override
  String get detailSectionPick => 'TrendCoach pick';

  @override
  String get detailSectionGlance => 'At a glance';

  @override
  String detailLast5(String team) {
    return '$team · last 5';
  }

  @override
  String detailH2hLine(int count, String team, int w, int d, int l) {
    return 'Last $count meetings · $team ${w}W ${d}D ${l}L';
  }

  @override
  String get detailMoreInStrength =>
      'See form, head-to-head and standings in the Form & stats tab.';

  @override
  String get detailSectionInjuries => 'Injuries · Top scorers';

  @override
  String detailInjuries(String team) {
    return '$team injuries';
  }

  @override
  String get detailNone => 'None';

  @override
  String get detailTopScorers => 'Top scorers';

  @override
  String detailScorerUnknown(String team) {
    return '$team: no data';
  }

  @override
  String detailScorer(String team, String name) {
    return '$team $name';
  }

  @override
  String detailScorerGoals(String team, String name, int goals) {
    return '$team $name $goals goals';
  }

  @override
  String get detailSectionForm => 'Last 5 matches';

  @override
  String get detailVenueHome => 'Home';

  @override
  String get detailVenueAway => 'Away';

  @override
  String get detailNoRecentMatches => 'No recent match data.';

  @override
  String detailSectionH2h(int count) {
    return 'Head-to-head (last $count)';
  }

  @override
  String get detailNoH2h => 'No previous meetings.';

  @override
  String detailH2hHomeBasis(int w, int d, int l) {
    return 'For the home side: ${w}W ${d}D ${l}L';
  }

  @override
  String get detailSectionStandings => 'Standings · Goals';

  @override
  String get detailPrevSeason => 'Previous season';

  @override
  String detailSeason(String season) {
    return '$season season';
  }

  @override
  String get detailRank => 'Position';

  @override
  String detailRankValue(int rank) {
    return '#$rank';
  }

  @override
  String get detailPoints => 'Points';

  @override
  String get detailGoalsForAgainst => 'GF/GA';

  @override
  String get detailHomeAwayRecord => 'Home · Away record';

  @override
  String get detailSectionTeamStats => 'Team stats';

  @override
  String get detailModelBasis => 'Model data · multiple seasons combined';

  @override
  String get detailGoalsPerGame => 'Goals per game';

  @override
  String get detailConcededPerGame => 'Conceded per game';

  @override
  String get detailWinAfterFirstGoal => 'Win % after scoring first';

  @override
  String get detailPrevSeasonShort => 'Previous season';

  @override
  String get detailThisSeason => 'This season';

  @override
  String get detailCleanSheets => 'Clean sheets';

  @override
  String get detailFailedToScore => 'Failed to score';

  @override
  String get detailLongestWinStreak => 'Longest win streak';

  @override
  String get detailLongestLossStreak => 'Longest losing streak';

  @override
  String get detailFormation => 'Main formation';

  @override
  String get detailGoalPeak => 'Peak scoring period';

  @override
  String get detailMembersCompact =>
      'Form, head-to-head and standings are for members.';

  @override
  String get detailLoadFailed => 'Couldn\'t load match details.';

  @override
  String get detailMembersFull =>
      'Recent form, head-to-head, standings and team stats\nare available with TrendCoach membership.';

  @override
  String get detailInPicksRemove => 'Added · Remove';

  @override
  String get detailCannotAdd => 'Can\'t add';

  @override
  String get detailAddToPicks => 'Add to My picks';

  @override
  String get detailAskCoach => 'Ask the coach';

  @override
  String get formWin => 'W';

  @override
  String get formLoss => 'L';

  @override
  String get formDraw => 'D';

  @override
  String get picksTitle => 'My picks';

  @override
  String get picksFilterAll => 'All';

  @override
  String get picksFilterOpen => 'Pending';

  @override
  String get picksFilterSettled => 'Settled';

  @override
  String get picksEmptySettled =>
      'No settled picks yet.\nResults fill in about 2 hours after the final whistle.';

  @override
  String get picksEmpty =>
      'No picks yet.\nTap \"Add to My picks\" on a likely match in the Matches tab.';

  @override
  String get picksHitRate => 'Match hit rate';

  @override
  String get picksPending => 'Pending';

  @override
  String picksPendingCount(int count) {
    return '$count';
  }

  @override
  String get picksComboHits => 'Combos won';

  @override
  String picksCombo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches',
      one: '1 match',
    );
    return 'Combo · $_temp0';
  }

  @override
  String get picksSingle => 'Single pick';

  @override
  String picksComboProbAtSave(String prob) {
    return 'Chance all hit (model, when added) $prob';
  }

  @override
  String cartBarCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches in My picks',
      one: '1 match in My picks',
    );
    return '$_temp0';
  }

  @override
  String cartAllHitProb(String prob) {
    return 'Chance all hit $prob';
  }

  @override
  String get cartSaved =>
      'Added to My picks. Correct/wrong fills in after the match.';

  @override
  String get cartViewPicks => 'View My picks';

  @override
  String get cartSaveFailed => 'Couldn\'t save. Please try again.';

  @override
  String cartTitleCombo(int count) {
    return 'My picks · $count matches · Combo';
  }

  @override
  String get cartEmpty => 'No matches added.';

  @override
  String get cartRemove => 'Remove';

  @override
  String get cartAllHitProbModel => 'Chance all hit (model)';

  @override
  String get cartNoBetting =>
      'You can\'t place bets in this app. Saved picks are marked correct or wrong automatically after the match.';

  @override
  String get cartSaving => 'Saving…';

  @override
  String get cartSave => 'Save to My picks';

  @override
  String get recordSectionHistory => 'The record so far';

  @override
  String get recordSectionCalibration => 'Forecast vs actual';

  @override
  String get recordSectionLive => 'Live record';

  @override
  String get recordSectionLeagues => 'Hit rate by league';

  @override
  String get recordFootnote =>
      'The backtest predicts past matches using only data available at the time, and is counted separately from the live record. Hit rates do not guarantee future results.';

  @override
  String get recordOverline => 'Track record · Backtest';

  @override
  String recordStrongRate(int count, int hits) {
    return 'Strong hit rate · $hits of $count matches';
  }

  @override
  String get recordGapTitle => 'What selection changes';

  @override
  String get recordGapAll => 'Every match';

  @override
  String get recordGapPicked => 'TrendCoach\'s picks';

  @override
  String get recordStreakCaption =>
      'Longest Strong streak · consecutive correct picks without a miss';

  @override
  String recordStreakSemantics(int count) {
    return '$count correct in a row';
  }

  @override
  String get recordMonthsUnit => ' months';

  @override
  String get recordMonthsCaption =>
      'Months at 65%+ · months with 10+ published picks';

  @override
  String recordMonthsSemantics(int count, int above) {
    return 'Monthly hit rate chart. $above of $count months at 65% or higher';
  }

  @override
  String recordThinMonths(int count) {
    return 'Small dots below = $count months with too few picks (not counted)';
  }

  @override
  String get recordYearsCaption => 'By year · all matches that cleared the bar';

  @override
  String get recordChipStreak => 'in a row';

  @override
  String get recordChipMonths => 'months 65%+';

  @override
  String get recordChipWeeks => 'weeks 70%+';

  @override
  String get recordInfoTitle => 'How it\'s counted';

  @override
  String get recordLegendModel => 'Model probability';

  @override
  String get recordLegendActual => 'Actual hit rate';

  @override
  String recordRecentDots(int count) {
    return 'Last $count picks';
  }

  @override
  String get recordWeeksCaption =>
      'Weeks at 70%+ · weeks with 5+ published picks';

  @override
  String get recordLiveHitRate => 'Hit rate';

  @override
  String get recordLiveStreak => 'Current streak';

  @override
  String recordLiveLongest(int count) {
    return 'Best $count';
  }

  @override
  String get recordHit => 'Hit';

  @override
  String get recordMiss => 'Miss';

  @override
  String recordRevealedBefore(int hours) {
    return '${hours}h before';
  }

  @override
  String get recordRefLow => 'Reference leagues · lower accuracy (Strong only)';

  @override
  String get recordRefSmall => 'Reference leagues · small sample (Strong only)';

  @override
  String get recordCollapse => 'Show less';

  @override
  String recordShowAllLeagues(int count) {
    return 'Show all leagues · $count';
  }

  @override
  String get recordCtaTitle => 'Get the next likely matches 72 hours early';

  @override
  String get recordCtaSub => 'Only members get picks before kickoff';

  @override
  String get recordCtaButton => 'Join';

  @override
  String chartGapRowSemantics(String label, String rate, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches',
      one: '1 match',
    );
    return '$label $rate percent, $_temp0';
  }

  @override
  String chartCalibSemantics(String band, String rate, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count matches',
      one: '1 match',
    );
    return 'Model $band, actual $rate percent, $_temp0';
  }

  @override
  String get introPaymentSoon =>
      'Payments open soon. Take a look at the track record first.';

  @override
  String get introP1Over => 'Backtest · 2 years';

  @override
  String get introP1Title => 'We only publish\nhigh-probability matches';

  @override
  String introP1StrongRate(int count, int hits) {
    return 'Strong hit rate · $hits of $count matches';
  }

  @override
  String introP1AllPicks(String rate, String count) {
    return 'Including Likely, all published picks: $rate · $count matches';
  }

  @override
  String introP1DotsSemantics(int count, int hits, int misses) {
    return 'Dot chart of $count Strong picks. $hits hits, $misses misses';
  }

  @override
  String introLegendHit(int count) {
    return 'Hit $count';
  }

  @override
  String introLegendMiss(int count) {
    return 'Miss $count';
  }

  @override
  String get introLegendOrder => 'In order · misses included';

  @override
  String get introP2Over => 'Selection';

  @override
  String get introP2Title => 'Out of 100 matches,\nwe pick just 9';

  @override
  String get introP2Sub =>
      'We publish only matches with a high enough probability and leave the rest out.';

  @override
  String get introP2GridSemantics => 'Illustration: 9 of 100 matches picked';

  @override
  String introP2OutOf(String total) {
    return '  / $total matches published';
  }

  @override
  String get introP2Calibrated => 'Right as often as we said';

  @override
  String introBandRange(int lo, int hi) {
    return 'Model $lo–$hi%';
  }

  @override
  String introBandOver(int lo) {
    return 'Model $lo%+';
  }

  @override
  String introBandCount(int count) {
    return 'n=$count';
  }

  @override
  String get introP3Over => 'Consistency';

  @override
  String get introP3Title => 'Not one hot month,\nbut steady month after month';

  @override
  String get introP3Caption =>
      'Months at 65%+ · only months with 10+ qualifying matches counted';

  @override
  String introP3Semantics(int count, int above) {
    return 'Monthly hit rate chart. $above of $count months at 65% or higher';
  }

  @override
  String introP3Thin(int count) {
    return 'Small dots below = $count months with too few picks (under 10, not counted)';
  }

  @override
  String introYear(String year) {
    return '$year';
  }

  @override
  String introYearUntil(int count, String date) {
    return '$count matches · through $date';
  }

  @override
  String get introP4Over => 'TRENDCOACH MEMBERSHIP';

  @override
  String get introP4Title =>
      'The next likely matches,\n72 hours before kickoff';

  @override
  String introP4Recent(int count, int hits, int total, String rate) {
    return 'Last $count Strong picks: $hits hits · overall $rate ($total matches)';
  }

  @override
  String get introBenefit1 =>
      'Every Strong and Likely match, 72 hours before kickoff';

  @override
  String get introBenefit2 =>
      'Picks never change once published · graded automatically';

  @override
  String get introBenefit3 => 'Ask the AI coach why it made a pick';

  @override
  String get introBenefit4 => 'Full track record by tier and league';

  @override
  String get introPlanName => 'Premium membership';

  @override
  String get introPlanTerms => 'Monthly · cancel anytime';

  @override
  String get introPerMonth => '/mo';

  @override
  String get introLegal =>
      'Restore purchases · Terms · Privacy\nThe backtest recalculates past matches using only data available at the time and does not guarantee future results. Gambling help (Korea): 1336';

  @override
  String get introProgress => 'Progress';

  @override
  String get introLogin => 'Sign in';

  @override
  String get introSkip => 'Skip';

  @override
  String introStart(String price) {
    return 'Start for $price/month';
  }

  @override
  String get introNext => 'Next';

  @override
  String get introAutoRenew => 'Renews monthly · cancel anytime';

  @override
  String get introSource =>
      'Backtest · predicted using only data available at the time';

  @override
  String get loadingGeneric => 'Loading';

  @override
  String get loadingMatches1 => 'Reading upcoming matches';

  @override
  String get loadingMatches2 => 'Checking published picks';

  @override
  String get loadingRecord1 => 'Reading the backtest record';

  @override
  String get loadingRecord2 => 'Matching recent results';

  @override
  String get loadingDetail1 => 'Reading form and head-to-head';

  @override
  String get loadingPicks1 => 'Opening your picks';

  @override
  String get loadingAlmost => 'Almost there';

  @override
  String settingsSignedInAs(String email) {
    return 'Signed in as $email';
  }

  @override
  String get settingsSignIn => 'Sign in';

  @override
  String get settingsDevToken => 'Developer token (debug builds only)';

  @override
  String get loginTitle => 'Sign in to TrendCoach';

  @override
  String get loginSubtitle => 'Your TrendSoccer account works here too.';

  @override
  String get loginWithApple => 'Continue with Apple';

  @override
  String get loginWithGoogle => 'Continue with Google';

  @override
  String get loginUnavailable => 'Sign-in isn\'t set up in this build yet.';

  @override
  String get loginFailed => 'Couldn\'t sign in. Please try again.';

  @override
  String get loginCooldown =>
      'This account was deleted recently. You can sign up again 7 days after deletion.';

  @override
  String get loginEmailRequired =>
      'We couldn\'t get an email address from this account. Please try another account.';

  @override
  String get loginTerms => 'Terms of Service';

  @override
  String get loginPrivacy => 'Privacy Policy';

  @override
  String get consentTitle => 'One last step';

  @override
  String get consentSubtitle => 'Agree to the terms to create your account.';

  @override
  String consentSignedInAs(String email) {
    return 'Account: $email';
  }

  @override
  String get consentAll => 'Agree to all';

  @override
  String get consentTerms => 'Terms of Service (required)';

  @override
  String get consentPrivacy =>
      'Collection and use of personal information (required)';

  @override
  String get consentMarketing => 'News and offers (optional)';

  @override
  String get consentView => 'View';

  @override
  String get consentContinue => 'Agree and continue';

  @override
  String get consentBack => 'Use another account';
}
