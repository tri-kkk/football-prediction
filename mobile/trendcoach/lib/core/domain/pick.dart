/// 1X2 픽. 서버 코드값은 HOME/DRAW/AWAY. 화면 문구는 l10n/labels.dart (PickLabels).
enum Pick {
  home('HOME'),
  draw('DRAW'),
  away('AWAY');

  const Pick(this.code);

  final String code;

  static Pick? fromCode(Object? code) => values.where((p) => p.code == code).firstOrNull;
}
