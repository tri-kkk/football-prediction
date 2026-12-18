import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../config/env.dart';
import '../locale/app_locale.dart';
import 'api_exception.dart';

/// 코치 API 호출 래퍼. 모든 요청에 Bearer JWT 를 붙인다
/// (서버 getCoachUser 가 Bearer JWT > NextAuth 쿠키 순으로 사용자 식별).
class ApiClient {
  ApiClient(this._dio);

  final Dio _dio;

  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? query}) =>
      _send(() => _dio.get<dynamic>(path, queryParameters: query));

  /// [bearer]를 주면 저장된 토큰 대신 그 토큰을 쓴다(약관 동의 전 임시 토큰).
  Future<Map<String, dynamic>> post(String path, Object? body, {String? bearer}) => _send(() => _dio.post<dynamic>(
        path,
        data: body,
        options: bearer == null ? null : Options(headers: {'Authorization': 'Bearer $bearer'}),
      ));

  Future<Map<String, dynamic>> put(String path, Object? body) =>
      _send(() => _dio.put<dynamic>(path, data: body));

  Future<Map<String, dynamic>> _send(Future<Response<dynamic>> Function() call) async {
    try {
      final res = await call();
      final data = res.data;
      if (data is Map<String, dynamic>) return data;
      throw ApiException(null, statusCode: res.statusCode, kind: ApiErrorKind.badResponse);
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }
}

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(BaseOptions(
    baseUrl: Env.apiBaseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 40),
    headers: {'Accept': 'application/json'},
  ));
  dio.interceptors.add(InterceptorsWrapper(
    onRequest: (options, handler) {
      final token = ref.read(authProvider).value;
      if (token != null && token.isNotEmpty && !options.headers.containsKey('Authorization')) {
        options.headers['Authorization'] = 'Bearer $token';
      }
      // 서버(lib/coachLang.ts)가 팀명·채팅 답변·오류 문구를 이 언어로 내려준다. 헤더가 없으면 서버는 한국어(웹 호환).
      final lang = ref.read(appLocaleProvider).languageCode;
      options.headers['X-Coach-Lang'] = lang;
      options.headers['Accept-Language'] = lang;
      handler.next(options);
    },
  ));
  return dio;
});

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient(ref.watch(dioProvider)));
