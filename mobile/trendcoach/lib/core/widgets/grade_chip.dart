import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';

/// KSM 시그널 등급(S/A/B/C) 배지.
class GradeChip extends StatelessWidget {
  const GradeChip(this.grade, {super.key});

  final String grade;

  Color get _color => switch (grade) {
        'S' => AppColors.win,
        'A' => AppColors.accent,
        'B' => AppColors.pending,
        _ => AppColors.textMuted,
      };

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: _color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: _color.withValues(alpha: 0.5), width: 0.8),
      ),
      child: Text(
        grade,
        style: TextStyle(color: _color, fontWeight: FontWeight.w800, fontSize: 12),
      ),
    );
  }
}
