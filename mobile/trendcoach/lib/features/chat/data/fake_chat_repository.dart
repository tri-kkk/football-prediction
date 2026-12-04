import '../../bets/domain/bet_draft.dart';
import '../../matches/domain/match_signal.dart';
import '../domain/bet_text_parser.dart';
import '../domain/chat_message.dart';
import 'chat_repository.dart';

/// 서버 채팅 API 전 미리보기 응답기. LLM 없이 실제 경기 데이터로
/// 확인 카드·경기 카드 흐름만 돌려 볼 수 있게 한다. (Env.fakeChat)
class FakeChatRepository implements ChatRepository {
  FakeChatRepository(this._loadMatches, {this.delay = const Duration(milliseconds: 400)});

  final Future<List<MatchSignal>> Function() _loadMatches;
  final Duration delay;

  static const help = '지금은 미리보기 모드라 두 가지만 할 수 있어요.\n'
      '· 기록: "아스널 승 1.9에 2만원"\n'
      '· 경기: "오늘 볼 만한 경기?"\n'
      '성적 코칭은 서버 채팅이 붙으면 열려요.';

  @override
  Future<ChatReply> send({required List<ChatMessage> history, required String text}) async {
    await Future<void>.delayed(delay);
    final parsed = parseBetText(text);
    final matches = (await _loadMatches()).where((m) => !m.started).toList();

    if (parsed.looksLikeBet) {
      final found = findMatchInText(text, matches);
      if (found == null) {
        return const ChatReply(
          text: '어느 경기인지 못 찾았어요. 경기 탭에 나온 팀 이름으로 적어 주세요. 예: "아스널 승 1.9에 2만원"',
        );
      }
      final draft = BetDraft.fromMatch(found.match, pick: parsed.pick ?? found.side)
          .copyWith(betOdds: parsed.odds, stake: parsed.stake);
      return ChatReply(
        text: '이렇게 기록할까요? 틀린 칸만 고치고 저장을 눌러 주세요.',
        cards: [BetDraftCard(draft)],
      );
    }

    if (RegExp(r'경기|추천|오늘|시그널|볼\s*만').hasMatch(text)) {
      final ranked = matches.where((m) => m.signal != null && !m.signal!.isWatch).toList()
        ..sort((a, b) => b.signal!.score.compareTo(a.signal!.score));
      if (ranked.isEmpty) {
        return const ChatReply(text: '지금 추천라인을 낼 경기가 없어요. 관망 등급만 남았거나 공개된 경기가 없어요.');
      }
      final top = ranked.take(3).toList();
      return ChatReply(
        text: 'KSM 시그널 점수가 높은 경기 ${top.length}개예요. 등급·확률·근거를 같이 보고 판단하세요.',
        cards: [for (final m in top) MatchCard(m)],
      );
    }

    return const ChatReply(text: help);
  }
}
