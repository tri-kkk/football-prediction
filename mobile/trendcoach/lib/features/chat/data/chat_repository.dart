import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/env.dart';
import '../../../core/locale/app_locale.dart';
import '../../../core/network/api_client.dart';
import '../../matches/data/matches_repository.dart';
import '../domain/chat_message.dart';
import 'fake_chat_repository.dart';

abstract interface class ChatRepository {
  Future<ChatReply> send({required List<ChatMessage> history, required String text});
}

/// POST /api/coach/chat (app/api/coach/chat/route.ts)
///
/// 요청: { messages: [{ role: 'user'|'assistant', content }] }  ← 마지막이 이번 질문
/// 응답: { reply, cards: [{ type: 'match', match }],
///         usage: { remaining } }
class ApiChatRepository implements ChatRepository {
  ApiChatRepository(this._api);

  final ApiClient _api;
  static const _historyLimit = 20;

  @override
  Future<ChatReply> send({required List<ChatMessage> history, required String text}) async {
    final usable = history.where((m) => !m.pending && !m.failed && !m.local && m.text.isNotEmpty).toList();
    final recent = usable.length > _historyLimit ? usable.sublist(usable.length - _historyLimit) : usable;
    final j = await _api.post('/api/coach/chat', {
      'messages': [
        for (final m in recent) {'role': m.role.name, 'content': m.text},
        {'role': 'user', 'content': text},
      ],
    });
    return ChatReply.fromJson(j);
  }
}

final chatRepositoryProvider = Provider<ChatRepository>((ref) {
  if (Env.fakeChat) {
    final matches = ref.watch(matchesRepositoryProvider);
    return FakeChatRepository(() async => (await matches.fetch()).matches, l10n: ref.watch(l10nProvider));
  }
  return ApiChatRepository(ref.watch(apiClientProvider));
});
