import 'dart:convert';

/// 모바일 JWT 의 본문(payload)만 읽는다. 서명 검증은 서버가 한다.
/// 화면 표시(이메일)와 만료된 토큰을 미리 버리는 용도.
class JwtClaims {
  const JwtClaims({this.email, this.expiresAt});

  final String? email;
  final DateTime? expiresAt;

  bool isExpired([DateTime? now]) => expiresAt != null && !(now ?? DateTime.now()).isBefore(expiresAt!);

  /// 형식이 틀리면 빈 값(오류를 던지지 않는다).
  static JwtClaims parse(String token) {
    final parts = token.split('.');
    if (parts.length != 3) return const JwtClaims();
    try {
      final json = jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))));
      if (json is! Map) return const JwtClaims();
      final exp = json['exp'];
      return JwtClaims(
        email: json['email'] is String ? json['email'] as String : null,
        expiresAt: exp is num ? DateTime.fromMillisecondsSinceEpoch((exp * 1000).round(), isUtc: true) : null,
      );
    } catch (_) {
      return const JwtClaims();
    }
  }
}
