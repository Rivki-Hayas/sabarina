import * as React from "react";

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from "@react-email/components";

interface MagicLinkEmailProps {
  siteName: string;
  confirmationUrl: string;
}

export const MagicLinkEmail = ({ confirmationUrl }: MagicLinkEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>קישור הכניסה שלך לסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>קישור הכניסה שלך</Heading>
        <Text style={text}>לחצי על הכפתור כדי להיכנס לחשבון שלך בסברינה. הקישור תקף לזמן קצר.</Text>
        <Button style={button} href={confirmationUrl}>
          כניסה לחשבון
        </Button>
        <Text style={footer}>אם לא ביקשת את הקישור, אפשר להתעלם מההודעה הזו.</Text>
      </Container>
    </Body>
  </Html>
);

export default MagicLinkEmail;

const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Arial, Helvetica, sans-serif",
  direction: "rtl" as const,
};
const container = { padding: "28px 24px", maxWidth: "520px", textAlign: "right" as const };
const h1 = { color: "#3A2E1F", fontSize: "24px", fontWeight: 600, margin: "0 0 16px" };
const text = { color: "#3A2E1F", fontSize: "16px", lineHeight: "26px", margin: "0 0 20px" };
const button = {
  backgroundColor: "#876326",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: 600,
  borderRadius: "6px",
  padding: "12px 26px",
  textDecoration: "none",
};
const footer = { color: "#6b5a41", fontSize: "14px", lineHeight: "22px", margin: "28px 0 0" };
