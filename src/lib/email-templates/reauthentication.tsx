import * as React from "react";

import { Body, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";
import { Signature } from "./parts";
import { code, container, h1, main, small, text } from "./styles";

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
        <Text style={small}>הקוד תקף לזמן קצר. אם לא ביקשת אותו, אפשר להתעלם מההודעה הזו.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default ReauthenticationEmail;
