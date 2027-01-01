interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    platform?: string;
  };
}

const MAC_PATTERN = /mac|iphone|ipad|ipod/i;

export function isMacPlatform(
  nav: Navigator | undefined = typeof navigator !== "undefined"
    ? navigator
    : undefined,
): boolean {
  if (!nav) return false;
  const uaPlatform = (nav as NavigatorWithUAData).userAgentData?.platform;
  const platform = uaPlatform || nav.platform || nav.userAgent || "";
  return MAC_PATTERN.test(platform);
}
