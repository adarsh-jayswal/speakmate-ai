// Locally bundled optimized WebP assets (no external Google CDN URLs)
import aaravAvatar from '../assets/avatar-aarav.webp';
import aiTeacherAvatar from '../assets/ai-teacher-avatar.webp';
import ananyaAvatar from '../assets/avatar-ananya.webp';
import priyaAvatar from '../assets/avatar-priya.webp';
import appleIllustration from '../assets/apple-illustration.webp';
import onboardingHero from '../assets/onboarding-hero.webp';
import landingHero from '../assets/landing-hero.webp';

export const ASSETS = {
  aaravAvatar,
  aiTeacherAvatar,
  ananyaAvatar,
  priyaAvatar,
  appleIllustration,
  onboardingHero,
  landingHero,
  // Preserve semantic aliases for existing components while keeping every asset offline-safe & bundled
  priyaAvatarUrl: priyaAvatar,
  appleIllustrationUrl: appleIllustration,
  aiTeacherAltUrl: aiTeacherAvatar,
  mascotUrl: aiTeacherAvatar,
  dashboardAiTeacherUrl: aiTeacherAvatar,
};
