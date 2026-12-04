import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/config/env.dart';
import '../application/chat_controller.dart';
import 'widgets/message_bubble.dart';

const _suggestions = ['오늘 볼 만한 경기?', '아스널 승 1.9에 2만원', '이번 달 나 어때?'];

class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen({super.key});

  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  final _input = TextEditingController();

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  void _send([String? preset]) {
    final text = preset ?? _input.text;
    if (text.trim().isEmpty) return;
    ref.read(chatControllerProvider.notifier).send(text);
    _input.clear();
  }

  @override
  Widget build(BuildContext context) {
    final chat = ref.watch(chatControllerProvider);
    final signedIn = ref.watch(authProvider).value != null;
    final messages = chat.messages;
    final fresh = !messages.any((m) => !m.local);

    return Scaffold(
      appBar: AppBar(
        title: const Text('TrendCoach'),
        actions: [
          if (chat.remaining != null)
            Center(
              child: Text('오늘 ${chat.remaining}회 남음', style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ),
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Column(
        children: [
          if (Env.fakeChat || !signedIn)
            _Notice(
              text: [
                if (Env.fakeChat) '미리보기 모드: 서버 AI 대신 앱 안 응답기가 답해요.',
                if (!signedIn) '로그인 전이라 기록 저장은 안 돼요(설정에서 개발용 토큰 입력).',
              ].join('\n'),
            ),
          Expanded(
            child: ListView.builder(
              reverse: true,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              itemCount: messages.length,
              itemBuilder: (_, i) {
                final m = messages[messages.length - 1 - i];
                return Padding(
                  key: ValueKey(m.id),
                  padding: const EdgeInsets.only(bottom: 12),
                  child: MessageBubble(message: m),
                );
              },
            ),
          ),
          if (fresh)
            SizedBox(
              height: 42,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _suggestions.length,
                separatorBuilder: (_, _) => const SizedBox(width: 6),
                itemBuilder: (_, i) => ActionChip(
                  label: Text(_suggestions[i]),
                  onPressed: chat.sending ? null : () => _send(_suggestions[i]),
                ),
              ),
            ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 6, 8, 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: TextField(
                      controller: _input,
                      minLines: 1,
                      maxLines: 4,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: const InputDecoration(
                        hintText: '예: 맨유 승 2.1에 3만원',
                        contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton.filled(
                    onPressed: chat.sending ? null : _send,
                    icon: const Icon(Icons.arrow_upward),
                    tooltip: '보내기',
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 4),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 0.6),
      ),
      child: Text(text, style: const TextStyle(color: AppColors.textMuted, fontSize: 12, height: 1.4)),
    );
  }
}
