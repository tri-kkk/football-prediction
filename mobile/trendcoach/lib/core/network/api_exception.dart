import 'package:dio/dio.dart';

/// 코치 API 오류. 서버는 { error, code? } 형태로 내려준다.
class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode, this.code});

  final String message;
  final int? statusCode;
  final String? code;

  bool get isUnauthorized => statusCode == 401;
  bool get isMembershipRequired => statusCode == 402 || code == 'MEMBERSHIP_REQUIRED';

  factory ApiException.fromDio(DioException e) {
    final res = e.response;
    final data = res?.data;
    String? message;
    String? code;
    if (data is Map) {
      message = data['error']?.toString();
      code = data['code']?.toString();
    }
    message ??= switch (e.type) {
      DioExceptionType.connectionTimeout ||
      DioExceptionType.sendTimeout ||
      DioExceptionType.receiveTimeout =>
        '서버 응답이 늦어요. 잠시 후 다시 시도해 주세요.',
      DioExceptionType.connectionError => '인터넷 연결을 확인해 주세요.',
      _ => '요청을 처리하지 못했어요.',
    };
    return ApiException(message, statusCode: res?.statusCode, code: code);
  }

  @override
  String toString() => message;
}
