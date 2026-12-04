import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/async_view.dart';
import '../data/profile_repository.dart';
import '../domain/coach_profile.dart';

/// 설정 화면의 뱅크롤 영역. 서버(coach_profiles)에 저장해 AI 코치가 읽는다.
class BankrollForm extends ConsumerWidget {
  const BankrollForm({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return switch (ref.watch(profileProvider)) {
      AsyncData(:final value) => _Form(key: ValueKey(value), initial: value),
      AsyncError(:final error) => error is ApiException && error.isUnauthorized
          ? const Text('로그인하면 설정할 수 있어요.', style: TextStyle(color: AppColors.textMuted))
          : ErrorPanel(error: error, onRetry: () => ref.invalidate(profileProvider)),
      _ => const Padding(
          padding: EdgeInsets.all(12),
          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
        ),
    };
  }
}

class _Form extends ConsumerStatefulWidget {
  const _Form({super.key, required this.initial});

  final CoachProfile initial;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late final _unit = TextEditingController(text: '${widget.initial.unitStake}');
  late final _bankroll = TextEditingController(text: widget.initial.bankroll?.toString() ?? '');
  late final _limit = TextEditingController(text: widget.initial.dailyLossLimit?.toString() ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _unit.dispose();
    _bankroll.dispose();
    _limit.dispose();
    super.dispose();
  }

  int? _parse(TextEditingController c) => int.tryParse(c.text.replaceAll(RegExp(r'[,\s원]'), ''));

  Future<void> _save() async {
    final unit = _parse(_unit);
    final bankroll = _bankroll.text.trim().isEmpty ? null : _parse(_bankroll);
    final limit = _limit.text.trim().isEmpty ? null : _parse(_limit);
    if (unit == null || unit <= 0) return setState(() => _error = '단위 베팅을 원 단위 숫자로 입력해 주세요.');
    if (_bankroll.text.trim().isNotEmpty && (bankroll == null || bankroll <= 0)) {
      return setState(() => _error = '뱅크롤은 숫자로 입력하거나 비워 두세요.');
    }
    if (_limit.text.trim().isNotEmpty && (limit == null || limit <= 0)) {
      return setState(() => _error = '일 손실 한도는 숫자로 입력하거나 비워 두세요.');
    }

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(profileRepositoryProvider).save(
            CoachProfile(unitStake: unit, bankroll: bankroll, dailyLossLimit: limit),
          );
      ref.invalidate(profileProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('뱅크롤 설정을 저장했어요.')));
      }
    } catch (e) {
      if (mounted) setState(() => _error = e is ApiException ? e.message : '저장하지 못했어요.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget field(TextEditingController c, String label, String hint) => TextField(
          controller: c,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(labelText: label, hintText: hint, suffixText: '원'),
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        field(_unit, '단위 베팅', '15000'),
        const SizedBox(height: 10),
        field(_bankroll, '뱅크롤 (선택)', '비워 두면 사용 안 함'),
        const SizedBox(height: 10),
        field(_limit, '일 손실 한도 (선택)', '비워 두면 사용 안 함'),
        const SizedBox(height: 6),
        const Text(
          '코치가 금액을 말하지 않은 기록에 단위 베팅을 쓰고, 단위의 3배·뱅크롤 5%를 넘거나 한도에 닿으면 알려 드려요.',
          style: TextStyle(color: AppColors.textMuted, fontSize: 12, height: 1.4),
        ),
        if (_error != null) ...[
          const SizedBox(height: 8),
          Text(_error!, style: const TextStyle(color: AppColors.loss, fontSize: 13)),
        ],
        const SizedBox(height: 10),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('뱅크롤 저장'),
        ),
      ],
    );
  }
}
