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
        <Text style={small}>אם לא ביקשת את הקישור, אפשר להתעלם מההודעה הזו.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default MagicLinkEmail;
