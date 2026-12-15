import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trendcoach/core/auth/token_store.dart';
import 'package:trendcoach/core/session/session.dart';

void main() {
  test('/api/coach/me 파싱: 코치 플랜 활성 = 멤버', () {
    final s = Session.fromJson({
      'authed': true,
      'ts': {'active': true, 'expiresAt': '2027-01-01T00:00:00Z'},
      'coach': {'active': false, 'expiresAt': null, 'plan': null},
      'bundleEligible': true,
    });
    expect(s.authed, isTrue);
    expect(s.member, isFalse, reason: '메인 프리미엄만으로는 코치 멤버가 아니다');
    expect(s.mainPremium, isTrue);
    expect(s.bundleEligible, isTrue);

    final m = Session.fromJson({
      'authed': true,
      'coach': {'active': true, 'expiresAt': '2027-01-01T00:00:00Z', 'plan': 'monthly'},
    });
    expect(m.member, isTrue);
    expect(m.plan, 'monthly');
    expect(m.memberExpiresAt, DateTime.utc(2027));
    expect(Session.fromJson({}).authed, isFalse, reason: '필드 없어도 터지지 않음');
  });

  test('토큰이 없으면 서버에 묻지 않고 비회원', () async {
    final c = ProviderContainer(overrides: [tokenStoreProvider.overrideWithValue(MemoryTokenStore())]);
    addTearDown(c.dispose);
    final s = await c.read(sessionProvider.future);
    expect(s.authed, isFalse);
    expect(s.member, isFalse);
  });
}
