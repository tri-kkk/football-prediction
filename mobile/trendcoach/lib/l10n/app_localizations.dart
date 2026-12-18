import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_ko.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('ko'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'TrendCoach'**
  String get appTitle;

  /// No description provided for @commonRetry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get commonRetry;

  /// No description provided for @commonClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get commonClose;

  /// No description provided for @commonConfirm.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get commonConfirm;

  /// No description provided for @commonViewMembership.
  ///
  /// In en, this message translates to:
  /// **'See membership'**
  String get commonViewMembership;

  /// No description provided for @commonSeeRecordFirst.
  ///
  /// In en, this message translates to:
  /// **'See the track record first'**
  String get commonSeeRecordFirst;

  /// No description provided for @commonMatchCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 match} other{{count} matches}}'**
  String commonMatchCount(int count);

  /// No description provided for @commonMatchCountFormatted.
  ///
  /// In en, this message translates to:
  /// **'{count} matches'**
  String commonMatchCountFormatted(String count);

  /// No description provided for @commonDisclaimer.
  ///
  /// In en, this message translates to:
  /// **'Picks are for reference only, based on model probabilities. Past results do not guarantee future results.'**
  String get commonDisclaimer;

  /// No description provided for @navCoach.
  ///
  /// In en, this message translates to:
  /// **'Coach'**
  String get navCoach;

  /// No description provided for @navMatches.
  ///
  /// In en, this message translates to:
  /// **'Matches'**
  String get navMatches;

  /// No description provided for @navMyPicks.
  ///
  /// In en, this message translates to:
  /// **'My picks'**
  String get navMyPicks;

  /// No description provided for @navRecord.
  ///
  /// In en, this message translates to:
  /// **'Record'**
  String get navRecord;

  /// No description provided for @errorBadResponse.
  ///
  /// In en, this message translates to:
  /// **'The server sent an unexpected response.'**
  String get errorBadResponse;

  /// No description provided for @errorTimeout.
  ///
  /// In en, this message translates to:
  /// **'The server is slow to respond. Please try again shortly.'**
  String get errorTimeout;

  /// No description provided for @errorOffline.
  ///
  /// In en, this message translates to:
  /// **'Check your internet connection.'**
  String get errorOffline;

  /// No description provided for @errorUnknown.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t process the request.'**
  String get errorUnknown;

  /// No description provided for @errorLoginTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign-in required'**
  String get errorLoginTitle;

  /// No description provided for @errorLoginBody.
  ///
  /// In en, this message translates to:
  /// **'Social sign-in is coming next. For now, add a developer token in Settings.'**
  String get errorLoginBody;

  /// No description provided for @errorOpenSettings.
  ///
  /// In en, this message translates to:
  /// **'Open Settings'**
  String get errorOpenSettings;

  /// No description provided for @errorMembershipTitle.
  ///
  /// In en, this message translates to:
  /// **'Members only'**
  String get errorMembershipTitle;

  /// No description provided for @errorMembershipBody.
  ///
  /// In en, this message translates to:
  /// **'Join TrendCoach membership to unlock this.'**
  String get errorMembershipBody;

  /// No description provided for @errorLoadTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load'**
  String get errorLoadTitle;

  /// No description provided for @errorTryLater.
  ///
  /// In en, this message translates to:
  /// **'Please try again shortly.'**
  String get errorTryLater;

  /// No description provided for @chatWelcome.
  ///
  /// In en, this message translates to:
  /// **'Ask about likely matches and why, the track record, or how your picks did.\nE.g. \"Likely matches today?\", \"How does the Arsenal match look?\"'**
  String get chatWelcome;

  /// No description provided for @chatFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t get a reply. Please try again.'**
  String get chatFailed;

  /// No description provided for @chatSuggestToday.
  ///
  /// In en, this message translates to:
  /// **'Likely matches today?'**
  String get chatSuggestToday;

  /// No description provided for @chatSuggestStrongRate.
  ///
  /// In en, this message translates to:
  /// **'Hit rate for Strong picks?'**
  String get chatSuggestStrongRate;

  /// No description provided for @chatSuggestMyPicks.
  ///
  /// In en, this message translates to:
  /// **'How are my picks doing?'**
  String get chatSuggestMyPicks;

  /// No description provided for @chatRemainingToday.
  ///
  /// In en, this message translates to:
  /// **'{count} left today'**
  String chatRemainingToday(int count);

  /// No description provided for @chatPreviewNotice.
  ///
  /// In en, this message translates to:
  /// **'Preview mode: an in-app responder answers instead of the server AI.'**
  String get chatPreviewNotice;

  /// No description provided for @chatSignedOutNotice.
  ///
  /// In en, this message translates to:
  /// **'Sign in to save your chats and picks.'**
  String get chatSignedOutNotice;

  /// No description provided for @chatInputHint.
  ///
  /// In en, this message translates to:
  /// **'E.g. Likely matches today?'**
  String get chatInputHint;

  /// No description provided for @chatSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get chatSend;

  /// No description provided for @chatBackToMatch.
  ///
  /// In en, this message translates to:
  /// **'{match} · Back to match'**
  String chatBackToMatch(String match);

  /// No description provided for @chatCostOne.
  ///
  /// In en, this message translates to:
  /// **'Uses 1 message'**
  String get chatCostOne;

  /// No description provided for @chatCostOneRemaining.
  ///
  /// In en, this message translates to:
  /// **'Uses 1 message · {count} left'**
  String chatCostOneRemaining(int count);

  /// No description provided for @chatAskWhy.
  ///
  /// In en, this message translates to:
  /// **'Why this pick for {home} vs {away}?'**
  String chatAskWhy(String home, String away);

  /// No description provided for @chatPreviewHelp.
  ///
  /// In en, this message translates to:
  /// **'Preview mode can only list likely matches.\nE.g. \"Likely matches today?\"\nTrack record and pick questions open once server chat is connected.'**
  String get chatPreviewHelp;

  /// No description provided for @chatPreviewNone.
  ///
  /// In en, this message translates to:
  /// **'No matches are public at Likely or above right now.'**
  String get chatPreviewNone;

  /// No description provided for @chatPreviewTop.
  ///
  /// In en, this message translates to:
  /// **'The {count} matches the model rates most likely. Check the tier and its past hit rate too.'**
  String chatPreviewTop(int count);

  /// No description provided for @settingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settingsTitle;

  /// No description provided for @settingsTokenSaved.
  ///
  /// In en, this message translates to:
  /// **'Token saved.'**
  String get settingsTokenSaved;

  /// No description provided for @settingsAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get settingsAccount;

  /// No description provided for @settingsSignedOut.
  ///
  /// In en, this message translates to:
  /// **'Not signed in'**
  String get settingsSignedOut;

  /// No description provided for @settingsTokenInUse.
  ///
  /// In en, this message translates to:
  /// **'Using token (…{suffix})'**
  String settingsTokenInUse(String suffix);

  /// No description provided for @settingsTokenHint.
  ///
  /// In en, this message translates to:
  /// **'Paste developer token'**
  String get settingsTokenHint;

  /// No description provided for @settingsSaveToken.
  ///
  /// In en, this message translates to:
  /// **'Save token'**
  String get settingsSaveToken;

  /// No description provided for @settingsSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get settingsSignOut;

  /// No description provided for @settingsLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get settingsLanguage;

  /// No description provided for @settingsLanguageSystem.
  ///
  /// In en, this message translates to:
  /// **'Device default'**
  String get settingsLanguageSystem;

  /// No description provided for @settingsAbout.
  ///
  /// In en, this message translates to:
  /// **'TrendCoach is a match analysis information service. Predictions are for reference only and do not guarantee results. If gambling is causing you problems, help is available (in Korea: KCGP, call 1336).'**
  String get settingsAbout;

  /// No description provided for @pickHome.
  ///
  /// In en, this message translates to:
  /// **'Home win'**
  String get pickHome;

  /// No description provided for @pickDraw.
  ///
  /// In en, this message translates to:
  /// **'Draw'**
  String get pickDraw;

  /// No description provided for @pickAway.
  ///
  /// In en, this message translates to:
  /// **'Away win'**
  String get pickAway;

  /// No description provided for @pickTeamWin.
  ///
  /// In en, this message translates to:
  /// **'{team} win'**
  String pickTeamWin(String team);

  /// No description provided for @tierStrong.
  ///
  /// In en, this message translates to:
  /// **'Strong'**
  String get tierStrong;

  /// No description provided for @tierLikely.
  ///
  /// In en, this message translates to:
  /// **'Likely'**
  String get tierLikely;

  /// No description provided for @groupMain.
  ///
  /// In en, this message translates to:
  /// **'Main leagues'**
  String get groupMain;

  /// No description provided for @groupRefLow.
  ///
  /// In en, this message translates to:
  /// **'Reference league · lower accuracy'**
  String get groupRefLow;

  /// No description provided for @groupRefSmall.
  ///
  /// In en, this message translates to:
  /// **'Reference league · small sample'**
  String get groupRefSmall;

  /// No description provided for @resultOpen.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get resultOpen;

  /// No description provided for @resultWon.
  ///
  /// In en, this message translates to:
  /// **'Correct'**
  String get resultWon;

  /// No description provided for @resultLost.
  ///
  /// In en, this message translates to:
  /// **'Wrong'**
  String get resultLost;

  /// No description provided for @resultVoid.
  ///
  /// In en, this message translates to:
  /// **'Void'**
  String get resultVoid;

  /// No description provided for @regionBig5.
  ///
  /// In en, this message translates to:
  /// **'Europe · Big 5'**
  String get regionBig5;

  /// No description provided for @regionEurope.
  ///
  /// In en, this message translates to:
  /// **'Europe · Other'**
  String get regionEurope;

  /// No description provided for @regionAsia.
  ///
  /// In en, this message translates to:
  /// **'Asia · Oceania'**
  String get regionAsia;

  /// No description provided for @regionAmericas.
  ///
  /// In en, this message translates to:
  /// **'Americas'**
  String get regionAmericas;

  /// No description provided for @regionAfrica.
  ///
  /// In en, this message translates to:
  /// **'Africa'**
  String get regionAfrica;

  /// No description provided for @matchFreePreview.
  ///
  /// In en, this message translates to:
  /// **'Free preview'**
  String get matchFreePreview;

  /// No description provided for @pickLockedMembership.
  ///
  /// In en, this message translates to:
  /// **'Unlocked with membership'**
  String get pickLockedMembership;

  /// No description provided for @pickBelowThreshold.
  ///
  /// In en, this message translates to:
  /// **'Below the publish bar — no pick for this match'**
  String get pickBelowThreshold;

  /// No description provided for @pickTierHistory.
  ///
  /// In en, this message translates to:
  /// **'This tier: {rate} correct across {count} past matches'**
  String pickTierHistory(int count, String rate);

  /// No description provided for @probHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get probHome;

  /// No description provided for @probDraw.
  ///
  /// In en, this message translates to:
  /// **'Draw'**
  String get probDraw;

  /// No description provided for @probAway.
  ///
  /// In en, this message translates to:
  /// **'Away'**
  String get probAway;

  /// No description provided for @leaguePickerTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose league'**
  String get leaguePickerTitle;

  /// No description provided for @leaguePickerPinHint.
  ///
  /// In en, this message translates to:
  /// **'Tap ★ to pin to the chips above'**
  String get leaguePickerPinHint;

  /// No description provided for @leagueSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search league or country'**
  String get leagueSearchHint;

  /// No description provided for @leagueAll.
  ///
  /// In en, this message translates to:
  /// **'All leagues'**
  String get leagueAll;

  /// No description provided for @leagueNoMatch.
  ///
  /// In en, this message translates to:
  /// **'No leagues match.'**
  String get leagueNoMatch;

  /// No description provided for @leagueNoGames.
  ///
  /// In en, this message translates to:
  /// **'No matches'**
  String get leagueNoGames;

  /// No description provided for @leagueUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin from chips'**
  String get leagueUnpin;

  /// No description provided for @leaguePin.
  ///
  /// In en, this message translates to:
  /// **'Pin to chips'**
  String get leaguePin;

  /// No description provided for @matchesTitle.
  ///
  /// In en, this message translates to:
  /// **'Likely matches'**
  String get matchesTitle;

  /// No description provided for @matchesAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get matchesAll;

  /// No description provided for @matchesLeagueCount.
  ///
  /// In en, this message translates to:
  /// **'Leagues {count}'**
  String matchesLeagueCount(int count);

  /// No description provided for @matchesEmptyLeague.
  ///
  /// In en, this message translates to:
  /// **'No matches are public in {league} right now.'**
  String matchesEmptyLeague(String league);

  /// No description provided for @matchesEmptyNext.
  ///
  /// In en, this message translates to:
  /// **'No likely matches are public right now.\nNext reveal: {time}'**
  String matchesEmptyNext(String time);

  /// No description provided for @matchesEmptyRule.
  ///
  /// In en, this message translates to:
  /// **'No likely matches are public right now.\nMatches that clear the bar are revealed {hours} hours before kickoff.'**
  String matchesEmptyRule(int hours);

  /// No description provided for @gateProof.
  ///
  /// In en, this message translates to:
  /// **'Strong hit rate · backtest · {hits} of {count}'**
  String gateProof(int count, int hits);

  /// No description provided for @gateNoGuarantee.
  ///
  /// In en, this message translates to:
  /// **'Past results do not guarantee future results.'**
  String get gateNoGuarantee;

  /// No description provided for @gateBenefitsTitle.
  ///
  /// In en, this message translates to:
  /// **'What members get'**
  String get gateBenefitsTitle;

  /// No description provided for @gateLockedLabel.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{match open to members now} other{matches open to members now}}'**
  String gateLockedLabel(int count);

  /// No description provided for @gateNextReveal.
  ///
  /// In en, this message translates to:
  /// **'Next reveal {time}'**
  String gateNextReveal(String time);

  /// No description provided for @gateMatchesLead.
  ///
  /// In en, this message translates to:
  /// **'Picks open {hours} hours before kickoff and are graded exactly as published.'**
  String gateMatchesLead(int hours);

  /// No description provided for @gatePicksTitle.
  ///
  /// In en, this message translates to:
  /// **'Save picks, see how they did'**
  String get gatePicksTitle;

  /// No description provided for @gatePicksLead.
  ///
  /// In en, this message translates to:
  /// **'Add picks or combos and each one is graded after the match. Your hit rate builds up here.'**
  String get gatePicksLead;

  /// No description provided for @gateStepsTitle.
  ///
  /// In en, this message translates to:
  /// **'How it works'**
  String get gateStepsTitle;

  /// No description provided for @gateStep1.
  ///
  /// In en, this message translates to:
  /// **'Add a pick from the Matches tab'**
  String get gateStep1;

  /// No description provided for @gateStep2.
  ///
  /// In en, this message translates to:
  /// **'Add two or more matches to save a combo'**
  String get gateStep2;

  /// No description provided for @gateStep3.
  ///
  /// In en, this message translates to:
  /// **'After the match, hits, misses and your hit rate build up here'**
  String get gateStep3;

  /// No description provided for @lockedTitle.
  ///
  /// In en, this message translates to:
  /// **'Likely matches are for members only'**
  String get lockedTitle;

  /// No description provided for @lockedBody.
  ///
  /// In en, this message translates to:
  /// **'We reveal Strong and Likely matches {hours} hours before kickoff and grade each pick exactly as published. Anyone can see past results in the Record tab.'**
  String lockedBody(int hours);

  /// No description provided for @detailNotFound.
  ///
  /// In en, this message translates to:
  /// **'Match not found.'**
  String get detailNotFound;

  /// No description provided for @detailTitle.
  ///
  /// In en, this message translates to:
  /// **'Match'**
  String get detailTitle;

  /// No description provided for @detailCartLimit.
  ///
  /// In en, this message translates to:
  /// **'You can add up to {count} matches at a time.'**
  String detailCartLimit(int count);

  /// No description provided for @detailRemovedFromPicks.
  ///
  /// In en, this message translates to:
  /// **'Removed from My picks.'**
  String get detailRemovedFromPicks;

  /// No description provided for @detailAddedToPicks.
  ///
  /// In en, this message translates to:
  /// **'Added to My picks · {count, plural, =1{1 match} other{{count} matches}}'**
  String detailAddedToPicks(int count);

  /// No description provided for @detailTabSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get detailTabSummary;

  /// No description provided for @detailTabStrength.
  ///
  /// In en, this message translates to:
  /// **'Form & stats'**
  String get detailTabStrength;

  /// No description provided for @detailSectionPick.
  ///
  /// In en, this message translates to:
  /// **'TrendCoach pick'**
  String get detailSectionPick;

  /// No description provided for @detailSectionGlance.
  ///
  /// In en, this message translates to:
  /// **'At a glance'**
  String get detailSectionGlance;

  /// No description provided for @detailLast5.
  ///
  /// In en, this message translates to:
  /// **'{team} · last 5'**
  String detailLast5(String team);

  /// No description provided for @detailH2hLine.
  ///
  /// In en, this message translates to:
  /// **'Last {count} meetings · {team} {w}W {d}D {l}L'**
  String detailH2hLine(int count, String team, int w, int d, int l);

  /// No description provided for @detailMoreInStrength.
  ///
  /// In en, this message translates to:
  /// **'See form, head-to-head and standings in the Form & stats tab.'**
  String get detailMoreInStrength;

  /// No description provided for @detailSectionInjuries.
  ///
  /// In en, this message translates to:
  /// **'Injuries · Top scorers'**
  String get detailSectionInjuries;

  /// No description provided for @detailInjuries.
  ///
  /// In en, this message translates to:
  /// **'{team} injuries'**
  String detailInjuries(String team);

  /// No description provided for @detailNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get detailNone;

  /// No description provided for @detailTopScorers.
  ///
  /// In en, this message translates to:
  /// **'Top scorers'**
  String get detailTopScorers;

  /// No description provided for @detailScorerUnknown.
  ///
  /// In en, this message translates to:
  /// **'{team}: no data'**
  String detailScorerUnknown(String team);

  /// No description provided for @detailScorer.
  ///
  /// In en, this message translates to:
  /// **'{team} {name}'**
  String detailScorer(String team, String name);

  /// No description provided for @detailScorerGoals.
  ///
  /// In en, this message translates to:
  /// **'{team} {name} {goals} goals'**
  String detailScorerGoals(String team, String name, int goals);

  /// No description provided for @detailSectionForm.
  ///
  /// In en, this message translates to:
  /// **'Last 5 matches'**
  String get detailSectionForm;

  /// No description provided for @detailVenueHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get detailVenueHome;

  /// No description provided for @detailVenueAway.
  ///
  /// In en, this message translates to:
  /// **'Away'**
  String get detailVenueAway;

  /// No description provided for @detailNoRecentMatches.
  ///
  /// In en, this message translates to:
  /// **'No recent match data.'**
  String get detailNoRecentMatches;

  /// No description provided for @detailSectionH2h.
  ///
  /// In en, this message translates to:
  /// **'Head-to-head (last {count})'**
  String detailSectionH2h(int count);

  /// No description provided for @detailNoH2h.
  ///
  /// In en, this message translates to:
  /// **'No previous meetings.'**
  String get detailNoH2h;

  /// No description provided for @detailH2hHomeBasis.
  ///
  /// In en, this message translates to:
  /// **'For the home side: {w}W {d}D {l}L'**
  String detailH2hHomeBasis(int w, int d, int l);

  /// No description provided for @detailSectionStandings.
  ///
  /// In en, this message translates to:
  /// **'Standings · Goals'**
  String get detailSectionStandings;

  /// No description provided for @detailPrevSeason.
  ///
  /// In en, this message translates to:
  /// **'Previous season'**
  String get detailPrevSeason;

  /// No description provided for @detailSeason.
  ///
  /// In en, this message translates to:
  /// **'{season} season'**
  String detailSeason(String season);

  /// No description provided for @detailRank.
  ///
  /// In en, this message translates to:
  /// **'Position'**
  String get detailRank;

  /// No description provided for @detailRankValue.
  ///
  /// In en, this message translates to:
  /// **'#{rank}'**
  String detailRankValue(int rank);

  /// No description provided for @detailPoints.
  ///
  /// In en, this message translates to:
  /// **'Points'**
  String get detailPoints;

  /// No description provided for @detailGoalsForAgainst.
  ///
  /// In en, this message translates to:
  /// **'GF/GA'**
  String get detailGoalsForAgainst;

  /// No description provided for @detailHomeAwayRecord.
  ///
  /// In en, this message translates to:
  /// **'Home · Away record'**
  String get detailHomeAwayRecord;

  /// No description provided for @detailSectionTeamStats.
  ///
  /// In en, this message translates to:
  /// **'Team stats'**
  String get detailSectionTeamStats;

  /// No description provided for @detailModelBasis.
  ///
  /// In en, this message translates to:
  /// **'Model data · multiple seasons combined'**
  String get detailModelBasis;

  /// No description provided for @detailGoalsPerGame.
  ///
  /// In en, this message translates to:
  /// **'Goals per game'**
  String get detailGoalsPerGame;

  /// No description provided for @detailConcededPerGame.
  ///
  /// In en, this message translates to:
  /// **'Conceded per game'**
  String get detailConcededPerGame;

  /// No description provided for @detailWinAfterFirstGoal.
  ///
  /// In en, this message translates to:
  /// **'Win % after scoring first'**
  String get detailWinAfterFirstGoal;

  /// No description provided for @detailPrevSeasonShort.
  ///
  /// In en, this message translates to:
  /// **'Previous season'**
  String get detailPrevSeasonShort;

  /// No description provided for @detailThisSeason.
  ///
  /// In en, this message translates to:
  /// **'This season'**
  String get detailThisSeason;

  /// No description provided for @detailCleanSheets.
  ///
  /// In en, this message translates to:
  /// **'Clean sheets'**
  String get detailCleanSheets;

  /// No description provided for @detailFailedToScore.
  ///
  /// In en, this message translates to:
  /// **'Failed to score'**
  String get detailFailedToScore;

  /// No description provided for @detailLongestWinStreak.
  ///
  /// In en, this message translates to:
  /// **'Longest win streak'**
  String get detailLongestWinStreak;

  /// No description provided for @detailLongestLossStreak.
  ///
  /// In en, this message translates to:
  /// **'Longest losing streak'**
  String get detailLongestLossStreak;

  /// No description provided for @detailFormation.
  ///
  /// In en, this message translates to:
  /// **'Main formation'**
  String get detailFormation;

  /// No description provided for @detailGoalPeak.
  ///
  /// In en, this message translates to:
  /// **'Peak scoring period'**
  String get detailGoalPeak;

  /// No description provided for @detailMembersCompact.
  ///
  /// In en, this message translates to:
  /// **'Form, head-to-head and standings are for members.'**
  String get detailMembersCompact;

  /// No description provided for @detailLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load match details.'**
  String get detailLoadFailed;

  /// No description provided for @detailMembersFull.
  ///
  /// In en, this message translates to:
  /// **'Recent form, head-to-head, standings and team stats\nare available with TrendCoach membership.'**
  String get detailMembersFull;

  /// No description provided for @detailInPicksRemove.
  ///
  /// In en, this message translates to:
  /// **'Added · Remove'**
  String get detailInPicksRemove;

  /// No description provided for @detailCannotAdd.
  ///
  /// In en, this message translates to:
  /// **'Can\'t add'**
  String get detailCannotAdd;

  /// No description provided for @detailAddToPicks.
  ///
  /// In en, this message translates to:
  /// **'Add to My picks'**
  String get detailAddToPicks;

  /// No description provided for @detailAskCoach.
  ///
  /// In en, this message translates to:
  /// **'Ask the coach'**
  String get detailAskCoach;

  /// No description provided for @formWin.
  ///
  /// In en, this message translates to:
  /// **'W'**
  String get formWin;

  /// No description provided for @formLoss.
  ///
  /// In en, this message translates to:
  /// **'L'**
  String get formLoss;

  /// No description provided for @formDraw.
  ///
  /// In en, this message translates to:
  /// **'D'**
  String get formDraw;

  /// No description provided for @picksTitle.
  ///
  /// In en, this message translates to:
  /// **'My picks'**
  String get picksTitle;

  /// No description provided for @picksFilterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get picksFilterAll;

  /// No description provided for @picksFilterOpen.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get picksFilterOpen;

  /// No description provided for @picksFilterSettled.
  ///
  /// In en, this message translates to:
  /// **'Settled'**
  String get picksFilterSettled;

  /// No description provided for @picksEmptySettled.
  ///
  /// In en, this message translates to:
  /// **'No settled picks yet.\nResults fill in about 2 hours after the final whistle.'**
  String get picksEmptySettled;

  /// No description provided for @picksEmpty.
  ///
  /// In en, this message translates to:
  /// **'No picks yet.\nTap \"Add to My picks\" on a likely match in the Matches tab.'**
  String get picksEmpty;

  /// No description provided for @picksHitRate.
  ///
  /// In en, this message translates to:
  /// **'Match hit rate'**
  String get picksHitRate;

  /// No description provided for @picksPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get picksPending;

  /// No description provided for @picksPendingCount.
  ///
  /// In en, this message translates to:
  /// **'{count}'**
  String picksPendingCount(int count);

  /// No description provided for @picksComboHits.
  ///
  /// In en, this message translates to:
  /// **'Combos won'**
  String get picksComboHits;

  /// No description provided for @picksCombo.
  ///
  /// In en, this message translates to:
  /// **'Combo · {count, plural, =1{1 match} other{{count} matches}}'**
  String picksCombo(int count);

  /// No description provided for @picksSingle.
  ///
  /// In en, this message translates to:
  /// **'Single pick'**
  String get picksSingle;

  /// No description provided for @picksComboProbAtSave.
  ///
  /// In en, this message translates to:
  /// **'Chance all hit (model, when added) {prob}'**
  String picksComboProbAtSave(String prob);

  /// No description provided for @cartBarCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 match in My picks} other{{count} matches in My picks}}'**
  String cartBarCount(int count);

  /// No description provided for @cartAllHitProb.
  ///
  /// In en, this message translates to:
  /// **'Chance all hit {prob}'**
  String cartAllHitProb(String prob);

  /// No description provided for @cartSaved.
  ///
  /// In en, this message translates to:
  /// **'Added to My picks. Correct/wrong fills in after the match.'**
  String get cartSaved;

  /// No description provided for @cartViewPicks.
  ///
  /// In en, this message translates to:
  /// **'View My picks'**
  String get cartViewPicks;

  /// No description provided for @cartSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t save. Please try again.'**
  String get cartSaveFailed;

  /// No description provided for @cartTitleCombo.
  ///
  /// In en, this message translates to:
  /// **'My picks · {count} matches · Combo'**
  String cartTitleCombo(int count);

  /// No description provided for @cartEmpty.
  ///
  /// In en, this message translates to:
  /// **'No matches added.'**
  String get cartEmpty;

  /// No description provided for @cartRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get cartRemove;

  /// No description provided for @cartAllHitProbModel.
  ///
  /// In en, this message translates to:
  /// **'Chance all hit (model)'**
  String get cartAllHitProbModel;

  /// No description provided for @cartNoBetting.
  ///
  /// In en, this message translates to:
  /// **'You can\'t place bets in this app. Saved picks are marked correct or wrong automatically after the match.'**
  String get cartNoBetting;

  /// No description provided for @cartSaving.
  ///
  /// In en, this message translates to:
  /// **'Saving…'**
  String get cartSaving;

  /// No description provided for @cartSave.
  ///
  /// In en, this message translates to:
  /// **'Save to My picks'**
  String get cartSave;

  /// No description provided for @recordSectionHistory.
  ///
  /// In en, this message translates to:
  /// **'The record so far'**
  String get recordSectionHistory;

  /// No description provided for @recordSectionCalibration.
  ///
  /// In en, this message translates to:
  /// **'Forecast vs actual'**
  String get recordSectionCalibration;

  /// No description provided for @recordSectionLive.
  ///
  /// In en, this message translates to:
  /// **'Live record'**
  String get recordSectionLive;

  /// No description provided for @recordSectionLeagues.
  ///
  /// In en, this message translates to:
  /// **'Hit rate by league'**
  String get recordSectionLeagues;

  /// No description provided for @recordFootnote.
  ///
  /// In en, this message translates to:
  /// **'The backtest predicts past matches using only data available at the time, and is counted separately from the live record. Hit rates do not guarantee future results.'**
  String get recordFootnote;

  /// No description provided for @recordOverline.
  ///
  /// In en, this message translates to:
  /// **'Track record · Backtest'**
  String get recordOverline;

  /// No description provided for @recordStrongRate.
  ///
  /// In en, this message translates to:
  /// **'Strong hit rate · {hits} of {count} matches'**
  String recordStrongRate(int count, int hits);

  /// No description provided for @recordGapTitle.
  ///
  /// In en, this message translates to:
  /// **'What selection changes'**
  String get recordGapTitle;

  /// No description provided for @recordGapAll.
  ///
  /// In en, this message translates to:
  /// **'Every match'**
  String get recordGapAll;

  /// No description provided for @recordGapPicked.
  ///
  /// In en, this message translates to:
  /// **'TrendCoach\'s picks'**
  String get recordGapPicked;

  /// No description provided for @recordStreakCaption.
  ///
  /// In en, this message translates to:
  /// **'Longest Strong streak · consecutive correct picks without a miss'**
  String get recordStreakCaption;

  /// No description provided for @recordStreakSemantics.
  ///
  /// In en, this message translates to:
  /// **'{count} correct in a row'**
  String recordStreakSemantics(int count);

  /// No description provided for @recordMonthsUnit.
  ///
  /// In en, this message translates to:
  /// **' months'**
  String get recordMonthsUnit;

  /// No description provided for @recordMonthsCaption.
  ///
  /// In en, this message translates to:
  /// **'Months at 65%+ · months with 10+ published picks'**
  String get recordMonthsCaption;

  /// No description provided for @recordMonthsSemantics.
  ///
  /// In en, this message translates to:
  /// **'Monthly hit rate chart. {above} of {count} months at 65% or higher'**
  String recordMonthsSemantics(int count, int above);

  /// No description provided for @recordThinMonths.
  ///
  /// In en, this message translates to:
  /// **'Small dots below = {count} months with too few picks (not counted)'**
  String recordThinMonths(int count);

  /// No description provided for @recordYearsCaption.
  ///
  /// In en, this message translates to:
  /// **'By year · all matches that cleared the bar'**
  String get recordYearsCaption;

  /// No description provided for @recordChipStreak.
  ///
  /// In en, this message translates to:
  /// **'in a row'**
  String get recordChipStreak;

  /// No description provided for @recordChipMonths.
  ///
  /// In en, this message translates to:
  /// **'months 65%+'**
  String get recordChipMonths;

  /// No description provided for @recordChipWeeks.
  ///
  /// In en, this message translates to:
  /// **'weeks 70%+'**
  String get recordChipWeeks;

  /// No description provided for @recordInfoTitle.
  ///
  /// In en, this message translates to:
  /// **'How it\'s counted'**
  String get recordInfoTitle;

  /// No description provided for @recordLegendModel.
  ///
  /// In en, this message translates to:
  /// **'Model probability'**
  String get recordLegendModel;

  /// No description provided for @recordLegendActual.
  ///
  /// In en, this message translates to:
  /// **'Actual hit rate'**
  String get recordLegendActual;

  /// No description provided for @recordRecentDots.
  ///
  /// In en, this message translates to:
  /// **'Last {count} picks'**
  String recordRecentDots(int count);

  /// No description provided for @recordWeeksCaption.
  ///
  /// In en, this message translates to:
  /// **'Weeks at 70%+ · weeks with 5+ published picks'**
  String get recordWeeksCaption;

  /// No description provided for @recordLiveHitRate.
  ///
  /// In en, this message translates to:
  /// **'Hit rate'**
  String get recordLiveHitRate;

  /// No description provided for @recordLiveStreak.
  ///
  /// In en, this message translates to:
  /// **'Current streak'**
  String get recordLiveStreak;

  /// No description provided for @recordLiveLongest.
  ///
  /// In en, this message translates to:
  /// **'Best {count}'**
  String recordLiveLongest(int count);

  /// No description provided for @recordHit.
  ///
  /// In en, this message translates to:
  /// **'Hit'**
  String get recordHit;

  /// No description provided for @recordMiss.
  ///
  /// In en, this message translates to:
  /// **'Miss'**
  String get recordMiss;

  /// No description provided for @recordRevealedBefore.
  ///
  /// In en, this message translates to:
  /// **'{hours}h before'**
  String recordRevealedBefore(int hours);

  /// No description provided for @recordRefLow.
  ///
  /// In en, this message translates to:
  /// **'Reference leagues · lower accuracy (Strong only)'**
  String get recordRefLow;

  /// No description provided for @recordRefSmall.
  ///
  /// In en, this message translates to:
  /// **'Reference leagues · small sample (Strong only)'**
  String get recordRefSmall;

  /// No description provided for @recordCollapse.
  ///
  /// In en, this message translates to:
  /// **'Show less'**
  String get recordCollapse;

  /// No description provided for @recordShowAllLeagues.
  ///
  /// In en, this message translates to:
  /// **'Show all leagues · {count}'**
  String recordShowAllLeagues(int count);

  /// No description provided for @recordCtaTitle.
  ///
  /// In en, this message translates to:
  /// **'Get the next likely matches 72 hours early'**
  String get recordCtaTitle;

  /// No description provided for @recordCtaSub.
  ///
  /// In en, this message translates to:
  /// **'Only members get picks before kickoff'**
  String get recordCtaSub;

  /// No description provided for @recordCtaButton.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get recordCtaButton;

  /// No description provided for @chartGapRowSemantics.
  ///
  /// In en, this message translates to:
  /// **'{label} {rate} percent, {count, plural, =1{1 match} other{{count} matches}}'**
  String chartGapRowSemantics(String label, String rate, int count);

  /// No description provided for @chartCalibSemantics.
  ///
  /// In en, this message translates to:
  /// **'Model {band}, actual {rate} percent, {count, plural, =1{1 match} other{{count} matches}}'**
  String chartCalibSemantics(String band, String rate, int count);

  /// No description provided for @introPaymentSoon.
  ///
  /// In en, this message translates to:
  /// **'Payments open soon. Take a look at the track record first.'**
  String get introPaymentSoon;

  /// No description provided for @introP1Over.
  ///
  /// In en, this message translates to:
  /// **'Backtest · 2 years'**
  String get introP1Over;

  /// No description provided for @introP1Title.
  ///
  /// In en, this message translates to:
  /// **'We only publish\nhigh-probability matches'**
  String get introP1Title;

  /// No description provided for @introP1StrongRate.
  ///
  /// In en, this message translates to:
  /// **'Strong hit rate · {hits} of {count} matches'**
  String introP1StrongRate(int count, int hits);

  /// No description provided for @introP1AllPicks.
  ///
  /// In en, this message translates to:
  /// **'Including Likely, all published picks: {rate} · {count} matches'**
  String introP1AllPicks(String rate, String count);

  /// No description provided for @introP1DotsSemantics.
  ///
  /// In en, this message translates to:
  /// **'Dot chart of {count} Strong picks. {hits} hits, {misses} misses'**
  String introP1DotsSemantics(int count, int hits, int misses);

  /// No description provided for @introLegendHit.
  ///
  /// In en, this message translates to:
  /// **'Hit {count}'**
  String introLegendHit(int count);

  /// No description provided for @introLegendMiss.
  ///
  /// In en, this message translates to:
  /// **'Miss {count}'**
  String introLegendMiss(int count);

  /// No description provided for @introLegendOrder.
  ///
  /// In en, this message translates to:
  /// **'In order · misses included'**
  String get introLegendOrder;

  /// No description provided for @introP2Over.
  ///
  /// In en, this message translates to:
  /// **'Selection'**
  String get introP2Over;

  /// No description provided for @introP2Title.
  ///
  /// In en, this message translates to:
  /// **'Out of 100 matches,\nwe pick just 9'**
  String get introP2Title;

  /// No description provided for @introP2Sub.
  ///
  /// In en, this message translates to:
  /// **'We publish only matches with a high enough probability and leave the rest out.'**
  String get introP2Sub;

  /// No description provided for @introP2GridSemantics.
  ///
  /// In en, this message translates to:
  /// **'Illustration: 9 of 100 matches picked'**
  String get introP2GridSemantics;

  /// No description provided for @introP2OutOf.
  ///
  /// In en, this message translates to:
  /// **'  / {total} matches published'**
  String introP2OutOf(String total);

  /// No description provided for @introP2Calibrated.
  ///
  /// In en, this message translates to:
  /// **'Right as often as we said'**
  String get introP2Calibrated;

  /// No description provided for @introBandRange.
  ///
  /// In en, this message translates to:
  /// **'Model {lo}–{hi}%'**
  String introBandRange(int lo, int hi);

  /// No description provided for @introBandOver.
  ///
  /// In en, this message translates to:
  /// **'Model {lo}%+'**
  String introBandOver(int lo);

  /// No description provided for @introBandCount.
  ///
  /// In en, this message translates to:
  /// **'n={count}'**
  String introBandCount(int count);

  /// No description provided for @introP3Over.
  ///
  /// In en, this message translates to:
  /// **'Consistency'**
  String get introP3Over;

  /// No description provided for @introP3Title.
  ///
  /// In en, this message translates to:
  /// **'Not one hot month,\nbut steady month after month'**
  String get introP3Title;

  /// No description provided for @introP3Caption.
  ///
  /// In en, this message translates to:
  /// **'Months at 65%+ · only months with 10+ qualifying matches counted'**
  String get introP3Caption;

  /// No description provided for @introP3Semantics.
  ///
  /// In en, this message translates to:
  /// **'Monthly hit rate chart. {above} of {count} months at 65% or higher'**
  String introP3Semantics(int count, int above);

  /// No description provided for @introP3Thin.
  ///
  /// In en, this message translates to:
  /// **'Small dots below = {count} months with too few picks (under 10, not counted)'**
  String introP3Thin(int count);

  /// No description provided for @introYear.
  ///
  /// In en, this message translates to:
  /// **'{year}'**
  String introYear(String year);

  /// No description provided for @introYearUntil.
  ///
  /// In en, this message translates to:
  /// **'{count} matches · through {date}'**
  String introYearUntil(int count, String date);

  /// No description provided for @introP4Over.
  ///
  /// In en, this message translates to:
  /// **'TRENDCOACH MEMBERSHIP'**
  String get introP4Over;

  /// No description provided for @introP4Title.
  ///
  /// In en, this message translates to:
  /// **'The next likely matches,\n72 hours before kickoff'**
  String get introP4Title;

  /// No description provided for @introP4Recent.
  ///
  /// In en, this message translates to:
  /// **'Last {count} Strong picks: {hits} hits · overall {rate} ({total} matches)'**
  String introP4Recent(int count, int hits, int total, String rate);

  /// No description provided for @introBenefit1.
  ///
  /// In en, this message translates to:
  /// **'Every Strong and Likely match, 72 hours before kickoff'**
  String get introBenefit1;

  /// No description provided for @introBenefit2.
  ///
  /// In en, this message translates to:
  /// **'Picks never change once published · graded automatically'**
  String get introBenefit2;

  /// No description provided for @introBenefit3.
  ///
  /// In en, this message translates to:
  /// **'Ask the AI coach why it made a pick'**
  String get introBenefit3;

  /// No description provided for @introBenefit4.
  ///
  /// In en, this message translates to:
  /// **'Full track record by tier and league'**
  String get introBenefit4;

  /// No description provided for @introPlanName.
  ///
  /// In en, this message translates to:
  /// **'Premium membership'**
  String get introPlanName;

  /// No description provided for @introPlanTerms.
  ///
  /// In en, this message translates to:
  /// **'Monthly · cancel anytime'**
  String get introPlanTerms;

  /// No description provided for @introPerMonth.
  ///
  /// In en, this message translates to:
  /// **'/mo'**
  String get introPerMonth;

  /// No description provided for @introLegal.
  ///
  /// In en, this message translates to:
  /// **'Restore purchases · Terms · Privacy\nThe backtest recalculates past matches using only data available at the time and does not guarantee future results. Gambling help (Korea): 1336'**
  String get introLegal;

  /// No description provided for @introProgress.
  ///
  /// In en, this message translates to:
  /// **'Progress'**
  String get introProgress;

  /// No description provided for @introLogin.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get introLogin;

  /// No description provided for @introSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get introSkip;

  /// No description provided for @introStart.
  ///
  /// In en, this message translates to:
  /// **'Start for {price}/month'**
  String introStart(String price);

  /// No description provided for @introNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get introNext;

  /// No description provided for @introAutoRenew.
  ///
  /// In en, this message translates to:
  /// **'Renews monthly · cancel anytime'**
  String get introAutoRenew;

  /// No description provided for @introSource.
  ///
  /// In en, this message translates to:
  /// **'Backtest · predicted using only data available at the time'**
  String get introSource;

  /// No description provided for @loadingGeneric.
  ///
  /// In en, this message translates to:
  /// **'Loading'**
  String get loadingGeneric;

  /// No description provided for @loadingMatches1.
  ///
  /// In en, this message translates to:
  /// **'Reading upcoming matches'**
  String get loadingMatches1;

  /// No description provided for @loadingMatches2.
  ///
  /// In en, this message translates to:
  /// **'Checking published picks'**
  String get loadingMatches2;

  /// No description provided for @loadingRecord1.
  ///
  /// In en, this message translates to:
  /// **'Reading the backtest record'**
  String get loadingRecord1;

  /// No description provided for @loadingRecord2.
  ///
  /// In en, this message translates to:
  /// **'Matching recent results'**
  String get loadingRecord2;

  /// No description provided for @loadingDetail1.
  ///
  /// In en, this message translates to:
  /// **'Reading form and head-to-head'**
  String get loadingDetail1;

  /// No description provided for @loadingPicks1.
  ///
  /// In en, this message translates to:
  /// **'Opening your picks'**
  String get loadingPicks1;

  /// No description provided for @loadingAlmost.
  ///
  /// In en, this message translates to:
  /// **'Almost there'**
  String get loadingAlmost;

  /// No description provided for @settingsSignedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {email}'**
  String settingsSignedInAs(String email);

  /// No description provided for @settingsSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get settingsSignIn;

  /// No description provided for @settingsDevToken.
  ///
  /// In en, this message translates to:
  /// **'Developer token (debug builds only)'**
  String get settingsDevToken;

  /// No description provided for @loginTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to TrendCoach'**
  String get loginTitle;

  /// No description provided for @loginSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your TrendSoccer account works here too.'**
  String get loginSubtitle;

  /// No description provided for @loginWithApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get loginWithApple;

  /// No description provided for @loginWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get loginWithGoogle;

  /// No description provided for @loginUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Sign-in isn\'t set up in this build yet.'**
  String get loginUnavailable;

  /// No description provided for @loginFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t sign in. Please try again.'**
  String get loginFailed;

  /// No description provided for @loginCooldown.
  ///
  /// In en, this message translates to:
  /// **'This account was deleted recently. You can sign up again 7 days after deletion.'**
  String get loginCooldown;

  /// No description provided for @loginEmailRequired.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t get an email address from this account. Please try another account.'**
  String get loginEmailRequired;

  /// No description provided for @loginTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms of Service'**
  String get loginTerms;

  /// No description provided for @loginPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get loginPrivacy;

  /// No description provided for @consentTitle.
  ///
  /// In en, this message translates to:
  /// **'One last step'**
  String get consentTitle;

  /// No description provided for @consentSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Agree to the terms to create your account.'**
  String get consentSubtitle;

  /// No description provided for @consentSignedInAs.
  ///
  /// In en, this message translates to:
  /// **'Account: {email}'**
  String consentSignedInAs(String email);

  /// No description provided for @consentAll.
  ///
  /// In en, this message translates to:
  /// **'Agree to all'**
  String get consentAll;

  /// No description provided for @consentTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms of Service (required)'**
  String get consentTerms;

  /// No description provided for @consentPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Collection and use of personal information (required)'**
  String get consentPrivacy;

  /// No description provided for @consentMarketing.
  ///
  /// In en, this message translates to:
  /// **'News and offers (optional)'**
  String get consentMarketing;

  /// No description provided for @consentView.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get consentView;

  /// No description provided for @consentContinue.
  ///
  /// In en, this message translates to:
  /// **'Agree and continue'**
  String get consentContinue;

  /// No description provided for @consentBack.
  ///
  /// In en, this message translates to:
  /// **'Use another account'**
  String get consentBack;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'ko'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'ko':
      return AppLocalizationsKo();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
