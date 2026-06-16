import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Dimensions
} from "react-native";
import MapView from "react-native-maps";
import * as Location from "expo-location";
import { useRef, useEffect, useState } from "react";
import colors from "../theme/colors";
import { auth } from "../services/firebase";

const { height } = Dimensions.get("window");

export default function HomeScreen({ navigation, route }) {
  const user = route?.params?.user;

  const slide = useRef(new Animated.Value(height)).current;
  const mapRef = useRef(null);

  const [region, setRegion] = useState(null);

  // =====================
  // LOAD LOCATION + ANIMATION
  // =====================
  useEffect(() => {
    Animated.spring(slide, {
      toValue: 0,
      useNativeDriver: true
    }).start();

    const loadLocation = async () => {
      const { status } =
        await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const initialRegion = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01
      };

      setRegion(initialRegion);

      // 🔥 MOVE CAMERA
      mapRef.current?.animateToRegion(initialRegion);
    };

    loadLocation();
  }, []);

  // =====================
  // LOGOUT
  // =====================
  const logout = async () => {
    await auth.signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Login" }]
    });
  };

  return (
    <View style={{ flex: 1 }}>
      {/* MAP */}
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        showsUserLocation
        initialRegion={region}
      />

      {/* LOGOUT BUTTON */}
      <TouchableOpacity
        onPress={logout}
        style={{
          position: "absolute",
          top: 50,
          right: 20,
          backgroundColor: "#000",
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 20
        }}
      >
        <Text style={{ color: "#fff", fontSize: 12 }}>
          Logout
        </Text>
      </TouchableOpacity>

      {/* BOTTOM SHEET */}
      <Animated.View
        style={{
          position: "absolute",
          bottom: 0,
          width: "100%",
          height: "35%",
          backgroundColor: colors.bg,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 20,
          transform: [{ translateY: slide }]
        }}
      >
        {/* BOOK AMBULANCE */}
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("PatientBooking", { user })
          }
          style={{
            backgroundColor: "#000",
            padding: 16,
            borderRadius: 12
          }}
        >
          <Text style={{ color: "#fff", textAlign: "center" }}>
            🚑 Book Ambulance
          </Text>
        </TouchableOpacity>

        {/* DRIVE AMBULANCE */}
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("DriverRegister", { user })
          }
          style={{ padding: 16, marginTop: 10 }}
        >
          <Text style={{ textAlign: "center" }}>
            🚗 Drive an Ambulance
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}
