import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Animated,
  StyleSheet,
  StatusBar,
  BackHandler,
  Alert,
  Dimensions,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState, useRef } from "react";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import {
  getDriverByUser,
  goOnline,
  goOffline,
  updateDriverLocation,
  acceptBooking,
  listenForBookingRequests,
  updateBookingStatus,
  logoutUser,
} from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

const { width } = Dimensions.get("window");

export default function DriverDashboard({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const user = route?.params?.user;

  const [driver, setDriver] = useState(null);
  const [online, setOnline] = useState(false);
  const [booking, setBooking] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [trackingStatus, setTrackingStatus] = useState(null);
  const [activeBookingId, setActiveBookingId] = useState(null);
  const [activeBooking, setActiveBooking] = useState(null);
  const [patientLocation, setPatientLocation] = useState(null);
  const [region, setRegion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [routeCoords, setRouteCoords] = useState(null);

  const mapRef = useRef(null);
  const locationSubRef = useRef(null);
  const unsubscribeBookingRef = useRef(null);

  // Animations
  const statusPulse = useRef(new Animated.Value(1)).current;
  const bottomSheetSlide = useRef(new Animated.Value(0)).current;
  const modalSlide = useRef(new Animated.Value(300)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

  // =============================
  // LOAD DRIVER + INITIAL LOCATION
  // =============================
  useEffect(() => {
    const init = async () => {
      try {
        const driverData = await getDriverByUser(user.user_id);
        if (driverData) {
          // Force offline immediately on dashboard init / login
          await goOffline(driverData._id);
          driverData.is_active = false;
        }
        setDriver(driverData);

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        setRegion({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });

        setLoading(false);
      } catch (err) {
        console.log("Init error:", err);
        setLoading(false);
      }
    };

    init();

    // Animate bottom sheet entrance
    Animated.spring(bottomSheetSlide, {
      toValue: 1,
      friction: 7,
      tension: 35,
      useNativeDriver: true,
    }).start();

    // Hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (online) {
        Alert.alert(
          "Go Offline First",
          "Please go offline before leaving the dashboard.",
          [{ text: "OK" }]
        );
        return true;
      }
      navigation.goBack();
      return true;
    });

    return () => {
      backHandler.remove();
      stopLiveLocation();
      if (unsubscribeBookingRef.current) {
        unsubscribeBookingRef.current();
      }
    };
  }, []);

  // =============================
  // STATUS PULSE ANIMATION
  // =============================
  useEffect(() => {
    if (online) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(statusPulse, {
            toValue: 1.15,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(statusPulse, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [online]);

  // Handle updated driver from settings
  useEffect(() => {
    if (route.params?.updatedDriver) {
      setDriver(route.params.updatedDriver);
      // Clean up the parameter to prevent unnecessary re-renders
      navigation.setParams({ updatedDriver: null });
    }
  }, [route.params?.updatedDriver]);

  // =============================
  // MODAL ANIMATION
  // =============================
  useEffect(() => {
    if (booking) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Animated.parallel([
        Animated.spring(modalSlide, {
          toValue: 0,
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(modalOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(modalSlide, {
          toValue: 300,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(modalOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [booking]);

  // =============================
  // REAL-TIME BOOKING LISTENER (replaces polling!)
  // =============================
  const startListeningForBookings = () => {
    unsubscribeBookingRef.current = listenForBookingRequests((bookingData) => {
      if (bookingData && bookingData._id) {
        setBooking(bookingData);
      }
    });
  };

  const stopListeningForBookings = () => {
    if (unsubscribeBookingRef.current) {
      unsubscribeBookingRef.current();
      unsubscribeBookingRef.current = null;
    }
  };

  // =============================
  // LIVE LOCATION (ONLINE)
  // =============================
  const startLiveLocation = async () => {
    locationSubRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 5000,
        distanceInterval: 10,
      },
      async (loc) => {
        const updatedRegion = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };

        setRegion(updatedRegion);
        mapRef.current?.animateToRegion(updatedRegion);

        await updateDriverLocation(
          driver._id,
          loc.coords.latitude,
          loc.coords.longitude
        );
      }
    );
  };

  const stopLiveLocation = () => {
    if (locationSubRef.current) {
      locationSubRef.current.remove();
      locationSubRef.current = null;
    }
  };

  // =============================
  // ONLINE / OFFLINE
  // =============================
  const handleGoOnline = async () => {
    try {
      await goOnline(driver._id, region.latitude, region.longitude);
      setOnline(true);
      startListeningForBookings();
      startLiveLocation();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.log("Go online error:", err);
      Alert.alert("Error", "Could not go online");
    }
  };

  const handleGoOffline = async () => {
    try {
      await goOffline(driver._id);
      setOnline(false);
      setTracking(false);
      setTrackingStatus(null);
      setActiveBookingId(null);
      setActiveBooking(null);
      setPatientLocation(null);
      setBooking(null);
      setRouteCoords(null);
      stopListeningForBookings();
      stopLiveLocation();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err) {
      console.log("Go offline error:", err);
    }
  };

  // =============================
  // ACCEPT BOOKING
  // =============================
  const handleAcceptBooking = async () => {
    try {
      await acceptBooking(booking._id, driver._id, region.latitude, region.longitude);

      setPatientLocation({
        latitude: booking.latitude,
        longitude: booking.longitude,
      });

      setTracking(true);
      setTrackingStatus("ACCEPTED");
      setActiveBookingId(booking._id);
      setActiveBooking(booking);
      
      Alert.alert(
        "Ride Accepted! ✅",
        `Passenger is at ${booking.pickup_address || booking.pickup_location || 'the marked location'}.\nRouting you there now.`,
        [{ text: "OK" }]
      );
      
      // Calculate Road-Wise Route
      import("../services/routingService").then(async ({ getRouteCoordinates }) => {
         const startLoc = { latitude: region.latitude, longitude: region.longitude };
         const endLoc = { latitude: booking.latitude, longitude: booking.longitude };
         const routeData = await getRouteCoordinates(startLoc, endLoc);
         if (routeData && routeData.coordinates) {
           setRouteCoords(routeData.coordinates);
         }
      });

      setBooking(null);

      mapRef.current?.animateToRegion({
        latitude: booking.latitude,
        longitude: booking.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.log("Accept error:", err);
      Alert.alert("Error", "Could not accept booking");
    }
  };

  // =============================
  // RIDE PROGRESSION
  // =============================
  const handleReachedLocation = async () => {
    try {
      await updateBookingStatus(activeBookingId, "ARRIVED");
      setTrackingStatus("ARRIVED");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch(err) {
      Alert.alert("Error", "Could not update status.");
    }
  };

  const handleStartRide = async () => {
    try {
      await updateBookingStatus(activeBookingId, "IN_PROGRESS", region.latitude, region.longitude);
      setTrackingStatus("IN_PROGRESS");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Calculate Route to Destination
      if (activeBooking && activeBooking.destination_latitude && activeBooking.destination_longitude) {
         import("../services/routingService").then(async ({ getRouteCoordinates }) => {
            const startLoc = { latitude: region.latitude, longitude: region.longitude };
            const endLoc = { latitude: activeBooking.destination_latitude, longitude: activeBooking.destination_longitude };
            const routeData = await getRouteCoordinates(startLoc, endLoc);
            if (routeData && routeData.coordinates) {
              setRouteCoords(routeData.coordinates);
              mapRef.current?.fitToCoordinates(routeData.coordinates, {
                edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
                animated: true,
              });
            }
         });
      }
    } catch(err) {
      Alert.alert("Error", "Could not start ride.");
    }
  };

  const handleFinishRide = async () => {
    try {
      await updateBookingStatus(activeBookingId, "COMPLETED");
      setTracking(false);
      setTrackingStatus(null);
      setActiveBookingId(null);
      setActiveBooking(null);
      setPatientLocation(null);
      setRouteCoords(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Ride Completed", "Great job! You are ready for the next passenger.");
    } catch(err) {
      Alert.alert("Error", "Could not finish ride.");
    }
  };

  // =============================
  // LOADING
  // =============================
  if (loading || !region) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Setting up dashboard...</Text>
      </View>
    );
  }

  // =============================
  // UI
  // =============================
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

      {/* MAP */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        initialRegion={region}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {/* Taxi marker */}
        <Marker
          coordinate={{
            latitude: region.latitude,
            longitude: region.longitude,
          }}
          title="Your Location"
        >
          <View style={styles.ambulanceMarker}>
            <Text style={{ fontSize: 24 }}>{getVehicleIcon(driver?.vehicle_type)}</Text>
          </View>
        </Marker>

        {/* Passenger marker */}
        {tracking && patientLocation && trackingStatus !== "IN_PROGRESS" && (
          <Marker coordinate={patientLocation} title="Passenger">
            <View style={styles.patientMarker}>
              <Text style={{ fontSize: 20 }}>👤</Text>
            </View>
          </Marker>
        )}

        {/* Destination marker */}
        {tracking && trackingStatus === "IN_PROGRESS" && activeBooking?.destination_latitude && (
          <Marker 
            coordinate={{ latitude: activeBooking.destination_latitude, longitude: activeBooking.destination_longitude }} 
            title="Destination"
          >
            <View style={styles.patientMarker}>
              <Text style={{ fontSize: 20 }}>🏁</Text>
            </View>
          </Marker>
        )}

        {/* Route */}
        {tracking && routeCoords && (
          <Polyline
            coordinates={routeCoords}
            strokeWidth={4}
            strokeColor={colors.routeColor}
          />
        )}
        {tracking && !routeCoords && (
          <Polyline
            coordinates={[
              {
                latitude: region.latitude,
                longitude: region.longitude,
              },
              trackingStatus === "IN_PROGRESS" && activeBooking?.destination_latitude
                ? { latitude: activeBooking.destination_latitude, longitude: activeBooking.destination_longitude }
                : patientLocation,
            ]}
            strokeWidth={4}
            strokeColor={colors.routeColor}
            lineDashPattern={[1]}
          />
        )}
      </MapView>

      {/* TOP BAR */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity
          onPress={async () => {
            if (online) {
              Alert.alert("Error", "Please go offline before logging out.");
              return;
            }
            try {
              await logoutUser();
              navigation.replace("Login");
            } catch (err) {
              Alert.alert("Error", "Failed to logout.");
            }
          }}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>🚪</Text>
        </TouchableOpacity>

        {/* Status Indicator */}
        <Animated.View
          style={[
            styles.statusBadge,
            online ? styles.statusOnline : styles.statusOffline,
            { transform: [{ scale: online ? statusPulse : 1 }] },
          ]}
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: online ? colors.online : colors.offline },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: online ? colors.online : colors.textSecondary },
            ]}
          >
            {online ? "ONLINE" : "OFFLINE"}
          </Text>
        </Animated.View>

        {/* Settings Button */}
        <TouchableOpacity
          onPress={() => {
            if (online) {
              Alert.alert("Go Offline First", "Please go offline before editing settings.");
            } else {
              navigation.navigate("DriverSettings", { user, driver });
            }
          }}
          style={styles.settingsButton}
          activeOpacity={0.7}
        >
          <Text style={styles.settingsIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* TRACKING INFO BAR */}
      {tracking && patientLocation && (
        <View style={[styles.trackingBar, { top: insets.top + 70 }]}>
          <Text style={styles.trackingIcon}>{getVehicleIcon(driver?.vehicle_type)}</Text>
          <View>
            <Text style={styles.trackingTitle}>
              {trackingStatus === "ACCEPTED" ? "Heading to Passenger" : 
               trackingStatus === "ARRIVED" ? "Waiting for Passenger" : 
               "Heading to Destination"}
            </Text>
            <Text style={styles.trackingSubtitle}>
              {trackingStatus === "ACCEPTED" ? "Follow the route on map" : 
               trackingStatus === "ARRIVED" ? "Passenger has been notified" : 
               activeBooking?.destination_location || "Follow route to destination"}
            </Text>
          </View>
        </View>
      )}

      {/* BOTTOM PANEL */}
      <Animated.View
        style={[
          styles.bottomPanel,
          {
            paddingBottom: insets.bottom + spacing.lg,
            opacity: bottomSheetSlide,
            transform: [
              {
                translateY: bottomSheetSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [100, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.sheetHandle} />

        {/* Driver Info */}
        <View style={styles.driverInfo}>
          <View style={styles.driverAvatar}>
            <Text style={styles.driverAvatarEmoji}>{getVehicleIcon(driver?.vehicle_type)}</Text>
          </View>
          <View>
            <Text style={styles.driverName}>
              {user?.name || "Driver"}
            </Text>
            <Text style={styles.driverVehicle}>
              {driver?.ambulance_number || "Ola Cab"} ({driver?.vehicle_type || 'Car'})
            </Text>
          </View>
        </View>

        {/* Toggle / Action Button */}
        {tracking ? (
          trackingStatus === "ACCEPTED" ? (
            <TouchableOpacity
              onPress={handleReachedLocation}
              style={[styles.goOnlineButton, { backgroundColor: colors.routeColor }]}
              activeOpacity={0.85}
            >
              <Text style={styles.toggleIcon}>📍</Text>
              <Text style={styles.goOnlineText}>ARRIVED AT PICKUP</Text>
            </TouchableOpacity>
          ) : trackingStatus === "ARRIVED" ? (
            <TouchableOpacity
              onPress={handleStartRide}
              style={[styles.goOnlineButton, { backgroundColor: colors.primaryDark }]}
              activeOpacity={0.85}
            >
              <Text style={styles.toggleIcon}>🚀</Text>
              <Text style={styles.goOnlineText}>START RIDE</Text>
            </TouchableOpacity>
          ) : (
             <TouchableOpacity
              onPress={handleFinishRide}
              style={[styles.goOnlineButton, { backgroundColor: colors.primary }]}
              activeOpacity={0.85}
            >
              <Text style={styles.toggleIcon}>✅</Text>
              <Text style={styles.goOnlineText}>FINISH RIDE</Text>
            </TouchableOpacity>
          )
        ) : !online ? (
          <TouchableOpacity
            onPress={handleGoOnline}
            style={styles.goOnlineButton}
            activeOpacity={0.85}
          >
            <Text style={styles.toggleIcon}>⚡</Text>
            <Text style={styles.goOnlineText}>GO ONLINE</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handleGoOffline}
            style={styles.goOfflineButton}
            activeOpacity={0.85}
          >
            <Text style={styles.toggleIcon}>🔴</Text>
            <Text style={styles.goOfflineText}>GO OFFLINE</Text>
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* INCOMING BOOKING MODAL */}
      <Modal visible={!!booking} transparent animationType="none">
        <Animated.View
          style={[
            styles.modalOverlay,
            { opacity: modalOpacity },
          ]}
        >
          <Animated.View
            style={[
              styles.modalCard,
              {
                transform: [{ translateY: modalSlide }],
                paddingBottom: insets.bottom + spacing.xxl,
              },
            ]}
          >
            <View style={styles.modalHandle} />

            {/* Request Badge */}
            <View style={styles.emergencyBadge}>
              <Text style={styles.emergencyIcon}>⚡</Text>
              <Text style={styles.emergencyText}>RIDE REQUEST</Text>
            </View>

            <Text style={styles.modalTitle}>Incoming Ride Request</Text>

            <View style={styles.modalDetailRow}>
              <View style={styles.modalDetailIcon}>
                <Text>📍</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalDetailLabel}>Pickup Location</Text>
                <Text style={styles.modalDetailValue} numberOfLines={2}>
                  {booking?.pickup_location || "Current Location"}
                </Text>
              </View>
            </View>

            {booking?.destination_location && (
              <View style={[styles.modalDetailRow, { marginTop: spacing.sm }]}>
                <View style={[styles.modalDetailIcon, { backgroundColor: colors.routeColor + '20' }]}>
                  <Text>🏁</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalDetailLabel}>Destination</Text>
                  <Text style={styles.modalDetailValue} numberOfLines={2}>
                    {booking.destination_location}
                  </Text>
                </View>
              </View>
            )}

            {/* Accept Button */}
            <TouchableOpacity
              onPress={handleAcceptBooking}
              style={styles.acceptButton}
              activeOpacity={0.85}
            >
              <Text style={styles.acceptButtonText}>Accept Ride</Text>
            </TouchableOpacity>

            {/* Decline */}
            <TouchableOpacity
              onPress={() => setBooking(null)}
              style={styles.declineButton}
              activeOpacity={0.7}
            >
              <Text style={styles.declineButtonText}>Decline</Text>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.bg,
  },
  loadingText: {
    marginTop: spacing.lg,
    color: colors.textSecondary,
    fontSize: fonts.sizes.md,
  },

  // Top Bar
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    zIndex: 10,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    ...shadows.md,
  },
  backIcon: {
    fontSize: 22,
    color: colors.text,
    fontWeight: "700",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    ...shadows.md,
  },
  statusOnline: {
    backgroundColor: "rgba(76, 175, 80, 0.15)",
  },
  statusOffline: {
    backgroundColor: colors.bg,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.sm,
  },
  statusText: {
    fontSize: fonts.sizes.xs,
    fontWeight: "800",
    letterSpacing: 1,
  },
  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    ...shadows.md,
  },
  settingsIcon: {
    fontSize: 20,
  },

  // Tracking Bar
  trackingBar: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadows.lg,
    zIndex: 5,
  },
  trackingIcon: {
    fontSize: 28,
    marginRight: spacing.md,
  },
  trackingTitle: {
    fontSize: fonts.sizes.md,
    fontWeight: "700",
    color: colors.text,
  },
  trackingSubtitle: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Markers
  ambulanceMarker: {
    backgroundColor: colors.bg,
    borderRadius: 20,
    padding: 6,
    ...shadows.md,
  },
  patientMarker: {
    backgroundColor: "#E8F5E9",
    borderRadius: 20,
    padding: 6,
    borderWidth: 2,
    borderColor: colors.primary,
  },

  // Bottom Panel
  bottomPanel: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xxl,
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
  driverInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.xl,
  },
  driverAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.bgLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.lg,
  },
  driverAvatarEmoji: {
    fontSize: 26,
  },
  driverName: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.text,
  },
  driverVehicle: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Toggle Buttons
  goOnlineButton: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.lg,
  },
  goOnlineText: {
    color: colors.textOnPrimary,
    fontWeight: "800",
    fontSize: fonts.sizes.lg,
    letterSpacing: 2,
  },
  goOfflineButton: {
    flexDirection: "row",
    backgroundColor: colors.bgLight,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  goOfflineText: {
    color: colors.textSecondary,
    fontWeight: "800",
    fontSize: fonts.sizes.lg,
    letterSpacing: 2,
  },
  toggleIcon: {
    fontSize: 18,
    marginRight: spacing.sm,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.bgOverlay,
  },
  modalCard: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xxl,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.xl,
  },
  emergencyBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FFF3E0",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    marginBottom: spacing.lg,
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
  modalTitle: {
    fontSize: fonts.sizes.xxl,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.xl,
  },
  modalDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgLight,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  modalDetailIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  modalDetailLabel: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
  },
  modalDetailValue: {
    fontSize: fonts.sizes.md,
    fontWeight: "600",
    color: colors.text,
    marginTop: 2,
  },
  acceptButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    ...shadows.md,
  },
  acceptButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "800",
    fontSize: fonts.sizes.lg,
    letterSpacing: 1,
  },
  declineButton: {
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.md,
  },
  declineButtonText: {
    color: colors.danger,
    fontWeight: "600",
    fontSize: fonts.sizes.md,
  },
});
