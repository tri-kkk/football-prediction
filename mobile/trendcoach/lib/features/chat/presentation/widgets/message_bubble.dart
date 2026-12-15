import 'package:material_ui/material_ui.dart';

import '../../../../app/theme.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../l10n/l10n.dart';
import '../../../matches/presentation/widgets/match_tile.dart';
import '../../domain/chat_message.dart';

class MessageBubble extends StatelessWidget {
  const MessageBubble({super.key, required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final mine = message.role == ChatRole.user;
    final maxWidth = MediaQuery.sizeOf(context).width * 0.8;
    final l = context.l10n;
    final text = message.failed
        ? describeError(message.error ?? const Object(), l, fallback: l.chatFailed)
        : message.local && message.text.isEmpty
            ? l.chatWelcome
            : message.text;

    return Column(
      crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      children: [
        if (message.pending || text.isNotEmpty)
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: maxWidth),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: mine ? AppColors.accent : AppColors.surfaceHigh,
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(16),
                  topRight: const Radius.circular(16),
                  bottomLeft: Radius.circular(mine ? 16 : 4),
                  bottomRight: Radius.circular(mine ? 4 : 16),
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
                child: message.pending
                    ? const _Typing()
                    : Text(
                        text,
                        style: TextStyle(
                          height: 1.45,
                          color: mine ? Colors.white : (message.failed ? AppColors.loss : AppColors.text),
                        ),
                      ),
              ),
            ),
          ),
        for (final card in message.cards)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: switch (card) {
              MatchCard(:final match) => MatchTile(match: match),
            },
          ),
      ],
    );
  }
}

class _Typing extends StatelessWidget {
  const _Typing();

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      width: 36,
      height: 18,
      child: Center(child: LinearProgressIndicator(minHeight: 2)),
    );
  }
}
