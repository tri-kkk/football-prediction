import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../features/intro/presentation/widgets/motion.dart';
import '../../l10n/l10n.dart';
import '../network/api_exception.dart';
import 'signal_loader.dart';

/// AsyncValue 공통 처리: 로딩 / 401 로그인 필요 / 402 멤버십 필요 / 일반 오류.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({
    super.key,
    required this.value,
    required this.data,
    this.onRetry,
    this.errorBuilder,
    this.loadingLines,
  });

  final AsyncValue<T> value;
  final Widget Function(T data) data;
  final VoidCallback? onRetry;

  /// 화면마다 특정 오류(예: 비로그인)를 따로 그릴 때. null 을 돌려주면 기본 오류 화면.
  final Widget? Function(Object error)? errorBuilder;

  /// 로딩 연출 문구(단계별). null 이면 '불러오는 중' 하나.
  final List<String> Function(AppLocalizations l)? loadingLines;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final (Key key, Widget child) = switch (value) {
      AsyncData(:final value) => (const ValueKey('data'), data(value)),
      AsyncError(:final error) => (
          const ValueKey('error'),
          errorBuilder?.call(error) ?? ErrorPanel(error: error, onRetry: onRetry),
        ),
      _ => (const ValueKey('loading'), SignalLoader(lines: loadingLines?.call(l) ?? [l.loadingGeneric])),
    };
    // 로딩 연출 → 내용은 겹쳐 사라지게(240ms). 모션 줄이기면 바로 바꾼다.
    return AnimatedSwitcher(
      duration: IntroMotion.reduced(context) ? Duration.zero : const Duration(milliseconds: 240),
      switchInCurve: IntroMotion.std,
      switchOutCurve: IntroMotion.std,
      layoutBuilder: (current, previous) => Stack(
        fit: StackFit.expand,
        children: [...previous, ?current],
      ),
      child: KeyedSubtree(key: key, child: child),
    );
  }
}

class ErrorPanel extends StatelessWidget {
  const ErrorPanel({super.key, required this.error, this.onRetry});

  final Object error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final e = error is ApiException ? error as ApiException : null;
    final (IconData icon, String title, String body, Widget? action) = switch (e) {
      ApiException(isUnauthorized: true) => (
          Icons.lock_outline,
          l.errorLoginTitle,
          l.errorLoginBody,
          FilledButton(onPressed: () => context.push('/settings'), child: Text(l.errorOpenSettings)),
        ),
      ApiException(isMembershipRequired: true) => (
          Icons.workspace_premium_outlined,
          l.errorMembershipTitle,
          l.errorMembershipBody,
          null,
        ),
      _ => (
          Icons.error_outline,
          l.errorLoadTitle,
          e?.describe(l) ?? l.errorTryLater,
          onRetry == null ? null : OutlinedButton(onPressed: onRetry, child: Text(l.commonRetry)),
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
