// 서버 JSON 은 numeric 컬럼이 문자열로 올 때가 있어(Supabase numeric) 관대하게 읽는다.

double? asDouble(Object? v) => switch (v) {
      num n => n.toDouble(),
      String s => double.tryParse(s),
      _ => null,
    };

int? asInt(Object? v) => switch (v) {
      int n => n,
      num n => n.round(),
      String s => int.tryParse(s) ?? double.tryParse(s)?.round(),
      _ => null,
    };

String? asString(Object? v) => v?.toString();

DateTime? asDate(Object? v) => v is String ? DateTime.tryParse(v) : null;

Map<String, dynamic> asMap(Object? v) => v is Map<String, dynamic> ? v : const {};

List<Map<String, dynamic>> asMapList(Object? v) =>
    v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];
