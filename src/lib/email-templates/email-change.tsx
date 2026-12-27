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
import { Signature } from "./parts";
import { button, container, h1, main, small, text } from "./styles";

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
        <Text style={small}>אם לא ביקשת את השינוי, כדאי להחליף את הסיסמה שלך בהקדם.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default EmailChangeEmail;
