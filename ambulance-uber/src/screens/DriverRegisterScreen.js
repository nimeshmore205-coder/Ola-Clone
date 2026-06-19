import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Animated,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect, useRef } from "react";
import { registerDriverFull } from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

export default function DriverRegisterScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const user = route?.params?.user;

  // Auth State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Vehicle State
  const [ambulanceNumber, setAmbulanceNumber] = useState(""); 
  const [licenseNumber, setLicenseNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("Car");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [step, setStep] = useState(1);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 0.5,
        duration: 800,
        useNativeDriver: false,
      }),
    ]).start();

    // Hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step > 1) {
        setStep(1);
        Animated.timing(progressAnim, {
          toValue: 0.5,
          duration: 300,
          useNativeDriver: false,
        }).start();
        return true;
      }
      navigation.goBack();
      return true;
    });

    return () => backHandler.remove();
  }, [step]);

  const goToStep2 = () => {
    if (!name || !email || !password || !phone) {
      Alert.alert("Error", "Please fill in all account details");
      return;
    }
    setStep(2);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const registerDriverHandler = async () => {
    if (!ambulanceNumber || !licenseNumber || !vehicleType) {
      Alert.alert("Error", "Please fill in all vehicle details");
      return;
    }

    try {
      setLoading(true);

      const result = await registerDriverFull(
        name,
        phone,
        email.trim(),
        password,
        ambulanceNumber,
        licenseNumber,
        vehicleType
      );

      navigation.replace("DriverDashboard", { user: result.user, driver: result.driver });
    } catch (err) {
      console.log("Driver register error:", err);
      Alert.alert("Error", err.message || "Could not register driver. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (step > 1) {
              setStep(1);
              Animated.timing(progressAnim, {
                toValue: 0.5,
                duration: 300,
                useNativeDriver: false,
              }).start();
            } else {
              navigation.goBack();
            }
          }}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Driver Registration</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBg}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: progressWidth },
            ]}
          />
        </View>
        <Text style={styles.progressText}>Step {step} of 2</Text>
      </View>

      {/* Form */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.formContainer}
      >
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {step === 1 ? (
            <>
              <View style={styles.stepHeader}>
                <Text style={styles.stepIcon}>👤</Text>
                <Text style={styles.stepTitle}>Account Details</Text>
                <Text style={styles.stepSubtitle}>
                  Create your driver account
                </Text>
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "name" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  placeholder="e.g., John Doe"
                  placeholderTextColor={colors.placeholder}
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                />
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "phone" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>Phone Number</Text>
                <TextInput
                  placeholder="e.g., 9876543210"
                  placeholderTextColor={colors.placeholder}
                  value={phone}
                  onChangeText={setPhone}
                  onFocus={() => setFocusedField("phone")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                  keyboardType="phone-pad"
                />
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "email" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>Email Address</Text>
                <TextInput
                  placeholder="e.g., driver@ola.com"
                  placeholderTextColor={colors.placeholder}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "password" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>Password</Text>
                <TextInput
                  placeholder="Min. 6 characters"
                  placeholderTextColor={colors.placeholder}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                  secureTextEntry
                />
              </View>

              <TouchableOpacity
                onPress={goToStep2}
                style={styles.continueButton}
                activeOpacity={0.8}
              >
                <Text style={styles.continueButtonText}>Continue</Text>
                <Text style={styles.continueArrow}>→</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.stepHeader}>
                <Text style={styles.stepIcon}>🚕</Text>
                <Text style={styles.stepTitle}>Vehicle Details</Text>
                <Text style={styles.stepSubtitle}>
                  Enter your vehicle and license info
                </Text>
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "ambulance" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>Taxi Plate Number</Text>
                <TextInput
                  placeholder="e.g., MH-01-AB-1234"
                  placeholderTextColor={colors.placeholder}
                  value={ambulanceNumber}
                  onChangeText={setAmbulanceNumber}
                  onFocus={() => setFocusedField("ambulance")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                  autoCapitalize="characters"
                />
              </View>

              <View
                style={[
                  styles.inputContainer,
                  focusedField === "license" && styles.inputFocused,
                ]}
              >
                <Text style={styles.inputLabel}>License Number</Text>
                <TextInput
                  placeholder="e.g., DL-1234567890"
                  placeholderTextColor={colors.placeholder}
                  value={licenseNumber}
                  onChangeText={setLicenseNumber}
                  onFocus={() => setFocusedField("license")}
                  onBlur={() => setFocusedField(null)}
                  style={styles.input}
                  autoCapitalize="characters"
                />
              </View>

              <View style={styles.vehicleTypeContainer}>
                <Text style={styles.inputLabel}>Vehicle Type</Text>
                <View style={styles.vehicleTypeRow}>
                  {['Car', 'Bike', 'Scooty', 'Rickshaw'].map(type => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.vehicleTypeButton,
                        vehicleType === type && styles.vehicleTypeButtonActive
                      ]}
                      onPress={() => setVehicleType(type)}
                      activeOpacity={0.8}
                    >
                      <Text style={[
                        styles.vehicleTypeText,
                        vehicleType === type && styles.vehicleTypeTextActive
                      ]}>{type}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>



              <TouchableOpacity
                onPress={registerDriverHandler}
                disabled={loading}
                style={[styles.continueButton, loading && styles.buttonDisabled]}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color={colors.textOnPrimary} size="small" />
                ) : (
                  <>
                    <Text style={styles.continueButtonText}>Complete Registration</Text>
                    <Text style={styles.continueArrow}>✓</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bgLight,
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    fontSize: 22,
    color: colors.text,
    fontWeight: "700",
  },
  headerTitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.text,
  },
  progressContainer: {
    paddingHorizontal: spacing.xxl,
    marginTop: spacing.sm,
  },
  progressBg: {
    height: 4,
    backgroundColor: colors.bgLight,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressText: {
    fontSize: fonts.sizes.xs,
    color: colors.textMuted,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    justifyContent: "center",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 60,
  },
  stepHeader: {
    alignItems: "center",
    marginBottom: spacing.xxxl,
  },
  stepIcon: {
    fontSize: 56,
    marginBottom: spacing.lg,
  },
  stepTitle: {
    fontSize: fonts.sizes.xxl,
    fontWeight: "700",
    color: colors.text,
  },
  stepSubtitle: {
    fontSize: fonts.sizes.md,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  inputContainer: {
    backgroundColor: colors.inputBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  inputFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.bg,
  },
  inputLabel: {
    fontSize: fonts.sizes.xs,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  input: {
    fontSize: fonts.sizes.xl,
    fontWeight: "600",
    color: colors.text,
    letterSpacing: 1,
  },
  vehicleTypeContainer: {
    marginBottom: spacing.xl,
  },
  vehicleTypeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  vehicleTypeButton: {
    width: "48%",
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    marginBottom: spacing.md,
    backgroundColor: colors.bgLight,
  },
  vehicleTypeButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + "1A", // 10% opacity
  },
  vehicleTypeText: {
    fontSize: fonts.sizes.md,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  vehicleTypeTextActive: {
    color: colors.primary,
  },
  summaryCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.bgLight,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  summaryLabel: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: fonts.sizes.md,
    fontWeight: "700",
    color: colors.primary,
  },
  continueButton: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.md,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  continueButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "700",
    fontSize: fonts.sizes.lg,
    letterSpacing: 0.5,
  },
  continueArrow: {
    color: colors.textOnPrimary,
    fontSize: 20,
    marginLeft: spacing.sm,
    fontWeight: "600",
  },
});
