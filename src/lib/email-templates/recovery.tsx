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

interface RecoveryEmailProps {
  siteName: string;
  confirmationUrl: string;
}

export const RecoveryEmail = ({ confirmationUrl }: RecoveryEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>איפוס הסיסמה שלך בסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>איפוס סיסמה</Heading>
        <Text style={text}>
          קיבלנו בקשה לאפס את הסיסמה שלך בסברינה. לחצי על הכפתור כדי לבחור סיסמה חדשה.
        </Text>
        <Button style={button} href={confirmationUrl}>
          בחירת סיסמה חדשה
        </Button>
        <Text style={footer}>
          הקישור לשימוש אחד ולזמן קצר. אם ביקשת כמה פעמים, השתמשי במייל האחרון.
        </Text>
        <Text style={footer}>
          אם לא ביקשת לאפס את הסיסמה, אפשר להתעלם מההודעה הזו. הסיסמה שלך לא תשתנה.
        </Text>
      </Container>
    </Body>
  </Html>
);

export default RecoveryEmail;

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
