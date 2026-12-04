/// 1X2 픽. 서버 코드값은 HOME/DRAW/AWAY.
enum Pick {
  home('HOME', '홈승'),
  draw('DRAW', '무승부'),
  away('AWAY', '원정승');

  const Pick(this.code, this.label);

  final String code;
  final String label;

  static Pick? fromCode(Object? code) => values.where((p) => p.code == code).firstOrNull;

  String teamLabel(String home, String away) => switch (this) {
        Pick.home => '$home 승',
        Pick.draw => '무승부',
        Pick.away => '$away 승',
      };
}
