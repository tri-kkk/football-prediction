import 'package:material_ui/material_ui.dart' show Locale;

import '../../../l10n/app_localizations.dart';
import '../../matches/domain/match_signal.dart';
import '../domain/chat_message.dart';
import 'chat_repository.dart';

/// 서버 채팅 API 전 미리보기 응답기. LLM 없이 실제 경기 데이터로
/// 유력 경기 카드 흐름만 돌려 볼 수 있게 한다. (Env.fakeChat)
class FakeChatRepository implements ChatRepository {
  FakeChatRepository(this._loadMatches, {this.delay = const Duration(milliseconds: 400), AppLocalizations? l10n})
      : _l = l10n ?? lookupAppLocalizations(const Locale('en'));

  final Future<List<MatchSignal>> Function() _loadMatches;
  final Duration delay;
  final AppLocalizations _l;

  @override
  Future<ChatReply> send({required List<ChatMessage> history, required String text}) async {
    await Future<void>.delayed(delay);
    if (!RegExp(r'경기|추천|오늘|유력|픽|match|pick|today|likely', caseSensitive: false).hasMatch(text)) {
      return ChatReply(text: _l.chatPreviewHelp);
    }

    final ranked = (await _loadMatches())
        .where((m) => !m.started && !m.locked && (m.pick?.isPublic ?? false))
        .toList()
      ..sort((a, b) {
        final t = (b.pick!.isStrong ? 1 : 0).compareTo(a.pick!.isStrong ? 1 : 0);
        return t != 0 ? t : (b.pick!.prob ?? 0).compareTo(a.pick!.prob ?? 0);
      });
    if (ranked.isEmpty) {
      return ChatReply(text: _l.chatPreviewNone);
    }
    final top = ranked.take(3).toList();
    return ChatReply(
      text: _l.chatPreviewTop(top.length),
      cards: [for (final m in top) MatchCard(m)],
    );
  }
}
