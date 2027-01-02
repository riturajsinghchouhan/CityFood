// help/PublicSupportV2 (/support): static "Help & Support" for riders, reachable logged out from
// SignIn. Email, phone and hours come from the admin business settings (supportEmail / supportPhone /
// supportHours); empty ones are not shown. Back is navigate(-1).
import { Clock, Mail, MessageSquare, Phone, ArrowLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { getBusinessSettings, getPage } from "../../api";
import HtmlContent from "../../components/content/HtmlContent";
import { Screen, Text } from "../../components/ui";
import { useAppBack } from "../../navigation/back";
import { shadow, tw } from "../../theme/tokens";

const NAVY = "#1A2642";
const RED = "#E53935";

const FAQS = [
  {
    q: "How to resolve login issues?",
    a: "Ensure you're using the correct registered mobile number. If the issue persists, contact our helpline for an instant OTP reset.",
  },
  {
    q: "Delay in payout settlement?",
    a: "Payouts are settled according to your active withdrawal cycle. Contact support for delays exceeding 48 hours.",
  },
  {
    q: "Technical issue with app?",
    a: "Restart the app and check internet connectivity. Make sure your app is updated to the latest version.",
  },
];

// A bare 10-digit number gets the +91 prefix; other formats are dialled as given.
function telHref(phone) {
  const digits = String(phone).replace(/[^\d+]/g, "");
  if (/^\d{10}$/.test(digits)) return `tel:+91${digits}`;
  return `tel:${digits}`;
}

function ContactCard({ icon: Icon, title, value, action, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.card, shadow.sm]}>
      <View style={styles.iconBox}>
        <Icon size={24} color={RED} strokeWidth={2} />
      </View>
      <Text heading style={styles.cardTitle}>
        {title}
      </Text>
      <Text style={styles.cardValue}>{value}</Text>
      <Text style={styles.cardAction}>{action}</Text>
    </Pressable>
  );
}

export default function SupportScreen() {
  const goBack = useAppBack();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getPage("support_delivery")
      .then((res) => {
        if (!cancelled) setPage(res?.data || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const [contact, setContact] = useState({ email: "", phone: "", hours: "" });

  useEffect(() => {
    let cancelled = false;
    getBusinessSettings()
      .then((res) => {
        const s = res?.data || {};
        const email = typeof s.supportEmail === "string" ? s.supportEmail.trim() : "";
        const phone = typeof s.supportPhone === "string" ? s.supportPhone.trim() : "";
        const hours = typeof s.supportHours === "string" ? s.supportHours.trim() : "";
        if (!cancelled) setContact({ email, phone, hours });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Screen background="#F8F9FA">
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={24} color={NAVY} strokeWidth={2.5} />
        </Pressable>
        <View>
          <Text heading style={styles.title}>
            Help & Support
          </Text>
          <Text style={styles.subtitle}>DELIVERY PARTNER INFORMATION</Text>
        </View>
      </View>

      <ScrollView style={styles.fill} contentContainerStyle={styles.body}>
        {contact.email ? (
          <ContactCard
            icon={Mail}
            title="DELIVERY SUPPORT"
            value={contact.email}
            action="EMAIL SUPPORT"
            onPress={() => Linking.openURL(`mailto:${contact.email}`).catch(() => {})}
          />
        ) : null}
        {contact.phone ? (
          <ContactCard
            icon={Phone}
            title="DELIVERY HELPLINE"
            value={contact.phone}
            action="INSTANT CALL"
            onPress={() => Linking.openURL(telHref(contact.phone)).catch(() => {})}
          />
        ) : null}

        <View style={styles.faqSection}>
          <Text heading style={styles.faqHeading}>
            {page?.content ? page.title || "Help & Support" : "Delivery FAQs"}
          </Text>
          {/* Admin-managed content replaces the default FAQs. */}
          {page?.content ? (
            <View style={styles.cms}>
              <HtmlContent html={page.content} width={width - 40} />
            </View>
          ) : (
          <View style={styles.faqList}>
            {FAQS.map((item) => (
              <View key={item.q} style={styles.faqRow}>
                <MessageSquare size={20} color={RED} strokeWidth={2} style={styles.faqIcon} />
                <View style={styles.fill}>
                  <Text heading style={styles.faqQ}>
                    {item.q}
                  </Text>
                  <Text style={styles.faqA}>{item.a}</Text>
                </View>
              </View>
            ))}
          </View>
          )}
        </View>

        {contact.hours ? (
          <View style={[styles.hours, shadow.sm]}>
            <Clock size={20} color={RED} strokeWidth={2} style={styles.faqIcon} />
            <View style={styles.fill}>
              <Text heading style={styles.hoursTitle}>
                BUSINESS HOURS
              </Text>
              <Text style={styles.faqA}>{contact.hours}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#ffffff",
    zIndex: 50,
  },
  backBtn: { padding: 4, marginLeft: -4, borderRadius: 9999 },
  title: { fontSize: 19, lineHeight: 24, fontWeight: "700", color: NAVY },
  subtitle: { fontSize: 11, lineHeight: 16, fontWeight: "700", color: tw.gray400, letterSpacing: 0.275 },
  body: { padding: 16, paddingBottom: 32, gap: 16 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: RED,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  cardTitle: { fontSize: 13, lineHeight: 20, fontWeight: "700", color: NAVY, letterSpacing: 0.65, marginBottom: 6 },
  cardValue: { fontSize: 15, lineHeight: 22, fontWeight: "500", color: "#2c3e50", marginBottom: 12, textAlign: "center" },
  cardAction: { fontSize: 11, lineHeight: 16, fontWeight: "700", color: RED, letterSpacing: 0.55 },
  faqSection: { marginTop: 16 },
  faqHeading: { fontSize: 18, lineHeight: 28, fontWeight: "700", color: NAVY, marginBottom: 20, paddingHorizontal: 4 },
  cms: { paddingHorizontal: 4 },
  faqList: { gap: 24, paddingHorizontal: 4 },
  faqRow: { flexDirection: "row", gap: 16 },
  faqIcon: { marginTop: 2 },
  faqQ: { fontSize: 15, lineHeight: 22, fontWeight: "700", color: NAVY, marginBottom: 6 },
  faqA: { fontSize: 14, lineHeight: 23, color: tw.gray500 },
  hours: {
    marginTop: 16,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  hoursTitle: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: NAVY, letterSpacing: 0.6, marginBottom: 6 },
});
