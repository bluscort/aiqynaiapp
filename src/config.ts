/**
 * Public release settings. Set them as EAS environment variables (production) or in .env
 * (local). They are required for App Store review: the privacy policy must be reachable
 * from inside the app and from App Store Connect.
 */
export const PRIVACY_POLICY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || '';
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || '';
