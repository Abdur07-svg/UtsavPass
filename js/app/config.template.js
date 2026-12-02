/**
 * UtsavPass Configuration Template
 * Copy values into `js/app/config.js` for your deployed environment.
 * NEVER place `service_role` keys, signing passwords, or database secrets in this file.
 */
window.UTSAVPASS_CONFIG = {
  // 'supabase' (production) | 'demo' (explicit offline sample preview only)
  MODE: 'supabase',

  // Public Supabase project URL & publishable anon key (safe for browser with strict RLS)
  SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_PUBLISHABLE_ANON_KEY',

  // Allow users to explicitly click "Launch Offline Demo" when Supabase keys are not yet configured
  ALLOW_EXPLICIT_DEMO_MODE: false
};
