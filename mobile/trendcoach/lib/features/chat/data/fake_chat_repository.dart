import '../../matches/domain/match_signal.dart';
import '../domain/chat_message.dart';
import 'chat_repository.dart';

/// 서버 채팅 API 전 미리보기 응답기. LLM 없이 실제 경기 데이터로
/// 유력 경기 카드 흐름만 돌려 볼 수 있게 한다. (Env.fakeChat)
class FakeChatRepository implements ChatRepository {
  FakeChatRepository(this._loadMatches, {this.delay = const Duration(milliseconds: 400)});

  final Future<List<MatchSignal>> Function() _loadMatches;
  final Duration delay;

  static const help = '지금은 미리보기 모드라 유력 경기 목록만 보여 줄 수 있어요.\n'
      '예: "오늘 유력한 경기?"\n'
      '성적표·내 픽 질문은 서버 채팅이 붙으면 열려요.';

  @override
  Future<ChatReply> send({required List<ChatMessage> history, required String text}) async {
    await Future<void>.delayed(delay);
    if (!RegExp(r'경기|추천|오늘|유력|픽').hasMatch(text)) return const ChatReply(text: help);

    final ranked = (await _loadMatches())
        .where((m) => !m.started && !m.locked && (m.pick?.isPublic ?? false))
        .toList()
      ..sort((a, b) {
        final t = (b.pick!.isStrong ? 1 : 0).compareTo(a.pick!.isStrong ? 1 : 0);
        return t != 0 ? t : (b.pick!.prob ?? 0).compareTo(a.pick!.prob ?? 0);
      });
    if (ranked.isEmpty) {
      return const ChatReply(text: '지금은 유력 이상으로 공개할 경기가 없어요.');
    }
    final top = ranked.take(3).toList();
    return ChatReply(
      text: '모델이 가장 유력하게 보는 경기 ${top.length}개예요. 단계와 과거 적중 기록을 같이 보세요.',
      cards: [for (final m in top) MatchCard(m)],
    );
  }
}
