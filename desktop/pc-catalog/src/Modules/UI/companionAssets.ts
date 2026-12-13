// Local replaceable assets; keep the same filenames when changing the mascot.
export const companionAssets={idle:'/branding/companion-session.png',listening:'/branding/companion-session.png',welcome:'/branding/companion-welcome.png'} as const;
export type CompanionExpression=keyof typeof companionAssets;
