import { View, Text, TextInput, TouchableOpacity, Alert } from "react-native";
import { useState } from "react";
import API from "../services/api";

export default function DriverRegisterScreen({ route, navigation }) {
  const user = route?.params?.user;

  const [ambulanceNumber, setAmbulanceNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [loading, setLoading] = useState(false);

  const registerDriver = async () => {
    if (!ambulanceNumber || !licenseNumber) {
      Alert.alert("Error", "Fill all fields");
      return;
    }

    try {
      setLoading(true);

      await API.post("/api/driver/register", {
        user_id: user.user_id,
        ambulance_number: ambulanceNumber,
        license_number: licenseNumber
      });

      // ✅ Navigate AFTER success
      navigation.replace("DriverDashboard", {
        user
      });

    } catch (err) {
      console.log("Driver register error:", err);
      Alert.alert("Error", "Could not register driver");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text style={{ fontSize: 22, fontWeight: "bold" }}>
        Register as Driver
      </Text>

      <TextInput
        placeholder="Ambulance Number"
        onChangeText={setAmbulanceNumber}
        style={{ borderBottomWidth: 1, marginTop: 16 }}
      />

      <TextInput
        placeholder="License Number"
        onChangeText={setLicenseNumber}
        style={{ borderBottomWidth: 1, marginTop: 16 }}
      />

      <TouchableOpacity
        onPress={registerDriver}
        style={{
          backgroundColor: "#000",
          padding: 16,
          marginTop: 24
        }}
        disabled={loading}
      >
        <Text style={{ color: "#fff", textAlign: "center" }}>
          {loading ? "Please wait..." : "Continue"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
