import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../data/chat_repository.dart';
import '../domain/chat_message.dart';

class ChatState {
  const ChatState({required this.messages, this.sending = false, this.remaining});

  final List<ChatMessage> messages;
  final bool sending;
  final int? remaining;

  ChatState copyWith({List<ChatMessage>? messages, bool? sending, int? remaining}) => ChatState(
        messages: messages ?? this.messages,
        sending: sending ?? this.sending,
        remaining: remaining ?? this.remaining,
      );
}

const _welcome = '말로 기록하고, 오늘 경기를 묻고, 내 성적을 물어보세요.\n'
    '예: "맨유 승 2.1에 3만원", "오늘 볼 만한 경기?"';

class ChatController extends Notifier<ChatState> {
  int _seq = 0;

  String _id() => 'm${DateTime.now().microsecondsSinceEpoch}_${_seq++}';

  @override
  ChatState build() => ChatState(messages: [
        ChatMessage(id: _id(), role: ChatRole.assistant, text: _welcome, local: true),
      ]);

  bool get hasConversation => state.messages.any((m) => !m.local);

  Future<void> send(String raw) async {
    final text = raw.trim();
    if (text.isEmpty || state.sending) return;

    final history = state.messages;
    final placeholder = ChatMessage(id: _id(), role: ChatRole.assistant, text: '', pending: true);
    state = state.copyWith(
      messages: [...history, ChatMessage(id: _id(), role: ChatRole.user, text: text), placeholder],
      sending: true,
    );

    try {
      final reply = await ref.read(chatRepositoryProvider).send(history: history, text: text);
      _replace(placeholder.id, ChatMessage(
        id: placeholder.id,
        role: ChatRole.assistant,
        text: reply.text,
        cards: reply.cards,
      ));
      state = state.copyWith(sending: false, remaining: reply.remaining);
    } catch (e) {
      _replace(placeholder.id, ChatMessage(
        id: placeholder.id,
        role: ChatRole.assistant,
        text: e is ApiException ? e.message : '답변을 받지 못했어요. 다시 시도해 주세요.',
        failed: true,
      ));
      state = state.copyWith(sending: false);
    }
  }

  void _replace(String id, ChatMessage next) {
    state = state.copyWith(messages: [for (final m in state.messages) m.id == id ? next : m]);
  }
}

final chatControllerProvider = NotifierProvider<ChatController, ChatState>(ChatController.new);
