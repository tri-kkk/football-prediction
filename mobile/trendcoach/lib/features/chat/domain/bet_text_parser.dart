import '../../../core/domain/pick.dart';
import '../../matches/domain/match_signal.dart';

/// "맨유 승 2.1에 3만원" 같은 문장에서 배당·금액·픽 힌트를 뽑는다.
/// 서버 LLM 파싱이 붙은 뒤에도 미리보기 모드와 오프라인 검증용으로 남겨 둔다.
class ParsedBetText {
  const ParsedBetText({this.odds, this.stake, this.pick});

  final double? odds;
  final double? stake;
  final Pick? pick;

  bool get looksLikeBet => odds != null || stake != null;
}

final _man = RegExp(r'(\d+(?:\.\d+)?)\s*만(?:\s*(\d+)\s*천)?\s*원?');
final _chun = RegExp(r'(\d+)\s*천\s*원?');
final _wonOnly = RegExp(r'(\d{3,})\s*원');
final _odds = RegExp(r'(?<![\d.])(\d{1,3}\.\d{1,2})(?![\d.])(?!\s*[만천])');
final _draw = RegExp(r'무승부|(?:^|\s)무(?=\s|에|$)');

ParsedBetText parseBetText(String input) {
  final t = input.replaceAll(',', '');

  double? stake;
  final man = _man.firstMatch(t);
  if (man != null) {
    stake = double.parse(man[1]!) * 10000;
    if (man[2] != null) stake += int.parse(man[2]!) * 1000;
  } else {
    final chun = _chun.firstMatch(t);
    if (chun != null) {
      stake = double.parse(chun[1]!) * 1000;
    } else {
      final w = _wonOnly.firstMatch(t);
      if (w != null) stake = double.parse(w[1]!);
    }
  }

  double? odds;
  for (final m in _odds.allMatches(t)) {
    final v = double.parse(m[1]!);
    if (v >= 1.01 && v <= 1000) {
      odds = v;
      break;
    }
  }

  Pick? pick;
  if (_draw.hasMatch(t)) {
    pick = Pick.draw;
  } else if (t.contains('원정')) {
    pick = Pick.away;
  } else if (t.contains('홈')) {
    pick = Pick.home;
  }

  return ParsedBetText(odds: odds, stake: stake, pick: pick);
}

/// 문장에 팀 이름이 들어간 경기를 찾는다. side = 언급된 팀 쪽 픽.
({MatchSignal match, Pick side})? findMatchInText(String text, List<MatchSignal> matches) {
  String norm(String s) => s.replaceAll(RegExp(r'\s+'), '').toLowerCase();
  final t = norm(text);
  for (final m in matches) {
    final h = norm(m.home);
    final a = norm(m.away);
    final hitHome = h.isNotEmpty && t.contains(h);
    final hitAway = a.isNotEmpty && t.contains(a);
    if (hitHome || hitAway) {
      return (match: m, side: hitAway && !hitHome ? Pick.away : Pick.home);
    }
  }
  return null;
}
