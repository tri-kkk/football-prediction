import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/config/env.dart';
import '../../../core/locale/app_locale.dart';
import '../../../l10n/l10n.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  final _token = TextEditingController();

  @override
  void dispose() {
    _token.dispose();
    super.dispose();
  }

  Future<void> _saveToken() async {
    await ref.read(authProvider.notifier).setToken(_token.text);
    _token.clear();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.l10n.settingsTokenSaved)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final token = ref.watch(authProvider).value;
    final language = ref.watch(languageChoiceProvider);
    final l = context.l10n;
    const muted = TextStyle(color: AppColors.textMuted, fontSize: 12.5, height: 1.4);

    return Scaffold(
      appBar: AppBar(title: Text(l.settingsTitle)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          _Header(l.settingsAccount),
          Text(
            token == null ? l.settingsSignedOut : l.settingsTokenInUse(token.length > 6 ? token.substring(token.length - 6) : token),
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 4),
          Text(l.settingsSocialLater, style: muted),
          const SizedBox(height: 10),
          TextField(
            controller: _token,
            decoration: InputDecoration(hintText: l.settingsTokenHint),
            maxLines: 1,
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: FilledButton(onPressed: _saveToken, child: Text(l.settingsSaveToken))),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  onPressed: token == null ? null : () => ref.read(authProvider.notifier).signOut(),
                  child: Text(l.settingsSignOut),
                ),
              ),
            ],
          ),
          _Header(l.settingsLanguage),
          // 언어 이름은 번역하지 않는다(어느 언어 화면에서도 자기 언어를 찾을 수 있게).
          SegmentedButton<AppLanguage>(
            segments: [
              ButtonSegment(value: AppLanguage.system, label: Text(l.settingsLanguageSystem)),
              const ButtonSegment(value: AppLanguage.en, label: Text('English')),
              const ButtonSegment(value: AppLanguage.ko, label: Text('한국어')),
            ],
            selected: {language},
            showSelectedIcon: false,
            onSelectionChanged: (s) => ref.read(languageChoiceProvider.notifier).set(s.first),
          ),
          _Header(l.settingsConnection),
          _Row(l.settingsApiServer, Env.apiBaseUrl),
          _Row(l.settingsChat, Env.fakeChat ? l.settingsChatPreview : l.settingsChatServer),
          const SizedBox(height: 24),
          Text(l.settingsAbout, style: muted),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 22, bottom: 8),
        child: Text(text, style: const TextStyle(color: AppColors.accent, fontWeight: FontWeight.w700, fontSize: 13)),
      );
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            SizedBox(width: 80, child: Text(label, style: const TextStyle(color: AppColors.textMuted))),
            Expanded(child: Text(value)),
          ],
        ),
      );
}
