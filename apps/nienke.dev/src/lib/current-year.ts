// The year where I am, so it turns over together with what.pm
export const currentYear = (now = new Date()) =>
  now.toLocaleDateString("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric" });
