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
import { Signature } from "./parts";
import { button, container, h1, link, main, small, text } from "./styles";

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
        <Text style={small}>אם לא פתחת חשבון, אפשר להתעלם מההודעה הזו.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default SignupEmail;
