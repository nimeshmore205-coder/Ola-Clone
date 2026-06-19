import { View, Text, Animated, StyleSheet, StatusBar } from "react-native";
import { useEffect, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../services/firebase";
import { getDoc, doc } from "firebase/firestore";
import colors, { fonts } from "../theme/colors";

export default function SplashScreen({ navigation }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.3)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse animation for the dot
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Check auth state
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // Small delay for splash effect
      await new Promise((r) => setTimeout(r, 1800));

      if (user) {
        // User is signed in — fetch profile
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          const userData = userDoc.exists() ? userDoc.data() : {};

          const formattedUser = {
            user_id: user.uid,
            email: user.email,
            name: userData.name || user.displayName || "",
            role: userData.role || null,
          };

          if (formattedUser.role === "driver") {
            import("../services/firebaseService").then(async ({ getDriverByUser }) => {
              const driverData = await getDriverByUser(formattedUser.user_id);
              if (driverData) {
                navigation.replace("DriverDashboard", { user: formattedUser, driver: driverData });
              } else {
                navigation.replace("Login");
              }
            }).catch(() => {
              navigation.replace("Login");
            });
          } else {
            navigation.replace("Home", { user: formattedUser });
          }
        } catch {
          navigation.replace("Login");
        }
      } else {
        navigation.replace("Login");
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />

      {/* Background gradient effect */}
      <View style={styles.bgGradientTop} />
      <View style={styles.bgGradientBottom} />

      <Animated.View
        style={[
          styles.logoContainer,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Taxi icon */}
        <Text style={styles.icon}>🚖</Text>
        <Text style={styles.title}>Ola</Text>
        <Text style={styles.subtitle}>Cabs</Text>
      </Animated.View>

      {/* Pulsing loading indicator */}
      <Animated.View
        style={[
          styles.loadingDot,
          {
            opacity: fadeAnim,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />

      <Animated.Text style={[styles.tagline, { opacity: fadeAnim }]}>
        Book rides instantly
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.primaryDark,
  },
  bgGradientTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "50%",
    backgroundColor: colors.primary,
    opacity: 0.6,
    borderBottomLeftRadius: 200,
    borderBottomRightRadius: 200,
  },
  bgGradientBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "30%",
    backgroundColor: colors.primaryDark,
    opacity: 0.8,
  },
  logoContainer: {
    alignItems: "center",
    zIndex: 1,
  },
  icon: {
    fontSize: 64,
    marginBottom: 12,
  },
  title: {
    fontSize: fonts.sizes.hero,
    fontWeight: "800",
    color: colors.textOnDark,
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: "500",
    color: "rgba(255,255,255,0.7)",
    marginTop: 4,
    letterSpacing: 4,
    textTransform: "uppercase",
  },
  loadingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.accent,
    marginTop: 40,
    zIndex: 1,
  },
  tagline: {
    position: "absolute",
    bottom: 60,
    color: "rgba(255,255,255,0.5)",
    fontSize: fonts.sizes.sm,
    letterSpacing: 1,
  },
});
