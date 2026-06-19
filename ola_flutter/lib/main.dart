import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';

import 'theme/app_theme.dart';
import 'screens/splash_screen.dart';
import 'screens/login_screen.dart';
import 'screens/register_screen.dart';
import 'screens/driver_register_screen.dart';
import 'screens/home_screen.dart';
import 'screens/patient_booking_screen.dart';
import 'screens/driver_dashboard_screen.dart';
import 'screens/driver_settings_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: const FirebaseOptions(
      apiKey: "AIzaSyAO7iC5SnidfJmOY3wdBVexUvdjfde1TE0",
      authDomain: "olaa-87dd9.firebaseapp.com",
      projectId: "olaa-87dd9",
      storageBucket: "olaa-87dd9.firebasestorage.app",
      messagingSenderId: "645328360670",
      appId: "1:645328360670:web:0f3e475bc61b8c789c1e4f",
    ),
  );
  runApp(const OlaApp());
}

class OlaApp extends StatelessWidget {
  const OlaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Ola Cabs',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      initialRoute: '/',
      routes: {
        '/': (context) => const SplashScreen(),
        '/login': (context) => const LoginScreen(),
        '/register': (context) => const RegisterScreen(),
        '/driver-register': (context) => const DriverRegisterScreen(),
        '/home': (context) => const HomeScreen(),
        '/patient-booking': (context) => const PatientBookingScreen(),
        '/driver-dashboard': (context) => const DriverDashboardScreen(),
        '/driver-settings': (context) => const DriverSettingsScreen(),
      },
    );
  }
}
