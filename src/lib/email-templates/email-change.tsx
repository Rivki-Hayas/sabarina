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

interface EmailChangeEmailProps {
  siteName: string;
  oldEmail: string;
  email: string;
  newEmail: string;
  confirmationUrl: string;
}

export const EmailChangeEmail = ({
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>אישור שינוי כתובת האימייל שלך בסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>אישור שינוי כתובת האימייל</Heading>
        <Text style={text}>
          ביקשת לשנות את כתובת האימייל שלך בסברינה מ-<span dir="ltr">{oldEmail}</span> ל-
          <span dir="ltr">{newEmail}</span>.
        </Text>
        <Text style={text}>לחצי על הכפתור כדי לאשר את השינוי:</Text>
        <Button style={button} href={confirmationUrl}>
          אישור השינוי
        </Button>
        <Text style={footer}>אם לא ביקשת את השינוי, כדאי להחליף את הסיסמה שלך בהקדם.</Text>
      </Container>
    </Body>
  </Html>
);

export default EmailChangeEmail;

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
