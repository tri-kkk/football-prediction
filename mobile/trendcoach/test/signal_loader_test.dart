import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:trendcoach/app/theme.dart';
import 'package:trendcoach/core/locale/app_locale.dart';
import 'package:trendcoach/core/widgets/async_view.dart';
import 'package:trendcoach/core/widgets/signal_loader.dart';
import 'package:trendcoach/l10n/l10n.dart';

Widget _app(Widget child, {bool reduce = false, double scale = 1, String lang = 'ko'}) => MaterialApp(
  theme: AppTheme.dark(),
  locale: Locale(lang),
  supportedLocales: supportedAppLocales,
  localizationsDelegates: appLocalizationsDelegates,
  home: Builder(
    builder: (context) => MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: reduce, textScaler: TextScaler.linear(scale)),
      child: Scaffold(body: child),
    ),
  ),
);

double _opacity(WidgetTester tester) => tester
    .widget<FadeTransition>(find.descendant(of: find.byType(SignalLoader), matching: find.byType(FadeTransition)).first)
    .opacity
    .value;

void main() {
  testWidgets('0.2초 뒤에 나타나고, 문구가 단계별로 바뀌다 마지막에서 멈춘다', (tester) async {
    await tester.pumpWidget(_app(const SignalLoader(lines: ['하나', '둘', '셋'])));
    expect(_opacity(tester), 0, reason: '짧은 로딩에서는 깜빡이지 않는다');
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pump(const Duration(milliseconds: 400));
    expect(_opacity(tester), 1);
    expect(find.text('하나'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1600));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('둘'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1600));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('셋'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    expect(find.text('셋'), findsOneWidget, reason: '마지막 문구에서 멈춘다');
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('모션 줄이기: 움직임 없이 첫 문구', (tester) async {
    await tester.pumpWidget(_app(const SignalLoader(lines: ['하나', '둘']), reduce: true));
    await tester.pump(const Duration(milliseconds: 250));
    expect(_opacity(tester), 1);
    expect(tester.hasRunningAnimations, isFalse);
    await tester.pump(const Duration(seconds: 3));
    expect(find.text('하나'), findsOneWidget);
  });

  testWidgets('AsyncView 로딩 = 화면별 문구의 로딩 연출, 데이터가 오면 내용', (tester) async {
    Widget view(AsyncValue<int> v) => _app(
      AsyncView<int>(value: v, loadingLines: (l) => [l.loadingMatches1, l.loadingAlmost], data: (n) => Text('데이터 $n')),
    );
    await tester.pumpWidget(view(const AsyncLoading()));
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(SignalLoader), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.text('다가오는 경기를 읽는 중'), findsOneWidget);
    await tester.pumpWidget(view(const AsyncData(3)));
    await tester.pumpAndSettle();
    expect(find.text('데이터 3'), findsOneWidget);
    expect(find.byType(SignalLoader), findsNothing);
  });

  for (final lang in ['en', 'ko']) {
    testWidgets('작은 화면 + 큰 글씨($lang): 넘침 없음', (tester) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        _app(
          Builder(builder: (c) => SignalLoader(lines: [c.l10n.loadingDetail1])),
          scale: 1.3,
          lang: lang,
        ),
      );
      await tester.pump(const Duration(milliseconds: 900));
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    });
  }
}
