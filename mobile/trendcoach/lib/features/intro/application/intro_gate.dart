import 'package:shared_preferences/shared_preferences.dart';

/// 인트로를 어떻게 보여 줄지.
enum IntroMode {
  /// 첫 실행: 4장 전체
  full,

  /// 비회원 재방문: 24시간에 한 번, 마지막(멤버십) 장만
  paywall,

  /// 보여 주지 않음(멤버이거나 24시간 안에 이미 봤음)
  none,
}

/// 첫 실행·재방문 노출 규칙. 자동 노출은 24시간에 1번(반복 간섭 방지), 그 밖에는 잠긴 곳을 누를 때만.
/// - 첫 실행 여부는 기기 값만으로 바로 판단(네트워크를 기다리지 않음 → 홈이 먼저 번쩍이지 않게).
/// - 본 기록: 마지막 장에 닿거나 닫을 때 seen, 멤버십 장을 띄울 때 그 시각.
class IntroGate {
  IntroGate({DateTime Function()? now}) : _now = now ?? DateTime.now;

  final DateTime Function() _now;
  static const _seenKey = 'intro_seen_v1';
  static const _paywallKey = 'intro_paywall_at';
  static const cooldown = Duration(hours: 24);

  Future<SharedPreferences?> _prefs() async {
    try {
      return await SharedPreferences.getInstance();
    } catch (_) {
      return null;
    }
  }

  /// 처음 실행인가(저장소를 못 읽으면 false — 괴롭히지 않는다)
  Future<bool> isFirstRun() async {
    final p = await _prefs();
    return p != null && p.getBool(_seenKey) != true;
  }

  /// 재방문 비회원에게 멤버십 장을 다시 보여 줄 때가 됐나
  Future<bool> paywallDue() async {
    final p = await _prefs();
    if (p == null) return false;
    final last = p.getInt(_paywallKey);
    if (last == null) return true;
    return _now().difference(DateTime.fromMillisecondsSinceEpoch(last)) >= cooldown;
  }

  Future<IntroMode> modeFor({required bool member}) async {
    if (member) return IntroMode.none;
    if (await isFirstRun()) return IntroMode.full;
    return await paywallDue() ? IntroMode.paywall : IntroMode.none;
  }

  Future<void> markSeen() async => (await _prefs())?.setBool(_seenKey, true);

  Future<void> markPaywallShown() async => (await _prefs())?.setInt(_paywallKey, _now().millisecondsSinceEpoch);

  /// 닫을 때: 둘 다 기록
  Future<void> markShown() async {
    await markSeen();
    await markPaywallShown();
  }
}
