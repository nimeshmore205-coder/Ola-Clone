import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import LoginScreen from "./src/screens/LoginScreen";
import HomeScreen from "./src/screens/HomeScreen";
import DriverRegisterScreen from "./src/screens/DriverRegisterScreen";
import DriverDashboard from "./src/screens/DriverDashboard";
import RegisterScreen from "./src/screens/RegisterScreen";
import PatientBookingScreen from "./src/screens/PatientBookingScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="DriverRegister" component={DriverRegisterScreen} />
        <Stack.Screen name="DriverDashboard" component={DriverDashboard} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen
  name="PatientBooking"
  component={PatientBookingScreen}
  options={{ headerShown: false }}
/>


      </Stack.Navigator>
    </NavigationContainer>
  );
}
