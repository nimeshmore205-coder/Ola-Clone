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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useRef, useEffect } from "react";
import { updateDriverDetails } from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

export default function DriverSettingsScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const driver = route?.params?.driver;
  const user = route?.params?.user;

  const [ambulanceNumber, setAmbulanceNumber] = useState(driver?.ambulance_number || "");
  const [licenseNumber, setLicenseNumber] = useState(driver?.license_number || "");
  const [vehicleType, setVehicleType] = useState(driver?.vehicle_type || "Car");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleUpdate = async () => {
    if (!ambulanceNumber || !licenseNumber) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      setLoading(true);
      await updateDriverDetails(
        driver._id,
        ambulanceNumber,
        licenseNumber,
        vehicleType
      );
      Alert.alert("Success", "Driver details updated successfully!", [
        {
          text: "OK",
          onPress: () => {
            // Pass the updated driver data back to Dashboard
            navigation.navigate("DriverDashboard", { 
              user,
              updatedDriver: {
                ...driver,
                ambulance_number: ambulanceNumber,
                license_number: licenseNumber,
                vehicle_type: vehicleType
              } 
            });
          }
        }
      ]);
    } catch (err) {
      console.log("Update error:", err);
      Alert.alert("Error", "Could not update details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Driver Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.formContainer}
      >
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <Text style={styles.sectionTitle}>Update Your Details</Text>

          {/* Vehicle Plate Input */}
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

          {/* License Input */}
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

          {/* Vehicle Type Selection */}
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
            onPress={handleUpdate}
            disabled={loading}
            style={[styles.saveButton, loading && styles.buttonDisabled]}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={colors.textOnPrimary} size="small" />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>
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
  formContainer: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
  },
  content: {
    flex: 1,
    paddingTop: spacing.xl,
    paddingBottom: 60,
  },
  sectionTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.xl,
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
  saveButton: {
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
  saveButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "700",
    fontSize: fonts.sizes.lg,
    letterSpacing: 0.5,
  },
});
