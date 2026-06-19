import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Dimensions,
  StyleSheet,
  StatusBar,
  BackHandler,
  Alert,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRef, useEffect, useState } from "react";
import { logoutUser, getDriverByUser, goOffline, listenForActiveDrivers } from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

const { height, width } = Dimensions.get("window");

export default function HomeScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const user = route?.params?.user;

  const sheetSlide = useRef(new Animated.Value(height)).current;
  const searchBarSlide = useRef(new Animated.Value(-80)).current;
  const searchBarOpacity = useRef(new Animated.Value(0)).current;
  const menuScale = useRef(new Animated.Value(0)).current;
  const mapRef = useRef(null);

  const [region, setRegion] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [activeDrivers, setActiveDrivers] = useState([]);
  const menuAnim = useRef(new Animated.Value(0)).current;

  // =====================
  // LOAD LOCATION + ANIMATIONS
  // =====================
  useEffect(() => {
    // Animate entrance
    Animated.stagger(200, [
      Animated.spring(searchBarSlide, {
        toValue: 0,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(searchBarOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(sheetSlide, {
        toValue: 0,
        friction: 7,
        tension: 35,
        useNativeDriver: true,
      }),
      Animated.spring(menuScale, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    const loadLocation = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const initialRegion = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };

      setRegion(initialRegion);
      mapRef.current?.animateToRegion(initialRegion);
    };

    loadLocation();

    // Listen for live drivers
    const unsubscribeDrivers = listenForActiveDrivers((drivers) => {
      setActiveDrivers(drivers);
    });

    // Hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      Alert.alert("Exit App", "Are you sure you want to exit?", [
        { text: "Cancel", style: "cancel" },
        { text: "Exit", onPress: () => BackHandler.exitApp() },
      ]);
      return true;
    });

    return () => {
      backHandler.remove();
      unsubscribeDrivers();
    };
  }, []);

  // =====================
  // MENU TOGGLE
  // =====================
  const toggleMenu = () => {
    const toValue = showMenu ? 0 : 1;
    Animated.spring(menuAnim, {
      toValue,
      friction: 6,
      tension: 40,
      useNativeDriver: true,
    }).start();
    setShowMenu(!showMenu);
  };

  // =====================
  // LOGOUT
  // =====================
  const logout = async () => {
    try {
      if (user?.user_id) {
        const driverData = await getDriverByUser(user.user_id);
        if (driverData && driverData.id) {
          await goOffline(driverData.id);
        }
      }
      await logoutUser();
      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch (err) {
      console.log("Logout error:", err);
    }
  };

  const userName = user?.name || user?.email?.split("@")[0] || "User";
  const initials = userName.charAt(0).toUpperCase();

  const getVehicleIcon = (type) => {
    switch (type?.toLowerCase()) {
      case 'bike': return '🏍️';
      case 'scooty': return '🛵';
      case 'rickshaw': return '🛺';
      case 'car':
      default: return '🚖';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        showsUserLocation
        showsMyLocationButton={false}
        initialRegion={region}
      >
        {activeDrivers.map((driver) => (
          <Marker
            key={driver.id}
            coordinate={{
              latitude: driver.latitude,
              longitude: driver.longitude,
            }}
            title={driver.ambulance_number || "Active Cab"}
            description={`${driver.vehicle_type || 'Car'} is online`}
          >
            <View style={{
              backgroundColor: colors.bg,
              borderRadius: 20,
              padding: 6,
              borderWidth: 1,
              borderColor: colors.primary,
              ...shadows.md,
            }}>
              <Text style={{ fontSize: 22 }}>{getVehicleIcon(driver.vehicle_type)}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {/* TOP BAR */}
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + spacing.sm,
            transform: [{ translateY: searchBarSlide }],
            opacity: searchBarOpacity,
          },
        ]}
      >
        {/* Menu / Avatar Button */}
        <Animated.View style={{ transform: [{ scale: menuScale }] }}>
          <TouchableOpacity
            onPress={toggleMenu}
            style={styles.avatarButton}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Search Bar (Ola style) */}
        <TouchableOpacity style={styles.searchBar} activeOpacity={0.9}>
          <View style={styles.searchDot} />
          <Text style={styles.searchText}>Where to?</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* DROPDOWN MENU */}
      {showMenu && (
        <Animated.View
          style={[
            styles.menuDropdown,
            {
              paddingTop: insets.top + 70,
              opacity: menuAnim,
              transform: [
                {
                  translateY: menuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-20, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <TouchableOpacity style={styles.menuOverlay} onPress={toggleMenu} />
          <View style={styles.menuCard}>
            <View style={styles.menuHeader}>
              <View style={styles.menuAvatar}>
                <Text style={styles.menuAvatarText}>{initials}</Text>
              </View>
              <View>
                <Text style={styles.menuName}>{userName}</Text>
                <Text style={styles.menuEmail}>{user?.email}</Text>
              </View>
            </View>
            <View style={styles.menuDivider} />
            <TouchableOpacity
              onPress={() => {
                toggleMenu();
                logout();
              }}
              style={styles.menuItem}
            >
              <Text style={styles.menuItemIcon}>🚪</Text>
              <Text style={styles.menuItemText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

      {/* BOTTOM SHEET */}
      <Animated.View
        style={[
          styles.bottomSheet,
          {
            paddingBottom: insets.bottom + spacing.lg,
            transform: [{ translateY: sheetSlide }],
          },
        ]}
      >
        {/* Handle */}
        <View style={styles.sheetHandle} />

        <Text style={styles.sheetTitle}>
          Hello, {userName} 👋
        </Text>
        <Text style={styles.sheetSubtitle}>
          What would you like to do today?
        </Text>

        {/* Book Taxi Card */}
        <TouchableOpacity
          onPress={() => navigation.navigate("PatientBooking", { user })}
          style={styles.primaryCard}
          activeOpacity={0.85}
        >
          <View style={styles.cardIconContainer}>
            <Text style={styles.cardIcon}>🚖</Text>
          </View>
          <View style={styles.cardTextContainer}>
            <Text style={styles.primaryCardTitle}>Book a Ride</Text>
            <Text style={styles.primaryCardSubtitle}>
              Tap to enter destination
            </Text>
          </View>
          <Text style={styles.cardArrow}>→</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // Top Bar
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    zIndex: 10,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...shadows.md,
  },
  avatarText: {
    color: colors.textOnPrimary,
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
  },
  searchBar: {
    flex: 1,
    marginLeft: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.full,
    ...shadows.lg,
  },
  searchDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginRight: spacing.md,
  },
  searchText: {
    fontSize: fonts.sizes.md,
    color: colors.textMuted,
    fontWeight: "500",
  },

  // Menu
  menuOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  menuDropdown: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: spacing.lg,
  },
  menuCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadows.xl,
    marginLeft: 0,
    maxWidth: 260,
  },
  menuHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  menuAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  menuAvatarText: {
    color: colors.textOnPrimary,
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
  },
  menuName: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.text,
  },
  menuEmail: {
    fontSize: fonts.sizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  menuItemIcon: {
    fontSize: 18,
    marginRight: spacing.md,
  },
  menuItemText: {
    fontSize: fonts.sizes.md,
    color: colors.danger,
    fontWeight: "600",
  },

  // Bottom Sheet
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    ...shadows.xl,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
    color: colors.text,
  },
  sheetSubtitle: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },

  // Primary Card (Book Ambulance)
  primaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  cardIcon: {
    fontSize: 24,
  },
  cardTextContainer: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  primaryCardTitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.textOnPrimary,
  },
  primaryCardSubtitle: {
    fontSize: fonts.sizes.xs,
    color: "rgba(255,255,255,0.75)",
    marginTop: 2,
  },
  cardArrow: {
    fontSize: 22,
    color: colors.textOnPrimary,
    fontWeight: "600",
  },


});
