import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/config/env.dart';
import '../../../l10n/l10n.dart';
import '../application/chat_controller.dart';
import 'widgets/message_bubble.dart';

class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen({super.key});

  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  final _input = TextEditingController();
  ChatPrefill? _filled; // 이미 입력창에 채운 질문(같은 질문을 다시 채우지 않게)

  void _applyPrefill(ChatPrefill? p) {
    if (p == null || identical(p, _filled)) return;
    _filled = p;
    _input.text = p.text;
    _input.selection = TextSelection.collapsed(offset: p.text.length);
  }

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
    final l = context.l10n;
    final suggestions = [l.chatSuggestToday, l.chatSuggestStrongRate, l.chatSuggestMyPicks];
    _applyPrefill(chat.prefill);
    final signedIn = ref.watch(authProvider).value != null;
    final messages = chat.messages;
    final fresh = !messages.any((m) => !m.local);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.appTitle),
        actions: [
          if (chat.remaining != null)
            Center(
              child: Text(l.chatRemainingToday(chat.remaining!), style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ),
          IconButton(icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Column(
        children: [
          if (Env.fakeChat || !signedIn)
            _Notice(
              text: [
                if (Env.fakeChat) l.chatPreviewNotice,
                if (!signedIn) l.chatSignedOutNotice,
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
                itemCount: suggestions.length,
                separatorBuilder: (_, _) => const SizedBox(width: 6),
                itemBuilder: (_, i) => ActionChip(
                  label: Text(suggestions[i]),
                  onPressed: chat.sending ? null : () => _send(suggestions[i]),
                ),
              ),
            ),
          if (chat.prefill case final p?)
            _MatchContextBar(
              prefill: p,
              remaining: chat.remaining,
              onBack: () => context.go('/matches/${p.matchId}'),
              onClose: () {
                ref.read(chatControllerProvider.notifier).clearPrefill();
                _input.clear();
              },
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
                      decoration: InputDecoration(
                        hintText: l.chatInputHint,
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton.filled(
                    onPressed: chat.sending ? null : _send,
                    icon: const Icon(Icons.arrow_upward),
                    tooltip: l.chatSend,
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

/// 경기 상세에서 넘어온 질문의 맥락: 돌아가기 + 보내면 몇 회가 쓰이는지.
class _MatchContextBar extends StatelessWidget {
  const _MatchContextBar({required this.prefill, required this.remaining, required this.onBack, required this.onClose});

  final ChatPrefill prefill;
  final int? remaining;
  final VoidCallback onBack;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 4, 0),
      child: Row(
        children: [
          Flexible(
            flex: 3,
            child: ActionChip(
              avatar: const Icon(Icons.arrow_back, size: 16),
              label: Text(context.l10n.chatBackToMatch(prefill.label), overflow: TextOverflow.ellipsis),
              onPressed: onBack,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            flex: 2,
            child: Text(
              remaining == null ? context.l10n.chatCostOne : context.l10n.chatCostOneRemaining(remaining!),
              textAlign: TextAlign.right,
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          IconButton(
            tooltip: context.l10n.commonClose,
            icon: const Icon(Icons.close, size: 18),
            onPressed: onClose,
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
