// Shared look of every email the site sends: white, airy, thin gold hairlines.
const INK = "#3A2E1F";
const GOLD_DEEP = "#876326";
const GOLD_LOGO = "#B5852D"; // the gold of the logo's circle

export const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Assistant, Arial, Helvetica, sans-serif",
  direction: "rtl" as const,
};
export const container = {
  padding: "36px 24px 28px",
  maxWidth: "520px",
  margin: "0 auto",
  textAlign: "center" as const,
};
export const eyebrow = {
  color: GOLD_DEEP,
  fontSize: "13px",
  letterSpacing: "2px",
  margin: "0 0 6px",
};
export const h1 = { color: INK, fontSize: "28px", fontWeight: 700, margin: "0 0 10px" };
export const text = { color: INK, fontSize: "16px", lineHeight: "26px", margin: "0 0 20px" };
export const link = { color: GOLD_DEEP, textDecoration: "underline" };
export const details = {
  borderTop: "1px solid #E7DCC4",
  margin: "8px 0 28px",
};
export const detail = { borderBottom: "1px solid #E7DCC4", padding: "13px 0" };
export const label = { color: GOLD_DEEP, fontSize: "13px", lineHeight: "18px", margin: "0" };
export const value = {
  color: INK,
  fontSize: "18px",
  fontWeight: 600,
  lineHeight: "26px",
  margin: "2px 0 0",
};
export const button = {
  backgroundColor: GOLD_LOGO,
  color: "#ffffff",
  fontSize: "19px",
  fontWeight: 700,
  borderRadius: "12px",
  padding: "14px 34px",
  textDecoration: "none",
  display: "inline-block",
};
export const small = { color: "#6b5a41", fontSize: "14px", lineHeight: "22px", margin: "26px 0 0" };
export const code = {
  color: INK,
  fontFamily: "Courier, monospace",
  fontSize: "30px",
  fontWeight: 700,
  letterSpacing: "6px",
  margin: "0 0 24px",
};
export const signature = {
  borderTop: "1px solid #E7DCC4",
  marginTop: "34px",
  paddingTop: "22px",
  textAlign: "center" as const,
};
