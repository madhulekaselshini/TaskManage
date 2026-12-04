const timeUnits = [
  { name: "year", duration: 365 * 24 * 60 * 60 * 1000 },
  { name: "month", duration: 30 * 24 * 60 * 60 * 1000 },
  { name: "week", duration: 7 * 24 * 60 * 60 * 1000 },
  { name: "day", duration: 24 * 60 * 60 * 1000 },
  { name: "hour", duration: 60 * 60 * 1000 },
  { name: "min", duration: 60 * 1000 },
];

export function formatRelativeTime(value, referenceTime = Date.now()) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp) || !Number.isFinite(referenceTime)) {
    return "unknown time";
  }

  const difference = timestamp - referenceTime;
  const absoluteDifference = Math.abs(difference);
  if (absoluteDifference < 60 * 1000) {
    return difference > 0 ? "in a moment" : "just now";
  }

  const unit = timeUnits.find(({ duration }) => absoluteDifference >= duration);
  const amount = Math.floor(absoluteDifference / unit.duration);
  let label = unit.name;
  if (unit.name === "min") {
    label = amount === 1 ? "min" : "mins";
  } else if (amount !== 1) {
    label += "s";
  }

  return difference < 0
    ? `${amount} ${label} ago`
    : `in ${amount} ${label}`;
}
