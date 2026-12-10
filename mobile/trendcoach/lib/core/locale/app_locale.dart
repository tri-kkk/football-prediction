import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../l10n/app_localizations.dart';

/// 앱이 지원하는 언어. 영어가 기준이고 한국어는 번역본이다.
const supportedAppLocales = [Locale('en'), Locale('ko')];

/// 설정에서 고르는 언어. [system]이면 기기 언어를 따른다.
enum AppLanguage { system, en, ko }

/// 기기 언어 목록 중 앱이 지원하는 첫 언어. 하나도 없으면 영어.
Locale resolveAppLocale(Iterable<Locale> device) {
  for (final l in device) {
    for (final s in supportedAppLocales) {
      if (s.languageCode == l.languageCode) return s;
    }
  }
  return supportedAppLocales.first;
}

/// 기기 언어. 앱을 켠 채로 기기 언어를 바꿔도 따라간다.
class DeviceLocales extends Notifier<List<Locale>> with WidgetsBindingObserver {
  @override
  List<Locale> build() {
    final binding = WidgetsBinding.instance;
    binding.addObserver(this);
    ref.onDispose(() => binding.removeObserver(this));
    return binding.platformDispatcher.locales;
  }

  @override
  void didChangeLocales(List<Locale>? locales) {
    if (locales != null) state = locales;
  }
}

final deviceLocalesProvider = NotifierProvider<DeviceLocales, List<Locale>>(DeviceLocales.new);

/// 사용자가 고른 언어(기기에만 저장).
class LanguageChoice extends Notifier<AppLanguage> {
  static const _key = 'app_language';

  @override
  AppLanguage build() {
    _load();
    return AppLanguage.system;
  }

  Future<void> _load() async {
    try {
      final saved = (await SharedPreferences.getInstance()).getString(_key);
      final choice = AppLanguage.values.where((v) => v.name == saved).firstOrNull;
      if (choice != null) state = choice;
    } catch (_) {
      // 저장소를 못 읽으면 기기 언어
    }
  }

  Future<void> set(AppLanguage choice) async {
    state = choice;
    try {
      await (await SharedPreferences.getInstance()).setString(_key, choice.name);
    } catch (_) {}
  }
}

final languageChoiceProvider = NotifierProvider<LanguageChoice, AppLanguage>(LanguageChoice.new);

/// 지금 앱 언어. 화면(MaterialApp.locale)·날짜 형식·서버 요청(Accept-Language)이 모두 이 값을 따른다.
final appLocaleProvider = Provider<Locale>((ref) {
  final choice = ref.watch(languageChoiceProvider);
  final locale = choice == AppLanguage.system ? resolveAppLocale(ref.watch(deviceLocalesProvider)) : Locale(choice.name);
  Intl.defaultLocale = locale.languageCode;
  return locale;
});

/// 위젯 밖(컨트롤러·저장소)에서 문구가 필요할 때.
final l10nProvider = Provider<AppLocalizations>((ref) => lookupAppLocalizations(ref.watch(appLocaleProvider)));
