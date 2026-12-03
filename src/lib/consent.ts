import { Alert, Linking } from 'react-native';
import { PRIVACY_POLICY_URL } from '@/config';
import { translate, type Lang } from '@/i18n';
import { useUserStore } from '@/store/userStore';
import { isAIConfigured } from './ai';

/**
 * App Store guideline 5.1.2: before personal data goes to a third-party AI service the
 * user has to be told what is shared and with whom, and agree. Offline mode sends nothing,
 * so no prompt there. Resolves true when sending is allowed.
 */
let declinedThisSession = false;

export function ensureAIConsent(lang: Lang): Promise<boolean> {
  if (!isAIConfigured || useUserStore.getState().aiConsent) return Promise.resolve(true);
  // Declined once: don't nag on every message — the switch in Profile turns it back on.
  if (declinedThisSession) return Promise.resolve(false);
  return new Promise((resolve) => {
    const decline = () => {
      declinedThisSession = true;
      resolve(false);
    };
    const buttons = [
      { text: translate(lang, 'aiConsentDecline'), style: 'cancel' as const, onPress: decline },
      {
        text: translate(lang, 'aiConsentAgree'),
        onPress: () => {
          useUserStore.getState().setAIConsent(true);
          resolve(true);
        },
      },
    ];
    if (PRIVACY_POLICY_URL) {
      buttons.splice(1, 0, {
        text: translate(lang, 'privacyPolicy'),
        onPress: () => {
          void Linking.openURL(PRIVACY_POLICY_URL);
          resolve(false); // asked again on the next message, after reading the policy
        },
      });
    }
    Alert.alert(translate(lang, 'aiConsentTitle'), translate(lang, 'aiConsentBody'), buttons, {
      cancelable: true,
      onDismiss: decline,
    });
  });
}
