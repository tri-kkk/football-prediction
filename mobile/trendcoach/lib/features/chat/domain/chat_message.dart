import '../../../core/util/json.dart';
import '../../bets/domain/bet_draft.dart';
import '../../matches/domain/match_signal.dart';

enum ChatRole { user, assistant }

/// 답변 아래 붙는 카드. 서버 응답 cards[] 의 type 으로 구분한다.
sealed class ChatCard {
  const ChatCard();

  static ChatCard? fromJson(Map<String, dynamic> j) => switch (j['type']) {
        'bet_draft' => BetDraftCard(BetDraft.fromJson(asMap(j['draft']))),
        'match' => MatchCard(MatchSignal.fromJson(asMap(j['match']))),
        _ => null, // 모르는 카드는 무시(구버전 앱 호환)
      };
}

/// 말로 한 기록 → 확인 카드.
final class BetDraftCard extends ChatCard {
  const BetDraftCard(this.draft);
  final BetDraft draft;
}

/// 추천라인 근거가 되는 경기 시그널 카드.
final class MatchCard extends ChatCard {
  const MatchCard(this.match);
  final MatchSignal match;
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.role,
    required this.text,
    this.cards = const [],
    this.pending = false,
    this.failed = false,
    this.local = false,
  });

  final String id;
  final ChatRole role;
  final String text;
  final List<ChatCard> cards;

  /// 답변 기다리는 중.
  final bool pending;

  /// 전송 실패(서버로 다시 보내는 대화 기록에서 뺀다).
  final bool failed;

  /// 앱이 만든 안내 메시지(서버로 보내지 않는다).
  final bool local;
}

class ChatReply {
  const ChatReply({required this.text, this.cards = const [], this.remaining});

  final String text;
  final List<ChatCard> cards;

  /// 오늘 남은 메시지 수(요금제별 한도). 서버가 안 주면 null.
  final int? remaining;

  /// POST /api/coach/chat 응답: { reply, cards: [...], usage: { remaining } }
  factory ChatReply.fromJson(Map<String, dynamic> j) => ChatReply(
        text: asString(j['reply']) ?? '',
        cards: asMapList(j['cards']).map(ChatCard.fromJson).nonNulls.toList(),
        remaining: asInt(asMap(j['usage'])['remaining']),
      );
}
