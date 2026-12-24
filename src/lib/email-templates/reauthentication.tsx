import * as React from "react";

import { Body, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";

interface ReauthenticationEmailProps {
  token: string;
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>קוד האימות שלך</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>קוד האימות שלך</Heading>
        <Text style={text}>השתמשי בקוד הזה כדי לאשר את זהותך:</Text>
        <Text style={code} dir="ltr">
          {token}
        </Text>
        <Text style={footer}>הקוד תקף לזמן קצר. אם לא ביקשת אותו, אפשר להתעלם מההודעה הזו.</Text>
      </Container>
    </Body>
  </Html>
);

export default ReauthenticationEmail;

const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Arial, Helvetica, sans-serif",
  direction: "rtl" as const,
};
const container = { padding: "28px 24px", maxWidth: "520px", textAlign: "right" as const };
const h1 = { color: "#3A2E1F", fontSize: "24px", fontWeight: 600, margin: "0 0 16px" };
const text = { color: "#3A2E1F", fontSize: "16px", lineHeight: "26px", margin: "0 0 20px" };
const footer = { color: "#6b5a41", fontSize: "14px", lineHeight: "22px", margin: "28px 0 0" };
const code = {
  fontFamily: "Courier, monospace",
  fontSize: "24px",
  fontWeight: 700,
  color: "#3A2E1F",
  letterSpacing: "4px",
  margin: "0 0 24px",
};
