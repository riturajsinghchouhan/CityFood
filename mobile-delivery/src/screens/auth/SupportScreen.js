// help/PublicSupportV2 (/support): "Help & Support" for riders, reachable logged out from SignIn;
// everything shown is managed in
// admin > Pages & Social Media > Support; empty fields are hidden.
import { Clock, Mail, MessageSquare, Phone, ArrowLeft, ShieldCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { getPage } from "../../api";
import HtmlContent from "../../components/content/HtmlContent";
import { Screen, Text } from "../../components/ui";
import { useAppBack } from "../../navigation/back";
import { shadow, tw } from "../../theme/tokens";

const NAVY = "#1A2642";
const RED = "#E53935";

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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    getPage("support_delivery")
      .then((res) => {
        if (!cancelled) setPage(res?.data || {});
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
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
            {page?.title || "Help & Support"}
          </Text>
          {page?.subtitle ? <Text style={styles.subtitle}>{page.subtitle.toUpperCase()}</Text> : null}
        </View>
      </View>

      <ScrollView style={styles.fill} contentContainerStyle={styles.body}>
        {!page ? (
          <Text style={styles.status}>
            {failed ? "Could not load support details. Please try again later." : "Loading..."}
          </Text>
        ) : null}
        {page?.email ? (
          <ContactCard
            icon={Mail}
            title={String(page.emailLabel || "").toUpperCase()}
            value={page.email}
            action="EMAIL SUPPORT"
            onPress={() => Linking.openURL(`mailto:${page.email}`).catch(() => {})}
          />
        ) : null}
        {page?.phone ? (
          <ContactCard
            icon={Phone}
            title={String(page.phoneLabel || "").toUpperCase()}
            value={page.phone}
            action="INSTANT CALL"
            onPress={() => Linking.openURL(telHref(page.phone)).catch(() => {})}
          />
        ) : null}

        {page?.faqs?.length ? (
          <View style={styles.faqSection}>
            <Text heading style={styles.faqHeading}>
              {page.faqTitle}
            </Text>
            <View style={styles.faqList}>
              {page.faqs.map((item, index) => (
                <View key={index} style={styles.faqRow}>
                  <MessageSquare size={20} color={RED} strokeWidth={2} style={styles.faqIcon} />
                  <View style={styles.fill}>
                    <Text heading style={styles.faqQ}>
                      {item.question}
                    </Text>
                    <Text style={styles.faqA}>{item.answer}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {page?.content ? (
          <View style={styles.cms}>
            <HtmlContent html={page.content} width={width - 40} />
          </View>
        ) : null}

        {page?.hours ? (
          <View style={[styles.hours, shadow.sm]}>
            <Clock size={20} color={RED} strokeWidth={2} style={styles.faqIcon} />
            <View style={styles.fill}>
              <Text heading style={styles.hoursTitle}>
                {String(page.hoursLabel || "").toUpperCase()}
              </Text>
              <Text style={styles.faqA}>{page.hours}</Text>
            </View>
          </View>
        ) : null}

        {page?.note ? (
          <View style={[styles.hours, styles.note, shadow.sm]}>
            <ShieldCheck size={20} color={RED} strokeWidth={2} style={styles.faqIcon} />
            <View style={styles.fill}>
              <Text heading style={styles.hoursTitle}>
                {String(page.noteTitle || "").toUpperCase()}
              </Text>
              <Text style={styles.faqA}>{page.note}</Text>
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
  note: { marginTop: 0 },
  status: { textAlign: "center", fontSize: 13, lineHeight: 20, color: tw.gray500, paddingVertical: 24 },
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
