import 'package:material_ui/material_ui.dart';

import 'app_localizations.dart';

export 'app_localizations.dart';

/// 문구: `context.l10n.navCoach`. 기준 문구는 app_en.arb, 한국어는 app_ko.arb.
extension L10nContext on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);

  /// 지금 화면 언어가 한국어인가(리그 이름처럼 데이터에 두 언어가 다 있는 경우에 고르는 용도).
  bool get isKorean => AppLocalizations.of(this).localeName == 'ko';
}

/// 앱 전체에 넣는 delegate. Material 위젯 문구는 material_ui 쪽 것을 쓴다.
const appLocalizationsDelegates = <LocalizationsDelegate<dynamic>>[
  AppLocalizations.delegate,
  ...GlobalMaterialLocalizations.delegates,
];
