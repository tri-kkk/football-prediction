import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/locale/app_locale.dart';
import '../l10n/l10n.dart';
import 'router.dart';
import 'theme.dart';

class TrendCoachApp extends ConsumerWidget {
  const TrendCoachApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp.router(
      onGenerateTitle: (context) => context.l10n.appTitle,
      debugShowCheckedModeBanner: false,
      // 영어 기준, 한국어 번역. 기기 언어를 따르고 설정에서 바꿀 수 있다.
      locale: ref.watch(appLocaleProvider),
      supportedLocales: supportedAppLocales,
      localizationsDelegates: appLocalizationsDelegates,
      theme: AppTheme.dark(),
      routerConfig: ref.watch(routerProvider),
    );
  }
}
