import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../network/api_exception.dart';

/// AsyncValue 공통 처리: 로딩 / 401 로그인 필요 / 402 멤버십 필요 / 일반 오류.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({super.key, required this.value, required this.data, this.onRetry});

  final AsyncValue<T> value;
  final Widget Function(T data) data;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return switch (value) {
      AsyncData(:final value) => data(value),
      AsyncError(:final error) => ErrorPanel(error: error, onRetry: onRetry),
      _ => const Center(child: CircularProgressIndicator(strokeWidth: 2)),
    };
  }
}

class ErrorPanel extends StatelessWidget {
  const ErrorPanel({super.key, required this.error, this.onRetry});

  final Object error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final e = error is ApiException ? error as ApiException : null;
    final (IconData icon, String title, String body, Widget? action) = switch (e) {
      ApiException(isUnauthorized: true) => (
          Icons.lock_outline,
          '로그인이 필요해요',
          '소셜 로그인은 다음 단계에서 붙여요. 지금은 설정에서 개발용 토큰을 넣어 주세요.',
          FilledButton(onPressed: () => context.push('/settings'), child: const Text('설정 열기')),
        ),
      ApiException(isMembershipRequired: true) => (
          Icons.workspace_premium_outlined,
          '멤버십 전용이에요',
          'TrendCoach 멤버십에 가입하면 기록과 리포트를 쓸 수 있어요.',
          null,
        ),
      _ => (
          Icons.error_outline,
          '불러오지 못했어요',
          e?.message ?? '잠시 후 다시 시도해 주세요.',
          onRetry == null ? null : OutlinedButton(onPressed: onRetry, child: const Text('다시 시도')),
        ),
    };

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 36, color: AppColors.textMuted),
            const SizedBox(height: 12),
            Text(title, style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 6),
            Text(
              body,
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.textMuted, height: 1.4),
            ),
            if (action != null) ...[const SizedBox(height: 16), action],
          ],
        ),
      ),
    );
  }
}
