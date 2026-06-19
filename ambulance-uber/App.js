import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import SplashScreen from "./src/screens/SplashScreen";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import HomeScreen from "./src/screens/HomeScreen";
import DriverRegisterScreen from "./src/screens/DriverRegisterScreen";
import DriverDashboard from "./src/screens/DriverDashboard";
import DriverSettingsScreen from "./src/screens/DriverSettingsScreen";
import PatientBookingScreen from "./src/screens/PatientBookingScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "#FFFFFF" },
          }}
        >
          <Stack.Screen
            name="Splash"
            component={SplashScreen}
            options={{ animation: "fade" }}
          />
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ animation: "fade" }}
          />
          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{ animation: "fade" }}
          />
          <Stack.Screen
            name="DriverRegister"
            component={DriverRegisterScreen}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="DriverDashboard"
            component={DriverDashboard}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="DriverSettings"
            component={DriverSettingsScreen}
            options={{ animation: "slide_from_bottom" }}
          />
          <Stack.Screen
            name="PatientBooking"
            component={PatientBookingScreen}
            options={{ animation: "slide_from_bottom" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
