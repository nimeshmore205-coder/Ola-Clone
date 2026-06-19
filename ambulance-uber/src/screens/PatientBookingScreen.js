import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
  StyleSheet,
  StatusBar,
  BackHandler,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState, useRef } from "react";
import {
  createBooking,
  listenForBookingStatus,
  listenForActiveDrivers,
  cancelBooking,
  expireBooking,
  getDriverById,
  listenForDriverLocation,
} from "../services/firebaseService";
import { getRouteCoordinates } from "../services/routingService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

const { width } = Dimensions.get("window");

export default function PatientBookingScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const user = route?.params?.user;

  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingState, setBookingState] = useState("idle"); // idle | searching | accepted
  const [trackingStatus, setTrackingStatus] = useState(null); // ACCEPTED | ARRIVED | IN_PROGRESS
  const [bookingId, setBookingId] = useState(null);
  const [activeDrivers, setActiveDrivers] = useState([]);
  const [pickupCoords, setPickupCoords] = useState(null);
  const [pickupAddress, setPickupAddress] = useState("Locating...");
  const [destinationAddress, setDestinationAddress] = useState("");
  const [destinationCoords, setDestinationCoords] = useState(null);
  const [activeMapField, setActiveMapField] = useState("pickup"); // 'pickup' or 'destination'
  const [previewRoute, setPreviewRoute] = useState(null);
  const [previewDistance, setPreviewDistance] = useState(null);
  const [assignedDriver, setAssignedDriver] = useState(null);
  const [driverLocation, setDriverLocation] = useState(null);
  const [routeCoords, setRouteCoords] = useState(null);

  // Animations
  const bottomSlide = useRef(new Animated.Value(200)).current;
  const searchPulse = useRef(new Animated.Value(0)).current;
  const searchScale = useRef(new Animated.Value(1)).current;
  const checkScale = useRef(new Animated.Value(0)).current;
  const unsubscribeRef = useRef(null);
  const expireTimerRef = useRef(null);
  const driverSubRef = useRef(null);
  const mapRef = useRef(null);

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace("Home");
    }
  };

  // =========================
  // GET CURRENT LOCATION
  // =========================
  useEffect(() => {
    const getLocation = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied", "Location access is required.");
        return;
      }

      try {
        const newLocation = await Location.getCurrentPositionAsync({});
        setLocation(newLocation.coords);
        if (newLocation && !pickupCoords) {
          setPickupCoords({
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
          });
        }
      } catch (error) {
        console.log("Location error", error);
        Alert.alert("Error", "Could not get your location.");
      } finally {
        setLoading(false);
      }
    };

    getLocation();

    // Animate bottom sheet
    Animated.spring(bottomSlide, {
      toValue: 0,
      friction: 7,
      tension: 35,
      useNativeDriver: true,
    }).start();

    // Hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (bookingState === "searching") {
        Alert.alert(
          "Cancel Search?",
          "Are you sure you want to cancel searching for an ambulance?",
          [
            { text: "Keep Searching", style: "cancel" },
            {
              text: "Cancel",
              style: "destructive",
              onPress: async () => {
                if (unsubscribeRef.current) unsubscribeRef.current();
                if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
                if (bookingId) {
                  try {
                    await cancelBooking(bookingId);
                  } catch (e) {
                    console.log("Error cancelling booking via back:", e);
                  }
                }
                handleGoBack();
              },
            },
          ]
        );
        return true;
      }
      handleGoBack();
      return true;
    });

    return () => {
      backHandler.remove();
    };
  }, [bookingState, bookingId]);

  // Clean up refs only on component unmount
  useEffect(() => {
    return () => {
      if (unsubscribeRef.current) unsubscribeRef.current();
      if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
      if (driverSubRef.current) driverSubRef.current();
    };
  }, []);

  // Update route to dropoff when ride starts
  useEffect(() => {
    if (trackingStatus === "IN_PROGRESS" && destinationCoords) {
      const fetchDestRoute = async () => {
        // We use the driver's current location or pickup location as the starting point
        const startLoc = driverLocation || pickupCoords;
        const routeData = await getRouteCoordinates(startLoc, destinationCoords);
        
        if (routeData && routeData.coordinates) {
          setRouteCoords(routeData.coordinates);
          
          // Fit map to show both passenger and destination
          if (mapRef.current) {
            mapRef.current.fitToCoordinates(routeData.coordinates, {
              edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
              animated: true,
            });
          }
        }
      };
      fetchDestRoute();
    }
  }, [trackingStatus, destinationCoords]);

  // Fetch route preview when both locations are set
  useEffect(() => {
    if (bookingState === "idle" && pickupCoords && destinationCoords) {
      const fetchPreview = async () => {
        const routeData = await getRouteCoordinates(pickupCoords, destinationCoords);
        if (routeData && routeData.coordinates) {
          setPreviewRoute(routeData.coordinates);
          setPreviewDistance((routeData.distance / 1000).toFixed(1)); // Convert meters to km
          
          // Fit map to show both markers
          if (mapRef.current) {
            mapRef.current.fitToCoordinates(
              [pickupCoords, destinationCoords],
              {
                edgePadding: { top: 50, right: 50, bottom: 350, left: 50 },
                animated: true,
              }
            );
          }
        } else {
          setPreviewRoute(null);
          setPreviewDistance(null);
        }
      };
      
      const timeoutId = setTimeout(fetchPreview, 1000); // Debounce
      return () => clearTimeout(timeoutId);
    } else {
      setPreviewRoute(null);
      setPreviewDistance(null);
    }
  }, [pickupCoords, destinationCoords, bookingState]);

  // =========================
  // LISTEN FOR ACTIVE DRIVERS
  // =========================
  useEffect(() => {
    const unsubscribeDrivers = listenForActiveDrivers((drivers) => {
      setActiveDrivers(drivers);
    });

    return () => unsubscribeDrivers();
  }, []);

  // =========================
  // SEARCH ANIMATION
  // =========================
  useEffect(() => {
    if (bookingState === "searching") {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(searchPulse, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(searchPulse, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      );

      const scale = Animated.loop(
        Animated.sequence([
          Animated.timing(searchScale, {
            toValue: 1.5,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(searchScale, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      );

      pulse.start();
      scale.start();

      return () => {
        pulse.stop();
        scale.stop();
      };
    }
  }, [bookingState]);

  // =========================
  // ACCEPTED ANIMATION
  // =========================
  useEffect(() => {
    if (bookingState === "accepted") {
      if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }).start();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [bookingState]);

  // =========================
  // BOOK AMBULANCE
  // =========================
  const bookAmbulance = async () => {
    try {
      setBookingLoading(true);
      setBookingState("searching");

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const latitude = pickupCoords?.latitude ?? location?.latitude;
      const longitude = pickupCoords?.longitude ?? location?.longitude;

      let destLat = null;
      let destLng = null;

      if (!destinationAddress.trim()) {
        Alert.alert("Destination Required", "Please enter your destination.");
        setBookingLoading(false);
        setBookingState("idle");
        return;
      }

      try {
        const geocodeResult = await Location.geocodeAsync(destinationAddress);
        if (geocodeResult && geocodeResult.length > 0) {
          destLat = geocodeResult[0].latitude;
          destLng = geocodeResult[0].longitude;
          setDestinationCoords({ latitude: destLat, longitude: destLng });
        } else {
          Alert.alert("Invalid Address", "Could not find the destination address.");
          setBookingLoading(false);
          setBookingState("idle");
          return;
        }
      } catch (err) {
        Alert.alert("Error", "Could not resolve destination address.");
        setBookingLoading(false);
        setBookingState("idle");
        return;
      }

      const result = await createBooking(
        user.user_id,
        pickupAddress,
        latitude,
        longitude,
        destinationAddress,
        destLat,
        destLng
      );

      setBookingId(result.booking_id);

      // 1-Minute auto-expiration timer
      expireTimerRef.current = setTimeout(async () => {
        if (unsubscribeRef.current) unsubscribeRef.current();
        try {
          await expireBooking(result.booking_id);
          Alert.alert(
            "Request Expired",
            "No ambulances accepted your request in time. Please try again."
          );
        } catch (e) {
          console.log("Expiration update error:", e);
        }
        setBookingState("idle");
      }, 60000); // 60 seconds

      // Listen for real-time booking status updates (replaces polling!)
      unsubscribeRef.current = listenForBookingStatus(
        result.booking_id,
        async (bookingData) => {
          if (["ACCEPTED", "ARRIVED", "IN_PROGRESS"].includes(bookingData.status)) {
            setTrackingStatus(bookingData.status);

            setBookingState((prevState) => {
              if (prevState !== "accepted") {
                if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
                
                return "accepted";
              }
              return prevState;
            });

            // To avoid running the driver fetch multiple times, we can use a ref
            if (!driverSubRef.current) {
                try {
                  const driverData = await getDriverById(bookingData.driver_id);
                  if (driverData) setAssignedDriver(driverData);

                  Alert.alert(
                    "Driver Assigned! 🚖",
                    `Name: ${driverData?.name || 'Your driver'}\nVehicle: ${driverData?.vehicle_type || 'Cab'} (${driverData?.ambulance_number || 'No Plate'})\n\nDriver is on their way!`
                  );

                  let routeFetched = false;
                  driverSubRef.current = listenForDriverLocation(bookingData.driver_id, async (loc) => {
                    setDriverLocation(loc);

                    if (!routeFetched) {
                      routeFetched = true;
                      const endLoc = pickupCoords ? pickupCoords : location;
                      
                      const startLoc = (bookingData.driver_start_latitude && bookingData.driver_start_longitude)
                        ? { latitude: bookingData.driver_start_latitude, longitude: bookingData.driver_start_longitude }
                        : loc;

                      const routeData = await getRouteCoordinates(startLoc, endLoc);
                      if (routeData && routeData.coordinates) {
                        setRouteCoords(routeData.coordinates);
                        // Fit map to show both passenger and driver
                        mapRef.current?.fitToCoordinates(routeData.coordinates, {
                          edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
                          animated: true,
                        });
                      }
                    }
                  });
                } catch(e) {
                   console.log("Error fetching driver:", e);
                }
            }
          } else if (bookingData.status === "COMPLETED") {
             setBookingState((prevState) => {
               if (prevState === "accepted") {
                 if (driverSubRef.current) {
                   driverSubRef.current();
                   driverSubRef.current = null;
                 }
                 if (unsubscribeRef.current) {
                   unsubscribeRef.current();
                   unsubscribeRef.current = null;
                 }
                 setTrackingStatus(null);
                 setAssignedDriver(null);
                 setDriverLocation(null);
                 setRouteCoords(null);
                 Alert.alert("Ride Completed ✅", "You have reached your destination.");
                 return "idle";
               }
               return prevState;
             });
          }
        }
      );
    } catch (err) {
      console.log("Booking error:", err);
      if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
      Alert.alert("Error", "Could not book ambulance. Please try again.");
      setBookingState("idle");
    } finally {
      setBookingLoading(false);
    }
  };

  // =========================
  // LOADING
  // =========================
  if (loading || !location) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Getting your location...</Text>
      </View>
    );
  }

  // =========================
  // UI
  // =========================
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
          initialRegion={{
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
          showsUserLocation
          showsMyLocationButton={false}
          onPress={async (e) => {
            if (bookingState === "idle") {
              const coords = e.nativeEvent.coordinate;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              
              if (activeMapField === "pickup") {
                setPickupCoords(coords);
                try {
                  const geocode = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
                  if (geocode && geocode.length > 0) {
                    setPickupAddress(`${geocode[0].name || geocode[0].street || 'Selected Location'}`);
                  } else {
                    setPickupAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                  }
                } catch (err) {
                  setPickupAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                }
              } else {
                setDestinationCoords(coords);
                try {
                  const geocode = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
                  if (geocode && geocode.length > 0) {
                    setDestinationAddress(`${geocode[0].name || geocode[0].street || 'Selected Location'}`);
                  } else {
                    setDestinationAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                  }
                } catch (err) {
                  setDestinationAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                }
              }
            }
          }}
        >
          {/* Pickup Marker */}
          <Marker
            coordinate={pickupCoords || {
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            draggable={bookingState === "idle" && activeMapField === "pickup"}
            onDragEnd={async (e) => {
              const coords = e.nativeEvent.coordinate;
              setPickupCoords(coords);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              try {
                const geocode = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
                if (geocode && geocode.length > 0) {
                  setPickupAddress(`${geocode[0].name || geocode[0].street || 'Selected Location'}`);
                } else {
                  setPickupAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                }
              } catch (err) {
                setPickupAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
              }
            }}
            title="Pickup Location"
            description="Drag pin or tap map to change"
          >
            <View style={[styles.pickupMarker, activeMapField === "pickup" && { transform: [{ scale: 1.2 }], borderColor: colors.primary }]}>
              <View style={styles.pickupDot} />
            </View>
          </Marker>

          {/* Destination Marker */}
          {destinationCoords && (
            <Marker
              coordinate={destinationCoords}
              draggable={bookingState === "idle" && activeMapField === "destination"}
              onDragEnd={async (e) => {
                const coords = e.nativeEvent.coordinate;
                setDestinationCoords(coords);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                try {
                  const geocode = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
                  if (geocode && geocode.length > 0) {
                    setDestinationAddress(`${geocode[0].name || geocode[0].street || 'Selected Location'}`);
                  } else {
                    setDestinationAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                  }
                } catch (err) {
                  setDestinationAddress(`Selected Location (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`);
                }
              }}
              title="Destination Location"
              description="Drag pin or tap map to change"
            >
              <View style={[styles.pickupMarker, { backgroundColor: colors.bg, borderColor: colors.routeColor }, activeMapField === "destination" && { transform: [{ scale: 1.2 }], borderColor: colors.routeColor }]}>
                <Text style={{ fontSize: 12 }}>🏁</Text>
              </View>
            </Marker>
          )}

        {/* Driver Assigned Marker */}
        {bookingState === "accepted" && driverLocation && (
          <Marker
            coordinate={driverLocation}
            title={assignedDriver?.name || "Your Driver"}
            description={assignedDriver?.vehicle_type || "On the way"}
          >
            <View style={{
              backgroundColor: colors.bg,
              padding: spacing.xs,
              borderRadius: radius.round,
              borderWidth: 2,
              borderColor: colors.primary,
              ...shadows.md,
            }}>
              <Text style={{ fontSize: 24 }}>{getVehicleIcon(assignedDriver?.vehicle_type)}</Text>
            </View>
          </Marker>
        )}

        {/* Route Preview */}
        {bookingState === "idle" && previewRoute && (
          <Polyline
            coordinates={previewRoute}
            strokeColor={colors.routeColor}
            strokeWidth={4}
            geodesic={true}
            lineDashPattern={[1]}
          />
        )}

        {/* Active Driver Tracking Route */}
        {bookingState === "accepted" && routeCoords && (
          <Polyline
            coordinates={routeCoords}
            strokeColor={colors.routeColor || "#000"}
            strokeWidth={4}
          />
        )}

        {activeDrivers.map((driver) => {
          // If we have an assigned driver, only show them on the map (and the pickup location)
          if (bookingState === "accepted" && assignedDriver && driver.id !== assignedDriver.id) {
            return null; // hide other drivers
          }
          return (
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
          );
        })}

        {/* Live Driver Tracking Marker */}
        {bookingState === "accepted" && driverLocation && (
          <Marker
            coordinate={driverLocation}
            title="Your Driver"
          >
             <View style={{
                backgroundColor: colors.bg,
                borderRadius: 20,
                padding: 6,
                borderWidth: 2,
                borderColor: colors.primaryDark,
                ...shadows.lg,
              }}>
                <Text style={{ fontSize: 24 }}>{getVehicleIcon(assignedDriver?.vehicle_type)}</Text>
              </View>
          </Marker>
        )}
      </MapView>

      {/* SEARCH PULSE OVERLAY */}
      {bookingState === "searching" && (
        <View style={styles.pulseOverlay} pointerEvents="none">
          <Animated.View
            style={[
              styles.pulseCircle,
              styles.pulseCircleOuter,
              {
                opacity: searchPulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.3, 0],
                }),
                transform: [{ scale: searchScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.pulseCircle,
              {
                opacity: searchPulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 0.1],
                }),
                transform: [
                  {
                    scale: searchScale.interpolate({
                      inputRange: [1, 1.5],
                      outputRange: [0.7, 1.2],
                    }),
                  },
                ],
              },
            ]}
          />
          <View style={styles.searchCenterDot}>
            <Text style={{ fontSize: 28 }}>🚖</Text>
          </View>
        </View>
      )}

      {/* TOP BAR */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity
          onPress={() => {
            if (bookingState !== "searching") handleGoBack();
          }}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>

        <Text style={styles.topBarTitle}>
          {bookingState === "idle"
            ? "Confirm Pickup"
            : bookingState === "searching"
            ? "Searching..."
            : "Driver Found!"}
        </Text>

        <View style={{ width: 42 }} />
      </View>

      {/* TRACKING INFO BAR */}
      {bookingState === "accepted" && driverLocation && (
        <View style={[styles.trackingBar, { top: insets.top + 70 }]}>
          <Text style={styles.trackingIcon}>{getVehicleIcon(assignedDriver?.vehicle_type)}</Text>
          <View>
            <Text style={styles.trackingTitle}>
              {trackingStatus === "ACCEPTED" ? "Driver is Arriving" : 
               trackingStatus === "ARRIVED" ? "Driver has Arrived!" : 
               trackingStatus === "IN_PROGRESS" ? "Ride in Progress" : "Driver is Arriving"}
            </Text>
            <Text style={styles.trackingSubtitle}>
              {trackingStatus === "ACCEPTED" ? "Follow their live location" : 
               trackingStatus === "ARRIVED" ? "Please meet your driver at the pickup." : 
               "Heading to your destination."}
            </Text>
          </View>
        </View>
      )}

      {/* BOTTOM SHEET */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"} 
        style={styles.keyboardAvoidingContainer}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.bottomSheet,
            {
              paddingBottom: insets.bottom + spacing.lg,
              transform: [{ translateY: bottomSlide }],
            },
          ]}
        >
          <View style={styles.sheetHandle} />

          {bookingState === "idle" && (
            <>
              <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <View>
                  {/* Pickup Info */}
                  <TouchableOpacity 
                    style={[styles.pickupInfo, activeMapField === "pickup" && styles.activeFieldBorder]} 
                    onPress={() => setActiveMapField("pickup")}
                    activeOpacity={0.8}
                  >
                    <View style={styles.pickupInfoDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickupLabel}>PICKUP (TAP HERE TO EDIT ON MAP)</Text>
                      <Text style={styles.pickupAddress} numberOfLines={1} ellipsizeMode="tail">
                        {pickupAddress}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Destination Info */}
                  <TouchableOpacity 
                    style={[styles.pickupInfo, { marginTop: spacing.sm }, activeMapField === "destination" && styles.activeFieldBorder]}
                    onPress={() => setActiveMapField("destination")}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.pickupInfoDot, { backgroundColor: colors.routeColor }]} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={styles.pickupLabel}>DESTINATION (ENTER OR TAP MAP)</Text>
                        {previewDistance && (
                          <Text style={[styles.pickupLabel, { color: colors.routeColor }]}>{previewDistance} km</Text>
                        )}
                      </View>
                      <TextInput
                        style={styles.destinationInput}
                        placeholder="Where to?"
                        value={destinationAddress}
                        onChangeText={(text) => {
                          setDestinationAddress(text);
                          setActiveMapField("destination");
                        }}
                        placeholderTextColor="#999"
                        onFocus={() => setActiveMapField("destination")}
                      />
                    </View>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>

              {/* Book Button */}
              <TouchableOpacity
                onPress={bookAmbulance}
                disabled={bookingLoading}
                style={[styles.bookButton, { marginTop: spacing.lg }]}
                activeOpacity={0.85}
              >
                <Text style={styles.bookButtonText}>
                  {bookingLoading ? "Requesting..." : "Request Taxi"}
                </Text>
              </TouchableOpacity>
            </>
          )}

        {bookingState === "searching" && (
          <View style={styles.searchingContainer}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ marginBottom: spacing.lg }}
            />
            <Text style={styles.searchingTitle}>
              Looking for nearby cabs
            </Text>
            <Text style={styles.searchingSubtitle}>
              Please wait while we connect you with a driver...
            </Text>

            <TouchableOpacity
              onPress={async () => {
                if (unsubscribeRef.current) unsubscribeRef.current();
                if (expireTimerRef.current) clearTimeout(expireTimerRef.current);
                if (bookingId) {
                  try {
                    await cancelBooking(bookingId);
                  } catch (e) {
                    console.log("Cancel error:", e);
                  }
                }
                setBookingState("idle");
              }}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

          {bookingState === "accepted" && (
            <View style={styles.acceptedContainer}>
              <Animated.View
                style={[
                  styles.checkCircle,
                  { transform: [{ scale: checkScale }] },
                ]}
              >
                <Text style={styles.checkEmoji}>✅</Text>
              </Animated.View>
              <Text style={styles.acceptedTitle}>
                {trackingStatus === "IN_PROGRESS" ? "Ride in Progress! En route to dropoff." :
                 trackingStatus === "ARRIVED" ? "Driver has arrived at pickup!" : 
                 "Driver is on the way!"}
              </Text>
              {assignedDriver && (
                <View style={{ alignItems: 'center', marginTop: spacing.md }}>
                  <Text style={{ fontSize: 24, marginBottom: spacing.xs }}>{getVehicleIcon(assignedDriver.vehicle_type)}</Text>
                  <Text style={{ fontSize: fonts.sizes.lg, fontWeight: '700', color: colors.text }}>{assignedDriver.name || "Your Driver"}</Text>
                  <Text style={{ fontSize: fonts.sizes.sm, color: colors.textSecondary }}>{assignedDriver.vehicle_type} • {assignedDriver.ambulance_number}</Text>
                </View>
              )}
              <TouchableOpacity
                onPress={() => {
                  if (unsubscribeRef.current) unsubscribeRef.current();
                  if (driverSubRef.current) driverSubRef.current();
                  handleGoBack();
                }}
                style={[styles.cancelButton, { marginTop: spacing.lg }]}
              >
                <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>Finish / Close Map</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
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
    fontSize: 15,
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
  topBarTitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: "700",
    color: colors.text,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    ...shadows.sm,
    overflow: "hidden",
  },

  // Pickup Marker
  pickupMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(28, 140, 60, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  pickupDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.bg,
  },
  centerMarkerContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -40,
    alignItems: 'center',
  },
  centerMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary + '40',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  markerShadow: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.text,
    marginTop: 2,
  },

  // Pulse Overlay
  pulseOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 5,
  },
  pulseCircle: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.primary,
  },
  pulseCircleOuter: {
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  searchCenterDot: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    ...shadows.lg,
  },

  // Bottom Sheet
  bottomSheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    ...shadows.lg,
    elevation: 20,
  },
  keyboardAvoidingContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: "flex-end",
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.xl,
  },

  // Pickup Info
  pickupInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.xl,
    borderWidth: 1.5,
    borderColor: "transparent",
    borderRadius: 12,
    padding: spacing.md,
  },
  activeFieldBorder: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + "10",
  },
  pickupInfoDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
    marginRight: spacing.md,
  },
  pickupLabel: {
    fontSize: fonts.sizes.xs,
    fontWeight: "700",
    color: colors.textSecondary,
    letterSpacing: 1,
  },
  pickupAddress: {
    fontSize: fonts.sizes.lg,
    fontWeight: "600",
    color: colors.text,
    marginTop: 2,
  },

  // Book Button
  bookButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: 16,
    alignItems: "center",
    ...shadows.lg,
  },
  bookButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "800",
    fontSize: fonts.sizes.lg,
    letterSpacing: 0.5,
  },

  // Searching
  searchingContainer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  searchingTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  searchingSubtitle: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  cancelButton: {
    marginTop: spacing.xxl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
    backgroundColor: colors.danger + "15",
    borderRadius: 12,
  },
  cancelButtonText: {
    color: colors.danger,
    fontWeight: "600",
    fontSize: fonts.sizes.md,
  },

  // Accepted
  acceptedContainer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  checkCircle: {
    marginBottom: spacing.xl,
  },
  checkEmoji: {
    fontSize: 56,
  },
  acceptedTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
    color: colors.primary,
    textAlign: "center",
  },
  acceptedSubtitle: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  // Tracking Bar
  trackingBar: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.md,
    ...shadows.lg,
    zIndex: 10,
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
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
