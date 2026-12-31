export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateIST(isoOrLabel: string): string {
  const date = new Date(isoOrLabel);
  if (Number.isNaN(date.getTime())) return isoOrLabel;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatShortDate(isoOrLabel: string): string {
  const date = new Date(isoOrLabel);
  if (Number.isNaN(date.getTime())) return isoOrLabel;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function normalizeIndianPhoneInput(
  raw: string,
  prevValue = ""
): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (
    trimmed.includes("+91") ||
    trimmed.startsWith("0") ||
    (digits.length >= 12 && digits.startsWith("91"))
  ) {
    return digits.slice(-10);
  }
  if (digits.length > 10 && prevValue.length === 10) {
    return prevValue;
  }
  return digits.slice(0, 10);
}
