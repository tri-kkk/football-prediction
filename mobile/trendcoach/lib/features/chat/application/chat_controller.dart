import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../data/chat_repository.dart';
import '../domain/chat_message.dart';

/// 경기 상세의 "코치에게 묻기"로 넘어온 질문. 입력창에 채우기만 하고 보내기는 사용자가 한다.
class ChatPrefill {
  const ChatPrefill({required this.text, required this.matchId, required this.label});

  final String text;
  final String matchId;

  /// 돌아가기 칩에 쓰는 짧은 경기 이름
  final String label;
}

class ChatState {
  const ChatState({required this.messages, this.sending = false, this.remaining, this.prefill});

  final List<ChatMessage> messages;
  final bool sending;
  final int? remaining;
  final ChatPrefill? prefill;

  ChatState copyWith({List<ChatMessage>? messages, bool? sending, int? remaining}) => ChatState(
        messages: messages ?? this.messages,
        sending: sending ?? this.sending,
        remaining: remaining ?? this.remaining,
        prefill: prefill,
      );

  ChatState withPrefill(ChatPrefill? p) =>
      ChatState(messages: messages, sending: sending, remaining: remaining, prefill: p);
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

  /// 경기에서 넘어온 질문을 입력창에 채운다(메시지 횟수는 보낼 때만 쓴다).
  void prefill(ChatPrefill p) => state = state.withPrefill(p);

  /// 경기 맥락 바를 닫는다(보냈거나 사용자가 지움).
  void clearPrefill() {
    if (state.prefill != null) state = state.withPrefill(null);
  }

  Future<void> send(String raw) async {
    final text = raw.trim();
    if (text.isEmpty || state.sending) return;
    clearPrefill();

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
