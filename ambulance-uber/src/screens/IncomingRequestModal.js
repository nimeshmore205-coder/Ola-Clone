import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Dimensions,
} from "react-native";
import { useEffect, useRef } from "react";
import * as Haptics from "expo-haptics";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

const { height } = Dimensions.get("window");

export default function IncomingRequestModal({
  visible,
  booking,
  onAccept,
  onDecline,
}) {
  const slideAnim = useRef(new Animated.Value(height)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const buttonPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Pulse accept button
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(buttonPulse, {
            toValue: 1.03,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(buttonPulse, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();

      return () => pulse.stop();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: height,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
      <Animated.View
        style={[
          styles.card,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.handle} />

        {/* Ride Request Header */}
        <View style={styles.emergencyHeader}>
          <View style={styles.emergencyBadge}>
            <Text style={styles.emergencyIcon}>⚡</Text>
            <Text style={styles.emergencyText}>RIDE REQUEST</Text>
          </View>
        </View>

        {/* Details */}
        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <View style={styles.detailDot} />
            <View>
              <Text style={styles.detailLabel}>Pickup</Text>
              <Text style={styles.detailValue}>
                {booking?.pickup_location || "Current Location"}
              </Text>
            </View>
          </View>
        </View>

        {/* Accept Button */}
        <Animated.View style={{ transform: [{ scale: buttonPulse }] }}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              onAccept();
            }}
            style={styles.acceptButton}
            activeOpacity={0.85}
          >
            <Text style={styles.acceptText}>ACCEPT</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Decline */}
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onDecline();
          }}
          style={styles.declineButton}
          activeOpacity={0.7}
        >
          <Text style={styles.declineText}>DECLINE</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: colors.bgOverlay,
    justifyContent: "flex-end",
  },
  card: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xxl,
    paddingBottom: spacing.huge,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.xl,
  },
  emergencyHeader: {
    alignItems: "center",
    marginBottom: spacing.xl,
  },
  emergencyBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  emergencyIcon: {
    fontSize: 16,
    marginRight: spacing.xs,
  },
  emergencyText: {
    fontSize: fonts.sizes.xs,
    fontWeight: "800",
    color: colors.danger,
    letterSpacing: 1,
  },
  detailCard: {
    backgroundColor: colors.bgLight,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  detailDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
    marginRight: spacing.md,
  },
  detailLabel: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  detailValue: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.text,
    marginTop: 2,
  },
  acceptButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg + 2,
    borderRadius: radius.md,
    alignItems: "center",
    ...shadows.lg,
  },
  acceptText: {
    color: colors.textOnPrimary,
    fontWeight: "800",
    fontSize: fonts.sizes.lg,
    letterSpacing: 2,
  },
  declineButton: {
    paddingVertical: spacing.lg,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  declineText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: fonts.sizes.md,
    letterSpacing: 1,
  },
});
