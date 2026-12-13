export function gamesPlayed(user) {
  return Math.max(0, Number(user?.wins || 0) + Number(user?.losses || 0));
}

export function winRate(user) {
  const total = gamesPlayed(user);
  return total ? Number(user?.wins || 0) / total : 0;
}

export function badgeFor(user) {
  const override = user?.badgeOverride;
  if (override === "gold" || override === "silver") return override;
  if (override === "none") return "";
  if (gamesPlayed(user) >= 250 && winRate(user) > 0.7) return "gold";
  if (gamesPlayed(user) >= 100 && winRate(user) >= 0.6) return "silver";
  return "";
}

export function badgeSource(user) {
  const badge = badgeFor(user);
  return badge && (user?.badgeOverride === "gold" || user?.badgeOverride === "silver")
    ? "admin"
    : badge
      ? "earned"
      : "";
}
