import 'package:dio/dio.dart';

import '../../l10n/app_localizations.dart';

/// 서버 메시지가 없을 때 앱이 보여 줄 오류 종류(문구는 l10n).
enum ApiErrorKind { timeout, offline, badResponse, unknown }

/// 코치 API 오류. 서버는 { error, code? } 또는 { error: { code, message } } 형태로 내려준다.
///
/// [message]는 서버가 준 문구(서버가 요청 언어로 내려줌). 없으면 화면에서 [kind]로 문구를 고른다:
/// `e.describe(context.l10n)`.
class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode, this.code, this.kind = ApiErrorKind.unknown});

  final String? message;
  final int? statusCode;
  final String? code;
  final ApiErrorKind kind;

  bool get isUnauthorized => statusCode == 401;
  bool get isMembershipRequired => statusCode == 402 || code == 'MEMBERSHIP_REQUIRED';

  factory ApiException.fromDio(DioException e) {
    final res = e.response;
    final data = res?.data;
    String? message;
    String? code;
    if (data is Map) {
      final error = data['error'];
      if (error is Map) {
        // 모바일 API 형식: { success:false, error: { code, message } }
        message = error['message']?.toString();
        code = error['code']?.toString();
      } else {
        message = error?.toString();
        code = data['code']?.toString();
      }
    }
    final kind = switch (e.type) {
      DioExceptionType.connectionTimeout || DioExceptionType.sendTimeout || DioExceptionType.receiveTimeout =>
        ApiErrorKind.timeout,
      DioExceptionType.connectionError => ApiErrorKind.offline,
      _ => ApiErrorKind.unknown,
    };
    return ApiException(message, statusCode: res?.statusCode, code: code, kind: kind);
  }

  /// 사용자에게 보여 줄 문구: 서버 문구가 있으면 그것, 없으면 종류별 앱 문구.
  String describe(AppLocalizations l) =>
      message ??
      switch (kind) {
        ApiErrorKind.timeout => l.errorTimeout,
        ApiErrorKind.offline => l.errorOffline,
        ApiErrorKind.badResponse => l.errorBadResponse,
        ApiErrorKind.unknown => l.errorUnknown,
      };

  @override
  String toString() => message ?? 'ApiException(${kind.name}, $statusCode)';
}

/// 아무 오류나 사용자 문구로. ApiException이 아니면 [fallback].
String describeError(Object error, AppLocalizations l, {required String fallback}) =>
    error is ApiException ? error.describe(l) : fallback;
