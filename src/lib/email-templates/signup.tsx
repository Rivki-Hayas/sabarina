import * as React from "react";

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from "@react-email/components";

interface SignupEmailProps {
  siteName: string;
  siteUrl: string;
  recipient: string;
  confirmationUrl: string;
}

export const SignupEmail = ({ siteUrl, recipient, confirmationUrl }: SignupEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>אישור כתובת האימייל שלך בסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>אישור כתובת האימייל</Heading>
        <Text style={text}>
          תודה שנרשמת ל
          <Link href={siteUrl} style={link}>
            <strong>סברינה</strong>
          </Link>
          .
        </Text>
        <Text style={text}>
          כדי להשלים את ההרשמה, אשרי את הכתובת <span dir="ltr">{recipient}</span> בלחיצה על הכפתור:
        </Text>
        <Button style={button} href={confirmationUrl}>
          אישור האימייל
        </Button>
        <Text style={footer}>אם לא פתחת חשבון, אפשר להתעלם מההודעה הזו.</Text>
      </Container>
    </Body>
  </Html>
);

export default SignupEmail;

const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Arial, Helvetica, sans-serif",
  direction: "rtl" as const,
};
const container = { padding: "28px 24px", maxWidth: "520px", textAlign: "right" as const };
const h1 = { color: "#3A2E1F", fontSize: "24px", fontWeight: 600, margin: "0 0 16px" };
const text = { color: "#3A2E1F", fontSize: "16px", lineHeight: "26px", margin: "0 0 20px" };
const link = { color: "#876326", textDecoration: "underline" };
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
