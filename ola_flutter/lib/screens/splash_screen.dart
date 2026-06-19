import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  late AnimationController _fadeController;
  late AnimationController _scaleController;
  late AnimationController _pulseController;
  late Animation<double> _fadeAnim;
  late Animation<double> _scaleAnim;
  late Animation<double> _pulseAnim;

  @override
  void initState() {
    super.initState();

    _fadeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );
    _scaleController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );

    _fadeAnim = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _fadeController, curve: Curves.easeOut),
    );
    _scaleAnim = Tween<double>(begin: 0.3, end: 1.0).animate(
      CurvedAnimation(parent: _scaleController, curve: Curves.elasticOut),
    );
    _pulseAnim = Tween<double>(begin: 1.0, end: 1.3).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    _fadeController.forward();
    _scaleController.forward();
    _pulseController.repeat(reverse: true);

    _checkAuth();
  }

  Future<void> _checkAuth() async {
    await Future.delayed(const Duration(milliseconds: 1800));

    if (!mounted) return;

    final user = FirebaseAuth.instance.currentUser;
    if (user != null) {
      try {
        final userDoc = await FirebaseFirestore.instance
            .collection('users')
            .doc(user.uid)
            .get();
        final userData = userDoc.exists ? userDoc.data()! : <String, dynamic>{};

        final formattedUser = {
          'user_id': user.uid,
          'email': user.email,
          'name': userData['name'] ?? user.displayName ?? '',
          'role': userData['role'],
        };

        if (!mounted) return;

        if (formattedUser['role'] == 'driver') {
          final driverData =
              await fb.getDriverByUser(formattedUser['user_id'] as String);
          if (driverData != null && mounted) {
            Navigator.of(context).pushReplacementNamed('/driver-dashboard',
                arguments: {'user': formattedUser, 'driver': driverData});
          } else if (mounted) {
            Navigator.of(context).pushReplacementNamed('/login');
          }
        } else if (mounted) {
          Navigator.of(context)
              .pushReplacementNamed('/home', arguments: {'user': formattedUser});
        }
      } catch (_) {
        if (mounted) Navigator.of(context).pushReplacementNamed('/login');
      }
    } else {
      if (mounted) Navigator.of(context).pushReplacementNamed('/login');
    }
  }

  @override
  void dispose() {
    _fadeController.dispose();
    _scaleController.dispose();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [AppColors.primary, AppColors.primaryDark],
          ),
        ),
        child: Stack(
          children: [
            // Background circles
            Positioned(
              top: -80,
              right: -80,
              child: Container(
                width: 300,
                height: 300,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.primaryLight.withValues(alpha: 0.3),
                ),
              ),
            ),
            Positioned(
              bottom: -100,
              left: -60,
              child: Container(
                width: 250,
                height: 250,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.primaryDark.withValues(alpha: 0.5),
                ),
              ),
            ),

            // Main content
            Center(
              child: AnimatedBuilder(
                animation: Listenable.merge(
                    [_fadeController, _scaleController, _pulseController]),
                builder: (context, child) {
                  return Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      // Logo
                      Opacity(
                        opacity: _fadeAnim.value,
                        child: Transform.scale(
                          scale: _scaleAnim.value,
                          child: Column(
                            children: [
                              const Text('🚖',
                                  style: TextStyle(fontSize: 64)),
                              const SizedBox(height: 12),
                              Text(
                                'Ola',
                                style: TextStyle(
                                  fontSize: AppFontSizes.hero,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.textOnDark,
                                  letterSpacing: 2,
                                  shadows: [
                                    Shadow(
                                      blurRadius: 20,
                                      color:
                                          Colors.black.withValues(alpha: 0.3),
                                    ),
                                  ],
                                ),
                              ),
                              const Text(
                                'CABS',
                                style: TextStyle(
                                  fontSize: AppFontSizes.lg,
                                  fontWeight: FontWeight.w500,
                                  color: Color(0xB3FFFFFF),
                                  letterSpacing: 4,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 40),

                      // Pulsing dot
                      Opacity(
                        opacity: _fadeAnim.value,
                        child: Transform.scale(
                          scale: _pulseAnim.value,
                          child: Container(
                            width: 12,
                            height: 12,
                            decoration: const BoxDecoration(
                              shape: BoxShape.circle,
                              color: AppColors.accent,
                            ),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),

            // Tagline
            Positioned(
              bottom: 60,
              left: 0,
              right: 0,
              child: FadeTransition(
                opacity: _fadeAnim,
                child: const Text(
                  'Book rides instantly',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Color(0x80FFFFFF),
                    fontSize: AppFontSizes.sm,
                    letterSpacing: 1,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
