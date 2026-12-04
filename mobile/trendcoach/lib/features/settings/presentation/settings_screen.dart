import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/config/env.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  final _token = TextEditingController();

  @override
  void dispose() {
    _token.dispose();
    super.dispose();
  }

  Future<void> _saveToken() async {
    await ref.read(authProvider.notifier).setToken(_token.text);
    _token.clear();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('토큰을 저장했어요.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final token = ref.watch(authProvider).value;
    const muted = TextStyle(color: AppColors.textMuted, fontSize: 12.5, height: 1.4);

    return Scaffold(
      appBar: AppBar(title: const Text('설정')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          const _Header('계정'),
          Text(
            token == null ? '로그인 전' : '토큰 사용 중 (…${token.length > 6 ? token.substring(token.length - 6) : token})',
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 4),
          const Text('소셜 로그인(Google·Naver·Apple)은 다음 단계에서 붙여요. 지금은 개발용 모바일 JWT를 넣어 테스트해요.', style: muted),
          const SizedBox(height: 10),
          TextField(
            controller: _token,
            decoration: const InputDecoration(hintText: '개발용 토큰 붙여넣기'),
            maxLines: 1,
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: FilledButton(onPressed: _saveToken, child: const Text('토큰 저장'))),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  onPressed: token == null ? null : () => ref.read(authProvider.notifier).signOut(),
                  child: const Text('로그아웃'),
                ),
              ),
            ],
          ),
          const _Header('뱅크롤'),
          const ListTile(
            contentPadding: EdgeInsets.zero,
            enabled: false,
            title: Text('단위 베팅 · 손실 한도'),
            subtitle: Text('서버 저장(coach_profiles) 단계에서 열려요.'),
          ),
          const _Header('연결 정보'),
          _Row('API 서버', Env.apiBaseUrl),
          _Row('채팅', Env.fakeChat ? '미리보기 응답기' : '서버 (/api/coach/chat)'),
          const SizedBox(height: 24),
          const Text(
            '베팅은 여유 자금 안에서만 하세요. 도박 문제로 도움이 필요하면 한국도박문제예방치유원 1336에 연락할 수 있어요.',
            style: muted,
          ),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 22, bottom: 8),
        child: Text(text, style: const TextStyle(color: AppColors.accent, fontWeight: FontWeight.w700, fontSize: 13)),
      );
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            SizedBox(width: 80, child: Text(label, style: const TextStyle(color: AppColors.textMuted))),
            Expanded(child: Text(value)),
          ],
        ),
      );
}
