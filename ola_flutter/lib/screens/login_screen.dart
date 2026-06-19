import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen>
    with TickerProviderStateMixin {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _loading = false;

  late AnimationController _headerController;
  late AnimationController _formController;
  late Animation<Offset> _headerSlide;
  late Animation<double> _formFade;
  late Animation<Offset> _formSlide;

  @override
  void initState() {
    super.initState();
    _headerController = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 600));
    _formController = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 700));

    _headerSlide = Tween<Offset>(
      begin: const Offset(0, -1),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _headerController, curve: Curves.easeOut));

    _formFade = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _formController, curve: Curves.easeOut),
    );
    _formSlide = Tween<Offset>(
      begin: const Offset(0, 0.15),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _formController, curve: Curves.easeOut));

    _headerController.forward();
    Future.delayed(const Duration(milliseconds: 200), () {
      _formController.forward();
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _headerController.dispose();
    _formController.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (email.isEmpty || password.isEmpty) {
      _showError('Please fill all fields');
      return;
    }

    setState(() => _loading = true);

    try {
      final userData = await fb.loginUser(email, password);

      if (!mounted) return;

      if (userData['role'] == 'driver') {
        final driverData = await fb.getDriverByUser(userData['user_id']);
        if (driverData != null && mounted) {
          Navigator.of(context).pushReplacementNamed('/driver-dashboard',
              arguments: {'user': userData, 'driver': driverData});
        } else if (mounted) {
          _showError('Driver profile incomplete. Please contact support.');
        }
      } else if (mounted) {
        Navigator.of(context)
            .pushReplacementNamed('/home', arguments: {'user': userData});
      }
    } catch (err) {
      if (!mounted) return;
      String message = 'Something went wrong. Please try again.';
      final errMsg = err.toString();
      if (errMsg.contains('invalid-credential') ||
          errMsg.contains('wrong-password')) {
        message = 'Invalid email or password';
      } else if (errMsg.contains('user-not-found')) {
        message = 'No account found with this email';
      }
      _showError(message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), backgroundColor: AppColors.danger));
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;

    return Scaffold(
      backgroundColor: AppColors.bgLight,
      body: Column(
        children: [
          // Green Header
          SlideTransition(
            position: _headerSlide,
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.only(
                  top: topPadding + 40, bottom: 60, left: AppSpacing.xxl, right: AppSpacing.xxl),
              decoration: const BoxDecoration(color: AppColors.primary),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Column(
                    children: const [
                      Text('🚖', style: TextStyle(fontSize: 48)),
                      SizedBox(height: AppSpacing.sm),
                      Text('Ola Taxi',
                          style: TextStyle(
                              fontSize: AppFontSizes.xxl,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textOnPrimary,
                              letterSpacing: 1)),
                      SizedBox(height: AppSpacing.xs),
                      Text('Sign in to continue',
                          style: TextStyle(
                              fontSize: AppFontSizes.md,
                              color: Color(0xBFFFFFFF))),
                    ],
                  ),
                  Positioned(
                    bottom: -60,
                    left: -AppSpacing.xxl,
                    right: -AppSpacing.xxl,
                    child: Container(
                      height: 60,
                      decoration: const BoxDecoration(
                        color: AppColors.bgLight,
                        borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Form
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
              child: FadeTransition(
                opacity: _formFade,
                child: SlideTransition(
                  position: _formSlide,
                  child: Container(
                    padding: const EdgeInsets.all(AppSpacing.xxl),
                    decoration: BoxDecoration(
                      color: AppColors.bgCard,
                      borderRadius: BorderRadius.circular(AppRadius.xl),
                      boxShadow: AppShadows.lg,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text('Welcome back 👋',
                            style: TextStyle(
                                fontSize: AppFontSizes.xl,
                                fontWeight: FontWeight.w700,
                                color: AppColors.text)),
                        const SizedBox(height: AppSpacing.xxl),

                        // Email
                        _buildInput(
                          icon: '📧',
                          hint: 'Email address',
                          controller: _emailController,
                          keyboardType: TextInputType.emailAddress,
                        ),
                        const SizedBox(height: AppSpacing.lg),

                        // Password
                        _buildInput(
                          icon: '🔒',
                          hint: 'Password',
                          controller: _passwordController,
                          obscure: true,
                        ),
                        const SizedBox(height: AppSpacing.lg),

                        // Login Button
                        SizedBox(
                          height: 52,
                          child: ElevatedButton(
                            onPressed: _loading ? null : _login,
                            child: _loading
                                ? const SizedBox(
                                    width: 22,
                                    height: 22,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2.5,
                                        color: AppColors.textOnPrimary))
                                : const Text('Sign In'),
                          ),
                        ),

                        // Divider
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl),
                          child: Row(children: [
                            const Expanded(child: Divider(color: AppColors.border)),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                              child: Text('or',
                                  style: TextStyle(
                                      color: AppColors.textMuted,
                                      fontSize: AppFontSizes.sm)),
                            ),
                            const Expanded(child: Divider(color: AppColors.border)),
                          ]),
                        ),

                        // Register Passenger
                        OutlinedButton(
                          onPressed: () =>
                              Navigator.of(context).pushNamed('/register'),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(
                                color: AppColors.primary, width: 1.5),
                            padding: const EdgeInsets.symmetric(
                                vertical: AppSpacing.md),
                            shape: RoundedRectangleBorder(
                                borderRadius:
                                    BorderRadius.circular(AppRadius.md)),
                          ),
                          child: const Text('New Passenger? Sign up here',
                              style: TextStyle(
                                  color: AppColors.primary,
                                  fontWeight: FontWeight.w600,
                                  fontSize: AppFontSizes.md)),
                        ),
                        const SizedBox(height: AppSpacing.sm),

                        // Register Driver
                        OutlinedButton(
                          onPressed: () => Navigator.of(context)
                              .pushNamed('/driver-register'),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(
                                color: AppColors.primary, width: 1.5),
                            backgroundColor: AppColors.bgLight,
                            padding: const EdgeInsets.symmetric(
                                vertical: AppSpacing.md),
                            shape: RoundedRectangleBorder(
                                borderRadius:
                                    BorderRadius.circular(AppRadius.md)),
                          ),
                          child: const Text(
                              'Want to Drive? Register as Driver',
                              style: TextStyle(
                                  color: AppColors.primary,
                                  fontWeight: FontWeight.w600,
                                  fontSize: AppFontSizes.md)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInput({
    required String icon,
    required String hint,
    required TextEditingController controller,
    TextInputType keyboardType = TextInputType.text,
    bool obscure = false,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.inputBg,
        borderRadius: BorderRadius.circular(AppRadius.md),
      ),
      child: Row(
        children: [
          Padding(
            padding: const EdgeInsets.only(left: AppSpacing.lg),
            child: Text(icon, style: const TextStyle(fontSize: 18)),
          ),
          Expanded(
            child: TextField(
              controller: controller,
              keyboardType: keyboardType,
              obscureText: obscure,
              style: const TextStyle(
                  fontSize: AppFontSizes.md, color: AppColors.text),
              decoration: InputDecoration(
                hintText: hint,
                border: InputBorder.none,
                contentPadding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.md, vertical: AppSpacing.lg),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
