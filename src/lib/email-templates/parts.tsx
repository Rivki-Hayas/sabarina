import { Img, Section, Text } from "@react-email/components";
import { clinicConfig } from "@/lib/clinic-config";
import { detail, details, label, signature, value } from "./styles";

/**
 * The animated logo that closes every email. A GIF, because mail programs do not run CSS
 * animation; its first frame is the complete logo, for programs that show only that one.
 */
export function Signature() {
  return (
    <Section style={signature}>
      <Img
        src={`${clinicConfig.siteUrl}/email/signature.gif`}
        width="190"
        alt="SABARINA, קוסמטיקה פרא רפואית"
        style={{ margin: "0 auto", display: "block", border: "0" }}
      />
    </Section>
  );
}

/** Appointment facts as quiet rows between hairlines. Empty values are left out. */
export function Details({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <Section style={details}>
      {rows
        .filter(([, v]) => !!v)
        .map(([name, v]) => (
          <Section key={name} style={detail}>
            <Text style={label}>{name}</Text>
            <Text style={value}>{v}</Text>
          </Section>
        ))}
    </Section>
  );
}
